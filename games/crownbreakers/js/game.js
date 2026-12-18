/* Crownbreakers — game logic, combat, stages and progression.
   Art lives in art.js (window.CBArt); music and effects in audio.js (window.CBAudio). */
(function () {
  "use strict";
  var Art = window.CBArt, A = window.CBAudio;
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

  var SAVE_KEY = "arcade.crownbreakers.v1";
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

  function defaultProfile() {
    return { v: 1, knight: 0, unlockedStage: 0, currentStage: 0, cleared: [false, false, false, false],
      upgrades: { damage: 0, vitality: 0, focus: 0, fortune: 0 }, gold: 0, bestScore: 0, bestCombo: 0, totalKos: 0, wins: 0 };
  }
  function loadProfile() {
    try {
      var raw = localStorage.getItem(SAVE_KEY); if (!raw) return null;
      var d = JSON.parse(raw); if (!d || typeof d !== "object") return null;
      var p = defaultProfile();
      p.knight = clamp(parseInt(d.knight, 10) || 0, 0, 3);
      p.unlockedStage = clamp(parseInt(d.unlockedStage, 10) || 0, 0, 3);
      p.currentStage = clamp(parseInt(d.currentStage, 10) || 0, 0, p.unlockedStage);
      p.gold = Math.max(0, parseInt(d.gold, 10) || 0);
      p.bestScore = Math.max(0, parseInt(d.bestScore, 10) || 0);
      p.bestCombo = Math.max(0, parseInt(d.bestCombo, 10) || 0);
      p.totalKos = Math.max(0, parseInt(d.totalKos, 10) || 0);
      p.wins = Math.max(0, parseInt(d.wins, 10) || 0);
      if (Array.isArray(d.cleared)) for (var i = 0; i < 4; i++) p.cleared[i] = !!d.cleared[i];
      if (d.upgrades) for (var k in p.upgrades) p.upgrades[k] = clamp(parseInt(d.upgrades[k], 10) || 0, 0, 5);
      return p;
    } catch (e) { return null; }
  }
  function saveProfile() {
    try { profile.v = 1; localStorage.setItem(SAVE_KEY, JSON.stringify(profile)); } catch (e) {}
  }
  function hasSave() { return !!loadProfile(); }
  function knightArt(i) { var k = KNIGHTS[i] || KNIGHTS[0]; return { id: k.id, weapon: k.weapon }; }

  /* ------------------------------------------------------------ ally bot */
  var ALLY_KEY = "crownbreakers.ally";
  var allyOn = true, BOT = null;
  try { allyOn = localStorage.getItem(ALLY_KEY) !== "0"; } catch (e) {}

  function makeBot() {
    if (!allyOn || !P) { BOT = null; return; }
    var pi = KNIGHTS.indexOf(P.k);
    if (pi < 0) pi = profile.knight || 0;
    var k = KNIGHTS[(pi + 1) % KNIGHTS.length];
    BOT = { k: k, id: k.id, isAlly: true, x: clamp(P.x - P.facing * 84, ZONE_W * S.zone + 40, ZONE_W * (S.zone + 1) - 40), y: clamp(P.y + 24, GROUND_TOP + 26, GROUND_BOT - 8), z: 0, facing: P.facing,
      state: "idle", stateT: 0, attackKind: "light", attackStep: 0, hitDone: false, hitTarget: null, runPhase: 0, seed: 3.4, scale: 0.92, flash: 0,
      cool: 0.5, combo: 0, vx: 0 };
  }
  function updateBot(dt) {
    if (!allyOn) { BOT = null; return; }
    if (!P || P.dead) return;
    if (!BOT) makeBot();
    if (!BOT) return;
    var b = BOT;
    b.stateT += dt; b.flash = Math.max(0, b.flash - dt); b.cool = Math.max(0, b.cool - dt);
    if (S.finishT > 0) { b.state = "victory"; b.vx = 0; return; }
    var zs = S.zone * ZONE_W, left = zs + 40, right = zs + ZONE_W - 40;
    if ((S.zonePhase === "cleared" || S.finishT > 0) && S.zone < 3) right = zs + ZONE_W + 40;

    var target = null, bestD = 1e9;
    eachTarget(function (e) {
      if (!e || e.dead) return;
      var dx = Math.abs(e.x - b.x), dy = Math.abs(e.y - b.y);
      if (dy > 150) return;
      var d = dx + dy * 0.7;
      if (dx < 640 && d < bestD) { bestD = d; target = e; }
    });

    if (b.state === "attack") {
      var heavy = b.attackKind === "heavy";
      var hitAt = heavy ? 0.33 : 0.115 + b.attackStep * 0.012, dur = heavy ? 0.62 : 0.36;
      if (!b.hitDone && b.stateT >= hitAt) {
        b.hitDone = true;
        var t = b.hitTarget;
        if (t && !t.dead && Math.abs(t.x - b.x) < (heavy ? 152 : b.k.reach + 22) && Math.abs(t.y - b.y) < 80) {
          damageEnemy(t, b.k.dmg * 0.6 * (heavy ? 1.75 : 1), { kind: heavy ? "heavy" : "light", dir: b.facing, launch: heavy });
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
    bossCardT: 0, bossCardDur: 1.95, bossCardOut: 0, bossCardSeen: false, comboRankIdx: 0
  };
  var profile = loadProfile() || defaultProfile();
  var P = null, boss = null;
  var enemies = [], props = [], pickups = [], projectiles = [], hazards = [], particles = [], popups = [], slashes = [];
  var keys = {};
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
   "intro","introKicker","introTitle","introZone","introGoal","bossCard","bossCardTitle","bossCardName","bossCardSub",
   "flash","stick","stickKnob","tDodge","tJump","tMagic","tHeavy","tLight"].forEach(function (id) { EL[id] = $(id); });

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
    toggle(EL.hud, name === "playing" || name === "pause");
    toggle(EL.touch, S.touchMode && name === "playing");
    if (name !== "playing" && name !== "pause") { toggle(EL.bossBar, false); toggle(EL.goPrompt, false); hideBanner(); }
    if (name !== "playing") { document.body.classList.remove("intro"); if (EL.intro) { EL.intro.classList.remove("show", "out"); EL.intro.classList.add("hidden"); } if (EL.bossCard) { EL.bossCard.classList.remove("show", "out"); EL.bossCard.classList.add("hidden"); } }
  }
  function refreshTitle() {
    var sv = loadProfile();
    if (sv) {
      var k = KNIGHTS[sv.knight];
      var done = 0; for (var i = 0; i < 4; i++) if (sv.cleared[i]) done++;
      tx(EL.titleBest, k.name + " the " + k.style + " · " + done + " / 4 stages cleared · " + sv.gold + " gold" + (sv.bestScore ? " · best " + sv.bestScore.toLocaleString() : ""));
      if (EL.continueBtn) { EL.continueBtn.classList.remove("hidden"); tx(EL.continueBtn, "Continue · " + k.name + " · " + done + "/4"); }
    } else {
      tx(EL.titleBest, "No tale written yet. Pick a knight and make some trouble.");
      if (EL.continueBtn) EL.continueBtn.classList.add("hidden");
    }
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
    for (var i = 0; i < KNIGHTS.length; i++) {
      var k = KNIGHTS[i], pips = "";
      for (var st in k.pips) {
        pips += '<div class="kstat"><span>' + st + '</span><div class="pips">';
        for (var p = 1; p <= 5; p++) pips += '<i class="' + (p <= k.pips[st] ? "on" : "") + '"></i>';
        pips += '</div></div>';
      }
      html += '<button type="button" class="kcard" data-knight="' + i + '" aria-label="Choose ' + k.name + ', ' + k.title + '">' +
        '<span class="sel-mark" aria-hidden="true">✓</span>' +
        '<canvas class="portrait" width="220" height="180" data-portrait="' + i + '"></canvas>' +
        '<div class="k-name"><span>' + k.name + '</span><small>' + k.style + '</small></div>' +
        '<div class="k-title">' + k.title + '</div><p class="k-desc">' + k.desc + '</p>' +
        '<div class="k-special"><b>' + k.special.name + ' · ' + k.special.cost + ' mana</b>' + k.special.desc + '</div>' +
        '<div class="k-stats">' + pips + '</div></button>';
    }
    box.innerHTML = html;
    for (var j = 0; j < KNIGHTS.length; j++) {
      var cv = box.querySelector('[data-portrait="' + j + '"]');
      if (cv) { try { Art.drawKnightPortrait(cv, knightArt(j), 0.4 + j * 0.7); } catch (e) {} }
    }
  }
  function markSelect() {
    S.selKnight = clamp(S.selKnight, 0, 3);
    var cards = EL.knightCards ? EL.knightCards.querySelectorAll(".kcard") : [];
    for (var i = 0; i < cards.length; i++) {
      cards[i].classList.toggle("sel", i === S.selKnight);
      cards[i].setAttribute("aria-pressed", String(i === S.selKnight));
    }
    var k = KNIGHTS[S.selKnight];
    tx(EL.selectHint, k.name + " · " + k.title + " — " + k.special.name + ": " + k.special.desc);
  }
  function openSelect(reset) {
    S.selectKeep = !reset;
    S.selKnight = reset ? 0 : profile.knight;
    showScreen("select"); markSelect();
  }
  function confirmKnight() {
    profile = S.selectKeep ? (loadProfile() || profile) : defaultProfile();
    profile.knight = S.selKnight; profile.currentStage = S.selectKeep ? profile.currentStage : 0;
    if (!S.selectKeep) { profile.unlockedStage = 0; profile.cleared = [false, false, false, false]; profile.gold = 0; profile.upgrades = { damage: 0, vitality: 0, focus: 0, fortune: 0 }; profile.bestScore = 0; profile.bestCombo = 0; profile.totalKos = 0; profile.wins = 0; }
    saveProfile(); if (A) A.sfx("confirm");
    if (S.selectKeep) { showScreen("map"); renderMap(); music("map"); } else openMap();
  }

  /* ------------------------------------------------------------ world map + camp */
  var NODE_POS = [[15, 77], [42, 71], [72, 64], [89, 32]];
  function upgradeCost(up) { var lv = profile.upgrades[up.id] || 0; return lv >= 5 ? null : up.costs[lv]; }
  function openMap() {
    profile = loadProfile() || profile; S.mapSel = clamp(profile.currentStage || 0, 0, profile.unlockedStage || 0);
    showScreen("map"); renderMap(); music("map");
    initAudio();
  }
  function renderMap() {
    tx(EL.mapGold, String(profile.gold));
    tx(EL.mapBackBtn, "Title");
    var k = KNIGHTS[profile.knight];
    tx(EL.campKnightName, k.name); tx(EL.campKnightTitle, k.title);
    if (EL.campKnight) EL.campKnight.style.setProperty("--kc", Art.KSTYLE[k.id].color);
    try { Art.drawKnightPortrait(EL.campPortrait, knightArt(profile.knight), 0.6); } catch (e) {}
    var nodes = "";
    for (var i = 0; i < STAGES.length; i++) {
      var locked = i > profile.unlockedStage, cleared = !!profile.cleared[i];
      var cls = "map-node" + (locked ? " locked" : cleared ? " cleared" : "") + (i === S.mapSel ? " current" : "");
      nodes += '<button type="button" class="' + cls + '" data-stage="' + i + '" style="left:' + NODE_POS[i][0] + '%;top:' + NODE_POS[i][1] + '%"' +
        (locked ? ' disabled aria-disabled="true"' : '') + ' aria-label="' + STAGES[i].name + (locked ? " (locked)" : cleared ? " (cleared)" : "") + '">' +
        '<span class="nnum">' + (i + 1) + '</span><span class="nlabel">' + STAGES[i].name + '</span>' + (cleared ? '<span class="ncheck">✓</span>' : '') + '</button>';
    }
    EL.mapNodes.innerHTML = nodes;
    EL.mapMarker.style.left = NODE_POS[S.mapSel][0] + "%"; EL.mapMarker.style.top = NODE_POS[S.mapSel][1] + "%";
    EL.mapMarker.style.setProperty("--kc", Art.KSTYLE[k.id].color);
    EL.mapMarker.querySelector(".marker-knight").textContent = k.id === "marigold" ? "🔨" : k.id === "tide" ? "🔱" : "⚔";
    var upHtml = "";
    for (var u = 0; u < UPGRADES.length; u++) {
      var up = UPGRADES[u], lv = profile.upgrades[up.id] || 0, cost = upgradeCost(up), pips = "";
      for (var p = 0; p < 5; p++) pips += '<i class="' + (p < lv ? "on" : "") + '"></i>';
      upHtml += '<div class="upg" data-up="' + up.id + '"><div class="u-name">' + up.icon + ' ' + up.name + ' <em>Lv ' + lv + ' / 5</em></div>' +
        '<div class="u-desc">' + up.desc + '</div><div class="u-pips">' + pips + '</div>' +
        '<button type="button" class="btn u-buy' + (cost == null ? " maxed" : "") + '" data-buy="' + up.id + '"' + (cost == null ? " disabled" : "") + '>' +
        (cost == null ? "MAXED" : "Buy<small>" + cost + " gold</small>") + '</button></div>';
    }
    EL.upgradeList.innerHTML = upHtml;
    EL.toBattleBtn.disabled = S.mapSel > profile.unlockedStage;
    tx(EL.toBattleBtn, "To Battle: " + STAGES[S.mapSel].name + " →");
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
    if (i < 0 || i > 3 || i > profile.unlockedStage) { if (A) A.sfx("deny"); return; }
    S.mapSel = i; profile.currentStage = i; saveProfile(); renderMap(); if (A) A.sfx("click");
  }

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
    keys = {}; touchMove.x = 0; touchMove.y = 0; touchMove.active = false; touchMove.id = null;
    if (EL.stickKnob) EL.stickKnob.style.transform = "translate(-50%,-50%)";
  }
  function makePlayer() {
    var k = KNIGHTS[profile.knight] || KNIGHTS[0], up = profile.upgrades || {};
    var maxHp = k.hp + 15 * (up.vitality || 0), maxMana = k.mana + 10 * (up.focus || 0);
    P = { k: k, id: k.id, weapon: k.weapon, x: 200, y: 560, z: 0, vz: 0, vx: 0, facing: 1,
      state: "idle", stateT: 0, attackKind: "light", attackStep: 0, hitDone: false, comboBuf: false, nextStep: 0, chainT: 0,
      magicDone: false, magicHit: null, flash: 0, invuln: 0, runPhase: 0, seed: 0.8, scale: 1,
      hp: maxHp, maxHp: maxHp, mana: maxMana, maxMana: maxMana, dmg: k.dmg * (1 + 0.08 * (up.damage || 0)), speed: k.speed, reach: k.reach,
      manaRegen: 10 + 3 * (up.focus || 0), goldMult: 1 + 0.1 * (up.fortune || 0), level: 1, xp: 0, xpNeed: 75, dead: false, deadT: 0 };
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
    EL.intro.className = "intro"; void EL.intro.offsetWidth; EL.intro.classList.add("show");
    document.body.classList.add("intro");
    if (P) { P.z = 240; P.vz = 0; P.state = "jump"; P.stateT = 0; P.x = z * ZONE_W + 200; P.y = 560; P.facing = 1; P.vx = 0; }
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
    if (z === 3) {
      if (boss && !S.bossCardSeen) showBossCard();
      else { setBanner(st.name, st.boss.title + " · " + st.boss.name, "boss", 2.4); if (A) { A.setMusic("boss"); A.resumeMusic(); A.sfx("bossRoar"); } }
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
    tx(EL.bossCardTitle, boss.title); tx(EL.bossCardName, boss.name); tx(EL.bossCardSub, STAGES[S.stageIdx].goals[3]);
    EL.bossCard.className = "boss-card"; void EL.bossCard.offsetWidth; EL.bossCard.classList.add("show");
    document.body.classList.add("intro");
    S.bannerT = 0; hideBanner();
    flash(0.45); shake(0.6);
    if (A) { A.setMusic("boss"); A.resumeMusic(); A.sfx("bossCard"); }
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
    idx = clamp(parseInt(idx, 10) || 0, 0, 3);
    if (idx > (profile.unlockedStage || 0) && !S.debugUnlock) idx = clamp(profile.unlockedStage || 0, 0, 3);
    resetStageArrays(); clearInput();
    S.stageIdx = idx; profile.currentStage = idx;
    S.zone = 0; S.zonePhase = "idle"; S.stageTime = 0; S.camX = 0; S.camTX = 0; S.runGold = 0; S.score = 0; S.combo = 0; S.comboT = 0;
    S.maxCombo = 0; S.kos = 0; S.hits = 0; S.dealt = 0; S.shake = 0; S.hitStop = 0; S.slowmo = 1; S.slowmoT = 0; S.finishT = 0; S.deadT = 0;
    S.stageCleared = false; S.goT = 0; S.bannerT = 0; S.hintT = 0; S.flashA = 0; S.bossIntro = 0; S.transitionT = 0; S.paused = false; S.results = null;
    S.intro = 0; S.introOut = 0; S.bossCardT = 0; S.bossCardOut = 0; S.bossCardSeen = false; S.comboRankIdx = 0; S.introLanded = false;
    document.body.classList.remove("intro");
    if (EL.intro) { EL.intro.classList.remove("show", "out"); EL.intro.classList.add("hidden"); }
    if (EL.bossCard) { EL.bossCard.classList.remove("show", "out"); EL.bossCard.classList.add("hidden"); }
    makePlayer(); BOT = null; makeBot();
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
    var def = ENEMY[type] || ENEMY.grunt;
    if (!x) x = S.zone * ZONE_W + 850; if (y == null) y = 560;
    var zs = S.zone * ZONE_W;
    var e = { type: type in ENEMY ? type : "grunt", def: def, x: clamp(x, zs + 50, zs + ZONE_W - 50), y: clamp(y, GROUND_TOP + 24, GROUND_BOT - 4),
      z: 0, vz: 0, vx: 0, facing: x > (P ? P.x : 0) ? -1 : 1, state: quiet ? "chase" : "spawn", stateT: 0,
      hp: def.hp, maxHp: def.hp, hitFlash: 0, seed: Math.random() * 9, scale: def.scale, dead: false, deadT: 0, hurtT: 0, launched: false,
      cd: Math.random() * 0.6 + 0.25, windupDur: def.windup, actDur: def.attackDur, hitDone: false, guardBreak: 0, stagger: 0, tpCd: 1 + Math.random() * 1.5, action: "" };
    enemies.push(e);
    if (!quiet) burst(e.x, e.y, 20, "#d9c6a2", 4, "dust", 0.6);
    return e;
  }
  function spawnWave(types) {
    var zs = S.zone * ZONE_W, n = types.length;
    for (var i = 0; i < n; i++) {
      var type = types[i], ranged = type === "archer" || type === "hexer";
      var x = zs + 720 + ((i * 137 + S.stageIdx * 53 + S.zone * 71) % 420) + (ranged ? 70 : 0);
      var y = GROUND_TOP + 38 + ((i * 67 + S.zone * 43 + S.stageIdx * 29) % 170);
      spawnEnemy(type, x, y, i % 2 === 0);
    }
  }
  function spawnBoss() {
    var st = STAGES[S.stageIdx], b = st.boss, zs = S.zone * ZONE_W;
    boss = { type: "boss", isBoss: true, bossKind: b.kind, name: b.name, title: b.title, x: zs + 910, y: 560, z: 0, vz: 0, vx: 0, facing: -1,
      state: "idle", stateT: 0, actKind: "", actDur: 0.8, phase: 1, hp: b.hp, maxHp: b.hp, hitFlash: 0, seed: 4.3, scale: b.scale,
      dead: false, deadT: 0, cd: 1.5, cycle: 0, hitDone: false, lockX: 0, lockY: 560, chargeDir: -1, teleT: 0, skipTurn: false };
    tx(EL.bossTitle, b.title); tx(EL.bossName, b.name); wid(EL.bossFill, 100); toggle(EL.bossBar, true);
    S.bossCardSeen = false; S.bossIntro = 0.9;
    burst(boss.x, boss.y, 30, "#ffcf7a", 14, "dust", 1.2); ring(boss.x, boss.y - 2, "#ff8a5c", 130);
  }
  function enterZone(z, initial, opts) {
    opts = opts || {};
    z = clamp(z, 0, 3); S.zone = z; S.zonePhase = "fighting"; S.goT = 0;
    var zs = z * ZONE_W, st = STAGES[S.stageIdx];
    if (!initial) {
      projectiles.length = 0; hazards.length = 0;
      P.x = zs + 115; P.y = 560; P.z = 0; P.vz = 0; P.vx = 0; P.facing = 1; P.state = "idle"; P.stateT = 0; P.invuln = Math.max(P.invuln, 0.6);
      S.camX = zs; S.camTX = zs; flash(0.16);
    }
    if (initial && z > 0) { P.x = zs + 115; P.y = 560; S.camX = zs; S.camTX = zs; }
    S.camTX = zs;
    buildProps(z);
    if (z === 3) {
      spawnBoss();
      if (!opts.quiet) {
        if (opts.noCard) {
          setBanner(st.name, st.boss.title + " · " + st.boss.name, "boss", 2.4);
          if (A) { A.setMusic("boss"); A.resumeMusic(); A.sfx("bossRoar"); }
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
    S.zonePhase = "cleared"; S.goT = 0.35;
    if (S.zone < 3) {
      toggle(EL.goPrompt, true);
      if (A) A.sfx("confirm");
      if (S.zone < 2) setBanner("AREA CLEAR", "The way is open. Head right →", "gold", 1.5);
    }
  }
  function advanceZone() {
    if (S.zone >= 3) return;
    enterZone(S.zone + 1, false);
  }
  function pauseGame() {
    if (S.screen !== "playing") return;
    clearInput(); showScreen("pause"); tx(EL.pauseSub, STAGES[S.stageIdx].name + " · " + STAGES[S.stageIdx].zoneNames[S.zone]);
    if (A) A.pauseMusic();
  }
  function resumeGame() {
    if (S.screen !== "pause") return;
    showScreen("playing"); lastT = performance.now();
    if (A) { A.resumeMusic(); A.resume(); }
  }
  function restartStage() { if (A) A.resumeMusic(); startStage(S.stageIdx); }
  function quitToTitle() {
    clearInput(); resetStageArrays(); BOT = null; S.paused = false; S.slowmo = 1; S.slowmoT = 0; S.deadT = 0; S.finishT = 0;
    S.intro = 0; S.introOut = 0; S.bossCardT = 0; S.bossCardOut = 0;
    profile = loadProfile() || profile; saveProfile();
    showScreen("title"); refreshTitle(); music("title"); if (A) A.resume();
  }
  function showVictory() {
    if (EL.vicStats) {
      var doneCount = 0; for (var ci = 0; ci < 4; ci++) if (profile.cleared[ci]) doneCount++;
      EL.vicStats.innerHTML = '<div><span>Stages cleared</span><b>' + doneCount + ' / 4</b></div><div><span>Total knockouts</span><b>' + profile.totalKos + '</b></div>' +
        '<div><span>Best combo</span><b>' + profile.bestCombo + '</b></div><div><span>Camp gold</span><b>' + profile.gold + '</b></div>';
    }
    showScreen("victory"); music("map"); if (A) A.sfx("fanfare");
  }
  function stageClear() {
    if (S.stageCleared || S.screen !== "playing") return;
    S.stageCleared = true; S.zonePhase = "cleared"; S.finishT = 0; S.slowmo = 1; S.slowmoT = 0; clearInput();
    toggle(EL.goPrompt, false); toggle(EL.bossBar, false); hazards.length = 0; projectiles.length = 0;
    var st = STAGES[S.stageIdx], bonus = 30 + S.stageIdx * 12;
    S.runGold += bonus;
    profile.cleared[S.stageIdx] = true;
    if (S.stageIdx >= (profile.unlockedStage || 0)) profile.unlockedStage = Math.min(3, S.stageIdx + 1);
    profile.gold = (profile.gold || 0) + S.runGold;
    profile.bestScore = Math.max(profile.bestScore || 0, S.score);
    profile.bestCombo = Math.max(profile.bestCombo || 0, S.maxCombo);
    profile.totalKos = (profile.totalKos || 0) + S.kos;
    if (S.stageIdx === 3) profile.wins = (profile.wins || 0) + 1;
    profile.currentStage = S.stageIdx < 3 ? S.stageIdx + 1 : 3; saveProfile();
    var pts = S.maxCombo * 2 + S.kos * 3 + (P.maxHp ? (P.hp / P.maxHp) * 40 : 0) + Math.max(0, 250 - S.stageTime) / 8;
    var rank = pts >= 118 ? "S" : pts >= 78 ? "A" : "B";
    var quips = { S: "A flawless ballad! The bards are already sprinting for the tavern.", A: "A fine day's brawling. The road is safer and your boots are heavier.", B: "Not pretty, but the crownbreakers won. The campfire will mend what hurts." };
    S.lastRank = rank; S.results = { stage: st, time: S.stageTime, kos: S.kos, combo: S.maxCombo, gold: S.runGold, score: S.score, rank: rank, bonus: bonus };
    tx(EL.resTitle, st.name); tx(EL.resRank, rank); EL.resRank.className = "rank-badge" + (rank === "A" ? " rank-a" : rank === "B" ? " rank-b" : "");
    tx(EL.resQuip, quips[rank]); tx(EL.resTime, fmtTime(S.stageTime)); tx(EL.resKos, String(S.kos)); tx(EL.resCombo, String(S.maxCombo));
    tx(EL.resGold, "+" + S.runGold); tx(EL.resScore, S.score.toLocaleString());
    tx(EL.resNextBtn, S.stageIdx === 3 ? "Claim the Crown →" : "Continue Journey →"); tx(EL.resReplayBtn, "Replay Stage");
    showScreen("results"); if (A) { A.sfx("fanfare"); A.setMusic("map"); A.resumeMusic(); }
    updateHud(true);
  }
  function resultsNext() {
    if (!S.results) return;
    if (S.stageIdx === 3) showVictory(); else openMap();
  }
  function playerDown() {
    if (!P || P.dead) return;
    P.dead = true; P.hp = 0; P.state = "dead"; P.stateT = 0; P.vx = 0; P.vz = 0; S.combo = 0; S.comboT = 0; S.comboRankIdx = 0; S.shake = Math.max(S.shake, 0.7); S.hitStop = Math.max(S.hitStop, 0.09);
    S.deadT = 1.25; S.slowmo = 0.5; S.slowmoT = 1.25;
    burst(P.x, P.y - 40, 40, "#ffd6c4", 12, "star", 1.1); if (A) A.sfx("enemyDie");
    toggle(EL.goPrompt, false);
  }
  function showGameOver() {
    if (S.screen !== "playing") return;
    S.slowmo = 1; S.slowmoT = 0; S.deadT = 0; clearInput();
    profile.currentStage = Math.min(S.stageIdx, profile.unlockedStage || 0); saveProfile();
    tx(EL.overSub, "The " + STAGES[S.stageIdx].zoneNames[S.zone] + " got the better of " + (P ? P.k.name : "your knight") + ". The campfire is still warm — retry when ready.");
    showScreen("gameover"); if (A) A.pauseMusic();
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
  function addXP(n) {
    if (!P) return; P.xp += n;
    while (P.xp >= P.xpNeed) {
      P.xp -= P.xpNeed; P.level++; P.xpNeed = Math.round(P.xpNeed * 1.35); P.maxHp += 8; P.hp = Math.min(P.maxHp, P.hp + P.maxHp * 0.25); P.dmg *= 1.03;
      popup(P.x, P.y - 168, "LEVEL UP!", "#ffe08a", 26); ring(P.x, P.y - 2, "#ffe08a", 96); burst(P.x, P.y - 60, 44, "#ffe08a", 10, "star", 1);
      shake(0.22); if (A) A.sfx("levelup");
    }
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
    var f = b.hp / b.maxHp;
    if (b.bossKind === "regent") return f > 0.6 ? 1 : f > 0.4 ? 2 : 3;
    return f > 0.5 ? 1 : 2;
  }
  function damageEnemy(e, dmg, opts) {
    opts = opts || {}; if (!e || e.dead) return 0;
    var kind = opts.kind || "light";
    if (!e.isBoss && e.type === "bulwark") {
      if (e.guardBreak <= 0 && kind === "light" && opts.fromFront !== false) {
        e.hitFlash = 0.12; popup(e.x, e.y - 118, "BLOCK", "#cfd8ee", 20); ring(e.x + (P.x > e.x ? 24 : -24), e.y - 58, "#cfd8ee", 44);
        shake(0.08); if (A) A.sfx("guard"); return 0;
      }
      if (kind !== "light" && e.guardBreak <= 0) { e.guardBreak = 3.2; popup(e.x, e.y - 130, "GUARD BROKEN!", "#ffe08a", 22); burst(e.x, e.y - 60, 40, "#cfd8ee", 8, "star", 1); if (A) A.sfx("clang"); }
    }
    dmg = Math.max(1, Math.round(dmg)); e.hp -= dmg; e.hitFlash = 0.16;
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
      e.vx = (opts.dir || 1) * (opts.launch ? 390 : kind === "heavy" ? 260 : 130);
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
    addXP(e.def ? e.def.xp : 20);
    popup(e.x, e.y - 132, pick(["KO!", "POW!", "WHAM!", "BOP!", "BONK!"]), "#ffe08a", 28);
    burst(e.x, e.y - 56, 46, function () { return pick(["#fff3d6", "#ffd166", "#ff8a6a", "#8fe3ff"]); }, 12, "star", 1.1);
    ring(e.x, e.y - 2, "#ffe08a", 70); shake(0.2); if (A) A.sfx("enemyDie"); rollDrops(e);
  }
  function bossDown(b) {
    if (!b || b.dead) return; b.dead = true; b.hp = 0; b.state = "dead"; b.stateT = 0; b.deadT = 1.25; S.kos++;
    S.score += 1500 + S.stageIdx * 500 + Math.round(S.maxCombo * 20); comboAdd(4); addXP(90);
    popup(b.x, b.y - 176, "CROWN SHATTERED!", "#ffe08a", 34);
    for (var i = 0; i < 4; i++) { burst(b.x + rnd(-40, 40), b.y - 60, 60, i % 2 ? "#ffe08a" : "#ff8a6a", 14, "star", 1.5); ring(b.x, b.y - 2, i % 2 ? "#ffe08a" : "#ff8a6a", 120 + i * 30); }
    shake(0.9); S.hitStop = Math.max(S.hitStop, 0.12); S.slowmo = 0.32; S.slowmoT = 1.25; S.finishT = 1.25; S.zonePhase = "cleared";
    S.bannerT = 0; hideBanner();
    if (P && !P.dead) { P.state = "victory"; P.stateT = 0; P.vx = 0; P.facing = sign(b.x - P.x) || P.facing; }
    for (var dr = 0; dr < 2; dr++) spawnPickup("potion", b.x + rnd(-44, 44), b.y + rnd(-12, 12));
    for (var dg = 0; dg < 3; dg++) spawnPickup("gem", b.x + rnd(-54, 54), b.y + rnd(-16, 16), 8);
    hazards.length = 0;
    for (var j = projectiles.length - 1; j >= 0; j--) if (projectiles[j].owner === "enemy") projectiles.splice(j, 1);
    for (var k = 0; k < enemies.length; k++) if (!enemies[k].dead) killEnemy(enemies[k]);
    if (A) A.sfx("explode");
  }
  function propHit(pr, n) {
    if (pr.dead) return; pr.hp -= n; pr.hitFlash = 0.15;
    burst(pr.x, pr.y - 26, 26, pr.type === "bush" ? "#7fbf6a" : "#c9955c", 5, "dust", 0.8);
    if (A) A.sfx("hit", { pitch: 1.25 });
    if (pr.hp > 0) return; pr.dead = true; S.score += 20;
    burst(pr.x, pr.y - 30, 30, pr.type === "bush" ? "#7fbf6a" : "#d9a868", 12, "star", 1);
    if (pr.type === "bush") {
      if (Math.random() < 0.45) spawnPickup("food", pr.x, pr.y); else pickupsSpawnAt(pr.x, pr.y, "mana", 2);
    } else {
      pickupsSpawnAt(pr.x, pr.y, "coin", 2); pickupsSpawnAt(pr.x, pr.y, Math.random() < 0.22 ? "gem" : Math.random() < 0.5 ? "food" : "mana", 1);
      if (Math.random() < 0.16) spawnPickup("potion", pr.x, pr.y);
    }
  }
  function pickupsSpawnAt(x, y, type, n) { for (var i = 0; i < (n || 1); i++) spawnPickup(type, x + rnd(-18, 18), y + rnd(-10, 10), type === "gem" ? 8 : 1); }
  function aoeHit(x, y, rx, ry, mult, opts) {
    opts = opts || {};
    eachTarget(function (e) {
      var dx = e.x - x, dy = e.y - y, er = e.isBoss ? 70 : 40;
      if ((dx * dx) / ((rx + er) * (rx + er)) + (dy * dy) / ((ry + er * 0.5) * (ry + er * 0.5)) <= 1) {
        damageEnemy(e, P.dmg * mult, { kind: "magic", dir: sign(dx) || P.facing, launch: !!opts.launch });
      }
    });
    for (var i = 0; i < props.length; i++) {
      var pr = props[i]; if (pr.dead) continue;
      var px = pr.x - x, py = pr.y - y;
      if ((px * px) / ((rx + 34) * (rx + 34)) + (py * py) / ((ry + 20) * (ry + 20)) <= 1) propHit(pr, 2);
    }
  }
  function meleeHit(kind, step) {
    if (!P) return;
    var range = P.reach + (kind === "heavy" ? 28 : 0) + (step === 2 ? 10 : 0), lane = kind === "heavy" ? 62 : 52;
    var mult = kind === "heavy" ? 1.78 : step === 2 ? 1.36 : 1.0, hitAny = false;
    eachTarget(function (e) {
      var dx = (e.x - P.x) * P.facing, dy = e.y - P.y, er = e.isBoss ? 66 : 34, laneE = lane + (e.isBoss ? 28 : 0);
      if (dx >= -22 && dx <= range + er && Math.abs(dy) <= laneE) {
        var front = e.facing === sign(P.x - e.x);
        var d = damageEnemy(e, P.dmg * mult, { kind: kind, dir: P.facing, step: step, launch: kind === "heavy" || step === 2, fromFront: front });
        if (d > 0) hitAny = true;
      }
    });
    for (var i = 0; i < props.length; i++) {
      var pr = props[i]; if (pr.dead) continue;
      var pdx = (pr.x - P.x) * P.facing, pdy = pr.y - P.y;
      if (pdx >= -18 && pdx <= range + 30 && Math.abs(pdy) <= lane + 8) propHit(pr, kind === "heavy" || step === 2 ? 2 : 1);
    }
    var col = kind === "heavy" ? "#ffcf7a" : step === 2 ? Art.KSTYLE[P.id].accent : Art.KSTYLE[P.id].light;
    slashFx(P.x + P.facing * 16, P.y, P.facing, range * 0.82, col, kind === "heavy" ? 21 : step === 2 ? 17 : 13);
    if (hitAny) { S.comboT = Math.max(S.comboT, 2.4); }
  }
  function hurtPlayer(dmg, dir, launch) {
    if (!P || P.dead || S.god || S.screen !== "playing" || S.stageCleared || S.intro > 0 || S.bossCardT > 0) return false;
    if (P.invuln > 0) return false;
    dmg = Math.max(1, Math.round(dmg * (P.k.id === "marigold" ? 0.92 : 1)));
    P.hp -= dmg; P.invuln = 0.72; P.flash = 0.2; P.state = "hurt"; P.stateT = 0; P.vx = (dir || 1) * 230; P.comboBuf = false;
    if (launch) { P.vz = 190; P.z = Math.max(P.z, 1); }
    S.combo = 0; S.comboT = 0; S.comboRankIdx = 0; shake(0.45); S.hitStop = Math.max(S.hitStop, 0.055); flash(0.7);
    popup(P.x, P.y - 132, "-" + dmg, "#ff8a7a", 25); burst(P.x, P.y - 56, 44, "#ff8a7a", 7, "star", 0.9);
    if (A) A.sfx("hurt");
    if (P.hp <= 0) playerDown();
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
    if (P.state === "attack") {
      if (P.attackKind === "light" && P.stateT > 0.06) P.comboBuf = true;
      else if (P.attackKind === "heavy" && P.stateT > 0.38) P.heavyBuf = "light";
      return true;
    }
    if (P.state === "hurt" || P.state === "dodge" || P.state === "magic" || P.state === "dead") return false;
    faceNearest(180);
    var step = P.chainT > 0 ? P.nextStep : 0; if (step > 2) step = 0;
    startLight(step); return true;
  }
  function doHeavy() {
    if (!canAct()) return false;
    if (P.state === "attack") { if (P.attackKind === "heavy" && P.stateT > 0.3) P.comboBuf = true; else if (P.attackKind === "light" && P.stateT > 0.16) P.heavyBuf = true; return true; }
    if (P.state === "hurt" || P.state === "dodge" || P.state === "magic" || P.state === "dead") return false;
    faceNearest(200); startHeavy(); return true;
  }
  function doMagic() {
    if (!canAct()) return false;
    if (P.state === "hurt" || P.state === "dodge" || P.state === "magic" || P.state === "dead" || P.state === "attack") return false;
    var cost = P.k.special.cost;
    if (P.mana < cost) { popup(P.x, P.y - 132, "NOT ENOUGH MANA", "#9fe8ff", 20); if (A) A.sfx("deny"); return false; }
    faceNearest(280); P.mana -= cost; P.state = "magic"; P.stateT = 0; P.magicDone = false; P.magicHit = []; P.vx = 0; P.comboBuf = false;
    ring(P.x, P.y - 2, Art.KSTYLE[P.id].accent, 50); burst(P.x, P.y - 60, 50, Art.KSTYLE[P.id].accent, 8, "star", 0.8);
    if (A) A.sfx("magic"); return true;
  }
  function doDodge() {
    if (!canAct() || P.state === "hurt" || P.state === "dodge" || P.state === "magic" || P.state === "dead") return false;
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
    var x = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0);
    var y = (keys.KeyS || keys.ArrowDown ? 1 : 0) - (keys.KeyW || keys.ArrowUp ? 1 : 0);
    if (touchMove.active) { x += touchMove.x; y += touchMove.y; }
    var len = Math.hypot(x, y); if (len > 1) { x /= len; y /= len; }
    return { x: x, y: y };
  }
  function updateAttack(dt) {
    P.stateT += dt; P.x += P.vx * dt; P.vx *= Math.exp(-7 * dt);
    var kind = P.attackKind, step = P.attackStep;
    var hitAt = kind === "heavy" ? 0.33 : 0.115 + step * 0.012, dur = kind === "heavy" ? 0.62 : 0.36;
    if (!P.hitDone && P.stateT >= hitAt) { P.hitDone = true; meleeHit(kind, step); }
    if (P.stateT >= dur) {
      if (kind === "light" && P.comboBuf && step < 2) { startLight(step + 1); return; }
      if (kind === "light" && P.heavyBuf) { startHeavy(); return; }
      if (kind === "light") { P.nextStep = step >= 2 ? 0 : step + 1; P.chainT = step >= 2 ? 0 : 0.36; }
      else { P.chainT = 0; P.nextStep = 0; }
      P.state = "idle"; P.stateT = 0; P.comboBuf = false; P.heavyBuf = false;
    }
  }
  function atkArea(x, y, rx, ry, mult, opts) { aoeHit(x, y, rx, ry, mult, opts); }
  function updateMagic(dt) {
    P.stateT += dt;
    var id = P.k.id, accent = Art.KSTYLE[id].accent;
    if (id === "cinder") {
      if (P.stateT >= 0.04) {
        P.x += P.facing * 920 * dt; P.invuln = Math.max(P.invuln, 0.08); P.vx = 0;
        if (Math.random() < 0.6) particles.push({ type: "afterimage", x: P.x, y: P.y, z: 0, vx: 0, vy: 0, vz: 0, gravity: 0, size: 1, color: "#ffb347", life: 0.24, maxLife: 0.24 });
        if (Math.random() < 0.7) burst(P.x, P.y - 26, 12, function () { return pick(["#ffcf7a", "#ff8a3c", "#fff3d6"]); }, 1, "star", 0.35);
        eachTarget(function (e) {
          if (P.magicHit && P.magicHit.indexOf(e) >= 0) return;
          var dx = (e.x - P.x) * P.facing, dy = e.y - P.y;
          if (dx > -50 && dx < 118 && Math.abs(dy) < 66) { if (P.magicHit) P.magicHit.push(e); damageEnemy(e, P.dmg * 2.05, { kind: "magic", dir: P.facing, launch: true }); }
        });
      }
      if (!P.magicDone && P.stateT >= 0.1) { P.magicDone = true; slashFx(P.x, P.y, P.facing, 110, "#ffb347", 20); slopeFire(P.x, P.y); }
      if (P.stateT >= 0.36) { P.state = "idle"; P.stateT = 0; P.vx = 0; P.invuln = Math.max(P.invuln, 0.2); }
      return;
    }
    if (!P.magicDone && P.stateT >= 0.16) {
      P.magicDone = true;
      if (id === "bramble") {
        atkArea(P.x, P.y, 172, 108, 2.3, { launch: true });
        slashFx(P.x + 12, P.y, 1, 156, accent, 20); slashFx(P.x - 12, P.y, -1, 156, accent, 20);
        ring(P.x, P.y - 2, accent, 150); burst(P.x, P.y - 60, 40, accent, 12, "star", 1.15); shake(0.38); if (A) A.sfx("heavy");
      } else if (id === "marigold") {
        atkArea(P.x + P.facing * 22, P.y, 196, 124, 2.65, { launch: true });
        ring(P.x, P.y - 2, "#ffe08a", 170); ring(P.x + P.facing * 22, P.y - 2, "#fff3c4", 120);
        burst(P.x + P.facing * 22, P.y - 12, 20, "#e0b56a", 16, "star", 1.25); shake(0.62); S.hitStop = Math.max(S.hitStop, 0.05); if (A) A.sfx("explode");
      } else {
        projectiles.push({ x: P.x + P.facing * 78, y: P.y, z: 32, vx: P.facing * 610, vy: 0, type: "wave", radius: 44, dmg: P.dmg * 2.15, owner: "player", pierce: true, hitList: [], life: 1.2, maxLife: 1.2, dir: P.facing });
        burst(P.x + P.facing * 60, P.y - 40, 36, "#9fe8ff", 12, "star", 1); ring(P.x + P.facing * 50, P.y - 2, "#9fe8ff", 80); shake(0.3); if (A) A.sfx("swing2");
      }
    }
    if (P.stateT >= 0.45) { P.state = "idle"; P.stateT = 0; }
  }
  function slopeFire(x, y) {
    for (var i = 0; i < 5; i++) {
      var fx = x - P.facing * (i * 34), fy = y + rnd(-12, 12);
      particles.push({ type: "star", x: fx, y: fy, z: rnd(4, 26), vx: 0, vy: 0, vz: rnd(20, 80), gravity: 0, size: rnd(7, 13), color: pick(["#ffcf7a", "#ff8a3c"]), rot: rnd(0, 6), vr: rnd(-3, 3), life: 0.4, maxLife: 0.4 });
    }
  }
  function updatePlayer(dt) {
    if (!P) return;
    P.stateT += dt; P.flash = Math.max(0, P.flash - dt); P.invuln = Math.max(0, P.invuln - dt);
    if (P.state === "victory") {
      if (P.z > 0 || P.vz !== 0) { P.z += P.vz * dt; P.vz -= 1500 * dt; if (P.z <= 0) { P.z = 0; P.vz = 0; } }
      return;
    }
    P.mana = Math.min(P.maxMana, P.mana + P.manaRegen * dt);
    if (P.chainT > 0 && P.state !== "attack") { P.chainT -= dt; if (P.chainT <= 0) P.nextStep = 0; }
    if (P.dead) { if (P.z > 0) { P.z += P.vz * dt; P.vz -= 1500 * dt; if (P.z < 0) { P.z = 0; P.vz = 0; } } return; }
    var zs = S.zone * ZONE_W, left = zs + 36, right = zs + ZONE_W - 36;
    if ((S.zonePhase === "cleared" || S.finishT > 0) && S.zone < 3) right = zs + ZONE_W + 40;
    if (P.state === "attack") updateAttack(dt);
    else if (P.state === "magic") updateMagic(dt);
    else if (P.state === "dodge") {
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
    if (P.z > 0 && (P.state === "hurt" || P.state === "attack" || P.state === "dodge")) { P.z += P.vz * dt; P.vz -= 1500 * dt; if (P.z <= 0) { P.z = 0; P.vz = 0; } }
    if ((S.zonePhase === "cleared") && S.zone < 3 && P.x > zs + ZONE_W - 20 && P.state !== "attack" && P.state !== "magic" && P.state !== "hurt" && P.state !== "dodge") advanceZone();
  }

  /* ------------------------------------------------------------ enemy AI */
  function aliveAdds() { var n = 0; for (var i = 0; i < enemies.length; i++) if (!enemies[i].dead) n++; return n; }
  function enemyClamp(e) {
    var zs = S.zone * ZONE_W; e.x = clamp(e.x, zs + 40, zs + ZONE_W - 40); e.y = clamp(e.y, GROUND_TOP + 24, GROUND_BOT - 4);
  }
  function enemyWindup(e, action) {
    e.state = "windup"; e.stateT = 0; e.action = action || ""; e.hitDone = false; e.vx = 0; e.facing = sign(P.x - e.x) || e.facing;
    if (action === "lunge") { e.windupDur = e.def.windup; if (A) A.sfx("swing", { pitch: 1.3 }); }
    else if (action === "shoot") { if (A) A.sfx("click", { pitch: 1.4 }); }
    else if (action === "hex") { if (A) A.sfx("warp", { pitch: 1.25 }); }
    else if (A) A.sfx("swing", { pitch: 1.1 });
  }
  function enemyStrike(e) {
    var def = e.def;
    if (e.type === "grunt" || e.type === "bulwark") {
      var half = e.type === "bulwark" ? 104 : 88, lane = e.type === "bulwark" ? 48 : 44;
      if (P && !P.dead && Math.abs(P.x - e.x) < half && Math.abs(P.y - e.y) < lane && P.z < 60) {
        hurtPlayer(def.dmg, sign(P.x - e.x) || e.facing, e.type === "bulwark");
        if (e.type === "bulwark") { shake(0.3); S.hitStop = Math.max(S.hitStop, 0.04); }
      }
      burst(e.x + e.facing * 38, e.y - 46, 34, "#ffe0b0", 4, "star", 0.6);
    }
  }
  function updateEnemy(e, dt) {
    var def = e.def; e.hitFlash = Math.max(0, e.hitFlash - dt); e.guardBreak = Math.max(0, (e.guardBreak || 0) - dt);
    if (e.dead) { e.deadT -= dt; if (e.z > 0) { e.z = Math.max(0, e.z + e.vz * dt); e.vz -= 1300 * dt; } return; }
    if (e.cd > 0) e.cd -= dt; if (e.tpCd > 0) e.tpCd -= dt;
    if (e.z > 0 || e.vz > 0) {
      e.z += e.vz * dt; e.vz -= 1500 * dt;
      if (e.z <= 0) {
        e.z = 0; e.vz = 0;
        if (e.launched) {
          e.launched = false; e.state = "down"; e.stateT = 0; e.downT = 0.42; e.vx = 0;
          burst(e.x, e.y, 8, "rgba(255,240,210,.65)", 7, "dust", 0.9); ring(e.x, e.y - 2, "#ffe08a", 46); shake(0.14); if (A) A.sfx("land");
        }
      }
    }
    e.stateT += dt;
    if (e.state === "down") {
      e.x += e.vx * dt; e.vx *= Math.exp(-6 * dt); enemyClamp(e);
      if (e.stateT >= (e.downT || 0.42)) { e.state = "chase"; e.stateT = 0; e.cd = Math.max(e.cd, 0.35); }
      return;
    }
    if (e.state === "spawn") { if (e.stateT > 0.35) { e.state = "chase"; e.stateT = 0; } return; }
    if (e.state === "hurt") {
      e.x += e.vx * dt; e.vx *= Math.exp(-5 * dt); enemyClamp(e);
      if (e.stateT >= e.hurtT && e.z <= 0.01) { e.state = "chase"; e.stateT = 0; e.cd = Math.max(e.cd, 0.28); }
      return;
    }
    if (e.state === "windup") {
      if (e.stateT >= e.windupDur) {
        e.stateT = 0; e.state = "attack"; e.hitDone = false; e.actDur = def.attackDur;
        if (e.type === "grunt" || e.type === "bulwark") enemyStrike(e);
        else if (e.type === "archer") {
          projectiles.push({ x: e.x + e.facing * 38, y: e.y, z: 40, vx: e.facing * 470, vy: 0, type: "arrow", radius: 10, dmg: def.dmg, owner: "enemy", life: 3.2 });
          if (A) A.sfx("arrow");
        } else if (e.type === "hexer") {
          var base = Math.atan2((P.y - e.y) * 0.35, P.x - e.x);
          for (var h = 0; h < 2; h++) {
            var ang = base + (h === 0 ? -0.07 : 0.07) + (e.phase ? 0 : 0);
            projectiles.push({ x: e.x + e.facing * 26, y: e.y, z: 44, vx: Math.cos(ang) * 260, vy: Math.sin(ang) * 190, type: "orb", radius: 11, dmg: def.dmg, owner: "enemy", life: 3.6, color: "rgba(170,130,255,.9)" });
          }
          if (A) A.sfx("magic", { pitch: 1.35 });
        } else if (e.type === "hound") {
          e.state = "lunge"; e.stateT = 0; e.lungeHit = false; e.facing = sign(P.x - e.x) || e.facing;
        }
      }
      return;
    }
    if (e.state === "attack") {
      if (e.stateT >= e.actDur) { e.state = "recover"; e.stateT = 0; e.cd = def.cd * rnd(0.86, 1.16); }
      return;
    }
    if (e.state === "recover") { if (e.stateT >= 0.38) { e.state = "chase"; e.stateT = 0; } return; }
    if (e.state === "lunge") {
      e.x += e.facing * 430 * dt; enemyClamp(e);
      if (!e.lungeHit && P && !P.dead && Math.abs(P.x - e.x) < 52 && Math.abs(P.y - e.y) < 38 && P.z < 60) { if (hurtPlayer(def.dmg, e.facing)) e.lungeHit = true; else if (P.invuln > 0) e.lungeHit = true; }
      if (Math.random() < dt * 24) burst(e.x, e.y - 10, 6, "rgba(255,220,180,.5)", 1, "dust", 0.4);
      if (e.stateT >= e.actDur || e.x <= S.zone * ZONE_W + 50 || e.x >= S.zone * ZONE_W + ZONE_W - 50) { e.state = "recover"; e.stateT = 0; e.cd = def.cd * rnd(0.86, 1.16); }
      return;
    }
    /* chase */
    var dx = P.x - e.x, dy = P.y - e.y, adx = Math.abs(dx), ady = Math.abs(dy), side = sign(e.x - P.x) || 1, step = def.speed * dt;
    if (e.type === "archer" || e.type === "hexer") {
      if (e.type === "hexer" && adx < 155 && e.tpCd <= 0) {
        burst(e.x, e.y - 50, 40, "#b99cff", 9, "star", 0.9);
        var nx = P.x + (P.x < S.zone * ZONE_W + ZONE_W / 2 ? 1 : -1) * rnd(285, 350);
        e.x = clamp(nx, S.zone * ZONE_W + 70, S.zone * ZONE_W + ZONE_W - 70); e.y = clamp(P.y + rnd(-80, 80), GROUND_TOP + 36, GROUND_BOT - 6);
        e.tpCd = 2.6; e.cd = Math.max(e.cd, 0.55); e.facing = sign(P.x - e.x) || e.facing; burst(e.x, e.y - 50, 40, "#b99cff", 9, "star", 0.9); if (A) A.sfx("warp"); return;
      }
      var want = e.type === "archer" ? 340 : 315;
      if (adx < want - 70) {
        var away = sign(e.x - P.x) || -1;
        var nx2 = e.x + away * step * 1.25; if (nx2 > S.zone * ZONE_W + 70 && nx2 < S.zone * ZONE_W + ZONE_W - 70) e.x = nx2;
      } else if (adx > want + 110) e.x += side * step;
      else e.y += Math.sin(S.gameTime * 0.8 + e.seed) * 18 * dt;
      if (ady > 24) e.y += sign(dy) * Math.min(ady, step * 0.7);
      enemyClamp(e); e.facing = sign(dx) || e.facing;
      if (P && !P.dead && adx < 560 && ady < 76 && e.cd <= 0) enemyWindup(e, e.type === "archer" ? "shoot" : "hex");
      return;
    }
    var stand = e.type === "hound" ? 165 : e.type === "bulwark" ? 78 : 62;
    var targetX = P.x + side * stand, offY = (((e.seed * 10) % 3) - 1) * 24;
    var ddx = targetX - e.x, ddy = (P.y + offY) - e.y;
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
      if (e.type === "grunt" && adx < 86 && ady < 44 && e.cd <= 0) enemyWindup(e, "claw");
      else if (e.type === "bulwark" && adx < 102 && ady < 46 && e.cd <= 0) enemyWindup(e, "bash");
      else if (e.type === "hound" && adx < 235 && ady < 42 && e.cd <= 0) enemyWindup(e, "lunge");
    }
  }

  /* ------------------------------------------------------------ boss AI */
  function addsCount() { var n = 0; for (var i = 0; i < enemies.length; i++) if (!enemies[i].dead) n++; return n; }
  function summonAdds(b, n) {
    if (addsCount() >= 5) return;
    var zs = S.zone * ZONE_W, list = STAGES[S.stageIdx].adds || ["grunt"];
    for (var i = 0; i < n && addsCount() < 6; i++) {
      var type = list[i % list.length];
      var ex = clamp(P.x + (i % 2 ? 1 : -1) * rnd(230, 360), zs + 80, zs + ZONE_W - 80);
      var ey = clamp(P.y + rnd(-85, 85), GROUND_TOP + 34, GROUND_BOT - 8);
      var e = spawnEnemy(type, ex, ey, true); e.state = "chase"; e.cd = 0.75 + i * 0.2; e.stateT = 0;
      burst(ex, ey - 40, 36, "#ffcf7a", 6, "star", 0.9); ring(ex, ey - 2, "#ffcf7a", 46);
    }
    if (A) A.sfx("warp", { pitch: 0.8 });
  }
  function bossFace(b) { if (P) b.facing = sign(P.x - b.x) || b.facing; }
  function bossChoose(b) {
    var zs = S.zone * ZONE_W, adds = addsCount(), ph = b.phase, cyc = b.cycle, act = "slam", dur = 0.55;
    bossFace(b);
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
    var zs = S.zone * ZONE_W, kind = b.actKind, I = b.bossKind, ph = b.phase;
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
  function bossTouch(b, dmg, halfW, lane) {
    if (b.hitDone || !P || P.dead || P.z > 80) return;
    if (Math.abs(P.x - b.x) < halfW && Math.abs(P.y - b.y) < lane) {
      hurtPlayer(dmg, b.chargeDir || b.facing, false); b.hitDone = true;
      burst(P.x, P.y - 45, 40, "#ffcf7a", 8, "star", 1.1); shake(0.35);
    }
  }
  function bossActTick(b, dt) {
    var zs = S.zone * ZONE_W, kind = b.actKind, I = b.bossKind, u = clamp(b.stateT / b.actDur, 0, 1);
    if (I === "boarbaron") {
      if (kind === "charge") {
        b.x += b.chargeDir * 720 * dt; b.y = lerp(b.y, b.lockY, 1 - Math.exp(-8 * dt));
        bossTouch(b, 18, 92, 50);
        if (Math.random() < dt * 30) burst(b.x - b.chargeDir * 40, b.y - 2, 6, "rgba(255,220,170,.55)", 2, "dust", 0.7);
        if (b.x <= zs + 95 || b.x >= zs + ZONE_W - 95) { b.x = clamp(b.x, zs + 95, zs + ZONE_W - 95); b.stateT = b.actDur - 0.04; }
      } else if (kind === "leap") {
        b.x = lerp(b.startX, b.lockX, u); b.y = lerp(b.startY, b.lockY, u); b.z = Math.sin(u * Math.PI) * 155;
      }
    } else if (I === "regent" && kind === "dash") {
      b.x += b.chargeDir * 1280 * dt; bossTouch(b, 18, 92, 54);
      if (Math.random() < dt * 40) particles.push({ type: "afterimage", x: b.x - b.chargeDir * 28, y: b.y, z: 0, vx: 0, vy: 0, vz: 0, gravity: 0, size: 1, color: "#ff8a4a", life: 0.24, maxLife: 0.24 });
      if (b.x <= zs + 90 || b.x >= zs + ZONE_W - 90) { b.x = clamp(b.x, zs + 90, zs + ZONE_W - 90); b.stateT = b.actDur - 0.03; }
    }
  }
  function bossEndAct(b) {
    var zs = S.zone * ZONE_W, kind = b.actKind, I = b.bossKind;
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
    var b = boss; b.hitFlash = Math.max(0, b.hitFlash - dt); b.stateT += dt;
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
      var pr = projectiles[i]; pr.life -= dt; pr.x += pr.vx * dt; pr.y += pr.vy * dt;
      if (pr.type === "fire" && Math.random() < dt * 42) particles.push({ type: "star", x: pr.x - sign(pr.vx) * 16, y: pr.y + rnd(-10, 10), z: rnd(10, 34), vx: 0, vy: 0, vz: rnd(22, 70), gravity: 0, size: rnd(6, 12), color: pick(["#ffcf7a", "#ff8a3c"]), rot: rnd(0, 6), vr: -4, life: 0.32, maxLife: 0.32 });
      if (pr.type === "wave" && Math.random() < dt * 50) particles.push({ type: "dot", x: pr.x - sign(pr.vx) * 24, y: pr.y + rnd(-24, 24), z: rnd(14, 50), vx: -pr.vx * 0.1, vy: 0, vz: rnd(40, 110), gravity: 0, size: rnd(4, 8), color: "#bff4ff", life: 0.35, maxLife: 0.35 });
      var dead = pr.life <= 0 || pr.x < zs - 80 || pr.x > zs + ZONE_W + 80 || pr.y < GROUND_TOP - 30 || pr.y > GROUND_BOT + 26;
      if (!dead && pr.owner === "enemy") {
        if (P && !P.dead && P.z < 68 && Math.abs(P.x - pr.x) < 22 + (pr.radius || 10) * 0.7 && Math.abs(P.y - pr.y) < 36) {
          if (hurtPlayer(pr.dmg, sign(pr.vx) || 1, false)) { dead = true; burst(pr.x, pr.y - 36, 36, "#ffcf7a", 6, "star", 0.8); }
          else if (P.invuln > 0) { /* roll through it */ }
          else dead = true;
        }
      } else if (!dead && pr.owner === "player") {
        eachTarget(function (e) {
          if (dead || (pr.hitList && pr.hitList.indexOf(e) >= 0)) return;
          if (Math.abs(e.x - pr.x) < 58 && Math.abs(e.y - pr.y) < 62) {
            if (pr.hitList) pr.hitList.push(e);
            damageEnemy(e, pr.dmg, { kind: "magic", dir: pr.dir || sign(pr.vx), launch: false });
            burst(e.x, e.y - 50, 40, "#9fe8ff", 8, "star", 1); if (!pr.pierce) dead = true;
          }
        });
        if (!dead) for (var q = 0; q < props.length; q++) { var pp = props[q]; if (!pp.dead && Math.abs(pp.x - pr.x) < 52 && Math.abs(pp.y - pr.y) < 50) { propHit(pp, 2); if (!pr.pierce) dead = true; } }
      }
      if (dead) projectiles.splice(i, 1);
    }
  }
  function updateHazards(dt) {
    for (var i = hazards.length - 1; i >= 0; i--) {
      var h = hazards[i]; h.t -= dt;
      if (h.t > 0) continue;
      if (!h.fired) {
        h.fired = true; var dx = P.x - h.x, dy = P.y - h.y, rx = h.radius * 0.9, ry = h.radius * 0.42;
        if (P && !P.dead && P.z < 46 && (dx * dx) / (rx * rx) + (dy * dy) / (ry * ry) <= 1) hurtPlayer(h.dmg, sign(dx) || 1, false);
        var col = h.kind === "whirl" ? "#8fe8ff" : h.kind === "meteor" ? "#ff9a5c" : "#ffcf7a";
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
    else if (p.type === "food") { var before = P.hp; P.hp = Math.min(P.maxHp, P.hp + 25); S.score += 10; popup(P.x, P.y - 132, "+" + Math.round(P.hp - before) + " HP", "#9df0a0", 22); if (A) A.sfx("heal"); }
    else if (p.type === "potion") { var pb = P.hp; P.hp = Math.min(P.maxHp, P.hp + 45); P.mana = Math.min(P.maxMana, P.mana + 25); S.score += 25; popup(P.x, P.y - 134, "+" + Math.round(P.hp - pb) + " HP", "#ff9aa8", 25); ring(P.x, P.y - 2, "#ff9aa8", 74); burst(p.x, p.y - 26, 26, "#ff9aa8", 8, "star", 0.9); if (A) A.sfx("potion"); }
    else if (p.type === "mana") { P.mana = Math.min(P.maxMana, P.mana + 30); S.score += 10; popup(P.x, P.y - 132, "+30 MANA", "#9fe8ff", 22); if (A) A.sfx("mana"); }
  }
  function updatePickups(dt) {
    var zs = S.zone * ZONE_W;
    for (var i = pickups.length - 1; i >= 0; i--) {
      var p = pickups[i]; p.age += dt; p.life -= dt; p.hitFlash = Math.max(0, p.hitFlash - dt);
      if (p.life <= 0) { pickups.splice(i, 1); continue; }
      var canCollect = P && !P.dead && S.screen === "playing";
      if (canCollect && p.age > 0.3) {
        if (!p.magnet && Math.hypot(p.x - P.x, p.y - (P.y - 30)) < 185) p.magnet = true;
        if (p.magnet) {
          var dx = P.x - p.x, dy = (P.y - 34) - p.y, dz = (P.z + 36) - p.z, dist = Math.hypot(dx, dy, p.z - 36) || 1, sp = 660 * dt;
          p.x += dx / Math.max(dist, 1) * Math.min(dist, sp) * 1.2; p.y += dy / Math.max(dist, 1) * Math.min(dist, sp) * 1.2; p.z = lerp(p.z, P.z + 36, Math.min(1, dt * 10));
          if (Math.hypot(p.x - P.x, p.y - P.y) < 40) { collectPickup(p); pickups.splice(i, 1); continue; }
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
  var KNIGHT_ART = [{ id: "bramble", weapon: "sword" }, { id: "cinder", weapon: "twin" }, { id: "marigold", weapon: "hammer" }, { id: "tide", weapon: "spear" }];
  function updateGame(dt) {
    S.gameTime += dt;
    if (S.intro > 0) { updateIntro(dt); return; }
    if (S.bossCardT > 0) { updateBossCard(dt); return; }
    S.stageTime += dt;
    if (S.bannerT > 0) { S.bannerT -= dt; if (S.bannerT <= 0) hideBanner(); }
    if (S.bossIntro > 0) S.bossIntro -= dt;
    if (S.stageTime > 11 && EL.hintBar && !EL.hintBar.classList.contains("fade")) EL.hintBar.classList.add("fade");
    if (P) updatePlayer(dt);
    updateBot(dt);
    for (var i = 0; i < enemies.length; i++) updateEnemy(enemies[i], dt);
    for (var j = enemies.length - 1; j >= 0; j--) if (enemies[j].dead && enemies[j].deadT <= 0) enemies.splice(j, 1);
    updateBoss(dt);
    updateProjectiles(dt); updateHazards(dt); updatePickups(dt); updateFx(dt);
    if (S.combo > 0) { S.comboT -= dt; if (S.comboT <= 0) { S.combo = 0; S.comboT = 0; S.comboRankIdx = 0; } }
    if (S.zone < 3 && S.zonePhase === "fighting" && !S.stageCleared && aliveAdds() === 0) zoneCleared();
    var zs = S.zone * ZONE_W, maxCam = Math.max(zs, zs + ZONE_W - VW), tcam;
    if (P && !P.dead) {
      tcam = clamp(P.x - VW * 0.5 + P.facing * Math.min(70, VW * 0.07), zs, maxCam);
      if (S.zonePhase === "cleared" && S.zone < 3) tcam = clamp(P.x - VW * 0.5, zs, Math.max(zs, zs + ZONE_W - VW + 60));
    } else tcam = S.camX;
    S.camX = lerp(S.camX, tcam, 1 - Math.exp(-6 * dt));
    if (P) P.y = clamp(P.y, GROUND_TOP + 18, GROUND_BOT - 4);
    updateHud();
  }
  function updateHud(force) {
    if (!P) return;
    wid(EL.hpFill, clamp(P.hp / P.maxHp * 100, 0, 100)); tx(EL.hpText, Math.ceil(P.hp) + " / " + P.maxHp);
    wid(EL.manaFill, clamp(P.mana / P.maxMana * 100, 0, 100)); tx(EL.manaText, Math.floor(P.mana) + " / " + P.maxMana);
    wid(EL.xpFill, clamp(P.xp / P.xpNeed * 100, 0, 100)); tx(EL.hudLevel, "Lv " + P.level);
    tx(EL.goldText, String((profile.gold || 0) + S.runGold)); tx(EL.scoreText, S.score.toLocaleString());
    var showCombo = S.combo >= 2; if (EL.comboWrap) { if (EL.comboWrap.classList.contains("on") !== showCombo) EL.comboWrap.classList.toggle("on", showCombo); }
    tx(EL.comboNum, String(S.combo)); wid(EL.comboFill, clamp(S.comboT / 2.4 * 100, 0, 100));
    var st = STAGES[S.stageIdx];
    tx(EL.stageName, st.name);
    var deadBoss = boss && boss.dead;
    tx(EL.objectiveText, S.zone === 3 ? (deadBoss ? "The crown is broken" : st.goals[3]) : (S.zonePhase === "cleared" ? "Area clear — head right →" : st.goals[S.zone]));
    var pipKey = S.stageIdx + ":" + S.zone + ":" + (deadBoss ? "d" : "a");
    if (ui.pipKey !== pipKey && EL.zonePips) {
      ui.pipKey = pipKey; var ph = "";
      for (var i = 0; i < 4; i++) ph += '<i class="' + (i < S.zone || deadBoss ? "done" : i === S.zone ? "now" : "") + '"></i>';
      EL.zonePips.innerHTML = ph;
    }
    var bOn = !!(boss && !boss.gone);
    if (EL.bossBar && EL.bossBar.classList.contains("hidden") === bOn) EL.bossBar.classList.toggle("hidden", !bOn);
    if (bOn) wid(EL.bossFill, clamp(boss.hp / boss.maxHp * 100, 0, 100));
    var goOn = S.zonePhase === "cleared" && S.zone < 3 && !S.stageCleared && S.screen === "playing";
    if (EL.goPrompt && EL.goPrompt.classList.contains("hidden") === goOn) EL.goPrompt.classList.toggle("hidden", !goOn);
  }
  function render() {
    ctx.setTransform(sx, 0, 0, sy, 0, 0); ctx.clearRect(0, 0, VW, VH);
    var titleLike = S.screen === "title" || S.screen === "select" || S.screen === "map" || (S.screen === "how" && S.howReturn !== "pause") || (S.screen === "pause" && !P);
    if (titleLike || !P) { Art.drawTitleScene(ctx, VW, S.time, KNIGHT_ART); return; }
    var st = STAGES[S.stageIdx], cam = S.camX, shx = 0, shy = 0;
    if (S.shake > 0.01) { shx = (Math.random() - 0.5) * S.shake * 18; shy = (Math.random() - 0.5) * S.shake * 9; }
    var zoom = 1;
    if (S.intro > 0) { var zu = clamp(S.intro / S.introDur, 0, 1); zoom = 1 + 0.14 * (1 - zu) * (1 - zu); }
    else if (S.bossCardT > 0) { var bo = S.bossCardOut > 0 ? Math.max(0, S.bossCardOut / 0.24) : 1; zoom = 1 + 0.07 * Math.min(1, S.bossCardT / 0.4) * bo; }
    ctx.save();
    if (zoom !== 1) { ctx.translate(VW / 2, VH / 2); ctx.scale(zoom, zoom); ctx.translate(-VW / 2, -VH / 2); }
    ctx.save(); ctx.translate(shx, shy);
    Art.drawBackground(ctx, st.bg, cam, VW, S.time);
    Art.drawGround(ctx, st.bg, cam, VW, S.time);
    ctx.save(); ctx.translate(-cam, 0);
    for (var h = 0; h < hazards.length; h++) Art.drawHazard(ctx, hazards[h], S.time);
    var list = [];
    for (var i = 0; i < props.length; i++) { var pr = props[i]; if (!pr.dead) list.push({ y: pr.y, k: 0, o: pr }); }
    for (var j = 0; j < pickups.length; j++) { var pk = pickups[j]; if (pk.life > 2 || Math.floor(S.time * 8) % 2 === 0) list.push({ y: pk.y, k: 1, o: pk }); }
    for (var e = 0; e < enemies.length; e++) list.push({ y: enemies[e].y, k: 2, o: enemies[e] });
    if (boss && !boss.gone) list.push({ y: boss.y, k: 2, o: boss });
    if (BOT && allyOn) list.push({ y: BOT.y + 0.04, k: 3, o: BOT });
    if (P) list.push({ y: P.y + (P.state === "dodge" ? 0.1 : 0), k: 3, o: P });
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
          if (o.type === "archer") drawE = { x: o.x, y: o.y, z: o.z, facing: o.facing, state: "aim", stateT: o.stateT, type: o.type, hitFlash: o.hitFlash, seed: o.seed, scale: o.scale };
          else if (o.type === "hexer") drawE = { x: o.x, y: o.y, z: o.z, facing: o.facing, state: "cast", stateT: o.stateT, type: o.type, hitFlash: o.hitFlash, seed: o.seed, scale: o.scale };
        }
        if (o.dead) { ctx.save(); ctx.globalAlpha = clamp(o.deadT / 0.6, 0, 1); Art.drawEnemy(ctx, drawE, S.time); ctx.restore(); }
        else Art.drawEnemy(ctx, drawE, S.time);
      } else if (it.k === 3) {
        var psc = 0.97, psh = 1 - Math.min(0.5, (o.z || 0) / 360), blink = o.invuln > 0 && o.flash <= 0 && Math.floor(S.time * 22) % 2 === 0;
        Art.drawShadow(ctx, o.x, o.y - 2, 34 * psc * psh, 10 * psc * psh, 0.34);
        if (!blink) Art.drawKnight(ctx, o.k, o, S.time);
        if (o.isAlly) {
          /* small marker so the ally is easy to pick out */
          ctx.save();
          ctx.fillStyle = Art.KSTYLE[o.id].accent || "#9fe8ff";
          ctx.strokeStyle = "rgba(20,12,8,.7)"; ctx.lineWidth = 2;
          var my = o.y - 152 + Math.sin(S.time * 5) * 3;
          ctx.beginPath(); ctx.moveTo(o.x - 8, my - 7); ctx.lineTo(o.x + 8, my - 7); ctx.lineTo(o.x, my + 5); ctx.closePath();
          ctx.fill(); ctx.stroke();
          ctx.restore();
        }
      }
    }
    for (var q = 0; q < projectiles.length; q++) Art.drawProjectile(ctx, projectiles[q], S.time);
    for (var s = 0; s < slashes.length; s++) Art.drawSlash(ctx, slashes[s]);
    Art.drawParticles(ctx, particles, popups);
    ctx.restore();
    Art.drawForeground(ctx, st.bg, cam, VW, S.time);
    ctx.restore();
    ctx.restore();
  }

  /* ------------------------------------------------------------ main loop */
  var lastT = 0, portraitT = 0, portraitClock = 0;
  function animatePortraits() {
    if (S.screen === "select") {
      var cards = EL.knightCards ? EL.knightCards.querySelectorAll(".portrait") : [];
      for (var i = 0; i < cards.length; i++) { try { Art.drawKnightPortrait(cards[i], knightArt(i), 0.5 + i * 0.9 + portraitClock * 1.3); } catch (e) {} }
    } else if (S.screen === "map" && EL.campPortrait) {
      try { Art.drawKnightPortrait(EL.campPortrait, knightArt(profile.knight), 0.7 + portraitClock * 1.3); } catch (e) {}
    }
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
      if (S.finishT > 0) { S.finishT -= real; if (S.finishT <= 0) { S.finishT = 0; S.slowmo = 1; stageClear(); } }
      if (S.deadT > 0) { S.deadT -= real; if (S.deadT <= 0) { S.deadT = 0; S.slowmo = 1; showGameOver(); } }
    }
    if (EL.flash) { var op = (S.flashA * 0.42).toFixed(2); if (EL.flash.__o !== op) { EL.flash.__o = op; EL.flash.style.opacity = op; } }
    render();
  }

  /* ------------------------------------------------------------ input */
  var GAME_KEYS = ["KeyW", "KeyA", "KeyS", "KeyD", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space", "KeyJ", "KeyZ", "KeyK", "KeyX", "KeyL", "KeyC", "ShiftLeft", "ShiftRight", "KeyQ", "KeyE", "Escape", "KeyP"];
  function isButton(el) { return !!(el && el.tagName === "BUTTON"); }
  function onKeyDown(e) {
    if (e.target && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
    var c = e.code || e.key; initAudio();
    if (S.screen === "playing") {
      if (GAME_KEYS.indexOf(c) >= 0) e.preventDefault();
      if (S.intro > 0) { if (!e.repeat && (c === "Space" || c === "Enter" || c === "Escape" || c === "KeyJ" || c === "KeyK")) skipIntro(); return; }
      if (S.bossCardT > 0) { if (!e.repeat && (c === "Space" || c === "Enter" || c === "Escape" || c === "KeyJ" || c === "KeyK")) endBossCard(); return; }
      if (c === "Escape" || c === "KeyP") { if (!e.repeat) pauseGame(); return; }
      keys[c] = true;
      if (!e.repeat) {
        if (c === "KeyJ" || c === "KeyZ") doLight();
        else if (c === "KeyK" || c === "KeyX") doHeavy();
        else if (c === "KeyL" || c === "KeyC") doMagic();
        else if (c === "Space") doJump();
        else if (c === "ShiftLeft" || c === "ShiftRight" || c === "KeyQ") doDodge();
      }
      return;
    }
    if (S.screen === "how") { if (c === "Escape" || c === "Enter") { if (!e.repeat) { e.preventDefault(); closeHow(); } } return; }
    if (S.screen === "pause") { if (c === "Escape" || c === "KeyP") { if (!e.repeat) { e.preventDefault(); resumeGame(); } } return; }
    if (S.screen === "select") {
      if (e.repeat) return;
      if (c === "Escape") { e.preventDefault(); if (S.selectKeep) { showScreen("map"); renderMap(); music("map"); } else { showScreen("title"); refreshTitle(); music("title"); } }
      else if (c === "Enter" && !isButton(document.activeElement)) { e.preventDefault(); confirmKnight(); }
      else if (c === "ArrowRight" || c === "ArrowLeft") { e.preventDefault(); S.selKnight = (S.selKnight + (c === "ArrowRight" ? 1 : 3)) % 4; markSelect(); if (A) A.sfx("click"); }
      return;
    }
    if (S.screen === "map") {
      if (e.repeat) return;
      if (c === "Escape") { e.preventDefault(); quitToTitle(); }
      else if (c === "Enter" && !isButton(document.activeElement)) { e.preventDefault(); startStage(S.mapSel); }
      return;
    }
    if (S.screen === "title") {
      if (c === "Enter" && !isButton(document.activeElement)) { e.preventDefault(); openSelect(true); }
    }
  }
  function onKeyUp(e) {
    var c = e.code || e.key; keys[c] = false;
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
    syncAllyBtn();
    var allyBtn = document.getElementById("allyToggle");
    if (allyBtn) allyBtn.addEventListener("click", function () { initAudio(); setAlly(!allyOn); if (A) A.sfx("click"); });
    window.addEventListener("keydown", onKeyDown); window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", clearInput);
    window.addEventListener("pointerdown", function () { initAudio(); if (S.screen === "playing") { if (S.intro > 0) skipIntro(); else if (S.bossCardT > 0) endBossCard(); } }, true);
    window.addEventListener("resize", resize);
    document.addEventListener("visibilitychange", function () { if (document.hidden && S.screen === "playing") pauseGame(); lastT = performance.now(); });
    window.addEventListener("storage", function (e) { if (e.key === "ug.mute" && A) { A.setMuted(e.newValue === "true", false); refreshMute(); } });
    window.addEventListener("message", function (e) { if (e.data && typeof e.data.arcadeMute === "boolean" && A) { A.setMuted(e.data.arcadeMute, false); refreshMute(); } });
    canvas.addEventListener("mousedown", function (e) { if (S.screen !== "playing") return; initAudio(); if (S.intro > 0) { skipIntro(); return; } if (S.bossCardT > 0) { endBossCard(); return; } if (e.button === 0) doLight(); else if (e.button === 2) doHeavy(); });
    canvas.addEventListener("contextmenu", function (e) { e.preventDefault(); });
    EL.startBtn.addEventListener("click", function () { initAudio(); if (A) A.sfx("click"); openSelect(true); });
    EL.continueBtn.addEventListener("click", function () { initAudio(); profile = loadProfile(); if (!profile) { refreshTitle(); return; } S.selKnight = profile.knight; openMap(); });
    EL.howBtn.addEventListener("click", function () { initAudio(); openHow(false); });
    EL.howClose.addEventListener("click", function () { if (A) A.sfx("click"); closeHow(); });
    EL.selectBack.addEventListener("click", function () { if (A) A.sfx("click"); if (S.selectKeep) { showScreen("map"); renderMap(); music("map"); } else { showScreen("title"); refreshTitle(); music("title"); } });
    EL.confirmKnight.addEventListener("click", function () { confirmKnight(); });
    EL.knightCards.addEventListener("click", function (e) {
      var t = e.target; while (t && t !== EL.knightCards && !(t.classList && t.classList.contains("kcard"))) t = t.parentNode;
      if (!t || t === EL.knightCards) return; initAudio(); S.selKnight = clamp(parseInt(t.getAttribute("data-knight"), 10) || 0, 0, 3); markSelect(); if (A) A.sfx("click");
    });
    EL.mapBackBtn.addEventListener("click", function () { if (A) A.sfx("click"); quitToTitle(); });
    EL.mapNodes.addEventListener("click", function (e) {
      var t = e.target; while (t && t !== EL.mapNodes && !(t.classList && t.classList.contains("map-node"))) t = t.parentNode;
      if (!t || t === EL.mapNodes || t.disabled) return; initAudio(); selectMapStage(parseInt(t.getAttribute("data-stage"), 10) || 0);
    });
    EL.upgradeList.addEventListener("click", function (e) {
      var t = e.target; while (t && t !== EL.upgradeList && !(t.getAttribute && t.getAttribute("data-buy"))) t = t.parentNode;
      if (!t || t === EL.upgradeList) return; initAudio(); buyUpgrade(t.getAttribute("data-buy"));
    });
    EL.toBattleBtn.addEventListener("click", function () { if (EL.toBattleBtn.disabled) return; initAudio(); if (A) A.sfx("confirm"); startStage(S.mapSel); });
    EL.campKnight.addEventListener("click", function () { initAudio(); if (A) A.sfx("click"); openSelect(false); });
    EL.resumeBtn.addEventListener("click", function () { if (A) A.sfx("click"); resumeGame(); });
    EL.pauseHowBtn.addEventListener("click", function () { if (A) A.sfx("click"); openHow(true); });
    EL.restartBtn.addEventListener("click", function () { if (A) A.sfx("click"); restartStage(); });
    EL.quitBtn.addEventListener("click", function () { if (A) A.sfx("click"); quitToTitle(); });
    EL.resNextBtn.addEventListener("click", function () { if (A) A.sfx("confirm"); resultsNext(); });
    EL.resReplayBtn.addEventListener("click", function () { if (A) A.sfx("click"); restartStage(); });
    EL.retryBtn.addEventListener("click", function () { if (A) A.sfx("click"); restartStage(); });
    EL.goQuitBtn.addEventListener("click", function () { if (A) A.sfx("click"); quitToTitle(); });
    EL.vicCampBtn.addEventListener("click", function () { if (A) A.sfx("click"); openMap(); });
    EL.vicTitleBtn.addEventListener("click", function () { if (A) A.sfx("click"); quitToTitle(); });
    EL.muteBtn.addEventListener("click", function () { initAudio(); toggleMute(); });
    bindStick();
    bindTouchBtn(EL.tLight, doLight); bindTouchBtn(EL.tHeavy, doHeavy); bindTouchBtn(EL.tMagic, doMagic); bindTouchBtn(EL.tDodge, doDodge); bindTouchBtn(EL.tJump, doJump);
  }

  /* ------------------------------------------------------------ debug + boot */
  function exposeDebug() {
    window.__crownbreakers = {
      get ready() { return S.ready; },
      get screen() { return S.screen; },
      get mode() { return S.screen === "pause" ? "paused" : S.screen; },
      get state() {
        return { screen: S.screen, stage: S.stageIdx, zone: S.zone, zonePhase: S.zonePhase, knight: profile.knight, gold: profile.gold, runGold: S.runGold,
          score: S.score, combo: S.combo, maxCombo: S.maxCombo, kos: S.kos, enemies: aliveAdds(), hazards: hazards.length, projectiles: projectiles.length,
          enemyList: enemies.filter(function (e) { return !e.dead; }).map(function (e) { return { type: e.type, x: e.x, y: e.y, hp: e.hp, state: e.state }; }),
          boss: boss ? { hp: boss.hp, maxHp: boss.maxHp, dead: boss.dead, phase: boss.phase, kind: boss.bossKind, x: boss.x, y: boss.y } : null,
          player: P ? { x: P.x, y: P.y, z: P.z, hp: P.hp, maxHp: P.maxHp, mana: P.mana, maxMana: P.maxMana, state: P.state, facing: P.facing, dead: P.dead, level: P.level } : null,
          allyOn: allyOn, ally: BOT ? { x: BOT.x, y: BOT.y, state: BOT.state, knight: BOT.id, facing: BOT.facing, combo: BOT.combo } : null,
          intro: S.intro > 0, introOut: S.introOut > 0, bossCard: S.bossCardT > 0, comboRank: S.comboRankIdx,
          camX: S.camX, unlocked: profile.unlockedStage, cleared: profile.cleared.slice(), upgrades: { damage: profile.upgrades.damage, vitality: profile.upgrades.vitality, focus: profile.upgrades.focus, fortune: profile.upgrades.fortune },
          results: S.results ? { rank: S.results.rank, time: S.results.time, kos: S.results.kos, combo: S.results.combo, gold: S.results.gold, score: S.results.score } : null };
      },
      startAdventure: function (knightIdx) { initAudio(); profile = defaultProfile(); S.selKnight = clamp(parseInt(knightIdx, 10) || 0, 0, 3); S.selectKeep = false; confirmKnight(); return S.screen; },
      startStage: function (n, z) { S.debugUnlock = true; startStage(n, z || 0, { skipIntro: true }); S.debugUnlock = false; lastT = performance.now(); return S.screen; },
      startStageWithIntro: function (n, z) { S.debugUnlock = true; startStage(n, z || 0); S.debugUnlock = false; lastT = performance.now(); return S.screen; },
      skipIntro: function () { if (S.intro > 0) { skipIntro(); return true; } if (S.bossCardT > 0) { endBossCard(); return true; } return false; },
      jumpToZone: function (z) {
        if (S.screen !== "playing") return false;
        enemies.length = 0; props.length = 0; pickups.length = 0; projectiles.length = 0; hazards.length = 0; particles.length = 0; popups.length = 0; slashes.length = 0; boss = null;
        toggle(EL.bossBar, false); S.stageCleared = false; S.finishT = 0; S.slowmo = 1; S.slowmoT = 0; S.deadT = 0; S.intro = 0; S.bossCardT = 0; S.introOut = 0; S.bossCardOut = 0;
        document.body.classList.remove("intro"); if (EL.intro) { EL.intro.classList.remove("show", "out"); EL.intro.classList.add("hidden"); } if (EL.bossCard) { EL.bossCard.classList.remove("show", "out"); EL.bossCard.classList.add("hidden"); }
        enterZone(clamp(parseInt(z, 10) || 0, 0, 3), false, { noCard: true }); return true;
      },
      spawnEnemy: function (type, x, y) {
        if (S.screen !== "playing" || !P) return false;
        if (S.zonePhase === "cleared" || S.zonePhase === "boss") { S.zonePhase = "fighting"; toggle(EL.goPrompt, false); }
        var e = spawnEnemy(type, x == null ? P.x + P.facing * 95 : x, y == null ? P.y : y, true); e.state = "chase"; e.stateT = 0; return true;
      },
      damageAll: function (n) { if (S.screen !== "playing") return false; var amt = n || 9999; eachTarget(function (e) { damageEnemy(e, Math.min(amt, e.hp), { kind: "heavy", dir: P.facing, launch: true }); }); return true; },
      killBoss: function () { if (!boss || boss.dead) return false; damageEnemy(boss, boss.hp, { kind: "heavy", dir: P.facing }); if (!boss.dead) bossDown(boss); return true; },
      addGold: function (n) { profile.gold = Math.max(0, (profile.gold || 0) + (parseInt(n, 10) || 0)); saveProfile(); if (S.screen === "map") renderMap(); return profile.gold; },
      clearStage: function () {
        if (S.screen !== "playing") return false;
        for (var i = 0; i < enemies.length; i++) { var e = enemies[i]; if (!e.dead) { e.dead = true; e.hp = 0; e.state = "dead"; e.stateT = 0; e.deadT = 0.5; } }
        if (boss && !boss.dead) { boss.dead = true; boss.hp = 0; boss.state = "dead"; }
        S.slowmo = 1; S.slowmoT = 0; S.finishT = 0; S.deadT = 0; stageClear(); return S.screen;
      },
      openMap: function () { openMap(); return S.screen; }, showVictory: function () { showVictory(); return S.screen; },
      buyUpgrade: function (id) { return buyUpgrade(id); }, setGod: function (on) { S.god = !!on; return S.god; },
      hurt: function (n) { if (!P || S.screen !== "playing") return false; P.invuln = 0; return hurtPlayer(parseInt(n, 10) || 10, 1, false); },
      selectKnight: function (i) { S.selKnight = clamp(parseInt(i, 10) || 0, 0, 3); markSelect(); return S.selKnight; },
      setAlly: function (on) { setAlly(on); return allyOn; },
      confirmKnight: function () { confirmKnight(); return S.screen; }
    };
  }
  function boot() {
    detectTouch(); resize(); buildSelect(); refreshMute(); refreshTitle(); showScreen("title");
    if (A) A.setMusic("title");
    bindEvents();
    try { Art.build(); } catch (e) {}
    render();
    lastT = performance.now(); requestAnimationFrame(frame);
    S.ready = true; exposeDebug();
  }
  boot();
})();
