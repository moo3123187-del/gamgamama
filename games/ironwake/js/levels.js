/* Ironwake — level geometry, collision grid, props and exit portals. */
(function () {
  "use strict";
  var IW = window.IW = window.IW || {};
  var L = IW.Levels = IW.Levels || {};
  var T = IW.Tex, THREE = window.THREE;
  var CELL = 3.2, WALL_H = 5.4;
  L.CELL = CELL; L.WALL_H = WALL_H;

  function batch() { return { p: [], n: [], u: [], i: [], vc: 0 }; }
  function addQuad(b, v, n, uvs) {
    var base = b.vc;
    for (var i = 0; i < 4; i++) {
      b.p.push(v[i][0], v[i][1], v[i][2]);
      b.n.push(n[0], n[1], n[2]);
      b.u.push(uvs[i][0], uvs[i][1]);
    }
    b.i.push(base, base + 1, base + 2, base, base + 2, base + 3);
    b.vc += 4;
  }
  function off(v, nx, ny, nz, d) {
    return v.map(function (p) { return [p[0] + nx * d, p[1] + ny * d, p[2] + nz * d]; });
  }

  L.build = function (index, scene) {
    var def = L.defs[index];
    var cols = def.cols, rows = def.rows, pal = def.palette;
    var grid = new Uint8Array(def.grid);
    /* Door cells: keycard doors block until opened with the right card; secret
       doors look like wall panels and slide open when used. */
    var doorList = [], doorAt = {};
    (def.doors || []).forEach(function (dd) {
      var d = { c: dd.c, r: dd.r, key: dd.key, secret: !!dd.secret, open: false, openT: 0, panel: null, strips: [] };
      doorList.push(d); doorAt[dd.c + "," + dd.r] = d;
    });
    function rawFloor(c, r) { return c >= 0 && r >= 0 && c < cols && r < rows && grid[r * cols + c] !== 0; }
    function isFloorCell(c, r) {
      if (!rawFloor(c, r)) return false;
      var d = doorAt[c + "," + r];
      return !d || d.open;
    }
    function cellCenter(c, r) { return { x: (c + 0.5 - cols / 2) * CELL, z: (r + 0.5 - rows / 2) * CELL }; }
    function edgeToWorld(px, pz) { return { x: (px - cols / 2) * CELL, z: (pz - rows / 2) * CELL }; }

    var group = new THREE.Group(); group.name = "level-" + def.id;
    var batches = {};
    function B(key) { return batches[key] || (batches[key] = batch()); }
    var bx, bz, x0, z0, x1, z1;

    for (var r = 0; r < rows; r++) for (var c = 0; c < cols; c++) {
      var tag = grid[r * cols + c]; if (!tag) continue;
      bx = (c - cols / 2) * CELL; bz = (r - rows / 2) * CELL;
      x0 = bx; z0 = bz; x1 = bx + CELL; z1 = bz + CELL;
      var fKey = tag === 1 ? pal.floorA : tag === 2 ? pal.floorB : pal.hazard;
      var fb = B(fKey);
      addQuad(fb, [[x0, 0, z1], [x1, 0, z1], [x1, 0, z0], [x0, 0, z0]], [0, 1, 0],
        [[x0 / CELL, z1 / CELL], [x1 / CELL, z1 / CELL], [x1 / CELL, z0 / CELL], [x0 / CELL, z0 / CELL]]);
      var cb = B(pal.ceiling);
      addQuad(cb, [[x0, WALL_H, z0], [x1, WALL_H, z0], [x1, WALL_H, z1], [x0, WALL_H, z1]], [0, -1, 0],
        [[x0 / CELL, z0 / CELL], [x1 / CELL, z0 / CELL], [x1 / CELL, z1 / CELL], [x0 / CELL, z1 / CELL]]);

      var wb = B(pal.wall), tb = B(pal.trim);
      var vTop = WALL_H / 3.0, vTrim = 0.34;
      // North wall (neighbour row r-1)
      if (!rawFloor(c, r - 1)) {
        var n = [0, 0, 1];
        addQuad(wb, [[x0, 0, z0], [x1, 0, z0], [x1, WALL_H, z0], [x0, WALL_H, z0]], n, [[0, 0], [1, 0], [1, vTop], [0, vTop]]);
        addQuad(tb, off([[x0, 0, z0], [x1, 0, z0], [x1, 0.95, z0], [x0, 0.95, z0]], 0, 0, 1, 0.03), n, [[0, 0], [1, 0], [1, vTrim], [0, vTrim]]);
      }
      // South wall (neighbour row r+1)
      if (!rawFloor(c, r + 1)) {
        var n2 = [0, 0, -1];
        addQuad(wb, [[x1, 0, z1], [x0, 0, z1], [x0, WALL_H, z1], [x1, WALL_H, z1]], n2, [[0, 0], [1, 0], [1, vTop], [0, vTop]]);
        addQuad(tb, off([[x1, 0, z1], [x0, 0, z1], [x0, 0.95, z1], [x1, 0.95, z1]], 0, 0, -1, 0.03), n2, [[0, 0], [1, 0], [1, vTrim], [0, vTrim]]);
      }
      // West wall (neighbour col c-1)
      if (!rawFloor(c - 1, r)) {
        var n3 = [1, 0, 0];
        addQuad(wb, [[x0, 0, z1], [x0, 0, z0], [x0, WALL_H, z0], [x0, WALL_H, z1]], n3, [[0, 0], [1, 0], [1, vTop], [0, vTop]]);
        addQuad(tb, off([[x0, 0, z1], [x0, 0, z0], [x0, 0.95, z0], [x0, 0.95, z1]], 1, 0, 0, 0.03), n3, [[0, 0], [1, 0], [1, vTrim], [0, vTrim]]);
      }
      // East wall (neighbour col c+1)
      if (!rawFloor(c + 1, r)) {
        var n4 = [-1, 0, 0];
        addQuad(wb, [[x1, 0, z0], [x1, 0, z1], [x1, WALL_H, z1], [x1, WALL_H, z0]], n4, [[0, 0], [1, 0], [1, vTop], [0, vTop]]);
        addQuad(tb, off([[x1, 0, z0], [x1, 0, z1], [x1, 0.95, z1], [x1, 0.95, z0]], -1, 0, 0, 0.03), n4, [[0, 0], [1, 0], [1, vTrim], [0, vTrim]]);
      }
    }
    for (var key in batches) {
      var b = batches[key], g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(b.p), 3));
      g.setAttribute("normal", new THREE.BufferAttribute(new Float32Array(b.n), 3));
      g.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(b.u), 2));
      g.setIndex(b.i);
      g.computeBoundingSphere();
      var mesh = new THREE.Mesh(g, T.mat(key));
      mesh.name = "batch-" + key; group.add(mesh);
    }

    /* ---------- keycard & secret doors ---------- */
    var ownedDoorMats = [];
    var doorDarkMat = T.mat("bossIron"), doorTrimMat = T.mat("brass");
    var KEY_HEX = { blue: 0x49a8ff, yellow: 0xffd044, red: 0xff4a32 };
    doorList.forEach(function (d) {
      var ctr = cellCenter(d.c, d.r); d.x = ctr.x; d.z = ctr.z;
      var horiz = rawFloor(d.c - 1, d.r) && rawFloor(d.c + 1, d.r);
      var alongX = !horiz; // corridor runs along Z → doorway spans X
      var g = new THREE.Group(); g.position.set(ctr.x, 0, ctr.z); group.add(g);
      var span = CELL - 0.32;
      [-1, 1].forEach(function (s) {
        var post = new THREE.Mesh(new THREE.BoxGeometry(alongX ? 0.32 : 0.44, WALL_H, alongX ? 0.44 : 0.32), doorDarkMat);
        post.position.set(alongX ? s * (CELL / 2 - 0.17) : 0, WALL_H / 2, alongX ? 0 : s * (CELL / 2 - 0.17));
        g.add(post);
        var cap = new THREE.Mesh(new THREE.BoxGeometry(alongX ? 0.4 : 0.52, 0.34, alongX ? 0.52 : 0.4), doorTrimMat);
        cap.position.copy(post.position); cap.position.y = 1.05; g.add(cap);
      });
      var lintel = new THREE.Mesh(new THREE.BoxGeometry(alongX ? span + 0.42 : 0.48, 0.5, alongX ? 0.48 : span + 0.42), doorTrimMat);
      lintel.position.y = 4.6; g.add(lintel);
      var lintel2 = new THREE.Mesh(new THREE.BoxGeometry(alongX ? span + 0.3 : 0.4, 0.2, alongX ? 0.4 : span + 0.3), doorDarkMat);
      lintel2.position.y = 4.25; g.add(lintel2);
      var panel = new THREE.Group(); g.add(panel);
      var pmat = d.secret ? T.mat(pal.wall) : doorDarkMat;
      var body = new THREE.Mesh(new THREE.BoxGeometry(alongX ? span : 0.32, 4.28, alongX ? 0.32 : span), pmat);
      body.position.y = 2.14; panel.add(body);
      if (d.secret) {
        // hidden panel: same stone as the walls, with a faint seam and rivet line
        var seam = new THREE.Mesh(new THREE.BoxGeometry(alongX ? 0.045 : 0.35, 4.2, alongX ? 0.35 : 0.045), doorDarkMat);
        seam.position.set(alongX ? span / 2 - 0.05 : 0, 2.1, alongX ? 0 : span / 2 - 0.05); panel.add(seam);
        var seam2 = new THREE.Mesh(new THREE.BoxGeometry(alongX ? span * 0.8 : 0.35, 0.05, alongX ? 0.35 : span * 0.8), doorTrimMat);
        seam2.position.y = 1.18; panel.add(seam2);
      } else {
        var col = KEY_HEX[d.key] || 0xffffff;
        var sm = T.std({ color: col, emissive: col, emissiveIntensity: 2.2, roughness: 0.35, metalness: 0.2 });
        sm.userData = { owned: true }; ownedDoorMats.push(sm);
        var plate = new THREE.Mesh(new THREE.BoxGeometry(alongX ? 0.8 : 0.38, 0.98, alongX ? 0.38 : 0.8), doorTrimMat);
        plate.position.y = 2.72; g.add(plate);
        var glow = new THREE.Mesh(new THREE.BoxGeometry(alongX ? 0.54 : 0.43, 0.62, alongX ? 0.43 : 0.54), sm);
        glow.position.y = 2.72; g.add(glow);
        var bar = new THREE.Mesh(new THREE.BoxGeometry(alongX ? span * 0.86 : 0.36, 0.11, alongX ? 0.36 : span * 0.86), sm);
        bar.position.y = 3.68; g.add(bar);
        d.glow = glow; d.bar = bar;
      }
      d.panel = panel; d.openT = 0;
    });
    function openDoor(d) { if (d.open) return false; d.open = true; return true; }
    function tryOpenAt(x, z, keys, radius) {
      var res = { openedKeys: [], secret: false, locked: null };
      var r2 = (radius == null ? 2.42 : radius); r2 *= r2;
      for (var i = 0; i < doorList.length; i++) {
        var d = doorList[i]; if (d.open) continue;
        var dx = x - d.x, dz = z - d.z;
        if (dx * dx + dz * dz > r2) continue;
        if (d.secret) { if (openDoor(d)) res.secret = true; }
        else if (keys && keys[d.key]) { if (openDoor(d)) res.openedKeys.push(d.key); }
        else if (!res.locked) res.locked = d.key;
      }
      return res;
    }

    /* ---------- lighting ---------- */
    var hemi = new THREE.HemisphereLight(pal.hemiSky, pal.hemiGround, pal.hemiInt); group.add(hemi);
    var amb = new THREE.AmbientLight(pal.ambient, pal.ambientInt); group.add(amb);
    var sun = new THREE.DirectionalLight(pal.dir, pal.dirInt);
    sun.position.set(pal.dirPos[0] * 20, pal.dirPos[1] * 20, pal.dirPos[2] * 20); group.add(sun); group.add(sun.target);
    var ownedMats = [], animated = [], lights = [], pools = [], levelBarrels = [];
    var poolGeo = new THREE.PlaneGeometry(1, 1);

    function lm(key, def2) {
      var o = { userData: { owned: true } };
      for (var k in def2) if (Object.prototype.hasOwnProperty.call(def2, k)) o[k] = def2[k];
      var m = T.std(o); m.userData = { owned: true }; ownedMats.push(m); return m;
    }
    function localMat(name, opts) {
      for (var i = 0; i < ownedMats.length; i++) if (ownedMats[i].name === name) return ownedMats[i];
      var m = T.std(opts); m.name = name; m.userData = { owned: true }; ownedMats.push(m); return m;
    }
    var mats = {
      vatMetal: localMat("vatMetal", { map: T.get("gunMetal"), color: 0x7b8c8a, roughness: 0.5, metalness: 0.55 }),
      crateWood: localMat("crateWood", { map: T.get("grip"), color: 0xb08b62, roughness: 0.86, metalness: 0.05 }),
      darkIron: localMat("darkIron", { map: T.get("gunMetal"), color: 0x5d5a58, roughness: 0.62, metalness: 0.6 }),
      barrelRed: localMat("barrelRed", { map: T.get("gunMetal"), color: 0xd13a20, roughness: 0.5, metalness: 0.4, emissive: 0x481004, emissiveIntensity: 0.35 }),
      barrelDark: localMat("barrelDark", { map: T.get("gunMetal"), color: 0x4a443e, roughness: 0.58, metalness: 0.55 }),
      flameCore: localMat("flameCore", { map: T.get("energy"), color: 0xffffff, emissive: 0xffffff, emissiveMap: T.get("energy"), emissiveIntensity: 1.6, roughness: 0.3 })
    };
    var sharedGeos = {};

    def.lights.forEach(function (ld, li) {
      var w = edgeToWorld(ld.x, ld.z);
      if (li < 2) {
        var pl = new THREE.PointLight(ld.color, ld.intensity * 1.15, ld.distance * 1.1, 1.6);
        pl.position.set(w.x, ld.y, w.z); group.add(pl);
        lights.push({ light: pl, base: ld.intensity * 1.15, phase: Math.random() * 6.28, flicker: 0.06 });
      }
      // lamp fixture hanging from the ceiling
      var fg = new THREE.Group(); fg.position.set(w.x, 0, w.z);
      var shade = new THREE.Mesh(new THREE.LatheGeometry([
        new THREE.Vector2(0.16, 0.42), new THREE.Vector2(0.34, 0.34), new THREE.Vector2(0.58, 0.05), new THREE.Vector2(0.62, 0.0), new THREE.Vector2(0.5, 0.0), new THREE.Vector2(0.26, 0.3), new THREE.Vector2(0.12, 0.4)
      ], 10), mats.darkIron);
      shade.position.y = ld.y - 0.1; fg.add(shade);
      var sp = T.sprite(ld.color, 2.2, 0.62); sp.position.y = ld.y - 0.03; sp.material.userData = { owned: true }; ownedMats.push(sp.material); fg.add(sp);
      // warm light pool painted on the floor under every lamp (cheap, unlit)
      var poolMat = new THREE.MeshBasicMaterial({ map: T.get("glow"), color: ld.color, transparent: true, opacity: 0.26, depthWrite: false, blending: THREE.AdditiveBlending });
      poolMat.userData = { owned: true }; ownedMats.push(poolMat);
      var pool = new THREE.Mesh(poolGeo, poolMat);
      pool.rotation.x = -Math.PI / 2; pool.position.set(w.x, 0.028, w.z);
      pool.scale.setScalar(ld.distance ? Math.min(10.5, ld.distance * 0.5) : 8.5);
      group.add(pool);
      pools.push({ mat: poolMat, base: 0.22 + (li % 3) * 0.025, phase: Math.random() * 6.28 });
      group.add(fg);
    });

    /* ---------- props ---------- */
    var blockers = [], propLightCount = 0;
    function addBlocker(x, z, rad) { blockers.push({ x: x, z: z, r: rad }); }
    function propWorld(pr) { return edgeToWorld(pr.x, pr.z); }

    function makeCrate(pr, w) {
      var s = pr.scale || 1, stack = pr.stack || 1;
      for (var st = 0; st < stack; st++) {
        var g = new THREE.Group(); var size = 1.0 * s * (1 - st * 0.1);
        var sh = new THREE.Shape(); var h = size / 2, cut = 0.07 * s;
        sh.moveTo(-h + cut, -h); sh.lineTo(h - cut, -h); sh.lineTo(h, -h + cut); sh.lineTo(h, h - cut); sh.lineTo(h - cut, h); sh.lineTo(-h + cut, h); sh.lineTo(-h, h - cut); sh.lineTo(-h, -h + cut); sh.closePath();
        var eg = new THREE.ExtrudeGeometry(sh, { depth: size, bevelEnabled: true, bevelSize: 0.035 * s, bevelThickness: 0.035 * s, bevelSegments: 1, steps: 1 });
        eg.translate(0, 0, -size / 2);
        var body = new THREE.Mesh(eg, mats.crateWood); body.position.y = size / 2 + 0.035; g.add(body);
        // two iron cross-braces (kept light on draw calls)
        for (var side = -1; side <= 1; side += 2) {
          var diag = new THREE.Mesh(new THREE.BoxGeometry(size * 1.1, 0.075 * s, 0.05 * s), mats.darkIron);
          diag.position.set(0, size / 2, side * (size / 2 + 0.02)); diag.rotation.z = side * 0.72; g.add(diag);
        }
        g.position.y = st * size * 0.93;
        T.mergeRigid(g);
        var holder = new THREE.Group(); holder.add(g);
        w = edgeToWorld(pr.x, pr.z);
        holder.position.set(w.x + (st ? 0.06 : 0), 0, w.z + (st ? -0.05 : 0)); holder.rotation.y = (pr.yaw || 0) + (st ? 0.3 : 0);
        group.add(holder);
      }
      w = edgeToWorld(pr.x, pr.z); addBlocker(w.x, w.z, 0.62 * s);
    }

    function makeCrucible(pr) {
      var s = pr.scale || 1, w = edgeToWorld(pr.x, pr.z);
      var g = new THREE.Group(); g.position.set(w.x, 0, w.z); g.scale.setScalar(s);
      var prof = [[0.2, 0], [0.78, 0], [0.96, 0.16], [1.06, 0.55], [0.99, 0.95], [0.84, 1.08], [0.73, 0.98], [0.73, 0.62]];
      var pts = prof.map(function (p) { return new THREE.Vector2(p[0], p[1]); });
      var pot = new THREE.Mesh(new THREE.LatheGeometry(pts, 12), T.mat("bossIron")); g.add(pot);
      var lava = new THREE.Mesh(new THREE.CircleGeometry(0.75, 16), T.mat("lava")); lava.rotation.x = -Math.PI / 2; lava.position.y = 0.94; g.add(lava);
      var rim = new THREE.Mesh(new THREE.TorusGeometry(0.86, 0.045, 5, 16), T.mat("brass")); rim.rotation.x = Math.PI / 2; rim.position.y = 0.99; g.add(rim);
      for (var sx = -1; sx <= 1; sx += 2) {
        var handle = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.04, 5, 10, Math.PI), T.mat("brass"));
        handle.position.set(sx * 1.04, 0.62, 0); handle.rotation.z = sx * -Math.PI / 2; g.add(handle);
      }
      T.mergeRigid(g);
      var sp = T.sprite(0xff7c2c, 2.7, 0.55); sp.position.y = 1.15; sp.material.userData = { owned: true }; ownedMats.push(sp.material); g.add(sp);
      if (pr.light && propLightCount < 1) {
        propLightCount++;
        var pl = new THREE.PointLight(0xff7b2e, 1.6, 13.5, 1.7); pl.position.set(0, 1.5, 0); g.add(pl);
        lights.push({ light: pl, base: 1.6, phase: Math.random() * 6.28, flicker: 0.16 });
      }
      group.add(g); addBlocker(w.x, w.z, 0.88 * s);
    }
    function latheShape(radii, h) {
      var sh = new THREE.Shape(); var n = radii.length;
      for (var i = 0; i < n; i++) { var a = i / n * Math.PI * 2; if (i === 0) sh.moveTo(Math.cos(a) * radii[i], Math.sin(a) * radii[i]); else sh.lineTo(Math.cos(a) * radii[i], Math.sin(a) * radii[i]); }
      sh.closePath(); return sh;
    }

    function makeVat(pr) {
      var s = pr.scale || 1, w = edgeToWorld(pr.x, pr.z);
      var g = new THREE.Group(); g.position.set(w.x, 0, w.z); g.scale.setScalar(s);
      var prof = [[0.24, 0], [0.82, 0], [0.92, 0.18], [0.92, 1.38], [0.86, 1.52], [0.82, 1.6], [0.82, 1.44], [0.84, 0.3]];
      var tank = new THREE.Mesh(new THREE.LatheGeometry(prof.map(function (p) { return new THREE.Vector2(p[0], p[1]); }), 14), mats.vatMetal); g.add(tank);
      var liq = new THREE.Mesh(new THREE.CircleGeometry(0.83, 16), T.mat("toxic")); liq.rotation.x = -Math.PI / 2; liq.position.y = 1.46; g.add(liq);
      var band = new THREE.Mesh(new THREE.TorusGeometry(0.935, 0.055, 5, 16), T.mat("brass")); band.rotation.x = Math.PI / 2; band.position.y = 0.95; g.add(band);
      T.mergeRigid(g);
      var sp = T.sprite(0x59f0a8, 2.9, 0.45); sp.position.y = 1.72; sp.material.userData = { owned: true }; ownedMats.push(sp.material); g.add(sp);
      if (pr.light && propLightCount < 1) {
        propLightCount++;
        var pl = new THREE.PointLight(0x40e6a2, 1.35, 12, 1.7); pl.position.set(0, 1.9, 0); g.add(pl);
        lights.push({ light: pl, base: 1.35, phase: Math.random() * 6.28, flicker: 0.08 });
      }
      group.add(g); addBlocker(w.x, w.z, 1.0 * s);
    }

    function makeBrazier(pr) {
      var w = edgeToWorld(pr.x, pr.z), col = pr.color || 0xff9a3c;
      var g = new THREE.Group(); g.position.set(w.x, 0, w.z);
      var stem = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.14, 0.78, 6), T.mat("bossIron")); stem.position.y = 0.38; g.add(stem);
      var bowl = new THREE.Mesh(new THREE.LatheGeometry([
        new THREE.Vector2(0.12, 0.72), new THREE.Vector2(0.3, 0.78), new THREE.Vector2(0.44, 0.93), new THREE.Vector2(0.48, 1.04), new THREE.Vector2(0.4, 1.02), new THREE.Vector2(0.24, 0.9), new THREE.Vector2(0.08, 0.84)
      ], 10), T.mat("bossIron")); g.add(bowl);
      var emberMat = lm("brazierGlow", { color: col, emissive: col, emissiveIntensity: 2.2, roughness: 0.5 });
      var ember = new THREE.Mesh(new THREE.OctahedronGeometry(0.15, 0), emberMat); ember.position.y = 1.01; g.add(ember);
      T.mergeRigid(g);
      var sp = T.sprite(col, 2.0, 0.55); sp.position.y = 1.12; sp.material.userData = { owned: true }; ownedMats.push(sp.material); g.add(sp);
      if (pr.light && propLightCount < 1) {
        propLightCount++;
        var pl = new THREE.PointLight(col, 1.25, 10, 1.7); pl.position.set(0, 1.4, 0); g.add(pl);
        lights.push({ light: pl, base: 1.25, phase: Math.random() * 6.28, flicker: 0.12 });
      }
      group.add(g); addBlocker(w.x, w.z, 0.38);
    }

    function makePipe(pr) {
      var a = edgeToWorld(pr.a[0], pr.a[1]), b = edgeToWorld(pr.b[0], pr.b[1]), y = pr.y || 4.0;
      var mid = new THREE.Vector3((a.x + b.x) / 2, y + 0.12, (a.z + b.z) / 2);
      var curve = new THREE.CatmullRomCurve3([new THREE.Vector3(a.x, y, a.z), mid, new THREE.Vector3(b.x, y, b.z)]);
      var g = new THREE.Group(); group.add(g);
      var tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 10, 0.105, 6, false), T.mat("brass")); g.add(tube);
      [0.06, 0.94].forEach(function (t) {
        var p = curve.getPoint(t);
        var fl = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.05, 5, 8), mats.darkIron);
        fl.position.copy(p); fl.lookAt(curve.getTangent(t).add(p)); g.add(fl);
      });
      T.mergeRigid(g);
    }

    function makeBarrel(pr) {
      var w = edgeToWorld(pr.x, pr.z);
      var g = new THREE.Group(); g.position.set(w.x, 0, w.z);
      var prof = [[0.0, 0.0], [0.34, 0.0], [0.40, 0.05], [0.40, 0.14], [0.375, 0.18], [0.375, 0.40], [0.42, 0.42], [0.42, 0.54], [0.375, 0.56], [0.375, 0.80], [0.40, 0.84], [0.40, 0.94], [0.33, 1.0], [0.0, 1.0]];
      var body = new THREE.Mesh(new THREE.LatheGeometry(prof.map(function (p) { return new THREE.Vector2(p[0], p[1]); }), 12), mats.barrelRed); g.add(body);
      var band = new THREE.Mesh(new THREE.CylinderGeometry(0.408, 0.408, 0.25, 14, 1, true), T.mat("hazard")); band.position.y = 0.49; g.add(band);
      [0.035, 0.965].forEach(function (y) { var cap = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.36, 0.055, 12), mats.barrelDark); cap.position.y = y; g.add(cap); });
      [-0.345, 0.345].forEach(function (y) { var ring = new THREE.Mesh(new THREE.TorusGeometry(0.385, 0.022, 5, 14), T.mat("brass")); ring.rotation.x = Math.PI / 2; ring.position.y = y; g.add(ring); });
      var bung = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.085, 0.06, 8), T.mat("brass")); bung.position.y = 1.02; g.add(bung);
      T.mergeRigid(g);
      var sp = T.sprite(0xff7a2a, 1.15, 0.26); sp.position.y = 1.08; sp.material.userData = { owned: true }; ownedMats.push(sp.material); g.add(sp);
      group.add(g);
      var b = { x: w.x, z: w.z, group: g, alive: true, fuse: -1, hp: 18, phase: Math.random() * 6.28 };
      levelBarrels.push(b);
      blockers.push({ x: w.x, z: w.z, r: 0.48, barrel: b });
      if (pr.light && propLightCount < 1) {
        propLightCount++;
        var pl = new THREE.PointLight(0xff6a2a, 0.9, 7, 1.8); pl.position.set(0, 1.1, 0); g.add(pl);
        lights.push({ light: pl, base: 0.9, phase: b.phase, flicker: 0.22 });
      }
    }

    function makeBeam(pr) {
      var a = edgeToWorld(pr.a[0], pr.a[1]), b = edgeToWorld(pr.b[0], pr.b[1]);
      var dx = b.x - a.x, dz = b.z - a.z, len = Math.sqrt(dx * dx + dz * dz);
      if (len < 0.2) return;
      var y = pr.y || 5.02;
      var g = new THREE.Group(); g.position.set((a.x + b.x) / 2, 0, (a.z + b.z) / 2); g.rotation.y = Math.atan2(dx, dz);
      var web = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.34, len), mats.darkIron); web.position.y = y; g.add(web);
      var fl1 = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.075, len), mats.darkIron); fl1.position.y = y + 0.19; g.add(fl1);
      var fl2 = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.075, len), mats.darkIron); fl2.position.y = y - 0.19; g.add(fl2);
      // rivet gussets along the beam
      var n = Math.max(2, Math.round(len / 1.6));
      for (var i = 0; i < n; i++) {
        var z = -len / 2 + (i + 0.5) * (len / n);
        var gus = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.5, 0.09), mats.darkIron); gus.position.set(0, y, z); g.add(gus);
      }
      T.mergeRigid(g);
      group.add(g);
    }

    (def.props || []).forEach(function (pr) {
      if (pr.type === "crate") makeCrate(pr);
      else if (pr.type === "crucible") makeCrucible(pr);
      else if (pr.type === "vat") makeVat(pr);
      else if (pr.type === "brazier") makeBrazier(pr);
      else if (pr.type === "pipe") makePipe(pr);
      else if (pr.type === "barrel") makeBarrel(pr);
      else if (pr.type === "beam") makeBeam(pr);
    });

    /* ---------- exit portal ---------- */
    var ex = cellCenter(def.exit.c, def.exit.r);
    var pg = new THREE.Group(); pg.position.set(ex.x, 0, ex.z);
    var portalMat = T.cloneMat(T.mat("energy")); portalMat.name = "portalMat"; portalMat.userData = { owned: true }; ownedMats.push(portalMat);
    var pad = new THREE.Mesh(new THREE.CircleGeometry(1.18, 24), portalMat); pad.rotation.x = -Math.PI / 2; pad.position.y = 0.035; pg.add(pad);
    var padRing = new THREE.Mesh(new THREE.TorusGeometry(1.2, 0.07, 6, 24), T.mat("brass")); padRing.rotation.x = Math.PI / 2; padRing.position.y = 0.05; pg.add(padRing);
    var pylonGeo = new THREE.LatheGeometry([
      new THREE.Vector2(0.28, 0), new THREE.Vector2(0.22, 0.12), new THREE.Vector2(0.17, 0.5), new THREE.Vector2(0.2, 1.3), new THREE.Vector2(0.14, 2.2), new THREE.Vector2(0.2, 2.45), new THREE.Vector2(0.1, 2.55)
    ], 8);
    [-1.35, 1.35].forEach(function (sx) {
      var py = new THREE.Mesh(pylonGeo, T.mat("bossIron")); py.position.x = sx; pg.add(py);
      var gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), portalMat); gem.position.set(sx, 2.85, 0); pg.add(gem);
    });
    var arc = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([
      new THREE.Vector3(-1.35, 2.7, 0), new THREE.Vector3(-0.62, 3.35, 0), new THREE.Vector3(0.62, 3.35, 0), new THREE.Vector3(1.35, 2.7, 0)
    ]), 12, 0.09, 6, false), portalMat); pg.add(arc);
    var ray = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 1.12, 3.3, 14, 1, true), portalMat);
    ray.position.y = 1.68; ray.material = portalMat; ray.material.side = THREE.DoubleSide; ray.material.transparent = true; ray.material.opacity = 0.22; ray.material.depthWrite = false; pg.add(ray);
    T.mergeRigid(pg);
    var portalSprite = T.sprite(0xffffff, 4.6, 0.35); portalSprite.position.y = 1.5; portalSprite.material.userData = { owned: true }; ownedMats.push(portalSprite.material); pg.add(portalSprite);
    group.add(pg);
    var portalOpen = false;
    function setPortal(open) {
      portalOpen = !!open;
      portalMat.color.setHex(open ? 0xffffff : 0x4a4542);
      T.setEmissive(portalMat, open ? pal.accentB : 0x4a1f12);
      portalMat.emissiveIntensity = open ? 1.9 : 0.55;
      portalMat.opacity = open ? 1 : 0.55; portalMat.transparent = true;
      ray.material.opacity = open ? 0.22 : 0.06;
      portalSprite.material.color.setHex(open ? pal.accentB : 0x8a3a22);
      portalSprite.material.opacity = open ? 0.55 : 0.25;
    }
    setPortal(false);

    /* ---------- teleporter pads ---------- */
    var teleList = [], telePads = [];
    (def.teleporters || []).forEach(function (tp, ti) {
      function makePad(cell, ph) {
        var ctr = cellCenter(cell.c, cell.r);
        var g = new THREE.Group(); g.position.set(ctr.x, 0, ctr.z);
        var pm2 = T.std({ color: 0x63e6ff, emissive: 0x63e6ff, emissiveIntensity: 1.8, roughness: 0.4, metalness: 0.3 }); pm2.userData = { owned: true }; ownedMats.push(pm2);
        var ring = new THREE.Mesh(new THREE.TorusGeometry(0.92, 0.09, 6, 20), pm2); ring.rotation.x = Math.PI / 2; ring.position.y = 0.07; g.add(ring);
        var disc = new THREE.Mesh(new THREE.CircleGeometry(0.86, 20), pm2); disc.rotation.x = -Math.PI / 2; disc.position.y = 0.045; g.add(disc);
        var sp = T.sprite(0x63e6ff, 3.0, 0.35); sp.position.y = 0.9; sp.material.userData = { owned: true }; ownedMats.push(sp.material); g.add(sp);
        group.add(g);
        var pad = { x: ctr.x, z: ctr.z, mat: pm2, sprite: sp, phase: ph };
        telePads.push(pad); return pad;
      }
      var pa = makePad(tp.a, ti * 1.3), pb = makePad(tp.b, ti * 1.3 + 0.8);
      teleList.push({ a: pa, b: pb });
    });
    function teleporterAt(x, z) {
      for (var i = 0; i < teleList.length; i++) {
        var t = teleList[i];
        if (Math.hypot(x - t.a.x, z - t.a.z) < 0.95) return { from: t.a, to: t.b, index: i };
        if (Math.hypot(x - t.b.x, z - t.b.z) < 0.95) return { from: t.b, to: t.a, index: i };
      }
      return null;
    }
    function onTelePad(x, z) {
      for (var i = 0; i < teleList.length; i++) {
        var t = teleList[i];
        if (Math.hypot(x - t.a.x, z - t.a.z) < 1.2 || Math.hypot(x - t.b.x, z - t.b.z) < 1.2) return true;
      }
      return false;
    }

    /* ---------- jump pads: cyan chevron plates that launch you up and forward ---------- */
    var jumpList = [];
    (def.jumpPads || []).forEach(function (jp, ji) {
      var jctr = cellCenter(jp.c, jp.r);
      var jg = new THREE.Group(); jg.position.set(jctr.x, 0, jctr.z);
      var jm = T.std({ color: 0x63e6ff, emissive: 0x4ad0ff, emissiveIntensity: 1.9, roughness: 0.35, metalness: 0.35 }); jm.userData = { owned: true }; ownedMats.push(jm);
      var jring = new THREE.Mesh(new THREE.TorusGeometry(0.82, 0.09, 6, 20), jm); jring.rotation.x = Math.PI / 2; jring.position.y = 0.07; jg.add(jring);
      var jdisc = new THREE.Mesh(new THREE.CircleGeometry(0.7, 18), jm); jdisc.rotation.x = -Math.PI / 2; jdisc.position.y = 0.045; jg.add(jdisc);
      for (var jk = 0; jk < 2; jk++) {
        var jch = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.4, 3), jm); jch.rotation.x = Math.PI / 2; jch.position.set(0, 0.09, -0.2 + jk * 0.38); jch.scale.set(1.35, 1, 0.22); jg.add(jch);
      }
      var jsp = T.sprite(0x63e6ff, 2.6, 0.32); jsp.position.y = 0.8; jsp.material.userData = { owned: true }; ownedMats.push(jsp.material); jg.add(jsp);
      group.add(jg);
      jumpList.push({ x: jctr.x, z: jctr.z, c: jp.c, r: jp.r, power: jp.power || 10, push: jp.push || 5, mat: jm, sprite: jsp, phase: ji * 1.1, kick: 0 });
    });
    function jumpPadAt(x, z) {
      for (var i = 0; i < jumpList.length; i++) { var j = jumpList[i]; if (Math.hypot(x - j.x, z - j.z) < 0.86) return j; }
      return null;
    }

    /* ---------- secret exit pad ---------- */
    var secretExit = null;
    if (def.secretExit) {
      var sx = cellCenter(def.secretExit.c, def.secretExit.r);
      var sg = new THREE.Group(); sg.position.set(sx.x, 0, sx.z);
      var sm = T.std({ color: 0xffd166, emissive: 0xffb43a, emissiveIntensity: 2.0, roughness: 0.3, metalness: 0.4 }); sm.userData = { owned: true }; ownedMats.push(sm);
      var sring = new THREE.Mesh(new THREE.TorusGeometry(0.9, 0.1, 6, 20), sm); sring.rotation.x = Math.PI / 2; sring.position.y = 0.08; sg.add(sring);
      var sdisc = new THREE.Mesh(new THREE.CircleGeometry(0.8, 20), sm); sdisc.rotation.x = -Math.PI / 2; sdisc.position.y = 0.05; sg.add(sdisc);
      var ssp = T.sprite(0xffd166, 3.2, 0.4); ssp.position.y = 1.0; ssp.material.userData = { owned: true }; ownedMats.push(ssp.material); sg.add(ssp);
      group.add(sg);
      secretExit = { x: sx.x, z: sx.z, mat: sm, sprite: ssp };
    }

    /* ---------- piston crushers ---------- */
    var crushers = [];
    (def.crushers || []).forEach(function (cr, ci) {
      var minC = 1e9, maxC = -1e9, minR = 1e9, maxR = -1e9;
      cr.cells.forEach(function (cell) { if (cell[0] < minC) minC = cell[0]; if (cell[0] > maxC) maxC = cell[0]; if (cell[1] < minR) minR = cell[1]; if (cell[1] > maxR) maxR = cell[1]; });
      var wx0 = (minC - cols / 2) * CELL, wz0 = (minR - rows / 2) * CELL;
      var cw = (maxC - minC + 1) * CELL, cd = (maxR - minR + 1) * CELL;
      var cg2 = new THREE.Group(); cg2.position.set(wx0 + cw / 2, 4.25, wz0 + cd / 2);
      var slab = new THREE.Mesh(new THREE.BoxGeometry(cw - 0.04, 0.86, cd - 0.04), mats.darkIron); slab.position.y = 0.72; cg2.add(slab);
      var teeth = new THREE.Mesh(new THREE.BoxGeometry(cw - 0.55, 0.3, cd - 0.55), T.mat("hazard")); teeth.position.y = 0.15; cg2.add(teeth);
      group.add(cg2);
      crushers.push({ minX: wx0 + 0.1, maxX: wx0 + cw - 0.1, minZ: wz0 + 0.1, maxZ: wz0 + cd - 0.1, group: cg2, bottom: 4.25, low: 1.16, high: 4.25, phase: (cr.phase || 0) + ci * 0.9, movingDown: false });
    });
    function crusherAt(x, z) {
      for (var i = 0; i < crushers.length; i++) { var c = crushers[i]; if (x >= c.minX && x <= c.maxX && z >= c.minZ && z <= c.maxZ) return c; }
      return null;
    }

    /* ---------- return API ---------- */
    var secretAreas = def.secretAreas || [];
    var level = {
      index: index, def: def, name: def.name, tag: def.tag, objective: def.objective, theme: def.theme,
      cols: cols, rows: rows, grid: grid, group: group, blockers: blockers, lights: lights, pools: pools, barrels: levelBarrels, portal: { group: pg, setOpen: setPortal },
      exitOpen: false, time: 0,
      isFloorCell: isFloorCell, isRawFloorCell: rawFloor, cellCenter: cellCenter, edgeToWorld: edgeToWorld,
      doors: doorList, secretsTotal: def.secretsTotal || 0, keyList: (def.keyList || []).slice(), secretAreas: secretAreas,
      teleporters: teleList, telePads: telePads, teleporterAt: teleporterAt, onTelePad: onTelePad, jumpPads: jumpList, jumpPadAt: jumpPadAt, secretExitPad: secretExit, crushers: crushers, crusherAt: crusherAt,
      doorAtCell: function (c, r) { return doorAt[c + "," + r] || null; },
      tryOpenAt: tryOpenAt,
      openAllDoors: function () { for (var di = 0; di < doorList.length; di++) openDoor(doorList[di]); },
      isHazardAt: function (x, z) { var cc = Math.floor(x / CELL + cols / 2), rr = Math.floor(z / CELL + rows / 2); return cc >= 0 && rr >= 0 && cc < cols && rr < rows && grid[rr * cols + cc] === 3; },
      hazardName: def.hazardName || "toxic",
      worldToCell: function (x, z) { return { c: Math.floor(x / CELL + cols / 2), r: Math.floor(z / CELL + rows / 2) }; },
      cellAt: function (x, z) { var cc = Math.floor(x / CELL + cols / 2), rr = Math.floor(z / CELL + rows / 2); return { c: cc, r: rr, tag: isFloorCell(cc, rr) ? grid[rr * cols + cc] : 0 }; },
      isSolid: function (x, z) { var cc = Math.floor(x / CELL + cols / 2), rr = Math.floor(z / CELL + rows / 2); return !isFloorCell(cc, rr); },
      startPos: cellCenter(def.start.c, def.start.r), startYaw: def.start.yaw,
      exitPos: { x: ex.x, z: ex.z },
      setExitOpen: function (open) { level.exitOpen = !!open; setPortal(!!open); },
      dispose: function () {
        if (group.parent) group.parent.remove(group);
        group.traverse(function (o) {
          if (o.geometry) o.geometry.dispose();
          if (o.material && o.material.userData && o.material.userData.owned) { if (o.material.map && o.material.userData.disposeMap) o.material.map.dispose(); o.material.dispose(); }
        });
        for (var i = 0; i < ownedMats.length; i++) if (!ownedMats[i].disposed) { ownedMats[i].dispose(); ownedMats[i].disposed = true; }
        for (var di = 0; di < ownedDoorMats.length; di++) if (!ownedDoorMats[di].disposed) { ownedDoorMats[di].dispose(); ownedDoorMats[di].disposed = true; }
      }
    };
    scene.add(group); setPortal(false);
    return level;
  };

  L.update = function (level, dt) {
    if (!level) return;
    level.time += dt;
    var t = level.time;
    // scroll flowing surfaces
    var lava = T.get("lava"), toxic = T.get("toxic"), energy = T.get("energy"), rune = T.get("runeGlow"), hazardTex = null;
    var frost = T.get("frost");
    if (frost) { frost.offset.x = (t * 0.02) % 1; frost.offset.y = (t * 0.03) % 1; }
    if (lava) { lava.offset.x = (t * 0.035) % 1; lava.offset.y = (t * 0.05) % 1; }
    if (toxic) { toxic.offset.x = (t * 0.04) % 1; toxic.offset.y = (t * 0.022) % 1; }
    if (energy) { energy.offset.x = (t * 0.16) % 1; energy.offset.y = (t * 0.11) % 1; }
    if (rune) { rune.offset.y = (-t * 0.06) % 1; }
    for (var di = 0; di < level.doors.length; di++) {
      var d = level.doors[di];
      if (!d.open) continue;
      if (d.openT < 1) {
        d.openT = Math.min(1, d.openT + dt * 2.9);
        var e = d.openT * d.openT * (3 - 2 * d.openT);
        d.panel.position.y = e * 4.3;
      }
    }
    for (var i = 0; i < level.lights.length; i++) {
      var l = level.lights[i], fl = 1 + l.flicker * (Math.sin(t * 9.1 + l.phase) * 0.55 + Math.sin(t * 21.7 + l.phase * 2.1) * 0.3 + Math.sin(t * 3.3 + l.phase) * 0.15);
      l.light.intensity = l.base * fl;
    }
    for (var pi = 0; pi < level.pools.length; pi++) {
      var pl = level.pools[pi];
      pl.mat.opacity = pl.base * (0.88 + 0.12 * Math.sin(t * 4.7 + pl.phase));
    }
    /* piston ceilings: hold high, slam down, grind, rise slowly */
    for (var ci2 = 0; ci2 < (level.crushers || []).length; ci2++) {
      var cr2 = level.crushers[ci2];
      var cyc = (t + cr2.phase) % 3.4, u = 0, down = false;
      if (cyc < 1.55) { u = 0; }
      else if (cyc < 2.05) { var kc = (cyc - 1.55) / 0.5; u = kc * kc; down = true; }
      else if (cyc < 2.45) { u = 1; }
      else { var kr = (cyc - 2.45) / 0.95; u = 1 - (kr * kr * (3 - 2 * kr)); }
      cr2.bottom = cr2.high + (cr2.low - cr2.high) * u;
      cr2.group.position.y = cr2.bottom;
      cr2.movingDown = down;
    }
    for (var ti2 = 0; ti2 < (level.telePads || []).length; ti2++) {
      var pd = level.telePads[ti2], pp = 0.5 + 0.5 * Math.sin(t * 5 + pd.phase);
      pd.mat.emissiveIntensity = 1.2 + 0.9 * pp;
      if (pd.sprite && pd.sprite.material) pd.sprite.material.opacity = 0.22 + 0.22 * pp;
    }
    if (level.secretExitPad) {
      var se = level.secretExitPad, sp2 = 0.5 + 0.5 * Math.sin(t * 4.2);
      se.mat.emissiveIntensity = 1.5 + 0.8 * sp2;
      if (se.sprite && se.sprite.material) se.sprite.material.opacity = 0.28 + 0.2 * sp2;
    }
    for (var jpi = 0; jpi < (level.jumpPads || []).length; jpi++) {
      var jpd = level.jumpPads[jpi], jpPulse = 0.5 + 0.5 * Math.sin(t * 6 + jpd.phase);
      jpd.kick = Math.max(0, (jpd.kick || 0) - dt * 2.6);
      jpd.mat.emissiveIntensity = 1.4 + 1.0 * jpPulse + jpd.kick * 2.2;
      if (jpd.sprite && jpd.sprite.material) jpd.sprite.material.opacity = 0.2 + 0.2 * jpPulse + jpd.kick * 0.4;
    }
  };
})();
