/* Tidelock Forge — game logic: Ines, the tide creatures, forge machines, the Warden,
   waves, HUD, input, camera and flow. Built on models.js, fx.js and world.js. */
(function () {
  "use strict";
  var THREE = window.THREE, ML = window.TLModels, FX = window.TLFX, WD = window.TLWorld;
  var TAU = Math.PI * 2;
  var DECK_Y = WD.DECK_Y, PAD_TOP = WD.PAD_TOP, LANTERN_R = 6.9, SOLID_R = 8.5, ISLAND_MAX = 54.5;

  /* ---------------------------------------------------------------- helpers */
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function damp(a, b, l, dt) { return a + (b - a) * (1 - Math.exp(-l * dt)); }
  function rand(a, b) { return a + Math.random() * (b - a); }
  function dist2(ax, az, bx, bz) { var dx = ax - bx, dz = az - bz; return Math.sqrt(dx * dx + dz * dz); }
  function angDiff(a, b) { var d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; }
  function dampAngle(a, b, l, dt) { return a + angDiff(a, b) * (1 - Math.exp(-l * dt)); }
  function fmtTime(s) { s = Math.max(0, Math.floor(s)); return Math.floor(s / 60) + ":" + (s % 60 < 10 ? "0" : "") + (s % 60); }
  function $(id) { return document.getElementById(id); }
  function txt(el, v) { if (el.__t !== v) { el.__t = v; el.textContent = v; } }
  function cls(el, name, on) { on = !!on; var k = "__c_" + name; if (el[k] !== on) { el[k] = on; el.classList.toggle(name, on); } }
  var QS = new URLSearchParams(location.search);
  var touchQ = QS.get("touch");
  var IS_TOUCH = touchQ === "1" ? true : touchQ === "0" ? false :
    !!((window.matchMedia && window.matchMedia("(pointer: coarse)").matches) || (("ontouchstart" in window) && navigator.maxTouchPoints > 0));

  /* ---------------------------------------------------------------- DOM */
  var D = {
    canvas: $("game"), hud: $("hud"), touch: $("touch"),
    hudTL: $("hudTL"), brand: $("brand"), phaseLine: $("phaseLine"), nightTxt: $("nightTxt"), phaseTxt: $("phaseTxt"),
    prepLine: $("prepLine"), prepTxt: $("prepTxt"), callBtn: $("callBtn"),
    hudTC: $("hudTC"), lanternFill: $("lanternFill"), lanternTxt: $("lanternTxt"), lanternBar: document.querySelector(".bar.lantern"),
    bossWrap: $("bossWrap"), bossName: $("bossName"), bossSub: $("bossSub"), bossFill: $("bossFill"),
    salvageBox: $("salvageBox"), salvageTxt: $("salvageTxt"), forgeBtn: $("forgeBtn"), muteBtn: $("muteBtn"), pauseBtn: $("pauseBtn"),
    hpFill: $("hpFill"), hpTxt: $("hpTxt"), hpBar: document.querySelector(".bar.hp"),
    chipPulse: $("chipPulse"), pulseFill: $("pulseFill"), chipDash: $("chipDash"), dashFill: $("dashFill"),
    banner: $("banner"), bannerTop: $("bannerTop"), bannerMain: $("bannerMain"), bannerSub: $("bannerSub"),
    toast: $("toast"), speech: $("speech"), speechName: $("speechName"), speechTxt: $("speechTxt"),
    dmgLayer: $("dmgLayer"), hurt: $("hurt"), hintBar: $("hintBar"),
    stickZone: $("stickZone"), stickBase: $("stickBase"), stickKnob: $("stickKnob"),
    tForge: $("tForge"), tPulse: $("tPulse"), tDash: $("tDash"), tJump: $("tJump"), tAtk: $("tAtk"),
    loader: $("loader"), loadBar: $("loadBar"), loadTxt: $("loadTxt"),
    title: $("title"), startBtn: $("startBtn"), howBtn: $("howBtn"), bestLine: $("bestLine"), titleMute: $("titleMute"),
    how: $("how"), howClose: $("howClose"),
    pause: $("pause"), resumeBtn: $("resumeBtn"), pauseForgeBtn: $("pauseForgeBtn"), pauseHowBtn: $("pauseHowBtn"), pauseRestartBtn: $("pauseRestartBtn"), pauseQuitBtn: $("pauseQuitBtn"),
    forge: $("forge"), forgeSalvage: $("forgeSalvage"), forgeClose: $("forgeClose"), forgeGrid: $("forgeGrid"),
    over: $("over"), overTitle: $("overTitle"), overWhy: $("overWhy"), overNight: $("overNight"), overScrap: $("overScrap"), overBuilt: $("overBuilt"), overRetry: $("overRetry"), overTitleBtn: $("overTitleBtn"),
    win: $("win"), winTime: $("winTime"), winScrap: $("winScrap"), winBuilt: $("winBuilt"), winBest: $("winBest"), winAgain: $("winAgain"), winTitleBtn: $("winTitleBtn")
  };

  /* ---------------------------------------------------------------- data */
  var ENEMIES = {
    skitter: { name: "Skitter", model: "skitter", scale: 2.1, r: 1.1, hp: 24, speed: 8.6, dmg: 4, atkCd: 1.0, range: 2.6, salvage: 1, aggro: 7, face: "lantern", bob: 0.35, top: 2.0, fx: 0xffb86b, snd: "hit", sndV: 0.2, sndP: 1.6 },
    needlebeak: { name: "Needlebeak", model: "needlebeak", scale: 1.5, r: 1.6, hp: 30, speed: 11.8, dmg: 7, atkCd: 0.95, range: 2.8, salvage: 1, face: "player", fly: 3.6, bob: 0.5, top: 3.4, fx: 0xffd27a, glow: 3.4, snd: "slash", sndV: 0.2, sndP: 1.35 },
    gulp_eel: { name: "Gulp Eel", model: "gulp_eel", scale: 0.52, zoff: 5.5, r: 1.7, hp: 52, speed: 7.4, dmg: 9, atkCd: 1.05, range: 3.2, salvage: 2, aggro: 8, face: "lantern", bob: 0, top: 3.0, fx: 0x7fe7c8, glow: 3.4, snd: "orbHit", sndV: 0.26, sndP: 0.75, serpent: 0.2 },
    plodder: { name: "Plodder", model: "plodder", scale: 1.15, r: 2.8, hp: 150, speed: 3.9, dmg: 15, atkCd: 1.5, range: 4.0, salvage: 4, aggro: 6, face: "lantern", bob: 0.3, top: 5.2, fx: 0xa8d46a, snd: "hitHeavy", sndV: 0.42, sndP: 0.6 },
    tideray: { name: "Tideray", model: "tideray", scale: 1.25, r: 2.9, hp: 64, speed: 6.6, fly: 5.0, face: "player", bob: 0.5, top: 4.2, salvage: 3, fx: 0x6ee7ff, glow: 3.6, ranged: { cd: 2.9, keep: 15, range: 21, speed: 15, dmg: 9, r: 0.85 }, shot: "tideray", asndV: 0.45, asndP: 0.8 },
    lumen_hunter: { name: "Lumen Hunter", model: "lumen_hunter", scale: 0.58, r: 2.0, hp: 58, speed: 6.9, fly: 2.6, face: "player", bob: 0.45, top: 4.0, salvage: 3, fx: 0xb993ff, glow: 3.8, ranged: { cd: 2.4, keep: 15, range: 22, speed: 17, dmg: 10, r: 0.75 }, shot: "lumen", asndV: 0.45, asndP: 1.25 },
    brinejaw: { name: "Brinejaw", model: "brinejaw", scale: 0.56, zoff: 4.2, r: 3.1, hp: 230, speed: 5.4, face: "player", bob: 0.25, top: 5.6, salvage: 6, fx: 0x6fe0ff, glow: 3.2, charge: { range: 20, min: 7, speed: 23, cd: 4.4, windup: 0.75, dmg: 20, dur: 0.85 }, snd: "slam", sndV: 0.35, sndP: 0.7 },
    ridge_stalker: { name: "Ridge Stalker", model: "ridge_stalker", scale: 0.78, r: 1.9, hp: 92, speed: 10.2, face: "player", bob: 0.35, top: 4.4, salvage: 4, fx: 0xff9a5a, glow: 3.2, charge: { range: 10, min: 4, speed: 25, cd: 2.8, windup: 0.42, dmg: 15, dur: 0.34 }, snd: "slash", sndV: 0.3, sndP: 0.9 }
  };

  var MACHINES = [
    { id: "drill", name: "Surface Drill", tag: "SCRAP", model: "drill_t1", img: "img/card-drill_t1.jpg", scale: 0.95, cost: 14,
      desc: "Digs the beach for scrap. +1 scrap every 3.0 s.", upModel: "drill_t2", upImg: "img/card-drill_t2.jpg", upScale: 0.82, upCost: 22,
      upDesc: "Mk II doubles the pace: +1 scrap every 1.5 s." },
    { id: "floodlight", name: "Floodlight", tag: "SLOW", model: "floodlight", img: "img/card-floodlight.jpg", scale: 1.15, cost: 12,
      desc: "Lights the ring. Creatures within 16 m move and strike slower." },
    { id: "arc", name: "Arc Smelter", tag: "ZAP", model: "arc_smelter_t2", img: "img/card-arc_smelter_t2.jpg", scale: 0.64, cost: 28,
      desc: "Zaps the nearest creature within 32 m every 3.2 s for 20 damage.", upModel: "arc_smelter_t3", upImg: "img/card-arc_smelter_t3.jpg", upScale: 0.57, upCost: 36,
      upDesc: "Mk II: 34 damage every 2.0 s, then chains to a second creature for 18." },
    { id: "bio", name: "Bioreactor", tag: "HEAL", model: "bioreactor_t1", img: "img/card-bioreactor_t1.jpg", scale: 0.72, cost: 20,
      desc: "Mends Ines for 8 and the Lantern for 2 every 5 s." },
    { id: "tidal", name: "Tidal Engine", tag: "WAVE", model: "tidal_t3", img: "img/card-tidal_t3.jpg", scale: 0.5, cost: 26,
      desc: "Releases a wave every 5.5 s: 10 damage and a push to everything within 26 m." },
    { id: "ember", name: "Ember Reactor", tag: "BURN", model: "ember_t4", img: "img/card-ember_t4.jpg", scale: 0.44, cost: 40,
      desc: "Detonates every 6.5 s: 28 damage and a 3 s burn to everything within 18 m." },
    { id: "battery", name: "Grid Battery", tag: "PULSE", model: "grid_battery_t3", img: "img/card-grid_battery_t3.jpg", scale: 0.6, cost: 18,
      desc: "Stores charge. Stun Pulse recharges in 3.6 s and zaps creatures hitting the Lantern." },
    { id: "solar", name: "Solar Array", tag: "BEAM", model: "solar_t1", img: "img/card-solar_t1.jpg", scale: 0.74, cost: 16,
      desc: "Fires a sunbeam at the toughest creature within 38 m every 7 s for 36 damage." }
  ];

  /* list entries: [kind, count, firstDelay, interval] */
  var WAVES = [
    { title: "The Shallows Stir", sub: "Skitters crawl from the surf", bonus: 10, prep: 28, list: [["skitter", 6, 0.6, 0.9]] },
    { title: "Wings Over the Tide", sub: "Needlebeaks dive for Ines", bonus: 12, prep: 20, list: [["skitter", 6, 0.4, 0.8], ["needlebeak", 4, 3.4, 1.4]] },
    { title: "Serpents in the Surf", sub: "Gulp eels and a plodder", bonus: 15, prep: 20, list: [["skitter", 6, 0.4, 0.7], ["gulp_eel", 3, 1.6, 2.2], ["needlebeak", 3, 4.2, 1.6], ["plodder", 1, 7.5, 1]] },
    { title: "The Gloaming Shoal", sub: "Tiderays fire from the shallows", bonus: 18, prep: 20, list: [["skitter", 7, 0.4, 0.7], ["tideray", 2, 2.6, 4], ["gulp_eel", 3, 3, 2.5], ["needlebeak", 4, 6, 1.3], ["plodder", 1, 9, 1]] },
    { title: "Brine and Thunder", sub: "Brinejaws charge the ring", bonus: 22, prep: 22, list: [["skitter", 8, 0.4, 0.6], ["needlebeak", 4, 2, 1.2], ["gulp_eel", 4, 3, 2], ["ridge_stalker", 2, 5.5, 2.2], ["plodder", 2, 7, 3], ["tideray", 2, 8, 3.5], ["lumen_hunter", 2, 10, 2.8], ["brinejaw", 1, 12, 1]] },
    { title: "The Warden Wakes", sub: "Dodge the ring. Strike the head.", bonus: 0, prep: 26, boss: true, list: [] }
  ];

  var SHOT_COL = { tideray: 0xffa24a, lumen: 0xb993ff, big: 0xff5a4a };

  /* ---------------------------------------------------------------- runtime */
  var renderer, scene, camera, post, world, audio, fx, glows;
  var enemies = [], shots = [], pickups = [], npcs = [], pools = {};
  var time = 0, lastT = 0, fpsAvg = 60, lowWins = 0, qTier = 0;
  var hitstop = 0, trauma = 0, fovKick = 0;
  var hudCache = { l: -1, h: -1, p: -1, d: -1, b: -1 };
  var keys = {}, stick = { x: 0, y: 0, id: null }, input = { lmb: false, touchAtk: false };
  var cam = { yaw: 0, pitch: 0.4, dist: 28, tx: 0, ty: DECK_Y + 5.6, tz: 11.5, orbit: 0.7 };
  var boss = null, bossG = null, bossMesh = null, bossMat = null;
  var state = {
    mode: "loading", overlay: null, phase: "prep", night: 1, prepT: 0, salvage: 0, totalSalvage: 0, kills: 0,
    builtCount: 0, time: 0, lantern: 100, bossStarted: false, bossDead: false, queue: [], spawnT: 0,
    runId: 0, best: null, cleared: false, howReturn: "title", hintT: 0, hasBattery: false
  };

  var player = {
    x: 0, y: DECK_Y, z: 11.5, vy: 0, yaw: 0, hp: 100, maxHp: 100, r: 1.25, grounded: true,
    mvx: 0, mvz: 0, kx: 0, kz: 0, lx: 0, lz: 0, walkT: 0, moving: 0,
    hurtT: 0, regenT: 0, dead: false, attackCd: 0, comboT: 0, combo: 0, swingT: -1, swingDur: 0.24, swingCombo: 1,
    pulseCd: 0, pulseAnim: 0, dashT: 0, dashCd: 0, dashDx: 0, dashDz: 1, stepT: 0, seed: 0
  };
  var pGroup, pMesh, pMat, cutterPivot, sextant, sextantMat, sextantX = 0, sextantY = 0, sextantZ = 0, sextantInit = false;

  var dummy = new THREE.Object3D(), zeroM = new THREE.Matrix4().makeScale(0, 0, 0), pickupMesh;

  /* ---------------------------------------------------------------- best score */
  function loadBest() {
    try { var b = JSON.parse(localStorage.getItem("tidelock.best") || "null"); if (b && typeof b === "object") return b; } catch (e) {}
    return null;
  }
  function refreshBest() {
    var b = state.best;
    if (!b) D.bestLine.textContent = "No watch held yet.";
    else if (b.dawn) D.bestLine.textContent = "Best watch: dawn held · " + fmtTime(b.time) + " · " + b.scrap + " scrap";
    else D.bestLine.textContent = "Best watch: " + b.night + " / 6 nights held · " + b.scrap + " scrap";
  }
  function saveBest(dawn) {
    var cur = state.best, held = state.night - 1;
    var cand = { dawn: !!dawn, night: dawn ? 6 : held, time: Math.round(state.time), scrap: state.totalSalvage, built: state.builtCount };
    var better = !cur || (cand.dawn && !cur.dawn) || (cand.dawn === !!cur.dawn && (cand.night > cur.night || (cand.night === cur.night && cand.scrap > cur.scrap)));
    if (better) { state.best = cand; try { localStorage.setItem("tidelock.best", JSON.stringify(cand)); } catch (e) {} return true; }
    return false;
  }

  /* ---------------------------------------------------------------- HUD messages */
  function banner(top, main, sub, red) {
    D.bannerTop.textContent = top || "";
    D.bannerMain.textContent = main || "";
    D.bannerSub.textContent = sub || "";
    D.banner.classList.toggle("red", !!red);
    D.banner.classList.remove("show");
    void D.banner.offsetWidth;
    D.banner.classList.add("show");
  }
  function toast(msg) {
    var el = document.createElement("div");
    el.className = "toastItem";
    el.textContent = msg;
    D.toast.appendChild(el);
    while (D.toast.children.length > 3) D.toast.removeChild(D.toast.firstChild);
    setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 2700);
  }
  function bumpSalvage() {
    D.salvageBox.classList.remove("bump");
    void D.salvageBox.offsetWidth;
    D.salvageBox.classList.add("bump");
  }
  function addSalvage(n, bump) {
    n = Math.round(n); if (!n) return;
    state.salvage += n; state.totalSalvage += n;
    if (bump !== false) bumpSalvage();
  }

  /* ---------------------------------------------------------------- FX shortcuts */
  function sparks(x, y, z, col, n, fast) {
    fx.pA.burst(x, y, z, n || 7, { color: col || 0xffd27a, color2: 0xffffff, size: 0.55, speed: fast ? 13 : 8, life: 0.32, gravity: 6, up: 0.5, drag: 2.2 });
  }
  function dust(x, y, z, n, col) {
    fx.pN.emit(x, y + 0.2, z, { n: n || 6, color: col || 0xd9c7a3, size: 0.85, life: 0.45, spread: 2.2, up: 1.2, gravity: 1.5, grow: 1.2, jitter: 0.8, alpha: 0.4 });
  }
  function pop(x, y, z, text, cls_, o) { fx.popups.spawn({ x: x, y: y, z: z }, text, cls_, o || {}); }
  function ring(o) { fx.decals.ring(o); }
  function disc(o) { fx.decals.disc(o); }
  function pillar(o) { fx.decals.pillar(o); }
  function sfx(name, vol, pitch) { if (audio) audio.play(name, vol, pitch); }
  function groundY(x, z) { return WD.groundHeight(x, z); }

  /* ---------------------------------------------------------------- actors */
  function buildActors() {
    glows = {
      amber: FX.glowTexture("rgba(255,236,190,0.95)", "rgba(255,170,80,0.22)"),
      cyan: FX.glowTexture("rgba(190,246,255,0.95)", "rgba(80,200,255,0.2)"),
      red: FX.glowTexture("rgba(255,210,190,0.95)", "rgba(255,90,70,0.22)")
    };
    // Ines
    pGroup = new THREE.Group();
    pMesh = ML.mesh("ines", { ownMat: true, glow: 0.45 });
    pMat = pMesh.material;
    pGroup.add(pMesh);
    cutterPivot = new THREE.Group();
    cutterPivot.position.set(1.02, 2.95, -0.35);
    var cutter = ML.mesh("cutter", { ownMat: true, glow: 2.0 });
    cutter.scale.setScalar(0.95);
    cutter.rotation.set(-1.15, 0, 0.18);
    cutterPivot.add(cutter);
    pGroup.add(cutterPivot);
    pGroup.position.set(player.x, player.y, player.z);
    scene.add(pGroup);
    // SEXTANT drone
    sextant = ML.mesh("sextant", { ownMat: true, glow: 1.4 });
    sextantMat = sextant.material;
    sextant.scale.setScalar(0.56);
    scene.add(sextant);
    // camp NPCs
    npcs.length = 0;
    for (var i = 0; i < world.npcSpots.length; i++) {
      var sp = world.npcSpots[i];
      var gy = groundY(sp.x, sp.z);
      var g = new THREE.Group();
      var m = ML.mesh(sp.model, { ownMat: true, glow: 0.6 });
      g.add(m);
      g.position.set(sp.x, gy, sp.z);
      g.rotation.y = sp.yaw * Math.PI / 180;
      scene.add(g);
      npcs.push({ spot: sp, group: g, mesh: m, x: sp.x, z: sp.z, y: gy, yaw: sp.yaw * Math.PI / 180, line: -1, t: i * 1.7, shown: false });
    }
    // the Warden (hidden until night 6)
    bossG = new THREE.Group();
    bossMat = ML.makeMaterial({ glow: 3.1, roughness: 0.62, metalness: 0.22 });
    bossMesh = new THREE.Mesh(ML.geoms.warden, bossMat);
    bossMesh.castShadow = true; bossMesh.receiveShadow = true;
    bossMesh.scale.setScalar(0.34);
    bossMesh.position.z = 160 * 0.34 / 2 - 2.6;
    bossG.add(bossMesh);
    bossG.visible = false;
    scene.add(bossG);
    // scrap pickups (instanced octahedra)
    var pg = new THREE.OctahedronGeometry(0.72, 0);
    var pm = new THREE.MeshStandardMaterial({ color: 0xffb347, emissive: 0xff8a2c, emissiveIntensity: 2.6, roughness: 0.35, metalness: 0.35, flatShading: true });
    pickupMesh = new THREE.InstancedMesh(pg, pm, 72);
    pickupMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    pickupMesh.frustumCulled = false;
    for (var k = 0; k < 72; k++) pickupMesh.setMatrixAt(k, zeroM);
    scene.add(pickupMesh);
    pickups.length = 0;
    for (var q = 0; q < 72; q++) pickups.push({ on: false, idx: q, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, val: 1, kind: "enemy", t: 0, seed: 0, settled: true });
  }

  /* ---------------------------------------------------------------- player actions */
  function pulseMax() { return state.hasBattery ? 3.6 : 6.0; }
  function teleportPlayer(x, z) {
    var P = player; P.x = x; P.z = z; P.y = groundY(x, z); P.vy = 0; P.grounded = true; P.kx = P.kz = P.lx = P.lz = 0;
    cam.tx = x; cam.ty = P.y + 5.6; cam.tz = z;
  }
  function doJump() {
    var P = player;
    if (state.mode !== "playing" || state.overlay || P.dead || !P.grounded) return;
    P.grounded = false; P.vy = 24.5;
    sfx("jump", 0.8); dust(P.x, P.y, P.z, 5);
  }
  function doDash() {
    var P = player;
    if (state.mode !== "playing" || state.overlay || P.dead || P.dashCd > 0) return;
    var cy = cam.yaw;
    var ix = ((keys.KeyD || keys.ArrowRight) ? 1 : 0) - ((keys.KeyA || keys.ArrowLeft) ? 1 : 0) + stick.x;
    var iz = ((keys.KeyW || keys.ArrowUp) ? 1 : 0) - ((keys.KeyS || keys.ArrowDown) ? 1 : 0) - stick.y;
    var dx, dz;
    if (ix * ix + iz * iz > 0.04) {
      dx = -Math.sin(cy) * iz + Math.cos(cy) * ix; dz = -Math.cos(cy) * iz - Math.sin(cy) * ix;
      var l = Math.sqrt(dx * dx + dz * dz) || 1; dx /= l; dz /= l;
      P.yaw = Math.atan2(-dx, -dz);
    } else { dx = -Math.sin(P.yaw); dz = -Math.cos(P.yaw); }
    P.dashT = 0.2; P.dashCd = 1.35; P.dashDx = dx; P.dashDz = dz; P.hurtT = Math.max(P.hurtT, 0.3);
    P.swingT = -1; P.lx = P.lz = 0;
    sfx("dash", 0.9); trauma = Math.min(1, trauma + 0.12); fovKick = Math.max(fovKick, 2.2);
    fx.pA.burst(P.x, P.y + 2.4, P.z, 8, { color: 0x9fe8ff, size: 0.6, speed: 6, life: 0.3, gravity: 0 });
  }
  function doPulse() {
    var P = player;
    if (state.mode !== "playing" || state.overlay || P.dead || P.pulseCd > 0) return false;
    P.pulseCd = pulseMax(); P.pulseAnim = 0.35;
    var rad = 9.5, i, e, n = 0;
    ring({ x: P.x, z: P.z, y: P.y + 0.25, r0: 1.2, r1: rad, life: 0.42, color: 0x6ee7ff, opacity: 0.95 });
    ring({ x: P.x, z: P.z, y: P.y + 0.3, r0: 0.6, r1: rad * 0.7, life: 0.3, color: 0xffffff, opacity: 0.8, delay: 0.04 });
    disc({ x: P.x, z: P.z, y: P.y + 0.2, r: rad * 0.9, life: 0.35, color: 0x6ee7ff, opacity: 0.3 });
    fx.pA.burst(P.x, P.y + 3, P.z, 20, { color: 0x8fe8ff, color2: 0xffffff, size: 0.85, speed: 13, life: 0.42, gravity: 0, up: 0.4, drag: 2.4 });
    audio.play("pulse");
    trauma = Math.min(1, trauma + 0.42); fovKick = Math.max(fovKick, 3.2);
    post.u.uFlash.value = Math.max(post.u.uFlash.value, 0.1);
    for (i = 0; i < enemies.length; i++) {
      e = enemies[i]; if (e.dead) continue;
      if (dist2(e.x, e.z, P.x, P.z) - e.r <= rad) { n++; damageEnemy(e, 20, { stun: 1.9, kb: 8, fromX: P.x, fromZ: P.z }); }
    }
    for (i = 0; i < shots.length; i++) {
      var s = shots[i]; if (!s.on) continue;
      if (dist2(s.x, s.z, P.x, P.z) <= rad + 2) { burstShot(s); deactivateShot(s); n++; }
    }
    if (boss && boss.canHit && dist2(boss.x, boss.z, P.x, P.z) < 13.5) { damageBoss(30, {}); n++; }
    if (n > 0) hitstop = Math.max(hitstop, 0.05);
    return true;
  }
  function doAttack() {
    var P = player;
    if (state.mode !== "playing" || state.overlay || P.dead || P.attackCd > 0) return 0;
    var combo = (P.comboT > 0 && P.combo > 0) ? (P.combo % 3) + 1 : 1;
    var fx0 = -Math.sin(P.yaw), fz0 = -Math.cos(P.yaw);
    var best = null, bestScore = 1e9, i, e;
    for (i = 0; i < enemies.length; i++) {
      e = enemies[i]; if (e.dead) continue;
      var dx = e.x - P.x, dz = e.z - P.z, d = Math.sqrt(dx * dx + dz * dz) - e.r * 0.6;
      if (d > 9.2) continue;
      var sc = d - (dx * fx0 + dz * fz0) / (d + 3) * 2.2;
      if (sc < bestScore) { bestScore = sc; best = { x: e.x, z: e.z }; }
    }
    if (boss && boss.canHit) {
      var bdx = boss.x - P.x, bdz = boss.z - P.z, bd = Math.sqrt(bdx * bdx + bdz * bdz);
      if (bd < 11) { var bs = bd - (bdx * fx0 + bdz * fz0) / (bd + 3) * 2.2 - 1.5; if (bs < bestScore) { bestScore = bs; best = { x: boss.x, z: boss.z }; } }
    }
    if (best) {
      P.yaw = Math.atan2(-(best.x - P.x), -(best.z - P.z));
      var tl = Math.hypot(best.x - P.x, best.z - P.z) || 1;
      var lunge = tl > 4 ? 15 : 6;
      P.lx = (best.x - P.x) / tl * lunge; P.lz = (best.z - P.z) / tl * lunge;
    } else {
      P.lx = -Math.sin(P.yaw) * 11; P.lz = -Math.cos(P.yaw) * 11;
    }
    P.combo = combo; P.comboT = 0.95;
    P.attackCd = combo === 3 ? 0.4 : 0.28;
    P.swingT = 0; P.swingDur = 0.24; P.swingCombo = combo;
    var dmg = combo === 3 ? 27 : 16, range = combo === 3 ? 6.5 : 5.9;
    var fxN = -Math.sin(P.yaw), fzN = -Math.cos(P.yaw);
    fx.slashes.slash(P.x, P.y, P.z, P.yaw, range, combo, combo === 3 ? 0xffe2a8 : 0xfff3d6);
    sfx("slash", combo === 3 ? 1 : 0.78, combo === 3 ? 0.8 : 0.95 + combo * 0.07);
    var hits = 0, bossHit = false, cosArc = 0.27;
    for (i = 0; i < enemies.length; i++) {
      e = enemies[i]; if (e.dead) continue;
      var ex = e.x - P.x, ez = e.z - P.z, ed = Math.sqrt(ex * ex + ez * ez);
      if (ed - e.r > range + 0.4) continue;
      if (ed > 3.4 && (ex * fxN + ez * fzN) / (ed || 1) < cosArc) continue;
      hits++;
      damageEnemy(e, dmg, { crit: combo === 3, kbx: fxN * (combo === 3 ? 13 : 6) + ex / (ed || 1) * (combo === 3 ? 6 : 2), kbz: fzN * (combo === 3 ? 13 : 6) + ez / (ed || 1) * (combo === 3 ? 6 : 2) });
    }
    if (boss && boss.canHit) {
      var bx = boss.x - P.x, bz = boss.z - P.z, bd2 = Math.sqrt(bx * bx + bz * bz);
      if (bd2 < 9.6 + (combo === 3 ? 0.8 : 0)) {
        hits++; bossHit = true;
        damageBoss(dmg, { crit: combo === 3 });
        sparks(boss.x - bx / (bd2 || 1) * 2.5, boss.y + 5.4, boss.z - bz / (bd2 || 1) * 2.5, 0xffd27a, 9, true);
      }
    }
    if (hits > 0) {
      hitstop = Math.max(hitstop, bossHit ? 0.05 : (combo === 3 ? 0.065 : 0.03));
      trauma = Math.min(1, trauma + (combo === 3 ? 0.3 : 0.16));
      fovKick = Math.max(fovKick, combo === 3 ? 2.8 : 1.3);
      sfx(combo === 3 ? "hitHeavy" : "hit", combo === 3 ? 0.9 : 0.72, 0.95 + Math.random() * 0.12);
      if (combo === 3) dust(P.x + fxN * 4, P.y, P.z + fzN * 4, 8);
    } else {
      trauma = Math.min(1, trauma + 0.025);
    }
    return hits;
  }
  function hurtPlayer(dmg, kx, kz) {
    var P = player;
    if (state.mode !== "playing" || state.overlay || P.dead || P.hurtT > 0) return false;
    dmg = Math.max(1, Math.round(dmg));
    P.hp = Math.max(0, P.hp - dmg); P.hurtT = 0.62; P.regenT = 0;
    if (kx || kz) { P.kx = kx || 0; P.kz = kz || 0; }
    pop(P.x, P.y + 6.6, P.z, "-" + dmg, "hurt");
    fx.pA.burst(P.x, P.y + 3.2, P.z, 9, { color: 0xff6a5a, color2: 0xffd0a0, size: 0.6, speed: 8, life: 0.35, gravity: 5, up: 0.6 });
    trauma = Math.min(1, trauma + 0.4); fovKick = Math.max(fovKick, 2);
    post.u.uHurt.value = Math.min(1, post.u.uHurt.value + 0.65);
    sfx("hurt", 0.9, 1);
    ML.setFlash(pMat, 1.5);
    if (P.hp <= 0) { P.dead = true; P.swingT = -1; endGame("ines"); }
    return true;
  }
  function damageLantern(dmg) {
    if (state.mode !== "playing" || state.lantern <= 0) return;
    dmg = Math.max(1, Math.round(dmg));
    state.lantern = Math.max(0, state.lantern - dmg);
    pop(rand(-2.5, 2.5), DECK_Y + 15, rand(-2.5, 2.5), "-" + dmg, "hurt", { life: 0.8 });
    ring({ x: 0, z: 0, y: DECK_Y + 0.4, r0: 2, r1: 11, life: 0.35, color: 0xff7a4a, opacity: 0.8 });
    trauma = Math.min(1, trauma + 0.16);
    sfx("orbHit", 0.5, 0.7);
    if (state.lantern <= 0) endGame("lantern");
  }

  /* ---------------------------------------------------------------- player update */
  function updatePlayer(dt) {
    var P = player;
    P.attackCd = Math.max(0, P.attackCd - dt);
    if (P.comboT > 0) { P.comboT -= dt; if (P.comboT <= 0) P.combo = 0; }
    P.pulseCd = Math.max(0, P.pulseCd - dt);
    P.dashCd = Math.max(0, P.dashCd - dt);
    P.hurtT = Math.max(0, P.hurtT - dt);
    P.pulseAnim = Math.max(0, P.pulseAnim - dt);
    P.regenT += dt;
    if (P.regenT > 5 && P.hp < P.maxHp && !P.dead) P.hp = Math.min(P.maxHp, P.hp + 5.5 * dt);
    ML.setFlash(pMat, P.hurtT > 0.44 ? (P.hurtT - 0.44) * 4 : 0);

    var cy = cam.yaw;
    var ix = ((keys.KeyD || keys.ArrowRight) ? 1 : 0) - ((keys.KeyA || keys.ArrowLeft) ? 1 : 0) + stick.x;
    var iz = ((keys.KeyW || keys.ArrowUp) ? 1 : 0) - ((keys.KeyS || keys.ArrowDown) ? 1 : 0) - stick.y;
    var il = Math.sqrt(ix * ix + iz * iz);
    if (il > 1) { ix /= il; iz /= il; il = 1; }
    var dx = -Math.sin(cy) * iz + Math.cos(cy) * ix;
    var dz = -Math.cos(cy) * iz - Math.sin(cy) * ix;
    var speed = 16.5 * (P.grounded ? 1 : 0.86);
    if (P.dashT > 0) {
      P.dashT -= dt;
      P.mvx = P.dashDx * 34; P.mvz = P.dashDz * 34;
      if (Math.random() < dt * 60) fx.pA.emit(P.x + rand(-0.4, 0.4), P.y + 2.2 + rand(0, 2), P.z + rand(-0.4, 0.4), { n: 1, color: 0x8fe6ff, color2: 0xffffff, size: 0.8, life: 0.28, spread: 0.4, up: 0.4, gravity: 0, jitter: 0.3 });
    } else {
      P.mvx = damp(P.mvx, dx * speed, 16, dt);
      P.mvz = damp(P.mvz, dz * speed, 16, dt);
    }
    if (P.attackCd <= 0 && (input.lmb || input.touchAtk || keys.KeyJ)) doAttack();

    P.x += (P.mvx + P.kx + P.lx) * dt;
    P.z += (P.mvz + P.kz + P.lz) * dt;
    P.kx = damp(P.kx, 0, 9, dt); P.kz = damp(P.kz, 0, 9, dt);
    P.lx = damp(P.lx, 0, 11, dt); P.lz = damp(P.lz, 0, 11, dt);

    var gy = groundY(P.x, P.z);
    if (!P.grounded) {
      P.vy -= 64 * dt; P.y += P.vy * dt;
      if (P.y <= gy) {
        P.y = gy; P.grounded = true;
        if (P.vy < -12) { dust(P.x, P.y, P.z, 7); sfx("land", 0.5, 1); trauma = Math.min(1, trauma + 0.06); }
        P.vy = 0;
      }
    } else {
      P.y = gy;
    }

    var pr = Math.hypot(P.x, P.z);
    if (pr > ISLAND_MAX) { P.x *= ISLAND_MAX / pr; P.z *= ISLAND_MAX / pr; }
    if (pr < SOLID_R) { var s = SOLID_R / (pr || 1); P.x *= s; P.z *= s; }
    for (var i = 0; i < world.colliders.length; i++) {
      var c = world.colliders[i], ddx = P.x - c.x, ddz = P.z - c.z, rr = c.r + 0.9;
      var d2 = ddx * ddx + ddz * ddz;
      if (d2 < rr * rr && d2 > 1e-5) { var d = Math.sqrt(d2), k = (rr - d) / d; P.x += ddx * k; P.z += ddz * k; }
    }

    var moving = false;
    if (P.dashT <= 0 && il > 0.12) {
      moving = true;
      if (P.swingT < 0) P.yaw = dampAngle(P.yaw, Math.atan2(-dx, -dz), 15, dt);
    }
    P.moving = damp(P.moving, moving ? 1 : 0, 12, dt);
    P.walkT += dt * (0.55 + P.moving * 0.9 + (P.dashT > 0 ? 1.2 : 0));
    if (P.swingT >= 0) { P.swingT += dt; if (P.swingT >= 0.26) P.swingT = -1; }
    posePlayer(dt);
  }
  function posePlayer(dt) {
    var P = player;
    var bob = P.grounded ? Math.abs(Math.sin(P.walkT * 9.5)) * 0.22 * P.moving : 0;
    pGroup.position.set(P.x, P.y + bob, P.z);
    pGroup.rotation.y = P.yaw;
    var lean = P.moving * 0.09 + (P.dashT > 0 ? 0.32 : 0);
    if (!P.grounded) lean = P.vy > 0 ? -0.06 : 0.12;
    pMesh.rotation.x = damp(pMesh.rotation.x, lean, 14, dt);
    pMesh.rotation.z = Math.sin(P.walkT * 9.5) * 0.035 * P.moving;
    pMesh.rotation.y = Math.sin(P.walkT * 4.75) * 0.08 * P.moving;
    var sw = P.swingT >= 0 ? clamp(P.swingT / 0.24, 0, 1) : -1;
    if (sw >= 0) {
      if (P.swingCombo === 3) {
        cutterPivot.rotation.set(-1.15 - Math.sin(sw * Math.PI) * 1.15, 0.1, 0.18);
      } else {
        var dirS = P.swingCombo === 2 ? -1 : 1;
        cutterPivot.rotation.set(-1.15 - Math.sin(sw * Math.PI) * 0.35, dirS * (1.15 - 2.3 * sw), 0.18 + Math.sin(sw * Math.PI) * 0.4);
      }
    } else {
      cutterPivot.rotation.x = damp(cutterPivot.rotation.x, -1.15 + P.moving * 0.12, 14, dt);
      cutterPivot.rotation.y = damp(cutterPivot.rotation.y, 0, 14, dt);
      cutterPivot.rotation.z = damp(cutterPivot.rotation.z, 0.18, 14, dt);
    }
    if (P.pulseAnim > 0) { var k = Math.sin((P.pulseAnim / 0.35) * Math.PI); pMesh.scale.set(1 + k * 0.08, 1 - k * 0.06, 1 + k * 0.08); }
    else pMesh.scale.set(1, 1, 1);

    // SEXTANT hovers behind-left of the view
    var cy = cam.yaw;
    var ox = -3.3, oz = 3.6, oy = 6.3 + Math.sin(time * 2.1) * 0.4;
    var wx = P.x + ox * Math.cos(cy) + oz * Math.sin(cy);
    var wz = P.z - ox * Math.sin(cy) + oz * Math.cos(cy);
    var wy = P.y + oy;
    if (!sextantInit) { sextantInit = true; sextantX = wx; sextantY = wy; sextantZ = wz; }
    sextantX = damp(sextantX, wx, 6, dt); sextantY = damp(sextantY, wy, 6, dt); sextantZ = damp(sextantZ, wz, 6, dt);
    sextant.position.set(sextantX, sextantY, sextantZ);
    sextant.rotation.y += dt * 0.9;
    sextant.rotation.x = Math.sin(time * 1.7) * 0.12;
  }

  /* ---------------------------------------------------------------- enemies */
  function acquireEnemyMesh(kind) {
    var d = ENEMIES[kind];
    var pool = pools[kind] || (pools[kind] = []);
    for (var i = 0; i < pool.length; i++) if (!pool[i].visible) { pool[i].visible = true; return pool[i]; }
    var g = new THREE.Group();
    var inner = ML.mesh(d.model, { ownMat: true, glow: d.glow || 3.0 });
    inner.scale.setScalar(d.scale);
    if (d.zoff) inner.position.z = d.zoff;
    g.add(inner);
    g.userData.mat = inner.material;
    g.userData.inner = inner;
    scene.add(g);
    pool.push(g);
    return g;
  }
  function spawnEnemy(kind, x, z, quiet) {
    var d = ENEMIES[kind]; if (!d) return null;
    if (x == null) { var a = Math.random() * TAU; var rr = WD.islandRadius(a) - 2.4 + rand(-1, 1.4); x = Math.cos(a) * rr; z = Math.sin(a) * rr; }
    var g = acquireEnemyMesh(kind);
    var hp = Math.round(d.hp * (1 + 0.035 * (state.night - 1)));
    var e = {
      kind: kind, def: d, obj: g, mat: g.userData.mat, x: x, z: z, y: groundY(x, z), yaw: 0, faceYaw: 0,
      hp: hp, maxHp: hp, r: d.r, t: rand(0, 10), seed: Math.random() * 10, state: "move", stateT: 0,
      atkCd: rand(0.2, 0.7), atkT: 0, chargeCd: rand(0.9, 2.2), stunT: 0, slowT: 0, burnT: 0, burnAcc: 0, burnDps: 4.5,
      flash: 0, kx: 0, kz: 0, walk: 0, target: d.face === "player" ? "player" : "lantern", retarget: rand(0, 0.4),
      dead: false, spawnT: 0, cdx: 0, cdz: 0, chargeHit: false, strafeDir: Math.random() < 0.5 ? 1 : -1
    };
    e.yaw = e.faceYaw = (d.face === "player" ? Math.atan2(-(player.x - x), -(player.z - z)) : Math.atan2(x, z)) + rand(-0.3, 0.3);
    g.position.set(x, e.y, z); g.rotation.set(0, e.yaw, 0); g.scale.setScalar(0.3);
    g.userData.inner.position.y = 0;
    g.userData.inner.rotation.set(0, 0, 0);
    ML.setFlash(e.mat, 0);
    enemies.push(e);
    if (!quiet) ring({ x: x, z: z, y: e.y + 0.15, r0: 0.5, r1: 3.4, life: 0.5, color: 0xffb060, opacity: 0.5 });
    return e;
  }
  function clampEnemy(e) {
    var r = Math.hypot(e.x, e.z);
    if (r > 58) { e.x *= 58 / r; e.z *= 58 / r; r = 58; }
    if (e.def.fly) return;
    var lim = LANTERN_R + e.r * 0.35 + (e.state === "charge" ? 0.6 : 0);
    if (r < lim) { var s = lim / (r || 1); e.x *= s; e.z *= s; }
  }
  function killEnemy(e, o) {
    o = o || {};
    if (!e || e.dead) return;
    e.dead = true; e.obj.visible = false; state.kills++;
    var d = e.def, y = e.y + d.top * 0.45;
    fx.pN.burst(e.x, y, e.z, 12, { color: d.fx, color2: 0x203040, size: 1.25, speed: 9, life: 0.55, gravity: 12, up: 0.7, drag: 1.6 });
    fx.pA.burst(e.x, y, e.z, 8, { color: d.fx, color2: 0xffffff, size: 0.7, speed: 10, life: 0.32, gravity: 4 });
    ring({ x: e.x, z: e.z, y: groundY(e.x, e.z) + 0.18, r0: 0.6, r1: e.r * 2.6, life: 0.32, color: d.fx, opacity: 0.7 });
    sfx("kill", 0.55, clamp(1.35 - e.r * 0.14, 0.55, 1.4));
    if (!o.noDrop) {
      for (var i = 0; i < d.salvage; i++) spawnPickup("enemy", e.x + rand(-1, 1), e.y + 2.5, e.z + rand(-1, 1), 1, rand(-5.5, 5.5), rand(9, 14.5), rand(-5.5, 5.5));
    }
    trauma = Math.min(1, trauma + 0.05);
  }
  function damageEnemy(e, amt, o) {
    o = o || {};
    if (!e || e.dead) return;
    amt = Math.max(1, Math.round(amt));
    e.hp -= amt; e.flash = 1;
    if (o.stun) {
      e.stunT = Math.max(e.stunT, o.stun);
      if (e.state === "charge" || e.state === "windup") { e.state = "move"; e.chargeCd = Math.max(e.chargeCd, 1.6); }
    }
    var km = e.kind === "plodder" ? 0.3 : e.kind === "brinejaw" ? 0.35 : 1;
    if (o.kb) {
      var dx = e.x - (o.fromX != null ? o.fromX : player.x), dz = e.z - (o.fromZ != null ? o.fromZ : player.z), l = Math.sqrt(dx * dx + dz * dz) || 1;
      e.kx += dx / l * o.kb * km; e.kz += dz / l * o.kb * km;
    }
    if (o.kbx != null) { e.kx += o.kbx * km; e.kz += o.kbz * km; }
    if (o.burn) { e.burnT = Math.max(e.burnT, o.burn); e.burnDps = o.burnDps || 4.5; }
    if (o.popup !== false) pop(e.x + rand(-0.5, 0.5), e.y + e.def.top + 0.5, e.z, String(amt), o.crit ? "crit" : (o.cls || "dmg"), { dx: rand(-0.4, 0.4) });
    sparks(e.x, e.y + e.def.top * 0.5, e.z, o.crit ? 0xffd27a : 0xfff0d0, o.crit ? 9 : 5, !!o.crit);
    if (e.hp <= 0) killEnemy(e);
  }
  function poseEnemy(e, dt) {
    var d = e.def, g = e.obj, inner = g.userData.inner;
    var gy = groundY(e.x, e.z);
    if (d.fly) e.y = damp(e.y, gy + d.fly + Math.sin(e.t * 2.2 + e.seed) * 0.55, 6, dt);
    else e.y = gy;
    var stunned = e.stunT > 0;
    var bobY = d.fly ? Math.sin(e.t * 3.1 + e.seed) * 0.35 : Math.abs(Math.sin(e.t * (e.kind === "skitter" ? 12 : e.kind === "plodder" ? 5 : 8) + e.seed)) * (d.bob || 0) * e.walk;
    var lunge = e.atkT > 0 ? Math.sin((e.atkT / 0.36) * Math.PI) : 0;
    var fx0 = -Math.sin(e.yaw), fz0 = -Math.cos(e.yaw);
    g.position.set(e.x + fx0 * lunge * 1.6, e.y + bobY + lunge * 0.25, e.z + fz0 * lunge * 1.6);
    var sk = Math.min(1, e.spawnT / 0.32); sk = 0.25 + 0.75 * (sk * sk * (3 - 2 * sk));
    g.scale.setScalar(sk);
    var yaw = e.yaw;
    if (d.serpent) yaw += Math.sin(e.t * 5.2 + e.seed) * d.serpent;
    if (stunned) yaw += Math.sin(e.t * 38) * 0.05;
    g.rotation.set(0, yaw, 0);
    inner.rotation.x = (d.fly ? 0.16 : 0.05) * e.walk + (e.state === "charge" ? 0.12 : 0);
    inner.rotation.z = stunned ? Math.sin(e.t * 34 + e.seed) * 0.09 : Math.sin(e.t * (d.fly ? 5 : 9) + e.seed) * 0.05;
    ML.setFlash(e.mat, e.flash * 1.5 + (stunned ? 0.2 + 0.16 * Math.sin(e.t * 20) : 0));
  }
  function updateEnemies(dt) {
    var n = enemies.length, i, e, d;
    for (i = 0; i < n; i++) {
      e = enemies[i]; if (e.dead) continue;
      d = e.def;
      e.t += dt; e.atkCd -= dt; e.chargeCd -= dt; e.spawnT += dt;
      e.flash = Math.max(0, e.flash - dt * 6);
      e.atkT = Math.max(0, e.atkT - dt);
      e.slowT = Math.max(0, e.slowT - dt);
      if (e.burnT > 0) {
        e.burnT -= dt; e.burnAcc += dt;
        if (e.burnAcc >= 0.45) { e.burnAcc = 0; damageEnemy(e, e.burnDps * 0.45, { popup: false }); if (e.dead) continue; }
        if (Math.random() < dt * 16) fx.pN.emit(e.x + rand(-0.9, 0.9), e.y + 1.0 + rand(0, d.top), e.z + rand(-0.9, 0.9), { n: 1, color: 0xff7a2c, color2: 0xffd24a, size: 0.7, life: 0.45, spread: 0.5, up: 2.4, gravity: -2, jitter: 0.3, drag: 1 });
      }
      if (e.stunT > 0) {
        e.stunT -= dt;
        e.x += e.kx * dt; e.z += e.kz * dt; e.kx = damp(e.kx, 0, 7, dt); e.kz = damp(e.kz, 0, 7, dt);
        clampEnemy(e);
        poseEnemy(e, dt);
        if (Math.random() < dt * 7) fx.pA.emit(e.x + rand(-1, 1), e.y + d.top * 0.6 + rand(-0.6, 0.8), e.z + rand(-1, 1), { n: 1, color: 0x8fe8ff, size: 0.5, life: 0.25, spread: 1.5, up: 1, gravity: 0, jitter: 0.2 });
        continue;
      }
      var slow = e.slowT > 0 ? 0.62 : 1;
      var spd = d.speed * slow;
      e.retarget -= dt;
      if (e.retarget <= 0) {
        e.retarget = 0.35;
        e.target = d.face === "player" ? "player" : ((!player.dead && dist2(e.x, e.z, player.x, player.z) < d.aggro) ? "player" : "lantern");
      }
      var tx = e.target === "player" ? player.x : 0, tz = e.target === "player" ? player.z : 0;
      var dx = tx - e.x, dz = tz - e.z, dl = Math.sqrt(dx * dx + dz * dz) || 1;
      var ux = dx / dl, uz = dz / dl;
      var moveX = 0, moveZ = 0, yawT = e.yaw, wantMove = 0;

      if (d.ranged) {
        var R = d.ranged;
        if (dl > R.keep + 1.5) { moveX = ux * spd; moveZ = uz * spd; wantMove = 1; }
        else if (dl < R.keep - 2.5) { moveX = -ux * spd * 0.9; moveZ = -uz * spd * 0.9; wantMove = 1; }
        else {
          if (Math.random() < dt * 0.35) e.strafeDir *= -1;
          moveX = -uz * spd * 0.5 * e.strafeDir; moveZ = ux * spd * 0.5 * e.strafeDir; wantMove = 0.6;
        }
        if (dl > 58) { moveX += ux * spd; moveZ += uz * spd; wantMove = 1; }
        yawT = Math.atan2(-ux, -uz);
        if (e.atkCd <= 0 && dl < R.range && !player.dead) {
          e.atkCd = R.cd * (e.slowT > 0 ? 1.3 : 1) * rand(0.9, 1.12);
          e.atkT = 0.32;
          var sy = e.y + d.top * 0.55 + 0.4, sx = e.x + ux * 2.4, sz = e.z + uz * 2.4;
          var tt = Math.max(0.12, dl / R.speed);
          var vy = (player.y + 3.2 - sy) / tt;
          spawnShot(sx, sy, sz, ux * R.speed, vy, uz * R.speed, R.dmg, R.r, d.shot);
          sfx("orb", d.asndV, d.asndP);
          fx.pA.burst(sx, sy, sz, 5, { color: SHOT_COL[d.shot], size: 0.7, speed: 5, life: 0.3, gravity: 0 });
        }
      } else if (d.charge) {
        var C = d.charge;
        if (e.state === "windup") {
          e.stateT -= dt; yawT = Math.atan2(-e.cdx, -e.cdz);
          if (e.stateT <= 0) { e.state = "charge"; e.stateT = C.dur; e.chargeHit = false; sfx(d.snd || "dash", 0.45, (d.sndP || 1) * 1.15); }
        } else if (e.state === "charge") {
          e.stateT -= dt;
          var cs = C.speed * (e.slowT > 0 ? 0.8 : 1);
          moveX = e.cdx * cs; moveZ = e.cdz * cs; yawT = Math.atan2(-e.cdx, -e.cdz); wantMove = 1;
          if (Math.random() < dt * 34) fx.pN.emit(e.x + rand(-1, 1), e.y + 0.4, e.z + rand(-1, 1), { n: 1, color: 0xdfe8f0, size: 1.5, life: 0.45, spread: 1.5, up: 1.2, gravity: 1.5, grow: 1.5, alpha: 0.4, jitter: 0.5 });
          var pd = dist2(e.x, e.z, player.x, player.z);
          if (!e.chargeHit && pd < e.r + 1.6) { e.chargeHit = true; hurtPlayer(C.dmg, e.cdx * 16, e.cdz * 16); }
          var cd0 = Math.hypot(e.x, e.z);
          if (e.stateT <= 0 || cd0 < LANTERN_R + e.r + 1.2) {
            if (cd0 < LANTERN_R + e.r + 2.6) damageLantern(Math.round(C.dmg * 0.4));
            e.state = "recover"; e.stateT = 0.42; e.chargeCd = C.cd * rand(0.9, 1.15);
            trauma = Math.min(1, trauma + 0.08);
          }
        } else if (e.state === "recover") {
          e.stateT -= dt; if (e.stateT <= 0) e.state = "move";
          yawT = Math.atan2(-ux, -uz);
        } else {
          yawT = Math.atan2(-ux, -uz);
          if (dl > C.min && dl < C.range && e.chargeCd <= 0 && !player.dead) {
            e.state = "windup"; e.stateT = C.windup; e.cdx = ux; e.cdz = uz; e.chargeHit = false;
            var wx = e.x + ux * Math.min(dl, 6), wz = e.z + uz * Math.min(dl, 6);
            disc({ x: wx, z: wz, y: groundY(wx, wz) + 0.18, r: 3.2, life: C.windup, tele: true, color: 0xff8a3c, opacity: 0.4 });
            sfx("orb", 0.32, e.kind === "brinejaw" ? 0.5 : 1.5);
          } else if (dl > C.min * 0.7) { moveX = ux * spd; moveZ = uz * spd; wantMove = 1; }
          else { moveX = -ux * spd * 0.45; moveZ = -uz * spd * 0.45; wantMove = 0.7; }
        }
      } else {
        var stop = (e.target === "player" ? 1.5 : LANTERN_R + e.r * 0.35) + d.range;
        yawT = Math.atan2(-ux, -uz);
        if (dl > stop) { moveX = ux * spd; moveZ = uz * spd; wantMove = 1; }
        else if (e.atkCd <= 0) {
          e.atkCd = d.atkCd * (e.slowT > 0 ? 1.35 : 1) * rand(0.9, 1.1);
          e.atkT = 0.36;
          if (e.target === "player") hurtPlayer(d.dmg, ux * 7, uz * 7);
          else {
            damageLantern(d.dmg);
            fx.pA.burst(ux * (LANTERN_R + 1.2), DECK_Y + 2 + rand(0, 3), uz * (LANTERN_R + 1.2), 6, { color: d.fx, size: 0.7, speed: 6, life: 0.3, gravity: 4 });
          }
          sfx(d.snd, d.sndV, d.sndP * rand(0.95, 1.08));
        }
      }

      e.x += (moveX + e.kx) * dt; e.z += (moveZ + e.kz) * dt;
      e.kx = damp(e.kx, 0, 7, dt); e.kz = damp(e.kz, 0, 7, dt);
      e.walk = damp(e.walk, wantMove, 10, dt);
      e.faceYaw = yawT;
      e.yaw = dampAngle(e.yaw, e.faceYaw, 9, dt);
      clampEnemy(e);
      poseEnemy(e, dt);
    }
    for (i = 0; i < n; i++) {
      e = enemies[i]; if (e.dead || e.state === "charge") continue;
      for (var j = i + 1; j < n; j++) {
        var b = enemies[j]; if (b.dead || b.state === "charge") continue;
        var ddx = b.x - e.x, ddz = b.z - e.z, rr = e.r + b.r;
        var dd = ddx * ddx + ddz * ddz;
        if (dd < rr * rr && dd > 1e-4) {
          var dl2 = Math.sqrt(dd), push = (rr - dl2) * 0.4 / dl2;
          e.x -= ddx * push; e.z -= ddz * push; b.x += ddx * push; b.z += ddz * push;
        }
      }
    }
  }

  /* ---------------------------------------------------------------- the Warden */
  function bossWaterY(x, z) { return Math.max(groundY(x, z), -2.3); }
  function spawnBoss() {
    if (!bossG) return;
    var sx = 0, sz = -64;
    bossG.visible = true;
    boss = {
      x: sx, z: sz, y: bossWaterY(sx, sz), yaw: 0, hp: 980, maxHp: 980, phase: 1, state: "enter", stateT: 2.4, t: 0,
      atkTimer: 0, canHit: false, plan: [0, 1, 0, 2], planIdx: 0, orbitA: -Math.PI / 2, orbitDir: 1, orbitR: 62,
      tx: sx, tz: sz, ty: 0, launchA: 0, strikeX: sx, strikeZ: sz, strikeY: 0, hitDone: false,
      waveT: 0, waveI: 0, waveN: 2, surgeHit: false, flash: 0, dead: false, expT: 0, summoned: false, retA: -Math.PI / 2
    };
    ML.setFlash(bossMat, 0);
    D.bossWrap.classList.remove("p2", "p3");
    D.bossSub.textContent = "Phase I";
    D.bossWrap.classList.remove("hidden");
    bossG.position.set(sx, boss.y, sz);
    state.bossStarted = true; state.bossDead = false;
  }
  function bossOrbit(b, dt, speed, faceCenter) {
    b.orbitA += b.orbitDir * speed / b.orbitR * dt;
    b.x = Math.cos(b.orbitA) * b.orbitR; b.z = Math.sin(b.orbitA) * b.orbitR;
    b.y = damp(b.y, bossWaterY(b.x, b.z), 3, dt);
    var tx = -Math.sin(b.orbitA) * b.orbitDir, tz = Math.cos(b.orbitA) * b.orbitDir;
    var ty = faceCenter ? Math.atan2(b.x, b.z) : Math.atan2(-tx, -tz);
    b.yaw = dampAngle(b.yaw, ty, 4.5, dt);
  }
  function startBossLunge(b) {
    b.state = "tele"; b.stateT = b.phase === 1 ? 1.35 : b.phase === 2 ? 1.2 : 1.05; b.canHit = false;
    var tx = player.x + player.mvx * 0.18, tz = player.z + player.mvz * 0.18;
    var r = Math.hypot(tx, tz); if (r > 50) { tx *= 50 / r; tz *= 50 / r; r = 50; }
    if (r < 3) { var a0 = Math.atan2(b.z, b.x); tx = Math.cos(a0) * 3; tz = Math.sin(a0) * 3; }
    b.tx = tx; b.tz = tz;
    b.launchA = Math.atan2(tz, tx);
    var ty = groundY(tx, tz);
    disc({ x: tx, z: tz, y: ty + 0.2, r: 7.2, life: b.stateT, tele: true, color: 0xff7a3c, opacity: 0.55 });
    ring({ x: tx, z: tz, y: ty + 0.24, r1: 7.2, life: b.stateT, hold: true, color: 0xff9a4a, opacity: 0.9 });
    sfx("horn", 0.3, 1.7);
  }
  function startBossVolley(b) {
    b.state = "volley"; b.canHit = false; b.waveN = b.phase === 1 ? 2 : 3; b.waveI = 0; b.waveT = 0.12;
    b.stateT = b.waveN * 0.42 + 0.4;
    sfx("roar", 0.4, 1.3);
  }
  function bossFireWave(b) {
    var n = b.phase === 1 ? 4 : 5, spd = b.phase === 1 ? 21 : 23, spread = 0.24;
    var hx = b.x, hz = b.z, hy = b.y + 3.4;
    var dx = player.x - hx, dz = player.z - hz;
    var base = Math.atan2(dz, dx);
    for (var i = 0; i < n; i++) {
      var a = base + (i / (n - 1) - 0.5) * 2 * spread;
      var sx = hx + Math.cos(a) * 5, sz = hz + Math.sin(a) * 5, sy = hy;
      var tt = Math.max(0.1, Math.hypot(player.x - sx, player.z - sz) / spd);
      var vy = (player.y + 3.0 - sy) / tt;
      spawnShot(sx, sy, sz, Math.cos(a) * spd, vy, Math.sin(a) * spd, 12, 1.05, "big");
    }
    fx.pA.burst(hx, hy, hz, 8, { color: 0xffb060, size: 1.2, speed: 9, life: 0.35, gravity: 0 });
    sfx("orb", 0.55, 0.6);
    b.yaw = Math.atan2(-dx, -dz);
  }
  function startBossSummon(b) {
    b.state = "summon"; b.canHit = false; b.stateT = 1.15; b.summoned = false;
    sfx("roar", 0.5, 1.1);
  }
  function bossSummon(n, cx, cz) {
    var ph = boss ? boss.phase : 1;
    var list = ph === 1 ? ["skitter", "skitter", "skitter", "skitter"] :
      ph === 2 ? ["skitter", "skitter", "gulp_eel", "gulp_eel"] : ["ridge_stalker", "ridge_stalker", "skitter", "skitter"];
    var dirA = Math.atan2(cz || 0, cx || 0);
    for (var i = 0; i < n; i++) {
      var a = dirA + (i - (n - 1) / 2) * 0.4 + rand(-0.12, 0.12);
      var rr = rand(41, 48);
      var x = Math.cos(a) * rr, z = Math.sin(a) * rr;
      var e = spawnEnemy(list[i % list.length], x, z, true);
      if (e) disc({ x: x, z: z, y: groundY(x, z) + 0.2, r: 3.2, life: 0.8, color: 0xff7a4a, opacity: 0.5 });
    }
  }
  function bossPhase(n) {
    var b = boss; if (!b) return;
    b.phase = n; b.canHit = false;
    D.bossSub.textContent = n === 2 ? "Phase II" : "Phase III";
    D.bossWrap.classList.toggle("p2", n === 2);
    D.bossWrap.classList.toggle("p3", n === 3);
    banner("THE WARDEN", n === 2 ? "RISES" : "RAGES", n === 2 ? "Phase II · faster lunges, more orbs" : "Phase III · the tide itself answers", true);
    sfx("roar"); trauma = Math.min(1, trauma + 0.6);
    b.state = "surge"; b.stateT = 1.3; b.surgeHit = false;
    b.plan = n === 2 ? [0, 1, 0, 2, 1, 0] : [0, 0, 1, 0, 2, 0, 1, 0];
    b.planIdx = 0;
    var ry = Math.max(b.y, 0.2) + 0.3;
    ring({ x: b.x, z: b.z, y: ry, r0: 8, r1: 96, life: 1.3, color: 0xff5a4a, opacity: 0.95, onHit: function (r) {
      if (b.surgeHit || !player.grounded || player.dead) return;
      var d = dist2(player.x, player.z, b.x, b.z);
      if (Math.abs(d - r) < 3.2) { b.surgeHit = true; hurtPlayer(10, (player.x - b.x) / (d || 1) * 10, (player.z - b.z) / (d || 1) * 10); }
    } });
    ring({ x: b.x, z: b.z, y: ry + 0.04, r0: 6, r1: 96, life: 1.3, color: 0xffc27a, opacity: 0.6, delay: 0.1 });
    disc({ x: b.x, z: b.z, y: ry, r: 12, life: 1.3, color: 0xff5a4a, opacity: 0.35, pulse: true });
    bossSummon(2, b.x, b.z);
    post.u.uFlash.value = Math.max(post.u.uFlash.value, 0.18);
  }
  function damageBoss(amt, o) {
    o = o || {};
    var b = boss;
    if (!b || b.dead || !b.canHit) return;
    amt = Math.max(1, Math.round(amt * (o.mult || 1)));
    b.hp -= amt; b.flash = 1;
    pop(b.x + rand(-2, 2), b.y + 8.2 + rand(0, 1.6), b.z + rand(-2, 2), String(amt), o.crit ? "crit" : "boss", { life: 0.9 });
    if (!o.silent) sfx(o.crit ? "hitHeavy" : "hit", 0.7, 0.72 + Math.random() * 0.1);
    fx.pA.burst(b.x + rand(-2, 2), b.y + 5.5, b.z + rand(-2, 2), 6, { color: 0xffd9a0, color2: 0xff7a3c, size: 1.3, speed: 9, life: 0.4 });
    if (b.hp <= 0) { b.hp = 0; bossDie(b); return; }
    if (b.phase === 1 && b.hp <= b.maxHp * 0.66) bossPhase(2);
    else if (b.phase === 2 && b.hp <= b.maxHp * 0.33) bossPhase(3);
  }
  function bossDie(b) {
    b.dead = true; b.canHit = false; b.state = "dying"; b.stateT = 2.2; b.expT = 0;
    banner("THE WARDEN", "FALLS", "The tide loses its grip", false);
    sfx("roar", 1, 0.7); trauma = Math.min(1, trauma + 0.8);
    D.bossSub.textContent = "Slain";
  }
  function updateBoss(dt) {
    if (!boss) return;
    var b = boss;
    b.t += dt; b.flash = Math.max(0, b.flash - dt * 5);
    if (b.state === "enter") {
      bossOrbit(b, dt, 11, true);
      b.stateT -= dt;
      if (b.stateT <= 0) { b.state = "cycle"; b.atkTimer = 1.2; }
    } else if (b.state === "cycle") {
      bossOrbit(b, dt, b.phase === 1 ? 10.5 : b.phase === 2 ? 13 : 16, true);
      b.atkTimer -= dt;
      if (b.atkTimer <= 0) {
        if (b.planIdx >= b.plan.length) b.planIdx = 0;
        var atk = b.plan[b.planIdx++ % b.plan.length];
        if (atk === 0) startBossLunge(b); else if (atk === 1) startBossVolley(b); else startBossSummon(b);
      }
    } else if (b.state === "tele") {
      b.stateT -= dt;
      var lx = Math.cos(b.launchA) * 61, lz = Math.sin(b.launchA) * 61;
      b.x = damp(b.x, lx, 4.4, dt); b.z = damp(b.z, lz, 4.4, dt); b.y = damp(b.y, bossWaterY(b.x, b.z), 4, dt);
      b.yaw = dampAngle(b.yaw, Math.atan2(-(b.tx - b.x), -(b.tz - b.z)), 9, dt);
      if (Math.random() < dt * 22) fx.pN.emit(b.x + rand(-4, 4), 1.2, b.z + rand(-4, 4), { n: 1, color: 0xbfe9ff, size: 2.2, life: 0.6, spread: 2, up: 3, gravity: 3, grow: 1.5, alpha: 0.5, jitter: 1 });
      if (b.stateT <= 0) {
        b.state = "strike"; b.stateT = 0.27;
        b.strikeX = b.x; b.strikeZ = b.z; b.strikeY = b.y; b.hitDone = false;
        b.ty = groundY(b.tx, b.tz);
        sfx("roar", 0.7, 0.9 + b.phase * 0.06);
      }
    } else if (b.state === "strike") {
      b.stateT -= dt;
      var k = 1 - Math.max(0, b.stateT) / 0.27, e2 = k * k;
      b.x = b.strikeX + (b.tx - b.strikeX) * e2; b.z = b.strikeZ + (b.tz - b.strikeZ) * e2; b.y = b.strikeY + (b.ty - b.strikeY) * e2;
      b.yaw = Math.atan2(-(b.tx - b.strikeX), -(b.tz - b.strikeZ));
      if (!b.hitDone) {
        var pd = dist2(b.x, b.z, player.x, player.z);
        if (pd < 5.8 + player.r) { b.hitDone = true; hurtPlayer(26, (player.x - b.x) / (pd || 1) * 15, (player.z - b.z) / (pd || 1) * 15); }
      }
      if (Math.random() < dt * 36) fx.pN.emit(b.x + rand(-3, 3), b.y + 1, b.z + rand(-3, 3), { n: 1, color: 0xcfe9f5, size: 2.4, life: 0.6, spread: 2, up: 3.5, gravity: 3, grow: 1.6, alpha: 0.5, jitter: 1 });
      if (b.stateT <= 0) {
        b.x = b.tx; b.z = b.tz; b.y = b.ty;
        if (!b.hitDone) {
          var td = dist2(player.x, player.z, b.tx, b.tz);
          if (td < 7.2 && player.y - b.ty < 3.2) { b.hitDone = true; hurtPlayer(26, (player.x - b.tx) / (td || 1) * 17, (player.z - b.tz) / (td || 1) * 17); }
        }
        ring({ x: b.x, z: b.z, y: b.y + 0.28, r0: 2, r1: 16, life: 0.5, color: 0xff8a3c, opacity: 0.95 });
        ring({ x: b.x, z: b.z, y: b.y + 0.34, r0: 1, r1: 10, life: 0.36, color: 0xffe2b0, opacity: 0.8, delay: 0.05 });
        disc({ x: b.x, z: b.z, y: b.y + 0.22, r: 7.2, life: 0.45, color: 0xff7a3c, opacity: 0.5 });
        fx.pN.burst(b.x, b.y + 1.2, b.z, 24, { color: 0xffb060, color2: 0xff6a2a, size: 2.4, speed: 15, life: 0.75, gravity: 12, up: 0.6 });
        fx.pA.burst(b.x, b.y + 1.6, b.z, 12, { color: 0xffd9a0, size: 1.3, speed: 11, life: 0.36 });
        trauma = Math.min(1, trauma + 0.85); fovKick = Math.max(fovKick, 5);
        post.u.uFlash.value = Math.max(post.u.uFlash.value, 0.16);
        sfx("slam"); sfx("roar", 0.5, 0.85);
        if (dist2(b.tx, b.tz, 0, 0) < 14) damageLantern(6);
        b.state = "exposed"; b.stateT = b.phase === 1 ? 3.1 : b.phase === 2 ? 2.6 : 2.2; b.canHit = true;
      }
    } else if (b.state === "exposed") {
      b.stateT -= dt; b.canHit = true;
      b.y = b.ty + Math.sin(b.t * 5) * 0.07;
      b.x = b.tx + Math.sin(b.t * 31) * 0.06; b.z = b.tz + Math.cos(b.t * 27) * 0.06;
      if (b.stateT <= 0) { b.canHit = false; b.state = "retreat"; b.stateT = 0.8; b.retA = Math.atan2(b.z, b.x); }
    } else if (b.state === "retreat") {
      b.stateT -= dt;
      var rx = Math.cos(b.retA) * 62, rz = Math.sin(b.retA) * 62;
      b.x = damp(b.x, rx, 3.4, dt); b.z = damp(b.z, rz, 3.4, dt); b.y = damp(b.y, bossWaterY(b.x, b.z), 3, dt);
      b.yaw = dampAngle(b.yaw, Math.atan2(-(rx - b.x), -(rz - b.z)), 5, dt);
      if (b.stateT <= 0) { b.orbitA = b.retA; b.state = "cycle"; b.atkTimer = b.phase === 1 ? 2.2 : b.phase === 2 ? 1.5 : 1.1; }
    } else if (b.state === "volley") {
      b.stateT -= dt; b.canHit = false;
      b.yaw = dampAngle(b.yaw, Math.atan2(-(player.x - b.x), -(player.z - b.z)), 6, dt);
      b.y = damp(b.y, bossWaterY(b.x, b.z), 3, dt);
      b.waveT -= dt;
      if (b.waveT <= 0 && b.waveI < b.waveN) { b.waveI++; b.waveT = 0.42; bossFireWave(b); }
      if (b.stateT <= 0) { b.state = "cycle"; b.atkTimer = b.phase === 1 ? 2.2 : 1.5; }
    } else if (b.state === "summon") {
      b.stateT -= dt; b.canHit = false;
      b.yaw = dampAngle(b.yaw, Math.atan2(-(player.x - b.x), -(player.z - b.z)), 5, dt);
      if (!b.summoned && b.stateT < 0.8) { b.summoned = true; bossSummon(b.phase === 1 ? 3 : 4, b.x, b.z); toast("THE WARDEN CALLS THE TIDE"); }
      if (b.stateT <= 0) { b.state = "cycle"; b.atkTimer = 1.8; }
    } else if (b.state === "surge") {
      b.stateT -= dt;
      b.y = damp(b.y, bossWaterY(b.x, b.z), 3, dt);
      if (b.stateT <= 0) { b.state = "cycle"; b.atkTimer = 1.1; }
    } else if (b.state === "dying") {
      b.stateT -= dt; b.canHit = false;
      b.yaw += Math.sin(b.t * 13) * dt * 1.6;
      b.x += Math.sin(b.t * 31) * dt * 3; b.z += Math.cos(b.t * 27) * dt * 3;
      b.y = damp(b.y, bossWaterY(b.x, b.z) + Math.sin(b.t * 9) * 0.4, 5, dt);
      b.expT -= dt;
      if (b.expT <= 0) {
        b.expT = 0.18;
        var ex = b.x + rand(-7, 7), ez = b.z + rand(-7, 7), ey = b.y + rand(1, 8);
        fx.pA.burst(ex, ey, ez, 14, { color: 0xffd27a, color2: 0xff6a2a, size: 1.5, speed: 14, life: 0.6, gravity: 3 });
        fx.pN.burst(ex, ey, ez, 10, { color: 0xffb060, size: 2.2, speed: 9, life: 0.7, gravity: 2 });
        trauma = Math.min(1, trauma + 0.25); sfx("hitHeavy", 0.7, rand(0.6, 0.9));
      }
      if (b.stateT <= 0) {
        fx.pA.burst(b.x, b.y + 4, b.z, 40, { color: 0xffe2b0, color2: 0x6ee7ff, size: 2.2, speed: 22, life: 0.9, gravity: 4 });
        ring({ x: b.x, z: b.z, y: b.y + 0.5, r0: 3, r1: 40, life: 0.9, color: 0xffd9a0, opacity: 1 });
        ring({ x: b.x, z: b.z, y: b.y + 0.6, r0: 2, r1: 24, life: 0.6, color: 0x6ee7ff, opacity: 0.9, delay: 0.08 });
        trauma = Math.min(1, trauma + 0.7); post.u.uFlash.value = Math.max(post.u.uFlash.value, 0.3);
        sfx("slam"); sfx("roar", 0.9, 0.6);
        bossG.visible = false; boss = null; state.bossDead = true; state.kills++;
        D.bossWrap.classList.add("hidden");
        for (var i = 0; i < enemies.length; i++) if (!enemies[i].dead) killEnemy(enemies[i]);
        waveCleared();
        return;
      }
    }
    if (!boss) return;
    bossG.position.set(b.x, b.y + Math.sin(b.t * 1.8) * 0.25, b.z);
    bossG.rotation.set(Math.sin(b.t * 2.3) * 0.03, b.yaw, Math.sin(b.t * 1.9) * 0.04);
    ML.setFlash(bossMat, b.flash * 1.4 + (b.state === "surge" ? 0.25 + 0.2 * Math.sin(b.t * 26) : 0) + (b.state === "dying" ? 0.3 + 0.25 * Math.sin(b.t * 30) : 0) + (b.state === "tele" ? 0.12 + 0.1 * Math.sin(b.t * 20) : 0));
  }

  /* ---------------------------------------------------------------- enemy orbs */
  function makeShot() {
    var mat = new THREE.SpriteMaterial({ map: glows.amber, color: 0xffffff, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
    var spr = new THREE.Sprite(mat);
    spr.visible = false; spr.renderOrder = 5; scene.add(spr);
    return { on: false, spr: spr, mat: mat, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, t: 0, dmg: 8, r: 0.8, kind: "tideray", seed: 0 };
  }
  function spawnShot(x, y, z, vx, vy, vz, dmg, r, kind) {
    var s = null;
    for (var i = 0; i < shots.length; i++) if (!shots[i].on) { s = shots[i]; break; }
    if (!s) { if (shots.length >= 56) return null; s = makeShot(); shots.push(s); }
    s.on = true; s.x = x; s.y = y; s.z = z; s.vx = vx; s.vy = vy; s.vz = vz; s.t = 0; s.dmg = dmg; s.r = r; s.kind = kind; s.seed = Math.random() * 10;
    s.mat.color.set(SHOT_COL[kind] || 0xffa24a);
    s.spr.scale.setScalar(r * 4.4); s.spr.position.set(x, y, z); s.spr.visible = true;
    return s;
  }
  function deactivateShot(s) { s.on = false; s.spr.visible = false; }
  function burstShot(s) {
    fx.pA.burst(s.x, s.y, s.z, 7, { color: SHOT_COL[s.kind] || 0xffa24a, size: 0.7, speed: 7, life: 0.3, gravity: 0 });
    ring({ x: s.x, z: s.z, y: Math.max(groundY(s.x, s.z), s.y - 1) + 0.2, r0: 0.3, r1: s.r * 3.4, life: 0.24, color: SHOT_COL[s.kind] || 0xffa24a, opacity: 0.6 });
    sfx("orbHit", 0.22, 1 + Math.random() * 0.2);
  }
  function updateShots(dt) {
    for (var i = 0; i < shots.length; i++) {
      var s = shots[i]; if (!s.on) continue;
      s.t += dt; s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt;
      s.spr.position.set(s.x, s.y, s.z);
      s.spr.scale.setScalar(s.r * 4.4 * (1 + 0.08 * Math.sin(s.t * 24 + s.seed)));
      if (Math.random() < dt * 20) fx.pA.emit(s.x, s.y, s.z, { n: 1, color: SHOT_COL[s.kind] || 0xffa24a, size: s.r * 0.9, life: 0.22, spread: 0.2, up: 0, gravity: 0, jitter: 0.2, alpha: 0.6 });
      var gy = groundY(s.x, s.z), kill = false;
      var pd = dist2(s.x, s.z, player.x, player.z);
      if (pd < s.r + 1.45 && s.y > player.y - 0.6 && s.y < player.y + 6.6) {
        if (!(player.dashT > 0 || player.hurtT > 0 || player.dead)) { hurtPlayer(s.dmg, s.vx * 0.5, s.vz * 0.5); kill = true; }
      }
      if (!kill && dist2(s.x, s.z, 0, 0) < s.r + 6.4 && s.y < DECK_Y + 15) { damageLantern(Math.max(1, Math.round(s.dmg * 0.5))); kill = true; }
      if (!kill && s.y < gy + 0.35) kill = true;
      if (!kill && s.t > 5) kill = true;
      if (!kill && Math.hypot(s.x, s.z) > 120) kill = true;
      if (kill) { burstShot(s); deactivateShot(s); }
    }
  }

  /* ---------------------------------------------------------------- scrap pickups */
  function spawnPickup(kind, x, y, z, val, vx, vy, vz) {
    for (var i = 0; i < pickups.length; i++) {
      var k = pickups[i]; if (k.on) continue;
      k.on = true; k.kind = kind; k.x = x; k.y = y; k.z = z; k.vx = vx || 0; k.vy = vy || 0; k.vz = vz || 0;
      k.val = val || 1; k.t = 0; k.seed = Math.random() * 10; k.settled = kind !== "enemy";
      return k;
    }
    return null;
  }
  function clearPickups() {
    for (var i = 0; i < pickups.length; i++) { pickups[i].on = false; pickupMesh.setMatrixAt(i, zeroM); }
    pickupMesh.instanceMatrix.needsUpdate = true;
  }
  function spawnCaches() {
    var n = 0, i, c, x, z;
    for (i = 0; i < 12 && n < 10; i++) {
      var a = i * TAU / 12 + rand(-0.16, 0.16) + 0.26;
      var r = 35 + (i % 3) * 4.5 + rand(-1.2, 1.2);
      x = Math.cos(a) * r; z = Math.sin(a) * r;
      if (WD.terrainHeight(x, z) < 0.7) continue;
      var bad = false;
      for (c = 0; c < world.colliders.length; c++) { var cc = world.colliders[c]; if (dist2(x, z, cc.x, cc.z) < cc.r + 2.6) { bad = true; break; } }
      if (bad) continue;
      if (spawnPickup("cache", x, groundY(x, z) + 1.25, z, 2)) n++;
    }
    for (var g = 0; n < 10 && g < 60; g++) {
      var a2 = rand(0, TAU), r2 = rand(36, 46);
      x = Math.cos(a2) * r2; z = Math.sin(a2) * r2;
      if (WD.terrainHeight(x, z) < 0.6) continue;
      if (spawnPickup("cache", x, groundY(x, z) + 1.25, z, 2)) n++;
    }
  }
  function collectPickup(k) {
    k.on = false; pickupMesh.setMatrixAt(k.idx, zeroM);
    addSalvage(k.val, true);
    pop(k.x, k.y + 0.8, k.z, "+" + k.val, "loot");
    sfx("pickup", 0.55, 1 + Math.min(0.5, k.val * 0.05) + Math.random() * 0.08);
    fx.pA.burst(k.x, k.y, k.z, 5, { color: 0xffd27a, size: 0.5, speed: 5, life: 0.32, gravity: 0 });
  }
  function updatePickups(dt) {
    for (var i = 0; i < pickups.length; i++) {
      var k = pickups[i]; if (!k.on) continue;
      k.t += dt;
      var gy = groundY(k.x, k.z);
      if (k.kind === "enemy" && !k.settled) {
        k.vy -= 34 * dt; k.x += k.vx * dt; k.y += k.vy * dt; k.z += k.vz * dt;
        if (k.y <= gy + 0.9) { k.y = gy + 0.9; if (Math.abs(k.vy) > 3.5) { k.vy = -k.vy * 0.4; k.vx *= 0.55; k.vz *= 0.55; } else { k.settled = true; k.vx = k.vy = k.vz = 0; } }
        var rr = Math.hypot(k.x, k.z); if (rr > 56) { k.x *= 56 / rr; k.z *= 56 / rr; }
      } else {
        k.y = gy + 1.15 + Math.sin(k.t * 2.6 + k.seed) * 0.3;
      }
      var dx = player.x - k.x, dz = player.z - k.z, d = Math.sqrt(dx * dx + dz * dz) || 1;
      var mag = k.kind === "cache" ? 5.4 : k.kind === "drill" ? 8.5 : 6.8;
      if (state.mode === "playing" && !state.overlay && k.t > 0.25 && !player.dead && d < mag) {
        var pull = (k.kind === "cache" ? 15 : 24) + (mag - d) * 3.5;
        k.x += dx / d * pull * dt; k.z += dz / d * pull * dt; k.y = damp(k.y, player.y + 3.0, 14, dt); k.settled = true;
        if (d < 2.1) { collectPickup(k); continue; }
      }
      if (k.t > 50) { k.on = false; pickupMesh.setMatrixAt(k.idx, zeroM); continue; }
      dummy.position.set(k.x, k.y, k.z);
      var sc = (1.0 + Math.sin(k.t * 4 + k.seed) * 0.12) * (k.kind === "cache" ? 1.25 : 1);
      dummy.scale.setScalar(sc); dummy.rotation.set(0.5, k.t * 2.4 + k.seed, 0); dummy.updateMatrix();
      pickupMesh.setMatrixAt(k.idx, dummy.matrix);
    }
    pickupMesh.instanceMatrix.needsUpdate = true;
  }

  /* ---------------------------------------------------------------- forge machines */
  function setMachineMesh(b, lvl) {
    if (b.mesh) { b.group.remove(b.mesh); b.mat.dispose(); b.mesh = null; }
    var def = b.def, isUp = lvl >= 2 && def.upModel;
    var mat = ML.makeMaterial({ glow: 3.0, roughness: 0.6, metalness: 0.24 });
    var mesh = new THREE.Mesh(ML.geoms[isUp ? def.upModel : def.model], mat);
    mesh.scale.setScalar(isUp ? def.upScale : def.scale);
    mesh.castShadow = true; mesh.receiveShadow = true;
    b.group.add(mesh);
    b.mesh = mesh; b.mat = mat;
  }
  function makeMachine(i, lvl) {
    var def = MACHINES[i], pad = world.pads[i];
    var g = new THREE.Group();
    g.position.set(pad.x, pad.top, pad.z);
    g.rotation.y = pad.yaw;
    scene.add(g);
    var b = { i: i, def: def, lvl: lvl, group: g, mesh: null, mat: null, t: rand(0.15, 0.9), zapCd: 0, anim: 0 };
    setMachineMesh(b, lvl);
    return b;
  }
  function padTop(b) { var pad = world.pads[b.i]; return { x: pad.x, z: pad.z, y: pad.top }; }
  function nearestTo(x, z, maxR, strongest) {
    var best = null, bv = strongest ? -1 : 1e9;
    for (var i = 0; i < enemies.length; i++) {
      var e = enemies[i]; if (e.dead) continue;
      var d = dist2(e.x, e.z, x, z) - e.r;
      if (d > maxR) continue;
      if (strongest ? e.hp > bv : d < bv) { bv = strongest ? e.hp : d; best = e; }
    }
    return best;
  }
  function fireTidal(b, px, py, pz) {
    var hit = false, i, e;
    for (i = 0; i < enemies.length; i++) { e = enemies[i]; if (e.dead) continue; if (dist2(e.x, e.z, px, pz) < 26 + e.r * 0.5) { hit = true; damageEnemy(e, 10, { kb: 7.5, fromX: px, fromZ: pz }); } }
    if (boss && boss.canHit && dist2(boss.x, boss.z, px, pz) < 27) { hit = true; damageBoss(8, { silent: true }); }
    ring({ x: px, z: pz, y: py + 0.25, r0: 1.5, r1: 26, life: 0.65, color: 0x6ee7ff, opacity: 0.85 });
    ring({ x: px, z: pz, y: py + 0.3, r0: 1, r1: 18, life: 0.5, color: 0xd8fbff, opacity: 0.6, delay: 0.06 });
    disc({ x: px, z: pz, y: py + 0.2, r: 24, life: 0.6, color: 0x6ee7ff, opacity: 0.22 });
    fx.pA.burst(px, py + 2, pz, 14, { color: 0x6ee7ff, color2: 0xffffff, size: 0.9, speed: 15, life: 0.55, gravity: 2, up: 0.3 });
    sfx("tidal", hit ? 0.7 : 0.32); if (hit) trauma = Math.min(1, trauma + 0.14);
  }
  function fireEmber(b, px, py, pz) {
    var hit = false, i, e;
    for (i = 0; i < enemies.length; i++) { e = enemies[i]; if (e.dead) continue; if (dist2(e.x, e.z, px, pz) < 18.5 + e.r) { hit = true; damageEnemy(e, 28, { burn: 3, burnDps: 4.5, cls: "crit" }); } }
    if (boss && boss.canHit && dist2(boss.x, boss.z, px, pz) < 20) { hit = true; damageBoss(17, { silent: true }); }
    ring({ x: px, z: pz, y: py + 0.25, r0: 2, r1: 18.5, life: 0.55, color: 0xff7a2c, opacity: 0.95 });
    disc({ x: px, z: pz, y: py + 0.2, r: 17, life: 0.5, color: 0xff7a2c, opacity: 0.35 });
    pillar({ x: px, y: py + 1, z: pz, rBottom: 6.5, h: 26, life: 0.5, color: 0xffa24a, opacity: 0.85 });
    fx.pN.burst(px, py + 3, pz, 20, { color: 0xffb060, color2: 0xff5a2a, size: 2, speed: 16, life: 0.7, gravity: -3, up: 0.8 });
    fx.pA.burst(px, py + 4, pz, 14, { color: 0xffd27a, size: 1.1, speed: 13, life: 0.45 });
    sfx("ember"); trauma = Math.min(1, trauma + 0.35); fovKick = Math.max(fovKick, 2);
    return hit;
  }
  function updateMachines(dt) {
    for (var key in state.built) {
      var b = state.built[key]; if (!b) continue;
      var id = b.def.id, T = padTop(b), px = T.x, pz = T.z, py = T.y, lvl = b.lvl, i, e;
      b.t -= dt; b.anim += dt; b.zapCd -= dt;
      ML.setGlow(b.mat, 2.7 + 0.5 * Math.sin(b.anim * 3.1 + b.i));
      if (id === "floodlight") {
        for (i = 0; i < enemies.length; i++) { e = enemies[i]; if (!e.dead && dist2(e.x, e.z, px, pz) < 16.5 + e.r) e.slowT = 0.16; }
        if (Math.random() < dt * 3) { ring({ x: px, z: pz, y: py + 0.15, r0: 13, r1: 16.5, life: 1.1, color: 0xffe0a0, opacity: 0.22 }); fx.pA.emit(px + rand(-0.4, 0.4), py + 6.2, pz + rand(-0.4, 0.4), { n: 1, color: 0xfff0c0, size: 0.5, life: 0.9, spread: 1.2, up: 1.5, gravity: -1.5, alpha: 0.7, jitter: 0.2 }); }
      } else if (id === "battery") {
        if (b.zapCd <= 0) {
          var zt = null, zd = 12.4;
          for (i = 0; i < enemies.length; i++) { e = enemies[i]; if (e.dead) continue; var dl = Math.hypot(e.x, e.z) - e.r; if (dl < zd) { zd = dl; zt = e; } }
          if (zt) {
            b.zapCd = 0.45;
            fx.bolts.zap(px, py + 7.5, pz, zt.x, zt.y + zt.def.top * 0.5, zt.z, 0x9fe8ff, 0.16);
            damageEnemy(zt, 12, { cls: "info" }); sfx("zap", 0.3, 1.35);
          }
        }
      } else if (id === "drill") {
        if (b.t <= 0) {
          b.t = lvl >= 2 ? 1.5 : 3.0;
          spawnPickup("drill", px + rand(-1.6, 1.6), py + 3.2, pz + rand(-1.6, 1.6), 1);
          fx.pA.burst(px, py + 4.2, pz, 4, { color: 0xffd27a, size: 0.5, speed: 4, life: 0.35, gravity: 5 });
        }
      } else if (id === "bio") {
        if (b.t <= 0) {
          var did = false;
          if (player.hp < player.maxHp && !player.dead) { player.hp = Math.min(player.maxHp, player.hp + 8); pop(player.x, player.y + 6.6, player.z, "+8", "heal"); did = true; }
          if (state.lantern < 100) { state.lantern = Math.min(100, state.lantern + 2); pop(0, DECK_Y + 15.5, 0, "+2", "heal"); did = true; }
          if (did) {
            b.t = 5;
            ring({ x: 0, z: 0, y: DECK_Y + 0.4, r0: 2, r1: 10, life: 0.5, color: 0x7df2b8, opacity: 0.7 });
            ring({ x: px, z: pz, y: py + 0.2, r0: 1, r1: 8, life: 0.5, color: 0x7df2b8, opacity: 0.6 });
            fx.pA.burst(px, py + 5, pz, 8, { color: 0x7df2b8, size: 0.6, speed: 5, life: 0.6, gravity: -3 });
            sfx("heal", 0.6);
          } else b.t = 1;
        }
      } else if (id === "arc") {
        if (b.t <= 0) {
          var at = nearestTo(px, pz, 32, false);
          var bossT = boss && boss.canHit && dist2(boss.x, boss.z, px, pz) < 33;
          if (at || bossT) {
            b.t = lvl >= 2 ? 2.0 : 3.2;
            if (at) {
              fx.bolts.zap(px, py + 9.5, pz, at.x, at.y + at.def.top * 0.5, at.z, 0x9fe8ff, 0.2);
              sparks(at.x, at.y + at.def.top * 0.5, at.z, 0x9fe8ff, 8, true);
              damageEnemy(at, lvl >= 2 ? 34 : 20, { cls: lvl >= 2 ? "crit" : "dmg" });
              if (lvl >= 2) {
                var ct = null, cd = 9.5;
                for (var j = 0; j < enemies.length; j++) { var e2 = enemies[j]; if (e2.dead || e2 === at) continue; var dc = dist2(e2.x, e2.z, at.x, at.z) - e2.r; if (dc < cd) { cd = dc; ct = e2; } }
                if (ct) { fx.bolts.zap(at.x, at.y + at.def.top * 0.5, at.z, ct.x, ct.y + ct.def.top * 0.5, ct.z, 0xd6c2ff, 0.18); damageEnemy(ct, 18, {}); }
              }
            } else {
              fx.bolts.zap(px, py + 9.5, pz, boss.x, boss.y + 5, boss.z, 0x9fe8ff, 0.22);
              sparks(boss.x, boss.y + 5, boss.z, 0x9fe8ff, 8, true);
              damageBoss(12, { silent: true });
            }
            sfx("zap", 0.6, 1); trauma = Math.min(1, trauma + 0.05);
          } else b.t = 0;
        }
      } else if (id === "tidal") {
        if (b.t <= 0) { b.t = 5.5; fireTidal(b, px, py, pz); }
      } else if (id === "ember") {
        if (b.t <= 0) { b.t = 6.5; if (!fireEmber(b, px, py, pz)) b.t = 0.4; }
      } else if (id === "solar") {
        if (b.t <= 0) {
          var st = nearestTo(px, pz, 38, true);
          var sBoss = boss && boss.canHit && dist2(boss.x, boss.z, px, pz) < 40;
          if (st || sBoss) {
            b.t = 7;
            var tgx, tgy, tgz;
            if (st) { tgx = st.x; tgy = st.y + st.def.top * 0.5; tgz = st.z; } else { tgx = boss.x; tgy = boss.y + 5.5; tgz = boss.z; }
            fx.bolts.zap(px, py + 9, pz, tgx, tgy, tgz, 0xffe6a0, 0.26);
            pillar({ x: tgx, y: groundY(tgx, tgz), z: tgz, rBottom: 1.7, h: 34, life: 0.5, color: 0xffe6a0, opacity: 0.95 });
            ring({ x: tgx, z: tgz, y: groundY(tgx, tgz) + 0.22, r0: 0.6, r1: 6, life: 0.4, color: 0xffe6a0, opacity: 0.9 });
            fx.pA.burst(tgx, tgy, tgz, 14, { color: 0xffe6a0, color2: 0xffffff, size: 1.0, speed: 12, life: 0.45, gravity: 2 });
            sfx("sun", 0.65);
            if (st) damageEnemy(st, 36, { crit: true }); else damageBoss(22, {});
            trauma = Math.min(1, trauma + 0.1);
          } else b.t = 0;
        }
      }
    }
  }

  /* ---------------------------------------------------------------- run flow */
  function clearRun() {
    var i, k;
    for (i = 0; i < enemies.length; i++) if (enemies[i].obj) enemies[i].obj.visible = false;
    enemies.length = 0;
    for (k in pools) for (var j = 0; j < pools[k].length; j++) pools[k][j].visible = false;
    if (boss) { bossG.visible = false; boss = null; }
    D.bossWrap.classList.add("hidden"); D.bossWrap.classList.remove("p2", "p3");
    for (i = 0; i < shots.length; i++) { shots[i].on = false; shots[i].spr.visible = false; }
    clearPickups();
    for (k in state.built) { var b = state.built[k]; if (b) { scene.remove(b.group); if (b.mat) b.mat.dispose(); } }
    state.built = {}; state.hasBattery = false;
    fx.decals.clear(); fx.pA.clear(); fx.pN.clear(); fx.popups.clear();
    fx.slashes.pool.forEach(function (it) { it.on = false; it.pivot.visible = false; });
    fx.bolts.pool.forEach(function (it) { it.on = false; it.line.visible = false; });
    D.toast.innerHTML = ""; D.speech.classList.add("hidden");
    hitstop = 0; trauma = 0; fovKick = 0;
  }
  function resetRun() {
    state.runId++;
    clearRun();
    state.phase = "prep"; state.night = 1; state.prepT = WAVES[0].prep; state.salvage = 14; state.totalSalvage = 0; state.kills = 0;
    state.builtCount = 0; state.time = 0; state.lantern = 100; state.bossStarted = false; state.bossDead = false; state.queue = []; state.spawnT = 0; state.cleared = false;
    var P = player;
    P.x = 0; P.z = 11.5; P.y = DECK_Y; P.vy = 0; P.yaw = 0; P.hp = P.maxHp; P.dead = false; P.grounded = true;
    P.mvx = P.mvz = P.kx = P.kz = P.lx = P.lz = 0; P.hurtT = 0; P.regenT = 0; P.attackCd = 0; P.comboT = 0; P.combo = 0; P.swingT = -1; P.pulseCd = 0; P.pulseAnim = 0; P.dashT = 0; P.dashCd = 0; P.moving = 0;
    ML.setFlash(pMat, 0); pMesh.scale.set(1, 1, 1);
    cam.yaw = 0; cam.pitch = 0.4; cam.dist = 28; cam.tx = P.x; cam.ty = P.y + 5.6; cam.tz = P.z; cam.orbit = 0.7;
    hudCache.l = hudCache.h = hudCache.p = hudCache.d = hudCache.b = -1;
    D.hurt.className = ""; D.banner.classList.remove("show");
    post.u.uFade.value = 0; post.u.uFlash.value = 0; post.u.uHurt.value = 0;
    world.snapTime("dusk"); world.setTime("dusk");
    input.lmb = false; input.touchAtk = false; stick.x = stick.y = 0; stick.id = null;
    D.stickKnob.style.transform = ""; D.stickBase.classList.remove("active");
    D.hintBar.classList.remove("fade");
    spawnCaches();
    posePlayer(0.016);
  }
  function startGame() {
    audio.unlock();
    var ids = ["title", "over", "win", "pause", "forge", "how"];
    for (var i = 0; i < ids.length; i++) D[ids[i]].classList.add("hidden");
    state.overlay = null;
    resetRun();
    state.mode = "playing";
    document.body.classList.add("playing");
    D.hud.classList.remove("hidden");
    D.hud.classList.remove("bossUp");
    startPrep(true);
    syncTouchUI();
    sfx("click");
  }
  function startPrep(first) {
    state.phase = "prep";
    var w = WAVES[Math.min(5, state.night - 1)];
    state.prepT = w.prep;
    world.setTime("dusk"); audio.setMusic("prep");
    banner(first ? "NIGHT 1 OF 6 · PREPARE" : "NIGHT " + state.night + " · PREPARE", w.title, "Gather scrap on the beach · Press B to open the Forge");
  }
  function buildQueue(w) {
    var q = [];
    for (var i = 0; i < w.list.length; i++) {
      var it = w.list[i];
      for (var k = 0; k < it[1]; k++) q.push({ t: Math.max(0.25, it[2] + k * it[3] + rand(-0.15, 0.15)), kind: it[0] });
    }
    q.sort(function (a, b) { return a.t - b.t; });
    return q;
  }
  function startWave(auto) {
    if (state.phase !== "prep" || state.mode !== "playing") return false;
    if (!auto) {
      var bonus = Math.max(0, Math.min(8, Math.floor(state.prepT)));
      if (bonus > 0) { addSalvage(bonus); pop(player.x, player.y + 7, player.z, "+" + bonus + " scrap", "loot"); toast("Called the tide early · +" + bonus + " scrap"); sfx("pickup", 0.8, 1.1); }
    }
    state.phase = "wave"; state.spawnT = 0; state.queue = []; state.cleared = false; state.bossStarted = false; state.bossDead = false;
    var w = WAVES[state.night - 1];
    world.setTime("night");
    sfx("horn", 0.85);
    if (w.boss) { banner("NIGHT 6", w.title, w.sub, true); audio.setMusic("boss"); spawnBoss(); }
    else { state.queue = buildQueue(w); banner("NIGHT " + state.night, w.title, w.sub, false); audio.setMusic("night"); }
    post.u.uFlash.value = Math.max(post.u.uFlash.value, 0.08);
    return true;
  }
  function callTide() {
    if (state.mode !== "playing" || state.overlay || state.phase !== "prep" || player.dead) return false;
    return startWave(false);
  }
  function waveCleared() {
    if (state.phase !== "wave" || state.mode !== "playing") return;
    state.phase = "cleared";
    var w = WAVES[state.night - 1], bonus = w.bonus || 0, i;
    if (bonus > 0) { addSalvage(bonus); pop(0, DECK_Y + 16, 0, "+" + bonus + " scrap", "loot", { life: 1.2 }); }
    for (i = 0; i < shots.length; i++) if (shots[i].on) { burstShot(shots[i]); deactivateShot(shots[i]); }
    state.queue = []; state.night++;
    if (state.night > 6) { win(); return; }
    var healed = Math.min(player.maxHp - player.hp, 20);
    if (healed > 0 && !player.dead) { player.hp += healed; pop(player.x, player.y + 6.6, player.z, "+" + Math.round(healed), "heal"); }
    if (state.lantern < 100) { var lh = Math.min(12, 100 - state.lantern); state.lantern += lh; pop(0, DECK_Y + 15.5, 0, "+" + Math.round(lh), "heal"); }
    enemies.length = 0;
    sfx("clear", 0.9);
    state.phase = "prep";
    world.setTime("dusk"); audio.setMusic("prep");
    state.prepT = WAVES[state.night - 1].prep;
    banner("NIGHT " + (state.night - 1) + " CLEARED", "Tide falls back", "+" + bonus + " scrap · Lantern mended · Press B to open the Forge");
    spawnCaches();
  }
  function win() {
    state.mode = "won"; state.overlay = null; state.phase = "prep";
    document.body.classList.remove("playing");
    D.hud.classList.add("hidden"); D.pause.classList.add("hidden"); D.forge.classList.add("hidden"); D.how.classList.add("hidden");
    syncTouchUI();
    world.setTime("dawn"); audio.setMusic("won"); sfx("victory");
    var isBest = saveBest(true);
    D.winTime.textContent = fmtTime(state.time);
    D.winScrap.textContent = String(state.totalSalvage);
    D.winBuilt.textContent = String(state.builtCount);
    D.winBest.textContent = isBest ? "New best watch — dawn held in " + fmtTime(state.time) + "!" : "Dawn held. Best watch kept.";
    input.lmb = false; input.touchAtk = false; player.swingT = -1; cam.orbit = 0.4;
    var rid = state.runId;
    setTimeout(function () { if (state.mode === "won" && state.runId === rid) D.win.classList.remove("hidden"); }, 700);
  }
  function endGame(reason) {
    if (state.mode !== "playing") return;
    state.mode = "over"; state.overlay = null;
    D.pause.classList.add("hidden"); D.forge.classList.add("hidden"); D.how.classList.add("hidden");
    document.body.classList.remove("playing"); syncTouchUI();
    input.lmb = false; input.touchAtk = false; keys = {};
    audio.setMusic("lost"); sfx("defeat");
    saveBest(false);
    var held = state.night - 1;
    D.overTitle.textContent = reason === "lantern" ? "The Lantern went dark" : "Ines has fallen";
    D.overWhy.textContent = reason === "lantern" ? "The tide overran the ring on night " + state.night + ". The Warden still waits." : "Without its keeper the Lantern gutters out on night " + state.night + ".";
    D.overNight.textContent = held + " / 6";
    D.overScrap.textContent = String(state.totalSalvage);
    D.overBuilt.textContent = String(state.builtCount);
    state.overId = state.runId;
    setTimeout(function () {
      if (state.mode !== "over" || state.runId !== state.overId) return;
      D.over.classList.remove("hidden");
      D.hud.classList.add("hidden");
    }, 1000);
  }
  function goTitle() {
    state.runId++;
    state.mode = "title"; state.overlay = null;
    clearRun();
    var P = player; P.dead = false; P.swingT = -1; P.hurtT = 0; P.hp = P.maxHp; P.mvx = P.mvz = P.kx = P.kz = P.lx = P.lz = 0; P.moving = 0;
    P.x = 0; P.z = 11.5; P.y = DECK_Y; P.yaw = 0; P.grounded = true; P.vy = 0;
    cam.orbit = 0.7; cam.yaw = 0; cam.pitch = 0.4; cam.dist = 28; cam.tx = 0; cam.ty = DECK_Y + 5.6; cam.tz = 11.5;
    ML.setFlash(pMat, 0); pMesh.scale.set(1, 1, 1);
    var ids = ["over", "win", "pause", "forge", "how"];
    for (var i = 0; i < ids.length; i++) D[ids[i]].classList.add("hidden");
    D.title.classList.remove("hidden");
    D.hud.classList.add("hidden"); D.hud.classList.remove("bossUp");
    D.hurt.className = ""; D.banner.classList.remove("show");
    document.body.classList.remove("playing");
    refreshBest();
    world.snapTime("dusk"); world.setTime("dusk");
    audio.setMusic("title");
    input.lmb = false; input.touchAtk = false; keys = {}; hitstop = 0; trauma = 0; fovKick = 0;
    post.u.uFlash.value = 0; post.u.uHurt.value = 0; post.u.uFade.value = 0;
    syncTouchUI();
  }

  /* ---------------------------------------------------------------- camera */
  var camLook = new THREE.Vector3(0, 9, 0);
  function updateCamera(dt) {
    var P = player, cx, cy, cz;
    if (state.mode === "title") {
      cam.orbit += dt * 0.075;
      var a = cam.orbit + 0.5;
      cx = Math.cos(a) * 66; cz = Math.sin(a) * 66; cy = 23 + Math.sin(time * 0.12) * 2.5;
      camera.position.x = damp(camera.position.x, cx, 3, dt); camera.position.y = damp(camera.position.y, cy, 3, dt); camera.position.z = damp(camera.position.z, cz, 3, dt);
      camLook.set(0, 10.5, 0); camera.lookAt(camLook);
    } else if (state.mode === "won") {
      cam.orbit += dt * 0.11;
      var a2 = cam.orbit + 2.2;
      cx = Math.cos(a2) * 46; cz = Math.sin(a2) * 46; cy = 19 + Math.sin(time * 0.2) * 1.5;
      camera.position.x = damp(camera.position.x, cx, 2, dt); camera.position.y = damp(camera.position.y, cy, 2, dt); camera.position.z = damp(camera.position.z, cz, 2, dt);
      camLook.set(0, 11, 0); camera.lookAt(camLook);
    } else {
      cam.tx = damp(cam.tx, P.x, 11, dt); cam.ty = damp(cam.ty, P.y + 5.6, 9, dt); cam.tz = damp(cam.tz, P.z, 11, dt);
      if (state.mode === "playing" && !state.overlay) {
        if (keys.KeyQ) cam.yaw += 2.3 * dt;
        if (keys.KeyE) cam.yaw -= 2.3 * dt;
      }
      var asp = camera.aspect || 1.6;
      var fit = asp < 1.1 ? 1 + (1.1 - asp) * 0.62 : 1;
      var cd = cam.dist * fit;
      var cp = Math.cos(cam.pitch), sp = Math.sin(cam.pitch);
      cx = cam.tx + Math.sin(cam.yaw) * cp * cd; cz = cam.tz + Math.cos(cam.yaw) * cp * cd; cy = cam.ty + sp * cd + 1.2;
      var minY = Math.max(groundY(cx, cz) + 2.6, 2.4);
      if (cy < minY) cy = minY;
      var l = state.mode === "over" ? 2.5 : 12;
      camera.position.x = damp(camera.position.x, cx, l, dt); camera.position.y = damp(camera.position.y, cy, l, dt); camera.position.z = damp(camera.position.z, cz, l, dt);
      camLook.set(cam.tx, cam.ty + 0.6, cam.tz); camera.lookAt(camLook);
    }
    if (trauma > 0) {
      var sh = trauma * trauma;
      camera.position.x += Math.sin(time * 63.2) * sh * 0.9;
      camera.position.y += Math.sin(time * 71.7 + 1.3) * sh * 0.7;
      camera.position.z += Math.sin(time * 57.1 + 2.4) * sh * 0.9;
      camera.rotation.z += Math.sin(time * 67.3) * sh * 0.022;
    }
    var tf = 55 + fovKick + (camera.aspect < 1 ? (1 - camera.aspect) * 16 : 0);
    if (Math.abs(camera.fov - tf) > 0.02) { camera.fov = damp(camera.fov, tf, 9, dt); camera.updateProjectionMatrix(); }
  }

  /* ---------------------------------------------------------------- NPCs + speech */
  var speechCur = "";
  function updateNPCs(dt) {
    var P = player, near = null, nd = 7.6;
    for (var i = 0; i < npcs.length; i++) {
      var n = npcs[i];
      n.t += dt;
      var d = dist2(P.x, P.z, n.x, n.z);
      n.group.position.y = n.y + Math.sin(n.t * 1.6 + i) * 0.04;
      if (d < 11 && d > 0.01) n.yaw = dampAngle(n.yaw, Math.atan2(-(P.x - n.x), -(P.z - n.z)), 4, dt);
      else n.yaw = dampAngle(n.yaw, n.spot.yaw * Math.PI / 180, 2, dt);
      n.group.rotation.y = n.yaw;
      if (state.mode === "playing" && !state.overlay && d < nd) { nd = d; near = n; }
    }
    if (near) {
      var li = Math.floor((state.time + near.t * 0.3) / 5.5) % near.spot.lines.length;
      var s = near.spot.name + "|" + near.spot.lines[li];
      if (speechCur !== s) { speechCur = s; D.speechName.textContent = near.spot.name; D.speechTxt.textContent = near.spot.lines[li]; }
      D.speech.classList.remove("hidden");
    } else if (speechCur !== "") { speechCur = ""; D.speech.classList.add("hidden"); }
  }

  /* ---------------------------------------------------------------- HUD */
  function updateHUD() {
    if (state.mode !== "playing" && state.mode !== "over") return;
    var u;
    u = Math.round(clamp(state.lantern / 100, 0, 1) * 400) / 400; if (hudCache.l !== u) { hudCache.l = u; D.lanternFill.style.transform = "scaleX(" + u + ")"; }
    txt(D.lanternTxt, String(Math.ceil(state.lantern)));
    cls(D.lanternBar, "low", state.lantern < 30);
    u = Math.round(clamp(player.hp / player.maxHp, 0, 1) * 400) / 400; if (hudCache.h !== u) { hudCache.h = u; D.hpFill.style.transform = "scaleX(" + u + ")"; }
    txt(D.hpTxt, String(Math.ceil(player.hp)));
    cls(D.hpBar, "low", player.hp < 32);
    cls(D.hurt, "low", player.hp < 32 && state.mode === "playing" && state.lantern > 0);
    cls(D.hurt, "show", player.hurtT > 0.36);
    u = Math.round(clamp(1 - player.pulseCd / pulseMax(), 0, 1) * 100) / 100; if (hudCache.p !== u) { hudCache.p = u; D.pulseFill.style.transform = "scaleX(" + u + ")"; }
    cls(D.chipPulse, "ready", player.pulseCd <= 0);
    u = Math.round(clamp(1 - player.dashCd / 1.35, 0, 1) * 100) / 100; if (hudCache.d !== u) { hudCache.d = u; D.dashFill.style.transform = "scaleX(" + u + ")"; }
    cls(D.chipDash, "ready", player.dashCd <= 0);
    txt(D.salvageTxt, String(state.salvage));
    var night = Math.min(6, state.night);
    txt(D.nightTxt, "NIGHT " + night + " / 6");
    var prep = state.phase === "prep";
    txt(D.phaseTxt, prep ? "Prepare" : (boss ? "The Warden" : "Tide " + night));
    cls(D.phaseLine, "wave", !prep);
    cls(D.prepLine, "wave", !prep); cls(D.prepLine, "static", !prep);
    if (prep) {
      txt(D.prepTxt, (night === 1 ? "First tide in " : "Next tide in ") + fmtTime(Math.max(0, Math.ceil(state.prepT))));
      cls(D.callBtn, "hidden", state.prepT < 1.2);
    } else {
      if (boss) txt(D.prepTxt, "Slay the Warden Leviathan");
      else {
        var alive = 0;
        for (var i = 0; i < enemies.length; i++) if (!enemies[i].dead) alive++;
        txt(D.prepTxt, "Tide creatures left: " + (alive + state.queue.length));
      }
      cls(D.callBtn, "hidden", true);
    }
    cls(D.bossWrap, "hidden", !boss);
    cls(D.hud, "bossUp", !!boss);
    if (boss) {
      u = Math.round(clamp(boss.hp / boss.maxHp, 0, 1) * 400) / 400;
      if (hudCache.b !== u) { hudCache.b = u; D.bossFill.style.transform = "scaleX(" + u + ")"; }
    }
    var canAny = false;
    for (var k = 0; k < 8; k++) {
      var def = MACHINES[k], bb = state.built[k];
      if (!bb) { if (state.salvage >= def.cost) { canAny = true; break; } }
      else if (bb.lvl === 1 && def.upModel && state.salvage >= def.upCost) { canAny = true; break; }
    }
    cls(D.forgeBtn, "ready", canAny && state.mode === "playing" && prep);
  }

  /* ---------------------------------------------------------------- overlays + forge */
  var muteShown = null;
  function applyMuteUI() {
    var m = audio.isMuted();
    if (muteShown === m) return;
    muteShown = m;
    D.muteBtn.textContent = m ? "🔇" : "🔊";
    D.titleMute.textContent = m ? "🔇" : "🔊";
    D.muteBtn.setAttribute("aria-label", m ? "Unmute sound" : "Mute sound");
    D.titleMute.setAttribute("aria-label", m ? "Unmute sound" : "Mute sound");
  }
  function toggleMute() {
    audio.unlock();
    audio.setMuted(!audio.isMuted());
    applyMuteUI();
    if (!audio.isMuted()) sfx("click");
  }
  function syncTouchUI() {
    var show = IS_TOUCH && state.mode === "playing" && !state.overlay;
    cls(D.touch, "hidden", !show);
    cls(document.body, "touch", IS_TOUCH);
  }
  var SCREENS = ["title", "how", "pause", "forge", "over", "win"];
  function showOnly(which) {
    for (var i = 0; i < SCREENS.length; i++) D[SCREENS[i]].classList.toggle("hidden", SCREENS[i] !== which);
  }
  function hideScreens() {
    for (var i = 0; i < SCREENS.length; i++) D[SCREENS[i]].classList.add("hidden");
  }
  function openPause() {
    if (state.mode !== "playing" || state.overlay || player.dead) return;
    state.overlay = "pause"; showOnly("pause");
    document.body.classList.remove("playing"); syncTouchUI(); sfx("click");
  }
  function openHow(from) {
    state.howReturn = from || "title";
    state.overlay = "how"; showOnly("how"); syncTouchUI(); sfx("click");
  }
  function openForge() {
    if (state.mode !== "playing" || player.dead) return;
    state.overlay = "forge"; showOnly("forge");
    renderForge();
    document.body.classList.remove("playing"); syncTouchUI(); sfx("click");
  }
  function closeOverlay() {
    if (!state.overlay) return;
    var ov = state.overlay; state.overlay = null;
    if (ov === "how" && state.howReturn === "pause") { state.overlay = "pause"; showOnly("pause"); return; }
    if (ov === "how" && state.howReturn === "title") { showOnly("title"); return; }
    hideScreens();
    if (state.mode === "playing") { document.body.classList.add("playing"); sfx("click"); }
    syncTouchUI();
  }
  function renderForge() {
    D.forgeSalvage.textContent = String(state.salvage);
    var html = "";
    for (var i = 0; i < MACHINES.length; i++) {
      var def = MACHINES[i], b = state.built[i], lvl = b ? b.lvl : 0;
      var img = lvl >= 2 ? def.upImg : def.img;
      var stateTxt = lvl === 0 ? "OPEN PAD" : lvl === 1 ? (def.upModel ? "Mk I" : "BUILT") : "Mk II";
      var afford = lvl === 0 ? state.salvage >= def.cost : (lvl === 1 && def.upModel ? state.salvage >= def.upCost : false);
      var desc = lvl === 0 ? def.desc : (def.upModel ? def.upDesc : def.desc);
      var maxed = lvl >= 2 || (lvl === 1 && !def.upModel);
      var btn;
      if (lvl === 0) btn = "<button class=\"fbtn\" type=\"button\" data-build=\"" + i + "\"" + (afford ? "" : " disabled") + ">Build · ⚙ " + def.cost + "</button>";
      else if (lvl === 1 && def.upModel) btn = "<button class=\"fbtn up\" type=\"button\" data-build=\"" + i + "\"" + (afford ? "" : " disabled") + ">Upgrade Mk II · ⚙ " + def.upCost + "</button>";
      else btn = "<button class=\"fbtn\" type=\"button\" disabled>Fully built</button>";
      var tag = def.tag + (lvl >= 2 ? " · MK II" : "");
      html += "<div class=\"fcard" + (lvl === 2 ? " lv2" : lvl === 1 ? " lv1" : "") + (maxed ? " maxed" : "") + "\">" +
        "<div class=\"fimg\"><img src=\"" + img + "\" alt=\"" + def.name + "\" loading=\"lazy\" draggable=\"false\"><span class=\"fnum\">" + (i + 1) + "</span><span class=\"fstate\">" + stateTxt + "</span></div>" +
        "<div class=\"fbody\"><div class=\"fname\"><span>" + def.name + "</span><span class=\"ftag" + (lvl >= 2 ? " up" : "") + "\">" + tag + "</span></div>" +
        "<p class=\"fdesc\">" + desc + "</p>" + btn + "</div></div>";
    }
    D.forgeGrid.innerHTML = html;
  }
  function buildMachine(i, free) {
    i = i | 0;
    if (state.mode !== "playing") return false;
    var def = MACHINES[i]; if (!def) return false;
    var b = state.built[i], lvl = b ? b.lvl : 0, T = world.pads[i];
    if (lvl === 0) {
      if (!free && state.salvage < def.cost) { sfx("deny"); return false; }
      if (!free) state.salvage -= def.cost;
      state.built[i] = makeMachine(i, 1); state.builtCount++;
      if (def.id === "battery") state.hasBattery = true;
      pop(T.x, T.top + 9.5, T.z, def.name + " online", "info", { life: 1.4 });
    } else if (lvl === 1 && def.upModel) {
      if (!free && state.salvage < def.upCost) { sfx("deny"); return false; }
      if (!free) state.salvage -= def.upCost;
      b.lvl = 2; b.t = 0.3; setMachineMesh(b, 2);
      pop(T.x, T.top + 11, T.z, def.name + " Mk II", "info", { life: 1.4 });
    } else { sfx("deny"); return false; }
    ring({ x: T.x, z: T.z, y: T.top + 0.2, r0: 1, r1: 10, life: 0.55, color: 0xffd27a, opacity: 0.9 });
    ring({ x: T.x, z: T.z, y: T.top + 0.25, r0: 0.6, r1: 7, life: 0.4, color: 0xffffff, opacity: 0.7, delay: 0.05 });
    pillar({ x: T.x, y: T.top + 0.5, z: T.z, rBottom: 4.2, h: 24, life: 0.55, color: 0xffc27a, opacity: 0.85 });
    fx.pA.burst(T.x, T.top + 4, T.z, 18, { color: 0xffd27a, color2: 0x6ee7ff, size: 0.9, speed: 11, life: 0.5, gravity: 3, up: 0.8 });
    fx.pN.burst(T.x, T.top + 1, T.z, 10, { color: 0xd9c7a3, size: 1.4, speed: 7, life: 0.6, gravity: 2, up: 0.6, alpha: 0.5 });
    sfx("build"); trauma = Math.min(1, trauma + 0.22); fovKick = Math.max(fovKick, 1.6);
    bumpSalvage();
    if (state.overlay === "forge") renderForge();
    return true;
  }

  /* ---------------------------------------------------------------- input */
  function releaseStick() {
    stick.id = null; stick.x = 0; stick.y = 0;
    D.stickKnob.style.transform = ""; D.stickBase.classList.remove("active");
  }
  function stickMove(e) {
    var r = D.stickBase.getBoundingClientRect();
    var cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    var dx = e.clientX - cx, dy = e.clientY - cy, R = 44, l = Math.sqrt(dx * dx + dy * dy);
    if (l > R) { dx *= R / l; dy *= R / l; }
    stick.x = dx / R; stick.y = dy / R;
    D.stickKnob.style.transform = "translate(" + dx.toFixed(1) + "px," + dy.toFixed(1) + "px)";
  }
  function bindHold(el, onDown, onUp) {
    if (!el) return;
    var pid = null;
    el.addEventListener("pointerdown", function (e) {
      e.preventDefault(); e.stopPropagation();
      pid = e.pointerId; try { el.setPointerCapture(pid); } catch (err) {}
      el.classList.add("down"); onDown();
    });
    function up(e) {
      if (pid === null) return;
      pid = null; el.classList.remove("down"); if (onUp) onUp();
    }
    el.addEventListener("pointerup", up);
    el.addEventListener("pointercancel", up);
    el.addEventListener("lostpointercapture", up);
  }
  function setupInput() {
    window.addEventListener("keydown", function (e) {
      var c = e.code;
      if (e.repeat) { if (c === "Space" || c.indexOf("Arrow") === 0) e.preventDefault(); return; }
      if (c === "Space" || c.indexOf("Arrow") === 0) e.preventDefault();
      keys[c] = true;
      if (state.mode === "loading") return;
      if (c === "KeyM") { toggleMute(); return; }
      if (state.overlay) {
        if (c === "Escape" || c === "KeyP" || c === "KeyB") closeOverlay();
        else if (c === "Enter" && state.overlay !== "forge") closeOverlay();
        return;
      }
      if (state.mode === "title") { if (c === "Enter") startGame(); return; }
      if (state.mode === "over") { if (c === "Enter" || c === "KeyR") startGame(); else if (c === "Escape") goTitle(); return; }
      if (state.mode === "won") { if (c === "Enter") startGame(); else if (c === "Escape") goTitle(); return; }
      if (state.mode !== "playing") return;
      if (c === "Escape" || c === "KeyP") openPause();
      else if (c === "KeyB") openForge();
      else if (c === "KeyF") callTide();
      else if (c === "KeyK") { audio.unlock(); doPulse(); }
      else if (c === "ShiftLeft" || c === "ShiftRight") doDash();
      else if (c === "KeyJ") { audio.unlock(); doAttack(); }
      else if (c === "Space") doJump();
    });
    window.addEventListener("keyup", function (e) { keys[e.code] = false; });
    window.addEventListener("blur", function () {
      keys = {}; input.lmb = false; input.touchAtk = false; releaseStick();
      if (state.mode === "playing" && !state.overlay) openPause();
    });
    document.addEventListener("visibilitychange", function () {
      if (document.hidden && state.mode === "playing" && !state.overlay) openPause();
    });

    var drag = null;
    D.canvas.addEventListener("contextmenu", function (e) { e.preventDefault(); });
    D.canvas.addEventListener("pointerdown", function (e) {
      if (state.mode !== "playing" || state.overlay) return;
      audio.unlock();
      drag = { id: e.pointerId, x: e.clientX, y: e.clientY, type: e.pointerType, btn: e.button };
      try { D.canvas.setPointerCapture(e.pointerId); } catch (err) {}
      if (e.pointerType === "mouse" && e.button === 0) { input.lmb = true; doAttack(); }
      e.preventDefault();
    });
    D.canvas.addEventListener("pointermove", function (e) {
      if (!drag || e.pointerId !== drag.id) return;
      var dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      drag.x = e.clientX; drag.y = e.clientY;
      var f = drag.type === "mouse" ? 0.0048 : 0.0062;
      cam.yaw -= dx * f;
      cam.pitch = clamp(cam.pitch + dy * (drag.type === "mouse" ? 0.004 : 0.0052), 0.05, 1.0);
    });
    function endCanvas(e) {
      if (!drag || e.pointerId !== drag.id) return;
      if (drag.type === "mouse" && drag.btn === 0) input.lmb = false;
      drag = null;
    }
    D.canvas.addEventListener("pointerup", endCanvas);
    D.canvas.addEventListener("pointercancel", endCanvas);
    D.canvas.addEventListener("wheel", function (e) {
      if (state.mode !== "playing" || state.overlay) return;
      e.preventDefault();
      cam.dist = clamp(cam.dist + e.deltaY * 0.022, 17, 44);
    }, { passive: false });

    D.stickZone.addEventListener("pointerdown", function (e) {
      if (stick.id !== null) return;
      stick.id = e.pointerId;
      try { D.stickZone.setPointerCapture(e.pointerId); } catch (err) {}
      D.stickBase.classList.add("active"); stickMove(e); e.preventDefault();
    });
    D.stickZone.addEventListener("pointermove", function (e) { if (e.pointerId === stick.id) { stickMove(e); e.preventDefault(); } });
    D.stickZone.addEventListener("pointerup", function (e) { if (e.pointerId === stick.id) releaseStick(); });
    D.stickZone.addEventListener("pointercancel", function (e) { if (e.pointerId === stick.id) releaseStick(); });

    bindHold(D.tAtk, function () { audio.unlock(); input.touchAtk = true; doAttack(); }, function () { input.touchAtk = false; });
    bindHold(D.tJump, function () { audio.unlock(); doJump(); });
    bindHold(D.tDash, function () { audio.unlock(); doDash(); });
    bindHold(D.tPulse, function () { audio.unlock(); doPulse(); });
    bindHold(D.tForge, function () { audio.unlock(); if (state.overlay === "forge") closeOverlay(); else openForge(); });

    function on(id, fn) {
      var el = D[id]; if (!el) return;
      el.addEventListener("click", function (e) { e.preventDefault(); audio.unlock(); fn(e); });
    }
    on("startBtn", startGame);
    on("howBtn", function () { openHow("title"); });
    on("howClose", closeOverlay);
    on("titleMute", toggleMute);
    on("muteBtn", toggleMute);
    on("pauseBtn", function () { if (state.mode === "playing" && !state.overlay) openPause(); });
    on("forgeBtn", function () { if (state.mode === "playing" && !state.overlay) openForge(); });
    on("callBtn", function () { callTide(); });
    on("resumeBtn", closeOverlay);
    on("pauseForgeBtn", function () { openForge(); });
    on("pauseHowBtn", function () { openHow("pause"); });
    on("pauseRestartBtn", startGame);
    on("pauseQuitBtn", goTitle);
    on("forgeClose", closeOverlay);
    on("overRetry", startGame);
    on("overTitleBtn", goTitle);
    on("winAgain", startGame);
    on("winTitleBtn", goTitle);
    D.forgeGrid.addEventListener("click", function (e) {
      var t = e.target;
      while (t && t !== D.forgeGrid && !(t.getAttribute && t.getAttribute("data-build") !== null)) t = t.parentNode;
      if (!t || t === D.forgeGrid) return;
      if (state.overlay === "forge" && !t.disabled) buildMachine(+t.getAttribute("data-build"), false);
    });
  }

  /* ---------------------------------------------------------------- frame loop */
  function resize() {
    var w = window.innerWidth || 1280, h = window.innerHeight || 720;
    renderer.setSize(w, h, false);
    camera.aspect = w / h; camera.updateProjectionMatrix();
    if (post) post.setSize(renderer.domElement.width, renderer.domElement.height);
    if (fx) {
      var sc = renderer.domElement.height / (2 * Math.tan(camera.fov * Math.PI / 360));
      fx.pA.setScale(sc); fx.pN.setScale(sc);
    }
  }
  function updateWave(dt) {
    if (state.mode !== "playing") return;
    if (state.phase === "prep") {
      state.prepT -= dt;
      if (state.prepT <= 0) startWave(true);
    } else if (state.phase === "wave") {
      if (state.bossStarted) return;
      state.spawnT += dt;
      while (state.queue.length && state.queue[0].t <= state.spawnT) spawnEnemy(state.queue.shift().kind);
      if (!state.queue.length) {
        var alive = 0;
        for (var i = 0; i < enemies.length; i++) if (!enemies[i].dead) alive++;
        if (alive === 0) waveCleared();
      }
    }
  }
  function updatePlaying(dt) {
    state.time += dt;
    updatePlayer(dt); if (state.mode !== "playing") return;
    updateMachines(dt); if (state.mode !== "playing") return;
    updateEnemies(dt); if (state.mode !== "playing") return;
    updateBoss(dt); if (state.mode !== "playing") return;
    updateShots(dt); if (state.mode !== "playing") return;
    updatePickups(dt); if (state.mode !== "playing") return;
    updateWave(dt); if (state.mode !== "playing") return;
    updateNPCs(dt);
    updateHUD();
  }
  var fpsT = 0, fpsN = 0, adaptiveOff = false;
  function setQuality(tier) {
    tier = tier | 0;
    if (tier === qTier && tier !== 1) return;
    qTier = tier; lowWins = 0;
    if (tier < 2) {
      post.bypass = false; post.applyRendererMode();
      var sm = world.sun.shadow;
      if (sm.mapSize.x < 2048) { sm.mapSize.set(2048, 2048); if (sm.map) { sm.map.dispose(); sm.map = null; } }
    }
    if (tier <= 1) { post.noMSAA = false; post.w = 0; post.h = 0; if (post.enabled) post.setSize(renderer.domElement.width, renderer.domElement.height); }
    if (tier === 1) post.lowQuality();
    if (tier === 2) { post.bypass = true; post.applyRendererMode(); renderer.setPixelRatio(1); }
    resize();
  }
  function frame(now) {
    requestAnimationFrame(frame);
    if (!lastT) lastT = now;
    var raw = (now - lastT) / 1000; lastT = now;
    if (raw > 0.1) raw = 0.1; if (raw < 0.0005) raw = 0.0005;
    var dt = Math.min(raw, 0.05);
    time += raw;
    var simOn = state.mode === "playing" && !state.overlay;
    var pdt = simOn ? dt : (state.overlay ? 0 : raw);
    if (simOn) {
      if (hitstop > 0) { hitstop -= dt; if (hitstop < 0) hitstop = 0; pdt = dt * 0.2; }
      else updatePlaying(dt);
    }
    trauma = Math.max(0, trauma - raw * 1.7);
    fovKick = Math.max(0, fovKick - raw * 7);
    post.u.uFlash.value = Math.max(0, post.u.uFlash.value - raw * 1.9);
    post.u.uHurt.value = Math.max(0, post.u.uHurt.value - raw * 1.5);
    if (state.mode === "title") { player.moving = 0; posePlayer(raw); updateNPCs(raw); }
    updateCamera(raw);
    if (pdt > 0) {
      fx.pA.update(pdt); fx.pN.update(pdt); fx.decals.update(pdt); fx.slashes.update(pdt); fx.bolts.update(pdt);
      fx.popups.update(pdt, camera, window.innerWidth, window.innerHeight);
    }
    world.update(raw, camera, post, time);
    audio.update(raw);
    updateHUD();

    // adaptive quality: step down only when the frame rate stays low
    fpsT += raw; fpsN++;
    if (fpsT >= 2.2) {
      fpsAvg = fpsN / fpsT; fpsT = 0; fpsN = 0;
      if (time > 6 && qTier < 2 && !adaptiveOff) {
        if (fpsAvg < 34) {
          lowWins++;
          if (lowWins >= 2) {
            qTier++; lowWins = 0;
            if (qTier === 1) {
              if (post.enabled) post.lowQuality();
              var sm = world.sun.shadow;
              if (sm.mapSize.x > 1024) { sm.mapSize.set(1024, 1024); if (sm.map) { sm.map.dispose(); sm.map = null; } }
            } else if (qTier === 2) {
              post.bypass = true; post.applyRendererMode();
              renderer.setPixelRatio(1); resize();
            }
          }
        } else lowWins = 0;
      }
    }
    applyMuteUI();
    post.render(raw);
  }

  /* ---------------------------------------------------------------- debug hook */
  function debugHook() {
    window.__tidelock = {
      state: state, player: player, MACHINES: MACHINES, ENEMIES: ENEMIES, WAVES: WAVES, cam: cam, input: input,
      get enemies() { return enemies; }, get boss() { return boss; }, get world() { return world; }, get scene() { return scene; },
      get shots() { return shots; }, get pickups() { return pickups; }, get npcs() { return npcs; },
      get camera() { return camera; }, get renderer() { return renderer; }, get post() { return post; }, get audio() { return audio; }, get fx() { return fx; },
      get time() { return time; }, get now() { return state.time; }, get fps() { return fpsAvg; }, get qTier() { return qTier; }, get hitstop() { return hitstop; },
      startGame: startGame, goTitle: goTitle, startWave: startWave, callTide: callTide, spawnEnemy: spawnEnemy, spawnBoss: spawnBoss,
      buildMachine: buildMachine, damageEnemy: damageEnemy, damageBoss: damageBoss, damageLantern: damageLantern, hurtPlayer: hurtPlayer,
      killEnemy: killEnemy, openForge: openForge, openPause: openPause, closeOverlay: closeOverlay, win: win, endGame: endGame,
      doAttack: doAttack, doPulse: doPulse, doDash: doDash, doJump: doJump, addSalvage: addSalvage, teleportPlayer: teleportPlayer,
      waveCleared: waveCleared, spawnPickup: spawnPickup,
      get adaptive() { return !adaptiveOff; }, set adaptive(v) { adaptiveOff = !v; },
      setQuality: setQuality,
      _upd: { player: updatePlayer, machines: updateMachines, enemies: updateEnemies, boss: updateBoss, shots: updateShots, pickups: updatePickups, wave: updateWave, hud: updateHUD, npc: updateNPCs },
      damageAll: function (n) { for (var i = 0; i < enemies.length; i++) if (!enemies[i].dead) damageEnemy(enemies[i], n, {}); }
    };
  }

  /* ---------------------------------------------------------------- boot */
  function initGame() {
    audio = new FX.Audio();
    fx = {
      pA: new FX.Particles(560, true), pN: new FX.Particles(340, false),
      decals: new FX.Decals(scene), slashes: new FX.Slashes(scene), bolts: new FX.Bolts(scene), popups: new FX.Popups(D.dmgLayer)
    };
    scene.add(fx.pA.points); scene.add(fx.pN.points);
    buildActors();
    setupInput();
    state.best = loadBest();
    resize();
    debugHook();
    goTitle();
    D.loader.classList.add("gone");
    setTimeout(function () { D.loader.style.display = "none"; }, 700);
    applyMuteUI();
    lastT = 0;
    requestAnimationFrame(frame);
  }
  function boot() {
    renderer = new THREE.WebGLRenderer({ canvas: D.canvas, antialias: false, powerPreference: "high-performance", stencil: false });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.setSize(window.innerWidth || 1280, window.innerHeight || 720, false);
    scene = new THREE.Scene();
    camera = new THREE.PerspectiveCamera(55, (window.innerWidth || 1280) / (window.innerHeight || 720), 0.5, 1600);
    camera.position.set(50, 24, 46);
    camLook.set(0, 10, 0); camera.lookAt(camLook);
    post = new FX.PostFX(renderer, scene, camera);
    post.setSize(renderer.domElement.width, renderer.domElement.height);
    window.addEventListener("resize", function () { resize(); });
    var pct = -1;
    function prog(p) {
      var v = Math.round(clamp(p, 0, 1) * 100);
      if (v === pct) return;
      pct = v; D.loadBar.style.width = v + "%";
      D.loadTxt.textContent = v < 20 ? "Opening the forge…" : v < 86 ? "Loading the atoll… " + v + "%" : v < 100 ? "Raising the Lantern…" : "Lighting the wick…";
    }
    prog(0.02);
    ML.load("models/", prog).then(function () {
      prog(0.9);
      world = WD.build(scene, renderer);
      prog(0.97);
      initGame();
    }).catch(function (err) {
      D.loadTxt.textContent = "Could not load Tidelock Forge: " + (err && err.message ? err.message : err);
      D.loadTxt.classList.add("err");
      if (window.console && console.error) console.error(err);
    });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
