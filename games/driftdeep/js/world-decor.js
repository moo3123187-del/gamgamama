/* Driftdeep — static world art: seabed terrain, coral gardens, rock arch,
   kelp forest, seagrass and the lifepod. */
(function () {
  "use strict";
  var DW = window.DDWorld;
  var T = window.THREE;
  var U = DW.U, G = DW.GEO;
  var clamp = U.clamp, lerp = U.lerp, smoothstep = U.smoothstep, rng = U.rng, lin = U.lin, mixc = U.mixc, mulc = U.mulc, TAU = U.TAU, PI = U.PI;
  var floorY = DW.floorY;

  /* ------------------------------------------------------------- terrain */
  function terrainColor(x, z) {
    var n1 = U.fbm(x * 0.06 + 8.2, z * 0.06 - 2.4, 3), n2 = U.vnoise(x * 0.19 + 3, z * 0.19 - 7);
    var sand = lin(0xd2b680), sand2 = lin(0xa88d60), rock = lin(0x6b7a84);
    var c = mixc(sand2, sand, clamp(0.25 + n1 * 0.8, 0, 1));
    var kd = 1 - smoothstep(0.72, 1.18, Math.hypot((x - DW.KELP.x) / DW.KELP.rx, (z - DW.KELP.z) / DW.KELP.rz));
    c = mixc(c, lin(0x778a56), kd * 0.62);
    var cd = 1 - smoothstep(0.6, 1.2, Math.hypot((x - DW.CARGO.x) / 16, (z - DW.CARGO.z) / 15));
    c = mixc(c, lin(0x9b8870), cd * 0.6);
    var td = 1 - smoothstep(0.5, 1.02, Math.hypot((x - DW.TRENCH.x) / DW.TRENCH.rx, (z - DW.TRENCH.z) / DW.TRENCH.rz));
    c = mixc(c, lin(0x3a4a64), td * 0.85);
    /* wider shelf biomes: each region gets its own seabed colour */
    var R = DW.regDist;
    c = mixc(c, lin(0xa8523a), (1 - smoothstep(0.68, 1.14, R("plateau", x, z))) * 0.72);
    c = mixc(c, lin(0x6a5b8f), (1 - smoothstep(0.66, 1.12, R("mushroom", x, z))) * 0.62);
    c = mixc(c, lin(0x284c7c), (1 - smoothstep(0.62, 1.1, R("jelly", x, z))) * 0.76);
    c = mixc(c, lin(0x5e2c44), (1 - smoothstep(0.62, 1.08, R("bloodkelp", x, z))) * 0.8);
    c = mixc(c, lin(0xdcc68e), (1 - smoothstep(0.68, 1.14, R("dunes", x, z))) * 0.66);
    c = mixc(c, lin(0x3a6378), (1 - smoothstep(0.62, 1.1, R("grandreef", x, z))) * 0.74);
    c = mixc(c, lin(0x3e6c5a), (1 - smoothstep(0.62, 1.1, R("lostriver", x, z))) * 0.8);
    c = mixc(c, lin(0x4c2a20), (1 - smoothstep(0.62, 1.1, R("lava", x, z))) * 0.86);
    /* outer ring biomes */
    c = mixc(c, lin(0xe59a74), (1 - smoothstep(0.64, 1.12, R("coralspires", x, z))) * 0.72);
    c = mixc(c, lin(0x93b8c6), (1 - smoothstep(0.64, 1.12, R("frostkelp", x, z))) * 0.72);
    c = mixc(c, lin(0x3c4c60), (1 - smoothstep(0.62, 1.1, R("whalefall", x, z))) * 0.82);
    c = mixc(c, lin(0x3d7f96), (1 - smoothstep(0.62, 1.1, R("glassreef", x, z))) * 0.78);
    c = mixc(c, lin(0x37435e), (1 - smoothstep(0.62, 1.1, R("sunken", x, z))) * 0.86);
    c = mixc(c, lin(0x261f3a), (1 - smoothstep(0.62, 1.1, R("abyssgate", x, z))) * 0.88);
    var rim = smoothstep(174, 196, Math.max(Math.abs(x), Math.abs(z)));
    c = mixc(c, lin(0x556879), rim * 0.85);
    var reef = 1 - smoothstep(0.3, 1.2, Math.hypot((x + 7) / 11, (z - 1) / 8));
    c = mixc(c, rock, reef * 0.35);
    var k = 0.84 + 0.32 * n2 + 0.08 * Math.sin(x * 0.8 + z * 0.6);
    return mulc(c, k);
  }

  function buildTerrain(scene, env) {
    var N = DW.LOW_SPEC ? 44 : 172, SIZE = 420, half = SIZE / 2;
    var pos = new Float32Array((N + 1) * (N + 1) * 3), col = new Float32Array((N + 1) * (N + 1) * 3), uv = new Float32Array((N + 1) * (N + 1) * 2);
    var idx = [];
    var i, j, p = 0;
    for (j = 0; j <= N; j++) {
      for (i = 0; i <= N; i++) {
        var x = -half + (i / N) * SIZE, z = -half + (j / N) * SIZE, y = floorY(x, z);
        var y0 = j > 0 ? floorY(x, -half + ((j - 1) / N) * SIZE) : y;
        var x0 = i > 0 ? floorY(-half + ((i - 1) / N) * SIZE, z) : x;
        pos[p * 3] = x; pos[p * 3 + 1] = y; pos[p * 3 + 2] = z;
        var c = terrainColor(x, z);
        var slope = clamp(1 - (Math.abs(y - y0) / 0.9 + Math.abs(y - x0) / 0.9) * 0.55, 0.55, 1);
        col[p * 3] = c[0] * slope; col[p * 3 + 1] = c[1] * slope; col[p * 3 + 2] = c[2] * slope;
        uv[p * 2] = i / N; uv[p * 2 + 1] = j / N;
        p++;
      }
    }
    for (j = 0; j < N; j++) {
      for (i = 0; i < N; i++) {
        var a = j * (N + 1) + i, b = (j + 1) * (N + 1) + i, c2 = (j + 1) * (N + 1) + i + 1, d = j * (N + 1) + i + 1;
        idx.push(a, b, c2, a, c2, d);
      }
    }
    var geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.BufferAttribute(pos, 3));
    geo.setAttribute("color", new T.BufferAttribute(col, 3));
    geo.setAttribute("uv", new T.BufferAttribute(uv, 2));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    geo.computeBoundingSphere();

    var grain = DW.TEX.grain(); grain.repeat.set(42, 42);
    var ctex = env.causticTex.clone(); ctex.needsUpdate = true;
    ctex.wrapS = ctex.wrapT = T.RepeatWrapping; ctex.repeat.set(21, 21);
    var mat = DW.smat({
      map: grain, vertexColors: true, roughness: 0.94, metalness: 0.02,
      emissiveMap: ctex, emissive: new T.Color(0x36c4d8), emissiveIntensity: 0.62
    });
    var mesh = new T.Mesh(geo, mat);
    mesh.receiveShadow = true;
    mesh.matrixAutoUpdate = false;
    scene.add(mesh);
    return { mesh: mesh, mat: mat, ctex: ctex };
  }

  /* ------------------------------------------------------------- coral & rock builders */
  function addSpire(gb, x, z, h, r, seed, colorBase, colorMid, colorTop, colliders) {
    var fy = floorY(x, z), R = rng(seed);
    var pts = [], radii = [], n = 5, i;
    for (i = 0; i < n; i++) {
      var t = i / (n - 1);
      pts.push([
        x + Math.sin(seed * 0.31 + i * 1.7) * r * 0.32 * t,
        fy - 0.9 + (h + 0.9) * t,
        z + Math.cos(seed * 0.43 + i * 2.1) * r * 0.28 * t
      ]);
      radii.push(r * (1 - 0.58 * t) * (0.92 + 0.16 * R()));
    }
    gb.addTube(pts, radii, 8, colorMid, colorBase, colorTop, false);
    gb.addBlob(x, fy + 0.15, z, r * 1.15, r * 0.72, r * 1.05, colorMid, colorBase, 9, 5);
    gb.addBlob(pts[2][0], pts[2][1], pts[2][2], r * 0.85, r * 0.75, r * 0.82, colorTop, colorMid, 8, 4);
    if (colliders) colliders.push({ x: x, z: z, r: r * 0.92, yMin: fy - 1, yMax: fy + h * 0.9 });
  }

  function buildCoralCluster(rockG, glowG, cx, cz, radius, seed, palette, count) {
    var R = rng(seed);
    function pick() { return palette[Math.floor(R() * palette.length)]; }
    for (var i = 0; i < count; i++) {
      var ang = R() * TAU, rad = Math.sqrt(R()) * radius;
      var x = cx + Math.cos(ang) * rad, z = cz + Math.sin(ang) * rad;
      var y = floorY(x, z);
      var kind = R(), col = pick();
      var dark = mixc(col, lin(0x0a1420), 0.42), light = mixc(col, lin(0xffffff), 0.42);
      if (kind < 0.4) {
        /* branching staghorn coral */
        var h = 1.0 + R() * 1.8;
        var tx = x + (R() - 0.5) * h * 0.55, tz = z + (R() - 0.5) * h * 0.55, ty = y + h;
        var mid = [x + (tx - x) * 0.5 + (R() - 0.5) * 0.35, y + h * 0.55, z + (tz - z) * 0.5 + (R() - 0.5) * 0.35];
        rockG.addTube([[x, y - 0.15, z], mid, [tx, ty, tz]], [0.16 + R() * 0.08, 0.115 + R() * 0.04, 0.06], 5, dark, col, light, true);
        var nb = 2 + Math.floor(R() * 3);
        for (var b = 0; b < nb; b++) {
          var t = 0.4 + R() * 0.48;
          var px = x + (tx - x) * t, py = y + h * t, pz = z + (tz - z) * t;
          if (b === 0 && R() < 0.5) { px = mid[0]; py = mid[1]; pz = mid[2]; }
          var a2 = R() * TAU, len = 0.38 + R() * 0.6;
          var q = [px + Math.cos(a2) * len, py + len * (0.65 + R() * 0.6), pz + Math.sin(a2) * len];
          var m2 = [(px + q[0]) / 2 + (R() - 0.5) * 0.15, (py + q[1]) / 2, (pz + q[2]) / 2 + (R() - 0.5) * 0.15];
          rockG.addTube([[px, py, pz], m2, q], [0.085, 0.06, 0.032], 5, dark, col, light, true);
        }
      } else if (kind < 0.58) {
        /* brain coral mounds */
        var br = 0.5 + R() * 0.62;
        rockG.addBlob(x, y + br * 0.28, z, br, br * 0.62, br * 0.9, mixc(col, lin(0xffffff), 0.25), mixc(col, dark, 0.45), 9, 5);
        if (R() < 0.5) rockG.addBlob(x + br * 0.75, y + br * 0.2, z + (R() - 0.5) * 0.6, br * 0.55, br * 0.38, br * 0.55, mixc(pick(), lin(0xffffff), 0.2), dark, 8, 4);
      } else if (kind < 0.74) {
        /* tube sponges */
        var nt = 3 + Math.floor(R() * 3);
        for (var k = 0; k < nt; k++) {
          var ox = (R() - 0.5) * 0.65, oz = (R() - 0.5) * 0.65, th = 0.75 + R() * 1.25;
          var bx = x + ox, bz = z + oz, by = floorY(bx, bz);
          rockG.addTube([[bx, by - 0.1, bz], [bx + ox * 0.25, by + th * 0.55, bz + oz * 0.25], [bx + ox * 0.5, by + th, bz + oz * 0.5]], [0.24, 0.2, 0.17], 7, dark, col, light, false);
          glowG.addBlob(bx + ox * 0.5, by + th + 0.02, bz + oz * 0.5, 0.12, 0.05, 0.12, dark, dark, 6, 3);
        }
      } else if (kind < 0.9) {
        /* sea fans */
        var yaw = R() * TAU, dx = Math.cos(yaw), dz = Math.sin(yaw), sx = -dz, sz = dx;
        var fh = 1.1 + R() * 1.05, nb2 = 5 + Math.floor(R() * 3);
        for (var j = 0; j < nb2; j++) {
          var fa = -0.85 + (j / (nb2 - 1)) * 1.7 + (R() - 0.5) * 0.1;
          var fl = fh * (0.72 + R() * 0.35), prev = null;
          for (var s = 0; s <= 3; s++) {
            var ft = s / 3, bend = Math.sin(ft * 1.4) * 0.25;
            var ccx = x + dx * Math.sin(fa) * fl * ft + sx * bend * ft, ccy = y + Math.cos(fa) * fl * ft + 0.08, ccz = z + dz * Math.sin(fa) * fl * ft + sz * bend * ft;
            var ww = 0.085 * (1 - ft * 0.72);
            var ptL = [ccx - sx * ww, ccy, ccz - sz * ww], ptR = [ccx + sx * ww, ccy, ccz + sz * ww];
            var cA = mixc(dark, col, ft), cB = mixc(col, light, smoothstep(0.4, 1, ft) * 0.8);
            if (prev) rockG.quadC(prev[0], prev[1], ptR, ptL, prev[2], prev[2], cB, cA);
            prev = [ptL, ptR, cA];
          }
        }
      } else {
        /* anemone with glowing tips */
        var gcol = [lin(0x7dffd9), lin(0xff9ad5), lin(0xffd27a), lin(0x8fc8ff)][Math.floor(R() * 4)];
        var nt2 = 7 + Math.floor(R() * 4);
        rockG.addBlob(x, y + 0.12, z, 0.36, 0.22, 0.36, mixc(col, dark, 0.4), dark, 8, 4);
        for (var q2 = 0; q2 < nt2; q2++) {
          var aa = R() * TAU, rr = 0.14 + R() * 0.28, ah = 0.32 + R() * 0.55;
          var tip = [x + Math.cos(aa) * rr, y + 0.22 + ah, z + Math.sin(aa) * rr];
          rockG.addTube([[x + Math.cos(aa) * rr * 0.3, y + 0.18, z + Math.sin(aa) * rr * 0.3], [(x + tip[0]) / 2 + (R() - 0.5) * 0.12, y + 0.22 + ah * 0.55, (z + tip[2]) / 2 + (R() - 0.5) * 0.12], tip], [0.06, 0.045, 0.028], mixc(dark, gcol, 0.3), mixc(dark, gcol, 0.7), gcol, true);
          glowG.addBlob(tip[0], tip[1] + 0.04, tip[2], 0.095, 0.095, 0.095, mixc(gcol, lin(0xffffff), 0.5), gcol, 6, 3);
        }
      }
    }
  }

  function buildDecorGeometry(colliders) {
    var rocks = new G.GeoBuilder(), glow = new G.GeoBuilder();
    var rockA = lin(0x6b7f8f), rockB = lin(0x3c4f66), rockTop = lin(0x93a7b2), rockWarm = lin(0x7b7369);
    var pink = lin(0xff5f8a), coral = lin(0xff7f4d), gold = lin(0xffcc5c), violet = lin(0xa670ff), teal = lin(0x2bdbc2), blue = lin(0x4b9bff), mag = lin(0xe566ff);

    /* --- hero arch left of the pod --- */
    var pA = { x: -11.1, z: 2.7 }, pB = { x: -6.2, z: -1.8 };
    var fA = floorY(pA.x, pA.z), fB = floorY(pB.x, pB.z), topY = Math.max(fA, fB) + 12.0;
    var archPts = [
      [pA.x, fA - 0.8, pA.z], [pA.x - 0.1, fA + 2.6, pA.z], [pA.x + 0.25, fA + 5.5, pA.z - 0.2],
      [pA.x + 1.2, fA + 7.6, pA.z - 0.8], [-8.5, topY, 0.5], [pB.x - 1.0, fB + 8.2, pB.z + 0.7],
      [pB.x - 0.1, fB + 5.4, pB.z + 0.1], [pB.x + 0.1, fB + 2.4, pB.z], [pB.x, fB - 0.8, pB.z]
    ];
    var archR = [2.05, 1.6, 1.35, 1.45, 1.65, 1.45, 1.25, 1.32, 1.8];
    rocks.addTube(archPts, archR, 8, rockB, rockA, rockTop, false);
    rocks.addBlob(pA.x, fA + 0.2, pA.z, 2.2, 1.5, 2.0, rockA, rockB, 9, 5);
    rocks.addBlob(pB.x, fB + 0.2, pB.z, 2.0, 1.4, 1.9, rockA, rockB, 9, 5);
    rocks.addBlob(pA.x + 0.8, fA + 7.5, pA.z - 0.6, 1.8, 1.45, 1.65, rockTop, rockA, 8, 5);
    rocks.addBlob(-8.5, topY + 0.1, 0.5, 1.7, 1.3, 1.8, rockTop, rockA, 8, 5);
    rocks.addBlob(pB.x - 0.7, fB + 8.0, pB.z + 0.5, 1.8, 1.5, 1.7, rockTop, rockA, 8, 5);
    rocks.addBlob(-9.4, fA + 4.1, 1.2, 1.5, 1.25, 1.4, rockA, rockB, 8, 4);
    colliders.push({ x: pA.x, z: pA.z, r: 1.85, yMin: fA - 1, yMax: fA + 7.8 });
    colliders.push({ x: pB.x, z: pB.z, r: 1.7, yMin: fB - 1, yMax: fB + 7.6 });
    /* seaweed strands hanging from the arch crown */
    for (var h = 0; h < 8; h++) {
      var hx = -10.4 + h * 0.55, hz = 1.9 - h * 0.45, hy = topY + 0.5 + Math.sin(h * 1.3) * 0.2;
      var hl = 1.2 + (h % 3) * 0.55;
      rocks.addTube([[hx, hy, hz], [hx + 0.1, hy - hl * 0.5, hz + 0.05], [hx - 0.12, hy - hl, hz + 0.1]], [0.09, 0.075, 0.03], 4, lin(0x3d5b32), lin(0x5f8f42), lin(0x9bc25a), true);
    }

    /* --- coral bommie right of the pod --- */
    var bx = 8.3, bz = 1.2, bf = floorY(bx, bz);
    rocks.addBlob(bx, bf + 0.55, bz, 2.7, 1.65, 2.4, rockTop, rockB, 10, 5);
    rocks.addBlob(bx - 2.0, bf + 0.35, bz - 1.1, 1.35, 1.05, 1.25, rockA, rockB, 8, 4);
    rocks.addBlob(bx + 2.1, bf + 0.45, bz + 0.9, 1.5, 1.2, 1.35, rockA, rockB, 8, 4);
    rocks.addBlob(bx + 0.9, bf + 1.35, bz - 1.2, 1.2, 0.95, 1.1, rockTop, rockA, 8, 4);
    colliders.push({ x: bx, z: bz, r: 2.0, yMin: bf - 1, yMax: bf + 2.0 });

    /* --- outer pinnacles and spires --- */
    var spires = [
      [17.5, -11.5, 5.8, 1.8, 91], [-18.5, -26.5, 5.2, 1.7, 92], [12.5, -28.5, 4.3, 1.5, 93],
      [-55, -32, 4.4, 1.8, 94], [-34, -50, 3.9, 1.5, 95], [45.5, -43, 4.6, 1.9, 96],
      [16, -54, 3.7, 1.5, 97], [46, -71, 4.2, 1.7, 98], [44, -54, 5.6, 2.0, 99],
      [-52, -8, 3.5, 1.5, 100], [52, -18, 3.9, 1.6, 101], [-10, -56, 3.5, 1.5, 102],
      [58, -50, 4.0, 1.6, 103], [-46, 8, 3.4, 1.5, 104], [30, 10, 3.2, 1.4, 105]
    ];
    for (var s = 0; s < spires.length; s++) {
      var sp = spires[s];
      addSpire(rocks, sp[0], sp[1], sp[2], sp[3], sp[4], rockB, rockA, rockTop, colliders);
    }
    /* small scattered boulders */
    var RR = rng(6601);
    for (var rb = 0; rb < 26; rb++) {
      var rx = (RR() - 0.5) * 118, rz = (RR() - 0.5) * 118;
      if (Math.hypot(rx, rz - 8) < 12 || Math.hypot(rx - bx, rz - bz) < 5.5 || Math.hypot(rx + 8.5, rz + 0.4) < 6) continue;
      var rr = 0.45 + RR() * 0.85, ry = floorY(rx, rz);
      rocks.addBlob(rx, ry + rr * 0.28, rz, rr, rr * 0.62, rr * 0.86, RR() > 0.5 ? rockWarm : rockA, rockB, 7, 4);
    }
    /* vent mounds */
    for (var v = 0; v < DW.VENTS.length; v++) {
      var vt = DW.VENTS[v], vy = floorY(vt.x, vt.z);
      for (var q = 0; q < 7; q++) {
        var a = q / 7 * TAU + 0.3, rad = 0.95 + (q % 2) * 0.2;
        rocks.addBlob(vt.x + Math.cos(a) * rad, vy + 0.18, vt.z + Math.sin(a) * rad, 0.42, 0.3, 0.38, lin(0x6e7a7d), lin(0x2a3948), 6, 3);
      }
      rocks.addBlob(vt.x, vy + 0.02, vt.z, 0.62, 0.24, 0.58, lin(0x3b4a55), lin(0x1a2531), 7, 3);
      for (var q2 = 0; q2 < 4; q2++) glow.addBlob(vt.x + Math.cos(q2 * 1.7) * 0.6, vy + 0.16, vt.z + Math.sin(q2 * 1.7) * 0.6, 0.06, 0.05, 0.06, lin(0xffc46b), lin(0xff8a3c), 5, 3);
    }

    /* --- coral gardens --- */
    buildCoralCluster(rocks, glow, 8.3, 1.2, 4.5, 771, [pink, coral, gold, teal, violet], 17);
    buildCoralCluster(rocks, glow, -9.6, -0.6, 2.8, 882, [violet, pink, gold, teal], 11);
    buildCoralCluster(rocks, glow, -14.5, -11.5, 2.3, 913, [pink, violet, teal, gold], 8);
    buildCoralCluster(rocks, glow, 3.0, -7.0, 2.1, 444, [coral, gold, pink, teal], 7);
    buildCoralCluster(rocks, glow, -2.5, 4.5, 1.1, 233, [pink, teal, gold], 4);
    buildCoralCluster(rocks, glow, -40.8, -34.9, 2.3, 555, [coral, gold, pink, teal], 7);
    buildCoralCluster(rocks, glow, -45.8, -40.8, 2.0, 656, [pink, violet, gold], 6);
    buildCoralCluster(rocks, glow, -19, -19, 2.4, 191, [violet, pink, teal], 8);
    buildCoralCluster(rocks, glow, 24.5, -43.5, 2.5, 391, [violet, mag, teal, blue], 8);
    buildCoralCluster(rocks, glow, 31, -58.2, 2.3, 491, [violet, teal, blue, mag], 7);
    buildCoralCluster(rocks, glow, 37.5, -68.5, 2.1, 591, [violet, mag, teal], 6);
    buildCoralCluster(rocks, glow, 50, -30, 2.0, 691, [gold, coral, pink], 5);

    /* --- pod anchor cables and rocks (static world, pod itself bobs) --- */
    var anchors = [
      { pts: [[0.9, -3.7, 8.7], [3.6, -5.4, 7.8], [8.4, floorY(8.4, 5.4) + 0.5, 5.4]] },
      { pts: [[-0.9, -3.7, 8.7], [-4.1, -5.8, 7.4], [-8.7, floorY(-8.7, 5.0) + 0.5, 5.0]] }
    ];
    for (var c = 0; c < anchors.length; c++) {
      var apts = anchors[c].pts, curve = [];
      for (var ct = 0; ct <= 5; ct++) {
        var tt = ct / 5, omt = 1 - tt;
        curve.push([omt * omt * apts[0][0] + 2 * omt * tt * apts[1][0] + tt * tt * apts[2][0], omt * omt * apts[0][1] + 2 * omt * tt * apts[1][1] + tt * tt * apts[2][1], omt * omt * apts[0][2] + 2 * omt * tt * apts[1][2] + tt * tt * apts[2][2]]);
      }
      rocks.addTube(curve, [0.07, 0.07, 0.065, 0.06, 0.055, 0.05], 4, lin(0x2c3a4a), lin(0x526578), lin(0x8fa1ad), false);
      var ap = apts[2];
      rocks.addBlob(ap[0], ap[1] - 0.05, ap[2], 0.7, 0.55, 0.65, rockA, rockB, 7, 4);
    }

    var decorGeo = rocks.geo();
    var glowGeo = glow.geo();
    return { decorGeo: decorGeo, glowGeo: glowGeo };
  }

  /* ------------------------------------------------------------- kelp & seagrass */
  function makeSwayMat(uniform, amp, freq, opts) {
    var m = DW.smat(Object.assign({
      vertexColors: true, roughness: 0.76, metalness: 0.0, side: T.DoubleSide
    }, opts || {}));
    var a = amp.toFixed(4), f = freq.toFixed(3), f2 = (freq * 0.77).toFixed(3), a2 = (amp * 0.7).toFixed(4);
    m.onBeforeCompile = function (shader) {
      shader.uniforms.uTime = uniform;
      shader.vertexShader = "uniform float uTime;\n" + shader.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\n" +
        "float swPh = instanceMatrix[3][0] * 0.23 + instanceMatrix[3][2] * 0.19;\n" +
        "float swH = max(0.0, position.y);\n" +
        "transformed.x += sin(uTime * " + f + " + swPh + position.y * 0.24) * swH * " + a + ";\n" +
        "transformed.z += cos(uTime * " + f2 + " + swPh * 1.31 + position.y * 0.2) * swH * " + a2 + ";"
      );
    };
    m.customProgramCacheKey = function () { return "dd-sway-" + a + "-" + f; };
    return m;
  }

  function kelpGeometry() {
    var gb = new G.GeoBuilder();
    var cBase = lin(0x2c451f), cMid = lin(0x5d8a31), cTip = lin(0xc0db62);
    var segs = DW.LOW_SPEC ? 6 : 10, H = 10, prev = null;
    for (var i = 0; i <= segs; i++) {
      var t = i / segs;
      var cx = Math.sin(t * 2.6) * 0.35 * t, cz = Math.cos(t * 2.1 + 0.4) * 0.22 * t;
      var y = t * H, w = 0.15 * (1 - t * 0.55);
      var c = mixc(mixc(cBase, cMid, smoothstep(0, 0.55, t)), cTip, smoothstep(0.6, 1, t) * 0.65);
      var cur = [[cx - w, y, cz], [cx + w, y, cz]];
      if (prev) gb.quadC(prev[0], prev[1], cur[1], cur[0], prev[2], prev[2], c, c);
      prev = [cur[0], cur[1], c];
    }
    /* blades along the stalk */
    var R = rng(312), blades = DW.LOW_SPEC ? 5 : 8;
    for (var b = 0; b < blades; b++) {
      var bt = 0.16 + b * (0.735 / (blades - 1)), side = b % 2 === 0 ? 1 : -1;
      var bx = Math.sin(bt * 2.6) * 0.35 * bt, by = bt * H, bz = Math.cos(bt * 2.1 + 0.4) * 0.22 * bt;
      var len = 1.25 + R() * 0.55, rise = 0.35 + R() * 0.25;
      var c0 = mixc(cMid, cBase, 0.25), c1 = lin(0x86b742), c2 = mixc(cTip, lin(0xe8ee98), 0.35);
      var prevB = null;
      for (var k = 0; k <= 3; k++) {
        var kt = k / 3;
        var px = bx + side * len * kt, py = by + rise * Math.sin(kt * 1.2) + kt * 0.55, pz = bz + Math.sin(kt * 2.6 + b) * 0.24 * kt;
        var ww = 0.24 * (1 - kt * 0.82) + 0.02;
        var pL = [px, py - ww * 0.4, pz], pR = [px, py + ww * 0.55, pz];
        var cc = mixc(mixc(c0, c1, kt), c2, smoothstep(0.55, 1, kt) * 0.8);
        if (prevB) gb.quadC(prevB[0], prevB[1], pR, pL, prevB[2], prevB[2], cc, cc);
        prevB = [pL, pR, cc];
      }
    }
    return gb.geo();
  }

  function seagrassGeometry() {
    var gb = new G.GeoBuilder();
    var R = rng(771);
    for (var b = 0; b < 6; b++) {
      var ang = b / 6 * TAU + R() * 0.7, dx = Math.cos(ang), dz = Math.sin(ang);
      var len = 1.2 + R() * 0.9, w = 0.075;
      var prev = null;
      for (var k = 0; k <= 2; k++) {
        var t = k / 2, bend = t * t * 0.45;
        var cx = dx * bend + (-dz) * (R() - 0.5) * 0.04, cz = dz * bend, cy = t * len;
        var sx = -dz * w, sz = dx * w;
        var cc = mixc(lin(0x41662a), lin(0x9bc45a), t);
        var pL = [cx - sx, cy, cz - sz], pR = [cx + sx, cy, cz + sz];
        if (prev) gb.quadC(prev[0], prev[1], pR, pL, prev[2], prev[2], cc, cc);
        prev = [pL, pR, cc];
      }
    }
    return gb.geo();
  }

  function buildPlants(scene, swayUniform) {
    var dummy = new T.Object3D();
    /* kelp forest */
    var R = rng(5521), kCount = DW.LOW_SPEC ? 42 : 72, kMesh = new T.InstancedMesh(kelpGeometry(), makeSwayMat(swayUniform, 0.048, 0.9, { fog: true }), kCount);
    DW.setEmissive(kMesh.material, 0x0c210b); kMesh.material.emissiveIntensity = 0.65;
    var placed = [];
    for (var i = 0; i < kCount; i++) {
      var x, z, tries = 0, ok = false;
      while (tries++ < 30) {
        if (i < 56) {
          var a = R() * TAU, rr = Math.sqrt(R()) * 0.96;
          x = DW.KELP.x + Math.cos(a) * rr * DW.KELP.rx; z = DW.KELP.z + Math.sin(a) * rr * DW.KELP.rz;
        } else if (i < 66) {
          x = -12 - R() * 14; z = -2 + R() * 15;
        } else {
          x = -7 - R() * 9; z = -12 - R() * 9;
        }
        if (Math.hypot(x, z - 8) < 7 || Math.hypot(x + 9.5, z - 0.4) < 6 || Math.hypot(x - 8.3, z - 1.2) < 6) continue;
        if (Math.hypot(x - DW.VENTS[0].x, z - DW.VENTS[0].z) < 2.5 || Math.hypot(x - DW.VENTS[1].x, z - DW.VENTS[1].z) < 2.5) continue;
        ok = true; break;
      }
      if (!ok) { x = DW.KELP.x + (R() - 0.5) * 20; z = DW.KELP.z + (R() - 0.5) * 20; }
      var sy = 0.62 + R() * 0.58, sxz = 0.8 + R() * 0.4;
      dummy.position.set(x, floorY(x, z) - 0.3, z);
      dummy.rotation.set((R() - 0.5) * 0.1, R() * TAU, (R() - 0.5) * 0.1);
      dummy.scale.set(sxz, sy, sxz);
      dummy.updateMatrix();
      kMesh.setMatrixAt(i, dummy.matrix);
      placed.push({ x: x, z: z });
    }
    kMesh.instanceMatrix.needsUpdate = true; kMesh.frustumCulled = false; kMesh.castShadow = false; kMesh.receiveShadow = false;
    kMesh.renderOrder = 1;
    scene.add(kMesh);

    /* seagrass tufts */
    var S = rng(919), sCount = DW.LOW_SPEC ? 112 : 170, sMesh = new T.InstancedMesh(seagrassGeometry(), makeSwayMat(swayUniform, 0.07, 1.35, { fog: true }), sCount);
    DW.setEmissive(sMesh.material, 0x0a1e0a); sMesh.material.emissiveIntensity = 0.5;
    for (var s = 0; s < sCount; s++) {
      var tries2 = 0, gx, gz;
      do {
        if (s < 54) { gx = (S() - 0.5) * 44; gz = 4 + (S() - 0.5) * 38; }
        else { gx = (S() - 0.5) * 112; gz = (S() - 0.5) * 118; }
        tries2++;
      } while (tries2 < 12 && (floorY(gx, gz) < -18 || Math.hypot(gx, gz - 8) < 4.5 || Math.hypot(gx - 8.3, gz - 1.2) < 3.8 || Math.hypot(gx + 8.5, gz + 0.4) < 4.5));
      var sc = 0.65 + S() * 0.95;
      dummy.position.set(gx, floorY(gx, gz) - 0.05, gz);
      dummy.rotation.set(0, S() * TAU, 0);
      dummy.scale.set(sc, sc * (0.8 + S() * 0.4), sc);
      dummy.updateMatrix();
      sMesh.setMatrixAt(s, dummy.matrix);
    }
    sMesh.instanceMatrix.needsUpdate = true; sMesh.frustumCulled = false; sMesh.castShadow = false;
    scene.add(sMesh);
    return { kelp: kMesh, seagrass: sMesh, kelpPlaced: placed };
  }

  /* ------------------------------------------------------------- lifepod */
  function buildPod(scene, env) {
    var pod = new T.Group();
    pod.position.set(DW.POD.x, DW.POD.y, DW.POD.z);
    scene.add(pod);

    var ORANGE = lin(0xff7d3a), ORANGE2 = lin(0xe9642a), ORANGE_D = lin(0xc34f22);
    var CREAM = lin(0xf3ecd9), CREAM_D = lin(0xd9d0ba), NAVY = lin(0x26384e), STEEL = lin(0x7e92a3), STEEL_D = lin(0x33465a), GOLD = lin(0xffbf5e);
    var parts = [], radial = 22;

    /* main hull as a lathed buoy capsule */
    var profile = [
      [-2.62, 0.02], [-2.55, 0.82], [-2.3, 1.5], [-1.98, 1.92], [-1.62, 2.1], [-1.5, 2.13],
      [-1.08, 2.16], [-0.98, 2.16], [-0.86, 2.14], [-0.5, 2.12], [-0.1, 2.02], [0.42, 1.72],
      [0.5, 1.68], [0.95, 1.18], [1.25, 0.62], [1.38, 0.02]
    ];
    var hullRings = [];
    for (var pr = 0; pr < profile.length; pr++) {
      var row = [], yy = profile[pr][0], rr = profile[pr][1];
      for (var ka = 0; ka < radial; ka++) { var a = ka / radial * TAU; row.push([Math.cos(a) * rr, yy, Math.sin(a) * rr]); }
      hullRings.push(row);
    }
    var hullGeo = G.loftRings(hullRings, function (ri, ki, p) {
      var y = p[1], panel = Math.floor(ki / 2), c;
      if (y < -2.2) c = STEEL_D;
      else if (y < -1.54) c = panel % 2 ? ORANGE : ORANGE2;
      else if (y < -1.02) c = panel % 3 === 0 ? CREAM_D : CREAM;
      else if (y < -0.88) c = ORANGE_D;
      else if (y < -0.46) c = panel % 2 ? NAVY : mixc(NAVY, STEEL_D, 0.4);
      else if (y < 0.45) c = panel % 3 === 0 ? CREAM_D : CREAM;
      else c = panel % 2 ? ORANGE : ORANGE2;
      if (ki === 0 || ki === 11) c = mulc(c, 0.8);
      return c;
    }, { closed: true });
    parts.push(hullGeo);

    /* three stabiliser floats */
    var floatAng = [0.55, 0.55 + 2.0944, 0.55 + 4.1888];
    for (var f = 0; f < 3; f++) {
      var fa = floatAng[f], fx = Math.cos(fa) * 2.72, fz = Math.sin(fa) * 2.72, fy = -1.34;
      var rings = [];
      for (var fs = 0; fs <= 6; fs++) {
        var fu = -1 + fs / 3, fk = Math.sqrt(Math.max(0.0001, 1 - fu * fu * 0.995));
        var fring = [];
        for (var fj = 0; fj < 10; fj++) { var fAn = fj / 10 * TAU; fring.push([fx + Math.cos(fAn) * 0.56 * fk, fy + fu * 1.02, fz + Math.sin(fAn) * 0.56 * fk]); }
        rings.push(fring);
      }
      parts.push(G.loftRings(rings, function (ri, ki, p) {
        var t = (p[1] - (fy - 1.02)) / 2.04;
        if (t > 0.78) return ORANGE;
        if (t > 0.32) return CREAM;
        if (t > 0.2) return ORANGE_D;
        return STEEL_D;
      }, { capStart: true, capEnd: true, closed: true }));
      /* strut to the hull */
      var sg = new G.GeoBuilder();
      sg.addTube([
        [Math.cos(fa) * 1.75, -1.34, Math.sin(fa) * 1.75],
        [Math.cos(fa) * 2.1, -1.34, Math.sin(fa) * 2.1],
        [Math.cos(fa) * 2.42, -1.34, Math.sin(fa) * 2.42]
      ], [0.16, 0.13, 0.1], 6, STEEL_D, STEEL, STEEL, false);
      parts.push(sg.geo());
      /* little grab rail on float */
      var rg = new G.GeoBuilder();
      rg.addTube([[fx - Math.sin(fa) * 0.35, fy + 0.25, fz + Math.cos(fa) * 0.35], [fx - Math.sin(fa) * 0.35, fy + 0.56, fz + Math.cos(fa) * 0.35], [fx + Math.sin(fa) * 0.35, fy + 0.56, fz - Math.cos(fa) * 0.35], [fx + Math.sin(fa) * 0.35, fy + 0.25, fz - Math.cos(fa) * 0.35]], [0.045, 0.045, 0.045, 0.045], 5, GOLD, GOLD, GOLD, false);
      parts.push(rg.geo());
    }

    /* hatch ring underneath */
    parts.push(G.xformGeo(G.torusGeo(0.74, 0.12, 16, 8, function (ri, ki) { return (Math.floor(ri / 4) + (ki > 4 ? 1 : 0)) % 2 ? GOLD : STEEL_D; }, "y"), [0, -2.6, 0], [0, 0, 0], [1, 1, 1]));
    var hatchCore = G.xformGeo(G.blobGeo(0, 0, 0, 0.52, 0.09, 0.52, lin(0x1c2b3d), lin(0x223a4d), 12, 5), [0, -2.58, 0], [0, 0, 0], [1, 1, 1]);
    parts.push(hatchCore);

    /* consoles on arms, facing the diver who arrives from +Z */
    function consolePanel(side) {
      var geo = G.pillowGeo(1.02, 0.68, 0.28, function (ri, ki, p) {
        if (Math.abs(p[0]) > 0.41 || Math.abs(p[1]) > 0.25) return ORANGE;
        if (Math.abs(p[0]) > 0.37 || Math.abs(p[1]) > 0.21) return STEEL_D;
        return NAVY;
      }, { seg: 16, power: 5, steps: 9 });
      return G.xformGeo(geo, [side * 1.85, -2.08, 2.3], [0.2, side * 0.16, 0], [1, 1, 1]);
    }
    parts.push(consolePanel(1)); parts.push(consolePanel(-1));
    var cg = new G.GeoBuilder();
    cg.addTube([[1.15, -1.72, 1.85], [1.5, -1.95, 2.08], [1.82, -2.05, 2.28]], [0.18, 0.14, 0.12], 6, STEEL_D, STEEL, STEEL, false);
    cg.addTube([[-1.15, -1.72, 1.85], [-1.5, -1.95, 2.08], [-1.82, -2.05, 2.28]], [0.18, 0.14, 0.12], 6, STEEL_D, STEEL, STEEL, false);
    parts.push(cg.geo());

    /* antenna mast and dish */
    var mg = new G.GeoBuilder();
    mg.addTube([[0.0, 1.25, 0.0], [0.05, 2.6, 0.02], [0.02, 4.35, 0.0], [0.02, 5.0, 0.0]], [0.2, 0.14, 0.085, 0.05], 7, STEEL_D, STEEL, CREAM, false);
    mg.addTube([[-0.7, 3.55, 0.0], [0.0, 3.7, 0.0], [0.7, 3.55, 0.0]], [0.055, 0.075, 0.055], 5, STEEL_D, STEEL, STEEL, false);
    mg.addTube([[0.0, 4.25, -0.55], [0.0, 4.35, 0.0], [0.0, 4.25, 0.55]], [0.04, 0.06, 0.04], 5, STEEL_D, STEEL, STEEL, false);
    mg.addTube([[-0.55, 1.7, 0.3], [-0.4, 2.2, 0.25]], [0.05, 0.04], 5, STEEL_D, STEEL, STEEL, false);
    parts.push(mg.geo());
    /* dish seen from below */
    var dish = G.xformGeo(G.pillowGeo(1.35, 0.95, 0.12, function (ri, ki, p) { return mixc(CREAM, STEEL_D, clamp(Math.hypot(p[0] / 0.68, p[1] / 0.48), 0, 1) * 0.65); }, { seg: 14, power: 2.6, steps: 7 }), [0.1, 3.72, 0.42], [1.05, 0.25, 0.5], [1, 1, 1]);
    parts.push(dish);

    var podMat = DW.smat({ vertexColors: true, roughness: 0.48, metalness: 0.34, side: T.DoubleSide });
    var hullMesh = new T.Mesh(G.mergeAll(parts), podMat);
    hullMesh.castShadow = true; hullMesh.receiveShadow = true;
    pod.add(hullMesh);

    /* warm portholes */
    var pg = new G.GeoBuilder();
    var portholes = [0.2, 0.95, 1.8, 2.7, 3.45, 4.4, 5.15, 5.9];
    for (var ph = 0; ph < portholes.length; ph++) {
      var pa = portholes[ph], py = ph % 2 ? -0.22 : 0.12, pr = 2.2;
      pg.addBlob(Math.cos(pa) * pr, py, Math.sin(pa) * pr, 0.115, 0.13, 0.115, lin(0xffd899), lin(0xffac54), 7, 4);
    }
    var portMesh = new T.Mesh(pg.geo(), new T.MeshBasicMaterial({ vertexColors: true, toneMapped: false }));
    pod.add(portMesh);

    /* glowing console screens */
    function makeScreen(label, hue, side) {
      var tex = DW.TEX.screen(label, hue);
      var mat = new T.MeshBasicMaterial({ map: tex, transparent: false, toneMapped: false, color: 0xffffff });
      var mesh = new T.Mesh(new T.PlaneGeometry(0.62, 0.335), mat);
      mesh.position.set(side * 1.85, -2.03, 2.495);
      mesh.rotation.x = 0.2; mesh.rotation.y = side * 0.16;
      pod.add(mesh);
      return mesh;
    }
    var screenFab = makeScreen("FAB", "cyan", 1);
    var screenAnt = makeScreen("LINK", "amber", -1);

    /* antenna beacon lamp (separate so it can change colour) */
    var lampMat = new T.MeshBasicMaterial({ color: 0xffb347, toneMapped: false });
    var lamp = new T.Mesh(G.blobGeo(0, 0, 0, 0.2, 0.22, 0.2, [1, 1, 1], [1, 1, 1], 8, 5), lampMat);
    lamp.position.set(0.02, 5.12, 0.0);
    pod.add(lamp);

    /* rescue beacon pillar (hidden until the battery is installed) */
    var beamMats = [];
    var beamGroup = new T.Group();
    for (var bpi = 0; bpi < 2; bpi++) {
      var bm = new T.MeshBasicMaterial({ map: env.texBeam, color: 0xc8fbff, transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, fog: false });
      var bp = new T.Mesh(new T.PlaneGeometry(2.2, 52), bm);
      bp.rotation.z = PI;
      if (bpi === 1) bp.rotation.y = PI / 2;
      bp.renderOrder = 4;
      beamGroup.add(bp); beamMats.push(bm);
    }
    beamGroup.position.set(0.02, 5.1 + 26, 0.0);
    beamGroup.visible = false;
    pod.add(beamGroup);

    return { group: pod, hull: hullMesh, lamp: lamp, lampMat: lampMat, beamGroup: beamGroup, beamMats: beamMats, screenFab: screenFab, screenAnt: screenAnt, baseY: DW.POD.y };
  }

  /* ------------------------------------------------------------- assemble static world */
  DW.buildStatic = function (scene, env, quality) {
    var colliders = [];
    var terrain = buildTerrain(scene, env);

    var dgeo = buildDecorGeometry(colliders);
    var decorMat = DW.smat({
      vertexColors: true, roughness: 0.68, metalness: 0.06, side: T.DoubleSide,
      emissive: new T.Color(0x0b2233), emissiveIntensity: 0.6
    });
    var decor = new T.Mesh(dgeo.decorGeo, decorMat);
    decor.castShadow = true; decor.receiveShadow = true;
    scene.add(decor);
    var glowMesh = new T.Mesh(dgeo.glowGeo, new T.MeshBasicMaterial({ vertexColors: true, toneMapped: false }));
    scene.add(glowMesh);

    var swayUniform = { value: 0 };
    var plants = buildPlants(scene, swayUniform);
    var pod = buildPod(scene, env);
    var cargo = DW.buildCargoWreck(scene, colliders);
    var trench = DW.buildTrenchWreck(scene, colliders);
    var cells = DW.buildCells(scene, env);

    function update(dt, time, camera) {
      swayUniform.value = time;
      terrain.ctex.offset.x = time * 0.0065; terrain.ctex.offset.y = time * 0.0042;
      var d = clamp(-camera.position.y / 32, 0, 1);
      terrain.mat.emissiveIntensity = lerp(0.66, 0.06, smoothstep(0.15, 0.85, d));
      /* pod floats and swings a little on its tethers */
      var pg = pod.group;
      pg.position.y = pod.baseY + Math.sin(time * 0.8) * 0.07;
      pg.rotation.z = Math.sin(time * 0.55) * 0.012;
      pg.rotation.x = Math.cos(time * 0.47) * 0.009;
      /* cells bob and turn */
      for (var i = 0; i < cells.length; i++) {
        var c = cells[i];
        if (!c || !c.group || !c.group.visible) continue;
        c.group.position.y = c.y + Math.sin(time * 1.35 + i * 2.1) * 0.11;
        c.ring.rotation.y = time * 0.85 + i;
        c.inner.rotation.y = -time * 0.55;
        c.halo.material.opacity = 0.42 + 0.13 * Math.sin(time * 2.2 + i * 1.7);
      }
      for (var li = 0; li < cells.length; li++) {
        var lc = cells[li];
        if (lc.light) lc.light.visible = !lc.taken && env.quality !== "low";
      }
      /* beacon pulse */
      if (pod.beamGroup.visible) {
        var p = 0.78 + 0.22 * Math.sin(time * 4.2);
        for (var b = 0; b < pod.beamMats.length; b++) pod.beamMats[b].opacity = 0.32 * p;
        pod.lampMat.color.setHex(0xbdfbff);
      } else {
        var blink = 0.55 + 0.45 * Math.sin(time * 3.2);
        pod.lampMat.color.setRGB(1.0 * blink, 0.66 * blink, 0.24 * blink);
      }
    }

    return {
      terrain: terrain, decor: decor, glowMesh: glowMesh, decorMat: decorMat,
      kelp: plants.kelp, kelpPlaced: plants.kelpPlaced, seagrass: plants.seagrass, swayUniform: swayUniform,
      pod: pod, cargo: cargo, trench: trench, cells: cells, colliders: colliders, update: update
    };
  };

  DW._decorInternals = { terrainColor: terrainColor, addSpire: addSpire, buildCoralCluster: buildCoralCluster, makeSwayMat: makeSwayMat };
})();
