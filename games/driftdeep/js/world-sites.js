/* Driftdeep — wrecks, energy cells, harvest nodes. */
(function () {
  "use strict";
  var DW = window.DDWorld;
  var T = window.THREE;
  var U = DW.U, G = DW.GEO;
  var clamp = U.clamp, lin = U.lin, mixc = U.mixc, mulc = U.mulc, TAU = U.TAU, PI = U.PI, hash2 = U.hash2;
  var floorY = DW.floorY;

  function makeMatrix(pos, e) {
    var m = new T.Matrix4();
    m.compose(pos, new T.Quaternion().setFromEuler(new T.Euler(e[0], e[1], e[2], e[3] || "YXZ")), new T.Vector3(1, 1, 1));
    return m;
  }
  function localToWorld(m, x, y, z) {
    var v = new T.Vector3(x, y, z).applyMatrix4(m);
    return { x: v.x, y: v.y, z: v.z };
  }

  /* ------------------------------------------------------------- cargo wreck */
  var CARGO_POS = new T.Vector3(-42, floorY(-42, -38) + 2.35, -38);
  var CARGO_EULER = [-0.06, 0.62, 0.13, "YXZ"];
  var CARGO_MATRIX = makeMatrix(CARGO_POS, CARGO_EULER);
  var CARGO_CELL_LOCAL = [0.35, 0.32, 0.85];

  function ellRing(z, rx, ry, cx, cy, sides) {
    var row = [];
    for (var i = 0; i < sides; i++) { var a = i / sides * TAU; row.push([cx + Math.cos(a) * rx, cy + Math.sin(a) * ry, z]); }
    return row;
  }

  /* Torn upper-hull canopy bridging a broken hold. Leaves the sides open. */
  function gapRoofGeo(zs, rxs, rys, sideN, colorFn, seed) {
    var rings = [], rows = zs.length, i, k;
    for (i = 0; i < rows; i++) {
      var f0 = 0.16 + 0.035 * Math.sin(i * 2.1 + seed), f1 = 0.16 + 0.035 * Math.cos(i * 1.6 + seed * 1.7);
      var a0 = f0 * Math.PI, a1 = Math.PI - f1 * Math.PI;
      var row = [];
      for (k = 0; k <= sideN; k++) {
        var a = a0 + (a1 - a0) * (k / sideN);
        row.push([Math.cos(a) * rxs[i], Math.sin(a) * rys[i], zs[i]]);
      }
      rings.push(row);
    }
    return G.loftRings(rings, function (ri, ki, p) { return colorFn(ri, ki, p, rings[ri]); }, { closed: false });
  }

  function cargoRoofColor(ri, ki, p, row) {
    var cream = lin(0xeadfc8), gold = lin(0xffbf66);
    if (p[1] > 1.62) return mulc((ri % 2 ? cream : gold), 0.86 + 0.18 * hash2(ri + 2, ki + 5));
    var pal = [lin(0xb85a32), lin(0x9a4b2d), lin(0x3f566a), lin(0x2e7378), lin(0xc2693b)];
    var c = pal[(ri * 3 + (ki >> 1)) % pal.length];
    var edge = ki === 0 || ki === row.length - 1;
    if (edge) c = mixc(c, lin(0x27384a), 0.55);
    return mulc(c, 0.82 + 0.28 * hash2(ri * 5 + 3, ki * 7 + 1));
  }

  function trenchRoofColor(ri, ki, p, row) {
    var pale = lin(0xb9cfd8), cyan = lin(0x45c7da);
    if (p[1] > 1.06) return mulc((ri % 2 ? pale : cyan), 0.7 + 0.2 * hash2(ri + 1, ki + 2));
    var pal = [lin(0x274462), lin(0x2e6076), lin(0x3a4d68), lin(0x8d5b49), lin(0x4b2f5e)];
    var c = pal[(ri * 2 + (ki >> 1)) % pal.length];
    if (ki === 0 || ki === row.length - 1) c = mixc(c, lin(0x1a2a3d), 0.6);
    return mulc(c, 0.82 + 0.26 * hash2(ri * 7 + 2, ki * 5 + 4));
  }

  function cargoColor(ri, ki, p, z, sideN) {
    var a = ki / sideN * TAU, sy = Math.sin(a), sector = Math.floor(ki / 2) % 5;
    var pal = [lin(0xb85a32), lin(0x984a2c), lin(0x3f566a), lin(0xc66d3f), lin(0x2e7378)];
    var c;
    if (sy < -0.32) c = mixc(lin(0x2b6568), lin(0x7a4630), 0.35 + 0.4 * hash2(ri + 3, ki + 9));
    else if (sy > 0.72) c = mixc(lin(0x54677a), lin(0xa85a36), 0.3 + 0.5 * hash2(ri + 8, ki));
    else c = pal[sector];
    var k = 0.82 + 0.26 * hash2(ri * 7 + 1, ki * 3 + 2);
    if (ki === 2 || ki === 10) k *= 0.74;
    return mulc(c, k);
  }

  function crateGeo(w, h, d, panel, trim, opts) {
    return G.pillowGeo(w, h, d, function (ri, ki, p) {
      if (Math.abs(p[0]) > w * 0.32 || Math.abs(p[1]) > h * 0.3) return trim;
      return hash2(ri, ki) > 0.75 ? mulc(panel, 0.86) : panel;
    }, Object.assign({ seg: 14, power: 5.2, steps: 8 }, opts || {}));
  }

  function buildCargoParts() {
    var parts = [], sides = DW.LOW_SPEC ? 10 : 18, i;
    var zA = [-6.4, -5.9, -4.8, -3.2, -1.6, -0.55];
    var rxA = [1.25, 1.95, 2.33, 2.42, 2.32, 2.16], ryA = [1.15, 1.72, 1.95, 2.0, 1.92, 1.8], cyA = [0.2, 0.12, 0.06, 0.04, 0.02, 0.0];
    var ringsA = zA.map(function (z, k) { return ellRing(z, rxA[k], ryA[k], 0, cyA[k], sides); });
    parts.push(G.loftRings(ringsA, function (ri, ki, p) { return cargoColor(ri, ki, p, p[2], sides); }, { capStart: true, capEnd: false }));

    var zB = [2.95, 4.0, 5.2, 6.2, 6.85];
    var rxB = [1.98, 1.95, 1.55, 0.9, 0.25], ryB = [1.72, 1.65, 1.32, 0.82, 0.28];
    var cxB = [0, 0.1, 0.25, 0.42, 0.52], cyB = [0, 0.06, 0.12, 0.18, 0.22];
    var ringsB = zB.map(function (z, k) { return ellRing(z, rxB[k], ryB[k], cxB[k], cyB[k], sides); });
    parts.push(G.loftRings(ringsB, function (ri, ki, p) { return cargoColor(ri + 5, ki, p, p[2], sides); }, { capStart: false, capEnd: true }));

    /* torn upper-hull canopy with open sides */
    parts.push(gapRoofGeo([-0.55, -0.1, 0.5, 1.1, 1.7, 2.3, 2.95], [2.14, 2.1, 2.06, 2.02, 2.0, 1.97, 1.95], [1.8, 1.79, 1.77, 1.76, 1.74, 1.72, 1.7], DW.LOW_SPEC ? 8 : 14, cargoRoofColor, 1.3));
    /* exposed ribs across the broken hold */
    var ribCols = [lin(0x3e5165), lin(0xb25c35), lin(0x4f6375), lin(0x9a4c2e)];
    var ribZ = [-0.55, 2.93];
    for (i = 0; i < ribZ.length; i++) {
      var rg = G.torusGeo(i === 0 || i === 3 ? 1.98 : 2.02, 0.12, 18, 6, function (ri, ki) { return ribCols[(ri + i) % ribCols.length]; }, "z");
      parts.push(G.xformGeo(rg, [cxB[0] * 0, 0.03, ribZ[i]], [0, 0, 0], [1, i === 3 ? 0.86 : 0.86, 1]));
    }
    /* deck and keel */
    parts.push(G.xformGeo(crateGeo(3.25, 0.24, 3.2, lin(0x55483f), lin(0x405264)), [0, -1.12, 1.15], [0, 0, 0], [1, 1, 1]));
    parts.push(G.xformGeo(crateGeo(0.22, 0.95, 2.6, lin(0x3b4d60), lin(0xa15330)), [0, -1.82, -3.2], [0, 0, 0], [1, 1, 1]));

    /* cargo crates in and around the hold */
    var orange = lin(0xff8a3e), teal = lin(0x2bb0a7), cream = lin(0xf0d9a8), navy = lin(0x314963), gold = lin(0xffc05e);
    parts.push(G.xformGeo(crateGeo(0.98, 0.84, 0.86, cream, orange), [-1.0, -0.48, 0.42], [0.06, 0.35, 0.12], [1, 1, 1]));
    parts.push(G.xformGeo(crateGeo(0.78, 0.68, 0.72, teal, cream), [-0.92, 0.28, 0.34], [0.18, 0.62, 0.28], [1, 1, 1]));
    parts.push(G.xformGeo(crateGeo(1.0, 0.82, 0.9, orange, navy), [0.98, -0.58, 2.02], [-0.08, -0.4, 0.08], [1, 1, 1]));
    parts.push(G.xformGeo(crateGeo(0.86, 0.72, 0.78, teal, gold), [2.92, -2.25, 1.65], [0.22, 0.5, 0.12], [1, 1, 1]));
    parts.push(G.xformGeo(crateGeo(0.72, 0.58, 0.66, cream, teal), [-2.9, -2.3, 1.0], [-0.1, 0.9, 0.2], [1, 1, 1]));
    parts.push(G.xformGeo(crateGeo(0.7, 0.55, 0.64, orange, navy), [-.2, -1.55, -0.3], [0.05, 0.4, 0.02], [1, 1, 1]));

    /* bridge cabin with roof */
    parts.push(G.xformGeo(crateGeo(2.1, 1.22, 2.3, lin(0x3c5268), lin(0x22344a)), [-0.15, 2.08, -3.45], [0.02, 0.04, 0.01], [1, 1, 1]));
    parts.push(G.xformGeo(crateGeo(2.32, 0.16, 2.5, lin(0xddd4c2), lin(0xb85c36)), [-0.15, 2.74, -3.45], [0.02, 0.04, 0.01], [1, 1, 1]));
    /* broken derrick mast */
    var mg = new G.GeoBuilder();
    var steel = lin(0x7c8c99), rust = lin(0x9c5032), pale = lin(0xe2d8c4);
    mg.addTube([[-0.45, 2.75, -4.35], [-0.15, 4.3, -4.8], [0.38, 6.25, -5.3]], [0.2, 0.14, 0.085], 6, rust, steel, pale, false);
    mg.addTube([[-0.65, 5.45, -5.08], [0.38, 5.95, -5.28], [1.5, 5.6, -5.0]], [0.075, 0.095, 0.07], 5, rust, steel, steel, false);
    mg.addTube([[1.42, 5.6, -5.0], [2.2, 4.0, -3.6], [2.15, 1.7, -2.6]], [0.045, 0.045, 0.04], 4, steel, steel, pale, false);
    mg.addTube([[-0.95, 3.0, -2.35], [-0.25, 3.15, -2.28]], [0.07, 0.07], 5, steel, rust, rust, false);
    parts.push(mg.geo());
    /* stern thruster bell and fins */
    parts.push(G.xformGeo(G.torusGeo(0.86, 0.23, 16, 7, function (ri, ki) { return (ri % 5 < 2) ? rust : steel; }, "z"), [0, 0.2, -6.48], [0, 0, 0], [1, 1, 1]));
    parts.push(G.xformGeo(G.torusGeo(0.62, 0.12, 14, 6, function () { return lin(0x263746); }, "z"), [0, 0.2, -6.52], [0, 0, 0], [1, 1, 1]));
    parts.push(G.xformGeo(crateGeo(0.18, 1.15, 2.2, lin(0x354a60), lin(0x9a5032)), [0, -1.95, -3.5], [0, 0, 0], [1, 1, 1]));
    parts.push(G.xformGeo(crateGeo(1.4, 0.16, 1.5, lin(0x3c5168), rust), [-1.85, 0.28, -2.8], [0.05, 0.12, 0.35], [1, 1, 1]));
    parts.push(G.xformGeo(crateGeo(1.4, 0.16, 1.5, lin(0x3c5168), rust), [1.85, 0.28, -2.8], [-0.05, -0.12, -0.35], [1, 1, 1]));
    /* loose hull plates */
    parts.push(G.xformGeo(crateGeo(1.25, 0.11, 0.95, lin(0x98512f), lin(0x4b5f71)), [1.95, 0.7, -0.35], [0.5, 0.1, 0.8], [1, 1, 1]));
    parts.push(G.xformGeo(crateGeo(1.05, 0.1, 0.8, lin(0x356f72), rust), [-1.95, -0.1, 2.85], [0.2, 0.6, 0.55], [1, 1, 1]));
    parts.push(G.xformGeo(crateGeo(1.0, 0.1, 0.8, lin(0x41566a), lin(0xbd6438)), [0.95, -1.55, 2.55], [0.15, -0.2, 0.1], [1, 1, 1]));
    return parts;
  }

  DW.buildCargoWreck = function (scene, colliders) {
    var parts = buildCargoParts();
    var glowParts = [];
    /* cabin and hull lights stay faintly alive */
    var gg = new G.GeoBuilder();
    var warm = lin(0xffc46b), dimWarm = lin(0xd8934c), cyan = lin(0x63dcec);
    gg.addBlob(-0.62, 2.3, -2.27, 0.2, 0.16, 0.08, warm, dimWarm, 7, 3);
    gg.addBlob(0.35, 2.3, -2.27, 0.2, 0.16, 0.08, warm, dimWarm, 7, 3);
    gg.addBlob(2.23, 0.4, -2.3, 0.1, 0.16, 0.2, cyan, cyan, 6, 3);
    gg.addBlob(-2.33, 0.2, -1.6, 0.08, 0.16, 0.2, cyan, cyan, 6, 3);
    gg.addBlob(0.6, 1.8, 0.4, 0.09, 0.09, 0.09, warm, warm, 5, 3);
    glowParts.push(gg.geo());

    var mat = DW.smat({ vertexColors: true, roughness: 0.62, metalness: 0.3, side: T.DoubleSide });
    var geo = G.mergeAll(parts);
    var mesh = new T.Mesh(geo, mat);
    mesh.castShadow = true; mesh.receiveShadow = true;
    var group = new T.Group();
    group.position.copy(CARGO_POS);
    group.rotation.set(CARGO_EULER[0], CARGO_EULER[1], CARGO_EULER[2], "YXZ");
    group.add(mesh);
    var glowMesh = new T.Mesh(G.mergeAll(glowParts), new T.MeshBasicMaterial({ vertexColors: true, toneMapped: false }));
    group.add(glowMesh);
    scene.add(group);
    /* solid hull halves: the wreck blocks swimmers and subs, and opens only through the torn hold */
    if (colliders) {
      var cA = localToWorld(CARGO_MATRIX, 0, 0, -3.4), cB = localToWorld(CARGO_MATRIX, 0.2, 0.08, 4.35), cC = localToWorld(CARGO_MATRIX, -0.15, 2.2, -3.45);
      colliders.push({ x: cA.x, z: cA.z, r: 2.45, yMin: cA.y - 2.2, yMax: cA.y + 2.2, wreck: true });
      colliders.push({ x: cB.x, z: cB.z, r: 2.15, yMin: cB.y - 1.95, yMax: cB.y + 1.95, wreck: true });
      colliders.push({ x: cC.x, z: cC.z, r: 1.55, yMin: cC.y - 0.7, yMax: cC.y + 0.7, wreck: true });
    }
    return { group: group, mesh: mesh, cellWorld: localToWorld(CARGO_MATRIX, CARGO_CELL_LOCAL[0], CARGO_CELL_LOCAL[1], CARGO_CELL_LOCAL[2]) };
  };

  /* ------------------------------------------------------------- trench wreck */
  var TRENCH_POS = new T.Vector3(34, floorY(34, -64) + 2.8, -64);
  var TRENCH_EULER = [-0.28, -0.95, 0.3, "YXZ"];
  var TRENCH_MATRIX = makeMatrix(TRENCH_POS, TRENCH_EULER);
  var TRENCH_CELL_LOCAL = [0.15, 0.35, 0.85];

  function trenchColor(ri, ki, p, z, sideN) {
    var a = ki / sideN * TAU, sy = Math.sin(a), sector = Math.floor(ki / 2) % 5;
    var pal = [lin(0x274462), lin(0x2e6076), lin(0x3a4d68), lin(0x8d5b49), lin(0x57284a)];
    var c;
    if (sy < -0.3) c = mixc(lin(0x1f3a50), lin(0x5b3f55), 0.35 + 0.4 * hash2(ri + 4, ki + 2));
    else if (sy > 0.76) c = mixc(lin(0x6d7f8f), lin(0x2f5f78), 0.4 + 0.4 * hash2(ri, ki + 5));
    else c = pal[sector];
    var k = 0.8 + 0.26 * hash2(ri * 5 + 2, ki * 3 + 7);
    if (ki === 1 || ki === 9) k *= 0.72;
    return mulc(c, k);
  }

  DW.buildTrenchWreck = function (scene, colliders) {
    var parts = [], sides = DW.LOW_SPEC ? 9 : 16, i;
    var zA = [-4.6, -4.0, -2.8, -1.3, -0.45];
    var rxA = [0.85, 1.42, 1.7, 1.76, 1.65], ryA = [0.8, 1.15, 1.4, 1.46, 1.36];
    var ringsA = zA.map(function (z, k) { return ellRing(z, rxA[k], ryA[k], 0, 0, sides); });
    parts.push(G.loftRings(ringsA, function (ri, ki, p) { return trenchColor(ri, ki, p, p[2], sides); }, { capStart: true, capEnd: false }));
    var zB = [2.1, 2.85, 3.65, 4.4, 4.95];
    var rxB = [1.6, 1.52, 1.22, 0.75, 0.2], ryB = [1.32, 1.25, 1.0, 0.64, 0.24];
    var cxB = [0, 0.05, 0.12, 0.2, 0.26], cyB = [0, 0.05, 0.09, 0.14, 0.16];
    var ringsB = zB.map(function (z, k) { return ellRing(z, rxB[k], ryB[k], cxB[k], cyB[k], sides); });
    parts.push(G.loftRings(ringsB, function (ri, ki, p) { return trenchColor(ri + 5, ki, p, p[2], sides); }, { capStart: false, capEnd: true }));

    var steel = lin(0x60778a), dark = lin(0x263a4e), rust = lin(0x8c5744), pale = lin(0xcbd5d8), cyan = lin(0x52c5d8);
    parts.push(gapRoofGeo([-0.45, 0.1, 0.75, 1.4, 2.1], [1.62, 1.59, 1.57, 1.55, 1.53], [1.36, 1.34, 1.32, 1.3, 1.28], DW.LOW_SPEC ? 7 : 12, trenchRoofColor, 2.6));
    var ribZ = [-0.45, 2.1];
    for (i = 0; i < ribZ.length; i++) {
      parts.push(G.xformGeo(G.torusGeo(i === 0 || i === 2 ? 1.54 : 1.58, 0.1, 16, 6, function (ri) { return (ri + i) % 3 === 0 ? rust : steel; }, "z"), [0, 0, ribZ[i]], [0, 0, 0], [1, 0.85, 1]));
    }
    /* deck and central keel */
    parts.push(G.xformGeo(crateGeo(2.6, 0.2, 2.55, lin(0x334458), lin(0x7a5340)), [0, -0.92, 0.82], [0, 0, 0], [1, 1, 1]));
    parts.push(G.xformGeo(crateGeo(0.16, 0.7, 2.3, lin(0x253548), steel), [0, -1.5, -2.6], [0, 0, 0], [1, 1, 1]));
    /* cockpit canopy bubble */
    var canopy = G.blobGeo(0.16, 0.62, 3.72, 0.82, 0.7, 0.95, lin(0x57d5e2), lin(0x0d3650), 11, 6);
    parts.push(canopy);
    parts.push(G.xformGeo(G.torusGeo(0.78, 0.08, 14, 6, function (ri) { return ri % 4 === 0 ? pale : steel; }, "z"), [0.1, 0.35, 3.15], [0, 0, 0], [1, 0.82, 1]));
    /* tail fins and stabilisers */
    parts.push(G.xformGeo(crateGeo(0.16, 1.25, 1.75, lin(0x24405a), cyan), [0, 1.75, -3.7], [0.25, 0, 0], [1, 1, 1]));
    parts.push(G.xformGeo(crateGeo(1.7, 0.14, 1.45, lin(0x27445e), rust), [-1.55, -0.1, -2.7], [0.05, 0.1, 0.38], [1, 1, 1]));
    parts.push(G.xformGeo(crateGeo(1.7, 0.14, 1.45, lin(0x27445e), rust), [1.55, -0.1, -2.7], [-0.05, -0.1, -0.38], [1, 1, 1]));
    /* snapped antenna array */
    var mg = new G.GeoBuilder();
    mg.addTube([[0.25, 1.2, -2.15], [-0.15, 2.55, -2.55], [-0.7, 4.2, -3.1]], [0.13, 0.09, 0.055], 6, rust, steel, pale, false);
    mg.addTube([[-1.05, 3.68, -2.95], [-0.7, 4.08, -3.08], [-0.2, 4.25, -2.85]], [0.05, 0.065, 0.045], 5, steel, steel, pale, false);
    parts.push(mg.geo());
    /* crates and broken plates inside the hold */
    var orange = lin(0xe9833f), cream = lin(0xdacba9), teal = lin(0x2696a0), gold = lin(0xf3b558);
    parts.push(G.xformGeo(crateGeo(0.82, 0.7, 0.76, teal, cream), [-0.85, -0.42, 0.6], [0.08, 0.4, 0.1], [1, 1, 1]));
    parts.push(G.xformGeo(crateGeo(0.74, 0.64, 0.7, orange, dark), [0.95, -0.48, 1.75], [-0.05, -0.35, 0.05], [1, 1, 1]));
    parts.push(G.xformGeo(crateGeo(0.7, 0.58, 0.68, cream, teal), [-0.65, 0.22, 0.52], [0.15, 0.75, 0.22], [1, 1, 1]));
    parts.push(G.xformGeo(crateGeo(0.95, 0.1, 0.8, rust, steel), [1.65, 0.35, 0.1], [0.3, 0.2, 0.55], [1, 1, 1]));
    parts.push(G.xformGeo(crateGeo(0.9, 0.1, 0.75, steel, rust), [-1.6, -0.35, 2.4], [0.15, -0.3, -0.4], [1, 1, 1]));
    parts.push(G.xformGeo(crateGeo(0.65, 0.52, 0.6, gold, dark), [2.35, -2.12, 1.9], [0.2, 0.7, 0.1], [1, 1, 1]));

    var gg = new G.GeoBuilder();
    gg.addBlob(1.68, 0.28, -1.8, 0.07, 0.14, 0.18, cyan, cyan, 6, 3);
    gg.addBlob(-1.68, 0.24, -1.2, 0.07, 0.14, 0.18, cyan, cyan, 6, 3);
    gg.addBlob(0.75, 1.36, -2.05, 0.09, 0.09, 0.09, cyan, cyan, 5, 3);
    gg.addBlob(-0.6, 1.2, 0.3, 0.08, 0.08, 0.08, gold, gold, 5, 3);

    var mat = DW.smat({ vertexColors: true, roughness: 0.55, metalness: 0.36, side: T.DoubleSide });
    var mesh = new T.Mesh(G.mergeAll(parts), mat);
    mesh.castShadow = true; mesh.receiveShadow = true;
    var group = new T.Group();
    group.position.copy(TRENCH_POS);
    group.rotation.set(TRENCH_EULER[0], TRENCH_EULER[1], TRENCH_EULER[2], "YXZ");
    group.add(mesh);
    var glowMesh = new T.Mesh(G.mergeAll([gg.geo()]), new T.MeshBasicMaterial({ vertexColors: true, toneMapped: false }));
    group.add(glowMesh);
    scene.add(group);
    /* solid hull halves and tail fin: enter the hold from its open side */
    if (colliders) {
      var tA = localToWorld(TRENCH_MATRIX, 0, 0, -2.55), tB = localToWorld(TRENCH_MATRIX, 0.1, 0.15, 3.4), tF = localToWorld(TRENCH_MATRIX, 0, 1.75, -3.7);
      colliders.push({ x: tA.x, z: tA.z, r: 1.85, yMin: tA.y - 1.75, yMax: tA.y + 1.75, wreck: true });
      colliders.push({ x: tB.x, z: tB.z, r: 1.75, yMin: tB.y - 1.6, yMax: tB.y + 2.1, wreck: true });
      colliders.push({ x: tF.x, z: tF.z, r: 1.15, yMin: tF.y - 0.75, yMax: tF.y + 0.9, wreck: true });
    }
    return { group: group, mesh: mesh, cellWorld: localToWorld(TRENCH_MATRIX, TRENCH_CELL_LOCAL[0], TRENCH_CELL_LOCAL[1], TRENCH_CELL_LOCAL[2]) };
  };

  var cargoC = localToWorld(CARGO_MATRIX, CARGO_CELL_LOCAL[0], CARGO_CELL_LOCAL[1], CARGO_CELL_LOCAL[2]);
  var trenchC = localToWorld(TRENCH_MATRIX, TRENCH_CELL_LOCAL[0], TRENCH_CELL_LOCAL[1], TRENCH_CELL_LOCAL[2]);
  DW.CELL_POS = {
    cargo: { x: cargoC.x, y: cargoC.y, z: cargoC.z },
    trench: { x: trenchC.x, y: trenchC.y, z: trenchC.z }
  };
  /* open-side approach directions (local +X of each wreck) */
  DW.CELL_APPROACH = {
    cargo: { x: Math.cos(0.62), z: -Math.sin(0.62) },
    trench: { x: Math.cos(-0.95), z: -Math.sin(-0.95) }
  };

  /* ------------------------------------------------------------- energy cells */
  DW.buildCells = function (scene, env) {
    var coreGB = new G.GeoBuilder();
    coreGB.addTube([[0, -0.46, 0], [0, -0.3, 0], [0, 0, 0], [0, 0.3, 0], [0, 0.46, 0]], [0.07, 0.19, 0.26, 0.19, 0.07], 6, lin(0xeaffff), lin(0x74efff), lin(0xffffff), true);
    /* two energy bands */
    coreGB.addTube([[0, -0.22, 0], [0, -0.17, 0]], [0.275, 0.275], 10, lin(0xffd27a), lin(0xff9b45), lin(0xffd27a), false);
    coreGB.addTube([[0, 0.17, 0], [0, 0.22, 0]], [0.275, 0.275], 10, lin(0xffd27a), lin(0xff9b45), lin(0xffd27a), false);
    var coreGeo = coreGB.geo();
    var coreMat = new T.MeshBasicMaterial({ vertexColors: true, toneMapped: false });

    var rg1 = G.torusGeo(0.44, 0.055, 18, 7, function (ri, ki) { return (ri + (ki > 3 ? 1 : 0)) % 3 === 0 ? lin(0x9fefff) : lin(0xffb45e); }, "y");
    var rg2 = G.torusGeo(0.37, 0.04, 16, 6, function () { return lin(0x9fb5c7); }, "x");
    var ringGeo = G.mergeAll([rg1, rg2]);
    var ringMat = DW.smat({ vertexColors: true, roughness: 0.32, metalness: 0.55, side: T.DoubleSide });

    var ids = ["cargo", "trench"];
    return ids.map(function (id, i) {
      var p = DW.CELL_POS[id];
      var group = new T.Group();
      group.position.set(p.x, p.y, p.z);
      var ring = new T.Mesh(ringGeo, ringMat); ring.castShadow = false; group.add(ring);
      var inner = new T.Group(); var core = new T.Mesh(coreGeo, coreMat); inner.add(core); group.add(inner);
      var haloMat = new T.SpriteMaterial({ map: env.texSoft, color: 0x62eaff, transparent: true, opacity: 0.5, depthWrite: false, blending: T.AdditiveBlending, fog: false });
      var halo = new T.Sprite(haloMat); halo.scale.set(4.8, 4.8, 1); halo.renderOrder = 5; group.add(halo);
      scene.add(group);
      var light = new T.PointLight(0x67e8ff, 8, 14, 2); light.position.set(p.x, p.y + 0.25, p.z); scene.add(light);
      return { id: id, x: p.x, y: p.y, z: p.z, group: group, ring: ring, inner: inner, core: core, halo: halo, light: light, taken: false };
    });
  };

  /* ------------------------------------------------------------- harvest nodes */
  var NODE_RAW = [
    ["scrap", 4.6, 12.8], ["scrap", -4.9, 12.1], ["scrap", 7.2, 5.2], ["scrap", -9.5, -2.5],
    ["scrap", -24.5, -9.5], ["scrap", -36, -27], ["scrap", -40.2, -31.8], ["scrap", -46.8, -40.6],
    ["scrap", 24, -37.5], ["scrap", 29.5, -58.2], ["scrap", 16, -20],
    ["quartz", -5.2, 5.4], ["quartz", 5.8, 15.8], ["quartz", 9.6, 0.4], ["quartz", -12.5, 3.0],
    ["quartz", -29, -14], ["quartz", -35, -23.5], ["quartz", -44.5, -34.2], ["quartz", -38.5, -42],
    ["quartz", 22, -44], ["quartz", 31, -56.8], ["quartz", 35.5, -67.5],
    ["kelp", 3.4, 8.2], ["kelp", -3.8, 14.2], ["kelp", -9.5, -8.5], ["kelp", -23, -7.5],
    ["kelp", -30, -18], ["kelp", -36, -30], ["kelp", 18, -34.5], ["kelp", 28, -59.5],
    ["bio", 6.6, 9.6], ["bio", -6.8, 9.2], ["bio", -7.8, -5.5], ["bio", -26.5, -15],
    ["bio", -41, -36.5], ["bio", 20, -40.5], ["bio", 31.5, -60.5],
    /* wider shelf: one new ore per biome plus a short starter trail */
    ["copper", -14, 4.5], ["copper", -17, -2.8], ["copper", 42, 2], ["copper", 56, 10], ["copper", 68, -2], ["copper", 72, 16], ["copper", 60, 22],
    ["lumen", -44, 44], ["lumen", -52, 54], ["lumen", -62, 48], ["lumen", -58, 62], ["lumen", -68, 56], ["lumen", -72, -50], ["lumen", -62, -66], ["lumen", -76, -64],
    ["salt", 68, 62], ["salt", 82, 70], ["salt", 94, 82], ["salt", 76, 88], ["salt", 98, 70], ["salt", 86, 58],
    ["salt", 8, 74], ["salt", 20, 88], ["salt", -2, 88],
    ["crystal", 62, -64], ["crystal", 74, -76], ["crystal", 86, -70], ["crystal", 80, -86], ["crystal", 92, -80],
    ["crystal", -8, -96], ["crystal", -20, -108], ["crystal", -30, -98], ["crystal", 4, -108],
    ["crystal", -68, -94], ["crystal", -80, -102], ["crystal", -64, -108], ["crystal", 27, -74], ["crystal", 40, -70],
    /* outer ring: nickel on the coral and frost shelves, sulfur by the vents, ion cells in the deep */
    ["nickel", 150, 10], ["nickel", 156, 28], ["nickel", 142, 36], ["nickel", 164, 18],
    ["nickel", -20, -160], ["nickel", -8, -168], ["nickel", -32, -170], ["nickel", -14, -172],
    ["nickel", -150, -72], ["nickel", -158, -86], ["nickel", -142, -92],
    ["nickel", 42, 158], ["nickel", 52, 166], ["nickel", 34, 160],
    ["sulfur", -14, -158], ["sulfur", -26, -160], ["sulfur", 152, 12], ["sulfur", 146, 26],
    ["sulfur", -152, -84], ["sulfur", -144, -70], ["sulfur", -160, -94], ["sulfur", -146, -98],
    ["sulfur", 36, 168], ["sulfur", 48, 162], ["sulfur", 40, 176], ["sulfur", 50, 172],
    ["sulfur", 152, -150], ["sulfur", 160, -140], ["sulfur", 144, -160],
    ["sulfur", -152, 148], ["sulfur", -160, 138], ["sulfur", -144, 156],
    ["ion", 48, 172], ["ion", 38, 156], ["ion", 54, 160], ["ion", 36, 176],
    ["ion", 140, -150], ["ion", 164, -146], ["ion", 156, -164], ["ion", 146, -136],
    ["ion", -156, 142], ["ion", -144, 152]
  ];
  DW.RES_ALL = ["scrap", "quartz", "kelp", "bio", "copper", "lumen", "salt", "crystal", "nickel", "sulfur", "ion"];
  var NODE_META = {
    scrap: { label: "Scrap", off: 0.85, scale: 1.0, halo: 0xffc46b, haloScale: 1.45, color: 0xffc46b },
    quartz: { label: "Quartz", off: 0.95, scale: 1.06, halo: 0x62eaff, haloScale: 1.55, color: 0x62eaff },
    kelp: { label: "Kelp Fiber", off: 2.1, scale: 1.0, halo: 0xa8ff6b, haloScale: 1.35, color: 0xa8ff6b },
    bio: { label: "Bio-Gel", off: 1.0, scale: 1.0, halo: 0x4dffd0, haloScale: 1.45, color: 0x4dffd0 },
    copper: { label: "Copper", off: 0.8, scale: 1.0, halo: 0xff8f5a, haloScale: 1.4, color: 0xff8f5a },
    lumen: { label: "Lumen Pod", off: 0.9, scale: 1.05, halo: 0xb48cff, haloScale: 1.55, color: 0xb48cff },
    salt: { label: "Salt", off: 0.55, scale: 0.95, halo: 0xfff2c4, haloScale: 1.3, color: 0xfff2c4 },
    crystal: { label: "Deep Crystal", off: 0.85, scale: 1.08, halo: 0x8ffcff, haloScale: 1.6, color: 0x8ffcff },
    nickel: { label: "Nickel Ore", off: 0.82, scale: 1.02, halo: 0xc8f49a, haloScale: 1.45, color: 0xc8f49a },
    sulfur: { label: "Sulfur", off: 0.72, scale: 0.98, halo: 0xffe066, haloScale: 1.4, color: 0xffe066 },
    ion: { label: "Ion Cell", off: 0.88, scale: 1.06, halo: 0xff9cf0, haloScale: 1.6, color: 0xff9cf0 }
  };
  DW.NODE_META = NODE_META;

  DW.nodeDefs = function () {
    var counters = {};
    return NODE_RAW.map(function (r, i) {
      var res = r[0], x = r[1], z = r[2], meta = NODE_META[res];
      var idx = counters[res] = (counters[res] == null ? 0 : counters[res] + 1);
      var fy = floorY(x, z);
      return { id: res + "-" + idx, res: res, x: x, y: fy + meta.off, z: z, baseY: fy + meta.off, label: meta.label, phase: (i * 1.73) % TAU };
    });
  };

  function nodeGeometry(res) {
    var L = DW.LOW_SPEC;
    if (res === "scrap") {
      var steel = lin(0x7d909e), teal = lin(0x39a6a3), rust = lin(0xc26338), gold = lin(0xffbe62), dark = lin(0x2a3948);
      var p1 = G.pillowGeo(0.96, 0.15, 0.62, function (ri, ki, p) { return Math.abs(p[0]) > 0.31 ? rust : teal; }, { seg: L ? 8 : 12, power: 5, steps: L ? 4 : 6 });
      p1 = G.xformGeo(p1, [-0.18, -0.18, 0.08], [0.32, 0.35, 0.32], [1, 1, 1]);
      var p2 = G.pillowGeo(0.78, 0.13, 0.5, function (ri, ki, p) { return Math.abs(p[0]) > 0.24 ? gold : steel; }, { seg: L ? 8 : 12, power: 5, steps: L ? 4 : 6 });
      p2 = G.xformGeo(p2, [0.16, 0.2, -0.08], [-0.3, -0.5, -0.25], [1, 1, 1]);
      var ring = G.xformGeo(G.torusGeo(0.24, 0.06, L ? 10 : 14, L ? 4 : 6, function (ri) { return ri % 4 === 0 ? rust : gold; }, "z"), [0.24, 0.02, 0.18], [1.15, 0.35, 0.2], [1, 1, 1]);
      var gb = new G.GeoBuilder();
      gb.addTube([[-0.34, -0.12, -0.26], [0.0, 0.08, 0.0], [0.34, 0.26, 0.26]], [0.06, 0.05, 0.045], L ? 4 : 6, steel, rust, gold, false);
      gb.addTube([[-0.2, 0.14, 0.26], [0.06, 0.28, 0.1], [0.32, 0.36, -0.12]], [0.045, 0.04, 0.035], L ? 4 : 6, teal, steel, gold, false);
      gb.addBlob(-0.2, -0.42, 0.05, 0.34, 0.22, 0.3, dark, lin(0x17222f), L ? 5 : 7, L ? 3 : 4);
      return G.mergeAll([p1, p2, ring, gb.geo()]);
    }
    if (res === "quartz") {
      var gb2 = new G.GeoBuilder();
      var deep = lin(0x177c9e), mid = lin(0x55d5ee), tip = lin(0xf2ffff);
      var sides = L ? 4 : 6;
      function shard(bx, by, bz, tx, ty, tz, r) {
        var pts = [[bx, by, bz], [bx + (tx - bx) * 0.42, by + (ty - by) * 0.42, bz + (tz - bz) * 0.42], [bx + (tx - bx) * 0.8, by + (ty - by) * 0.8, bz + (tz - bz) * 0.8], [tx, ty, tz]];
        gb2.addTube(pts, [r * 0.8, r, r * 0.72, r * 0.14], sides, deep, mid, tip, true);
      }
      shard(0, -0.55, 0, 0.02, 0.66, 0.02, 0.2);
      shard(-0.1, -0.5, 0.06, -0.42, 0.25, 0.14, 0.14);
      shard(0.08, -0.5, -0.06, 0.42, 0.2, -0.2, 0.13);
      shard(0.04, -0.52, 0.06, 0.1, 0.38, 0.42, 0.12);
      shard(-0.05, -0.52, -0.02, -0.2, 0.28, -0.36, 0.105);
      shard(0.0, -0.5, 0.02, 0.3, 0.5, 0.18, 0.075);
      gb2.addBlob(0, -0.56, 0, 0.5, 0.22, 0.45, lin(0x44556a), lin(0x1f2d3d), L ? 5 : 7, L ? 3 : 4);
      return gb2.geo();
    }
    if (res === "kelp") {
      var gb3 = new G.GeoBuilder();
      var dk = lin(0x2a4d24), md = lin(0x6da236), lt = lin(0xd6e56e), gold = lin(0xffd477);
      var stalks = L ? 4 : 5;
      for (var s = 0; s < stalks; s++) {
        var a = s / stalks * TAU + 0.4, bx = Math.cos(a) * 0.16, bz = Math.sin(a) * 0.16;
        var prev = null;
        for (var k = 0; k <= 4; k++) {
          var t = k / 4, cy = -0.82 + t * 1.62;
          var cx = bx + Math.sin(t * 3.2 + s * 1.7) * 0.2 * t, cz = bz + Math.cos(t * 2.6 + s * 1.3) * 0.16 * t;
          var ww = 0.16 * (1 - t * 0.45) + 0.03, sideX = -Math.sin(a) * ww, sideZ = Math.cos(a) * ww;
          var cc = mixc(mixc(dk, md, t), lt, t * t);
          if (t > 0.72) cc = mixc(cc, gold, (t - 0.72) * 1.8);
          var pL = [cx - sideX, cy, cz - sideZ], pR = [cx + sideX, cy, cz + sideZ];
          if (prev) gb3.quadC(prev[0], prev[1], pR, pL, prev[2], prev[2], cc, cc);
          prev = [pL, pR, cc];
        }
      }
      var tie = G.xformGeo(G.torusGeo(0.26, 0.055, L ? 10 : 14, L ? 4 : 6, function (ri) { return ri % 3 === 0 ? gold : lin(0x9c6b3a); }, "y"), [0, -0.58, 0], [0, 0, 0], [1, 1, 1]);
      return G.mergeAll([gb3.geo(), tie]);
    }
    if (res === "copper") {
      /* copper: rusty nodules clustered around a dark rock */
      var gbC = new G.GeoBuilder();
      var cop = lin(0xd9763c), copHi = lin(0xffc07a), copDk = lin(0x6e3a20), rockC = lin(0x4c5a66);
      gbC.addBlob(0, -0.5, 0, 0.5, 0.3, 0.46, rockC, lin(0x222e3a), L ? 5 : 7, L ? 3 : 4);
      var lumps = [[-0.26, -0.15, 0.1, 0.24], [0.2, -0.08, 0.18, 0.22], [0.06, 0.18, -0.12, 0.2], [-0.12, 0.1, -0.26, 0.16], [0.28, 0.14, -0.14, 0.14]];
      for (var ci = 0; ci < lumps.length; ci++) {
        var q = lumps[ci];
        gbC.addBlob(q[0], q[1], q[2], q[3], q[3] * 0.82, q[3] * 0.9, copHi, cop, L ? 5 : 7, L ? 3 : 4);
        gbC.addBlob(q[0] - q[3] * 0.3, q[1] - q[3] * 0.35, q[2] + q[3] * 0.2, q[3] * 0.5, q[3] * 0.4, q[3] * 0.5, cop, copDk, L ? 4 : 6, L ? 2 : 3);
      }
      return gbC.geo();
    }
    if (res === "lumen") {
      /* lumen pod: violet glow bulbs on a pale stalk */
      var gbL = new G.GeoBuilder();
      var stL = lin(0x4a3d78), midL = lin(0xb48cff), tipL = lin(0xf4e6ff), coreL = lin(0xffe8a8);
      gbL.addTube([[0, -0.9, 0], [0.04, -0.3, 0.03], [-0.03, 0.15, -0.02], [0.02, 0.5, 0.02]], [0.12, 0.1, 0.085, 0.05], L ? 4 : 6, stL, midL, tipL, false);
      gbL.addBlob(0.02, 0.52, 0.02, 0.3, 0.36, 0.3, tipL, midL, L ? 6 : 8, L ? 3 : 5);
      gbL.addBlob(-0.24, 0.1, 0.1, 0.19, 0.22, 0.19, midL, stL, L ? 5 : 7, L ? 2 : 4);
      gbL.addBlob(0.22, 0.02, -0.12, 0.17, 0.2, 0.17, midL, stL, L ? 5 : 7, L ? 2 : 4);
      gbL.addBlob(0.02, 0.56, 0.14, 0.12, 0.14, 0.12, coreL, tipL, L ? 4 : 6, L ? 2 : 3);
      gbL.addBlob(0, -0.82, 0, 0.42, 0.18, 0.38, lin(0x3a3060), lin(0x1c1838), L ? 5 : 7, L ? 3 : 4);
      return gbL.geo();
    }
    if (res === "salt") {
      /* salt: low white crystal crust */
      var gbS = new G.GeoBuilder();
      var sDk = lin(0xa8a08a), sMid = lin(0xf2ecd8), sTip = lin(0xffffff);
      var cubes = [[0, -0.22, 0, 0.3], [-0.28, -0.34, 0.14, 0.19], [0.26, -0.36, 0.1, 0.17], [0.08, -0.38, -0.24, 0.16], [-0.12, -0.4, -0.2, 0.12]];
      for (var si = 0; si < cubes.length; si++) {
        var cq = cubes[si];
        gbS.addBlob(cq[0], cq[1], cq[2], cq[3], cq[3] * 1.1, cq[3] * 0.9, sTip, sMid, L ? 4 : 6, L ? 3 : 4);
        gbS.addBlob(cq[0], cq[1] - cq[3] * 0.5, cq[2], cq[3] * 0.95, cq[3] * 0.5, cq[3] * 0.88, sMid, sDk, L ? 4 : 6, L ? 2 : 3);
      }
      return gbS.geo();
    }
    if (res === "crystal") {
      /* deep crystal: tall cyan shards with a hot core */
      var gbK = new G.GeoBuilder();
      var kDk = lin(0x165e7a), kMid = lin(0x55e6ff), kTip = lin(0xf2ffff), kCore = lin(0xffffff);
      var sidesK = L ? 4 : 6;
      function shardK(bx, by, bz, tx, ty, tz, r) {
        var pts = [[bx, by, bz], [bx + (tx - bx) * 0.4, by + (ty - by) * 0.4, bz + (tz - bz) * 0.4], [bx + (tx - bx) * 0.8, by + (ty - by) * 0.8, bz + (tz - bz) * 0.8], [tx, ty, tz]];
        gbK.addTube(pts, [r * 0.8, r, r * 0.68, r * 0.1], sidesK, kDk, kMid, kTip, true);
      }
      shardK(0, -0.75, 0, 0.04, 0.92, 0.02, 0.22);
      shardK(-0.12, -0.7, 0.08, -0.5, 0.4, 0.2, 0.16);
      shardK(0.1, -0.7, -0.08, 0.52, 0.34, -0.26, 0.15);
      shardK(0.04, -0.72, 0.08, 0.14, 0.56, 0.5, 0.13);
      shardK(-0.06, -0.72, -0.04, -0.26, 0.44, -0.44, 0.12);
      gbK.addBlob(0, -0.74, 0, 0.56, 0.24, 0.5, lin(0x3f586c), lin(0x1a2c3c), L ? 5 : 7, L ? 3 : 4);
      gbK.addBlob(0.02, 0.3, 0.02, 0.1, 0.16, 0.1, kCore, kMid, L ? 4 : 6, L ? 2 : 3);
      return gbK.geo();
    }
    if (res === "nickel") {
      var gbN = new G.GeoBuilder();
      var nHi = lin(0xd8f2a8), nLo = lin(0x6f8f4e), nRock = lin(0x4c5a5e), nDark = lin(0x28343a);
      gbN.addBlob(0, -0.6, 0, 0.62, 0.3, 0.54, nRock, nDark, L ? 6 : 8, L ? 3 : 4);
      gbN.addBlob(-0.22, -0.16, 0.1, 0.3, 0.28, 0.28, nHi, nLo, L ? 6 : 8, L ? 3 : 5);
      gbN.addBlob(0.24, 0.02, -0.1, 0.26, 0.24, 0.25, nHi, nLo, L ? 6 : 8, L ? 3 : 5);
      gbN.addBlob(0.02, 0.28, 0.14, 0.19, 0.22, 0.2, lin(0xf2ffd4), nLo, L ? 5 : 7, L ? 3 : 4);
      gbN.addTube([[-0.3, -0.4, -0.16], [0.2, 0.18, 0.06]], [0.05, 0.035], 4, nDark, nHi, nHi, false);
      return gbN.geo();
    }
    if (res === "sulfur") {
      var gbS = new G.GeoBuilder();
      var sHi = lin(0xfff09a), sMid = lin(0xf2c43c), sLo = lin(0x9c6a18), sDark = lin(0x3a2c1c);
      gbS.addBlob(0, -0.62, 0, 0.58, 0.26, 0.52, sDark, lin(0x1c1a18), L ? 6 : 8, L ? 3 : 4);
      gbS.addBlob(0, -0.12, 0, 0.4, 0.44, 0.4, sHi, sLo, L ? 6 : 9, L ? 4 : 6);
      gbS.addBlob(-0.26, -0.24, 0.2, 0.22, 0.26, 0.22, sMid, sLo, L ? 5 : 7, L ? 3 : 4);
      gbS.addBlob(0.28, -0.28, -0.14, 0.22, 0.22, 0.22, sMid, sLo, L ? 5 : 7, L ? 3 : 4);
      gbS.addBlob(0.04, 0.3, -0.06, 0.14, 0.18, 0.14, lin(0xfffbe0), sMid, L ? 4 : 6, L ? 2 : 3);
      return gbS.geo();
    }
    if (res === "ion") {
      var gbI = new G.GeoBuilder();
      var iHi = lin(0xffd6fa), iMid = lin(0xff6ae0), iLo = lin(0x7a2a9c), iRock = lin(0x3a4660);
      gbI.addBlob(0, -0.66, 0, 0.56, 0.24, 0.52, iRock, lin(0x161c2c), L ? 6 : 8, L ? 3 : 4);
      for (var ic = 0; ic < 3; ic++) {
        var ia = ic / 3 * TAU + 0.5, ix = Math.cos(ia) * 0.26, iz = Math.sin(ia) * 0.26;
        gbI.addTube([[ix, -0.5, iz], [ix * 0.9, 0.02, iz * 0.9], [ix * 0.6, 0.46, iz * 0.6]], [0.16, 0.14, 0.06], L ? 4 : 6, iRock, iLo, iMid, true);
      }
      gbI.addBlob(0, 0.12, 0, 0.2, 0.26, 0.2, iHi, iMid, L ? 5 : 7, L ? 3 : 4);
      return gbI.geo();
    }
    /* bio gel */
    var gb4 = new G.GeoBuilder();
    var stalkC = lin(0x164a52), midT = lin(0x24c8b6), tipT = lin(0xbcfff2), goldT = lin(0xffd477);
    function pod(px, py, pz, r, h, col) {
      var top = mixc(col, lin(0xffffff), 0.45), bot = mixc(col, stalkC, 0.5);
      gb4.addBlob(px, py, pz, r, h, r, top, bot, L ? 6 : 8, L ? 3 : 5);
      gb4.addTube([[px * 0.5, -0.88, pz * 0.5], [px * 0.8, py - h * 0.9, pz * 0.8], [px, py - h * 0.3, pz]], [0.07, 0.085, 0.06], L ? 4 : 5, stalkC, midT, midT, false);
      gb4.addBlob(px + r * 0.85, py + h * 0.2, pz + r * 0.25, r * 0.36, r * 0.34, r * 0.36, mixc(goldT, tipT, 0.5), goldT, L ? 5 : 6, L ? 2 : 3);
      gb4.addBlob(px - r * 0.5, py - h * 0.15, pz + r * 0.75, r * 0.27, r * 0.26, r * 0.27, tipT, tipT, L ? 5 : 6, L ? 2 : 3);
    }
    pod(0.0, 0.3, -0.05, 0.25, 0.36, midT);
    pod(-0.36, -0.02, 0.14, 0.2, 0.28, mixc(midT, lin(0x7dffca), 0.5));
    pod(0.3, 0.04, 0.26, 0.21, 0.3, mixc(midT, lin(0x57d7ff), 0.45));
    gb4.addBlob(0, -0.76, 0.1, 0.36, 0.2, 0.32, lin(0x3c6268), lin(0x1a303b), L ? 5 : 7, L ? 3 : 4);
    return gb4.geo();
  }

  DW.buildNodes = function (scene, env) {
    var list = DW.nodeDefs();
    var RESLIST = DW.RES_ALL;
    var groups = {};
    RESLIST.forEach(function (k) { groups[k] = []; });
    list.forEach(function (n) { groups[n.res].push(n); });
    var materials = {
      scrap: DW.smat({ vertexColors: true, roughness: 0.42, metalness: 0.62, side: T.DoubleSide }),
      quartz: DW.smat({ vertexColors: true, roughness: 0.2, metalness: 0.08, side: T.DoubleSide, emissive: new T.Color(0x1b93b3), emissiveIntensity: 0.75 }),
      kelp: DW.smat({ vertexColors: true, roughness: 0.72, metalness: 0.0, side: T.DoubleSide, emissive: new T.Color(0x123c18), emissiveIntensity: 0.75 }),
      bio: DW.smat({ vertexColors: true, roughness: 0.28, metalness: 0.02, side: T.DoubleSide, emissive: new T.Color(0x17c7b2), emissiveIntensity: 0.9 }),
      copper: DW.smat({ vertexColors: true, roughness: 0.38, metalness: 0.55, side: T.DoubleSide, emissive: new T.Color(0x431a0a), emissiveIntensity: 0.7 }),
      lumen: DW.smat({ vertexColors: true, roughness: 0.3, metalness: 0.02, side: T.DoubleSide, emissive: new T.Color(0x3b1e7a), emissiveIntensity: 0.95 }),
      salt: DW.smat({ vertexColors: true, roughness: 0.5, metalness: 0.02, side: T.DoubleSide, emissive: new T.Color(0x46402c), emissiveIntensity: 0.6 }),
      crystal: DW.smat({ vertexColors: true, roughness: 0.16, metalness: 0.1, side: T.DoubleSide, emissive: new T.Color(0x1a9fc4), emissiveIntensity: 0.95 }),
      nickel: DW.smat({ vertexColors: true, roughness: 0.36, metalness: 0.55, side: T.DoubleSide, emissive: new T.Color(0x24381a), emissiveIntensity: 0.6 }),
      sulfur: DW.smat({ vertexColors: true, roughness: 0.5, metalness: 0.05, side: T.DoubleSide, emissive: new T.Color(0x6a4a10), emissiveIntensity: 0.8 }),
      ion: DW.smat({ vertexColors: true, roughness: 0.2, metalness: 0.15, side: T.DoubleSide, emissive: new T.Color(0x5c1a6a), emissiveIntensity: 0.95 })
    };
    var haloGeo = new T.IcosahedronGeometry(1, 1);
    var batches = {};
    RESLIST.forEach(function (res) {
      var arr = groups[res], meta = NODE_META[res];
      var mesh = new T.InstancedMesh(nodeGeometry(res), materials[res], arr.length);
      mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
      mesh.frustumCulled = false; mesh.castShadow = false; mesh.receiveShadow = false;
      var haloMat = new T.MeshBasicMaterial({ color: meta.halo, transparent: true, opacity: 0.12, blending: T.AdditiveBlending, depthWrite: false, fog: true });
      var halo = new T.InstancedMesh(haloGeo, haloMat, arr.length);
      halo.instanceMatrix.setUsage(T.DynamicDrawUsage);
      halo.frustumCulled = false;
      arr.forEach(function (n, i) { n.resIndex = i; });
      batches[res] = { mesh: mesh, halo: halo, arr: arr };
      scene.add(halo); scene.add(mesh);
    });
    var dummy = new T.Object3D(), cullFwd = new T.Vector3();
    function refresh(time, cam) {
      /* Compact live instances to the front of each batch and drop nodes that
         sit past the fog's far plane or behind the camera, so hidden resources
         cost nothing to draw. */
      var cut2 = (cam && scene.fog) ? Math.pow(Math.max(20, scene.fog.far - 12), 2) : 1e12;
      var cx = cam ? cam.position.x : 0, cy = cam ? cam.position.y : 0, cz = cam ? cam.position.z : 0;
      if (cam) cam.getWorldDirection(cullFwd);
      RESLIST.forEach(function (res) {
        var b = batches[res], meta = NODE_META[res], k = 0;
        for (var i = 0; i < b.arr.length; i++) {
          var n = b.arr[i];
          if (n.taken) continue;
          if (cam) {
            var nx = n.x - cx, ny = n.y - cy, nz = n.z - cz;
            var nd2 = nx * nx + ny * ny + nz * nz;
            if (nd2 > cut2) continue;
            if (nx * cullFwd.x + ny * cullFwd.y + nz * cullFwd.z < -0.12 * Math.sqrt(nd2)) continue;
          }
          var bob = Math.sin(time * 1.45 + n.phase) * 0.07;
          dummy.position.set(n.x, n.y + bob, n.z);
          dummy.rotation.set(0, time * 0.32 + n.phase, 0);
          dummy.scale.set(meta.scale, meta.scale, meta.scale);
          dummy.updateMatrix(); b.mesh.setMatrixAt(k, dummy.matrix);
          var hs = meta.haloScale * (1 + 0.1 * Math.sin(time * 2.1 + n.phase));
          dummy.position.set(n.x, n.y + bob, n.z); dummy.rotation.set(0, 0, 0); dummy.scale.set(hs, hs, hs);
          dummy.updateMatrix(); b.halo.setMatrixAt(k, dummy.matrix);
          k++;
        }
        b.mesh.count = k; b.halo.count = k;
        b.mesh.instanceMatrix.needsUpdate = true;
        b.halo.instanceMatrix.needsUpdate = true;
      });
    }
    function hide(id) {
      for (var i = 0; i < list.length; i++) if (list[i].id === id) { list[i].taken = true; break; }
    }
    function reset(takenArr) {
      var set = {}; (takenArr || []).forEach(function (id) { set[id] = true; });
      list.forEach(function (n) { n.taken = !!set[n.id]; });
      refresh(0);
    }
    refresh(0);
    return { list: list, hide: hide, reset: reset, update: refresh, batches: batches };
  };

  DW._siteInternals = { makeMatrix: makeMatrix, localToWorld: localToWorld };
})();
