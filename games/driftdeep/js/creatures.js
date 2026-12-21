/* Driftdeep — original reef wildlife: Sunfin schools, Mantle Rays, Lantern
   Jellies, Reef Skitters and the Duskjaw predator. Models are built from
   lofted and faceted multi-part geometry in code; ambient species animate here
   and Duskjaw behaviour is driven by the game loop. */
(function () {
  "use strict";
  var DW = window.DDWorld;
  var T = window.THREE;
  var U = DW.U, G = DW.GEO;
  var clamp = U.clamp, lerp = U.lerp, smoothstep = U.smoothstep, rng = U.rng, lin = U.lin, mixc = U.mixc, mulc = U.mulc, TAU = U.TAU, PI = U.PI;
  var floorY = DW.floorY;
  var _v1 = new T.Vector3(), _v2 = new T.Vector3();

  function ringXY(rx, ry, z, sides, cx, cy) {
    var row = [], i;
    cx = cx || 0; cy = cy || 0;
    for (i = 0; i < sides; i++) { var a = i / sides * TAU; row.push([cx + Math.cos(a) * rx, cy + Math.sin(a) * ry, z]); }
    return row;
  }

  /* ================================================================ Sunfin */
  function sunfinGeometry() {
    var L = DW.LOW_SPEC;
    var body = G.loftRings(L ? [
      ringXY(0.012, 0.03, -0.38, 6, 0, 0.01), ringXY(0.075, 0.12, -0.22, 6, 0, 0.01),
      ringXY(0.105, 0.17, -0.02, 6, 0, 0), ringXY(0.07, 0.12, 0.16, 6, 0, 0),
      ringXY(0.018, 0.04, 0.32, 6, 0, 0)
    ] : [
      ringXY(0.012, 0.03, -0.38, 8, 0, 0.01), ringXY(0.07, 0.11, -0.24, 8, 0, 0.01),
      ringXY(0.105, 0.17, -0.05, 8, 0, 0), ringXY(0.085, 0.145, 0.13, 8, 0, 0),
      ringXY(0.045, 0.08, 0.26, 8, 0, 0), ringXY(0.018, 0.04, 0.32, 8, 0, 0)
    ], function (ri, ki, p) {
      var t = clamp((p[1] + 0.17) / 0.34, 0, 1);
      if (t > 0.55) return mixc(lin(0xff9e3d), lin(0xffd35c), (t - 0.55) / 0.45);
      if (t > 0.28) return lin(0xffe27a);
      return lin(0xfff1cf);
    }, { closed: true, capStart: true, capEnd: true });
    var fins = new G.GeoBuilder();
    var c1 = lin(0xffc247), c2 = lin(0xff8a3a), c3 = lin(0xfff0c2);
    /* tail fin */
    var t0 = [0, 0, 0.27], t1 = [0, 0.24, 0.62], t2 = [0, 0.04, 0.5], t3 = [0, -0.2, 0.58];
    fins.triC(t0, t2, t1, c2, c1, c1);
    fins.triC(t0, t3, t2, c2, c2, c1);
    /* dorsal fin */
    var d0 = [0, 0.13, -0.12], d1 = [0, 0.29, 0.14], d2 = [0, 0.1, 0.2];
    fins.triC(d0, d1, d2, c2, c1, c2);
    /* little pelvic fins */
    fins.triC([0.06, -0.08, 0.02], [0.24, -0.22, 0.18], [0.02, -0.1, 0.18], c1, c2, c3);
    fins.triC([-0.06, -0.08, 0.02], [-0.24, -0.22, 0.18], [-0.02, -0.1, 0.18], c1, c2, c3);
    /* eyes */
    fins.addBlob(-0.062, 0.035, -0.27, 0.024, 0.028, 0.02, lin(0x15151d), lin(0x24242f), 5, 3);
    fins.addBlob(0.062, 0.035, -0.27, 0.024, 0.028, 0.02, lin(0x15151d), lin(0x24242f), 5, 3);
    fins.addBlob(-0.066, 0.045, -0.285, 0.008, 0.009, 0.007, lin(0xffffff), lin(0xd8f6ff), 4, 2);
    fins.addBlob(0.066, 0.045, -0.285, 0.008, 0.009, 0.007, lin(0xffffff), lin(0xd8f6ff), 4, 2);
    return G.mergeAll([body, fins.geo()]);
  }

  function buildSunfins(scene) {
    var geo = sunfinGeometry();
    var mat = DW.smat({ vertexColors: true, roughness: 0.36, metalness: 0.22, side: T.DoubleSide, emissive: new T.Color(0x6b3606), emissiveIntensity: 0.55 });
    var defs = [
      { ax: 3.2, ay: -5.0, az: 1.8, rx: 7.6, rz: 5.0, speed: 0.33, phase: 0.55, n: 18, spread: 2.3 },
      { ax: -9.5, ay: -5.2, az: -6.0, rx: 8.8, rz: 5.8, speed: -0.26, phase: 2.2, n: 16, spread: 2.5 },
      { ax: -27, ay: -7.1, az: -13, rx: 7.5, rz: 6.5, speed: 0.24, phase: 4.1, n: 14, spread: 2.2 },
      { ax: -39, ay: -3.8, az: -33, rx: 6.5, rz: 5.0, speed: 0.3, phase: 1.4, n: 12, spread: 2.0 },
      { ax: 150, ay: -5.2, az: 20, rx: 10.5, rz: 8.0, speed: 0.27, phase: 5.3, n: 16, spread: 2.4 },
      { ax: -20, ay: -5.6, az: -160, rx: 9.5, rz: 7.5, speed: -0.22, phase: 3.1, n: 14, spread: 2.2 },
      { ax: 42, ay: -90, az: 165, rx: 8.5, rz: 6.5, speed: 0.21, phase: 1.2, n: 12, spread: 2.0 }
    ];
    var schools = [];
    function schoolCenter(def, t, out) {
      var ph = t * def.speed + def.phase;
      out.set(def.ax + Math.cos(ph) * def.rx, def.ay + Math.sin(t * 0.43 + def.phase) * 0.85, def.az + Math.sin(ph * 1.08) * def.rz);
      return out;
    }
    var c1 = new T.Vector3(), c2 = new T.Vector3(), p1 = new T.Vector3(), p2 = new T.Vector3();
    defs.forEach(function (def, si) {
      var R = rng(880 + si * 37), fish = [], n = DW.LOW_SPEC ? Math.max(8, Math.round(def.n * 0.65)) : def.n;
      for (var i = 0; i < n; i++) {
        fish.push({
          or: 0.35 + Math.sqrt(R()) * def.spread, oa: R() * TAU, os: 0.55 + R() * 0.8,
          oy: (R() - 0.5) * 1.5, scale: 0.85 + R() * 0.55, phase: R() * TAU, wob: 0.25 + R() * 0.4
        });
      }
      var mesh = new T.InstancedMesh(geo, mat, n);
      mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
      mesh.frustumCulled = false;
      scene.add(mesh);
      schools.push({ def: def, mesh: mesh, fish: fish, pos: new T.Vector3(), phase: def.phase, species: "sunfin", scareT: 0, scareX: 0, scareZ: 0 });
    });
    function fishPos(school, f, t, out, ctr) {
      var cc = ctr || schoolCenter(school.def, t, c1);
      var a = t * f.os * school.def.speed * 3.2 + f.oa;
      var dx = Math.cos(a) * f.or, dz = Math.sin(a) * f.or * 0.82;
      /* fish orbit in a loose cloud around the moving school centre */
      out.set(cc.x + dx, cc.y + f.oy + Math.sin(t * 1.6 + f.phase) * f.wob, cc.z + dz);
      return out;
    }
    function update(time, dt) {
      var dummy = new T.Object3D();
      var step = dt == null ? 0.016 : dt;
      for (var s = 0; s < schools.length; s++) {
        var sc = schools[s];
        schoolCenter(sc.def, time, sc.pos);
        if (sc.scareT > 0) {
          sc.scareT = Math.max(0, sc.scareT - step);
          var k = Math.min(1, sc.scareT / 0.7) * 6.0;
          c1.set(sc.pos.x + sc.scareX * k, sc.pos.y + k * 0.5, sc.pos.z + sc.scareZ * k);
        } else c1.copy(sc.pos);
        for (var i = 0; i < sc.fish.length; i++) {
          var f = sc.fish[i];
          fishPos(sc, f, time, p1, c1); fishPos(sc, f, time + 0.07, p2, c1);
          var vx = p2.x - p1.x, vy = p2.y - p1.y, vz = p2.z - p1.z;
          var hl = Math.hypot(vx, vz) || 1;
          dummy.position.copy(p1);
          dummy.rotation.set(Math.atan2(vy, hl) * 0.7, Math.atan2(-vx, -vz), Math.sin(time * 2 + f.phase) * 0.14, "YXZ");
          dummy.scale.setScalar(f.scale);
          dummy.updateMatrix();
          sc.mesh.setMatrixAt(i, dummy.matrix);
        }
        sc.mesh.instanceMatrix.needsUpdate = true;
      }
    }
    function scatter(school, fromX, fromZ, time) {
      var dx = school.pos.x - fromX, dz = school.pos.z - fromZ, dl = Math.hypot(dx, dz) || 1;
      school.scareX = dx / dl; school.scareZ = dz / dl; school.scareT = 2.4;
    }
    /* Slash near a school to catch one Sunfin; returns the school index or -1. */
    function catchAt(px, pz, fx, fz, range) {
      var best = -1, bestScore = 1e9, want = range || 10.5;
      for (var s = 0; s < schools.length; s++) {
        var sc = schools[s], dx = sc.pos.x - px, dz = sc.pos.z - pz, d = Math.hypot(dx, dz);
        if (d > want || d < 0.01) continue;
        var dot = (dx * fx + dz * fz) / d;
        if (dot < 0.55) continue;
        var score = d - dot * 3;
        if (score < bestScore) { bestScore = score; best = s; }
      }
      if (best >= 0) { scatter(schools[best], px, pz); return best; }
      return -1;
    }
    function scareAll(fromX, fromZ) {
      for (var s = 0; s < schools.length; s++) if (Math.hypot(schools[s].pos.x - fromX, schools[s].pos.z - fromZ) < 22) scatter(schools[s], fromX, fromZ);
    }
    return { list: schools, update: update, catchAt: catchAt, scareAll: scareAll };
  }

  /* ================================================================ Mantle Ray */
  function rayBodyGeometry() {
    var zs = [-1.65, -1.35, -0.85, -0.2, 0.5, 1.1, 1.55];
    var rxs = [0.08, 0.42, 0.72, 0.82, 0.64, 0.38, 0.14], rys = [0.04, 0.16, 0.26, 0.3, 0.24, 0.15, 0.06];
    var cTop = lin(0x2c4db5), cTop2 = lin(0x4a57ca), cBelly = lin(0x8fb2c6), cEdge = lin(0x35c9dd);
    var rings = zs.map(function (z, i) { return ringXY(rxs[i], rys[i], z, 12, 0, 0); });
    var body = G.loftRings(rings, function (ri, ki, p) {
      var t = clamp((p[1] + 0.3) / 0.6, 0, 1);
      if (t > 0.55) return mixc(cTop, cTop2, hashish(p.z, p.x));
      if (t > 0.36) return mixc(cEdge, cTop, (t - 0.36) / 0.19);
      if (t > 0.2) return cEdge;
      return mixc(cBelly, cEdge, t / 0.2 * 0.55);
    }, { closed: true, capStart: true, capEnd: true });
    var gb = new G.GeoBuilder();
    /* cephalic fins */
    gb.triC([-0.1, 0, -1.62], [0.05, 0.02, -1.58], [-0.55, -0.02, -2.2], cTop, cEdge, cTop2);
    gb.triC([0.1, 0, -1.62], [-0.05, 0.02, -1.58], [0.55, -0.02, -2.2], cTop, cEdge, cTop2);
    gb.triC([-0.5, -0.03, -2.14], [-0.05, 0.02, -1.6], [-0.12, 0, -1.64], cEdge, cTop, cTop2);
    gb.triC([0.5, -0.03, -2.14], [0.05, 0.02, -1.6], [0.12, 0, -1.64], cEdge, cTop, cTop2);
    /* dorsal ridge */
    gb.triC([0, 0.29, -0.5], [0, 0.5, 0.1], [0, 0.28, 0.5], cTop2, cEdge, cTop);
    gb.triC([0, 0.29, -0.5], [0, 0.28, 0.5], [0, 0.25, -0.05], cTop, cTop2, cTop2);
    return G.mergeAll([body, gb.geo()]);
  }
  function hashish(a, b) { return U.hash2(Math.floor((a + 2) * 37), Math.floor((b + 2) * 41)) * 0.9; }

  function rayWingGeometry(sign) {
    var cTop = lin(0x2c4db5), cTop2 = lin(0x4c58cc), cBelly = lin(0x8fb2c6), cEdge = lin(0x36cadd), cTip = lin(0x7c5fe6);
    var rings = [], steps = 8, sides = 10;
    for (var s = 0; s <= steps; s++) {
      var u = s / steps;
      var x = sign * (0.28 + u * 2.95);
      var chord = lerp(1.72, 0.2, Math.pow(u, 0.72));
      var zc = 0.22 + 1.35 * Math.pow(u, 1.42);
      var thick = lerp(0.21, 0.035, u);
      var cy = 0.03 - 0.22 * u * u;
      var row = [];
      for (var k = 0; k < sides; k++) {
        var a = k / sides * TAU;
        row.push([x, cy + Math.sin(a) * thick / 2, zc + Math.cos(a) * chord / 2]);
      }
      rings.push(row);
    }
    return G.loftRings(rings, function (ri, ki, p) {
      var u = ri / steps, a = ki / sides * TAU, sy = Math.sin(a);
      var top = mixc(mixc(cTop, cTop2, u), cTip, smoothstep(0.55, 1, u) * 0.75);
      if (sy > 0.32) return top;
      if (sy < -0.32) {
        /* pale belly with darker mottled spots so the ray never reads as a flat white blade */
        var spot = hashish(p.z * 1.7, p.x * 1.3);
        return mixc(mixc(cBelly, lin(0x4f7f9e), spot * 0.6), cEdge, smoothstep(0.4, 1, u) * 0.75);
      }
      return mixc(cEdge, top, 0.35);
    }, { closed: true, capStart: true, capEnd: true });
  }
  function rayTailGeometry() {
    var rings = [], zs = [0, 0.6, 1.3, 2.0, 2.7, 3.25], rs = [0.11, 0.085, 0.06, 0.042, 0.025, 0.008], ry = [0.075, 0.055, 0.04, 0.028, 0.017, 0.006];
    for (var i = 0; i < zs.length; i++) rings.push(ringXY(rs[i], ry[i], zs[i], 7, 0, 0));
    return G.loftRings(rings, function (ri) { return mixc(lin(0x2f4db8), lin(0x3ed0df), smoothstep(0.45, 1, ri / (zs.length - 1)) * 0.8); }, { closed: true, capStart: true, capEnd: true });
  }

  function buildRays(scene, env) {
    var bodyGeo = rayBodyGeometry(), wingR = rayWingGeometry(1), wingL = rayWingGeometry(-1), tailGeo = rayTailGeometry();
    var lastBub = -10, bubIdx = 0;
    var mat = DW.smat({ vertexColors: true, roughness: 0.48, metalness: 0.12, side: T.DoubleSide, emissive: new T.Color(0x0b1540), emissiveIntensity: 0.6 });
    var defs = [
      { cx: 8.5, cy: -4.4, cz: -2.5, rx: 13.5, rz: 8.5, speed: 0.16, phase: 0.35, scale: 0.86, bob: 1.0 },
      { cx: -24, cy: -8.0, cz: -14, rx: 16, rz: 13, speed: -0.13, phase: 2.65, scale: 0.84, bob: 1.25 },
      { cx: 150, cy: -3.8, cz: 20, rx: 13, rz: 9, speed: -0.15, phase: 4.0, scale: 0.78, bob: 0.85 },
      { cx: -150, cy: -52, cz: -80, rx: 14, rz: 10, speed: 0.14, phase: 1.4, scale: 1.05, bob: 1.1 }
    ];
    var rays = [];
    defs.forEach(function (def, i) {
      var group = new T.Group();
      var body = new T.Mesh(bodyGeo, mat); body.castShadow = false; group.add(body);
      var wl = new T.Mesh(wingL, mat), wr = new T.Mesh(wingR, mat); group.add(wl); group.add(wr);
      var tail = new T.Mesh(tailGeo, mat); tail.position.z = 1.45; group.add(tail);
      group.scale.setScalar(def.scale);
      group.rotation.order = "YXZ";
      scene.add(group);
      rays.push({ def: def, group: group, wingL: wl, wingR: wr, body: body, tail: tail, pos: new T.Vector3(), phase: def.phase, species: "ray" });
    });
    function update(time) {
      for (var i = 0; i < rays.length; i++) {
        var r = rays[i], d = r.def;
        var a = time * d.speed + d.phase;
        var x = d.cx + Math.cos(a) * d.rx, z = d.cz + Math.sin(a) * d.rz;
        var y = d.cy + Math.sin(time * 0.33 + d.phase) * d.bob;
        var tx = -Math.sin(a) * d.rx * d.speed, tz = Math.cos(a) * d.rz * d.speed;
        var ty = Math.cos(time * 0.33 + d.phase) * 0.33 * d.bob;
        var hl = Math.hypot(tx, tz) || 1;
        r.group.position.set(x, y, z);
        r.group.rotation.y = Math.atan2(-tx, -tz);
        r.group.rotation.x = Math.atan2(ty, hl) * 1.6;
        r.group.rotation.z = -Math.sin(a) * 0.16;
        r.pos.set(x, y, z);
        var flap = Math.sin(time * 1.55 + d.phase * 1.7) * 0.34 + 0.04;
        r.wingR.rotation.z = flap; r.wingL.rotation.z = -flap;
        var sweep = Math.sin(time * 1.55 + d.phase * 1.7 - 0.6) * 0.1;
        r.wingR.rotation.x = sweep; r.wingL.rotation.x = sweep;
        r.tail.rotation.y = Math.sin(time * 2.2 + d.phase) * 0.2;
        r.body.position.y = Math.sin(time * 1.55 + d.phase * 1.7 + 0.8) * 0.06;
      }
      /* a lazy trail of bubbles behind the gliders */
      if (env && env.bubbles && time - lastBub > 0.42 && rays.length) {
        lastBub = time; var rb = rays[bubIdx++ % rays.length];
        env.bubbles.emit(rb.pos.x + (Math.random() - 0.5) * 0.7, rb.pos.y + 0.25, rb.pos.z + (Math.random() - 0.5) * 0.7, {
          vx: (Math.random() - 0.5) * 0.3, vz: (Math.random() - 0.5) * 0.3, vy: 0.45 + Math.random() * 0.35,
          size: 0.06 + Math.random() * 0.07, life: 1.9 + Math.random() * 0.8, alpha: 0.55, rise: 1.0, wob: 0.22, color: [0.74, 0.96, 1.0]
        });
      }
    }
    return { list: rays, update: update };
  }

  /* ================================================================ Lantern Jelly */
  function jellyBellGeometry() {
    var prof = [[-0.32, 0.6], [-0.2, 0.72], [0.0, 0.72], [0.2, 0.62], [0.38, 0.45], [0.52, 0.24], [0.59, 0.05]];
    var rings = prof.map(function (p) {
      var row = [], a;
      for (var k = 0; k < 14; k++) { a = k / 14 * TAU; row.push([Math.cos(a) * p[1], p[0], Math.sin(a) * p[1]]); }
      return row;
    });
    return G.loftRings(rings, function (ri, ki, p) {
      var t = clamp((p[1] + 0.32) / 0.91, 0, 1);
      var rim = lin(0xff7fd6), mid = lin(0x7fdcff), top = lin(0xf1fbff);
      if (t < 0.3) return mixc(rim, lin(0xa675ff), t / 0.3);
      if (t < 0.75) return mixc(lin(0xa675ff), mid, (t - 0.3) / 0.45);
      return mixc(mid, top, (t - 0.75) / 0.25);
    }, { closed: true, capStart: false, capEnd: true });
  }
  function jellyTentacleGeometry() {
    var gb = new G.GeoBuilder();
    var cTop = lin(0xe0fbff), cMid = lin(0x8fdcff), cTip = lin(0xc08aff);
    for (var k = 0; k < 6; k++) {
      var a = k / 6 * TAU, r0 = 0.38 + (k % 2) * 0.1, len = 1.3 + (k % 3) * 0.5;
      var pts = [], radii = [];
      for (var s = 0; s <= 4; s++) {
        var t = s / 4;
        pts.push([Math.cos(a) * r0 * (1 + t * 0.35) + Math.sin(t * 3 + k) * 0.16 * t, -0.18 - t * len, Math.sin(a) * r0 * (1 + t * 0.35) + Math.cos(t * 2.4 + k) * 0.15 * t]);
        radii.push(0.047 * (1 - t * 0.78) + 0.008);
      }
      gb.addTube(pts, radii, 4, cTop, cMid, cTip, false);
    }
    /* two longer frilled oral arms */
    for (var j = 0; j < 2; j++) {
      var aa = j * PI + 0.6;
      var pts2 = [[Math.cos(aa) * 0.1, -0.2, Math.sin(aa) * 0.1], [Math.cos(aa) * 0.24, -0.95, Math.sin(aa) * 0.24 + 0.12], [Math.cos(aa) * 0.05, -1.75, Math.sin(aa) * 0.05 - 0.1], [Math.cos(aa) * 0.28, -2.5, Math.sin(aa) * 0.28 + 0.14]];
      gb.addTube(pts2, [0.075, 0.065, 0.045, 0.012], 5, lin(0xcff6ff), lin(0x9fe0ff), lin(0xff9be0), false);
    }
    return gb.geo();
  }
  function buildJellies(scene, env) {
    var bellGeo = jellyBellGeometry(), tentGeo = jellyTentacleGeometry();
    var bellMat = new T.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.82, depthWrite: false, side: T.DoubleSide, toneMapped: false });
    var tentMat = new T.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.52, depthWrite: false, side: T.DoubleSide, toneMapped: false });
    var defs = [
      { ax: -13.2, ay: -5.3, az: -7.6, rx: 1.8, rz: 1.5, speed: 0.22, phase: 0.5, scale: 1.08 },
      { ax: -23.5, ay: -6.9, az: -17.2, rx: 2.0, rz: 1.6, speed: -0.2, phase: 2.3, scale: 0.94 },
      { ax: -29.5, ay: -6.1, az: -3.6, rx: 1.6, rz: 1.8, speed: 0.18, phase: 4.0, scale: 1.2 },
      { ax: 25.2, ay: -14.2, az: -47.5, rx: 2.2, rz: 2.0, speed: 0.17, phase: 1.2, scale: 1.25 }
    ];
    var list = [], jLastBub = -10;
    defs.forEach(function (d, i) {
      var group = new T.Group(); group.rotation.order = "YXZ";
      var bell = new T.Mesh(bellGeo, bellMat); bell.renderOrder = 2; group.add(bell);
      var tent = new T.Mesh(tentGeo, tentMat); tent.renderOrder = 2; group.add(tent);
      var haloMat = new T.SpriteMaterial({ map: env.texSoft, color: 0x86e9ff, transparent: true, opacity: 0.3, depthWrite: false, blending: T.AdditiveBlending, fog: true });
      var halo = new T.Sprite(haloMat); halo.scale.set(4.6, 4.6, 1); halo.position.y = 0.05; group.add(halo);
      group.scale.setScalar(d.scale);
      scene.add(group);
      list.push({ def: d, group: group, bell: bell, tent: tent, halo: halo, haloMat: haloMat, pos: new T.Vector3(), species: "jelly" });
    });
    function update(time) {
      for (var i = 0; i < list.length; i++) {
        var j = list[i], d = j.def, a = time * d.speed + d.phase;
        var x = d.ax + Math.cos(a) * d.rx, z = d.az + Math.sin(a) * d.rz, y = d.ay + Math.sin(time * 0.62 + d.phase) * 0.75;
        var pulse = Math.sin(time * 1.9 + d.phase);
        j.group.position.set(x, y, z);
        j.group.rotation.y = time * 0.1 + i;
        j.pos.set(x, y, z);
        j.bell.scale.set(1 + 0.11 * pulse, 1 - 0.09 * pulse, 1 + 0.11 * pulse);
        j.tent.scale.set(0.96 + 0.05 * pulse, 1 + 0.04 * -pulse, 0.96 + 0.05 * pulse);
        j.tent.rotation.x = Math.sin(time * 1.25 + d.phase) * 0.1;
        j.tent.rotation.z = Math.cos(time * 1.05 + d.phase) * 0.1;
        j.haloMat.opacity = 0.26 + 0.12 * (pulse * 0.5 + 0.5);
      }
      /* tiny bubbles drifting off the bells */
      if (env && env.bubbles && time - jLastBub > 0.55 && list.length) {
        jLastBub = time; var jb = list[Math.floor(time / 0.55) % list.length];
        env.bubbles.emit(jb.pos.x + (Math.random() - 0.5) * 0.8, jb.pos.y - 0.3, jb.pos.z + (Math.random() - 0.5) * 0.8, {
          vy: 0.5 + Math.random() * 0.4, size: 0.05 + Math.random() * 0.06, life: 1.8, alpha: 0.5, rise: 1.0, wob: 0.3, color: [0.8, 0.88, 1.0]
        });
      }
    }
    return { list: list, update: update };
  }

  /* ================================================================ Reef Skitter */
  function skitterGeometry() {
    var red = lin(0xff7a52), redD = lin(0xc9452f), cream = lin(0xffe4bd), dark = lin(0x4a2430), gold = lin(0xffc05e);
    var rings = [], zs = [-0.5, -0.34, -0.05, 0.26, 0.5], rx = [0.1, 0.3, 0.4, 0.3, 0.1], ry = [0.06, 0.15, 0.2, 0.15, 0.06];
    for (var i = 0; i < zs.length; i++) rings.push(ringXY(rx[i], ry[i], zs[i], 10, 0, 0));
    var body = [G.loftRings(rings, function (ri, ki, p) {
      var t = clamp((p[1] + 0.2) / 0.4, 0, 1);
      if (t > 0.55) return mixc(redD, red, (t - 0.55) / 0.45);
      if (t > 0.25) return red;
      return mixc(cream, red, t / 0.25);
    }, { closed: true, capStart: true, capEnd: true })];
    var gb = new G.GeoBuilder();
    /* bumps on the shell */
    for (var b = 0; b < 4; b++) gb.addBlob((b % 2 ? 0.14 : -0.14), 0.18, -0.24 + b * 0.16, 0.08, 0.06, 0.08, gold, redD, 5, 3);
    /* eye stalks */
    gb.addTube([[-0.16, 0.12, -0.36], [-0.2, 0.28, -0.44], [-0.22, 0.36, -0.45]], [0.045, 0.035, 0.03], 5, redD, red, cream, false);
    gb.addTube([[0.16, 0.12, -0.36], [0.2, 0.28, -0.44], [0.22, 0.36, -0.45]], [0.045, 0.035, 0.03], 5, redD, red, cream, false);
    gb.addBlob(-0.22, 0.4, -0.45, 0.055, 0.06, 0.055, lin(0x101820), lin(0x101820), 6, 3);
    gb.addBlob(0.22, 0.4, -0.45, 0.055, 0.06, 0.055, lin(0x101820), lin(0x101820), 6, 3);
    /* legs */
    for (var s = -1; s <= 1; s += 2) {
      for (var l = 0; l < 3; l++) {
        var lz = -0.2 + l * 0.2;
        gb.addTube([[s * 0.26, 0.0, lz], [s * 0.55, 0.08, lz + (l - 1) * 0.08], [s * 0.68, -0.24, lz + (l - 1) * 0.14]], [0.065, 0.05, 0.025], 5, redD, red, gold, true);
      }
    }
    body.push(gb.geo());
    return G.mergeAll(body);
  }
  function skitterClawGeometry() {
    var red = lin(0xff8a5a), redD = lin(0xc9452f), cream = lin(0xffe4bd), gold = lin(0xffc05e);
    var gb = new G.GeoBuilder();
    for (var s = -1; s <= 1; s += 2) {
      var bx = s * 0.26, by = 0.02, bz = -0.3;
      gb.addTube([[bx, by, bz], [s * 0.52, 0.05, bz - 0.24], [s * 0.5, 0.08, bz - 0.46]], [0.075, 0.085, 0.1], 6, redD, red, cream, false);
      gb.addBlob(s * 0.5, 0.08, bz - 0.52, 0.19, 0.12, 0.2, red, redD, 7, 4);
      gb.addTube([[s * 0.5, 0.1, bz - 0.62], [s * 0.58, 0.16, bz - 0.84], [s * 0.42, 0.12, bz - 0.95]], [0.07, 0.05, 0.015], 5, gold, cream, cream, true);
      gb.addTube([[s * 0.5, 0.02, bz - 0.62], [s * 0.36, -0.04, bz - 0.82], [s * 0.5, -0.02, bz - 0.92]], [0.06, 0.04, 0.012], 5, gold, cream, cream, true);
    }
    return gb.geo();
  }
  function buildSkitters(scene) {
    var bodyGeo = skitterGeometry(), clawGeo = skitterClawGeometry();
    var mat = DW.smat({ vertexColors: true, roughness: 0.5, metalness: 0.1, side: T.DoubleSide, emissive: new T.Color(0x351008), emissiveIntensity: 0.5 });
    var defs = [
      { ax: 2.8, az: 14.4, rx: 1.2, rz: 1.0, speed: 0.42, phase: 0.3, scale: 1.0 },
      { ax: -6.2, az: -3.8, rx: 1.7, rz: 1.3, speed: -0.34, phase: 1.8, scale: 1.12 },
      { ax: -29.5, az: -16.2, rx: 1.9, rz: 1.6, speed: 0.3, phase: 3.4, scale: 1.0 },
      { ax: 21.5, az: -31.0, rx: 1.6, rz: 1.4, speed: -0.36, phase: 4.7, scale: 0.9 }
    ];
    var list = [];
    defs.forEach(function (d, i) {
      var group = new T.Group(); group.rotation.order = "YXZ";
      var body = new T.Mesh(bodyGeo, mat); group.add(body);
      var claws = new T.Mesh(clawGeo, mat); group.add(claws);
      group.scale.setScalar(d.scale);
      scene.add(group);
      list.push({ def: d, group: group, body: body, claws: claws, pos: new T.Vector3(), species: "skitter" });
    });
    function update(time) {
      for (var i = 0; i < list.length; i++) {
        var s = list[i], d = s.def, a = time * d.speed + d.phase;
        var x = d.ax + Math.cos(a) * d.rx, z = d.az + Math.sin(a) * d.rz;
        var tx = -Math.sin(a) * d.rx * d.speed, tz = Math.cos(a) * d.rz * d.speed;
        var fy = floorY(x, z) + 0.24;
        s.group.position.set(x, fy + Math.abs(Math.sin(time * 6.5 + d.phase)) * 0.03, z);
        s.group.rotation.y = Math.atan2(-tx, -tz) + Math.sin(time * 1.1 + d.phase) * 0.16;
        s.group.rotation.z = Math.sin(time * 6.5 + d.phase) * 0.035;
        s.claws.rotation.x = -0.18 + Math.sin(time * 2.3 + d.phase) * 0.2;
        s.claws.rotation.y = Math.sin(time * 1.45 + d.phase) * 0.14;
        s.pos.set(x, fy + 0.25, z);
      }
    }
    return { list: list, update: update };
  }

  /* ================================================================ Duskjaw */
  function duskBodyGeometry() {
    var sides = 12;
    var zs = [-2.05, -1.75, -1.35, -0.75, 0, 0.75, 1.45, 2.0, 2.3];
    var rxs = [0.05, 0.28, 0.48, 0.6, 0.62, 0.52, 0.34, 0.16, 0.05];
    var rys = [0.04, 0.18, 0.34, 0.47, 0.5, 0.43, 0.3, 0.14, 0.04];
    var cys = [0.0, 0.0, 0.02, 0.04, 0.05, 0.04, 0.02, 0.0, 0.0];
    var rings = zs.map(function (z, i) { return ringXY(rxs[i], rys[i], z, sides, 0, cys[i]); });
    var topC = lin(0x202864), midC = lin(0x2d3a86), bellyC = lin(0xa393cc), edgeC = lin(0x1f6a8c);
    var body = G.loftRings(rings, function (ri, ki, p) {
      var sy = Math.sin(ki / sides * TAU);
      if (sy > 0.42) return mixc(topC, midC, hashish(p.z * 0.7, p.x));
      if (sy > -0.05) return mixc(edgeC, midC, smoothstep(-0.05, 0.42, sy));
      return mixc(bellyC, edgeC, smoothstep(-0.05, -0.6, sy));
    }, { closed: true, capStart: true, capEnd: true });
    var gb = new G.GeoBuilder();
    var finA = lin(0x262f78), finB = lin(0xd04b8c), finC = lin(0x1d6e92);
    /* dorsal sail */
    gb.triC([0, 0.45, -0.75], [0, 1.05, 0.1], [0, 0.42, 0.35], finA, finB, finA);
    gb.triC([0, 0.42, 0.35], [0, 1.05, 0.1], [0, 0.9, 0.72], finA, finB, finB);
    gb.triC([0, 0.9, 0.72], [0, 1.05, 0.1], [0, 0.3, 1.2], finB, finA, finA);
    gb.triC([0, 0.3, 1.2], [0, 1.05, 0.1], [0, 0.14, 1.9], finA, finA, finC);
    /* pectoral fins */
    gb.triC([-0.52, -0.06, -0.35], [-1.28, -0.36, 0.42], [-0.42, -0.12, 0.5], finA, finB, finC);
    gb.triC([0.52, -0.06, -0.35], [0.42, -0.12, 0.5], [1.28, -0.36, 0.42], finA, finC, finB);
    /* caudal fin */
    gb.triC([0, 0.04, 2.15], [0, 0.72, 3.02], [0, 0.05, 2.55], finA, finB, finB);
    gb.triC([0, 0.04, 2.15], [0, 0.05, 2.55], [0, -0.12, 2.95], finA, finB, finA);
    gb.triC([0, -0.04, 2.15], [0, -0.58, 2.86], [0, -0.04, 2.55], finA, finB, finB);
    return G.mergeAll([body, gb.geo()]);
  }
  function duskGlowGeometry() {
    var gb = new G.GeoBuilder();
    var amber = lin(0xffc35c), hot = lin(0xfff0b8), cyan = lin(0x62efff), pink = lin(0xff6fbd);
    /* eyes */
    gb.addBlob(-0.34, 0.17, -1.45, 0.085, 0.07, 0.1, hot, amber, 6, 3);
    gb.addBlob(0.34, 0.17, -1.45, 0.085, 0.07, 0.1, hot, amber, 6, 3);
    /* flank bioluminescent spots */
    var zs = [-0.95, -0.5, -0.05, 0.4, 0.85, 1.25];
    var rs = [0.51, 0.6, 0.62, 0.55, 0.45, 0.34];
    for (var i = 0; i < zs.length; i++) {
      var col = i % 2 === 0 ? cyan : pink;
      gb.addBlob(-rs[i] * 0.92, 0.06, zs[i], 0.055, 0.07, 0.12, hot, col, 5, 3);
      gb.addBlob(rs[i] * 0.92, 0.06, zs[i], 0.055, 0.07, 0.12, hot, col, 5, 3);
    }
    /* dorsal glow ridge */
    for (var k = 0; k < 4; k++) {
      var z = -0.6 + k * 0.42, y = 0.46 - k * 0.05;
      gb.addBlob(0, y + 0.02, z, 0.05, 0.03, 0.13, hot, amber, 5, 3);
    }
    return gb.geo();
  }
  function duskJawGeometry() {
    var rings = [], zs = [0, -0.32, -0.64, -0.92], rx = [0.36, 0.32, 0.23, 0.07], ry = [0.075, 0.07, 0.055, 0.03];
    for (var i = 0; i < zs.length; i++) rings.push(ringXY(rx[i], ry[i], zs[i], 8, 0, 0));
    var jaw = G.loftRings(rings, function (ri, ki, p) {
      var top = lin(0x8d7cc0), bot = lin(0x4b3c78);
      return p[1] > 0 ? top : bot;
    }, { closed: true, capStart: true, capEnd: true });
    var gb = new G.GeoBuilder();
    var ivory = lin(0xfff2d2);
    for (var t = 0; t < 3; t++) {
      var z = -0.27 - t * 0.2, wx = 0.19 - t * 0.04;
      gb.addTube([[-wx, 0.035, z], [-wx + 0.006, 0.18, z - 0.025]], [0.028, 0.006], 4, ivory, ivory, ivory, true);
      gb.addTube([[wx, 0.035, z], [wx - 0.006, 0.18, z - 0.025]], [0.028, 0.006], 4, ivory, ivory, ivory, true);
    }
    return G.mergeAll([jaw, gb.geo()]);
  }
  function applySwim(mat, uniforms) {
    mat.onBeforeCompile = function (shader) {
      shader.uniforms.uTime = uniforms.uTime; shader.uniforms.uPhase = uniforms.uPhase; shader.uniforms.uSwim = uniforms.uSwim;
      shader.vertexShader = "uniform float uTime; uniform float uPhase; uniform float uSwim;\n" + shader.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\n" +
        "float djK = smoothstep(0.1, 2.4, position.z);\n" +
        "transformed.x += sin(uTime * 5.3 + position.z * 2.15 + uPhase) * djK * 0.34 * uSwim;\n"
      );
    };
    mat.customProgramCacheKey = function () { return "dd-duskjaw-swim"; };
    return mat;
  }
  function buildDuskjaws(scene) {
    var bodyGeo = duskBodyGeometry(), glowGeo = duskGlowGeometry(), jawGeo = duskJawGeometry();
    var baseMat = DW.smat({ vertexColors: true, roughness: 0.4, metalness: 0.22, side: T.DoubleSide, emissive: new T.Color(0x160c3a), emissiveIntensity: 0.7 });
    var phases = [0.4, 2.1, 4.4];
    var list = [];
    for (var i = 0; i < 3; i++) {
      var group = new T.Group(); group.rotation.order = "YXZ";
      var uniforms = { uTime: { value: 0 }, uPhase: { value: phases[i] }, uSwim: { value: 1 } };
      var bodyMat = DW.cloneMat(baseMat); bodyMat.onBeforeCompile = null; applySwim(bodyMat, uniforms);
      var glowMat = applySwim(new T.MeshBasicMaterial({ vertexColors: true, toneMapped: false }), uniforms);
      var jawMat = DW.cloneMat(baseMat);
      var body = new T.Mesh(bodyGeo, bodyMat); group.add(body);
      var glow = new T.Mesh(glowGeo, glowMat); group.add(glow);
      var jaw = new T.Mesh(jawGeo, jawMat); jaw.position.set(0, -0.16, -1.16); group.add(jaw);
      group.scale.setScalar(0.82);
      scene.add(group);
      list.push({
        group: group, body: body, glow: glow, jaw: jaw, uniforms: uniforms,
        bodyMat: bodyMat, glowMat: glowMat, jawMat: jawMat, phase: phases[i], index: i
      });
    }
    return { list: list };
  }

  /* Larger predators share the Duskjaw rig (swimming shader, jaw and glow)
     at different sizes and colours: Cinder Stalkers ambush in the kelp and
     Marrow Leviathans own the deep trenches. */
  function buildPredators(scene) {
    var bodyGeo = duskBodyGeometry(), glowGeo = duskGlowGeometry(), jawGeo = duskJawGeometry();
    function makeSet(kind, count, scale, emHex, phases) {
      var baseMat = DW.smat({ vertexColors: true, roughness: 0.42, metalness: 0.24, side: T.DoubleSide, emissive: new T.Color(emHex), emissiveIntensity: 0.7 });
      var list = [];
      for (var i = 0; i < count; i++) {
        var group = new T.Group(); group.rotation.order = "YXZ";
        var uniforms = { uTime: { value: 0 }, uPhase: { value: phases[i] }, uSwim: { value: 1 } };
        var bodyMat = DW.cloneMat(baseMat); bodyMat.onBeforeCompile = null; applySwim(bodyMat, uniforms);
        var glowMat = applySwim(new T.MeshBasicMaterial({ vertexColors: true, toneMapped: false }), uniforms);
        var jawMat = DW.cloneMat(baseMat);
        var body = new T.Mesh(bodyGeo, bodyMat); group.add(body);
        var glow = new T.Mesh(glowGeo, glowMat); group.add(glow);
        var jaw = new T.Mesh(jawGeo, jawMat); jaw.position.set(0, -0.16, -1.16); group.add(jaw);
        if (kind === "leviathan") {
          /* bone spines, a heavy brow and two swept horns make the giant read at range */
          var gb = new G.GeoBuilder();
          var sDk = lin(0x5a1c24), sLs = lin(0xe0a05e), horn = lin(0xf4e3c2);
          for (var s = 0; s < 7; s++) {
            var sz = -1.0 + s * 0.42, sy = 0.42 - s * 0.03;
            gb.addTube([[0, sy, sz], [0, sy + 0.62, sz + 0.1], [0, sy + 0.86 - s * 0.05, sz + 0.3]], [0.13, 0.09, 0.025], 5, sDk, sLs, horn, true);
          }
          gb.addTube([[-0.32, 0.28, -1.18], [-0.72, 0.7, -1.72], [-0.98, 1.0, -2.1]], [0.12, 0.08, 0.02], 5, sDk, horn, horn, true);
          gb.addTube([[0.32, 0.28, -1.18], [0.72, 0.7, -1.72], [0.98, 1.0, -2.1]], [0.12, 0.08, 0.02], 5, sDk, horn, horn, true);
          /* rib cage ridges */
          for (var r = 0; r < 4; r++) {
            var rz = -0.7 + r * 0.5, rw = 0.62 - r * 0.03;
            gb.addTube([[-rw, 0.02, rz], [-rw * 0.6, -0.28, rz + 0.08], [rw * 0.6, -0.28, rz + 0.08], [rw, 0.02, rz]], [0.07, 0.095, 0.095, 0.07], 4, sDk, sLs, sLs, true);
          }
          var spines = new T.Mesh(gb.geo(), bodyMat); group.add(spines);
        } else {
          /* stalker: sharp cheek fins */
          var gb2 = new G.GeoBuilder();
          var fDk = lin(0x6a2a12), fLs = lin(0xffb25c);
          gb2.addTube([[-0.4, 0.05, -1.0], [-0.95, 0.25, -0.45], [-0.72, 0.05, 0.1]], [0.1, 0.07, 0.02], 4, fDk, fLs, fLs, true);
          gb2.addTube([[0.4, 0.05, -1.0], [0.95, 0.25, -0.45], [0.72, 0.05, 0.1]], [0.1, 0.07, 0.02], 4, fDk, fLs, fLs, true);
          var fins = new T.Mesh(gb2.geo(), bodyMat); group.add(fins);
        }
        group.scale.setScalar(scale);
        group.visible = true;
        scene.add(group);
        list.push({
          group: group, body: body, glow: glow, jaw: jaw, uniforms: uniforms,
          bodyMat: bodyMat, glowMat: glowMat, jawMat: jawMat, phase: phases[i], index: i, kind: kind
        });
      }
      return list;
    }
    return {
      stalkers: makeSet("stalker", 5, 0.64, 0x4a1c0e, [0.7, 2.6, 4.9, 1.8, 3.6]),
      leviathans: makeSet("leviathan", 3, 2.35, 0x4a0c12, [1.3, 3.8, 0.4])
    };
  }

  /* ================================================================ factory */
  DW.buildCreatures = function (scene, env) {
    var sunfins = buildSunfins(scene);
    var rays = buildRays(scene, env);
    var jellies = buildJellies(scene, env);
    var skitters = buildSkitters(scene);
    var duskjaws = buildDuskjaws(scene);
    var predators = buildPredators(scene);

    function update(dt, time) {
      sunfins.update(time, dt);
      rays.update(time);
      jellies.update(time);
      skitters.update(time);
      for (var i = 0; i < duskjaws.list.length; i++) duskjaws.list[i].uniforms.uTime.value = time;
      for (var j = 0; j < predators.stalkers.length; j++) predators.stalkers[j].uniforms.uTime.value = time;
      for (var k = 0; k < predators.leviathans.length; k++) predators.leviathans[k].uniforms.uTime.value = time;
    }

    return { sunfins: sunfins, rays: rays, jellies: jellies, skitters: skitters, duskjaws: duskjaws, stalkers: predators.stalkers, leviathans: predators.leviathans, update: update };
  };
})();
