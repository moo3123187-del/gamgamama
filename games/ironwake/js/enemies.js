/* Ironwake — bestiary stats, hitboxes, movement and AI for the four-episode campaign. */
(function () {
  "use strict";
  var IW = window.IW = window.IW || {};
  var E = IW.Enemies = {};
  var EM = IW.EnemyModels, L = IW.Levels;
  var CELL = L.CELL, WALL_H = L.WALL_H;
  var TAU = Math.PI * 2;

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function rnd(a, b) { return a + Math.random() * (b - a); }
  function damp(cur, target, rate, dt) { return cur + (target - cur) * (1 - Math.exp(-rate * dt)); }
  function easeOut(t) { t = clamp(t, 0, 1); return 1 - (1 - t) * (1 - t); }
  function easeInOut(t) { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }
  function easeOutBack(t) { t = clamp(t, 0, 1); var c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); }
  function angDiff(a, b) { var d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; }

  /* zones: [worldY, radius, crit, forwardOffset] on the enemy's body. */
  var STATS = {
    rifleman: { name: "Possessed Rifleman", model: "soldier", ai: "gunner", hp: 50, speed: 4.3, radius: 0.42, gap: 1.35, score: 120, spawnDur: 0.5, color: 0xff6a2e, blood: 0xff7a30,
      keepDist: 9, losRange: 26, windup: 0.36, burstN: 2, burstGap: 0.12, burstDmg: 6, shotCd: 1.25, shotSpread: 0.05, muzzleY: 1.42, muzzleFwd: 0.6,
      zones: [[1.05, 0.55, false, 0], [1.72, 0.34, true, 0]], drops: [["bullets", 0.34], ["stim", 0.12]] },
    trooper: { name: "Ash Trooper", model: "soldier", ai: "trooper", hp: 62, speed: 4.0, radius: 0.44, gap: 1.35, score: 160, spawnDur: 0.52, color: 0xff8a3a, blood: 0xff8a40,
      keepDist: 5.5, losRange: 20, windup: 0.46, burstN: 5, burstGap: 0.02, burstDmg: 5, shotCd: 2.3, shotSpread: 0.09, muzzleY: 1.45, muzzleFwd: 0.6,
      zones: [[1.08, 0.58, false, 0], [1.78, 0.35, true, 0]], drops: [["shells", 0.4], ["stim", 0.12]] },
    gunner: { name: "Iron Gunner", model: "soldier", ai: "gunner", hp: 230, speed: 2.4, radius: 0.7, gap: 1.7, score: 520, spawnDur: 0.75, color: 0xff4a26, blood: 0xff8a40, heavy: true,
      keepDist: 11, losRange: 28, windup: 0.55, burstN: 6, burstGap: 0.085, burstDmg: 4, shotCd: 2.1, shotSpread: 0.055, muzzleY: 1.7, muzzleFwd: 0.8,
      zones: [[1.35, 0.8, false, 0], [2.15, 0.46, true, 0]], drops: [["bullets", 0.5], ["armor", 0.2], ["medkit", 0.2]] },
    imp: { name: "Cinder Imp", model: "fiend", ai: "caster", hp: 58, speed: 3.7, radius: 0.46, gap: 1.4, score: 140, spawnDur: 0.5, color: 0xff9a3a, blood: 0xff8a3a,
      keepDist: 8, losRange: 22, windup: 0.5, orbDmg: 12, orbSpeed: 10.5, orbKind: "imp", orbCount: 1, castY: 1.25, castFwd: 0.5, castCd: 2.1,
      zones: [[1.0, 0.55, false, 0], [1.62, 0.35, true, 0]], drops: [["cells", 0.2], ["stim", 0.12]] },
    demon: { name: "Furnace Hound", model: "fiend", ai: "charger", hp: 96, speed: 4.4, radius: 0.58, gap: 1.45, score: 220, spawnDur: 0.55, color: 0xff5a2a, blood: 0xff7a36,
      meleeDmg: 14, chargeDmg: 20, windup: 0.32, zones: [[1.35, 0.8, false, 0], [2.15, 0.46, true, 0]], drops: [["stim", 0.3], ["bullets", 0.15]] },
    spectre: { name: "Cinder Spectre", model: "fiend", ai: "charger", hp: 112, speed: 4.9, radius: 0.58, gap: 1.45, score: 270, spawnDur: 0.55, color: 0x9fe8ff, blood: 0x9fe8ff,
      meleeDmg: 15, chargeDmg: 22, windup: 0.24, zones: [[1.35, 0.8, false, 0], [2.15, 0.46, true, 0]], drops: [["cells", 0.25], ["stim", 0.2]] },
    knight: { name: "Slag Knight", model: "fiend", ai: "caster", hp: 225, speed: 2.9, radius: 0.72, gap: 1.85, score: 500, spawnDur: 0.8, color: 0xff7a2a, blood: 0xff9a40, heavy: true,
      keepDist: 9, losRange: 26, windup: 0.66, orbDmg: 20, orbSpeed: 9.2, orbKind: "knight", orbCount: 1, castY: 2.15, castFwd: 0.7, castCd: 2.5, meleeDmg: 20, slamCd: 2.6,
      zones: [[1.85, 1.0, false, 0], [3.2, 0.52, true, 0]], drops: [["rockets", 0.35], ["medkit", 0.3], ["shells", 0.25]] },
    brood: { name: "Broodling", model: "brood", ai: "melee", hp: 30, speed: 5.7, radius: 0.34, gap: 1.1, score: 70, spawnDur: 0.38, color: 0xff8a2a, blood: 0xff7a30,
      meleeDmg: 6, windup: 0.2, reach: 2.0, zones: [[0.55, 0.52, false, 0]], drops: [["stim", 0.08]] },
    skull: { name: "Ember Skull", model: "skull", ai: "skull", hp: 30, speed: 5.3, radius: 0.36, gap: 1.2, score: 110, spawnDur: 0.42, color: 0xffb050, blood: 0xffb050, fly: true,
      meleeDmg: 10, windup: 0.3, zones: [[1.62, 0.55, false, 0]], drops: [["cells", 0.15]] },
    gazer: { name: "The Watcher", model: "gazer", ai: "gazer", hp: 130, speed: 2.2, radius: 0.62, gap: 1.7, score: 300, spawnDur: 0.66, color: 0xff6ad0, blood: 0xff6ad0, fly: true,
      keepDist: 10, losRange: 28, windup: 0.55, orbDmg: 11, orbSpeed: 9.6, orbKind: "gazer", orbCount: 3, castY: 1.85, castFwd: 0.6, castCd: 2.4,
      zones: [[2.0, 0.36, true, 0.1], [1.95, 0.95, false, 0]], drops: [["cells", 0.5], ["medkit", 0.2]] },
    mortar: { name: "Ash Mortar", model: "mortar", ai: "mortar", hp: 270, speed: 2.1, radius: 0.72, gap: 1.85, score: 620, spawnDur: 0.85, color: 0xff7a2a, blood: 0xff9a40, heavy: true,
      keepDist: 12, losRange: 30, windup: 0.62, orbDmg: 24, orbSpeed: 12.5, orbKind: "mortar", orbCount: 1, castY: 2.7, castFwd: 0.8, castCd: 2.4, meleeDmg: 20, slamCd: 2.3,
      zones: [[1.8, 1.0, false, 0], [3.1, 0.48, true, 0]], drops: [["rockets", 0.5], ["medkit", 0.25]] },
    boss: { name: "The Forgeheart", model: "boss", ai: "boss", boss: true, hp: 700, speed: 1.2, radius: 1.45, gap: 1.85, score: 2500, spawnDur: 1.4, color: 0xff9a3a, blood: 0xffb040,
      enrageAt: 0.42, zones: [[1.5, 1.3, false, 0], [3.0, 1.62, false, 0], [4.2, 0.56, true, 0.2]], drops: [["medkit", 1], ["shells", 1]] },
    warlord: { name: "The Warlord", model: "warlord", ai: "warlord", boss: true, hp: 1500, speed: 1.45, radius: 1.6, gap: 2.15, score: 4000, spawnDur: 1.5, color: 0xff5a2a, blood: 0xff8a40,
      enrageAt: 0.45, zones: [[1.3, 1.25, false, 0], [2.7, 1.35, false, 0], [4.4, 0.62, true, 0.35], [5.2, 0.48, false, 0]], drops: [["medkit", 1], ["rockets", 1], ["cells", 1]] },
    overmind: { name: "The Overmind", model: "overmind", ai: "overmind", boss: true, hp: 2000, speed: 2.2, radius: 1.75, gap: 2.3, score: 6000, spawnDur: 1.6, color: 0xff6ad0, blood: 0xff7ad0,
      enrageAt: 0.5, zones: [[3.7, 1.45, true, 0.35], [3.2, 2.1, false, 0], [1.6, 1.6, false, 0]], drops: [["medkit", 1], ["cells", 1], ["shells", 1]] },
    ghoul: { name: "Rime Ghoul", model: "fiend", ai: "charger", hp: 120, speed: 4.8, radius: 0.56, gap: 1.45, score: 260, spawnDur: 0.5, color: 0x9fe8ff, blood: 0x9fe8ff,
      meleeDmg: 15, chargeDmg: 24, windup: 0.3, zones: [[1.15, 0.62, false, 0], [1.8, 0.42, true, 0]], drops: [["stim", 0.25], ["fuel", 0.2]] },
    shard: { name: "Shardling", model: "skull", ai: "skull", hp: 34, speed: 5.8, radius: 0.34, gap: 1.15, score: 120, spawnDur: 0.38, color: 0xc8f4ff, blood: 0xc8f4ff, fly: true,
      meleeDmg: 10, windup: 0.26, zones: [[1.55, 0.5, false, 0]], drops: [["fuel", 0.14], ["stim", 0.05]] },
    acolyte: { name: "Glass Acolyte", model: "fiend", ai: "caster", hp: 160, speed: 3.0, radius: 0.62, gap: 1.75, score: 360, spawnDur: 0.66, color: 0x8fe6ff, blood: 0x9fe8ff,
      keepDist: 9, losRange: 25, windup: 0.6, orbDmg: 16, orbSpeed: 9.8, orbKind: "frost", orbCount: 2, castY: 1.95, castFwd: 0.6, castCd: 2.3,
      zones: [[1.2, 0.6, false, 0], [2.0, 0.42, true, 0]], drops: [["cells", 0.3], ["fuel", 0.25], ["stim", 0.15]] },
    hailgun: { name: "Hailgunner", model: "soldier", ai: "gunner", hp: 300, speed: 2.2, radius: 0.74, gap: 1.8, score: 700, spawnDur: 0.82, color: 0xbfefff, blood: 0x9fe8ff, heavy: true,
      keepDist: 11, losRange: 28, windup: 0.58, burstN: 6, burstGap: 0.08, burstDmg: 5, shotCd: 2.2, shotSpread: 0.06, muzzleY: 1.8, muzzleFwd: 0.85,
      zones: [[1.45, 0.86, false, 0], [2.25, 0.5, true, 0]], drops: [["bullets", 0.4], ["fuel", 0.35], ["armor", 0.2]] },
    wisp: { name: "Frost Wisp", model: "gazer", ai: "gazer", hp: 140, speed: 2.4, radius: 0.58, gap: 1.7, score: 380, spawnDur: 0.62, color: 0xbfefff, blood: 0xc8f4ff, fly: true,
      keepDist: 10, losRange: 27, windup: 0.55, orbDmg: 12, orbSpeed: 9.8, orbKind: "frost", orbCount: 3, castY: 1.9, castFwd: 0.6, castCd: 2.5, summonType: "shard", summonCap: 4,
      zones: [[2.0, 0.4, true, 0.1], [1.95, 0.9, false, 0]], drops: [["cells", 0.45], ["fuel", 0.3]] },
    sentinel: { name: "Vault Sentinel", model: "mortar", ai: "mortar", hp: 360, speed: 1.4, radius: 0.76, gap: 1.9, score: 780, spawnDur: 0.9, color: 0x9fe8ff, blood: 0x9fe8ff, heavy: true,
      keepDist: 13, losRange: 30, windup: 0.68, orbDmg: 26, orbSpeed: 12.5, orbKind: "frost", orbCount: 1, castY: 2.9, castFwd: 0.8, castCd: 2.5, meleeDmg: 22, slamCd: 2.4,
      zones: [[1.9, 1.0, false, 0], [3.2, 0.5, true, 0]], drops: [["rockets", 0.4], ["fuel", 0.35], ["medkit", 0.2]] },
    glazier: { name: "The Glazier", model: "boss", ai: "boss", boss: true, hp: 1300, speed: 1.3, radius: 1.45, gap: 1.9, score: 3500, spawnDur: 1.45, color: 0x9fe8ff, blood: 0xc8f4ff,
      enrageAt: 0.45, orbKind: "glaze", summonType: "shard", zones: [[1.5, 1.3, false, 0], [3.0, 1.62, false, 0], [4.2, 0.56, true, 0.2]], drops: [["medkit", 1], ["fuel", 1], ["cells", 1]] },
    architect: { name: "The Architect", model: "overmind", ai: "overmind", boss: true, hp: 2600, speed: 2.0, radius: 1.8, gap: 2.35, score: 8000, spawnDur: 1.65, color: 0xaef0ff, blood: 0xc8f4ff,
      enrageAt: 0.5, orbKind: "glaze", summonTypes: ["shard", "acolyte", "ghoul"], zones: [[3.7, 1.5, true, 0.35], [3.2, 2.15, false, 0], [1.6, 1.65, false, 0]], drops: [["medkit", 1], ["cells", 1], ["fuel", 1]] }
  };
  E.STATS = STATS;
  E.NAMES = {};
  for (var sk in STATS) if (Object.prototype.hasOwnProperty.call(STATS, sk)) E.NAMES[sk] = STATS[sk].name;

  /* ------------------------------------------------------------ geometry & ray helpers */
  function circleBlocked(level, x, z, r) {
    if (level.isSolid(x, z)) return true;
    for (var i = 0; i < 8; i++) {
      var a = i * Math.PI / 4;
      if (level.isSolid(x + Math.cos(a) * r * 0.92, z + Math.sin(a) * r * 0.92)) return true;
    }
    return false;
  }
  function moveCircle(level, x, z, dx, dz, r) {
    var nx = x + dx, hitX = false, hitZ = false;
    if (!circleBlocked(level, nx, z, r)) x = nx; else hitX = true;
    var nz = z + dz;
    if (!circleBlocked(level, x, nz, r)) z = nz; else hitZ = true;
    return { x: x, z: z, hitX: hitX, hitZ: hitZ };
  }
  function wallDist(level, ox, oy, oz, dx, dy, dz, maxDist) {
    var cols = level.cols, rows = level.rows;
    var u = ox / CELL + cols / 2, v = oz / CELL + rows / 2;
    var c = Math.floor(u), r = Math.floor(v);
    if (!level.isFloorCell(c, r)) return 0;
    var stepX = dx > 0 ? 1 : -1, stepZ = dz > 0 ? 1 : -1;
    var tDeltaX = Math.abs(dx) > 1e-7 ? CELL / Math.abs(dx) : Infinity;
    var tDeltaZ = Math.abs(dz) > 1e-7 ? CELL / Math.abs(dz) : Infinity;
    var tMaxX = Math.abs(dx) > 1e-7 ? ((dx > 0 ? (c + 1 - u) : (c - u)) * CELL) / dx : Infinity;
    var tMaxZ = Math.abs(dz) > 1e-7 ? ((dz > 0 ? (r + 1 - v) : (r - v)) * CELL) / dz : Infinity;
    var t = 0, guard = 0, hit = false;
    while (guard++ < 200) {
      var tn = Math.min(tMaxX, tMaxZ);
      if (tn > maxDist) break;
      t = tn;
      if (tMaxX < tMaxZ) { c += stepX; tMaxX += tDeltaX; } else { r += stepZ; tMaxZ += tDeltaZ; }
      if (!level.isFloorCell(c, r)) { hit = true; break; }
    }
    var best = hit ? t : maxDist;
    if (dy < -1e-6) { var tf = -oy / dy; if (tf >= 0 && tf < best) best = tf; }
    else if (dy > 1e-6) { var tc = (WALL_H - oy) / dy; if (tc >= 0 && tc < best) best = tc; }
    return Math.max(0, best);
  }
  function hasLOS(level, ax, ay, az, bx, by, bz) {
    var dx = bx - ax, dy = by - ay, dz = bz - az, len = Math.sqrt(dx * dx + dy * dy + dz * dz);
    if (len < 0.001) return true;
    dx /= len; dy /= len; dz /= len;
    return wallDist(level, ax, ay, az, dx, dy, dz, len) >= len - 0.25;
  }
  function raySphere(ox, oy, oz, dx, dy, dz, cx, cy, cz, r) {
    var ocx = cx - ox, ocy = cy - oy, ocz = cz - oz;
    var t = ocx * dx + ocy * dy + ocz * dz;
    var l2 = ocx * ocx + ocy * ocy + ocz * ocz;
    var d2 = l2 - t * t;
    if (d2 > r * r) return -1;
    var th = Math.sqrt(r * r - d2);
    var t0 = t - th;
    return t0 >= 0 ? t0 : 0;
  }
  function raycastEnemy(e, ox, oy, oz, dx, dy, dz, maxDist) {
    if (!e || e.dead || e.state === "spawn") return null;
    if (e.modelGate && e.modelGate()) return null;
    var st = e.stats, zones = st.zones, best = null;
    var sy = Math.sin(e.yaw), cy = Math.cos(e.yaw);
    // bosses with a weak core: the exposed core takes crit damage while it is open
    if (st.boss && e.exposedCore) {
      var tx = e.x + sy * e.exposedFwd, ty = e.exposedY, tz = e.z + cy * e.exposedFwd;
      var te = raySphere(ox, oy, oz, dx, dy, dz, tx, ty, tz, e.exposedR);
      if (te >= 0 && te <= maxDist) best = { t: te, crit: true };
    }
    for (var i = 0; i < zones.length; i++) {
      var Z = zones[i];
      var zx = e.x + sy * Z[3], zz = e.z + cy * Z[3];
      var t = raySphere(ox, oy, oz, dx, dy, dz, zx, Z[0], zz, Z[1]);
      if (t >= 0 && t <= maxDist && (!best || t < best.t - 0.001)) best = { t: t, crit: Z[2] };
    }
    return best;
  }
  /* Segment test used by player projectiles (rockets / plasma). */
  E.orbHits = function (e, x, y, z, pad) {
    if (!e || e.dead || e.state === "spawn") return false;
    var zones = e.stats.zones, sy = Math.sin(e.yaw), cy = Math.cos(e.yaw), p = pad || 0;
    for (var i = 0; i < zones.length; i++) {
      var Z = zones[i], zx = e.x + sy * Z[3], zz = e.z + cy * Z[3], rr = Z[1] + p;
      var dx = x - zx, dy = y - Z[0], dz = z - zz;
      if (dx * dx + dy * dy + dz * dz < rr * rr) return true;
    }
    return false;
  };
  E.circleBlocked = circleBlocked; E.moveCircle = moveCircle; E.wallDist = wallDist; E.hasLOS = hasLOS;
  E.raycastEnemy = raycastEnemy; E.raySphere = raySphere;

  /* ------------------------------------------------------------ enemy object */
  function Enemy(type, x, z, ctx) {
    var st = STATS[type] || STATS.rifleman;
    var model = EM.build(type);
    var diff = ctx.diff || {};
    this.type = type; this.stats = st; this.model = model; this.root = model.root; this.parts = model.parts;
    this.x = x; this.z = z; this.y = 0; this.kx = 0; this.kz = 0;
    this.hp = Math.round(st.hp * (diff.hpMul || 1)); this.maxHp = this.hp;
    this.radius = st.radius; this.speedMul = diff.speedMul || 1;
    this.yaw = Math.atan2(ctx.player.x - x, ctx.player.z - z);
    this.state = "spawn"; this.stateT = 0; this.spawnT = 0; this.spawnDur = st.spawnDur || 0.55;
    this.dead = false; this.deadT = 0; this.flashT = 0; this.wasFlash = false; this.staggerT = 0; this.gibbed = false;
    this.vx = 0; this.vz = 0; this.cd = rnd(0.35, 1.0); this.walkT = Math.random() * 6; this.t = Math.random() * 4;
    this.burstLeft = 0; this.burstT = 0; this.strafeT = 0; this.chargeCd = rnd(0.8, 1.8); this.slamCd = rnd(0.4, 1.0);
    this.summonCd = rnd(3.2, 5.2); this.summonCount = 0; this.pendingVolley = 0; this.pendingT = 0; this.rocketsLeft = 0; this.rocketT = 0;
    this.actionCd = st.boss ? 1.1 : 0; this.actionIdx = -1; this.enraged = false; this.exposedCore = false; this.exposedFwd = 0; this.exposedY = 0; this.exposedR = 0;
    this.recoverDur = 0.6; this.chargeDirX = 0; this.chargeDirZ = 1; this.chargeHit = false; this.slamRec = false;
    this.anim = { armL: null, armR: null, elbL: null, elbR: null, lean: null, armLZ: null, armRZ: null };
    this.dormant = !st.boss;
    this.fightT = 0; this.fightTarget = null;
    this.chillT = 0; this._baseMul = this.speedMul; this.stunnedT = 0;
    this.root.position.set(x, -0.5, z); this.root.scale.setScalar(0.01); this.root.rotation.y = this.yaw;
    ctx.scene.add(this.root);
  }
  E.create = function (type, x, z, ctx) { return new Enemy(type, x, z, ctx); };
  /* Monster-on-monster damage (infighting): the victim turns on its attacker for a while. */
  E.hurtByEnemy = function (e, dmg, sx, sz, attacker, ctx) {
    if (!e || e.dead || e.state === "spawn") return 0;
    if (attacker && attacker !== e && !e.stats.boss) { e.fightTarget = attacker; e.fightT = Math.max(e.fightT, 9); }
    var dx = (sx == null ? (attacker ? attacker.x : e.x + 1) : sx) - e.x, dz = (sz == null ? (attacker ? attacker.z : e.z) : sz) - e.z;
    var l = Math.sqrt(dx * dx + dz * dz) || 1;
    var dealt = e.takeDamage(dmg, dx / l, dz / l, false, ctx);
    if (dealt > 0 && !e.dead && ctx && ctx.onInfight) ctx.onInfight(e, attacker);
    return dealt;
  };
  E.setExposedCore = function (e, open, fwd, y, r) {
    e.exposedCore = !!open; if (open) { e.exposedFwd = fwd || 0; e.exposedY = y || 3; e.exposedR = r || 0.95; }
  };

  Enemy.prototype.setFlash = function (on) {
    var fl = this.model.flashMats || [];
    for (var i = 0; i < fl.length; i++) {
      var m = fl[i]; if (!m.userData) continue;
      var T = IW.Tex;
      if (on) { T.setEmissive(m, 0xffd9a8); m.emissiveIntensity = 0.9; }
      else { T.setEmissive(m, m.userData.baseE || 0); m.emissiveIntensity = m.userData.baseI || 0; }
    }
  };
  Enemy.prototype.takeDamage = function (amount, dirx, dirz, crit, ctx) {
    if (this.dead || this.state === "spawn") return 0;
    var st = this.stats;
    // The Forgeheart and the Glazier only take full damage through an exposed core.
    var dmg = amount;
    if ((this.type === "boss" || this.type === "glazier") && !this.exposedCore) dmg *= crit ? 0.62 : 0.4;
    else if (crit) dmg = amount * 1.5;
    // Warlord, Overmind and Architect take reduced damage from bodyshots, full from crit spots
    else if ((this.type === "warlord" || this.type === "overmind" || this.type === "architect") && !crit) dmg = amount * 0.8;
    dmg = Math.max(1, Math.round(dmg));
    var wasHp = this.hp;
    this.hp -= dmg;
    this.flashT = 0.12; this.wasFlash = true; this.setFlash(true);
    if ((this.type === "boss" || this.type === "glazier") && crit && this.exposedCore) ctx.sfx && ctx.sfx("bossCoreHit");
    if (st.boss) {
      if (!this.enraged && this.hp > 0 && this.hp <= this.maxHp * (st.enrageAt || 0.45)) {
        this.enraged = true; this.exposedCore = false; this.state = "enrage"; this.stateT = 0;
        ctx.sfx && ctx.sfx("bossRoar"); ctx.shake && ctx.shake(0.5);
        ctx.onBossEnrage && ctx.onBossEnrage(this);
      }
    } else if (st.heavy) {
      this.staggerT = Math.max(this.staggerT, crit ? 0.12 : 0.03);
      this.kx += dirx * 0.35; this.kz += dirz * 0.35;
    } else {
      this.staggerT = Math.max(this.staggerT, 0.16);
      var kb = (this.type === "demon" || this.type === "spectre") ? 2.6 : 4.6;
      this.kx += dirx * kb; this.kz += dirz * kb;
    }
    if (this.hp <= 0) {
      /* overkill: a huge hit (or a big chunk of the monster's health) bursts it into gibs */
      this.gibbed = !st.boss && (st.heavy ? dmg >= 120 : (dmg >= 70 || (dmg >= 25 && (dmg - wasHp) >= this.maxHp * 0.4)));
      this.hp = 0; this.die(ctx, dirx, dirz);
    }
    return dmg;
  };
  Enemy.prototype.die = function (ctx, dirx, dirz) {
    if (this.dead) return;
    var st = this.stats;
    this.dead = true; this.deadT = 0; this.state = "dead"; this.exposedCore = false;
    this.setFlash(false); this.flashT = 0;
    var kb = st.boss ? 0 : st.heavy ? 1.2 : 3.2;
    this.kx = (dirx || 0) * kb; this.kz = (dirz || rnd(-0.6, 0.6)) * kb;
    ctx.sfx && ctx.sfx(st.boss ? "bossSlam" : "kill");
    if (this.gibbed) ctx.sfx && ctx.sfx("gib");
    ctx.onEnemyKilled && ctx.onEnemyKilled(this, { dirx: dirx || 0, dirz: dirz || 0 });
  };

  function separation(e, ctx, out) {
    var ax = 0, az = 0, arr = ctx.enemies;
    for (var i = 0; i < arr.length; i++) {
      var o = arr[i]; if (o === e || o.dead || o.state === "spawn") continue;
      var dx = e.x - o.x, dz = e.z - o.z, d2 = dx * dx + dz * dz;
      var minD = (e.radius + o.radius) * 0.95;
      if (d2 < minD * minD && d2 > 0.0001) {
        var d = Math.sqrt(d2), push = (minD - d) / minD;
        var w = o.stats.boss ? 2.2 : 1.0;
        ax += (dx / d) * push * w; az += (dz / d) * push * w;
      }
    }
    out.x = ax; out.z = az; return out;
  }
  var _sep = { x: 0, z: 0 };

  Enemy.prototype.move = function (dx, dz, ctx) {
    var m = moveCircle(ctx.level, this.x, this.z, dx, dz, this.radius);
    this.x = m.x; this.z = m.z; return m;
  };
  Enemy.prototype.keepOutOfPlayer = function (ctx, dt) {
    if (this.dead || this.state === "spawn") return;
    var p = ctx.player; if (!p || p.dead) return;
    var dx = this.x - p.x, dz = this.z - p.z, d = Math.sqrt(dx * dx + dz * dz);
    var minD = this.radius + (this.stats.gap || 1.4);
    if (d >= minD) return;
    if (d < 0.001) { dx = Math.sin(this.yaw + Math.PI); dz = Math.cos(this.yaw + Math.PI); d = 1; }
    var step = Math.min(minD - d, (this.stats.boss || this.stats.heavy ? 2.4 : 7.0) * dt + 0.07);
    var nx = dx / d, nz = dz / d;
    var m = moveCircle(ctx.level, this.x, this.z, nx * step, nz * step, this.radius);
    if (m.x === this.x && m.z === this.z) {
      var sx = -nz, sz = nx;
      var m2 = moveCircle(ctx.level, this.x, this.z, sx * step, sz * step, this.radius);
      if (m2.x === this.x && m2.z === this.z) m2 = moveCircle(ctx.level, this.x, this.z, -sx * step, -sz * step, this.radius);
      m = m2;
    }
    this.x = m.x; this.z = m.z;
  };
  Enemy.prototype.face = function (tx, tz, dt, rate) {
    var want = Math.atan2(tx - this.x, tz - this.z);
    this.yaw += angDiff(this.yaw, want) * (1 - Math.exp(-(rate || 9) * dt));
  };
  Enemy.prototype.castPoint = function (st) {
    var sy = Math.sin(this.yaw), cy = Math.cos(this.yaw), f = st.castFwd || 0.5;
    return { x: this.x + sy * f, y: st.castY || 1.4, z: this.z + cy * f };
  };
  Enemy.prototype.fireOrb = function (ctx, kind, speed, dmg, count, fan) {
    var st = this.stats, p = ctx.player;
    var c = this.castPoint(st);
    var ty = 1.15 + (p.y || 0);
    var baseA = Math.atan2(p.x - c.x, p.z - c.z);
    var dy = ty - c.y, hd = Math.sqrt((p.x - c.x) * (p.x - c.x) + (p.z - c.z) * (p.z - c.z)) || 0.001;
    var pitch = Math.atan2(dy, hd), cp = Math.cos(pitch), sp = Math.sin(pitch);
    var n = count || 1, half = (n - 1) / 2, step = fan == null ? 0.17 : fan;
    for (var i = 0; i < n; i++) {
      var a = baseA + (i - half) * step;
      ctx.spawnOrb(c.x, c.y, c.z, Math.sin(a) * cp, sp, Math.cos(a) * cp, speed, dmg, kind, this);
    }
  };

  /* -------------------------------------------------------------- update entry */
  Enemy.prototype.update = function (dt, ctx) {
    this.t += dt;
    if (this.dead) { this.updateDead(dt, ctx); return; }
    if (this.flashT > 0) {
      this.flashT -= dt;
      if (this.flashT <= 0 && this.wasFlash) { this.wasFlash = false; this.setFlash(false); }
    }
    /* chilled enemies (Rime projector, Thumper shock, frost orbs) slow down while the cold lasts */
    if (this.chillT > 0) {
      this.chillT -= dt;
      if (this.chillT <= 0) { this.chillT = 0; this.speedMul = this._baseMul || this.speedMul; }
      else { this.speedMul = (this._baseMul || 1) * (this.stats.boss ? 0.72 : 0.45); }
    }
    if (this.fightT > 0) {
      this.fightT -= dt;
      if (!this.fightTarget || this.fightTarget.dead || this.fightT <= 0) { this.fightT = 0; this.fightTarget = null; }
    }
    if (this.state === "spawn") {
      this.spawnT += dt;
      var k = clamp(this.spawnT / this.spawnDur, 0, 1);
      this.root.scale.setScalar(Math.max(0.01, easeOutBack(k)));
      this.root.position.set(this.x, -0.5 * (1 - k), this.z);
      if (!this.stats.boss) this.face(ctx.player.x, ctx.player.z, dt, 8);
      this.root.rotation.y = this.yaw;
      this.pose(dt, ctx);
      if (k >= 1) {
        this.state = this.dormant ? "idle" : "chase"; this.stateT = 0; this.root.scale.setScalar(1); this.root.position.set(this.x, 0, this.z);
        if (this.stats.boss) this.actionCd = 0.9;
        if (ctx.onEnemySpawnEnd) ctx.onEnemySpawnEnd(this);
      }
      return;
    }
    if (this.dormant) {
      var qdx = ctx.player.x - this.x, qdz = ctx.player.z - this.z, qd2 = qdx * qdx + qdz * qdz;
      if (this.stats.boss || this.fightT > 0 || qd2 < 15 * 15 || (qd2 < 27 * 27 && hasLOS(ctx.level, this.x, 1.6, this.z, ctx.player.x, 1.2, ctx.player.z))) {
        this.dormant = false; this.state = "chase"; this.cd = Math.max(this.cd, rnd(0.35, 1.0));
      } else {
        this.root.position.set(this.x, 0, this.z); this.root.rotation.y = this.yaw;
        this.pose(dt, ctx); return;
      }
    }
    if (this.staggerT > 0) {
      this.staggerT -= dt;
      this.move(this.kx * dt, this.kz * dt, ctx);
      this.kx *= Math.exp(-8 * dt); this.kz *= Math.exp(-8 * dt);
      if (!this.stats.boss && !this.stats.heavy) {
        this.cd = Math.max(0, this.cd - dt); this.actionCd = Math.max(0, this.actionCd - dt);
        this.keepOutOfPlayer(ctx, dt);
        this.root.position.set(this.x, 0, this.z); this.root.rotation.y = this.yaw; this.pose(dt, ctx); return;
      }
    }
    this.cd = Math.max(0, this.cd - dt); this.actionCd = Math.max(0, this.actionCd - dt);
    this.chargeCd = Math.max(0, this.chargeCd - dt); this.slamCd = Math.max(0, this.slamCd - dt);
    this.summonCd = Math.max(0, this.summonCd - dt);
    var ai = this.stats.ai;
    /* Infighting: aim the usual AI at the rival monster with a stand-in player object. */
    var uctx = ctx;
    if (this.fightT > 0 && this.fightTarget && !this.fightTarget.dead && !this.stats.boss) {
      var foe = this.fightTarget, self = this, realCtx = ctx;
      uctx = Object.create(ctx);
      uctx.player = { x: foe.x, z: foe.z, y: 0, dead: foe.dead, hp: 100 };
      uctx.hurtPlayer = function (a, sx, sz) { if (!foe.dead) E.hurtByEnemy(foe, a, sx == null ? self.x : sx, sz == null ? self.z : sz, self, realCtx); };
    }
    if (ai === "gunner") this.updateGunner(dt, uctx);
    else if (ai === "trooper") this.updateTrooper(dt, uctx);
    else if (ai === "caster") this.updateCaster(dt, uctx);
    else if (ai === "charger") this.updateCharger(dt, uctx);
    else if (ai === "melee") this.updateMelee(dt, uctx);
    else if (ai === "skull") this.updateSkull(dt, uctx);
    else if (ai === "gazer") this.updateGazer(dt, uctx);
    else if (ai === "mortar") this.updateMortar(dt, uctx);
    else if (ai === "boss") this.updateBoss(dt, ctx);
    else if (ai === "warlord") this.updateWarlord(dt, ctx);
    else if (ai === "overmind") this.updateOvermind(dt, ctx);
    this.keepOutOfPlayer(uctx, dt);
    this.root.position.set(this.x, 0, this.z);
    this.root.rotation.y = this.yaw;
    this.pose(dt, ctx);
  };

  /* -------------------------------------------------------------- ranged helpers */
  function hitscanAtPlayer(e, ctx, spread, dmg, muzzleY, fwd) {
    var p = ctx.player, st = e.stats;
    var sy = Math.sin(e.yaw), cy = Math.cos(e.yaw), f = fwd == null ? (st.muzzleFwd || 0.5) : fwd;
    var ox = e.x + sy * f, oy = muzzleY == null ? (st.muzzleY || 1.4) : muzzleY, oz = e.z + cy * f;
    var tx = p.x, ty = 1.12 + (p.y || 0), tz = p.z;
    var dx = tx - ox, dy = ty - oy, dz = tz - oz, dist = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1;
    var nx = dx / dist, ny = dy / dist, nz = dz / dist;
    // basis perpendicular to the shot line
    var ux = 0, uy = 1, uz = 0; if (Math.abs(ny) > 0.95) { ux = 1; uy = 0; }
    var rx = ny * uz - nz * uy, ry = nz * ux - nx * uz, rz = nx * uy - ny * ux;
    var rl = Math.sqrt(rx * rx + ry * ry + rz * rz) || 1; rx /= rl; ry /= rl; rz /= rl;
    var bx = ny * rz - nz * ry, by = nz * rx - nx * rz, bz = nx * ry - ny * rx;
    var a = Math.random() * TAU, rad = Math.sqrt(Math.random()) * spread;
    var cs = Math.cos(a), sn = Math.sin(a), cr = Math.cos(rad), sr = Math.sin(rad);
    var ddx = nx * cr + (rx * cs + bx * sn) * sr, ddy = ny * cr + (ry * cs + by * sn) * sr, ddz = nz * cr + (rz * cs + bz * sn) * sr;
    var wd = wallDist(ctx.level, ox, oy, oz, ddx, ddy, ddz, 42);
    var tt = clamp((p.x - ox) * ddx + (ty - oy) * ddy + (p.z - oz) * ddz, 0, Math.min(wd, 42));
    var cx = ox + ddx * tt, cyy = oy + ddy * tt, cz = oz + ddz * tt;
    var miss = Math.sqrt((cx - p.x) * (cx - p.x) + (cz - p.z) * (cz - p.z));
    var hit = tt < wd - 0.15 && miss < 0.5 && cyy > (p.y || 0) + 0.05 && cyy < (p.y || 0) + 1.85;
    var ex = ox + ddx * Math.min(wd, 42), ey = oy + ddy * Math.min(wd, 42), ez = oz + ddz * Math.min(wd, 42);
    if (ctx.tracer) ctx.tracer(ox, oy, oz, hit ? cx : ex, hit ? cyy : ey, hit ? cz : ez, 0xffb050);
    if (hit) ctx.hurtPlayer(dmg, e.x, e.z, "shot");
    return hit;
  }
  function approach(e, dt, ctx, st, dist, ux, uz) {
    var sp = st.speed * e.speedMul;
    separation(e, ctx, _sep);
    e.walkT += dt;
    e.move((ux + _sep.x * 0.9) * sp * dt, (uz + _sep.z * 0.9) * sp * dt, ctx);
  }
  function retreat(e, dt, ctx, st, ux, uz) {
    var sp = st.speed * e.speedMul * 0.85;
    separation(e, ctx, _sep);
    e.walkT += dt;
    e.move((-ux + _sep.x) * sp * dt, (-uz + _sep.z) * sp * dt, ctx);
  }

  Enemy.prototype.updateGunner = function (dt, ctx) {
    var st = this.stats, p = ctx.player, dx = p.x - this.x, dz = p.z - this.z, dist = Math.sqrt(dx * dx + dz * dz) || 0.001;
    var los = hasLOS(ctx.level, this.x, st.muzzleY, this.z, p.x, 1.15 + (p.y || 0), p.z);
    var ux = dx / dist, uz = dz / dist;
    if (this.state === "chase") {
      this.face(p.x, p.z, dt, 7);
      this.walkT += dt;
      var mx = 0, mz = 0;
      if (!los || dist > st.keepDist + 2) { mx = ux; mz = uz; }
      else if (dist < st.keepDist - 3.5) { mx = -ux; mz = -uz; }
      else { var side = Math.sin(this.walkT * 1.3 + this.t) > 0 ? 1 : -1; mx = -uz * side * 0.55; mz = ux * side * 0.55; }
      separation(this, ctx, _sep);
      var sp = st.speed * this.speedMul;
      this.move((mx + _sep.x) * sp * dt, (mz + _sep.z) * sp * dt, ctx);
      if (los && dist < st.losRange && this.cd <= 0) {
        this.state = "windup"; this.stateT = 0;
        if (this.type === "gunner") ctx.sfx && ctx.sfx("gunnerSpin");
      }
    } else if (this.state === "windup") {
      this.stateT += dt; this.face(p.x, p.z, dt, 11);
      if (this.stateT >= st.windup) { this.state = "burst"; this.burstLeft = st.burstN; this.burstT = 0; }
    } else if (this.state === "burst") {
      this.face(p.x, p.z, dt, 11);
      this.burstT -= dt;
      if (this.burstT <= 0 && this.burstLeft > 0) {
        this.burstLeft--; this.burstT = st.burstGap;
        hitscanAtPlayer(this, ctx, st.shotSpread, st.burstDmg);
        ctx.sfx && ctx.sfx(this.type === "gunner" ? "enemyShot" : "pistol");
      }
      if (this.burstLeft <= 0 && this.burstT <= 0) {
        this.state = "recover"; this.stateT = 0; this.cd = rnd(st.shotCd * 0.85, st.shotCd * 1.25);
      }
    } else if (this.state === "recover") {
      this.stateT += dt;
      if (this.stateT >= 0.32) { this.state = "chase"; this.stateT = 0; }
    }
  };

  Enemy.prototype.updateTrooper = function (dt, ctx) {
    var st = this.stats, p = ctx.player, dx = p.x - this.x, dz = p.z - this.z, dist = Math.sqrt(dx * dx + dz * dz) || 0.001;
    var los = hasLOS(ctx.level, this.x, st.muzzleY, this.z, p.x, 1.15 + (p.y || 0), p.z);
    var ux = dx / dist, uz = dz / dist;
    if (this.state === "chase") {
      this.face(p.x, p.z, dt, 8);
      if (!los || dist > st.keepDist + 1.5) approach(this, dt, ctx, st, dist, ux, uz);
      else if (dist < 3.6) retreat(this, dt, ctx, st, ux, uz);
      else { this.walkT += dt; var side = Math.sin(this.walkT * 1.6 + this.t) > 0 ? 1 : -1; separation(this, ctx, _sep); this.move((-uz * side * 0.4 + _sep.x) * st.speed * this.speedMul * dt, (ux * side * 0.4 + _sep.z) * st.speed * this.speedMul * dt, ctx); }
      if (los && dist < st.losRange && this.cd <= 0) { this.state = "windup"; this.stateT = 0; }
    } else if (this.state === "windup") {
      this.stateT += dt; this.face(p.x, p.z, dt, 12);
      if (this.stateT >= st.windup) { this.state = "blast"; this.stateT = 0; }
    } else if (this.state === "blast") {
      this.stateT += dt;
      if (this.stateT >= 0.05) {
        for (var i = 0; i < st.burstN; i++) hitscanAtPlayer(this, ctx, st.shotSpread, st.burstDmg);
        ctx.sfx && ctx.sfx("enemyShotgun");
        this.state = "recover"; this.stateT = 0; this.cd = rnd(st.shotCd * 0.85, st.shotCd * 1.25); this.recoverDur = 0.42;
      }
    } else if (this.state === "recover") {
      this.stateT += dt;
      if (this.stateT >= (this.recoverDur || 0.42)) { this.state = "chase"; this.stateT = 0; }
    }
  };

  Enemy.prototype.updateCaster = function (dt, ctx) {
    var st = this.stats, p = ctx.player, dx = p.x - this.x, dz = p.z - this.z, dist = Math.sqrt(dx * dx + dz * dz) || 0.001;
    var los = hasLOS(ctx.level, this.x, st.castY, this.z, p.x, 1.15 + (p.y || 0), p.z);
    var ux = dx / dist, uz = dz / dist;
    if (this.state === "chase") {
      this.face(p.x, p.z, dt, 7);
      if (st.slamCd && this.slamCd <= 0 && dist < 3.2 && !p.dead) { this.state = "slamWind"; this.stateT = 0; ctx.sfx && ctx.sfx("bruteTele"); return; }
      this.walkT += dt; this.strafeT += dt;
      var mx = 0, mz = 0;
      if (!los || dist > st.keepDist + 2.5) { mx = ux; mz = uz; }
      else if (dist < st.keepDist - 3) { mx = -ux; mz = -uz; }
      else { var side = Math.sin(this.walkT * 1.4 + this.t) > 0 ? 1 : -1; mx = -uz * side * 0.6; mz = ux * side * 0.6; }
      separation(this, ctx, _sep);
      var sp = st.speed * this.speedMul;
      this.move((mx + _sep.x) * sp * dt, (mz + _sep.z) * sp * dt, ctx);
      if (los && dist < st.losRange && this.cd <= 0) { this.state = "windup"; this.stateT = 0; ctx.sfx && ctx.sfx(this.type === "knight" ? "knightCast" : "spitTell"); }
    } else if (this.state === "windup") {
      this.stateT += dt; this.face(p.x, p.z, dt, 12);
      if (this.stateT >= st.windup) {
        this.fireOrb(ctx, st.orbKind, st.orbSpeed, st.orbDmg, st.orbCount || 1, st.orbCount > 1 ? 0.19 : 0.17);
        ctx.sfx && ctx.sfx(this.type === "knight" ? "knightCast" : "impCast");
        this.state = "recover"; this.stateT = 0; this.recoverDur = 0.36; this.cd = rnd(st.castCd * 0.85, st.castCd * 1.2);
      }
    } else if (this.state === "slamWind") {
      this.stateT += dt; this.face(p.x, p.z, dt, 12);
      if (this.stateT >= 0.56) {
        if (dist < 3.9 && !p.dead) ctx.hurtPlayer(st.meleeDmg, this.x, this.z, "slam");
        ctx.shake && ctx.shake(0.4); ctx.sfx && ctx.sfx("bossSlam");
        ctx.shockwave && ctx.shockwave(this.x, this.z, this, 7.5, 10, true);
        this.state = "slamRec"; this.stateT = 0; this.slamCd = st.slamCd || 2.4;
        ctx.fxBurst && ctx.fxBurst(this.x + Math.sin(this.yaw) * 1.2, 0.25, this.z + Math.cos(this.yaw) * 1.2, 0xffa040, 14, 4);
      }
    } else if (this.state === "slamRec") {
      this.stateT += dt;
      if (this.stateT >= 0.85) { this.state = "chase"; this.stateT = 0; }
    } else if (this.state === "recover") {
      this.stateT += dt;
      if (this.stateT >= (this.recoverDur || 0.36)) { this.state = "chase"; this.stateT = 0; }
    }
  };

  Enemy.prototype.updateCharger = function (dt, ctx) {
    var st = this.stats, p = ctx.player, dx = p.x - this.x, dz = p.z - this.z, dist = Math.sqrt(dx * dx + dz * dz) || 0.001;
    var ux = dx / dist, uz = dz / dist;
    if (this.state === "chase") {
      this.face(p.x, p.z, dt, 9);
      if (dist < 2.7 && this.cd <= 0) { this.state = "clawWind"; this.stateT = 0; ctx.sfx && ctx.sfx("houndGrowl"); return; }
      if (this.chargeCd <= 0 && dist > 3.6 && dist < 15 && hasLOS(ctx.level, this.x, 1.6, this.z, p.x, 1.2, p.z)) {
        this.state = "chargeWind"; this.stateT = 0; ctx.sfx && ctx.sfx("bruteTele"); return;
      }
      if (dist > 2.4) approach(this, dt, ctx, st, dist, ux, uz);
    } else if (this.state === "chargeWind") {
      this.stateT += dt; this.face(p.x, p.z, dt, 14);
      if (this.stateT >= 0.56) {
        this.chargeDirX = dx / dist; this.chargeDirZ = dz / dist; this.chargeHit = false;
        this.state = "charge"; this.stateT = 0; ctx.sfx && ctx.sfx("bruteCharge");
      }
    } else if (this.state === "charge") {
      this.stateT += dt; this.walkT += dt;
      var res = this.move(this.chargeDirX * 14.5 * this.speedMul * dt, this.chargeDirZ * 14.5 * this.speedMul * dt, ctx);
      if (res.hitX || res.hitZ) {
        this.state = "stun"; this.stateT = 0; this.kx = -this.chargeDirX * 1.8; this.kz = -this.chargeDirZ * 1.8;
        ctx.sfx && ctx.sfx("bruteStun"); ctx.shake && ctx.shake(0.3);
        ctx.fxBurst && ctx.fxBurst(res.x + this.chargeDirX * 0.7, 1.2, res.z + this.chargeDirZ * 0.7, 0xffc06a, 14, 5);
      } else {
        if (!this.chargeHit && dist < 2.1 && (p.y || 0) < 0.8 && !p.dead) {
          ctx.hurtPlayer(st.chargeDmg, this.x, this.z, "charge"); this.chargeHit = true;
          this.kx = -this.chargeDirX * 1.4; this.kz = -this.chargeDirZ * 1.4;
        }
        if (this.stateT >= 0.72 || this.chargeHit) { this.state = "recover"; this.stateT = 0; this.chargeCd = 2.5; this.recoverDur = 0.7; }
      }
    } else if (this.state === "stun") {
      this.stateT += dt;
      this.move(this.kx * dt, this.kz * dt, ctx); this.kx *= Math.exp(-6 * dt); this.kz *= Math.exp(-6 * dt);
      if (this.stateT >= 0.85) { this.state = "recover"; this.stateT = 0; this.chargeCd = 1.8; this.recoverDur = 0.5; }
    } else if (this.state === "clawWind") {
      this.stateT += dt; this.face(p.x, p.z, dt, 13);
      if (this.stateT >= st.windup) {
        if (dist < 3.1 && !p.dead) ctx.hurtPlayer(st.meleeDmg, this.x, this.z, "claw");
        ctx.sfx && ctx.sfx("whoosh");
        this.state = "recover"; this.stateT = 0; this.cd = 0.95; this.recoverDur = 0.38;
      }
    } else if (this.state === "recover") {
      this.stateT += dt;
      if (this.stateT >= (this.recoverDur || 0.5)) { this.state = "chase"; this.stateT = 0; }
    }
  };

  Enemy.prototype.updateMelee = function (dt, ctx) {
    var st = this.stats, p = ctx.player, dx = p.x - this.x, dz = p.z - this.z, dist = Math.sqrt(dx * dx + dz * dz) || 0.001;
    var ux = dx / dist, uz = dz / dist;
    if (this.state === "chase") {
      this.face(p.x, p.z, dt, 11);
      if (dist < st.reach && this.cd <= 0) { this.state = "windup"; this.stateT = 0; return; }
      if (dist > 1.4) {
        this.walkT += dt;
        var weave = Math.sin(this.walkT * 3.1 + this.t) * 0.35;
        var sp = st.speed * this.speedMul;
        separation(this, ctx, _sep);
        this.move((ux - uz * weave + _sep.x) * sp * dt, (uz + ux * weave + _sep.z) * sp * dt, ctx);
      }
    } else if (this.state === "windup") {
      this.stateT += dt; this.face(p.x, p.z, dt, 14);
      if (this.stateT >= st.windup) {
        if (dist < st.reach + 0.4 && !p.dead) ctx.hurtPlayer(st.meleeDmg, this.x, this.z, "bite");
        ctx.sfx && ctx.sfx("whoosh");
        this.state = "recover"; this.stateT = 0; this.cd = 0.86;
      }
    } else if (this.state === "recover") {
      this.stateT += dt;
      if (this.stateT >= 0.34) { this.state = "chase"; this.stateT = 0; }
    }
  };

  Enemy.prototype.updateSkull = function (dt, ctx) {
    var st = this.stats, p = ctx.player, dx = p.x - this.x, dz = p.z - this.z, dist = Math.sqrt(dx * dx + dz * dz) || 0.001;
    var ux = dx / dist, uz = dz / dist;
    if (this.state === "chase") {
      this.face(p.x, p.z, dt, 9);
      if (this.cd <= 0 && dist < 9 && hasLOS(ctx.level, this.x, 1.6, this.z, p.x, 1.2, p.z)) {
        this.state = "windup"; this.stateT = 0; ctx.sfx && ctx.sfx("skullChatter"); return;
      }
      this.walkT += dt;
      if (dist > 4.2) {
        var side = Math.sin(this.walkT * 2.2 + this.t) * 0.4;
        separation(this, ctx, _sep);
        var sp = st.speed * this.speedMul;
        this.move((ux - uz * side + _sep.x) * sp * dt, (uz + ux * side + _sep.z) * sp * dt, ctx);
      }
    } else if (this.state === "windup") {
      this.stateT += dt; this.face(p.x, p.z, dt, 15);
      if (this.stateT >= st.windup) {
        this.chargeDirX = ux; this.chargeDirZ = uz; this.chargeHit = false;
        this.state = "dive"; this.stateT = 0;
      }
    } else if (this.state === "dive") {
      this.stateT += dt;
      var m = this.move(this.chargeDirX * 11.5 * this.speedMul * dt, this.chargeDirZ * 11.5 * this.speedMul * dt, ctx);
      if (!this.chargeHit && dist < 1.65 && !p.dead) { ctx.hurtPlayer(st.meleeDmg, this.x, this.z, "skull"); this.chargeHit = true; }
      if (this.chargeHit || m.hitX || m.hitZ || this.stateT >= 0.55) { this.state = "recover"; this.stateT = 0; this.cd = rnd(1.2, 1.9); }
    } else if (this.state === "recover") {
      this.stateT += dt;
      if (this.stateT >= 0.65) { this.state = "chase"; this.stateT = 0; }
    }
  };

  Enemy.prototype.updateGazer = function (dt, ctx) {
    var st = this.stats, p = ctx.player, dx = p.x - this.x, dz = p.z - this.z, dist = Math.sqrt(dx * dx + dz * dz) || 0.001;
    var los = hasLOS(ctx.level, this.x, 1.85, this.z, p.x, 1.15 + (p.y || 0), p.z);
    var ux = dx / dist, uz = dz / dist;
    if (this.state === "chase") {
      this.face(p.x, p.z, dt, 6);
      this.walkT += dt; this.strafeT += dt;
      var sumT = st.summonType || "skull", summonCap = st.summonCap || 4, skulls = 0;
      for (var i = 0; i < ctx.enemies.length; i++) { var o = ctx.enemies[i]; if (o && !o.dead && o.type === sumT) skulls++; }
      if (this.summonCd <= 0 && skulls < summonCap) { this.state = "summon"; this.stateT = 0; ctx.sfx && ctx.sfx("gazerCast"); return; }
      var mx = 0, mz = 0;
      if (!los || dist > st.keepDist + 2) { mx = ux; mz = uz; }
      else if (dist < st.keepDist - 3.5) { mx = -ux; mz = -uz; }
      else {
        mx = -uz * this.strafeDir; mz = ux * this.strafeDir;
        if (this.strafeT > 2.4) { this.strafeT = 0; if (Math.random() < 0.45) this.strafeDir *= -1; }
      }
      separation(this, ctx, _sep);
      var sp = st.speed * this.speedMul;
      this.move((mx + _sep.x) * sp * dt, (mz + _sep.z) * sp * dt, ctx);
      if (los && dist < st.losRange && this.cd <= 0) { this.state = "windup"; this.stateT = 0; ctx.sfx && ctx.sfx("spitTell"); }
    } else if (this.state === "windup") {
      this.stateT += dt; this.face(p.x, p.z, dt, 11);
      if (this.stateT >= st.windup) {
        this.fireOrb(ctx, st.orbKind, st.orbSpeed, st.orbDmg, st.orbCount || 3, 0.2);
        ctx.sfx && ctx.sfx("gazerCast");
        this.state = "recover"; this.stateT = 0; this.recoverDur = 0.4; this.cd = rnd(st.castCd * 0.85, st.castCd * 1.2);
      }
    } else if (this.state === "summon") {
      this.stateT += dt;
      if (this.stateT >= 0.55) {
        ctx.summonAdds && ctx.summonAdds(this, 2, sumT);
        this.summonCd = rnd(5.5, 7.5); this.state = "recover"; this.stateT = 0; this.recoverDur = 0.35;
      }
    } else if (this.state === "recover") {
      this.stateT += dt;
      if (this.stateT >= (this.recoverDur || 0.4)) { this.state = "chase"; this.stateT = 0; }
    }
  };

  Enemy.prototype.updateMortar = function (dt, ctx) {
    var st = this.stats, p = ctx.player, dx = p.x - this.x, dz = p.z - this.z, dist = Math.sqrt(dx * dx + dz * dz) || 0.001;
    var los = hasLOS(ctx.level, this.x, 2.4, this.z, p.x, 1.15 + (p.y || 0), p.z);
    var ux = dx / dist, uz = dz / dist;
    if (this.state === "chase") {
      this.face(p.x, p.z, dt, 5.5);
      if (this.slamCd <= 0 && dist < 3.3 && !p.dead) { this.state = "slamWind"; this.stateT = 0; ctx.sfx && ctx.sfx("bruteTele"); return; }
      if (dist > st.keepDist - 3) approach(this, dt, ctx, st, dist, ux, uz);
      else if (dist < 6) retreat(this, dt, ctx, st, ux, uz);
      if (los && dist < st.losRange && dist > 4 && this.cd <= 0) { this.state = "windup"; this.stateT = 0; ctx.sfx && ctx.sfx("bruteTele"); }
    } else if (this.state === "windup") {
      this.stateT += dt; this.face(p.x, p.z, dt, 8);
      if (this.stateT >= st.windup) {
        this.fireOrb(ctx, st.orbKind, st.orbSpeed, st.orbDmg, 1, 0.17);
        this.fireOrb(ctx, st.orbKind, st.orbSpeed * 0.92, st.orbDmg, 1, 0.06);
        ctx.sfx && ctx.sfx("mortarFire");
        this.state = "recover"; this.stateT = 0; this.cd = rnd(st.castCd * 0.85, st.castCd * 1.2); this.recoverDur = 0.5;
      }
    } else if (this.state === "slamWind") {
      this.stateT += dt; this.face(p.x, p.z, dt, 10);
      if (this.stateT >= 0.5) {
        if (dist < 4.0 && !p.dead) ctx.hurtPlayer(st.meleeDmg, this.x, this.z, "slam");
        ctx.shake && ctx.shake(0.45); ctx.sfx && ctx.sfx("bossSlam");
        ctx.shockwave && ctx.shockwave(this.x, this.z, this, 6.8, 10, true);
        this.state = "slamRec"; this.stateT = 0; this.slamCd = st.slamCd || 2.3;
      }
    } else if (this.state === "slamRec") {
      this.stateT += dt;
      if (this.stateT >= 0.8) { this.state = "chase"; this.stateT = 0; }
    } else if (this.state === "recover") {
      this.stateT += dt;
      if (this.stateT >= (this.recoverDur || 0.5)) { this.state = "chase"; this.stateT = 0; }
    }
  };

  /* -------------------------------------------------------------- the Forgeheart */
  Enemy.prototype.fireBossVolley = function (ctx) {
    var st = this.stats;
    this.fireOrb(ctx, st.orbKind || "boss", 9.2, 15, this.enraged ? 7 : 5, 0.16);
  };
  Enemy.prototype.updateBoss = function (dt, ctx) {
    var p = ctx.player, dx = p.x - this.x, dz = p.z - this.z, dist = Math.sqrt(dx * dx + dz * dz) || 0.001;
    var st = this.stats;
    if (this.state === "enrage") {
      this.stateT += dt;
      if (!this._enrageShock && this.stateT > 0.34) { this._enrageShock = true; ctx.shockwave && ctx.shockwave(this.x, this.z, this, 14, 12, true); ctx.shake && ctx.shake(0.5); }
      if (this.stateT >= 1.25) { this.state = "chase"; this.stateT = 0; this.actionCd = 0.35; this.root.scale.setScalar(1); }
      return;
    }
    if (this.state === "chase") {
      this.face(p.x, p.z, dt, 4.5);
      this.walkT += dt;
      if (dist > 5.6) { var sp = st.speed * this.speedMul * (this.enraged ? 1.5 : 1); this.move((dx / dist) * sp * dt, (dz / dist) * sp * dt, ctx); }
      if (this.actionCd <= 0 && !p.dead) {
        this.actionIdx = (this.actionIdx + 1) % 4;
        var pick = ["volley", "slam", "volley", "summon"][this.actionIdx];
        if (pick === "summon" && this.summonCount >= (this.enraged ? 2 : 1)) pick = "volley";
        if (pick === "slam" && dist > 17) pick = "volley";
        this.stateT = 0;
        if (pick === "volley") { this.state = "volleyWind"; this.pendingVolley = 0; ctx.sfx && ctx.sfx("bossVolley"); }
        else if (pick === "slam") { this.state = "slamWind"; ctx.sfx && ctx.sfx("bossTele"); }
        else { this.state = "summon"; ctx.sfx && ctx.sfx("bossRoar"); }
      }
    } else if (this.state === "volleyWind") {
      this.stateT += dt; this.face(p.x, p.z, dt, 6);
      if (this.stateT >= (this.enraged ? 0.46 : 0.58)) {
        this.fireBossVolley(ctx);
        if (this.enraged) { this.pendingVolley = 1; this.pendingT = 0.22; }
        this.state = "volleyRec"; this.stateT = 0;
      }
    } else if (this.state === "volleyRec") {
      this.stateT += dt;
      if (this.pendingVolley > 0) { this.pendingT -= dt; if (this.pendingT <= 0) { this.pendingVolley--; this.fireBossVolley(ctx); } }
      if (this.stateT >= 0.62) { this.state = "chase"; this.stateT = 0; this.actionCd = this.enraged ? 0.7 : 1.15; }
    } else if (this.state === "slamWind") {
      this.stateT += dt; this.face(p.x, p.z, dt, 7);
      if (this.stateT >= (this.enraged ? 0.78 : 0.95)) {
        E.setExposedCore(this, true, 0.9, 3.0, 1.0);
        this.state = "exposed"; this.stateT = 0; this.exposeDur = this.enraged ? 1.62 : 2.2;
        ctx.shockwave && ctx.shockwave(this.x, this.z, this, 20, 11.5, true); ctx.shake && ctx.shake(0.8); ctx.sfx && ctx.sfx("bossSlam");
      }
    } else if (this.state === "exposed") {
      this.stateT += dt;
      if (this.stateT >= this.exposeDur) { E.setExposedCore(this, false); this.state = "chase"; this.stateT = 0; this.actionCd = this.enraged ? 0.5 : 0.9; }
    } else if (this.state === "summon") {
      this.stateT += dt; this.face(p.x, p.z, dt, 5);
      if (this.stateT >= 0.62) { ctx.summonAdds && ctx.summonAdds(this, this.enraged ? 3 : 2, st.summonType || "imp"); this.summonCount++; this.state = "summonRec"; this.stateT = 0; }
    } else if (this.state === "summonRec") {
      this.stateT += dt;
      if (this.stateT >= 0.5) { this.state = "chase"; this.stateT = 0; this.actionCd = this.enraged ? 0.7 : 1.1; }
    }
  };

  /* -------------------------------------------------------------- the Warlord (cyberdemon-like) */
  Enemy.prototype.updateWarlord = function (dt, ctx) {
    var p = ctx.player, dx = p.x - this.x, dz = p.z - this.z, dist = Math.sqrt(dx * dx + dz * dz) || 0.001;
    var st = this.stats;
    if (this.state === "enrage") {
      this.stateT += dt;
      if (!this._enrageShock && this.stateT > 0.36) { this._enrageShock = true; ctx.shockwave && ctx.shockwave(this.x, this.z, this, 15, 12, true); ctx.shake && ctx.shake(0.55); }
      if (this.stateT >= 1.2) { this.state = "chase"; this.stateT = 0; this.actionCd = 0.3; }
      return;
    }
    if (this.state === "chase") {
      this.face(p.x, p.z, dt, 4.5);
      if (dist > 6.2) { var sp = st.speed * this.speedMul * (this.enraged ? 1.35 : 1); this.walkT += dt; this.move((dx / dist) * sp * dt, (dz / dist) * sp * dt, ctx); }
      if (this.actionCd <= 0 && !p.dead) {
        this.actionIdx = (this.actionIdx + 1) % 4;
        var pick = ["rockets", "stomp", "rockets", "rush"][this.actionIdx];
        if (pick === "stomp" && dist > 16) pick = "rockets";
        if (pick === "rush" && dist < 5) pick = "stomp";
        this.stateT = 0;
        if (pick === "rockets") { this.state = "rocketWind"; ctx.sfx && ctx.sfx("bossVolley"); }
        else if (pick === "stomp") { this.state = "slamWind"; ctx.sfx && ctx.sfx("bossTele"); }
        else { this.state = "rushWind"; ctx.sfx && ctx.sfx("bruteTele"); }
      }
    } else if (this.state === "rocketWind") {
      this.stateT += dt; this.face(p.x, p.z, dt, 6);
      if (this.stateT >= (this.enraged ? 0.4 : 0.52)) { this.state = "rockets"; this.stateT = 0; this.rocketsLeft = this.enraged ? 8 : 5; this.rocketT = 0; ctx.sfx && ctx.sfx("mortarFire"); }
    } else if (this.state === "rockets") {
      this.stateT += dt; this.rocketT -= dt; this.face(p.x, p.z, dt, 5);
      if (this.rocketT <= 0 && this.rocketsLeft > 0) {
        this.rocketsLeft--; this.rocketT = this.enraged ? 0.11 : 0.15;
        var c = this.castPoint({ castFwd: 1.2, castY: 4.0 });
        var ty = 1.1 + (p.y || 0), tx = p.x + rnd(-1.6, 1.6), tz = p.z + rnd(-1.6, 1.6);
        var ddx = tx - c.x, ddy = ty - c.y, ddz = tz - c.z, dl = Math.sqrt(ddx * ddx + ddy * ddy + ddz * ddz) || 1;
        ctx.spawnOrb(c.x, c.y, c.z, ddx / dl, ddy / dl, ddz / dl, 11.5, 20, "boss", this);
        ctx.sfx && ctx.sfx("rocketFire"); ctx.shake && ctx.shake(0.08);
      }
      if (this.rocketsLeft <= 0 && this.rocketT <= 0) { this.state = "recover"; this.stateT = 0; this.recoverDur = 0.5; this.actionCd = this.enraged ? 0.7 : 1.15; }
    } else if (this.state === "slamWind") {
      this.stateT += dt; this.face(p.x, p.z, dt, 6);
      if (this.stateT >= (this.enraged ? 0.62 : 0.8)) {
        if (dist < 4.4 && !p.dead) ctx.hurtPlayer(16, this.x, this.z, "slam");
        ctx.shockwave && ctx.shockwave(this.x, this.z, this, 19, 11.5, true); ctx.shake && ctx.shake(0.85); ctx.sfx && ctx.sfx("bossSlam");
        this.state = "recover"; this.stateT = 0; this.recoverDur = 0.55; this.actionCd = this.enraged ? 0.6 : 1.0;
      }
    } else if (this.state === "rushWind") {
      this.stateT += dt; this.face(p.x, p.z, dt, 12);
      if (this.stateT >= 0.5) { this.chargeDirX = dx / dist; this.chargeDirZ = dz / dist; this.chargeHit = false; this.state = "rush"; this.stateT = 0; ctx.sfx && ctx.sfx("bruteCharge"); }
    } else if (this.state === "rush") {
      this.stateT += dt; this.walkT += dt;
      var res = this.move(this.chargeDirX * 11.5 * this.speedMul * dt, this.chargeDirZ * 11.5 * this.speedMul * dt, ctx);
      if (!this.chargeHit && dist < 2.9 && !p.dead) { ctx.hurtPlayer(22, this.x, this.z, "charge"); this.chargeHit = true; }
      if (res.hitX || res.hitZ) { this.state = "stun"; this.stateT = 0; ctx.sfx && ctx.sfx("bruteStun"); ctx.shake && ctx.shake(0.4); ctx.fxBurst && ctx.fxBurst(res.x + this.chargeDirX, 1.2, res.z + this.chargeDirZ, 0xffc06a, 18, 5.5); }
      else if (this.stateT >= 0.72 || this.chargeHit) { this.state = "recover"; this.stateT = 0; this.recoverDur = 0.6; this.actionCd = this.enraged ? 0.6 : 1.0; }
    } else if (this.state === "stun") {
      this.stateT += dt;
      if (this.stateT >= 0.7) { this.state = "recover"; this.stateT = 0; this.recoverDur = 0.45; this.actionCd = 0.8; }
    } else if (this.state === "recover") {
      this.stateT += dt;
      if (this.stateT >= (this.recoverDur || 0.55)) { this.state = "chase"; this.stateT = 0; }
    }
  };

  /* -------------------------------------------------------------- the Overmind (brain-spider) */
  Enemy.prototype.updateOvermind = function (dt, ctx) {
    var p = ctx.player, dx = p.x - this.x, dz = p.z - this.z, dist = Math.sqrt(dx * dx + dz * dz) || 0.001;
    var st = this.stats;
    if (this.state === "enrage") {
      this.stateT += dt;
      if (!this._enrageShock && this.stateT > 0.36) { this._enrageShock = true; ctx.shockwave && ctx.shockwave(this.x, this.z, this, 15, 11, true); ctx.shake && ctx.shake(0.55); }
      if (this.stateT >= 1.2) { this.state = "chase"; this.stateT = 0; this.actionCd = 0.3; }
      return;
    }
    if (this.state === "chase") {
      this.face(p.x, p.z, dt, 3.6);
      this.walkT += dt;
      if (dist > 10) { var sp = st.speed * this.speedMul * (this.enraged ? 1.35 : 1); this.move((dx / dist) * sp * dt, (dz / dist) * sp * dt, ctx); }
      if (this.actionCd <= 0 && !p.dead) {
        this.actionIdx = (this.actionIdx + 1) % 4;
        var pick = ["fan", "summon", "fan2", "stomp"][this.actionIdx];
        if (pick === "stomp" && dist > 14) pick = "fan";
        if (pick === "summon" && this.summonCount >= (this.enraged ? 4 : 2)) pick = "fan2";
        this.stateT = 0;
        if (pick === "fan") { this.state = "volleyWind"; this.pendingVolley = 0; ctx.sfx && ctx.sfx("gazerCast"); }
        else if (pick === "fan2") { this.state = "volleyWind"; this.pendingVolley = 1; this.pendingT = 0.26; ctx.sfx && ctx.sfx("gazerCast"); }
        else if (pick === "stomp") { this.state = "slamWind"; ctx.sfx && ctx.sfx("bossTele"); }
        else { this.state = "summon"; ctx.sfx && ctx.sfx("bossRoar"); }
      }
    } else if (this.state === "volleyWind") {
      this.stateT += dt; this.face(p.x, p.z, dt, 5);
      if (this.stateT >= 0.55) {
        this.fireOrb(ctx, st.orbKind || "boss", 9.6, 14, this.enraged ? 7 : 5, 0.19);
        ctx.sfx && ctx.sfx("orbFire");
        this.state = "volleyRec"; this.stateT = 0;
      }
    } else if (this.state === "volleyRec") {
      this.stateT += dt;
      if (this.pendingVolley > 0) { this.pendingT -= dt; if (this.pendingT <= 0) { this.pendingVolley--; this.fireOrb(ctx, st.orbKind || "boss", 9.6, 14, this.enraged ? 7 : 5, 0.19); ctx.sfx && ctx.sfx("orbFire"); } }
      if (this.stateT >= 0.6) { this.state = "chase"; this.stateT = 0; this.actionCd = this.enraged ? 0.65 : 1.1; }
    } else if (this.state === "summon") {
      this.stateT += dt; this.face(p.x, p.z, dt, 4);
      if (this.stateT >= 0.56) {
        var n = this.enraged ? 4 : 3, types = st.summonTypes || ["brood", "skull", "imp"];
        ctx.summonAdds && ctx.summonAdds(this, n, types[this.summonCount % types.length]);
        this.summonCount++; this.state = "summonRec"; this.stateT = 0;
      }
    } else if (this.state === "summonRec") {
      this.stateT += dt;
      if (this.stateT >= 0.45) { this.state = "chase"; this.stateT = 0; this.actionCd = this.enraged ? 0.65 : 1.05; }
    } else if (this.state === "slamWind") {
      this.stateT += dt; this.face(p.x, p.z, dt, 5);
      if (this.stateT >= (this.enraged ? 0.62 : 0.78)) {
        if (dist < 4.6 && !p.dead) ctx.hurtPlayer(16, this.x, this.z, "slam");
        ctx.shockwave && ctx.shockwave(this.x, this.z, this, 17, 10.5, true); ctx.shake && ctx.shake(0.8); ctx.sfx && ctx.sfx("bossSlam");
        this.state = "recover"; this.stateT = 0; this.recoverDur = 0.5; this.actionCd = this.enraged ? 0.6 : 1.0;
      }
    } else if (this.state === "recover") {
      this.stateT += dt;
      if (this.stateT >= (this.recoverDur || 0.5)) { this.state = "chase"; this.stateT = 0; }
    }
  };

  Enemy.prototype.updateDead = function (dt, ctx) {
    this.deadT += dt;
    var st = this.stats, big = !!st.boss || !!st.heavy;
    /* gibbed monsters leave chunks, not a corpse */
    if (this.gibbed) { this.root.visible = false; if (this.deadT > 0.6) ctx.removeEnemy(this); return; }
    if (this.type === "gazer" || this.type === "skull" || this.type === "shard" || this.type === "wisp") {
      this.root.position.set(this.x + this.kx * this.deadT * 0.4, Math.max(-0.3, 0.4 - this.deadT * 2.2), this.z + this.kz * this.deadT * 0.4);
      this.root.rotation.z += dt * 2.6;
      if (this.deadT > 0.5) this.root.scale.setScalar(Math.max(0.02, 1 - (this.deadT - 0.5) / 0.55));
    } else {
      var fall = easeOut(clamp(this.deadT / (big ? 0.62 : 0.3), 0, 1));
      this.root.rotation.x = -fall * (Math.PI / 2) * 0.86 * ((this.kz || 0.1) >= 0 ? 1 : -1);
      this.root.rotation.z = fall * 0.16 * ((this.kx || 0.1) >= 0 ? 1 : -1);
      this.root.position.set(this.x + this.kx * this.deadT * 0.5, -fall * (big ? 0.35 : 0.24), this.z + this.kz * this.deadT * 0.5);
      if (this.deadT > 0.95) this.root.scale.setScalar(Math.max(0.02, 1 - (this.deadT - 0.95) / 0.7));
    }
    if (this.deadT > 1.75) { ctx.removeEnemy(this); }
  };

  /* -------------------------------------------------------------- poses */
  Enemy.prototype.pose = function (dt, ctx) {
    var P = this.parts, A = this.anim, t = this.t, s = this.state, model = this.stats.model;
    if (this._baseSpineY == null && P.spine) this._baseSpineY = P.spine.position.y;
    if (model === "soldier") {
      var mv = s === "chase" ? 1 : 0, sw = Math.sin(this.walkT * 9.5) * mv;
      P.hipL.rotation.x = -0.25 + sw * 0.62; P.hipR.rotation.x = -0.25 - sw * 0.62;
      P.kneeL.rotation.x = 0.45 + Math.max(0, -sw) * 0.5; P.kneeR.rotation.x = 0.45 + Math.max(0, sw) * 0.5;
      var leanT = 0.12 + mv * 0.05 + (s === "recover" ? -0.08 : 0);
      A.lean = damp(A.lean == null ? 0.12 : A.lean, leanT, 10, dt);
      P.spine.rotation.x = A.lean; P.spine.position.y = this._baseSpineY + Math.abs(Math.sin(this.walkT * 9.5)) * 0.04 * mv;
      P.spine.rotation.z = Math.sin(t * 1.7) * 0.02;
      var recoil = s === "burst" ? Math.min(1, this.burstT / 0.1) * 0.1 : 0;
      var aim = s === "windup" ? 0.12 : (s === "burst" ? -0.05 - recoil : 0.02);
      A.armR = damp(A.armR == null ? -1.05 : A.armR, -1.05 + aim + Math.sin(t * 1.6) * 0.03, 12, dt);
      A.armL = damp(A.armL == null ? -1.12 : A.armL, -1.12 + aim, 12, dt);
      A.elbR = damp(A.elbR == null ? -0.35 : A.elbR, -0.35 + recoil * 1.8, 12, dt);
      A.elbL = damp(A.elbL == null ? -0.55 : A.elbL, -0.55, 10, dt);
      P.armR.rotation.x = A.armR; P.armL.rotation.x = A.armL; P.armR.rotation.z = 0.1; P.armL.rotation.z = -0.34;
      P.elbowR.rotation.x = A.elbR; P.elbowL.rotation.x = A.elbL;
      P.head.rotation.x = -0.05 + Math.sin(t * 1.8) * 0.04 + (s === "windup" ? -0.08 : 0);
      P.head.rotation.y = Math.sin(t * 0.8) * 0.1;
    } else if (model === "fiend") {
      var mv2 = s === "chase" ? 1 : 0, sw2 = Math.sin(this.walkT * (this.type === "knight" ? 5.4 : 10)) * mv2;
      P.hipL.rotation.x = -0.26 + sw2 * 0.66; P.hipR.rotation.x = -0.26 - sw2 * 0.66;
      P.kneeL.rotation.x = 0.5 + Math.max(0, -sw2) * 0.5; P.kneeR.rotation.x = 0.5 + Math.max(0, sw2) * 0.5;
      var armT = -0.3 - sw2 * 0.4, elbT = -0.5, leanF = 0.16 + mv2 * 0.05, cast = 0;
      if (s === "windup" || s === "clawWind") { var k = easeOut(Math.min(1, this.stateT / (this.stats.windup || 0.4))); armT = -0.3 - 2.2 * k; elbT = -0.15; leanF = 0.16 - 0.3 * k; cast = k; }
      else if (s === "slamWind") { var ks = easeOut(Math.min(1, this.stateT / 0.56)); armT = -0.3 - 2.4 * ks; elbT = -0.1; leanF = 0.1 - 0.24 * ks; }
      else if (s === "recover" || s === "slamRec") { var kr = easeOut(Math.min(1, this.stateT / 0.24)); armT = -0.1 - 0.3 * (1 - kr); elbT = -0.25; leanF = 0.4 - 0.2 * kr; }
      else if (s === "spawn") { armT = -0.3 - 0.9 * (1 - this.spawnT / this.spawnDur); leanF = 0.34; }
      if (this.staggerT > 0) { armT = 0.35; elbT = -0.9; leanF = -0.12; }
      A.armL = damp(A.armL == null ? armT : A.armL, armT, 16, dt); A.armR = damp(A.armR == null ? armT : A.armR, armT, 16, dt);
      A.elbL = damp(A.elbL == null ? elbT : A.elbL, elbT, 15, dt); A.elbR = damp(A.elbR == null ? elbT : A.elbR, elbT, 15, dt);
      P.armL.rotation.x = A.armL; P.armR.rotation.x = A.armR; P.armL.rotation.z = -0.14; P.armR.rotation.z = 0.14;
      P.elbowL.rotation.x = A.elbL; P.elbowR.rotation.x = A.elbR;
      P.spine.rotation.x = damp(P.spine.rotation.x, leanF, 12, dt);
      P.spine.position.y = this._baseSpineY + Math.abs(Math.sin(this.walkT * 10)) * 0.045 * mv2;
      P.head.rotation.x = -0.1 + Math.sin(t * 2.2) * 0.06 + (s === "windup" ? -0.22 : 0);
      if (P.mats.seam) P.mats.seam.emissiveIntensity = 1.5 + cast * 2.6 + Math.sin(t * 6) * 0.3;
    } else if (model === "brood") {
      var mv3 = s === "chase" || s === "windup" ? 1 : 0, tw = t * 19;
      P.spine.position.y = 0.54 + Math.sin(tw) * 0.02 * mv3 - (s === "chase" ? 0 : 0.03);
      P.spine.rotation.x = damp(P.spine.rotation.x, s === "windup" ? -0.35 : (s === "recover" ? 0.3 : 0.02), 16, dt);
      P.spine.rotation.z = Math.sin(t * 11) * 0.06 * mv3;
      for (var i = 0; i < P.legs.length; i++) {
        var lg = P.legs[i], ph = i < 2 ? 0 : Math.PI;
        lg.rotation.x = Math.sin(tw + ph + (i % 2 ? Math.PI : 0)) * 0.5 * mv3;
      }
      P.head.rotation.x = s === "windup" ? 0.4 : Math.sin(t * 5) * 0.1;
    } else if (model === "skull") {
      var jig = s === "windup" ? 1 : (s === "dive" ? 0.65 : 0);
      P.rig.position.y = 1.55 + Math.sin(t * 3.1) * 0.08;
      P.rig.rotation.z = Math.sin(t * 2.3) * 0.12;
      P.rig.rotation.x = s === "dive" ? 0.45 : Math.sin(t * 1.9) * 0.08 - 0.04;
      P.jaw.rotation.x = 0.25 + jig * 0.6 + Math.sin(t * 8) * 0.06;
      for (var f = 0; f < P.flames.length; f++) {
        var sp = P.flames[f]; sp.scale.setScalar((f === 0 ? 1.5 : 1.05) + Math.sin(t * 9 + f * 1.7) * 0.22 + jig * 0.3);
        sp.material.opacity = 0.55 + Math.sin(t * 12 + f) * 0.15;
      }
      P.mats.eye.emissiveIntensity = 2.4 + jig * 2.0 + Math.sin(t * 7) * 0.3;
    } else if (model === "gazer") {
      var wind = s === "windup" ? easeOut(Math.min(1, this.stateT / 0.55)) : (s === "recover" ? -0.5 * (1 - easeOut(Math.min(1, this.stateT / 0.4))) : 0);
      P.rig.position.y = 1.9 + Math.sin(t * 2.1) * 0.14 + Math.max(0, wind) * 0.2;
      P.body.rotation.x = damp(P.body.rotation.x, 0.05 - wind * 0.26, 10, dt);
      P.eye.scale.setScalar(1 + Math.max(0, wind) * 0.14 + Math.sin(t * 3) * 0.02);
      P.mats.iris.emissiveIntensity = 2.2 + Math.max(0, wind) * 2.6 + Math.sin(t * 5) * 0.3;
      for (var q = 0; q < P.tents.length; q++) { P.tents[q].rotation.x = Math.sin(t * 2.7 + q * 1.6) * 0.3 - Math.max(0, wind) * 0.35; P.tents[q].rotation.z = Math.cos(t * 2.2 + q * 1.2) * 0.2; }
      if (P.finL) { P.finL.rotation.z = -0.15 - Math.sin(t * 4.6) * 0.28 - Math.max(0, wind) * 0.4; P.finR.rotation.z = 0.15 + Math.sin(t * 4.6) * 0.28 + Math.max(0, wind) * 0.4; }
    } else if (model === "mortar") {
      var mv4 = s === "chase" ? 1 : 0, sw4 = Math.sin(this.walkT * 6) * mv4;
      P.hipL.rotation.x = -0.18 + sw4 * 0.38; P.hipR.rotation.x = -0.18 - sw4 * 0.38;
      P.kneeL.rotation.x = 0.34 + Math.max(0, -sw4) * 0.32; P.kneeR.rotation.x = 0.34 + Math.max(0, sw4) * 0.32;
      var armM = -0.18 - sw4 * 0.24, leanM = 0.14 + mv4 * 0.04, podZ = 0;
      if (s === "windup") { var km = easeOut(Math.min(1, this.stateT / 0.62)); armM = -0.5 - 0.8 * km; leanM = 0.1 - 0.16 * km; }
      else if (s === "slamWind") { var ksm = easeOut(Math.min(1, this.stateT / 0.5)); armM = -0.2 - 2.3 * ksm; leanM = 0.14 - 0.26 * ksm; }
      else if (s === "recover" || s === "slamRec") { var krm = easeOut(Math.min(1, this.stateT / 0.26)); armM = -0.3 - 0.6 * (1 - krm); leanM = 0.36; podZ = 0.12 * Math.max(0, 1 - this.stateT / 0.3); }
      A.armL = damp(A.armL == null ? armM : A.armL, armM, 12, dt); A.armR = damp(A.armR == null ? armM : A.armR, armM, 12, dt);
      P.armL.rotation.x = A.armL; P.armR.rotation.x = A.armR; P.armL.rotation.z = -0.22; P.armR.rotation.z = 0.22;
      P.elbowL.rotation.x = -0.2; P.elbowR.rotation.x = -0.2;
      P.spine.rotation.x = damp(P.spine.rotation.x, leanM, 9, dt);
      P.spine.position.y = this._baseSpineY + Math.abs(sw4) * 0.05 + Math.sin(t * 2) * 0.025;
      P.head.rotation.y = Math.sin(t * 0.8) * 0.1;
      P.pod.position.z = -0.1 + podZ; P.pod.rotation.x = s === "windup" ? -0.12 * easeOut(Math.min(1, this.stateT / 0.6)) : 0;
      P.core.emissiveIntensity = 2.0 + (s === "windup" ? 2.2 : 0) + Math.sin(t * 6) * 0.3;
      P.eye.emissiveIntensity = 2.2 + Math.sin(t * 7) * 0.25;
    } else if (model === "boss") {
      this.poseBoss(dt, ctx);
    } else if (model === "warlord") {
      var mv5 = s === "chase" || s === "rush" ? 1 : 0, sw5 = Math.sin(this.walkT * (s === "rush" ? 7.5 : 4.4)) * mv5;
      var armX = -0.2 - sw5 * 0.16, armZ = 0.3, leanW = 0.07 + mv5 * 0.05 + Math.sin(t * 1.3) * 0.02, yOff = 0, spur = 0;
      if (s === "rocketWind") { var kv = easeOut(Math.min(1, this.stateT / 0.5)); armX = -0.2 - 0.7 * kv; leanW = 0.07 - 0.12 * kv; }
      else if (s === "rockets") { spur = 0.12 * Math.abs(Math.sin(this.stateT * 40)); leanW = 0.02; }
      else if (s === "slamWind") { var ksw = easeInOut(Math.min(1, this.stateT / (this.enraged ? 0.65 : 0.8))); armX = -0.2 - 2.4 * ksw; armZ = 0.2; leanW = 0.07 - 0.2 * ksw; yOff = 0.12 * ksw; }
      else if (s === "rushWind") { armX = 0.5; leanW = 0.3; }
      else if (s === "rush") { armX = 0.75; leanW = 0.38; yOff = Math.abs(Math.sin(this.stateT * 22)) * 0.07; }
      else if (s === "stun") { armX = 0.1; leanW = 0.02; }
      else if (s === "recover") { var krw = easeOut(Math.min(1, this.stateT / 0.3)); armX = -0.4 - 0.3 * (1 - krw); leanW = 0.32; }
      else if (s === "enrage") { var kew = easeOut(Math.min(1, this.stateT / 0.4)); armX = -0.2 - 1.2 * kew; armZ = 0.3 + 0.8 * kew; leanW = 0.07 - 0.16 * kew; }
      else if (s === "spawn") { armX = 0.4; leanW = -0.06; }
      A.armL = damp(A.armL == null ? armX : A.armL, armX, 11, dt); A.armR = damp(A.armR == null ? armX : A.armR, armX, 11, dt);
      A.armLZ = damp(A.armLZ == null ? -armZ : A.armLZ, -armZ, 11, dt); A.armRZ = damp(A.armRZ == null ? armZ : A.armRZ, armZ, 11, dt);
      P.armL.rotation.x = A.armL; P.armR.rotation.x = A.armR; P.armL.rotation.z = A.armLZ; P.armR.rotation.z = A.armRZ;
      var elbW = -0.3 - (s === "rush" ? 0.3 : 0); P.elbowL.rotation.x = elbW; P.elbowR.rotation.x = elbW;
      P.spine.rotation.x = damp(P.spine.rotation.x, leanW, 8, dt);
      P.spine.rotation.z = Math.sin(t * 1.2) * 0.025 + (s === "enrage" ? Math.sin(t * 26) * 0.035 : 0);
      P.spine.position.y = this._baseSpineY + Math.sin(t * 1.5) * 0.05 + yOff + Math.abs(sw5) * 0.06;
      P.hipL.rotation.x = -0.16 + sw5 * 0.34; P.hipR.rotation.x = -0.16 - sw5 * 0.34;
      P.kneeL.rotation.x = 0.3 + Math.max(0, -sw5) * 0.26; P.kneeR.rotation.x = 0.3 + Math.max(0, sw5) * 0.26;
      P.head.rotation.x = s === "enrage" ? -0.2 : 0.02 + Math.sin(t * 1.1) * 0.03;
      for (var pi = 0; pi < P.pods.length; pi++) P.pods[pi].position.z = 0.02 - spur * (1 + pi * 0.4);
      var gr = 0.3 * Math.max(0, Math.sin(t * 1.4));
      P.grilleL.position.x = -0.02 - gr; P.grilleR.position.x = 0.02 + gr;
      P.coreGrp.scale.setScalar(1 + 0.05 * Math.sin(t * (this.enraged ? 9 : 3))); P.coreGrp.rotation.z = t * 0.5;
      P.mouthGlow.scale.setScalar(0.9 + 0.12 * Math.sin(t * 6));
      P.mats.core.emissiveIntensity = damp(P.mats.core.emissiveIntensity || 2.3, 2.3 + (this.enraged ? 1.4 : 0) + 0.3 * Math.sin(t * 3), 10, dt);
      P.mats.eye.emissiveIntensity = 2.4 + (this.enraged ? 1.0 : 0) + Math.sin(t * 5) * 0.25;
      if (this.enraged) IW.Tex.setEmissive(P.mats.core, 0xff3a14);
      for (var ei = 0; ei < P.emitters.length; ei++) { var spw = P.emitters[ei]; spw.material.opacity = 0.3 + 0.2 * Math.sin(t * 6 + ei * 2); spw.scale.setScalar(1.9 + 0.35 * Math.sin(t * 8 + ei)); }
    } else if (model === "overmind") {
      var windO = s === "volleyWind" ? easeOut(Math.min(1, this.stateT / 0.55)) : (s === "summon" ? easeOut(Math.min(1, this.stateT / 0.55)) : 0);
      P.spine.position.y = this._baseSpineY + Math.sin(t * 1.6) * 0.12 + (s === "enrage" ? Math.sin(t * 24) * 0.05 : 0);
      P.spine.rotation.y = Math.sin(t * 0.5) * 0.06;
      P.spine.rotation.x = damp(P.spine.rotation.x, s === "slamWind" ? -0.14 * easeOut(this.stateT / 0.7) : 0, 8, dt);
      for (var li = 0; li < P.legs.length; li++) {
        var sd = P.legSide[li], lg2 = P.legs[li], ph2 = (li % 4) * 1.1 + (sd > 0 ? Math.PI * 0.5 : 0);
        lg2.rotation.z = sd * (1.08 + 0.1 * Math.sin(t * 1.8 + ph2));
        lg2.rotation.x = Math.sin(t * 2.6 + ph2) * 0.1;
        P.legK[li].rotation.x = Math.max(0, Math.sin(t * 2.6 + ph2 + 1.2)) * 0.12;
      }
      P.armL.rotation.x = damp(P.armL.rotation.x, -0.15 - windO * 0.95, 10, dt); P.armR.rotation.x = damp(P.armR.rotation.x, -0.15 - windO * 0.95, 10, dt);
      P.armL.rotation.z = -0.25 - windO * 0.35; P.armR.rotation.z = 0.25 + windO * 0.35;
      P.elbowL.rotation.x = -0.2 + windO * 0.25; P.elbowR.rotation.x = -0.2 + windO * 0.25;
      P.coreGrp.scale.setScalar((1 + 0.06 * Math.sin(t * 3.2)) * (1 + windO * 0.22));
      P.mats.eye.emissiveIntensity = 2.4 + windO * 2.4 + Math.sin(t * 4.6) * 0.3;
      P.mats.core.emissiveIntensity = 2.2 + (this.enraged ? 1.3 : 0) + Math.sin(t * 5) * 0.35 + windO * 1.2;
      P.mats.brain.emissiveIntensity = 0.5 + 0.18 * Math.sin(t * 2.3) + windO * 0.4;
      for (var e2 = 0; e2 < P.emitters.length; e2++) { var spo = P.emitters[e2]; spo.material.opacity = 0.28 + 0.18 * Math.sin(t * 5 + e2 * 2); spo.scale.setScalar(2.0 + 0.4 * Math.sin(t * 7 + e2)); }
    }
  };

  Enemy.prototype.poseBoss = function (dt, ctx) {
    var P = this.parts, A = this.anim, t = this.t, s = this.state, open = !!this.exposedCore;
    var mv = s === "chase" ? 1 : 0, sw = Math.sin(this.walkT * 4.2) * mv;
    var armXT = -0.15 - sw * 0.14, armZT = 0.24, elbT = -0.3, leanT = 0.06 + mv * 0.04 + Math.sin(t * 1.4) * 0.02, yOff = 0, grilleT = 0, coreT = 2.3 + Math.sin(t * 3) * 0.3, coreST = 1, eyeT = 2.2;
    var armLXT = armXT, armRXT = armXT, armLZT = -armZT, armRZT = armZT, elbLT = elbT, elbRT = elbT;
    if (s === "volleyWind" || s === "volleyRec") {
      var kv = s === "volleyWind" ? easeOut(this.stateT / 0.58) : 1 - easeOut(this.stateT / 0.4);
      armLXT = -1.15 * kv; armRXT = -1.15 * kv; armLZT = -(0.24 + 0.62 * kv); armRZT = 0.24 + 0.62 * kv; elbLT = -0.15; elbRT = -0.15;
      leanT = 0.06 - 0.14 * kv; coreT = 2.3 + 2.2 * kv; eyeT = 2.2 + 1.2 * kv;
    } else if (s === "slamWind") {
      var ks = easeInOut(this.stateT / (this.enraged ? 0.78 : 0.95));
      armLXT = armRXT = -0.15 - 2.45 * ks; armLZT = -0.2; armRZT = 0.2; elbLT = elbRT = -0.1;
      leanT = 0.06 - 0.2 * ks; coreT = 2.3 + 2.6 * ks; eyeT = 2.2 + 1.4 * ks; yOff = 0.1 * ks;
    } else if (s === "exposed") {
      var kx = easeOut(Math.min(1, this.stateT / 0.22));
      leanT = 0.3; armLXT = armRXT = -0.62; armLZT = -0.42; armRZT = 0.42; elbLT = elbRT = -0.12; yOff = -0.14 * kx;
      grilleT = 1; coreT = 3.6 + Math.sin(t * 14) * 0.55; coreST = 1.22 + Math.sin(t * 12) * 0.06; eyeT = 3.0;
    } else if (s === "summon" || s === "summonRec") {
      var ku = s === "summon" ? easeOut(this.stateT / 0.5) : 1 - easeOut(this.stateT / 0.5);
      armLXT = -1.7 * ku; armLZT = -(0.24 + 0.9 * ku); elbLT = -0.4; coreT = 2.4 + 1.5 * ku;
    } else if (s === "enrage") {
      var ke = easeOut(Math.min(1, this.stateT / 0.35));
      armLXT = armRXT = -1.35 * ke; armLZT = -(0.24 + 1.0 * ke); armRZT = 0.24 + 1.0 * ke; elbLT = elbRT = -0.5;
      leanT = 0.06 - 0.18 * ke; coreT = 3.8 + Math.sin(t * 20) * 0.6; eyeT = 3.4; coreST = 1.12;
    } else if (s === "spawn") {
      var kp = clamp(this.spawnT / this.spawnDur, 0, 1);
      armLZT = -(0.24 + 0.7 * (1 - kp)); armRZT = 0.24 + 0.7 * (1 - kp); armLXT = armRXT = -0.55; coreT = 1.5 + 1.2 * kp;
    }
    if (this.enraged) { coreT += 0.8; eyeT += 0.8; }
    A.armL = damp(A.armL == null ? armLXT : A.armL, armLXT, 12, dt); A.armR = damp(A.armR == null ? armRXT : A.armR, armRXT, 12, dt);
    A.elbL = damp(A.elbL == null ? elbLT : A.elbL, elbLT, 12, dt); A.elbR = damp(A.elbR == null ? elbRT : A.elbR, elbRT, 12, dt);
    A.grille = damp(A.grille == null ? 0 : A.grille, grilleT, 12, dt);
    A.coreS = damp(A.coreS == null ? 1 : A.coreS, coreST, 10, dt);
    A.armLZ = damp(A.armLZ == null ? -0.24 : A.armLZ, armLZT, 12, dt); A.armRZ = damp(A.armRZ == null ? 0.24 : A.armRZ, armRZT, 12, dt);
    A.lean = damp(A.lean == null ? leanT : A.lean, leanT, 9, dt);
    P.armL.rotation.x = A.armL; P.armR.rotation.x = A.armR; P.armL.rotation.z = A.armLZ; P.armR.rotation.z = A.armRZ;
    P.elbowL.rotation.x = A.elbL; P.elbowR.rotation.x = A.elbR;
    P.spine.rotation.x = A.lean; P.spine.rotation.z = Math.sin(t * 1.3) * 0.025 + (s === "enrage" ? Math.sin(t * 28) * 0.035 : 0);
    P.spine.position.y = 2.74 + Math.sin(t * 1.6) * 0.045 + yOff + Math.abs(sw) * 0.07;
    P.hipL.rotation.x = -0.16 + sw * 0.32; P.hipR.rotation.x = -0.16 - sw * 0.32;
    P.kneeL.rotation.x = 0.3 + Math.max(0, -sw) * 0.25; P.kneeR.rotation.x = 0.3 + Math.max(0, sw) * 0.25;
    P.head.rotation.x = s === "summon" || s === "enrage" ? -0.2 : 0.02 + Math.sin(t * 1.2) * 0.03;
    P.grilleL.position.x = -0.02 - 0.62 * A.grille; P.grilleR.position.x = 0.02 + 0.62 * A.grille;
    P.coreGrp.scale.setScalar(A.coreS); P.coreGrp.rotation.z = t * (open ? 2.6 : 0.7);
    P.mouthGlow.scale.setScalar(0.9 + 0.18 * A.grille + (open ? 0.15 * Math.sin(t * 11) : 0));
    P.mats.core.emissiveIntensity = damp(P.mats.core.emissiveIntensity || 2.3, coreT, 10, dt);
    P.mats.eye.emissiveIntensity = damp(P.mats.eye.emissiveIntensity || 2.2, eyeT, 10, dt);
    if (this.enraged) { IW.Tex.setEmissive(P.mats.core, 0xff4a1a); IW.Tex.setEmissive(P.mats.eye, 0xff5a22); }
    for (var i = 0; i < P.emitters.length; i++) {
      var sp = P.emitters[i]; sp.material.opacity = 0.35 + 0.25 * Math.sin(t * 7 + i * 2) + (open ? 0.2 : 0);
      sp.scale.setScalar(1.5 + 0.35 * Math.sin(t * 9 + i));
    }
  };

  E.resetAnims = function () {};
  E.dispose = function (e) {
    if (e.root && e.root.parent) e.root.parent.remove(e.root);
    if (e.model && e.model.dispose) e.model.dispose();
  };
})();
