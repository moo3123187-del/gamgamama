/* Ironwake — pooled world effects: sparks, embers, tracers, enemy orbs and boss shockwaves. */
(function () {
  "use strict";
  var IW = window.IW = window.IW || {};
  var Tex = IW.Tex, THREE = window.THREE;
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function rnd(a, b) { return a + Math.random() * (b - a); }

  IW.createFX = function (scene) {
    var fx = {};

    /* ---------------- glow point pools ---------------- */
    function makePool(n, size, opacity) {
      var geo = new THREE.BufferGeometry();
      var pos = new Float32Array(n * 3), col = new Float32Array(n * 3);
      for (var i = 0; i < n; i++) pos[i * 3 + 1] = -999;
      geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
      geo.setAttribute("color", new THREE.BufferAttribute(col, 3));
      var mat = new THREE.PointsMaterial({ size: size, map: Tex.get("glow"), vertexColors: true, transparent: true, opacity: opacity, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true });
      var pts = new THREE.Points(geo, mat); pts.frustumCulled = false; scene.add(pts);
      var slots = [];
      for (var j = 0; j < n; j++) slots.push({ on: false, life: 0, max: 1, x: 0, y: -999, z: 0, vx: 0, vy: 0, vz: 0, g: 0, drag: 0, r: 1, gr: 1, b: 1, bright: 1 });
      return { n: n, geo: geo, mat: mat, pts: pts, pos: pos, col: col, slots: slots, head: 0, dirty: false, tmpCol: new THREE.Color() };
    }
    var sparks = makePool(190, 0.19, 1.0);
    var embers = makePool(150, 0.1, 0.95);

    function emit(pool, x, y, z, vx, vy, vz, life, color, gravity, drag, bright) {
      var i = pool.head % pool.n; pool.head++;
      var s = pool.slots[i];
      s.on = true; s.life = s.max = life; s.x = x; s.y = y; s.z = z; s.vx = vx; s.vy = vy; s.vz = vz; s.g = gravity; s.drag = drag; s.bright = bright == null ? 1.4 : bright;
      pool.tmpCol.setHex(color);
      s.r = pool.tmpCol.r; s.gr = pool.tmpCol.g; s.b = pool.tmpCol.b;
    }
    function stepPool(pool, dt) {
      var any = false;
      for (var i = 0; i < pool.n; i++) {
        var s = pool.slots[i], k = i * 3;
        if (!s.on) continue;
        any = true;
        s.life -= dt;
        if (s.life <= 0) { s.on = false; pool.pos[k + 1] = -999; pool.col[k] = pool.col[k + 1] = pool.col[k + 2] = 0; continue; }
        var dr = Math.exp(-(s.drag || 0) * dt);
        s.vx *= dr; s.vz *= dr; s.vy = s.vy * dr + (s.g || 0) * dt;
        s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt;
        var f = s.life / s.max, fade = f * f * s.bright;
        pool.pos[k] = s.x; pool.pos[k + 1] = s.y; pool.pos[k + 2] = s.z;
        pool.col[k] = s.r * fade; pool.col[k + 1] = s.gr * fade; pool.col[k + 2] = s.b * fade;
      }
      if (any || pool.dirty) {
        pool.geo.attributes.position.needsUpdate = true; pool.geo.attributes.color.needsUpdate = true; pool.dirty = any;
      }
    }
    fx.clearParticles = function () {
      [sparks, embers].forEach(function (pool) {
        for (var i = 0; i < pool.n; i++) pool.slots[i].on = false;
        for (var k = 0; k < pool.n; k++) { pool.pos[k * 3 + 1] = -999; pool.col[k * 3] = pool.col[k * 3 + 1] = pool.col[k * 3 + 2] = 0; }
        pool.dirty = true;
      });
    };
    fx.burst = function (x, y, z, color, count, speed, opts) {
      opts = opts || {};
      var pool = opts.embers ? embers : sparks;
      var n = count || 6, sp = speed || 4;
      for (var i = 0; i < n; i++) {
        var a = Math.random() * Math.PI * 2, u = Math.random() * 2 - 1, s = Math.sqrt(Math.max(0, 1 - u * u));
        var mag = sp * (0.3 + Math.random() * 0.7);
        emit(pool, x + rnd(-0.08, 0.08), y + rnd(-0.08, 0.08), z + rnd(-0.08, 0.08),
          Math.cos(a) * s * mag + (opts.vx || 0), u * mag * (opts.up || 0.8) + (opts.vy || 0), Math.sin(a) * s * mag + (opts.vz || 0),
          (opts.life || 0.45) * (0.6 + Math.random() * 0.7), color, opts.gravity == null ? -9 : opts.gravity, opts.drag == null ? 2.2 : opts.drag, opts.bright);
      }
    };
    fx.ambientEmber = function (cx, cz, radius, height) {
      var a = Math.random() * Math.PI * 2, r = rnd(1.5, radius || 11);
      emit(embers, cx + Math.cos(a) * r, rnd(0.15, height || 4.2), cz + Math.sin(a) * r,
        rnd(-0.25, 0.35), rnd(0.12, 0.5), rnd(-0.25, 0.35), rnd(2.2, 4.4), Math.random() < 0.3 ? 0xffd38a : 0xff7a28, 0.05, 0.35, 0.95);
    };

    /* ---------------- overkill gib chunks ---------------- */
    var gibGeo = new THREE.BoxGeometry(0.15, 0.15, 0.15), gibs = [], gibHead = 0;
    for (var gi = 0; gi < 28; gi++) {
      var gm = new THREE.Mesh(gibGeo, new THREE.MeshBasicMaterial({ color: 0xaa1a12 }));
      gm.visible = false; gm.frustumCulled = false; scene.add(gm);
      gibs.push({ mesh: gm, on: false, vx: 0, vy: 0, vz: 0, rx: 0, ry: 0, rz: 0, life: 0, s: 1 });
    }
    fx.gib = function (x, y, z, color, count) {
      var n = count || 10;
      for (var i = 0; i < n; i++) {
        var g = gibs[gibHead++ % gibs.length];
        g.on = true; g.life = rnd(0.8, 1.45);
        g.mesh.material.color.setHex(color || 0xaa1a12);
        var a = Math.random() * Math.PI * 2, sp = rnd(1.4, 5.4);
        g.mesh.position.set(x + rnd(-0.22, 0.22), y + rnd(-0.3, 0.4), z + rnd(-0.22, 0.22));
        g.vx = Math.cos(a) * sp; g.vz = Math.sin(a) * sp; g.vy = rnd(2.2, 6.4);
        g.rx = rnd(-11, 11); g.ry = rnd(-11, 11); g.rz = rnd(-11, 11);
        g.s = rnd(0.55, 1.4); g.mesh.scale.set(g.s, g.s * rnd(0.55, 1.5), g.s);
        g.mesh.rotation.set(rnd(0, 3), rnd(0, 3), rnd(0, 3));
        g.mesh.visible = true;
      }
    };
    fx.gibCount = function () { var n = 0; for (var i = 0; i < gibs.length; i++) if (gibs[i].on) n++; return n; };
    function stepGibs(dt) {
      for (var i = 0; i < gibs.length; i++) {
        var g = gibs[i]; if (!g.on) continue;
        g.life -= dt;
        if (g.life <= 0) { g.on = false; g.mesh.visible = false; continue; }
        g.vy -= 20 * dt;
        g.mesh.position.x += g.vx * dt; g.mesh.position.y += g.vy * dt; g.mesh.position.z += g.vz * dt;
        if (g.mesh.position.y < 0.09) { g.mesh.position.y = 0.09; g.vy = Math.abs(g.vy) * 0.3; g.vx *= 0.55; g.vz *= 0.55; }
        g.mesh.rotation.x += g.rx * dt; g.mesh.rotation.y += g.ry * dt; g.mesh.rotation.z += g.rz * dt;
        if (g.life < 0.25) { var f = Math.max(0.02, g.life / 0.25); g.mesh.scale.setScalar(g.s * f); }
      }
    }
    fx.clearGibs = function () { for (var i = 0; i < gibs.length; i++) { gibs[i].on = false; gibs[i].mesh.visible = false; } };

    /* ---------------- tracers ---------------- */
    var tracers = [];
    for (var ti = 0; ti < 22; ti++) {
      var tg = new THREE.BufferGeometry();
      tg.setAttribute("position", new THREE.BufferAttribute(new Float32Array(6), 3));
      var tm = new THREE.LineBasicMaterial({ color: 0xffd27a, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false });
      var line = new THREE.Line(tg, tm); line.frustumCulled = false; line.visible = false; scene.add(line);
      tracers.push({ line: line, mat: tm, life: 0 });
    }
    var tracerHead = 0;
    fx.tracer = function (ax, ay, az, bx, by, bz, color, life) {
      var t = tracers[tracerHead++ % tracers.length], arr = t.line.geometry.attributes.position.array;
      arr[0] = ax; arr[1] = ay; arr[2] = az; arr[3] = bx; arr[4] = by; arr[5] = bz;
      t.line.geometry.attributes.position.needsUpdate = true;
      t.mat.color.setHex(color || 0xffd27a); t.mat.opacity = 0.9; t.life = life || 0.075; t.line.visible = true;
    };
    function stepTracers(dt) {
      for (var i = 0; i < tracers.length; i++) {
        var t = tracers[i]; if (t.life <= 0) continue;
        t.life -= dt; if (t.life <= 0) { t.line.visible = false; continue; }
        t.mat.opacity = clamp(t.life / 0.075, 0, 1) * 0.9;
      }
    }

    /* ---------------- orbs: enemy fire and player projectiles ---------------- */
    var ORB_KINDS = {
      spitter: [0xd6ff7e, 0x9dff4a], boss: [0xffb04e, 0xff7a2a], imp: [0xffa24a, 0xff5a22], gazer: [0xff7ad0, 0xff3a9a],
      knight: [0xd8ff7a, 0x8aff3a], mortar: [0xffe0b0, 0xff8a3a], skull: [0xffc070, 0xff7a2a],
      frost: [0xd8f6ff, 0x6adcff], glaze: [0xffffff, 0x8fe6ff],
      p_rocket: [0xffe8c0, 0xff9a3a], p_plasma: [0x9fe8ff, 0x3ac7ff], p_sunfire: [0xc8ffb0, 0x6aff3a],
      p_grenade: [0xe8fbff, 0x6fd8ff]
    };
    var orbGeo = new THREE.IcosahedronGeometry(0.17, 1);
    var orbMat = {}, orbHalo = {};
    for (var ok in ORB_KINDS) {
      if (!Object.prototype.hasOwnProperty.call(ORB_KINDS, ok)) continue;
      orbMat[ok] = new THREE.MeshBasicMaterial({ color: ORB_KINDS[ok][0] });
      orbHalo[ok] = new THREE.SpriteMaterial({ map: Tex.get("glow"), color: ORB_KINDS[ok][1], transparent: true, opacity: 0.7, depthWrite: false, blending: THREE.AdditiveBlending });
    }
    var orbs = [];
    for (var oi = 0; oi < 44; oi++) {
      var grp = new THREE.Group();
      var core = new THREE.Mesh(orbGeo, orbMat.spitter); core.scale.setScalar(1); grp.add(core);
      var halo = new THREE.Sprite(orbHalo.spitter); halo.scale.setScalar(1.25); grp.add(halo);
      grp.visible = false; scene.add(grp);
      orbs.push({ group: grp, core: core, halo: halo, active: false, x: 0, y: 0, z: 0, px: 0, py: 0, pz: 0, vx: 0, vy: 0, vz: 0, dmg: 10, kind: "spitter", player: false, src: null, radius: 0.17, life: 0, phase: Math.random() * 6.28 });
    }
    var orbHead = 0;
    fx.spawnOrb = function (x, y, z, dx, dy, dz, speed, dmg, owner, src, opts) {
      var kind = ORB_KINDS[owner] ? owner : "spitter";
      var o = orbs[orbHead++ % orbs.length];
      var len = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1;
      o.active = true; o.x = o.px = x; o.y = o.py = y; o.z = o.pz = z;
      o.vx = dx / len * speed; o.vy = dy / len * speed; o.vz = dz / len * speed;
      o.dmg = dmg; o.kind = kind; o.player = kind.indexOf("p_") === 0; o.src = src || null;
      o.life = (opts && opts.life) || 6; o.radius = (opts && opts.radius) || (kind === "p_sunfire" ? 0.42 : kind === "p_rocket" ? 0.24 : kind === "p_grenade" ? 0.24 : 0.17);
      o.size = kind === "p_sunfire" ? 1.9 : kind === "p_rocket" ? 1.25 : kind === "p_grenade" ? 1.15 : 1;
      o.chill = (opts && opts.chill) || 0;
      o.core.material = orbMat[kind]; o.halo.material = orbHalo[kind];
      o.halo.scale.setScalar(kind === "p_sunfire" ? 2.6 : 1.25);
      o.group.visible = true; o.group.position.set(x, y, z); o.group.scale.setScalar(o.size);
      return o;
    };
    fx.activeOrbs = function () { var n = 0; for (var i = 0; i < orbs.length; i++) if (orbs[i].active) n++; return n; };
    function deactivateOrb(o) { o.active = false; o.group.visible = false; }
    function stepOrbs(dt, ctx) {
      var t = performance.now() * 0.001;
      for (var i = 0; i < orbs.length; i++) {
        var o = orbs[i]; if (!o.active) continue;
        o.life -= dt; if (o.life <= 0) { deactivateOrb(o); continue; }
        o.px = o.x; o.py = o.y; o.pz = o.z;
        o.x += o.vx * dt; o.y += o.vy * dt; o.z += o.vz * dt;
        o.group.position.set(o.x, o.y, o.z);
        o.group.rotation.y += dt * 6; o.group.rotation.x += dt * 4;
        o.group.scale.setScalar(o.size + 0.14 * Math.sin(t * 22 + o.phase));
        if (o.player) {
          var dead = false, enemy = null;
          if (ctx.level.isSolid(o.x, o.z) || o.y < 0.08 || o.y > IW.Levels.WALL_H - 0.12) dead = true;
          if (!dead && ctx.enemyHitByOrb) {
            for (var ei = 0; ei < ctx.enemies.length; ei++) {
              var en = ctx.enemies[ei];
              if (!en || en.dead || en.state === "spawn") continue;
              if (ctx.enemyHitByOrb(o, en)) { enemy = en; dead = true; break; }
            }
          }
          if (dead) {
            var ex = o.x, ey = Math.max(0.12, Math.min(o.y, IW.Levels.WALL_H - 0.14)), ez = o.z;
            deactivateOrb(o);
            if (ctx.orbImpact) ctx.orbImpact(o, enemy, ex, ey, ez);
          }
          continue;
        }
        if (ctx.level.isSolid(o.x, o.z) || o.y < 0.2 || o.y > IW.Levels.WALL_H - 0.12) {
          var wx = o.x, wy = Math.max(0.2, Math.min(o.y, 5.1)), wz = o.z, k2 = o.kind;
          fx.burst(wx, wy, wz, ORB_KINDS[k2] ? ORB_KINDS[k2][1] : 0xffa040, 7, 3.4, { life: 0.34, gravity: -4 });
          deactivateOrb(o);
          if (ctx.orbImpact && (k2 === "mortar" || k2 === "boss" || k2 === "knight")) ctx.orbImpact(o, null, wx, wy, wz);
          continue;
        }
        if (ctx.orbHitsEnemy) {
          var foeHit = null;
          for (var fe = 0; fe < ctx.enemies.length; fe++) {
            var fo = ctx.enemies[fe];
            if (!fo || fo.dead || fo.state === "spawn" || fo === o.src || (fo.stats && fo.stats.boss)) continue;
            if (ctx.enemyHitByOrb(o, fo)) { foeHit = fo; break; }
          }
          if (foeHit) {
            var fcol = ORB_KINDS[o.kind] || ORB_KINDS.spitter;
            fx.burst(o.x, o.y, o.z, fcol[1], 9, 4.0, { life: 0.38, gravity: -5 });
            deactivateOrb(o);
            ctx.orbHitsEnemy(o, foeHit);
            continue;
          }
        }
        var p = ctx.player;
        if (p && !p.dead) {
          // closest point on the step segment to the player (horizontal), plus body height check
          var sx = o.x - o.px, sz = o.z - o.pz, sl = sx * sx + sz * sz || 1;
          var tt = clamp(((p.x - o.px) * sx + (p.z - o.pz) * sz) / sl, 0, 1);
          var cx = o.px + sx * tt, cz = o.pz + sz * tt, cy = o.py + (o.y - o.py) * tt;
          var dx = p.x - cx, dz = p.z - cz, d2 = dx * dx + dz * dz;
          if (d2 < 0.72 * 0.72 && cy > (p.y || 0) + 0.05 && cy < (p.y || 0) + 1.8) {
            var col = ORB_KINDS[o.kind] || ORB_KINDS.spitter;
            fx.burst(cx, cy, cz, col[1], 12, 4.5, { life: 0.4, gravity: -5 });
            deactivateOrb(o);
            ctx.hurtPlayer(o.dmg, o.x, o.z, "orb");
          }
        }
      }
    }
    fx.clearOrbs = function () { for (var i = 0; i < orbs.length; i++) { orbs[i].active = false; orbs[i].group.visible = false; } };

    /* ---------------- boss shockwaves ---------------- */
    var shockGeo = new THREE.RingGeometry(0.84, 1.0, 56, 1); shockGeo.rotateX(-Math.PI / 2);
    var shocks = [];
    for (var si = 0; si < 4; si++) {
      var sm = new THREE.MeshBasicMaterial({ color: 0xff9a3e, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending });
      var mesh = new THREE.Mesh(shockGeo, sm); mesh.visible = false; mesh.frustumCulled = false; scene.add(mesh);
      shocks.push({ mesh: mesh, mat: sm, active: false, x: 0, z: 0, r: 0, maxR: 10, speed: 11, harm: true, hit: false, life: 0, owner: null, color: 0xff9a3e });
    }
    fx.spawnShock = function (x, z, owner, maxR, speed, harm) {
      var s = null;
      for (var i = 0; i < shocks.length; i++) if (!shocks[i].active) { s = shocks[i]; break; }
      if (!s) s = shocks[0];
      s.active = true; s.x = x; s.z = z; s.r = 0.8; s.maxR = maxR || 10; s.speed = speed || 11; s.harm = harm !== false; s.hit = false; s.owner = owner; s.life = 0;
      s.color = owner && owner.enraged ? 0xff4a22 : 0xffa23e;
      s.mat.color.setHex(s.color); s.mat.opacity = 0.95;
      s.mesh.position.set(x, 0.14, z); s.mesh.scale.set(s.r, 1, s.r); s.mesh.visible = true;
      return s;
    };
    fx.clearShocks = function () { for (var i = 0; i < shocks.length; i++) { shocks[i].active = false; shocks[i].mesh.visible = false; } };
    function stepShocks(dt, ctx) {
      var p = ctx.player;
      for (var i = 0; i < shocks.length; i++) {
        var s = shocks[i]; if (!s.active) continue;
        s.life += dt; s.r += s.speed * dt;
        if (s.r >= s.maxR) { s.active = false; s.mesh.visible = false; continue; }
        s.mesh.scale.set(s.r, 1, s.r);
        var f = 1 - s.r / s.maxR; s.mat.opacity = 0.25 + 0.75 * f * f;
        if (s.harm && !s.hit && p && !p.dead) {
          var dx = p.x - s.x, dz = p.z - s.z, d = Math.sqrt(dx * dx + dz * dz);
          if (d <= s.r + 0.25 && d >= s.r - 1.1) {
            if ((p.y || 0) < 0.58) { s.hit = true; ctx.hurtPlayer(20, s.x, s.z, "shock"); }
            else if (s.r > d + 0.55) s.hit = true; // cleanly jumped over
          }
          if (s.r > d + 1.3) s.hit = true;
        }
      }
    }
    fx.activeShocks = function () { var n = 0; for (var i = 0; i < shocks.length; i++) if (shocks[i].active) n++; return n; };

    fx.clear = function () {
      fx.clearOrbs(); fx.clearShocks(); fx.clearParticles(); fx.clearGibs();
      for (var i = 0; i < tracers.length; i++) { tracers[i].life = 0; tracers[i].line.visible = false; }
    };
    fx.update = function (dt, ctx) {
      stepPool(sparks, dt); stepPool(embers, dt); stepGibs(dt); stepTracers(dt);
      if (ctx) { stepOrbs(dt, ctx); stepShocks(dt, ctx); }
    };
    return fx;
  };
})();
