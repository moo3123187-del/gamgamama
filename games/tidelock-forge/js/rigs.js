/* Tidelock Forge — articulated rigs built from the merged kit models.
   Each kit OBJ is one mesh. At load time we weld vertices, group triangles into
   connected parts, split long bodies into slices where needed, pivot each part
   at its joint and cache the part geometries. Every rig then animates with
   procedural part transforms — no new asset pipeline. */
(function () {
  "use strict";
  var THREE = window.THREE, ML = window.TLModels;
  var R = {};

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function smooth(x) { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); }

  var CACHE = {};

  function build(name, key, specs) {
    var ck = name + "|" + key;
    if (CACHE[ck]) return CACHE[ck];
    var src = ML.geoms[name];
    if (!src) { console.warn("rig: missing model " + name); return null; }
    var pa = src.attributes.position.array;
    var nA = src.attributes.normal, cA = src.attributes.color, gA = src.attributes.aGlow, uA = src.attributes.uv;
    var triN = src.attributes.position.count / 3;
    var t, k, q, p, si, tix;

    /* ---- connected components: weld vertices at the same position ---- */
    var weld = Object.create(null), par = [], nv = 0;
    var triV = new Int32Array(triN * 3);
    for (t = 0; t < triN; t++) {
      for (k = 0; k < 3; k++) {
        var vi = t * 3 + k, j = vi * 3;
        var kk = Math.round(pa[j] * 500) + "_" + Math.round(pa[j + 1] * 500) + "_" + Math.round(pa[j + 2] * 500);
        var id = weld[kk];
        if (id === undefined) { id = nv++; weld[kk] = id; par.push(id); }
        triV[vi] = id;
      }
    }
    function find(a) { while (par[a] !== a) { par[a] = par[par[a]]; a = par[a]; } return a; }
    for (t = 0; t < triN; t++) {
      var ra = find(triV[t * 3]), rb = find(triV[t * 3 + 1]), rc = find(triV[t * 3 + 2]);
      if (rb !== ra) par[rb] = ra;
      ra = find(ra); rc = find(rc);
      if (rc !== ra) par[rc] = ra;
    }
    var compMap = Object.create(null), comps = [];
    for (t = 0; t < triN; t++) {
      var root = find(triV[t * 3]);
      var ci = compMap[root];
      if (ci === undefined) { ci = comps.length; compMap[root] = ci; comps.push({ tris: [], cx: 0, cy: 0, cz: 0 }); }
      comps[ci].tris.push(t);
    }
    for (var c = 0; c < comps.length; c++) {
      var cp = comps[c], cn = cp.tris.length;
      for (q = 0; q < cn; q++) {
        var b0 = cp.tris[q] * 9;
        cp.cx += (pa[b0] + pa[b0 + 3] + pa[b0 + 6]) / 3;
        cp.cy += (pa[b0 + 1] + pa[b0 + 4] + pa[b0 + 7]) / 3;
        cp.cz += (pa[b0 + 2] + pa[b0 + 5] + pa[b0 + 8]) / 3;
      }
      cp.cx /= cn; cp.cy /= cn; cp.cz /= cn;
    }

    /* ---- assign triangles: whole components first, then optional tri/slice rules ---- */
    var compPicks = [], triPicks = [], slicePicks = [], defIdx = -1;
    for (si = 0; si < specs.length; si++) {
      var sp = specs[si];
      if (!sp.pick) defIdx = si;
      else if (sp.slice) slicePicks.push(si);
      else if (sp.tri) triPicks.push(si);
      else compPicks.push(si);
    }
    if (defIdx < 0) defIdx = specs.length - 1;
    var assign = [];
    for (si = 0; si < specs.length; si++) assign.push([]);
    for (c = 0; c < comps.length; c++) {
      cp = comps[c];
      var hit = -1;
      for (p = 0; p < compPicks.length; p++) {
        tix = compPicks[p];
        if (specs[tix].pick(cp.cx, cp.cy, cp.cz)) { hit = tix; break; }
      }
      if (hit >= 0) {
        for (q = 0; q < cp.tris.length; q++) assign[hit].push(cp.tris[q]);
        continue;
      }
      for (q = 0; q < cp.tris.length; q++) {
        var tt = cp.tris[q], b1 = tt * 9;
        var tx = (pa[b1] + pa[b1 + 3] + pa[b1 + 6]) / 3, ty = (pa[b1 + 1] + pa[b1 + 4] + pa[b1 + 7]) / 3, tz = (pa[b1 + 2] + pa[b1 + 5] + pa[b1 + 8]) / 3;
        var h2 = -1;
        for (p = 0; p < triPicks.length; p++) {
          tix = triPicks[p];
          if (specs[tix].pick(tx, ty, tz)) { h2 = tix; break; }
        }
        if (h2 < 0) {
          for (p = 0; p < slicePicks.length; p++) {
            tix = slicePicks[p];
            if (specs[tix].pick(tx, ty, tz)) { h2 = tix; break; }
          }
        }
        assign[h2 >= 0 ? h2 : defIdx].push(tt);
      }
    }

    /* ---- merge specs that share an id (e.g. wing tri split + whole-component pick) ---- */
    var uniq = [], seen = {};
    for (si = 0; si < specs.length; si++) {
      var sid = specs[si].id;
      if (seen[sid] === undefined) { seen[sid] = uniq.length; uniq.push({ spec: specs[si], list: assign[si].slice() }); }
      else { var ul = uniq[seen[sid]].list; for (q = 0; q < assign[si].length; q++) ul.push(assign[si][q]); }
    }

    /* ---- build subset geometries; shift so each part pivots at its joint ---- */
    var out = { geos: {} };
    for (si = 0; si < uniq.length; si++) {
      var list = uniq[si].list, cnt = list.length, spec = uniq[si].spec;
      if (!cnt) continue;
      var pos = new Float32Array(cnt * 9), nor = new Float32Array(cnt * 9), col = new Float32Array(cnt * 9), glw = new Float32Array(cnt * 3), uv = new Float32Array(cnt * 6);
      var pv = spec.pivot || [0, 0, 0], px0 = pv[0], py0 = pv[1], pz0 = pv[2];
      for (q = 0; q < cnt; q++) {
        var b2 = list[q] * 3, o9 = q * 9;
        for (k = 0; k < 3; k++) {
          var vv = b2 + k, dst = o9 + k * 3, sv3 = vv * 3;
          pos[dst] = pa[sv3] - px0; pos[dst + 1] = pa[sv3 + 1] - py0; pos[dst + 2] = pa[sv3 + 2] - pz0;
          nor[dst] = nA.getX(vv); nor[dst + 1] = nA.getY(vv); nor[dst + 2] = nA.getZ(vv);
          col[dst] = cA.getX(vv); col[dst + 1] = cA.getY(vv); col[dst + 2] = cA.getZ(vv);
          glw[q * 3 + k] = gA ? gA.getX(vv) : 0;
          uv[(q * 3 + k) * 2] = uA ? uA.getX(vv) : 0;
          uv[(q * 3 + k) * 2 + 1] = uA ? uA.getY(vv) : 0;
        }
      }
      var geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
      geo.setAttribute("normal", new THREE.BufferAttribute(nor, 3));
      geo.setAttribute("color", new THREE.BufferAttribute(col, 3));
      geo.setAttribute("aGlow", new THREE.BufferAttribute(glw, 1));
      geo.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
      geo.computeBoundingBox(); geo.computeBoundingSphere();
      out.geos[spec.id] = { geo: geo, pivot: pv, parent: spec.parent || null };
    }
    CACHE[ck] = out;
    return out;
  }

  function makeRig(name, key, specs, mat) {
    var built = build(name, key, specs);
    if (!built) return null;
    var root = new THREE.Group();
    var rig = { root: root, parts: {}, list: [], name: name, pose: null, offY: 0, offZ: 0, poseRX: 0 };
    var byId = {}, specById = {}, done = {};
    for (var i = 0; i < specs.length; i++) {
      var sp = specs[i], pg = built.geos[sp.id];
      if (!pg || done[sp.id]) continue;
      done[sp.id] = 1;
      var mesh = new THREE.Mesh(pg.geo, sp.mat || mat);
      mesh.castShadow = sp.shadow !== false; mesh.receiveShadow = true;
      if (sp.parent && byId[sp.parent]) {
        var pp = specById[sp.parent].pivot || [0, 0, 0];
        mesh.position.set(pg.pivot[0] - pp[0], pg.pivot[1] - pp[1], pg.pivot[2] - pp[2]);
        byId[sp.parent].add(mesh);
      } else {
        mesh.position.set(pg.pivot[0], pg.pivot[1], pg.pivot[2]);
        root.add(mesh);
      }
      mesh.userData.rx = mesh.position.x; mesh.userData.ry = mesh.position.y; mesh.userData.rz = mesh.position.z;
      byId[sp.id] = mesh; specById[sp.id] = sp; rig.parts[sp.id] = mesh; rig.list.push(mesh);
    }
    rig.reset = function () {
      for (var j = 0; j < rig.list.length; j++) {
        var m = rig.list[j];
        m.rotation.set(0, 0, 0);
        m.scale.set(1, 1, 1);
        m.position.set(m.userData.rx, m.userData.ry, m.userData.rz);
      }
      rig.offY = 0; rig.offZ = 0; rig.poseRX = 0;
    };
    return rig;
  }

  /* ================================================================ Ines */
  R.ines = function (mat) {
    return makeRig("ines", "ines", [
      { id: "legL", pivot: [-0.39, 2.42, 0], pick: function (x, y, z) { return x > -0.82 && x < -0.04 && y < 2.32 && z > -0.45; } },
      { id: "legR", pivot: [0.39, 2.42, 0], pick: function (x, y, z) { return x > 0.04 && x < 0.82 && y < 2.32 && z > -0.45; } },
      { id: "body", pivot: [0, 2.45, 0] },
      { id: "head", parent: "body", pivot: [0, 4.86, 0], pick: function (x, y, z) { return y > 4.6; } },
      { id: "armL", parent: "body", pivot: [-1.02, 4.45, 0], pick: function (x, y, z) { return x < -0.55; } },
      { id: "armR", parent: "body", pivot: [1.02, 4.45, 0], pick: function (x, y, z) { return x > 0.55; } }
    ], mat);
  };

  /* ================================================================ NPCs */
  R.npc = function (model, mat) {
    var headY = model === "orlov" ? 5.15 : 5.0;
    var armY = model === "orlov" ? 4.55 : 4.4;
    return makeRig(model, model, [
      { id: "legL", pivot: [-0.4, model === "orlov" ? 2.6 : 2.5, 0], pick: function (x, y, z) { return x > -0.85 && x < -0.04 && y < 2.2 && z > -0.5; } },
      { id: "legR", pivot: [0.4, model === "orlov" ? 2.6 : 2.5, 0], pick: function (x, y, z) { return x > 0.04 && x < 0.85 && y < 2.2 && z > -0.5; } },
      { id: "body", pivot: [0, model === "orlov" ? 2.6 : 2.5, 0] },
      { id: "head", parent: "body", pivot: [0, headY, 0], pick: function (x, y, z) { return y > 5.0; } },
      { id: "armL", parent: "body", pivot: [-0.95, armY, 0], pick: function (x, y, z) { return x < -0.6 && y > 2.2 && y < 4.95; } },
      { id: "armR", parent: "body", pivot: [0.95, armY, 0], pick: function (x, y, z) { return x > 0.6 && y > 2.2 && y < 4.95; } }
    ], mat);
  };

  /* ================================================================ enemy rigs */
  function skitter() {
    function legPart(wantA) {
      return function (x, y, z) {
        if (Math.abs(x) <= 0.15 || z <= -0.4 || y >= 0.75) return false;
        var idx = Math.round((z + 0.175) / 0.215);
        if (idx < 0) idx = 0; else if (idx > 4) idx = 4;
        var a = (x < 0 && idx % 2 === 0) || (x > 0 && idx % 2 === 1);
        return wantA ? a : !a;
      };
    }
    var rig = makeRig("skitter", "skitter", [
      { id: "antennae", pivot: [0, 0.62, -0.55], pick: function (x, y, z) { return Math.abs(x) > 0.14 && z < -0.45 && y > 0.55; } },
      { id: "tripodA", pivot: [0, 0.45, 0.06], pick: legPart(true) },
      { id: "tripodB", pivot: [0, 0.45, 0.06], pick: legPart(false) },
      { id: "body", pivot: [0, 0.45, 0.05] }
    ], null);
    if (rig) rig.pose = function (e) {
      var P = rig.parts, ph = e.t * 19 + e.seed, mv = clamp(e.walk, 0, 1);
      var stride = 0.34 * mv;
      P.tripodA.rotation.x = Math.sin(ph) * stride;
      P.tripodB.rotation.x = -Math.sin(ph) * stride;
      P.tripodA.rotation.z = Math.cos(ph) * 0.10 * mv;
      P.tripodB.rotation.z = -Math.cos(ph) * 0.10 * mv;
      P.body.rotation.x = Math.sin(ph * 2 + 0.7) * 0.05 * mv + (e.atkT > 0 ? 0.22 * Math.sin(clamp(e.atkT / 0.36, 0, 1) * Math.PI) : 0);
      P.body.rotation.z = Math.sin(ph) * 0.03 * mv;
      P.antennae.rotation.x = Math.sin(e.t * 7.3 + e.seed) * 0.25 - 0.08;
      P.antennae.rotation.z = Math.sin(e.t * 9.1 + e.seed) * 0.14;
    };
    return rig;
  }

  function needlebeak() {
    var rig = makeRig("needlebeak", "needlebeak", [
      { id: "wingL", pivot: [-0.28, 0.48, 0.1], tri: true, pick: function (x, y, z) { return x < -0.5; } },
      { id: "wingR", pivot: [0.28, 0.48, 0.1], tri: true, pick: function (x, y, z) { return x > 0.5; } },
      { id: "wingL", pivot: [-0.28, 0.48, 0.1], pick: function (x, y, z) { return x < -0.5; } },
      { id: "wingR", pivot: [0.28, 0.48, 0.1], pick: function (x, y, z) { return x > 0.5; } },
      { id: "head", parent: "body", pivot: [0, 0.56, -0.25], pick: function (x, y, z) { return Math.abs(x) < 0.5 && (z < -0.28 || y > 0.58); } },
      { id: "body", pivot: [0, 0.3, 0.1] }
    ], null);
    if (rig) rig.pose = function (e) {
      var P = rig.parts;
      var mv = clamp(e.walk, 0, 1);
      var flap = Math.sin(e.t * (15 + mv * 3) + e.seed);
      var amp = 0.5 + 0.15 * mv;
      P.wingL.rotation.z = -(0.12 + flap * amp);
      P.wingR.rotation.z = (0.12 + flap * amp);
      P.wingL.rotation.x = -0.08 * flap;
      P.wingR.rotation.x = -0.08 * flap;
      P.head.rotation.x = -0.10 + Math.sin(e.t * 3.1 + e.seed) * 0.05;
      P.head.rotation.z = Math.sin(e.t * 2.3 + e.seed) * 0.04;
    };
    return rig;
  }

  function gulpEel() {
    var bounds = [-15, -11.25, -7.5, -3.75, 0, 3.75, 7.5, 11.25, 15];
    var specs = [
      { id: "jaw", parent: "head", pivot: [0, 0.55, -13.3], pick: function (x, y, z) { return z < -12.6 && y < 0.8; } },
      { id: "head", parent: "s0", pivot: [0, 1.0, -13.2], pick: function (x, y, z) { return z < -12.6; } }
    ];
    for (var i = 0; i < 8; i++) {
      var z0 = bounds[i], z1 = bounds[i + 1];
      var spec = { id: "s" + i, pivot: [0, 1.0, i === 0 ? -15 : z0], slice: i < 7 };
      if (i > 0) spec.parent = "s" + (i - 1);
      if (i < 7) spec.pick = (function (a, b) { return function (x, y, z) { return z >= a && z < b; }; })(z0, z1);
      specs.push(spec);
    }
    var rig = makeRig("gulp_eel", "gulp_eel", specs, null);
    if (rig) rig.pose = function (e) {
      var P = rig.parts, ph = e.t * 5.6 + e.seed, mv = 0.35 + 0.65 * clamp(e.walk, 0, 1);
      for (var k = 0; k < 8; k++) {
        var sl = P["s" + k]; if (!sl) continue;
        sl.rotation.y = Math.sin(ph - k * 0.82) * 0.085 * mv;
        sl.rotation.x = Math.sin(ph * 0.5 - k * 0.55) * 0.022 * mv;
      }
      var bite = e.atkT > 0 ? Math.sin(clamp(e.atkT / 0.36, 0, 1) * Math.PI) : 0;
      if (P.head) { P.head.rotation.y = Math.sin(ph + 0.5) * 0.10; P.head.rotation.x = Math.sin(e.t * 2.4 + e.seed) * 0.05; }
      if (P.jaw) P.jaw.rotation.x = -(0.06 + 0.08 * Math.sin(e.t * 2.1 + e.seed) + bite * 0.5);
    };
    return rig;
  }

  function brinejaw() {
    var rig = makeRig("brinejaw", "brinejaw", [
      { id: "jaw", parent: "head", pivot: [0, 2.2, -4.9], pick: function (x, y, z) { return z < -4.4 && y < 2.6; } },
      { id: "head", parent: "body", pivot: [0, 3.6, -4.8], pick: function (x, y, z) { return z < -4.4; } },
      { id: "finL", parent: "body", pivot: [-3.1, 3.2, -2.2], pick: function (x, y, z) { return x < -2.8; } },
      { id: "finR", parent: "body", pivot: [3.1, 3.2, -2.2], pick: function (x, y, z) { return x > 2.8; } },
      { id: "tail", parent: "body", pivot: [0, 4.0, 6.2], pick: function (x, y, z) { return z > 5.0; } },
      { id: "body", pivot: [0, 3.2, 0] }
    ], null);
    if (rig) rig.pose = function (e) {
      var P = rig.parts, C = e.def.charge || { windup: 0.75 }, mv = clamp(e.walk, 0, 1);
      var wind = e.state === "windup" ? clamp(1 - e.stateT / C.windup, 0, 1) : 0;
      var chg = e.state === "charge" ? 1 : 0;
      var snap = 0, rec = 0;
      if (e.state === "recover") { rec = clamp(e.stateT / 0.42, 0, 1); snap = Math.sin(rec * Math.PI); }
      var open = 0.10 + wind * 0.55 + chg * 0.62 + snap * 0.45 + 0.05 * Math.sin(e.t * 2.2 + e.seed);
      P.jaw.rotation.x = -open;
      P.head.rotation.x = wind * 0.22 - chg * 0.06 + Math.sin(e.t * 2.2 + e.seed) * 0.025;
      P.finL.rotation.z = -(0.10 + wind * 0.6 + chg * 0.35 + 0.08 * Math.sin(e.t * 4 + e.seed));
      P.finR.rotation.z = (0.10 + wind * 0.6 + chg * 0.35 + 0.08 * Math.sin(e.t * 4 + e.seed));
      P.tail.rotation.y = Math.sin(e.t * 3.1 + e.seed) * (0.18 + 0.2 * mv);
      P.tail.rotation.x = Math.sin(e.t * 2.4 + e.seed) * 0.08 + wind * 0.12;
      P.body.rotation.x = Math.sin(e.t * 1.7 + e.seed) * 0.015;
      rig.offZ = wind * 1.8 - chg * 0.5 + snap * 0.9;
    };
    return rig;
  }

  function ridgeStalker() {
    var rig = makeRig("ridge_stalker", "ridge_stalker", [
      { id: "legFL", pivot: [-0.9, 3.8, -2.75], pick: function (x, y, z) { return z > -3.6 && z < -1.9 && y < 4.3 && x < -0.45; } },
      { id: "legFR", pivot: [0.9, 3.8, -2.75], pick: function (x, y, z) { return z > -3.6 && z < -1.9 && y < 4.3 && x > 0.45; } },
      { id: "legRL", pivot: [-0.9, 3.8, 0.75], pick: function (x, y, z) { return z > 0.0 && z < 1.6 && y < 4.3 && x < -0.45; } },
      { id: "legRR", pivot: [0.9, 3.8, 0.75], pick: function (x, y, z) { return z > 0.0 && z < 1.6 && y < 4.3 && x > 0.45; } },
      { id: "tail", parent: "body", pivot: [0, 4.2, 1.5], pick: function (x, y, z) { return z > 1.3 && y > 3.4 && Math.abs(x) < 0.7; } },
      { id: "head", parent: "body", pivot: [0, 4.5, -3.6], pick: function (x, y, z) { return z < -3.75; } },
      { id: "body", pivot: [0, 3.8, -0.6] }
    ], null);
    if (rig) rig.pose = function (e) {
      var P = rig.parts, C = e.def.charge || { windup: 0.42 }, mv = clamp(e.walk, 0, 1);
      var wind = e.state === "windup" ? clamp(1 - e.stateT / C.windup, 0, 1) : 0;
      var chg = e.state === "charge" ? 1 : 0;
      var rec = e.state === "recover" ? clamp(e.stateT / 0.42, 0, 1) : 0;
      var ph = e.t * (8 + 5 * mv) + e.seed;
      var gait = mv * 0.32, fold = wind * 0.6 + rec * 0.35;
      P.legFL.rotation.x = Math.sin(ph) * gait + fold + chg * 0.9;
      P.legFR.rotation.x = -Math.sin(ph) * gait + fold + chg * 0.9;
      P.legRL.rotation.x = -Math.sin(ph) * gait - fold * 0.9 - chg * 0.75;
      P.legRR.rotation.x = Math.sin(ph) * gait - fold * 0.9 - chg * 0.75;
      P.body.rotation.x = -0.16 * wind + 0.14 * chg - 0.05 * rec + Math.sin(ph * 2) * 0.02 * mv;
      P.head.rotation.x = -0.30 * wind + 0.12 * chg + Math.sin(e.t * 2.6 + e.seed) * 0.04;
      P.tail.rotation.x = -0.38 * wind + 0.18 * chg + Math.sin(e.t * 4.2 + e.seed) * 0.08;
      P.tail.rotation.y = Math.sin(e.t * 5.1 + e.seed) * 0.28;
      rig.offZ = wind * 1.2 - chg * 0.4;
    };
    return rig;
  }

  function tideray() {
    var rig = makeRig("tideray", "tideray", [
      { id: "wingL", pivot: [-0.3, 1.0, -0.4], pick: function (x, y, z) { return x < -0.3; } },
      { id: "wingR", pivot: [0.3, 1.0, -0.4], pick: function (x, y, z) { return x > 0.3; } },
      { id: "tail", pivot: [0, 1.0, 0.6], pick: function (x, y, z) { return Math.abs(x) < 0.3 && z > 0.55; } },
      { id: "head", tri: true, pivot: [0, 1.0, -2.8], pick: function (x, y, z) { return z < -2.8; } },
      { id: "body", pivot: [0, 1.0, 0] }
    ], null);
    if (rig) rig.pose = function (e, dt, time, PL) {
      var P = rig.parts, mv = clamp(e.walk, 0, 1);
      var flap = Math.sin(e.t * (4.6 + mv * 2.4) + e.seed);
      var aim = clamp(1 - e.atkCd / 0.9, 0, 1);
      var dx = PL.x - e.x, dz = PL.z - e.z, dl = Math.sqrt(dx * dx + dz * dz) || 1;
      var dy = (PL.y + 3.2) - (e.y + e.def.top * 0.55 + 0.4);
      var pitch = clamp(Math.atan2(dy, dl), -0.7, 0.7);
      P.wingL.rotation.z = -(0.08 + flap * 0.46 + aim * 0.10);
      P.wingR.rotation.z = (0.08 + flap * 0.46 + aim * 0.10);
      P.wingL.rotation.x = 0.06 * flap;
      P.wingR.rotation.x = 0.06 * flap;
      P.tail.rotation.y = Math.sin(e.t * 3.2 + e.seed) * 0.30;
      P.tail.rotation.x = Math.sin(e.t * 2.0 + e.seed) * 0.12;
      if (P.head) {
        P.head.rotation.x = pitch * (0.3 + 0.7 * aim) + Math.sin(e.t * 4.1 + e.seed) * 0.04;
        P.head.rotation.y = Math.sin(e.t * 3.3 + e.seed) * 0.08;
      }
      P.body.rotation.x = Math.sin(e.t * 2.2 + e.seed) * 0.03;
      rig.poseRX = pitch * aim * 0.55;
      rig.offY = e.atkT > 0 ? 0.18 : 0;
    };
    return rig;
  }

  function lumenHunter() {
    var rig = makeRig("lumen_hunter", "lumen_hunter", [
      { id: "finL", pivot: [-2.0, 1.3, -0.6], pick: function (x, y, z) { return x < -1.8; } },
      { id: "finR", pivot: [2.0, 1.3, -0.6], pick: function (x, y, z) { return x > 1.8; } },
      { id: "lure", parent: "body", pivot: [0, 3.2, -0.8], pick: function (x, y, z) { return y > 2.8 && z < -0.5 && Math.abs(x) < 1.0; } },
      { id: "jaw", parent: "head", pivot: [0, 1.1, -3.8], pick: function (x, y, z) { return z < -3.6 && y < 1.25; } },
      { id: "head", parent: "body", pivot: [0, 1.9, -3.6], pick: function (x, y, z) { return z < -3.6; } },
      { id: "tail", parent: "body", pivot: [0, 1.5, 3.2], pick: function (x, y, z) { return z > 3.4; } },
      { id: "body", pivot: [0, 1.6, 0] }
    ], null);
    if (rig) rig.pose = function (e, dt, time, PL) {
      var P = rig.parts, mv = clamp(e.walk, 0, 1);
      var flap = Math.sin(e.t * (4.2 + mv * 2.0) + e.seed);
      var aim = clamp(1 - e.atkCd / 0.9, 0, 1);
      var dx = PL.x - e.x, dz = PL.z - e.z, dl = Math.sqrt(dx * dx + dz * dz) || 1;
      var dy = (PL.y + 3.2) - (e.y + e.def.top * 0.55 + 0.4);
      var pitch = clamp(Math.atan2(dy, dl), -0.7, 0.7);
      P.finL.rotation.z = -(0.10 + flap * 0.40);
      P.finR.rotation.z = (0.10 + flap * 0.40);
      P.tail.rotation.y = Math.sin(e.t * 3.6 + e.seed) * 0.32;
      P.tail.rotation.x = Math.sin(e.t * 2.3 + e.seed) * 0.10;
      P.lure.rotation.x = Math.sin(e.t * 2.7 + e.seed) * 0.14 - 0.10;
      P.lure.rotation.z = Math.sin(e.t * 2.1 + e.seed) * 0.16;
      P.head.rotation.x = pitch * (0.3 + 0.7 * aim) + Math.sin(e.t * 3.5 + e.seed) * 0.03;
      var bite = e.atkT > 0 ? Math.sin(clamp(e.atkT / 0.36, 0, 1) * Math.PI) : 0;
      P.jaw.rotation.x = -(0.10 + aim * 0.18 + bite * 0.5);
      rig.poseRX = pitch * aim * 0.45;
      rig.offY = e.atkT > 0 ? 0.14 : 0;
    };
    return rig;
  }

  var BUILDERS = {
    skitter: skitter, needlebeak: needlebeak, gulp_eel: gulpEel, brinejaw: brinejaw,
    ridge_stalker: ridgeStalker, tideray: tideray, lumen_hunter: lumenHunter
  };
  R.enemy = function (kind, mat) {
    var b = BUILDERS[kind];
    if (!b) return null;
    var rig = b();
    if (!rig) return null;
    /* materials are owned per enemy instance */
    for (var i = 0; i < rig.list.length; i++) rig.list[i].material = mat;
    return rig;
  };

  /* ================================================================ Warden */
  R.warden = function (mat) {
    var WB = [-80, -60, -36.5, -13, 10.5, 34, 57.5, 80];
    var specs = [
      { id: "jaw", parent: "head", pivot: [0, 8.0, -59.5], pick: function (x, y, z) { return z < -59.5 && y < 9.0; } },
      { id: "head", parent: "s0", pivot: [0, 11.0, -58.0], pick: function (x, y, z) { return z < -59.5; } },
      { id: "finL", parent: "s0", pivot: [-11.5, 9.0, -30], pick: function (x, y, z) { return x < -10.5 && z > -52 && z < -22; } },
      { id: "finR", parent: "s0", pivot: [11.5, 9.0, -30], pick: function (x, y, z) { return x > 10.5 && z > -52 && z < -22; } }
    ];
    for (var i = 0; i < 7; i++) {
      var z0 = WB[i], z1 = WB[i + 1];
      var pivot = i === 0 ? [0, 11, -58] : [0, 11, z0];
      var spec = { id: "s" + i, pivot: pivot, slice: i < 6 };
      if (i > 0) spec.parent = "s" + (i - 1);
      if (i < 6) spec.pick = (function (a, b) { return function (x, y, z) { return z >= a && z < b; }; })(z0, z1);
      specs.push(spec);
    }
    return makeRig("warden", "warden", specs, mat);
  };
  R.wardenPose = function (rig, b, time) {
    if (!rig || !b) return;
    var P = rig.parts, ph = b.phase || 1, t = b.t, st = b.state;
    /* distinct silhouettes: P1 low stalker, P2 sweeping coil, P3 reared fury */
    var arch = ph === 1 ? 0.020 : ph === 2 ? 0.010 : 0.056;
    var wave = ph === 1 ? 0.050 : ph === 2 ? 0.150 : 0.085;
    var ws = ph === 1 ? 1.7 : ph === 2 ? 2.2 : 3.0;
    var wk = ph === 1 ? 0.55 : ph === 2 ? 0.72 : 0.85;
    var headPitch = ph === 1 ? 0.16 : ph === 2 ? -0.10 : 0.34;
    var jaw = ph === 1 ? 0.04 : ph === 2 ? 0.16 : 0.26 + 0.14 * Math.sin(t * 6.5);
    var fin = ph === 1 ? 0.08 : ph === 2 ? 0.52 : 0.88;
    var lift = ph === 1 ? 0 : ph === 2 ? 1.2 + Math.sin(t * 1.8) * 0.35 : 4.0 + Math.sin(t * 2.6) * 0.8;
    var jit = 0, roll = ph === 1 ? 0 : ph === 2 ? Math.sin(t * 1.5) * 0.030 : Math.sin(t * 3.4) * 0.055;
    if (st === "tele") {
      var kt = smooth(1 - clamp(b.stateT / 1.2, 0, 1));
      arch += kt * 0.045; headPitch += kt * 0.42; jaw = 0.2 + kt * 0.38; lift += kt * 4.6; fin += kt * 0.2; wave *= (1 - kt * 0.65);
    } else if (st === "strike") {
      var ks = smooth(1 - clamp(b.stateT / 0.27, 0, 1));
      arch -= 0.026 + ks * 0.045; headPitch -= 0.62; jaw = 0.6; lift -= ks * 3.6; wave *= 0.5;
    } else if (st === "exposed") {
      arch = 0.003; headPitch = -0.22; jaw = 0.34 + 0.14 * Math.sin(t * 9); fin = 0.2; wave *= 0.35; lift = 0; roll = 0;
    } else if (st === "volley") {
      headPitch += 0.15 + Math.sin(t * 8) * 0.06; jaw = 0.45 + 0.2 * Math.sin(t * 12); lift += 1.2;
    } else if (st === "summon" || st === "surge") {
      arch += 0.024; headPitch += 0.30; jaw = 0.70; fin = 0.80; lift += 1.6; jit = 0.022;
    } else if (st === "dying") {
      arch *= 0.4; headPitch = -0.30; jaw = 0.60; jit = 0.05; lift = -1.0; wave *= 0.5; roll = 0;
    }
    for (var i = 0; i < 7; i++) {
      var s = P["s" + i]; if (!s) continue;
      s.rotation.x = arch + Math.sin(t * 2.1 + i * 0.7) * 0.012 + Math.sin(t * 31 + i) * jit;
      s.rotation.y = Math.sin(t * ws - i * wk) * wave + (jit ? Math.sin(t * 27 + i * 1.3) * jit : 0);
      s.rotation.z = (ph >= 2 ? Math.sin(t * (ph === 3 ? 5.2 : 2.4) - i * 0.5) * (ph === 3 ? 0.028 : 0.016) : 0) + Math.sin(t * 13 + i) * jit * 0.5;
    }
    if (P.head) {
      P.head.rotation.x = headPitch + Math.sin(t * 2.2) * 0.04 + Math.sin(t * 29) * jit;
      P.head.rotation.y = ph === 2 ? Math.sin(t * 2.4) * 0.42 : ph === 3 ? Math.sin(t * 3.6) * 0.16 : Math.sin(t * 1.6) * 0.08;
      P.head.rotation.z = ph === 3 ? Math.sin(t * 4.6) * 0.05 : 0;
    }
    if (P.jaw) P.jaw.rotation.x = -jaw;
    if (P.finL) P.finL.rotation.z = -(fin + Math.sin(t * 3.1) * 0.06);
    if (P.finR) P.finR.rotation.z = (fin + Math.sin(t * 3.1) * 0.06);
    rig.root.position.y = lift;
    rig.root.rotation.z = roll;
  };

  /* ================================================================ ambient fauna */
  R.faunaBloom = function (mat) {
    return makeRig("bloom_drifter", "bloom_drifter", [
      { id: "tentacles", pivot: [0, 7.2, 0], pick: function (x, y, z) { return y < 7.2; } },
      { id: "bell", pivot: [0, 7.2, 0] }
    ], mat);
  };
  R.faunaConduit = function (mat) {
    var CB = [-200, -133.3, -66.7, 0, 66.7, 133.3, 200];
    var specs = [];
    for (var i = 0; i < 6; i++) {
      var z0 = CB[i], z1 = CB[i + 1];
      var spec = { id: "s" + i, pivot: [0, 6, z0], slice: i < 5, parent: i > 0 ? "s" + (i - 1) : null };
      if (i < 5) spec.pick = (function (a, b) { return function (x, y, z) { return z >= a && z < b; }; })(z0, z1);
      specs.push(spec);
    }
    return makeRig("conduit_eel", "conduit_eel", specs, mat);
  };

  window.TLRigs = R;
})();
