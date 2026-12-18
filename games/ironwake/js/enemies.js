/* Ironwake — enemy hitboxes, movement and AI. Models come from enemy-models.js. */
(function () {
  "use strict";
  var IW = window.IW = window.IW || {};
  var E = IW.Enemies = {};
  var EM = IW.EnemyModels, L = IW.Levels, T = IW.Tex;
  var CELL = L.CELL, WALL_H = L.WALL_H;
  var TAU = Math.PI * 2;

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function damp(cur, target, rate, dt) { return cur + (target - cur) * (1 - Math.exp(-rate * dt)); }
  function easeOut(t) { t = clamp(t, 0, 1); return 1 - (1 - t) * (1 - t); }
  function easeInOut(t) { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }
  function easeOutBack(t) { t = clamp(t, 0, 1); var c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); }
  function rnd(a, b) { return a + Math.random() * (b - a); }
  function angDiff(a, b) { var d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; }
  function fmt1(v) { return Math.round(v * 10) / 10; }

  var STATS = {
    husk: { name: "Cinder Husk", hp: 45, speed: 3.9, radius: 0.42, score: 100, meleeDmg: 10, spawnDur: 0.55, color: 0xff8a2a, blood: 0xff7a30,
      drops: [["shells", 0.28], ["health", 0.16]] },
    spitter: { name: "Spitter", hp: 35, speed: 2.15, radius: 0.46, score: 150, orbDmg: 12, orbSpeed: 9.5, spawnDur: 0.62, color: 0xb8ff4a, blood: 0xa4f05a,
      drops: [["cells", 0.42], ["health", 0.17], ["shells", 0.1]] },
    brute: { name: "Slag Brute", hp: 140, speed: 2.35, radius: 0.74, score: 350, chargeDmg: 22, slamDmg: 18, spawnDur: 0.85, color: 0xff7a22, blood: 0xffa040,
      drops: [["health", 0.42], ["shells", 0.38], ["armor", 0.22]] },
    boss: { name: "The Forgeheart", hp: 650, speed: 1.15, radius: 1.45, score: 2000, spawnDur: 1.45, color: 0xff9a3a, blood: 0xffb040, drops: [["health", 1], ["shells", 1]] }
  };
  E.STATS = STATS;
  E.NAMES = { husk: "Cinder Husk", spitter: "Spitter", brute: "Slag Brute", boss: "The Forgeheart" };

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
    while (guard++ < 160) {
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
    var list;
    if (e.type === "husk") list = [[e.x, 1.08, e.z, 0.62, false], [e.x + Math.sin(e.yaw) * 0.22, 1.62, e.z + Math.cos(e.yaw) * 0.22, 0.38, false]];
    else if (e.type === "spitter") list = [[e.x, 1.68, e.z, 0.72, false]];
    else if (e.type === "brute") list = [[e.x, 1.72, e.z, 1.08, false], [e.x + Math.sin(e.yaw) * 0.25, 2.68, e.z + Math.cos(e.yaw) * 0.25, 0.46, false]];
    else {
      list = [[e.x, 1.4, e.z, 1.25, false], [e.x, 3.0, e.z, 1.66, false], [e.x + Math.sin(e.yaw) * 0.2, 4.2, e.z + Math.cos(e.yaw) * 0.2, 0.56, false]];
      if (e.exposed) list.unshift([e.x + Math.sin(e.yaw) * 0.8, 2.82, e.z + Math.cos(e.yaw) * 0.8, 0.95, true]);
    }
    var best = null;
    for (var i = 0; i < list.length; i++) {
      var L0 = list[i];
      var t = raySphere(ox, oy, oz, dx, dy, dz, L0[0], L0[1], L0[2], L0[3]);
      if (t >= 0 && t <= maxDist && (!best || t < best.t)) best = { t: t, crit: L0[4] };
    }
    return best;
  }
  E.circleBlocked = circleBlocked; E.moveCircle = moveCircle; E.wallDist = wallDist; E.hasLOS = hasLOS;
  E.raycastEnemy = raycastEnemy; E.raySphere = raySphere;

  /* ------------------------------------------------------------ enemy object */
  function Enemy(type, x, z, ctx) {
    var st = STATS[type];
    var model = EM.build(type);
    this.type = type; this.stats = st; this.model = model; this.root = model.root; this.parts = model.parts;
    this.x = x; this.z = z; this.y = 0; this.kx = 0; this.kz = 0;
    this.hp = st.hp; this.maxHp = st.hp; this.radius = st.radius;
    var px = ctx.player.x, pz = ctx.player.z;
    this.yaw = Math.atan2(px - x, pz - z);
    this.state = "spawn"; this.stateT = 0; this.spawnT = 0; this.spawnDur = st.spawnDur;
    this.dead = false; this.deadT = 0; this.flashT = 0; this.wasFlash = false; this.staggerT = 0;
    this.vx = 0; this.vz = 0; this.cd = rnd(0.3, 0.8); this.walkT = Math.random() * 6; this.t = Math.random() * 4;
    this.strafeDir = Math.random() < 0.5 ? -1 : 1; this.strafeT = 0;
    this.chargeCd = rnd(1.0, 1.9); this.slamCd = 0.5; this.chargeDirX = 0; this.chargeDirZ = 1; this.chargeHit = false;
    this.actionCd = type === "boss" ? 1.2 : 0; this.actionIdx = -1; this.enraged = false; this.exposed = false; this.exposeDur = 2.2;
    this.enrageT = 0; this.summonCount = 0; this.pendingVolley = 0; this.pendingT = 0;
    this.anim = { armL: -0.28, armR: -0.28, elbL: -0.45, elbR: -0.45, lean: 0.16, grille: 0, coreS: 1, y: 1.55, roll: 0, spread: 0.2, leg: 0.25, lookX: 0 };
    this.root.position.set(x, -0.5, z); this.root.scale.setScalar(0.01); this.root.rotation.y = this.yaw;
    ctx.scene.add(this.root);
  }
  E.create = function (type, x, z, ctx) { return new Enemy(type, x, z, ctx); };

  Enemy.prototype.setFlash = function (on) {
    var fl = this.model.flashMats || [];
    for (var i = 0; i < fl.length; i++) {
      var m = fl[i]; if (!m.userData) continue;
      if (on) { T.setEmissive(m, 0xffd9a8); m.emissiveIntensity = 0.9; }
      else { T.setEmissive(m, m.userData.baseE || 0); m.emissiveIntensity = m.userData.baseI || 0; }
    }
  };
  Enemy.prototype.takeDamage = function (amount, dirx, dirz, crit, ctx) {
    if (this.dead) return 0;
    var dmg = Math.round(amount * (crit ? 1.5 : 1));
    this.hp -= dmg;
    this.flashT = 0.13; this.wasFlash = true; this.setFlash(true);
    if (this.type === "boss") {
      if (crit) { this.flashT = 0.08; ctx.sfx && ctx.sfx("bossCoreHit"); }
      if (!this.enraged && this.hp > 0 && this.hp <= this.maxHp * 0.42) {
        this.enraged = true; this.exposed = false; this.state = "enrage"; this.stateT = 0; this.enrageT = 0;
        ctx.sfx && ctx.sfx("bossRoar"); ctx.shake && ctx.shake(0.5);
        ctx.onBossEnrage && ctx.onBossEnrage(this);
      }
    } else if (this.type === "brute") {
      this.staggerT = Math.max(this.staggerT, crit ? 0.18 : 0.06);
      this.kx += dirx * 0.9; this.kz += dirz * 0.9;
    } else {
      this.staggerT = Math.max(this.staggerT, 0.18);
      this.kx += dirx * 5.2; this.kz += dirz * 5.2;
    }
    if (this.hp <= 0) { this.hp = 0; this.die(ctx, dirx, dirz); }
    return dmg;
  };
  Enemy.prototype.die = function (ctx, dirx, dirz) {
    if (this.dead) return;
    this.dead = true; this.deadT = 0; this.state = "dead"; this.exposed = false;
    this.setFlash(false); this.flashT = 0;
    this.kx = (dirx || 0) * (this.type === "boss" ? 0 : this.type === "brute" ? 1.5 : 3.5);
    this.kz = (dirz || Math.random() - 0.5) * (this.type === "boss" ? 0 : this.type === "brute" ? 1.5 : 3.5);
    ctx.sfx && ctx.sfx(this.type === "boss" ? "bossSlam" : "kill");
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
        if (o.type === "boss") { dx = dx || 0.1; az += (dz / d) * push * 2.2; ax += (dx / d) * push * 2.2; }
        else { ax += (dx / d) * push * 1.1; az += (dz / d) * push * 1.1; }
      }
    }
    out.x = ax; out.z = az; return out;
  }
  var _sep = { x: 0, z: 0 };

  Enemy.prototype.move = function (dx, dz, ctx) {
    var m = moveCircle(ctx.level, this.x, this.z, dx, dz, this.radius);
    this.x = m.x; this.z = m.z; return m;
  };
  /* Keep every enemy out of the player's body and camera. Even when a mob is
     cornered or knocked toward the player, its centre may never come closer
     than its own radius plus a body gap (about 1.4 m for a husk). */
  Enemy.prototype.keepOutOfPlayer = function (ctx, dt) {
    if (this.dead || this.state === "spawn") return;
    var p = ctx.player; if (!p || p.dead) return;
    var dx = this.x - p.x, dz = this.z - p.z, d = Math.sqrt(dx * dx + dz * dz);
    var gap = this.type === "boss" ? 1.85 : this.type === "brute" ? 1.9 : this.type === "spitter" ? 1.6 : 2.0;
    var minD = this.radius + gap;
    if (d >= minD) return;
    if (d < 0.001) { dx = Math.sin(this.yaw + Math.PI); dz = Math.cos(this.yaw + Math.PI); d = 1; }
    var step = Math.min(minD - d, (this.type === "boss" || this.type === "brute" ? 2.6 : 7.5) * dt + 0.08);
    var nx = dx / d, nz = dz / d;
    var m = moveCircle(ctx.level, this.x, this.z, nx * step, nz * step, this.radius);
    if (m.x === this.x && m.z === this.z) {
      // pinned against a wall: slide sideways along it so the player is not blocked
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

  /* -------------------------------------------------------------- updates */
  Enemy.prototype.update = function (dt, ctx) {
    this.t += dt;
    if (this.dead) { this.updateDead(dt, ctx); return; }
    if (this.flashT > 0) {
      this.flashT -= dt;
      if (this.flashT <= 0 && this.wasFlash) { this.wasFlash = false; this.setFlash(false); }
    }
    if (this.state === "spawn") {
      this.spawnT += dt;
      var k = clamp(this.spawnT / this.spawnDur, 0, 1);
      this.root.scale.setScalar(Math.max(0.01, easeOutBack(k)));
      this.root.position.set(this.x, -0.5 * (1 - k), this.z);
      if (this.type !== "boss") this.face(ctx.player.x, ctx.player.z, dt, 8);
      this.root.rotation.y = this.yaw;
      this.pose(dt, ctx);
      if (k >= 1) {
        this.state = "chase"; this.stateT = 0; this.root.scale.setScalar(1); this.root.position.set(this.x, 0, this.z);
        if (this.type === "boss") this.actionCd = 0.9;
        if (ctx.onEnemySpawnEnd) ctx.onEnemySpawnEnd(this);
      }
      return;
    }
    // knockback slide (also covers stagger)
    if (this.staggerT > 0) {
      this.staggerT -= dt;
      var m0 = this.move(this.kx * dt, this.kz * dt, ctx);
      this.kx *= Math.exp(-8 * dt); this.kz *= Math.exp(-8 * dt);
      if (this.type === "husk" || this.type === "spitter") {
        // staggered: no attack, keep timers ticking
        this.cd = Math.max(0, this.cd - dt); this.actionCd = Math.max(0, this.actionCd - dt);
        this.keepOutOfPlayer(ctx, dt);
        this.root.position.set(this.x, 0, this.z); this.root.rotation.y = this.yaw; this.pose(dt, ctx); return;
      }
    }
    this.cd = Math.max(0, this.cd - dt); this.actionCd = Math.max(0, this.actionCd - dt);
    if (this.type === "husk") this.updateHusk(dt, ctx);
    else if (this.type === "spitter") this.updateSpitter(dt, ctx);
    else if (this.type === "brute") this.updateBrute(dt, ctx);
    else if (this.type === "boss") this.updateBoss(dt, ctx);
    this.keepOutOfPlayer(ctx, dt);
    this.root.position.set(this.x, 0, this.z);
    this.root.rotation.y = this.yaw;
    this.pose(dt, ctx);
  };

  Enemy.prototype.updateHusk = function (dt, ctx) {
    var p = ctx.player, dx = p.x - this.x, dz = p.z - this.z, dist = Math.sqrt(dx * dx + dz * dz) || 0.001;
    if (this.state === "chase") {
      this.face(p.x, p.z, dt, 9);
      if (dist < 2.62 && this.cd <= 0) { this.state = "windup"; this.stateT = 0; this.cd = 1.05; ctx.sfx && ctx.sfx("huskTell"); }
      else if (dist > 2.5) {
        this.walkT += dt;
        var ux = dx / dist, uz = dz / dist;
        // weave a little when close so the pack spreads out
        var weave = dist < 6 ? Math.sin(this.walkT * 2.7 + this.t) * 0.25 : 0;
        var mx = ux - uz * weave, mz = uz + ux * weave;
        separation(this, ctx, _sep);
        var sp = this.stats.speed * (dist > 28 ? 1.25 : 1) * (dist < 3.4 ? 0.6 : 1);
        this.move((mx + _sep.x * 0.9) * sp * dt, (mz + _sep.z * 0.9) * sp * dt, ctx);
      } else {
        // close enough to strike: hold the ring and shuffle sideways instead of
        // walking into the player's face while the attack cools down
        var ux2 = dx / dist, uz2 = dz / dist;
        var side = Math.sin(this.t * 1.7 + this.walkT * 0.6) * 0.9;
        separation(this, ctx, _sep);
        this.move((-uz2 * side + _sep.x) * 1.05 * dt, (ux2 * side + _sep.z) * 1.05 * dt, ctx);
      }
    } else if (this.state === "windup") {
      this.stateT += dt; this.face(p.x, p.z, dt, 13);
      if (this.stateT >= 0.38) {
        if (dist < 3.1 && !p.dead) ctx.hurtPlayer(this.stats.meleeDmg, this.x, this.z, "husk");
        this.state = "recover"; this.stateT = 0; ctx.sfx && ctx.sfx("whoosh");
      }
    } else if (this.state === "recover") {
      this.stateT += dt;
      if (this.stateT >= 0.44) { this.state = "chase"; this.stateT = 0; }
    }
  };

  Enemy.prototype.updateSpitter = function (dt, ctx) {
    var p = ctx.player, dx = p.x - this.x, dz = p.z - this.z, dist = Math.sqrt(dx * dx + dz * dz) || 0.001;
    var los = hasLOS(ctx.level, this.x, 1.75, this.z, p.x, 1.15 + (p.y || 0), p.z);
    if (this.state === "chase") {
      this.face(p.x, p.z, dt, 7);
      this.walkT += dt; this.strafeT += dt;
      var ux = dx / dist, uz = dz / dist, mx = 0, mz = 0;
      if (!los || dist > 9.4) { mx = ux; mz = uz; }
      else if (dist < 4.9) { mx = -ux; mz = -uz; }
      else {
        mx = -uz * this.strafeDir; mz = ux * this.strafeDir;
        if (this.strafeT > 2.0) { this.strafeT = 0; if (Math.random() < 0.4) this.strafeDir *= -1; }
      }
      separation(this, ctx, _sep);
      this.move((mx + _sep.x) * this.stats.speed * dt, (mz + _sep.z) * this.stats.speed * dt, ctx);
      if (los && dist < 11.5 && this.cd <= 0) { this.state = "windup"; this.stateT = 0; ctx.sfx && ctx.sfx("spitTell"); }
    } else if (this.state === "windup") {
      this.stateT += dt; this.face(p.x, p.z, dt, 14);
      if (this.stateT >= 0.58) {
        var ox = this.x, oy = 1.74, oz = this.z;
        var tx = p.x, ty = 1.15 + (p.y || 0), tz = p.z;
        var vx = tx - ox, vy = ty - oy, vz = tz - oz, vl = Math.sqrt(vx * vx + vy * vy + vz * vz) || 1;
        vx /= vl; vy /= vl; vz /= vl;
        ctx.spawnOrb(ox + vx * 0.55, oy, oz + vz * 0.55, vx, vy, vz, this.stats.orbSpeed, this.stats.orbDmg, "spitter", this);
        ctx.sfx && ctx.sfx("orbFire");
        this.state = "recover"; this.stateT = 0; this.cd = rnd(2.25, 2.85);
      }
    } else if (this.state === "recover") {
      this.stateT += dt;
      if (this.stateT >= 0.36) { this.state = "chase"; this.stateT = 0; }
    }
  };

  Enemy.prototype.updateBrute = function (dt, ctx) {
    var p = ctx.player, dx = p.x - this.x, dz = p.z - this.z, dist = Math.sqrt(dx * dx + dz * dz) || 0.001;
    this.chargeCd = Math.max(0, this.chargeCd - dt); this.slamCd = Math.max(0, this.slamCd - dt);
    var st = this.stats;
    if (this.state === "chase") {
      this.face(p.x, p.z, dt, 6);
      if (this.chargeCd <= 0 && dist > 3.3 && dist < 15 && hasLOS(ctx.level, this.x, 1.9, this.z, p.x, 1.2, p.z)) {
        this.state = "chargeWind"; this.stateT = 0; ctx.sfx && ctx.sfx("bruteTele"); return;
      }
      if (this.slamCd <= 0 && dist < 3.1) { this.state = "slamWind"; this.stateT = 0; ctx.sfx && ctx.sfx("bruteTele"); return; }
      this.walkT += dt;
      if (dist > 2.55) {
        var ux = dx / dist, uz = dz / dist, sp = st.speed * (dist > 26 ? 1.3 : 1);
        separation(this, ctx, _sep);
        this.move((ux + _sep.x) * sp * dt, (uz + _sep.z) * sp * dt, ctx);
      }
    } else if (this.state === "chargeWind") {
      this.stateT += dt; this.face(p.x, p.z, dt, 16);
      if (this.stateT >= 0.84) {
        this.chargeDirX = dx / dist; this.chargeDirZ = dz / dist; this.chargeHit = false;
        this.state = "charge"; this.stateT = 0; ctx.sfx && ctx.sfx("bruteCharge");
      }
    } else if (this.state === "charge") {
      this.stateT += dt;
      var step = 13.5 * dt;
      var res = this.move(this.chargeDirX * step, this.chargeDirZ * step, ctx);
      if (res.hitX || res.hitZ) {
        this.state = "stun"; this.stateT = 0; this.kx = -this.chargeDirX * 2.0; this.kz = -this.chargeDirZ * 2.0;
        ctx.sfx && ctx.sfx("bruteStun"); ctx.shake && ctx.shake(0.32);
        ctx.fxBurst && ctx.fxBurst(res.x + this.chargeDirX * 0.7, 1.3, res.z + this.chargeDirZ * 0.7, 0xffc06a, 16, 5);
      } else {
        if (!this.chargeHit && dist < 2.0 && (p.y || 0) < 0.8 && !p.dead) {
          ctx.hurtPlayer(st.chargeDmg, this.x, this.z, "brute"); this.chargeHit = true;
          this.kx = -this.chargeDirX * 1.6; this.kz = -this.chargeDirZ * 1.6;
        }
        if (this.stateT >= 0.92 || this.chargeHit) {
          this.state = "recover"; this.stateT = 0; this.chargeCd = 2.9; this.recoverDur = 0.95;
        }
      }
    } else if (this.state === "stun") {
      this.stateT += dt;
      // slide back from the wall
      this.move(this.kx * dt, this.kz * dt, ctx); this.kx *= Math.exp(-6 * dt); this.kz *= Math.exp(-6 * dt);
      if (this.stateT >= 1.05) { this.state = "recover"; this.stateT = 0; this.chargeCd = 2.1; this.recoverDur = 0.7; }
    } else if (this.state === "slamWind") {
      this.stateT += dt; this.face(p.x, p.z, dt, 14);
      if (this.stateT >= 0.56) {
        if (dist < 3.25 && !p.dead) ctx.hurtPlayer(st.slamDmg, this.x, this.z, "brute");
        ctx.shake && ctx.shake(0.42); ctx.sfx && ctx.sfx("bossSlam");
        ctx.fxBurst && ctx.fxBurst(this.x + Math.sin(this.yaw) * 1.2, 0.25, this.z + Math.cos(this.yaw) * 1.2, 0xffa040, 14, 4);
        this.state = "recover"; this.stateT = 0; this.slamCd = 1.6; this.recoverDur = 0.8;
      }
    } else if (this.state === "recover") {
      this.stateT += dt;
      if (this.stateT >= (this.recoverDur || 0.8)) { this.state = "chase"; this.stateT = 0; }
    }
  };

  Enemy.prototype.fireVolley = function (ctx) {
    var p = ctx.player, count = this.enraged ? 7 : 5, stepA = 0.155;
    var baseX = this.x + Math.sin(this.yaw) * 0.9, baseZ = this.z + Math.cos(this.yaw) * 0.9, baseY = 3.1;
    var tx = p.x - baseX, tz = p.z - baseZ, ty = (1.15 + (p.y || 0)) - baseY;
    var baseA = Math.atan2(tx, tz), pitch = Math.atan2(ty, Math.sqrt(tx * tx + tz * tz) || 1);
    var half = (count - 1) / 2, cp = Math.cos(pitch), sy = Math.sin(pitch);
    for (var i = 0; i < count; i++) {
      var a = baseA + (i - half) * stepA;
      ctx.spawnOrb(baseX, baseY, baseZ, Math.sin(a) * cp, sy, Math.cos(a) * cp, 9.2, 15, "boss", this);
    }
    ctx.sfx && ctx.sfx("orbFire");
  };
  Enemy.prototype.updateBoss = function (dt, ctx) {
    var p = ctx.player, dx = p.x - this.x, dz = p.z - this.z, dist = Math.sqrt(dx * dx + dz * dz) || 0.001;
    var st = this.stats;
    if (this.state === "enrage") {
      this.stateT += dt; this.enrageT += dt;
      if (!this._enrageShock && this.enrageT > 0.34) { this._enrageShock = true; ctx.shockwave && ctx.shockwave(this.x, this.z, this, 14, 12, false); ctx.shake && ctx.shake(0.5); }
      if (this.stateT >= 1.25) { this.state = "chase"; this.stateT = 0; this.actionCd = 0.35; this.root.scale.setScalar(1); }
      return;
    }
    if (this.state === "chase") {
      this.face(p.x, p.z, dt, 4.5);
      this.walkT += dt;
      if (dist > 5.4) {
        var sp = st.speed * (this.enraged ? 1.55 : 1);
        var m = this.move((dx / dist) * sp * dt, (dz / dist) * sp * dt, ctx);
        if (m.hitX || m.hitZ) { this.walkT += 0; }
      }
      if (this.actionCd <= 0 && !p.dead) {
        this.actionIdx = (this.actionIdx + 1) % 4;
        var pick = ["volley", "slam", "volley", "summon"][this.actionIdx];
        if (pick === "summon" && this.summonCount >= (this.enraged ? 2 : 1)) pick = "volley";
        if (pick === "slam" && dist > 16) pick = "volley";
        this.stateT = 0;
        if (pick === "volley") { this.state = "volleyWind"; this.pendVolley = false; ctx.sfx && ctx.sfx("bossVolley"); }
        else if (pick === "slam") { this.state = "slamWind"; ctx.sfx && ctx.sfx("bossTele"); }
        else { this.state = "summon"; ctx.sfx && ctx.sfx("bossRoar"); }
      }
    } else if (this.state === "volleyWind") {
      this.stateT += dt; this.face(p.x, p.z, dt, 6);
      var dur = this.enraged ? 0.46 : 0.58;
      if (this.stateT >= dur) {
        this.fireVolley(ctx);
        if (this.enraged) { this.pendingVolley = 1; this.pendingT = 0.22; }
        this.state = "volleyRec"; this.stateT = 0;
      }
    } else if (this.state === "volleyRec") {
      this.stateT += dt;
      if (this.pendingVolley > 0) { this.pendingT -= dt; if (this.pendingT <= 0) { this.pendingVolley--; this.fireVolley(ctx); } }
      if (this.stateT >= 0.62) { this.state = "chase"; this.stateT = 0; this.actionCd = this.enraged ? 0.7 : 1.15; }
    } else if (this.state === "slamWind") {
      this.stateT += dt; this.face(p.x, p.z, dt, 7);
      var durS = this.enraged ? 0.78 : 0.95;
      if (this.stateT >= durS) {
        this.exposed = true; this.state = "exposed"; this.stateT = 0; this.exposeDur = this.enraged ? 1.62 : 2.2;
        ctx.shockwave && ctx.shockwave(this.x, this.z, this, 20, 11.5, true); ctx.shake && ctx.shake(0.8); ctx.sfx && ctx.sfx("bossSlam");
      }
    } else if (this.state === "exposed") {
      this.stateT += dt;
      if (this.stateT >= this.exposeDur) {
        this.exposed = false; this.state = "chase"; this.stateT = 0; this.actionCd = this.enraged ? 0.5 : 0.9;
      }
    } else if (this.state === "summon") {
      this.stateT += dt; this.face(p.x, p.z, dt, 5);
      if (this.stateT >= 0.62) {
        ctx.summonAdds && ctx.summonAdds(this, this.enraged ? 3 : 2);
        this.summonCount++; this.state = "summonRec"; this.stateT = 0;
      }
    } else if (this.state === "summonRec") {
      this.stateT += dt;
      if (this.stateT >= 0.5) { this.state = "chase"; this.stateT = 0; this.actionCd = this.enraged ? 0.7 : 1.1; }
    }
  };

  Enemy.prototype.updateDead = function (dt, ctx) {
    this.deadT += dt;
    var P = this.parts, big = this.type === "boss" || this.type === "brute";
    if (this.type === "spitter") {
      this.root.position.y = Math.max(0.2, 0.9 - this.deadT * 2.2);
      this.root.rotation.z += dt * 2.2; this.root.scale.setScalar(Math.max(0.02, 1 - Math.max(0, this.deadT - 0.55) / 0.55));
    } else {
      var fall = easeOut(clamp(this.deadT / (big ? 0.65 : 0.32), 0, 1));
      this.root.rotation.x = -fall * (Math.PI / 2) * 0.86 * (this.kz >= 0 ? 1 : -1);
      this.root.rotation.z = fall * 0.18 * (this.kx >= 0 ? 1 : -1);
      this.root.position.x = this.x + this.kx * this.deadT * 0.5; this.root.position.z = this.z + this.kz * this.deadT * 0.5;
      this.root.position.y = -fall * (big ? 0.35 : 0.28);
      if (this.deadT > 0.9) this.root.scale.setScalar(Math.max(0.02, 1 - (this.deadT - 0.9) / 0.65));
    }
    if (this.deadT > 1.55) { ctx.removeEnemy(this); }
  };

  /* -------------------------------------------------------------- poses */
  Enemy.prototype.pose = function (dt, ctx) {
    var P = this.parts, A = this.anim, t = this.t, st = this.stats;
    if (this.type === "husk") {
      var moving = this.state === "chase" ? 1 : 0, sw = Math.sin(this.walkT * 10.5) * moving;
      P.hipL.rotation.x = -0.28 + sw * 0.7; P.hipR.rotation.x = -0.28 - sw * 0.7;
      P.kneeL.rotation.x = 0.52 + Math.max(0, -sw) * 0.5; P.kneeR.rotation.x = 0.52 + Math.max(0, sw) * 0.5;
      var armT = -0.28 - sw * 0.45, elbT = -0.5, leanT = 0.16 + moving * 0.06;
      if (this.state === "windup") { var k = easeOut(this.stateT / 0.38); armT = -0.28 - 2.25 * k; elbT = -0.15; leanT = 0.16 - 0.28 * k; }
      else if (this.state === "recover") { var k2 = easeOut(Math.min(1, this.stateT / 0.2)); armT = -0.1 - 0.3 * (1 - k2); elbT = -0.25; leanT = 0.42 - 0.2 * k2; }
      else if (this.state === "spawn") { armT = -0.28 - 0.9 * (1 - this.spawnT / this.spawnDur); leanT = 0.35; }
      if (this.staggerT > 0) { armT = 0.4; elbT = -0.9; leanT = -0.15; }
      A.armL = damp(A.armL, armT, 18, dt); A.armR = damp(A.armR, armT, 18, dt);
      A.elbL = damp(A.elbL, elbT, 16, dt); A.elbR = damp(A.elbR, elbT, 16, dt);
      P.armL.rotation.x = A.armL; P.armR.rotation.x = A.armR; P.armL.rotation.z = -0.12; P.armR.rotation.z = 0.12;
      P.elbowL.rotation.x = A.elbL; P.elbowR.rotation.x = A.elbR;
      P.spine.rotation.x = damp(P.spine.rotation.x, leanT, 14, dt);
      P.spine.position.y = 1.13 + Math.abs(Math.sin(this.walkT * 10.5)) * 0.045 * moving;
      P.head.rotation.x = -0.1 + Math.sin(t * 2.4) * 0.07 + (this.state === "windup" ? -0.25 : 0);
      P.head.rotation.y = Math.sin(t * 0.9) * 0.1;
    } else if (this.type === "spitter") {
      var bob = Math.sin(t * 2.2) * 0.13, wind = this.state === "windup" ? easeOut(this.stateT / 0.58) : 0;
      if (this.state === "recover") wind = -0.6 * (1 - easeOut(this.stateT / 0.36));
      A.y = 1.55 + bob + wind * 0.16; P.rig.position.y = A.y;
      P.body.rotation.x = damp(P.body.rotation.x, 0.06 - wind * 0.28, 12, dt);
      P.finL.rotation.z = -0.18 - Math.sin(t * 5.4) * 0.34 - wind * 0.45; P.finR.rotation.z = 0.18 + Math.sin(t * 5.4) * 0.34 + wind * 0.45;
      for (var i = 0; i < P.tents.length; i++) {
        var tn = P.tents[i]; tn.rotation.x = Math.sin(t * 2.9 + i * 1.7) * 0.24 - wind * 0.3; tn.rotation.z = Math.cos(t * 2.3 + i * 1.3) * 0.16;
      }
      var es = 1 + wind * 0.32 + Math.sin(t * 3.1) * 0.025; P.eye.scale.setScalar(es);
      P.mats.iris.emissiveIntensity = 1.9 + wind * 2.6 + Math.sin(t * 5) * 0.25;
      if (P.mats.sac) P.mats.sac.emissiveIntensity = 0.42 + wind * 1.1 + Math.sin(t * 3.1) * 0.1;
      P.rig.scale.setScalar(1 + wind * 0.06);
      P.core = P.mats.iris;
    } else if (this.type === "brute") {
      var mv = this.state === "chase" ? 1 : 0, sww = Math.sin(this.walkT * 6.4) * mv;
      P.hipL.rotation.x = -0.2 + sww * 0.42; P.hipR.rotation.x = -0.2 - sww * 0.42;
      P.kneeL.rotation.x = 0.35 + Math.max(0, -sww) * 0.35; P.kneeR.rotation.x = 0.35 + Math.max(0, sww) * 0.35;
      var armXT = -0.15 - sww * 0.28, elbT = -0.28, leanT = 0.14 + mv * 0.05, coreT = 2.0 + Math.sin(t * 7) * 0.25, yOff = 0;
      if (this.state === "chargeWind") { var k = easeOut(this.stateT / 0.84); armXT = 0.55 * k; elbT = -0.4; leanT = 0.14 + 0.26 * k; coreT = 2.2 + 2.4 * k; yOff = -0.12 * k; }
      else if (this.state === "charge") { armXT = 0.85; elbT = -0.2; leanT = 0.38; coreT = 4.0; yOff = Math.abs(Math.sin(this.stateT * 26)) * 0.08; }
      else if (this.state === "stun") { armXT = 0.2; leanT = 0.05; coreT = 1.0; }
      else if (this.state === "slamWind") { var ks = easeOut(this.stateT / 0.56); armXT = -0.15 - 2.35 * ks; elbT = -0.12; leanT = 0.14 - 0.28 * ks; coreT = 2.2 + 2.0 * ks; }
      else if (this.state === "recover") { var kr = easeOut(this.stateT / 0.3); armXT = -0.5 - 0.4 * (1 - kr); leanT = 0.4; coreT = 2.2; }
      else if (this.state === "spawn") { armXT = 0.5; leanT = -0.1; }
      A.armL = damp(A.armL, armXT, 13, dt); A.armR = damp(A.armR, armXT, 13, dt); A.elbL = damp(A.elbL, elbT, 12, dt); A.elbR = damp(A.elbR, elbT, 12, dt);
      P.armL.rotation.x = A.armL; P.armR.rotation.x = A.armR; P.armL.rotation.z = -0.24; P.armR.rotation.z = 0.24;
      P.elbowL.rotation.x = A.elbL; P.elbowR.rotation.x = A.elbR;
      P.spine.rotation.x = damp(P.spine.rotation.x, leanT, 10, dt);
      P.spine.rotation.z = this.state === "stun" ? Math.sin(t * 25) * 0.13 : Math.sin(t * 1.7) * 0.025;
      P.spine.position.y = 1.72 + Math.sin(t * 2.2) * 0.025 + yOff + Math.abs(sww) * 0.05;
      P.head.rotation.y = Math.sin(t * 0.8) * 0.12; P.head.rotation.x = this.state === "charge" ? -0.2 : 0.04;
      P.core.emissiveIntensity = damp(P.core.emissiveIntensity || 2, coreT, 10, dt);
      P.eye.emissiveIntensity = 2.1 + (this.state === "chargeWind" ? 1.6 : 0) + Math.sin(t * 8) * 0.2;
    } else if (this.type === "boss") {
      this.poseBoss(dt, ctx);
    }
  };
  Enemy.prototype.poseBoss = function (dt, ctx) {
    var P = this.parts, A = this.anim, t = this.t, s = this.state;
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
    A.armL = damp(A.armL, armLXT, 12, dt); A.armR = damp(A.armR, armRXT, 12, dt);
    A.elbL = damp(A.elbL, elbLT, 12, dt); A.elbR = damp(A.elbR, elbRT, 12, dt);
    A.spread = damp(A.spread, 0.24, 10, dt);
    A.lean = damp(A.lean, leanT, 9, dt);
    A.grille = damp(A.grille, grilleT, 12, dt);
    A.coreS = damp(A.coreS, coreST, 10, dt);
    A.armLZ = damp(A.armLZ == null ? -0.24 : A.armLZ, armLZT, 12, dt); A.armRZ = damp(A.armRZ == null ? 0.24 : A.armRZ, armRZT, 12, dt);
    P.armL.rotation.x = A.armL; P.armR.rotation.x = A.armR; P.armL.rotation.z = A.armLZ; P.armR.rotation.z = A.armRZ;
    P.elbowL.rotation.x = A.elbL; P.elbowR.rotation.x = A.elbR;
    P.spine.rotation.x = A.lean; P.spine.rotation.z = Math.sin(t * 1.3) * 0.025 + (s === "enrage" ? Math.sin(t * 28) * 0.035 : 0);
    P.spine.position.y = 2.74 + Math.sin(t * 1.6) * 0.045 + yOff + Math.abs(sw) * 0.07;
    P.hipL.rotation.x = -0.16 + sw * 0.32; P.hipR.rotation.x = -0.16 - sw * 0.32;
    P.kneeL.rotation.x = 0.3 + Math.max(0, -sw) * 0.25; P.kneeR.rotation.x = 0.3 + Math.max(0, sw) * 0.25;
    P.head.rotation.x = s === "summon" || s === "enrage" ? -0.2 : 0.02 + Math.sin(t * 1.2) * 0.03;
    P.grilleL.position.x = -0.02 - 0.62 * A.grille; P.grilleR.position.x = 0.02 + 0.62 * A.grille;
    P.coreGrp.scale.setScalar(A.coreS); P.coreGrp.rotation.z = t * (this.exposed ? 2.6 : 0.7);
    P.mouthGlow.scale.setScalar(0.9 + 0.18 * A.grille + (this.exposed ? 0.15 * Math.sin(t * 11) : 0));
    P.mats.core.emissiveIntensity = damp(P.mats.core.emissiveIntensity || 2.3, coreT, 10, dt);
    P.mats.eye.emissiveIntensity = damp(P.mats.eye.emissiveIntensity || 2.2, eyeT, 10, dt);
    if (this.enraged) { T.setEmissive(P.mats.core, 0xff4a1a); T.setEmissive(P.mats.eye, 0xff5a22); }
    // exhaust sprites pulse
    for (var i = 0; i < P.emitters.length; i++) {
      var sp = P.emitters[i]; sp.material.opacity = 0.35 + 0.25 * Math.sin(t * 7 + i * 2) + (this.exposed ? 0.2 : 0);
      sp.scale.setScalar(1.5 + 0.35 * Math.sin(t * 9 + i));
    }
  };

  E.resetAnims = function () {};
  E.dispose = function (e) {
    if (e.root && e.root.parent) e.root.parent.remove(e.root);
    if (e.model && e.model.dispose) e.model.dispose();
  };
})();
