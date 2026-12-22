/* Driftdeep — the world above the tide: islands, sky, day and night, clouds,
   sun and moon, stars and the open-ocean surface seen from above.
   The underwater world lives in world-base.js; this module wraps its
   environment update so the camera can cross the waterline freely. */
(function () {
  "use strict";
  var DW = window.DDWorld, T = window.THREE, U = DW.U;
  var clamp = U.clamp, lerp = U.lerp, smoothstep = U.smoothstep, rng = U.rng, lin = U.lin, mixc = U.mixc;
  var PI = Math.PI, TAU = PI * 2;
  var S = window.DDSurf = window.DDSurf || {};

  S.DAY_LEN = 420;          /* seconds for one full day */
  S.START_TOD = 0.34;       /* 08:10 on day 1 */
  S.ISLANDS = [
    { id: "launch", name: "LAUNCH CAY", sub: "Warm sand and palms. The rocket pad sits on its shoulder.", x: 20, z: 106, r: 18, peak: 3.4 },
    { id: "signal", name: "SIGNAL ISLE", sub: "A tall green isle with a radio mast and a dormant relay pylon.", x: -98, z: 96, r: 23, peak: 6.6 },
    { id: "wreck", name: "WRECK BEACH", sub: "Hull plates from the Vantage bow lie half buried in the sand.", x: -142, z: 26, r: 19, peak: 3.0 },
    { id: "tower", name: "TOWER ROCK", sub: "A pale limestone stack with a survey mast on top.", x: 132, z: -62, r: 15, peak: 8.2 },
    { id: "gull", name: "GULL ATOLL", sub: "A low ring of coral sand, palms and driftwood.", x: 128, z: 112, r: 18, peak: 4.2 },
    { id: "skerry", name: "PALE SKERRY", sub: "A cold rock in the northern current. Barnacles and grey stone.", x: 72, z: -140, r: 14, peak: 3.8 }
  ];

  function rawHeight(isl, x, z) {
    var dx = x - isl.x, dz = z - isl.z, d = Math.sqrt(dx * dx + dz * dz) / isl.r;
    if (d >= 1.1) return -3;
    var n = U.fbm(x * 0.13 + isl.x * 0.03, z * 0.13 + isl.z * 0.05, 3);
    var prof = smoothstep(1.08, 0.14, d);
    var h = isl.peak * (prof * prof * (3 - 2 * prof)) + (n - 0.5) * (1.1 + isl.peak * 0.34) * prof;
    return h - 0.72;
  }
  function islandAtRaw(x, z) {
    var best = -999, bi = null;
    for (var i = 0; i < S.ISLANDS.length; i++) {
      var isl = S.ISLANDS[i];
      var dx = x - isl.x, dz = z - isl.z;
      if (dx * dx + dz * dz > isl.r * isl.r * 1.35) continue;
      var h = rawHeight(isl, x, z);
      if (h > best) { best = h; bi = isl; }
    }
    return { h: best, isl: bi };
  }
  S.landY = function (x, z) {
    var r = islandAtRaw(x, z);
    return r.h > 0.05 ? r.h : -999;
  };
  S.groundY = function (x, z) {
    var ly = S.landY(x, z);
    var fy = DW.floorY(x, z);
    return ly > fy ? ly : fy;
  };
  S.islandAt = function (x, z) {
    var r = islandAtRaw(x, z);
    return r.h > 0.15 ? r.isl : null;
  };
  S.onLand = function (x, z) { return S.landY(x, z) > 0.12; };
  S.zoneAt = function (x, y, z) {
    var isl = S.islandAt(x, z);
    if (isl && y > -1.4) return { id: "isle_" + isl.id, name: isl.name, sub: isl.sub };
    if (y > -0.75) return { id: "surface", name: "OPEN OCEAN", sub: "Sun, salt and open sky. Dive, or follow the horizon to an island." };
    return null;
  };

  /* ------------------------------------------------------------ time of day */
  S.todOffset = 0;
  S.EYE_LAND = 1.62;
  function phaseAt(time) {
    var t = (((S.START_TOD + (S.todOffset || 0) + (time || 0) / S.DAY_LEN) % 1) + 1) % 1;
    var ang = (t - 0.25) * TAU;
    var elev = Math.sin(ang);
    var day = smoothstep(-0.12, 0.26, elev);
    var night = 1 - smoothstep(-0.22, 0.06, elev);
    var twilight = smoothstep(-0.2, 0.02, elev) * (1 - smoothstep(0.06, 0.34, elev));
    var az = Math.cos(ang), up = elev;
    var len = Math.sqrt(az * az + up * up + 0.09) || 1;
    return {
      tod: t, elev: elev, day: day, night: night, twilight: twilight,
      sun: { x: az / len, y: up / len, z: 0.3 / len },
      moon: { x: -az / len, y: -up / len, z: -0.22 / len },
      dayNum: Math.floor(S.START_TOD + (time || 0) / S.DAY_LEN) + 1
    };
  }
  S.phaseAt = phaseAt;
  /* Jump the sky to a chosen time of day (0 = midnight, 0.5 = noon). */
  S.setClock = function (tod) {
    var now = (S._time || 0);
    S.todOffset = ((Number(tod) || 0) - S.START_TOD - now / S.DAY_LEN) % 1;
    if (S.todOffset < 0) S.todOffset += 1;
    return S.clock(now);
  };
  S.clock = function (time) {
    var p = phaseAt(time);
    var mins = Math.floor(p.tod * 1440);
    var hh = Math.floor(mins / 60), mm = mins % 60;
    return "DAY " + p.dayNum + " · " + (hh < 10 ? "0" : "") + hh + ":" + (mm < 10 ? "0" : "") + mm;
  };
  S.info = function (time, camY) {
    var p = phaseAt(time);
    return {
      above: (camY != null ? camY : (S.above ? 1 : -1)) > 0.04,
      tod: Math.round(p.tod * 1000) / 1000, day: Math.round(p.day * 100) / 100, night: Math.round(p.night * 100) / 100,
      dayNum: p.dayNum, clock: S.clock(time), island: S.lastIsland || "", land: !!S.lastLand
    };
  };

  /* ------------------------------------------------------------ visuals */
  var SKY = {
    dayZ: lin(0x2f7fd0), dayH: lin(0xb8e2fb),
    twZ: lin(0x2a3568), twH: lin(0xff9c5e),
    nightZ: lin(0x040917), nightH: lin(0x0c1730)
  };
  function mix3(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
  function oceanCanvas() {
    var c = document.createElement("canvas"); c.width = 256; c.height = 256;
    var x = c.getContext("2d");
    var g = x.createLinearGradient(0, 0, 0, 256); g.addColorStop(0, "#1f79a8"); g.addColorStop(1, "#165f8a");
    x.fillStyle = g; x.fillRect(0, 0, 256, 256);
    for (var i = 0; i < 90; i++) {
      var yy = (i * 37) % 256, xx = (i * 91) % 256, len = 22 + (i * 13) % 46;
      x.strokeStyle = i % 3 === 0 ? "rgba(190,240,255,.30)" : "rgba(120,205,235,.18)";
      x.lineWidth = 1.2;
      x.beginPath();
      for (var k = 0; k <= 8; k++) {
        var px = xx + (k / 8) * len, py = yy + Math.sin(k * 1.2 + i) * 3.2;
        if (k === 0) x.moveTo(px, py); else x.lineTo(px, py);
      }
      x.stroke();
    }
    return c;
  }
  function cloudCanvas() {
    var c = document.createElement("canvas"); c.width = 128; c.height = 64;
    var x = c.getContext("2d");
    for (var i = 0; i < 16; i++) {
      var cx = 20 + Math.random() * 88, cy = 26 + Math.random() * 14, r = 10 + Math.random() * 14;
      var g = x.createRadialGradient(cx, cy, 0, cx, cy, r);
      g.addColorStop(0, "rgba(255,255,255,.92)"); g.addColorStop(0.6, "rgba(245,250,255,.55)"); g.addColorStop(1, "rgba(255,255,255,0)");
      x.fillStyle = g; x.fillRect(cx - r, cy - r, r * 2, r * 2);
    }
    return c;
  }
  function radialCanvas(r, g, b) {
    var c = document.createElement("canvas"); c.width = 64; c.height = 64;
    var x = c.getContext("2d");
    var gr = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, "rgba(" + r + "," + g + "," + b + ",1)");
    gr.addColorStop(0.35, "rgba(" + r + "," + g + "," + b + ",.75)");
    gr.addColorStop(1, "rgba(" + r + "," + g + "," + b + ",0)");
    x.fillStyle = gr; x.fillRect(0, 0, 64, 64);
    return c;
  }

  function buildIslandMesh(isl) {
    var RINGS = 11, SEG = 30;
    var pos = [], col = [], idx = [];
    var sandW = lin(0xa8956a), sand = lin(0xf1dfae), grass = lin(0x74c05a), grass2 = lin(0x3f8f45), rock = lin(0xb5ab98), rock2 = lin(0x7d7f82);
    var hgt = [];
    for (var ri = 0; ri <= RINGS; ri++) {
      for (var si = 0; si < SEG; si++) {
        var rr = (ri / RINGS) * isl.r * 1.12, a = si / SEG * TAU;
        var x = isl.x + Math.cos(a) * rr, z = isl.z + Math.sin(a) * rr;
        var h = rawHeight(isl, x, z), H = Math.max(h, -2.4);
        hgt.push(H);
        pos.push(x, H, z);
      }
    }
    /* colours: wet sand, dry sand, grass, rock. Shade by slope toward +x/-z (sun side). */
    for (var r2 = 0; r2 <= RINGS; r2++) {
      for (var s2 = 0; s2 < SEG; s2++) {
        var id0 = r2 * SEG + s2, H0 = hgt[id0];
        var nx = (hgt[Math.min((RINGS + 1) * SEG - 1, id0 + 1)] - hgt[Math.max(0, id0 - 1)]) * 0.5;
        var rr2 = (r2 / RINGS) * isl.r * 1.12;
        var slope = clamp(Math.abs(nx) / 1.6 + (rr2 > isl.r * 0.7 ? 0.2 : 0), 0, 1);
        var nz = U.vnoise(x0(id0, pos) * 0.35, z0(id0, pos) * 0.35);
        var c;
        if (H0 < 0.05) c = mix3(sandW, sand, clamp(H0 / 0.3 + 0.4, 0, 1));
        else if (H0 < 0.62 + nz * 0.25) c = mix3(sand, grass, smoothstep(0.3, 0.75, H0));
        else if (H0 < isl.peak * 0.62) c = mix3(grass, grass2, clamp((H0 - 0.6) / Math.max(0.6, isl.peak * 0.5), 0, 1));
        else c = mix3(grass2, mix3(rock, rock2, nz), smoothstep(isl.peak * 0.58, isl.peak * 0.82, H0));
        c = mix3(c, rock2, slope * 0.42);
        c = mix3(c, lin(0xe8d7b2), smoothstep(isl.peak * 0.93, isl.peak, H0) * 0.5);
        var shade = 0.82 + 0.22 * clamp(0.5 + (x0(id0, pos) - isl.x) * 0.02, 0, 1) - slope * 0.12;
        col.push(c[0] * shade, c[1] * shade, c[2] * shade);
      }
    }
    for (var r3 = 0; r3 < RINGS; r3++) {
      for (var s3 = 0; s3 < SEG; s3++) {
        var sn = (s3 + 1) % SEG;
        var a0 = r3 * SEG + s3, a1 = r3 * SEG + sn, b0 = (r3 + 1) * SEG + s3, b1 = (r3 + 1) * SEG + sn;
        idx.push(a0, b0, a1, a1, b0, b1);
      }
    }
    var geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.BufferAttribute(new Float32Array(pos), 3));
    geo.setAttribute("color", new T.BufferAttribute(new Float32Array(col), 3));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    var mesh = new T.Mesh(geo, new T.MeshBasicMaterial({ vertexColors: true, toneMapped: false }));
    mesh.frustumCulled = false;
    return mesh;
  }
  function x0(i, p) { return p[i * 3]; }
  function z0(i, p) { return p[i * 3 + 2]; }

  function buildIslandProps(isl) {
    var G = DW.GEO, gb = new G.GeoBuilder(), R = rng(isl.x * 97 + isl.z * 131 + 7);
    var trunk = lin(0x8a6238), trunkD = lin(0x5e4024), leaf = lin(0x3f9e4a), leaf2 = lin(0x1f6b38), rockC = lin(0x9a968c), rockD = lin(0x5f6266);
    function spot(minH, maxH) {
      for (var t = 0; t < 24; t++) {
        var a = R() * TAU, rr = Math.sqrt(R()) * isl.r * 0.86;
        var x = isl.x + Math.cos(a) * rr, z = isl.z + Math.sin(a) * rr;
        var h = S.landY(x, z);
        if (h > minH && h < (maxH == null ? 999 : maxH)) return { x: x, z: z, h: h };
      }
      return null;
    }
    /* palms */
    var palms = 5 + Math.floor(R() * 4);
    for (var p = 0; p < palms; p++) {
      var sp = spot(0.7, isl.peak * 0.72); if (!sp) continue;
      var hh = 2.8 + R() * 1.9, lean = (R() - 0.5) * 1.1, lz = (R() - 0.5) * 0.9;
      var tx = sp.x + lean, tz = sp.z + lz, ty = sp.h + hh;
      gb.addTube([[sp.x, sp.h - 0.2, sp.z], [sp.x + lean * 0.4, sp.h + hh * 0.5, sp.z + lz * 0.4], [tx, ty, tz]], [0.26, 0.2, 0.13], 5, trunkD, trunk, trunk, true);
      for (var f = 0; f < 6; f++) {
        var fa = f / 6 * TAU + R() * 0.4, fl = 1.7 + R() * 0.7, droop = 0.75 + R() * 0.35;
        gb.addTube([[tx, ty, tz], [tx + Math.cos(fa) * fl * 0.55, ty + 0.34, tz + Math.sin(fa) * fl * 0.55], [tx + Math.cos(fa) * fl, ty - droop, tz + Math.sin(fa) * fl]], [0.3, 0.24, 0.03], 4, leaf, leaf, leaf2, true);
      }
      gb.addBlob(tx, ty - 0.12, tz, 0.24, 0.2, 0.24, lin(0x7a5a2e), trunkD, 5, 3);
    }
    /* rocks */
    var rocks = 4 + Math.floor(R() * 4);
    for (var k = 0; k < rocks; k++) {
      var sr = spot(0.15, isl.peak); if (!sr) continue;
      var rs = 0.5 + R() * 1.3;
      gb.addBlob(sr.x, sr.h + rs * 0.25, sr.z, rs * 1.25, rs * 0.72, rs, rockC, rockD, 6, 4);
    }
    /* grass tufts */
    for (var g = 0; g < 16; g++) {
      var sg = spot(0.55, isl.peak * 0.66); if (!sg) continue;
      for (var b = 0; b < 3; b++) {
        var ba = R() * TAU, bl = 0.35 + R() * 0.3;
        gb.addTube([[sg.x, sg.h - 0.05, sg.z], [sg.x + Math.cos(ba) * bl * 0.5, sg.h + 0.42, sg.z + Math.sin(ba) * bl * 0.5], [sg.x + Math.cos(ba) * bl, sg.h + 0.62 + R() * 0.3, sg.z + Math.sin(ba) * bl]], [0.07, 0.05, 0.012], 4, leaf2, leaf, lin(0xa8e07a), true);
      }
    }
    /* signature props per island */
    if (isl.id === "wreck") {
      for (var w = 0; w < 4; w++) {
        var sw = spot(0.25, 2.2); if (!sw) continue;
        var hot = lin(0xdb5a2c), dark = lin(0x3a4856), pale = lin(0xc9d3da);
        gb.addBlob(sw.x, sw.h + 0.34, sw.z, 1.7 + w * 0.3, 0.16, 1.0, pale, dark, 8, 4);
        gb.addTube([[sw.x - 1.4, sw.h + 0.18, sw.z - 0.5], [sw.x, sw.h + 0.52, sw.z], [sw.x + 1.3, sw.h + 0.14, sw.z + 0.5]], [0.34, 0.5, 0.22], 7, dark, pale, hot, true);
        gb.addBlob(sw.x + 0.4, sw.h + 0.5, sw.z + 0.2, 0.32, 0.26, 0.32, hot, dark, 6, 3);
      }
    }
    if (isl.id === "signal" || isl.id === "tower") {
      var sm = spot(Math.max(1.4, isl.peak * 0.66)); if (sm) {
        var mastH = isl.id === "tower" ? 6.5 : 5.2, steel = lin(0x8e9aa6), darkS = lin(0x3a4756);
        gb.addTube([[sm.x, sm.h - 0.2, sm.z], [sm.x, sm.h + mastH * 0.55, sm.z], [sm.x, sm.h + mastH, sm.z]], [0.3, 0.2, 0.1], 6, darkS, steel, steel, false);
        for (var c = 0; c < 3; c++) gb.addTube([[sm.x - 1.3 + c * 0.15, sm.h + mastH - 0.1 - c * 0.2, sm.z - 1.3 + c * 0.15], [sm.x, sm.h + mastH - 0.5 - c * 0.15, sm.z], [sm.x + 1.3 - c * 0.15, sm.h + mastH - 0.1 - c * 0.2, sm.z + 1.3 - c * 0.15]], [0.08, 0.1, 0.08], 5, darkS, steel, lin(0xffd27a), true);
        gb.addBlob(sm.x, sm.h + mastH + 0.2, sm.z, 0.22, 0.22, 0.22, lin(0xffe8a8), lin(0xff9a3c), 6, 3);
        gb.addTube([[sm.x + 0.2, sm.h, sm.z + 0.3], [sm.x + 0.2, sm.h + 1.1, sm.z + 0.3]], [0.5, 0.42], 6, darkS, steel, steel, false);
        gb.addBlob(sm.x, sm.h + 1.35, sm.z, 1.25, 0.55, 1.25, lin(0xe7edf2), darkS, 9, 4);
      }
    }
    if (isl.id === "gull") {
      var sc = spot(0.5, 1.8); if (sc) {
        gb.addBlob(sc.x, sc.h + 0.9, sc.z, 1.5, 1.25, 1.5, lin(0xf2d9a4), lin(0xa37a48), 7, 5);
        gb.addTube([[sc.x, sc.h + 2.0, sc.z], [sc.x + 0.3, sc.h + 2.9, sc.z + 0.2]], [0.1, 0.05], 4, lin(0x5e4024), lin(0x8a6238), lin(0x8a6238), false);
        for (var cr = 0; cr < 3; cr++) gb.addBlob(sc.x + 2.6 + cr * 0.85, sc.h + 0.36 + (cr % 2) * 0.2, sc.z - 1.2 + cr * 0.5, 0.48, 0.42, 0.46, lin(0xc99a62), lin(0x7a5a34), 6, 3);
      }
    }
    var mesh = new T.Mesh(gb.geo(), new T.MeshBasicMaterial({ vertexColors: true, toneMapped: false }));
    mesh.frustumCulled = false;
    return mesh;
  }

  function surfCanvas() {
    var c = document.createElement("canvas"); c.width = 256; c.height = 256;
    var x = c.getContext("2d");
    x.clearRect(0, 0, 256, 256);
    for (var i = 0; i < 150; i++) {
      var a = (i * 2.399) % TAU, rr = 88 + ((i * 37) % 23) - 11 + Math.sin(i * 1.7) * 5;
      var px = 128 + Math.cos(a) * rr, py = 128 + Math.sin(a) * rr, len = 4 + (i * 7) % 9;
      x.strokeStyle = "rgba(255,255,255," + (0.22 + ((i * 13) % 10) / 28).toFixed(2) + ")";
      x.lineWidth = 1.6 + ((i * 5) % 3);
      x.beginPath(); x.arc(128, 128, rr, a, a + len / rr); x.stroke();
    }
    for (var j = 0; j < 90; j++) {
      var a2 = j * 2.17, rr2 = 86 + ((j * 29) % 27) - 13;
      x.fillStyle = "rgba(255,255,255," + (0.16 + ((j * 11) % 9) / 34).toFixed(2) + ")";
      x.beginPath(); x.arc(128 + Math.cos(a2) * rr2, 128 + Math.sin(a2) * rr2, 1.3 + ((j * 3) % 3) * 0.7, 0, TAU); x.fill();
    }
    return c;
  }
  function buildIslandSurf(isl, foamTex) {
    var g = new T.Group();
    for (var k = 0; k < 2; k++) {
      var mat = new T.MeshBasicMaterial({ map: foamTex, transparent: true, opacity: k ? 0.4 : 0.55, depthWrite: false, fog: true, toneMapped: false });
      var m = new T.Mesh(new T.RingGeometry(isl.r * (k ? 0.66 : 0.58), isl.r * (k ? 0.99 : 0.9), 40, 2), mat);
      m.rotation.x = -PI / 2; m.rotation.z = k * 1.3 + isl.x * 0.01;
      m.position.set(isl.x, 0.062 + k * 0.006, isl.z); m.renderOrder = -3;
      g.add(m); g.userData["ring" + k] = m;
    }
    g.userData.isl = isl;
    return g;
  }

  /* ------------------------------------------------------------ init */
  S.init = function (scene, env, camera, world) {
    if (S._inited) return S;
    S._inited = true;
    var api = S;
    var skyGroup = new T.Group();
    skyGroup.visible = false;
    scene.add(skyGroup);
    /* Heavier models that belong to the underwater view only (the frozen sky wreck). */
    var skyHiddens = [];
    for (var si0 = 0; si0 < scene.children.length; si0++) if (scene.children[si0].userData && scene.children[si0].userData.skyWreck) skyHiddens.push(scene.children[si0]);
    var skyWreckMats = [];
    for (var swi = 0; swi < skyHiddens.length; swi++) skyHiddens[swi].traverse(function (o) { if (o.material && skyWreckMats.indexOf(o.material) < 0) skyWreckMats.push(o.material); });

    /* sky dome with vertex gradient */
    var domeGeo = new T.SphereGeometry(620, 20, 12);
    var dpos = domeGeo.attributes.position, dcol = new Float32Array(dpos.count * 3);
    for (var i = 0; i < dpos.count; i++) { dcol[i * 3] = 0.5; dcol[i * 3 + 1] = 0.7; dcol[i * 3 + 2] = 1; }
    domeGeo.setAttribute("color", new T.BufferAttribute(dcol, 3));
    var dome = new T.Mesh(domeGeo, new T.MeshBasicMaterial({ vertexColors: true, side: T.BackSide, fog: false, depthWrite: false, toneMapped: false }));
    dome.frustumCulled = false; dome.renderOrder = -10;
    skyGroup.add(dome);
    var domeAttrs = [];
    for (var k = 0; k < dpos.count; k++) domeAttrs.push(clamp(dpos.getY(k) / 620, -1, 1));

    /* stars */
    var starN = 260, sPos = new Float32Array(starN * 3), Rs = rng(4471);
    for (var s = 0; s < starN; s++) {
      var sa = Rs() * TAU, se = 0.06 + Rs() * 0.94, sr = 590;
      var ce = Math.sqrt(Math.max(0, 1 - se * se));
      sPos[s * 3] = Math.cos(sa) * ce * sr; sPos[s * 3 + 1] = se * sr; sPos[s * 3 + 2] = Math.sin(sa) * ce * sr;
    }
    var starGeo = new T.BufferGeometry();
    starGeo.setAttribute("position", new T.BufferAttribute(sPos, 3));
    var starMat = new T.PointsMaterial({ color: 0xffffff, size: 2.0, sizeAttenuation: false, transparent: true, opacity: 0, depthWrite: false, fog: false, toneMapped: false });
    var stars = new T.Points(starGeo, starMat);
    stars.frustumCulled = false; stars.visible = false; stars.renderOrder = -9;
    skyGroup.add(stars);

    /* sun + moon sprites */
    var sunTex = new T.CanvasTexture(radialCanvas(255, 238, 190));
    var moonTex = new T.CanvasTexture(radialCanvas(214, 230, 255));
    var sunSprite = new T.Sprite(new T.SpriteMaterial({ map: sunTex, transparent: true, depthWrite: false, fog: false, toneMapped: false, blending: T.AdditiveBlending }));
    sunSprite.scale.set(120, 120, 1); sunSprite.renderOrder = -8; skyGroup.add(sunSprite);
    var moonSprite = new T.Sprite(new T.SpriteMaterial({ map: moonTex, transparent: true, depthWrite: false, fog: false, toneMapped: false, opacity: 0.9 }));
    moonSprite.scale.set(66, 66, 1); moonSprite.renderOrder = -8; skyGroup.add(moonSprite);

    /* clouds */
    var cloudTex = new T.CanvasTexture(cloudCanvas());
    var cloudMat = new T.MeshBasicMaterial({ map: cloudTex, transparent: true, opacity: 0.78, depthWrite: false, fog: false, toneMapped: false, side: T.DoubleSide });
    var clouds = [];
    var Rc = rng(9317);
    for (var c = 0; c < 14; c++) {
      var cm = new T.Mesh(new T.PlaneGeometry(85 + Rc() * 60, 34 + Rc() * 20), cloudMat);
      cm.rotation.x = -PI / 2; cm.rotation.z = Rc() * TAU;
      cm.position.set((Rc() - 0.5) * 760, 120 + Rc() * 70, (Rc() - 0.5) * 760);
      cm.renderOrder = -7; cm.userData.spd = 1.2 + Rc() * 1.6;
      skyGroup.add(cm); clouds.push(cm);
    }

    /* ocean surface seen from above */
    var oceanTex = new T.CanvasTexture(oceanCanvas());
    oceanTex.wrapS = oceanTex.wrapT = T.RepeatWrapping; oceanTex.repeat.set(44, 44);
    var oceanMat = new T.MeshBasicMaterial({ map: oceanTex, color: 0x3f9fd0, fog: true, toneMapped: false, depthWrite: true });
    var ocean = new T.Mesh(new T.PlaneGeometry(1500, 1500), oceanMat);
    ocean.rotation.x = -PI / 2; ocean.position.y = 0.045; ocean.renderOrder = -5; ocean.frustumCulled = false;
    skyGroup.add(ocean);
    var glintTex = oceanTex.clone(); glintTex.needsUpdate = true; glintTex.repeat.set(58, 58);
    var glintMat = new T.MeshBasicMaterial({ map: glintTex, color: 0xbdeeff, transparent: true, opacity: 0.18, blending: T.AdditiveBlending, depthWrite: false, fog: true, toneMapped: false });
    var glint = new T.Mesh(new T.PlaneGeometry(1500, 1500), glintMat);
    glint.rotation.x = -PI / 2; glint.position.y = 0.09; glint.renderOrder = -4; glint.frustumCulled = false;
    skyGroup.add(glint);

    /* islands */
    var islandGroup = new T.Group();
    scene.add(islandGroup);
    var foamTex = new T.CanvasTexture(surfCanvas()); foamTex.needsUpdate = true;
    var surfGroups = [];
    for (var ii = 0; ii < S.ISLANDS.length; ii++) {
      var isl = S.ISLANDS[ii];
      islandGroup.add(buildIslandMesh(isl));
      islandGroup.add(buildIslandProps(isl));
      var surfG = buildIslandSurf(isl, foamTex);
      islandGroup.add(surfG); surfGroups.push(surfG);
    }
    /* the sunken reef floor is invisible from above except for its raised outer wall,
       which would read as a dark ring on the horizon: hide it while the camera is up top */
    var terrainMesh = (world && world.terrain && world.terrain.mesh) || null;

    var fogDay = new T.Color(), fogNight = new T.Color(), horizonC = new T.Color(), zenithC = new T.Color(), tmpC = new T.Color();
    var markedAbove = null;
    var lastDomeUpdate = -1;

    function applyTime(time, camera) {
      var p = phaseAt(time);
      var dayK = p.day, twK = p.twilight, nightK = p.night;
      var zen = mix3(mix3(SKY.nightZ, SKY.dayZ, dayK), SKY.twZ, twK * 0.75);
      var hor = mix3(mix3(SKY.nightH, SKY.dayH, dayK), SKY.twH, twK * 0.85);
      horizonC.setRGB(hor[0], hor[1], hor[2]);
      zenithC.setRGB(zen[0], zen[1], zen[2]);
      var above = camera.position.y > 0.04;
      if (above !== markedAbove) {
        markedAbove = above;
        skyGroup.visible = above;
        if (terrainMesh) terrainMesh.visible = !above;
        for (var sf0 = 0; sf0 < surfGroups.length; sf0++) surfGroups[sf0].visible = above;
        /* the broken Vantage hangs in the sky from every view: solid silhouette from the islands,
           ghostly glimmer through the surface from below */
        for (var sh0 = 0; sh0 < skyHiddens.length; sh0++) skyHiddens[sh0].visible = true;
        for (var swm = 0; swm < skyWreckMats.length; swm++) {
          var wm = skyWreckMats[swm];
          wm.opacity = wm.blending === T.AdditiveBlending ? (above ? 0.95 : 0.85) : (above ? 0.9 : 0.62);
        }
        /* The sky dome, stars and sun sit far beyond the underwater draw distance. */
        camera.far = above ? 1500 : 230;
        camera.updateProjectionMatrix();
        if (env.setAbove) env.setAbove(above);
      }
      S._time = time;
      S._camY = camera.position.y;
      if (above) {
        scene.fog.color.copy(horizonC);
        scene.background.copy(horizonC);
        scene.fog.near = 22; scene.fog.far = 380;
        env.hemi.intensity = 0.5 + 0.85 * dayK;
        env.sun.intensity = 0.12 + 1.95 * dayK;
        env.sun.color.setRGB(1, lerp(0.72, 0.94, dayK), lerp(0.55, 0.84, dayK));
        env.hemi.color.setRGB(lerp(0.5, 0.82, dayK), lerp(0.62, 0.94, dayK), lerp(0.9, 1.0, dayK));
        /* keep the directional light on the sun side so terrain still reads clearly */
        env.sun.position.set(camera.position.x + p.sun.x * 30, camera.position.y + Math.max(6, p.sun.y * 34), camera.position.z + p.sun.z * 30);
        env.sun.target.position.set(camera.position.x, Math.max(0, camera.position.y - 6), camera.position.z);
        env.sun.target.updateMatrixWorld();
        /* sky dome and sprites follow the camera */
        skyGroup.position.set(camera.position.x, 0, camera.position.z);
        sunSprite.position.set(p.sun.x * 520, p.sun.y * 520, p.sun.z * 520);
        sunSprite.material.opacity = clamp(0.45 + 0.65 * smoothstep(-0.12, 0.1, p.sun.y), 0, 1);
        sunSprite.visible = p.sun.y > -0.16;
        moonSprite.position.set(p.moon.x * 520, p.moon.y * 520, p.moon.z * 520);
        moonSprite.visible = p.moon.y > -0.1;
        moonSprite.material.opacity = 0.35 + 0.6 * nightK;
        starMat.opacity = clamp(nightK * 0.95, 0, 0.95);
        stars.visible = nightK > 0.03;
        cloudMat.opacity = 0.25 + 0.62 * dayK;
        cloudMat.color.setRGB(lerp(0.3, 1, dayK) + twK * 0.2, lerp(0.34, 0.98, dayK) - twK * 0.12, lerp(0.48, 0.96, dayK) - twK * 0.22);
        oceanTex.offset.x = (time * 0.008) % 1; oceanTex.offset.y = (time * 0.012) % 1;
        glintTex.offset.x = (-time * 0.012) % 1; glintTex.offset.y = (time * 0.006) % 1;
        oceanMat.color.setRGB(lerp(0.07, 0.24, dayK) + twK * 0.2, lerp(0.2, 0.58, dayK) + twK * 0.02, lerp(0.36, 0.8, dayK) - twK * 0.12);
        glintMat.opacity = (0.06 + 0.2 * dayK) * (1 - nightK * 0.6);
        for (var ci = 0; ci < clouds.length; ci++) {
          var cm = clouds[ci];
          cm.position.x += cm.userData.spd * 0.016 * 2.2;
          if (cm.position.x > 420) cm.position.x = -420;
        }
        for (var sf1 = 0; sf1 < surfGroups.length; sf1++) {
          var sg = surfGroups[sf1], r0 = sg.userData.ring0, r1 = sg.userData.ring1, ph = sf1 * 1.7;
          r0.rotation.z = time * 0.035 + sf1; r1.rotation.z = -time * 0.022 + sf1 * 0.6;
          var sw = 0.5 + 0.5 * Math.sin(time * 0.75 + ph);
          r0.material.opacity = (0.22 + 0.34 * dayK) * (0.72 + 0.28 * sw);
          r1.material.opacity = (0.18 + 0.26 * dayK) * (0.72 + 0.28 * (1 - sw));
          r0.material.color.setRGB(lerp(0.22, 1, dayK), lerp(0.28, 1, dayK), lerp(0.42, 1, dayK));
          r1.material.color.copy(r0.material.color);
        }
      } else {
        env.hemi.intensity = 1.0; env.sun.intensity = 1.7;
        env.sun.color.setHex(0xfff0c4); env.hemi.color.setHex(0xa6efff);
      }
      S.above = above; S.dayFactor = dayK; S.nightFactor = nightK; S.tod = p.tod;
      /* dome gradient (cheap; only while visible and when the phase moved) */
      if (above && Math.abs(time - lastDomeUpdate) > 0.25) {
        lastDomeUpdate = time;
        var attr = domeGeo.attributes.color;
        for (var di = 0; di < domeAttrs.length; di++) {
          var h = smoothstep(-0.02, 0.62, domeAttrs[di]);
          attr.setXYZ(di, lerp(horizonC.r, zenithC.r, h), lerp(horizonC.g, zenithC.g, h), lerp(horizonC.b, zenithC.b, h));
        }
        attr.needsUpdate = true;
      }
    }
    S._applyTime = applyTime;

    S._cam = camera;
    var origUpdate = env.update;
    env.update = function (dt, time, camera) {
      origUpdate(dt, time, camera);
      applyTime(time, camera);
      var isl = S.islandAt(camera.position.x, camera.position.z);
      S.lastIsland = isl ? isl.name : (camera.position.y > -0.75 ? "OPEN OCEAN" : "");
      S.lastLand = !!isl;
      S.aboveNow = camera.position.y > 0.04;
    };
    S._origUpdate = origUpdate;
    return S;
  };
})();
