/* Tidelock Forge — the drowned atoll.
   Underwater terrain, surface, caustic light shafts, kelp forest, coral gardens,
   sunken wrecks, drop pod, forge pedestal, core crystals and depth lighting.
   Built on three.js r160 + the packed kit in models/tidelock.bin. */
(function () {
  "use strict";
  var THREE = window.THREE, ML = window.TLModels, FX = window.TLFX;
  var TAU = Math.PI * 2;
  var W = {};

  W.SURFACE_Y = 0;
  W.WORLD_R = 194;
  /* Cost knobs the adaptive guard uses: kept decorative glow sprites / light
     shafts, extra fog density and far clip plane. Fixed glows (beacon, pod, fab,
     cores, vents, gems) always stay visible so the scene keeps its identity. */
  W.PERF_TIERS = [
    { glows: 24, shafts: 13, fogMul: 1.0, far: 620 },
    { glows: 17, shafts: 9, fogMul: 1.08, far: 540 },
    { glows: 9, shafts: 5, fogMul: 1.18, far: 460 },
    { glows: 4, shafts: 2, fogMul: 1.32, far: 380 }
  ];

  /* ---------------------------------------------------------------- helpers */
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function sm(a, b, x) { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); }
  function rng(seed) {
    var s = (seed >>> 0) || 1;
    return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  }
  function rgb(hex) { var c = new THREE.Color(hex); return [c.r, c.g, c.b]; }
  function mixc(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
  function gauss(x, z, cx, cz, sx, sz) {
    var dx = (x - cx) / sx, dz = (z - cz) / sz;
    return Math.exp(-(dx * dx + dz * dz));
  }

  /* ---------------------------------------------------------------- terrain shape */
  W.floorY = function (x, z) {
    var r = Math.sqrt(x * x + z * z);
    var h = -15.5 - 13.5 * sm(18, 58, r) - 11 * sm(58, 120, r) - 5 * sm(120, 190, r);
    var dune = 2.1 * Math.sin(x * 0.07 + 0.8) * Math.cos(z * 0.06 - 0.4) +
               1.0 * Math.sin(x * 0.17 + z * 0.13 + 1.4) + 0.45 * Math.sin(x * 0.33 - z * 0.27);
    h += dune * sm(8, 28, r);
    h += 7.5 * gauss(x, z, -80, 8, 34, 44);         // Kelp Cradle shelf
    h += 6.2 * gauss(x, z, 88, 16, 32, 40);         // Coral Reach rise
    h -= 16.5 * gauss(x, z, -6, -106, 44, 34);      // Abyssal Rift trench
    h -= 8.0 * gauss(x, z, 48, 98, 55, 32);         // Drowned Basin
    h += 2.0 * Math.exp(-(((x - 100) / 12) * ((x - 100) / 12) + ((z + 10) / 20) * ((z + 10) / 20))) * Math.sin(z * 0.25);
    h += 34 * sm(190, 238, r);                       // atoll rim
    return h;
  };

  W.zoneWeights = function (x, z) {
    return {
      kelp: gauss(x, z, -80, 8, 46, 58),
      coral: gauss(x, z, 88, 16, 42, 52),
      rift: gauss(x, z, -6, -108, 50, 42),
      basin: gauss(x, z, 48, 98, 58, 38)
    };
  };
  W.biomeAt = function (x, z) {
    var w = W.zoneWeights(x, z);
    if (w.rift > 0.45) return "rift";
    if (w.coral > 0.44) return "coral";
    if (w.kelp > 0.44) return "kelp";
    if (w.basin > 0.42) return "deep";
    if (Math.sqrt(x * x + z * z) > 132) return "deep";
    return "shelf";
  };
  W.yawTo = function (dx, dz) { return Math.atan2(-dx, -dz); };   // kit models face -Z

  /* ---------------------------------------------------------------- geometry batches */
  function Batch() { this.p = []; this.c = []; this.g = []; this.u = []; }
  Batch.prototype.tri = function (a, b, c, col, glow) {
    var g = glow || 0;
    var pts = [a, b, c];
    for (var i = 0; i < 3; i++) {
      var v = pts[i];
      this.p.push(v[0], v[1], v[2]);
      this.c.push(col[0], col[1], col[2]);
      this.g.push(g);
      this.u.push(v[0] * 0.24, v[2] * 0.24);
    }
  };
  Batch.prototype.quad = function (a, b, c, d, col, glow) {
    this.tri(a, b, c, col, glow); this.tri(a, c, d, col, glow);
  };
  Batch.prototype.addGeometry = function (geo, matrix, colMul, glowMul) {
    var pos = geo.attributes.position, col = geo.attributes.color, glow = geo.attributes.aGlow, uv = geo.attributes.uv;
    var v = new THREE.Vector3(), cm = colMul == null ? 1 : colMul, gm = glowMul == null ? 1 : glowMul;
    for (var i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i).applyMatrix4(matrix);
      this.p.push(v.x, v.y, v.z);
      this.c.push(col ? col.getX(i) * cm : cm, col ? col.getY(i) * cm : cm, col ? col.getZ(i) * cm : cm);
      this.g.push((glow ? glow.getX(i) : 0) * gm);
      this.u.push(uv ? uv.getX(i) : 0, uv ? uv.getY(i) : 0);
    }
  };
  Batch.prototype.geometry = function () {
    var g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(this.p), 3));
    g.setAttribute("color", new THREE.BufferAttribute(new Float32Array(this.c), 3));
    g.setAttribute("aGlow", new THREE.BufferAttribute(new Float32Array(this.g), 1));
    g.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(this.u), 2));
    g.computeVertexNormals();
    g.computeBoundingSphere();
    return g;
  };
  Batch.prototype.build = function (mat) {
    var m = new THREE.Mesh(this.geometry(), mat);
    m.castShadow = true; m.receiveShadow = true;
    return m;
  };

  function SwayBatch() { this.p = []; this.c = []; this.g = []; this.u = []; this.s = []; }
  SwayBatch.prototype.tri = function (a, b, c, ca, cb, cc, sa, sb, sc) {
    var pts = [a, b, c], cols = [ca, cb, cc], sw = [sa, sb, sc];
    for (var i = 0; i < 3; i++) {
      var v = pts[i];
      this.p.push(v[0], v[1], v[2]);
      this.c.push(cols[i][0], cols[i][1], cols[i][2]);
      this.g.push(0);
      this.u.push(0, 0);
      this.s.push(sw[i]);
    }
  };
  SwayBatch.prototype.quad = function (a, b, c, d, ca, cb, cc, cd, sa, sb, sc, sd) {
    this.tri(a, b, c, ca, cb, cc, sa, sb, sc);
    this.tri(a, c, d, ca, cc, cd, sa, sc, sd);
  };
  SwayBatch.prototype.build = function (mat) {
    var g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(this.p), 3));
    g.setAttribute("color", new THREE.BufferAttribute(new Float32Array(this.c), 3));
    g.setAttribute("aSway", new THREE.BufferAttribute(new Float32Array(this.s), 1));
    g.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(this.u), 2));
    g.computeVertexNormals();
    g.computeBoundingSphere();
    var m = new THREE.Mesh(g, mat);
    m.castShadow = false; m.receiveShadow = true;
    return m;
  };

  /* Software-GL tier: split a merged batch into spatial chunks so the view
     frustum and a distance limit can skip vertex processing + fill for the
     kelp, props and rocks that are out of view. Same triangles, same colours. */
  function chunkMesh(batch, mat, cell, cast, receive) {
    var triCount = batch.p.length / 9, i, t, b;
    var cellOf = new Int32Array(triCount), index = {}, count = 0;
    for (t = 0; t < triCount; t++) {
      b = t * 9;
      var kx = Math.floor((batch.p[b] + batch.p[b + 3] + batch.p[b + 6]) / (3 * cell));
      var ky = Math.floor((batch.p[b + 1] + batch.p[b + 4] + batch.p[b + 7]) / (3 * cell));
      var kz = Math.floor((batch.p[b + 2] + batch.p[b + 5] + batch.p[b + 8]) / (3 * cell));
      var key = kx + "_" + ky + "_" + kz;
      var id = index[key];
      if (id === undefined) { id = index[key] = count++; }
      cellOf[t] = id;
    }
    var cnt = new Int32Array(count);
    for (t = 0; t < triCount; t++) cnt[cellOf[t]]++;
    var lists = new Array(count);
    for (i = 0; i < count; i++) { lists[i] = new Int32Array(cnt[i]); cnt[i] = 0; }
    for (t = 0; t < triCount; t++) { var li = cellOf[t], la = cnt[li]++; lists[li][la] = t; }
    var sway = !!batch.s;
    var group = new THREE.Group();
    for (i = 0; i < count; i++) {
      var tlist = lists[i], nTri = tlist.length;
      var map = {}, np = [], nc = [], ng = [], nu = [], ns = sway ? [] : null, idx = new Uint32Array(nTri * 3), nv = 0;
      for (var q = 0; q < nTri * 3; q++) {
        var tt = tlist[(q / 3) | 0], vv3 = q % 3;
        var s9 = tt * 9 + vv3 * 3, s3 = tt * 3 + vv3, s6 = tt * 6 + vv3 * 2;
        var px = batch.p[s9], py = batch.p[s9 + 1], pz = batch.p[s9 + 2];
        var cr = batch.c[s9], cg = batch.c[s9 + 1], cb = batch.c[s9 + 2];
        var gl = batch.g[s3], uu = batch.u[s6], vv = batch.u[s6 + 1];
        var swv = sway ? batch.s[s3] : 0;
        // Merge vertices shared by neighbouring triangles so SwiftShader shades
        // roughly a third of the vertices (indexed geometry, smooth normals).
        var vk = Math.round(px * 64) + "_" + Math.round(py * 64) + "_" + Math.round(pz * 64) + "_" +
          Math.round(cr * 40) + "_" + Math.round(cg * 40) + "_" + Math.round(cb * 40) + "_" +
          Math.round(gl * 16) + "_" + Math.round(uu * 16) + "_" + Math.round(vv * 16) + (sway ? "_" + Math.round(swv * 32) : "");
        var vi = map[vk];
        if (vi === undefined) {
          vi = map[vk] = nv++;
          np.push(px, py, pz); nc.push(cr, cg, cb); ng.push(gl); nu.push(uu, vv);
          if (sway) ns.push(swv);
        }
        idx[q] = vi;
      }
      var geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.Float32BufferAttribute(np, 3));
      geo.setAttribute("color", new THREE.Float32BufferAttribute(nc, 3));
      geo.setAttribute("aGlow", new THREE.Float32BufferAttribute(ng, 1));
      geo.setAttribute("uv", new THREE.Float32BufferAttribute(nu, 2));
      if (sway) geo.setAttribute("aSway", new THREE.Float32BufferAttribute(ns, 1));
      geo.setIndex(new THREE.BufferAttribute(idx, 1));
      geo.computeVertexNormals();
      geo.computeBoundingSphere();
      if (sway && geo.boundingSphere) geo.boundingSphere.radius += 2.5;
      var m = new THREE.Mesh(geo, mat);
      m.castShadow = !!cast; m.receiveShadow = !!receive;
      m.frustumCulled = true;
      group.add(m);
    }
    return group;
  }

  /* Indexed variant for the terrain grid: same triangles/normals, split so the
     frustum can skip off-screen tiles on the software-GL tier. */
  function chunkIndexed(geo, mat, cell, cast, receive) {
    var pos = geo.attributes.position, nor = geo.attributes.normal, col = geo.attributes.color, glow = geo.attributes.aGlow, uv = geo.attributes.uv;
    var idx = geo.index ? geo.index.array : null, triCount = idx ? idx.length / 3 : pos.count / 3;
    var i, t;
    var cellOf = new Int32Array(triCount), index = {}, count = 0;
    for (t = 0; t < triCount; t++) {
      var a = idx ? idx[t * 3] : t * 3, b = idx ? idx[t * 3 + 1] : t * 3 + 1, c = idx ? idx[t * 3 + 2] : t * 3 + 2;
      var kx = Math.floor((pos.getX(a) + pos.getX(b) + pos.getX(c)) / (3 * cell));
      var kz = Math.floor((pos.getZ(a) + pos.getZ(b) + pos.getZ(c)) / (3 * cell));
      var key = kx + "_" + kz;
      var id = index[key]; if (id === undefined) id = index[key] = count++;
      cellOf[t] = id;
    }
    var cnt = new Int32Array(count);
    for (t = 0; t < triCount; t++) cnt[cellOf[t]]++;
    var tris = new Array(count);
    for (i = 0; i < count; i++) tris[i] = new Uint32Array(cnt[i] * 3);
    cnt = new Int32Array(count);
    for (t = 0; t < triCount; t++) {
      var cid = cellOf[t], at = cnt[cid]++;
      tris[cid][at * 3] = idx ? idx[t * 3] : t * 3;
      tris[cid][at * 3 + 1] = idx ? idx[t * 3 + 1] : t * 3 + 1;
      tris[cid][at * 3 + 2] = idx ? idx[t * 3 + 2] : t * 3 + 2;
    }
    var group = new THREE.Group();
    var map = new Int32Array(pos.count);
    for (i = 0; i < count; i++) {
      var tri = tris[i];
      map.fill(-1);
      var np = [], nn = [], nc = [], ng = [], nu = uv ? [] : null, nv = 0;
      for (t = 0; t < tri.length; t++) {
        var oi = tri[t], ni = map[oi];
        if (ni < 0) {
          ni = map[oi] = nv++;
          np.push(pos.getX(oi), pos.getY(oi), pos.getZ(oi));
          if (nor) nn.push(nor.getX(oi), nor.getY(oi), nor.getZ(oi));
          if (col) nc.push(col.getX(oi), col.getY(oi), col.getZ(oi));
          if (glow) ng.push(glow.getX(oi));
          if (uv) nu.push(uv.getX(oi), uv.getY(oi));
        }
        tri[t] = ni;
      }
      var cg = new THREE.BufferGeometry();
      cg.setAttribute("position", new THREE.Float32BufferAttribute(np, 3));
      if (nor) cg.setAttribute("normal", new THREE.Float32BufferAttribute(nn, 3));
      if (col) cg.setAttribute("color", new THREE.Float32BufferAttribute(nc, 3));
      if (glow) cg.setAttribute("aGlow", new THREE.Float32BufferAttribute(ng, 1));
      if (uv) cg.setAttribute("uv", new THREE.Float32BufferAttribute(nu, 2));
      cg.setIndex(new THREE.BufferAttribute(tri, 1));
      cg.computeBoundingSphere();
      var m = new THREE.Mesh(cg, mat);
      m.castShadow = !!cast; m.receiveShadow = !!receive;
      m.frustumCulled = true;
      group.add(m);
    }
    return group;
  }

  function makeSwayMat() {
    if (window.TL_SOFT) {
      var sm = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, fog: true });
      sm.userData.uTime = { value: 0 };
      sm.onBeforeCompile = function (sh) {
        sh.uniforms.uTime = sm.userData.uTime;
        sh.uniforms.uSunDir = { value: new THREE.Vector3(0.32, 0.86, 0.38).normalize() };
        sh.vertexShader = "uniform float uTime;\nuniform vec3 uSunDir;\nattribute float aSway;\nvarying float vLit;\n" + sh.vertexShader.replace(
          "#include <begin_vertex>",
          "#include <begin_vertex>\n  float tlPh = position.x * 0.19 + position.z * 0.15 + position.y * 0.16;\n  transformed.x += sin(uTime * 0.82 + tlPh) * aSway;\n  transformed.z += cos(uTime * 0.61 + tlPh * 1.3) * aSway * 0.62;\n  transformed.y += sin(uTime * 1.25 + tlPh * 1.7) * aSway * 0.16;\n  vec3 tlNw = normalize(normal);\n  vLit = 0.74 + 0.5 * abs(dot(tlNw, uSunDir));"
        );
        sh.fragmentShader = "varying float vLit;\n" + sh.fragmentShader.replace("outgoingLight = diffuseColor.rgb;", "outgoingLight = diffuseColor.rgb * vLit;");
        sm.userData.shader = sh;
      };
      sm.customProgramCacheKey = function () { return "tl-sway-soft-v1"; };
      return sm;
    }
    var m = new THREE.MeshStandardMaterial({
      vertexColors: true, roughness: 0.84, metalness: 0.02, side: THREE.DoubleSide,
      flatShading: false, fog: true
    });
    m.userData.uTime = { value: 0 };
    m.onBeforeCompile = function (sh) {
      sh.uniforms.uTime = m.userData.uTime;
      sh.vertexShader = "uniform float uTime;\nattribute float aSway;\n" + sh.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\n  float tlPh = position.x * 0.19 + position.z * 0.15 + position.y * 0.16;\n  transformed.x += sin(uTime * 0.82 + tlPh) * aSway;\n  transformed.z += cos(uTime * 0.61 + tlPh * 1.3) * aSway * 0.62;\n  transformed.y += sin(uTime * 1.25 + tlPh * 1.7) * aSway * 0.16;"
      );
    };
    m.customProgramCacheKey = function () { return "tl-sway-v1"; };
    return m;
  }

  /* ---------------------------------------------------------------- flora builders */
  function addKelp(sb, x, z, fy, yaw, height, swayAmp, seed, cBase, cTip) {
    var soft = !!window.TL_SOFT;
    var segs = soft ? 4 : 6, i, j;
    var ca = Math.cos(yaw), sa = Math.sin(yaw);
    var stalkCol = mixc(cBase, cTip, 0.22);
    function stalkAt(u) {
      var bend = u * u * 0.85;
      return [x + Math.sin(seed + u * 2.4) * bend, fy + u * height, z + Math.cos(seed * 1.3 + u * 2.0) * bend];
    }
    // two crossed tapered ribbons form the stipe
    for (var side = 0; side < 2; side++) {
      var ang = yaw + side * Math.PI / 2;
      var sx = Math.cos(ang), sz = Math.sin(ang);
      for (j = 0; j < segs; j++) {
        var u0 = j / segs, u1 = (j + 1) / segs;
        var p0 = stalkAt(u0), p1 = stalkAt(u1);
        var w0 = 0.16 * (1 - u0 * 0.55) * (height / 9), w1 = 0.16 * (1 - u1 * 0.55) * (height / 9);
        var a = [p0[0] - sx * w0, p0[1], p0[2] - sz * w0], b = [p0[0] + sx * w0, p0[1], p0[2] + sz * w0];
        var c = [p1[0] + sx * w1, p1[1], p1[2] + sz * w1], d = [p1[0] - sx * w1, p1[1], p1[2] - sz * w1];
        var col0 = mixc(stalkCol, cTip, u0 * 0.45), col1 = mixc(stalkCol, cTip, u1 * 0.45);
        var sw0 = Math.pow(u0, 1.5) * swayAmp * 0.75, sw1 = Math.pow(u1, 1.5) * swayAmp * 0.75;
        sb.quad(a, b, c, d, col0, col0, col1, col1, sw0, sw0, sw1, sw1);
      }
    }
    // gas bladders and long golden blades
    var leaves = soft ? 5 : 7;
    for (i = 0; i < leaves; i++) {
      var lu = 0.2 + 0.78 * (i / (leaves - 1));
      var la = yaw + i * 2.35 + seed * 0.7;
      var len = (1.7 + ((i * 7 + seed * 3) % 5) * 0.32) * (0.72 + height / 26);
      var lw = 0.36 + 0.12 * ((i + seed) % 3);
      var pa = stalkAt(lu);
      var ox = Math.cos(la), oz = Math.sin(la);
      var tx = -oz, tz = ox;
      var lsegs = soft ? 3 : 4;
      var swBase = Math.pow(lu, 1.4) * swayAmp;
      var prevC = null, prevL = null, prevR = null, prevCol = null;
      for (j = 0; j <= lsegs; j++) {
        var t = j / lsegs;
        var out = len * (t * 0.95);
        var up = len * (t * 0.36 - t * t * 0.3) + ((i % 2) ? 0.16 : -0.10) * Math.sin(t * Math.PI);
        var cx = pa[0] + ox * out + Math.cos(la * 2 + t * 3.2) * 0.14 * t;
        var cy = pa[1] + up + t * t * 0.5;
        var cz = pa[2] + oz * out + Math.sin(la * 2 + t * 3.2) * 0.14 * t;
        var w = lw * (1 - t * 0.92) * (0.45 + 0.55 * Math.sin(Math.min(1, t * 2.4) * Math.PI * 0.5));
        var L = [cx - tx * w, cy, cz - tz * w], R = [cx + tx * w, cy, cz + tz * w];
        var col = mixc(cBase, cTip, 0.35 + 0.65 * t);
        var sw = swBase + t * 0.34 * (swayAmp / 1.1);
        if (j > 0) {
          sb.quad(prevL, prevR, R, L, prevCol, prevCol, col, col, swBase + (t - 1 / lsegs) * 0.3, swBase + (t - 1 / lsegs) * 0.3, sw, sw);
        }
        // a small float bladder at the base of each blade
        if (j === 1 && i % 2 === 0) {
          var bl = 0.15 + 0.05 * ((i + seed) % 3);
          var bx = cx, by = cy + bl * 0.75, bz = cz;
          sb.tri([bx - bl, by, bz], [bx, by + bl * 1.1, bz + bl], [bx + bl, by, bz], mixc(cTip, [1, 0.92, 0.6], 0.25), col, col, sw, sw, sw);
          sb.tri([bx - bl, by, bz], [bx + bl, by, bz], [bx, by - bl * 0.9, bz - bl], col, col, mixc(cBase, cTip, 0.4), sw, sw, sw);
        }
        prevL = L; prevR = R; prevCol = col;
      }
    }
  }

  function addGrass(sb, x, z, fy, seed, count, cA, cB) {
    var r = rng(seed * 7919 + 13);
    for (var n = 0; n < count; n++) {
      var ga = r() * TAU, gr = r() * 0.72;
      var bx = x + Math.cos(ga) * gr, bz = z + Math.sin(ga) * gr;
      var h = 1.0 + r() * 2.1, w = 0.09 + r() * 0.06;
      var la = r() * TAU, lx = Math.cos(la) * w, lz = Math.sin(la) * w;
      var bendX = Math.sin(ga + 1.1) * 0.45 * h, bendZ = Math.cos(ga + 0.4) * 0.45 * h;
      var segs = window.TL_SOFT ? 2 : 3, prev = null;
      var baseCol = mixc(cA, cB, 0.15 + r() * 0.25), tipCol = mixc(cB, [0.65, 0.75, 0.3], 0.25);
      for (var j = 0; j <= segs; j++) {
        var t = j / segs;
        var px = bx + bendX * t * t + Math.cos(seed + n + t * 2) * 0.06 * t;
        var py = fy + h * t;
        var pz = bz + bendZ * t * t + Math.sin(seed + n + t * 2) * 0.06 * t;
        var ww = w * (1 - t * 0.88);
        var L = [px - lx * ww / w, py, pz - lz * ww / w], R = [px + lx * ww / w, py, pz + lz * ww / w];
        var col = mixc(baseCol, tipCol, t);
        var sw = (t * t) * (0.22 + h * 0.08);
        if (prev) sb.quad(prev.L, prev.R, R, L, prev.col, prev.col, col, col, prev.sw, prev.sw, sw, sw);
        prev = { L: L, R: R, col: col, sw: sw };
      }
    }
  }

  function addCoralFan(sb, x, y, z, yaw, size, seed, cBase, cTip) {
    var side = [Math.cos(yaw), 0, Math.sin(yaw)];
    var nrm = [-Math.sin(yaw), 0, Math.cos(yaw)];
    var arms = window.TL_SOFT ? 5 : 7;
    for (var a = 0; a < arms; a++) {
      var ang = -1.15 + 2.3 * (a / (arms - 1)) + Math.sin(seed + a) * 0.08;
      var len = size * (0.66 + 0.34 * Math.cos(ang * 0.9) + 0.08 * Math.sin(seed * 2 + a));
      var lx = Math.sin(ang), ly = Math.cos(ang);
      var segs = window.TL_SOFT ? 3 : 4, prev = null;
      for (var j = 0; j <= segs; j++) {
        var t = j / segs;
        var out = len * t, rise = len * (Math.cos(ang) * t + 0.08 * Math.sin(t * 3 + a));
        var px = x + side[0] * lx * out + nrm[0] * Math.sin(t * 3 + seed + a) * 0.12 * size;
        var py = y + ly * out * 0.25 + rise * 0.78 + 0.1 * size;
        var pz = z + side[2] * lx * out + nrm[2] * Math.sin(t * 3 + seed + a) * 0.12 * size;
        var w = size * 0.085 * (1 - t * 0.85) * (0.6 + 0.4 * Math.sin(Math.min(1, t * 3) * Math.PI * 0.5));
        var A = [px - side[0] * w, py, pz - side[2] * w], B = [px + side[0] * w, py, pz + side[2] * w];
        var col = mixc(cBase, cTip, 0.12 + 0.88 * t);
        var sw = Math.pow(t * 0.7, 1.4) * 0.16;
        if (prev) {
          sb.quad(prev.A, prev.B, B, A, prev.col, prev.col, col, col, prev.sw, prev.sw, sw, sw);
          // small side twig for a branching silhouette
          if (j === 2 && a % 2 === 0) {
            var col2 = mixc(cTip, [1, 0.95, 0.8], 0.2);
            var sgn = (a % 4 === 0) ? 1 : -1;
            var tx2 = px + side[0] * sgn * 0.55 * size * 0.42 + side[2] * 0;
            var ty2 = py + size * 0.24;
            var tz2 = pz + side[2] * sgn * 0.55 * size * 0.42;
            sb.quad(B, [tx2, ty2, tz2], [tx2 + side[0] * 0.08, ty2 + 0.05, tz2 + side[2] * 0.08], [px, py + 0.1, pz], col, col2, col2, col, sw, 0.14, 0.14, sw);
          }
        }
        prev = { A: A, B: B, col: col, sw: sw };
      }
    }
  }

  function addTubeCoral(sb, x, fy, z, size, seed, cBase, cTip) {
    var r = rng(seed * 1031 + 7);
    var tubes = 2 + Math.floor(r() * 3);
    for (var k = 0; k < tubes; k++) {
      var bx = x + (r() - 0.5) * size * 1.1, bz = z + (r() - 0.5) * size * 1.1;
      var h = size * (1.1 + r() * 0.9), rad = size * (0.22 + r() * 0.1);
      var leanX = (r() - 0.5) * 0.42 * h, leanZ = (r() - 0.5) * 0.42 * h;
      var sides = window.TL_SOFT ? 6 : 8, rings = window.TL_SOFT ? 4 : 5;
      var prev = [];
      for (var j = 0; j <= rings; j++) {
        var t = j / rings;
        var ring = [];
        var rr = rad * (j === 0 ? 0.92 : j === rings ? 0.86 + 0.22 * Math.sin(t * Math.PI) : 0.72 + 0.34 * Math.sin(t * Math.PI));
        if (j === rings) rr = rad * 1.02;
        var cx = bx + leanX * t * t, cy = fy + h * t, cz = bz + leanZ * t * t;
        for (var s = 0; s <= sides; s++) {
          var a = s / sides * TAU;
          ring.push([cx + Math.cos(a) * rr, cy + Math.sin(a * 3 + seed) * rad * 0.14 * t, cz + Math.sin(a) * rr]);
        }
        if (j > 0) {
          for (var q = 0; q < sides; q++) {
            var col0 = mixc(cBase, cTip, (j - 1) / rings * 0.8);
            var col1 = mixc(cBase, cTip, j / rings * 0.8 + (j === rings ? 0.2 : 0));
            var sw = Math.pow((j - 1) / rings, 1.5) * 0.14, sw1 = Math.pow(j / rings, 1.5) * 0.14;
            sb.quad(prev[q], prev[q + 1], ring[q + 1], ring[q], col0, col0, col1, col1, sw, sw, sw1, sw1);
          }
        }
        prev = ring;
      }
    }
  }

  /* scattered deformed rock geometry (edited icosahedron, several variants) */
  function makeRockGeo(variant) {
    var g = new THREE.IcosahedronGeometry(1, 1);
    var p = g.attributes.position;
    for (var i = 0; i < p.count; i++) {
      var x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      var l = Math.sqrt(x * x + y * y + z * z) || 1;
      var nx = x / l, ny = y / l, nz = z / l;
      var f = 0.82 + 0.16 * Math.sin(nx * 4.7 + variant * 1.9) * Math.cos(ny * 3.9 + 0.6) +
              0.10 * Math.sin(nz * 6.3 + nx * 2.1 + variant);
      p.setXYZ(i, nx * f, ny * f * 0.86, nz * f);
    }
    g.computeVertexNormals();
    return g;
  }

  /* ---------------------------------------------------------------- build */
  W.build = function (scene, renderer) {
    var world = { group: new THREE.Group(), colliders: [], glows: [], shafts: [], cores: [], vents: [] };
    scene.add(world.group);

    var cFogShallow = new THREE.Color(0x2a8ea3), cFogMid = new THREE.Color(0x0e4d68), cFogDeep = new THREE.Color(0x041c30);
    var cFogKelp = new THREE.Color(0x1e5a4a), cFogCoral = new THREE.Color(0x2a6a82), cFogRift = new THREE.Color(0x0a1a36);
    var cFog = new THREE.Color(0x1b6e88);
    scene.background = cFog.clone();
    scene.fog = new THREE.FogExp2(cFog.getHex(), 0.0095);

    /* ---------- lights ---------- */
    var hemi = new THREE.HemisphereLight(0xbff4ff, 0x22606b, 1.05);
    scene.add(hemi);
    var sun = new THREE.DirectionalLight(0xfff1d0, 2.15);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.camera.left = -46; sun.shadow.camera.right = 46;
    sun.shadow.camera.top = 46; sun.shadow.camera.bottom = -46;
    sun.shadow.camera.near = 2; sun.shadow.camera.far = 160;
    sun.shadow.bias = -0.0008; sun.shadow.normalBias = 0.7;
    scene.add(sun); scene.add(sun.target);
    world.hemi = hemi; world.sun = sun;

    /* ---------- terrain ---------- */
    var TSIZE = 500, TSEG = 112; // 25k terrain triangles (was 32.8k at 128), same silhouette and collision
    var tg = new THREE.PlaneGeometry(TSIZE, TSIZE, TSEG, TSEG);
    tg.rotateX(-Math.PI / 2);
    var tp = tg.attributes.position, tuv = tg.attributes.uv;
    var tcol = new Float32Array(tp.count * 3), tglow = new Float32Array(tp.count);
    var cSand = rgb(0xb9a67a), cSand2 = rgb(0x9b9a78), cSilt = rgb(0x5b6b4a), cKelp = rgb(0x3f5142);
    var cCoral = rgb(0x9b7e74), cCoral2 = rgb(0xc0907e), cBasalt = rgb(0x1d2a36), cBasalt2 = rgb(0x2a3848);
    var cDeep = rgb(0x31465a), cRim = rgb(0x2c3b49), cRimTop = rgb(0x23342f);
    for (var ti = 0; ti < tp.count; ti++) {
      var tx = tp.getX(ti), tz = tp.getZ(ti), fy = W.floorY(tx, tz);
      tp.setY(ti, fy);
      tuv.setXY(ti, tx * 0.105, tz * 0.105);
      var nn = Math.sin(tx * 0.11 + tz * 0.07 + 0.8) * 0.5 + Math.sin(tx * 0.37 - tz * 0.23 + 1.7) * 0.3 + Math.sin(tz * 0.05 + 2.1) * 0.2;
      var nk = clamp(nn * 0.5 + 0.5, 0, 1);
      var w = W.zoneWeights(tx, tz);
      var rr = Math.sqrt(tx * tx + tz * tz);
      var c = mixc(cSand, cSand2, nk * 0.6);
      // slight green seagrass tint on the shelf
      if (w.kelp > 0.25) c = mixc(c, mixc(cSilt, cKelp, nk), clamp((w.kelp - 0.25) * 1.5, 0, 0.8));
      if (w.coral > 0.25) c = mixc(c, mixc(cCoral, cCoral2, nk), clamp((w.coral - 0.25) * 1.5, 0, 0.72));
      if (w.rift > 0.2) c = mixc(c, mixc(cBasalt, cBasalt2, nk), clamp((w.rift - 0.2) * 1.9, 0, 0.92));
      if (w.basin > 0.2) c = mixc(c, mixc(cDeep, cBasalt, nk * 0.7), clamp((w.basin - 0.2) * 1.7, 0, 0.8));
      if (rr > 182) c = mixc(c, mixc(cRim, cRimTop, nk), sm(182, 224, rr));
      tcol[ti * 3] = c[0]; tcol[ti * 3 + 1] = c[1]; tcol[ti * 3 + 2] = c[2];
      tglow[ti] = 0;
    }
    tg.setAttribute("color", new THREE.BufferAttribute(tcol, 3));
    tg.setAttribute("aGlow", new THREE.BufferAttribute(tglow, 1));
    tg.computeVertexNormals();
    var terrainMat = ML.makeMaterial({ flatShading: false, roughness: 0.96, metalness: 0.02, normalScale: 0.55, glow: 0, worldSpace: true });
    var terrain;
    if (window.TL_SOFT) { terrain = chunkIndexed(tg, terrainMat, 84, false, true); terrain.userData.cullDist = 150; }
    else {
      terrain = new THREE.Mesh(tg, terrainMat);
      terrain.receiveShadow = true; terrain.castShadow = false;
    }
    world.group.add(terrain);
    world.terrain = terrain;

    /* ---------- underwater surface seen from below ---------- */
    var surfFrag = window.TL_SOFT ? [
      "varying vec3 vWorld;",
      "uniform float uTime, uFogD; uniform vec3 uFog, uSunDir, uShallow, uDeep;",
      "void main(){",
      "  vec3 V = normalize(cameraPosition - vWorld);",
      "  float vy = clamp(V.y, 0.0, 1.0);",
      "  float win = vy * vy * (3.0 - 2.0 * vy);",
      "  float sd = max(dot(-V, uSunDir), 0.0);",
      "  float sd2 = sd * sd; float sd4 = sd2 * sd2; float sd8 = sd4 * sd4; float sd16 = sd8 * sd8; float sd32 = sd16 * sd16; float sd64 = sd32 * sd32;",
      "  vec3 sky = mix(uDeep, uShallow, win);",
      "  sky += vec3(0.86, 0.97, 1.0) * (sd8 * 1.1 + sd64 * 2.8);",
      "  float rip = 0.5 + 0.5 * sin(vWorld.x * 0.34 + uTime * 0.9 + vWorld.z * 0.21);",
      "  sky += vec3(0.62, 0.95, 0.96) * rip * 0.16 * (0.35 + 0.85 * win);",
      "  vec3 dv = cameraPosition - vWorld;",
      "  float ff = clamp(uFogD * uFogD * dot(dv, dv), 0.0, 1.0);",
      "  vec3 col = mix(sky, uFog * 0.8, ff);",
      "  gl_FragColor = vec4(col, 1.0);",
      "}"
    ].join("\n") : [
      "varying vec3 vWorld;",
      "uniform float uTime, uFogD; uniform vec3 uFog, uSunDir, uShallow, uDeep;",
      "float h21(vec2 p){ p = fract(p * vec2(127.1, 311.7)); p += dot(p, p + 34.5); return fract(p.x * p.y); }",
      "float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(h21(i), h21(i+vec2(1.0,0.0)), f.x), mix(h21(i+vec2(0.0,1.0)), h21(i+vec2(1.0,1.0)), f.x), f.y); }",
      "void main(){",
      "  vec2 p = vWorld.xz * 0.085;",
      "  float t = uTime * 0.42;",
      "  vec3 V = normalize(cameraPosition - vWorld);",
      "  vec3 dir = -V;",
      "  // rippling bright surface seen through Snell's window",
      "  float w1 = vn(p + vec2(t * 0.35, t * 0.21));",
      "  float w2 = vn(p * 2.1 + vec2(-t * 0.52, t * 0.4) + w1 * 1.4);",
      "  float w3 = vn(p * 4.3 + vec2(t * 0.8, -t * 0.31) + w2 * 1.1);",
      "  float caust = smoothstep(0.50, 0.92, w1 * 0.56 + w2 * 0.34 + w3 * 0.2);",
      "  float sd = max(dot(dir, uSunDir), 0.0);",
      "  float win = pow(clamp(V.y, 0.0, 1.0), 1.55);",
      "  vec3 sky = mix(uDeep, uShallow, win);",
      "  sky += vec3(0.86, 0.97, 1.0) * (pow(sd, 8.0) * 1.1 + pow(sd, 64.0) * 2.8);",
      "  sky += vec3(0.62, 0.95, 0.96) * caust * (0.35 + 0.85 * win);",
      "  vec3 col = sky;",
      "  float dist = length(cameraPosition - vWorld);",
      "  float ff = 1.0 - exp(-uFogD * uFogD * dist * dist);",
      "  col = mix(col, uFog * 0.8, clamp(ff, 0.0, 1.0));",
      "  gl_FragColor = vec4(col, 1.0);",
      "}"
    ].join("\n");
    var surfMat = new THREE.ShaderMaterial({
      side: THREE.DoubleSide, fog: false, depthWrite: false, transparent: false,
      uniforms: {
        uTime: { value: 0 }, uFog: { value: cFog.clone() }, uFogD: { value: 0.0095 },
        uSunDir: { value: new THREE.Vector3(-0.32, 0.86, -0.38).normalize() },
        uShallow: { value: new THREE.Color(0x49c9d6) }, uDeep: { value: new THREE.Color(0x0b3a5a) }
      },
      vertexShader: [
        "varying vec3 vWorld;",
        "void main(){ vec4 wp = modelMatrix * vec4(position, 1.0); vWorld = wp.xyz; gl_Position = projectionMatrix * viewMatrix * wp; }"
      ].join("\n"),
      fragmentShader: surfFrag
    });
    var surfGeo = new THREE.PlaneGeometry(620, 620, 1, 1);
    surfGeo.rotateX(Math.PI / 2);
    var surface = new THREE.Mesh(surfGeo, surfMat);
    surface.position.y = 0;
    /* Software-GL tier draws the surface after the opaque world so the depth
       test skips every pixel that terrain, props or kelp already cover. */
    surface.renderOrder = window.TL_SOFT ? 2 : -5; surface.frustumCulled = false;
    world.group.add(surface);
    world.surface = surface; world.surfMat = surfMat;

    /* ---------- static batch + shared prop material ---------- */
    var props = new Batch();
    var m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), e3 = new THREE.Euler(), v3 = new THREE.Vector3(), s3 = new THREE.Vector3();
    function put(batch, name, x, z, yawDeg, scale, opts) {
      opts = opts || {};
      var def = ML.defs[name]; if (!def) return null;
      e3.set(opts.rx || 0, (yawDeg || 0) * Math.PI / 180, opts.rz || 0, "YXZ");
      q4.setFromEuler(e3);
      v3.set(x, opts.y != null ? opts.y : W.floorY(x, z), z);
      var sc = opts.s != null ? opts.s : scale;
      s3.set(sc * (opts.sx || 1), sc * (opts.sy || 1), sc * (opts.sz || 1));
      m4.compose(v3, q4, s3);
      batch.addGeometry(ML.geoms[name], m4, opts.tint == null ? 1 : opts.tint, opts.glowMul == null ? 1 : opts.glowMul);
      return { x: x, y: v3.y, z: z };
    }
    function place(name, x, z, yawDeg, scale, opts) { return put(props, name, x, z, yawDeg, scale, opts); }

    /* ---------- drop pod + fabricator + forge pedestal ---------- */
    var pf = W.floorY(0, 0);
    place("outpost_pod_t0", 0, -2.2, 158, 0.9, { y: pf - 0.5, rz: 0.035, rx: -0.025, tint: 0.86, glowMul: 0.2 });
    place("fabricator_t0", 6.4, 3.8, 200, 0.92, { y: pf + 0.62 });
    place("chest_t1", 9.4, 0.4, 24, 1.0, { y: pf + 0.55 });
    place("locker_t0", -9.2, 1.4, 138, 1.0, { y: pf + 0.5 });
    place("tank_small_t1", -8.2, -3.6, 40, 0.85, { y: pf + 0.45 });
    place("power_pole_t1", -3.8, -5.8, 30, 0.72, { y: pf + 0.2, rz: 0.09 });
    place("pipe_t1", 8.6, 6.0, 64, 0.55, { y: pf + 0.55, rz: 0.08 });
    place("moonpool_t1", 2.0, 1.8, 0, 0.28, { y: pf + 0.24 }); // low landing ring under the pod
    var fabSite = { x: 6.4, y: pf + 2.0, z: 3.8, r: 5.0 };
    world.fab = fabSite;
    // beacon pedestal at the front-left of the pod
    var bx = -5.8, bz = 4.4;
    (function () {
      var gold = rgb(0xc9a04a), dark = rgb(0x24313d), rim = rgb(0x35495a), glowc = rgb(0xffc46b);
      var seg = 12;
      function band(radius0, radius1, y0, y1, col, glow) {
        for (var i = 0; i < seg; i++) {
          var a0 = i / seg * TAU, a1 = (i + 1) / seg * TAU;
          var c0 = Math.cos(a0), s0 = Math.sin(a0), c1 = Math.cos(a1), s1 = Math.sin(a1);
          props.quad([bx + c0 * radius0, y0, bz + s0 * radius0], [bx + c1 * radius0, y0, bz + s1 * radius0],
                     [bx + c1 * radius1, y1, bz + s1 * radius1], [bx + c0 * radius1, y1, bz + s0 * radius1], col, glow);
        }
      }
      band(3.0, 2.65, pf + 0.42, pf + 0.42, dark, 0);
      band(2.65, 2.65, pf + 0.42, pf + 0.95, rim, 0);
      band(2.65, 2.25, pf + 0.95, pf + 0.95, dark, 0);
      band(2.25, 2.25, pf + 0.95, pf + 1.28, gold, 0);
      band(2.25, 1.92, pf + 1.28, pf + 1.28, rim, 0);
      band(2.08, 1.86, pf + 1.285, pf + 1.285, glowc, 0.8);
      band(1.86, 1.5, pf + 1.28, pf + 1.28, dark, 0);
    })();
    place("keeper", bx, bz, 0, 0.36, { y: pf + 1.42, tint: 0.82, glowMul: 0.32 });
    var beaconSite = { x: bx, y: pf + 2.0, z: bz, r: 5.0 };
    world.beacon = beaconSite;
    world.sites = {
      pod: { x: 0, y: pf, z: -2.0, spawn: { x: 0, y: pf + 1.35, z: 15.5 } },
      fab: fabSite, beacon: beaconSite, wrecks: []
    };
    world.colliders.push({ x: 0, y: pf + 4.2, z: -2.2, r: 5.0 });
    world.colliders.push({ x: fabSite.x, y: fabSite.y + 0.3, z: fabSite.z, r: 1.7 });
    world.colliders.push({ x: bx, y: pf + 2.2, z: bz, r: 1.6 });

    /* ---------- helpers for glows ---------- */
    var glowTexSoft = FX.glowTexture("rgba(255,255,255,0.95)", "rgba(255,255,255,0.18)");
    var glowTexWide = FX.glowTexture("rgba(255,244,215,0.95)", "rgba(255,170,80,0.16)");
    var glowTexCyan = FX.glowTexture("rgba(190,250,255,0.95)", "rgba(70,200,255,0.16)");
    function makeGlow(x, y, z, color, sx, sy, opacity, tex, additive) {
      var mat = new THREE.SpriteMaterial({ map: tex || glowTexSoft, color: color, transparent: true, opacity: opacity == null ? 0.6 : opacity, depthWrite: false, blending: additive === false ? THREE.NormalBlending : THREE.AdditiveBlending, fog: false });
      var sp = new THREE.Sprite(mat); sp.position.set(x, y, z); sp.scale.set(sx, sy, 1); sp.renderOrder = 5;
      world.group.add(sp); world.glows.push({ sp: sp, base: sp.scale.clone(), op: mat.opacity, phase: Math.random() * 6.28, rate: 1.2 + Math.random() * 1.4, bob: 0 });
      return sp;
    }

    // pod beacon glows
    makeGlow(0, pf + 10.0, -2.2, 0xffc27a, 6.0, 9.0, 0.17, glowTexWide);
    makeGlow(-0.2, pf + 11.2, -2.2, 0xffe4b0, 1.7, 1.7, 0.36, glowTexSoft);
    // fabricator warm glow
    makeGlow(fabSite.x, pf + 3.4, fabSite.z, 0xffb45e, 4.2, 4.2, 0.2, glowTexWide);
    // beacon column
    var beaconBeam = makeGlow(bx, pf + 17.0, bz, 0xffc46b, 4.6, 34.0, 0.06, glowTexWide);
    beaconBeam.userData.fixed = true;
    world.beaconBeam = beaconBeam;
    var beaconGlow = makeGlow(bx, pf + 2.8, bz, 0xffd089, 6.5, 8.5, 0.24, glowTexWide);
    beaconGlow.userData.fixed = true;
    world.beaconGlow = beaconGlow;
    world.beaconLight = new THREE.PointLight(0xffb060, 0.8, 22, 1.6);
    world.beaconLight.position.set(bx, pf + 3.0, bz);
    scene.add(world.beaconLight);
    // pod point light
    world.podLight = new THREE.PointLight(0xffb066, 0.65, 24, 1.6);
    world.podLight.position.set(0, pf + 3.4, 5.0);
    scene.add(world.podLight);

    /* ---------- the three wrecks + cores ---------- */
    var coreTex = glowTexCyan;
    var coreBatch = new Batch();
    (function () {
      var cc1 = rgb(0x7defff), cc2 = rgb(0xd9fdff), cc0 = rgb(0x2c9fc0);
      function crystal(ox, oz, h, rad, tiltX, tiltZ, yaw) {
        var base = [ox, -h * 0.45, oz], top = [ox + Math.sin(tiltZ) * h * 0.8, h * 0.56, oz + Math.sin(tiltX) * h * 0.8];
        var seg = 6, rings = [[-0.25, 0.72], [0.12, 1.0], [0.32, 0.62]];
        var prev = null;
        for (var r = 0; r < rings.length; r++) {
          var ring = [];
          for (var s = 0; s < seg; s++) {
            var a = s / seg * TAU + yaw;
            ring.push([ox + Math.cos(a) * rad * rings[r][1] + (top[0] - ox) * (rings[r][0] + 0.25) * 1.1, h * rings[r][0], oz + Math.sin(a) * rad * rings[r][1] + (top[2] - oz) * (rings[r][0] + 0.25) * 1.1]);
          }
          if (!prev) {
            for (var s1 = 0; s1 < seg; s1++) coreBatch.tri(base, ring[s1 + 1] || ring[0], ring[s1], cc0, 1);
          } else {
            for (var s2 = 0; s2 < seg; s2++) {
              var a0 = prev[s2], a1 = prev[(s2 + 1) % seg], b0 = ring[s2], b1 = ring[(s2 + 1) % seg];
              coreBatch.tri(a0, a1, b1, cc1, 1); coreBatch.tri(a0, b1, b0, cc2, 1);
            }
          }
          prev = ring;
        }
        var last = prev[0];
        for (var s3 = 0; s3 < seg; s3++) coreBatch.tri(top, prev[s3], prev[(s3 + 1) % seg], cc2, 1);
      }
      crystal(0, 0, 2.5, 0.38, 0.05, 0.02, 0.3);
      crystal(0.46, 0.16, 1.6, 0.24, 0.3, 0.35, 1.1);
      crystal(-0.42, 0.28, 1.45, 0.23, -0.28, -0.34, 2.2);
      crystal(-0.16, -0.42, 1.3, 0.2, 0.32, -0.26, 0.8);
      crystal(0.34, -0.36, 1.2, 0.18, -0.3, 0.3, 1.8);
    })();
    var coreGeo = coreBatch.geometry();
    var coreMat = ML.makeMaterial({ glow: 3.6, roughness: 0.32, metalness: 0.12, flatShading: true });
    function addCore(i, name, shortName, zone, x, z, yLift, color, yawDeg) {
      var f = W.floorY(x, z);
      var cy = f + yLift;
      // small pedestal under the core
      var gold = rgb(0xb8944a), dark = rgb(0x1c2733);
      for (var k = 0; k < 8; k++) {
        var a0 = k / 8 * TAU, a1 = (k + 1) / 8 * TAU;
        var c0 = Math.cos(a0), s0 = Math.sin(a0), c1 = Math.cos(a1), s1 = Math.sin(a1);
        props.quad([x + c0 * 2.1, f + 0.35, z + s0 * 2.1], [x + c1 * 2.1, f + 0.35, z + s1 * 2.1],
                   [x + c1 * 2.1, f + 0.8, z + s1 * 2.1], [x + c0 * 2.1, f + 0.8, z + s0 * 2.1], dark, 0);
        props.quad([x + c0 * 1.7, f + 0.8, z + s0 * 1.7], [x + c1 * 1.7, f + 0.8, z + s1 * 1.7],
                   [x + c1 * 2.1, f + 0.8, z + s1 * 2.1], [x + c0 * 2.1, f + 0.8, z + s0 * 2.1], gold, 0);
      }
      var g = new THREE.Group();
      g.position.set(x, cy, z);
      g.rotation.y = yawDeg * Math.PI / 180;
      var mesh = new THREE.Mesh(coreGeo, coreMat);
      mesh.castShadow = false; mesh.receiveShadow = true;
      g.add(mesh);
      var haloMat = new THREE.SpriteMaterial({ map: coreTex, color: color, transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
      var halo = new THREE.Sprite(haloMat); halo.scale.set(3.4, 3.4, 1); halo.position.y = 0.5; g.add(halo);
      var ringMat = new THREE.SpriteMaterial({ map: FX.ringTexture(), color: color, transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
      var halo2 = new THREE.Sprite(ringMat); halo2.scale.set(2.4, 2.4, 1); halo2.position.y = 0.2; g.add(halo2);
      g.userData.light = new THREE.PointLight(color, 1.0, 18, 1.7);
      g.userData.light.position.set(0, 1.0, 0);
      g.add(g.userData.light);
      world.group.add(g);
      var entry = { i: i, id: name, short: shortName, zone: zone, x: x, y: cy + 0.3, z: z, fy: f, group: g, mesh: mesh, halo: halo, halo2: halo2, light: g.userData.light, taken: false, baseY: cy, color: color };
      world.cores.push(entry);
      world.sites.wrecks.push({ id: name, short: shortName, zone: zone, x: x, y: cy, z: z, color: color, coreIndex: i, air: null });
      return entry;
    }
    world.cores = [];
    world.sites.wrecks = [];

    // ---- Wreck 1: Kelp Cradle ----
    (function () {
      var x = -82, z = 4, f = W.floorY(x, z);
      place("corridor_t0", -84.6, 0.2, 34, 0.95, { y: f + 2.5, rz: 0.17, rx: -0.10 });
      place("corridor_t0", -80.6, 5.8, 104, 0.9, { y: f + 3.1, rz: -0.2, rx: 0.12 });
      place("airlock_t0", -86.6, 7.8, 22, 0.8, { y: f + 0.9, rx: 0.18 });
      place("hab_room_t0", -76.6, -2.6, 72, 0.64, { y: f + 0.8, rz: 0.15 });
      place("bulkhead_t1", -88.0, -5.4, 56, 0.9, { y: f + 3.6, rz: 0.22 });
      place("tank_small_t1", -75.6, 9.2, 0, 0.9, { y: f + 0.5 });
      place("chest_t1", -85.2, 10.4, 30, 1.0, { y: f + 0.45 });
      place("pipe_t1", -78.6, 8.6, 28, 0.62, { y: f + 0.65, rz: 0.15 });
      place("pipe_t1", -84.8, -3.2, 76, 0.58, { y: f + 1.0, rx: 0.3 });
      place("floodlight", -78.0, 6.3, 36, 0.78, { y: f + 0.3, rz: 0.12 });
      place("foundation_t0", -82.0, 4.0, 12, 0.72, { y: f + 0.08, rz: 0.03 });
      makeGlow(-82, f + 2.2, 4, 0x9be36b, 3.4, 3.4, 0.11, glowTexSoft);
      makeGlow(-78.2, f + 5.2, 6.4, 0xffcf8a, 2.2, 2.2, 0.2, glowTexWide);
      var c = addCore(0, "Kelp Cradle Wreck", "KELP WRECK", "kelp", -82.2, 4.2, 5.0, 0x8ff3d6, 20);
      var vent = { x: -79.4, y: f + 0.9, z: 9.0, phase: Math.random() * 6 };
      world.vents.push(vent);
      world.sites.wrecks[0].air = { x: vent.x, y: vent.y + 2.2, z: vent.z, r: 5.6, label: "BUBBLE VENT" };
      makeGlow(vent.x, vent.y + 1.4, vent.z, 0x9ff7ff, 2.2, 3.2, 0.46, glowTexCyan);
      world.wreckCenter = world.wreckCenter || {};
      world.wreckCenter.kelp = { x: x, z: z, f: f };
    })();

    // ---- Wreck 2: Coral Reach ----
    (function () {
      var x = 88, z = 20, f = W.floorY(x, z);
      place("plunge_t3", 95.4, 18.2, 112, 1.04, { y: f + 2.4, rz: 0.13, rx: -0.04 });
      place("moonpool_t1", 90.4, 26.4, 32, 0.62, { y: f + 0.35, rz: 0.06 });
      place("corridor_t0", 85.2, 15.6, 138, 0.84, { y: f + 2.0, rz: -0.2, rx: 0.08 });
      place("hab_room_t0", 99.2, 7.2, 16, 0.54, { y: f + 0.55, rz: 0.12 });
      place("tank_large_t2", 83.2, 9.8, 44, 0.6, { y: f + 0.9, rz: 0.16 });
      place("airlock_t0", 92.0, 10.2, 204, 0.7, { y: f + 1.1, rx: -0.14 });
      place("chest_t1", 86.4, 23.0, 14, 1.0, { y: f + 0.45 });
      place("chest_t1", 96.4, 12.2, 52, 1.0, { y: f + 0.45 });
      place("pipe_t1", 84.8, 21.0, 60, 0.6, { y: f + 0.8, rz: 0.16 });
      place("pipe_t1", 98.8, 24.2, 14, 0.58, { y: f + 0.75, rx: 0.2 });
      place("floodlight", 86.2, 20.8, 50, 0.78, { y: f + 0.25, rz: 0.14 });
      place("foundation_t0", 88.5, 19.5, 22, 0.72, { y: f + 0.06, rz: 0.03 });
      makeGlow(88, f + 2.4, 20, 0xff9f86, 3.4, 3.4, 0.1, glowTexSoft);
      makeGlow(86.3, f + 5.0, 20.8, 0xffcf8a, 2.2, 2.2, 0.2, glowTexWide);
      addCore(1, "Coral Reach Wreck", "CORAL WRECK", "coral", 88.2, 19.8, 5.2, 0xffb38f, 55);
      var vent = { x: 91.0, y: f + 0.9, z: 23.4, phase: Math.random() * 6 };
      world.vents.push(vent);
      world.sites.wrecks[1].air = { x: vent.x, y: vent.y + 2.2, z: vent.z, r: 5.6, label: "BUBBLE VENT" };
      makeGlow(vent.x, vent.y + 1.4, vent.z, 0x9ff7ff, 2.2, 3.2, 0.46, glowTexCyan);
      world.wreckCenter.coral = { x: x, z: z, f: f };
    })();

    // ---- Wreck 3: Abyssal Rift ----
    (function () {
      var x = -6, z = -108, f = W.floorY(x, z);
      place("observatory_t1", -11.8, -111.5, 42, 0.68, { y: f + 1.6, rz: 0.17, rx: -0.05 });
      place("moonpool_t1", -0.6, -104.4, 76, 0.56, { y: f + 0.35, rz: -0.1 });
      place("refinery_t2", 4.8, -114.0, 18, 0.68, { y: f + 1.2, rz: 0.26, rx: 0.08 });
      place("corridor_t0", -15.2, -104.0, 66, 0.84, { y: f + 2.4, rz: 0.1, rx: 0.12 });
      place("corridor_t0", -5.0, -101.6, 142, 0.8, { y: f + 2.8, rz: -0.14, rx: -0.05 });
      place("electrolyser_t2", 5.4, -101.4, 0, 0.68, { y: f + 1.0, rz: 0.12 });
      place("chest_t1", 0.8, -109.8, 24, 1.0, { y: f + 0.45 });
      place("tank_small_t1", -12.6, -104.4, 30, 0.88, { y: f + 0.5 });
      place("pipe_t1", -1.8, -112.8, 74, 0.6, { y: f + 1.1, rz: 0.5 });
      place("pipe_t1", -8.8, -103.6, 20, 0.58, { y: f + 0.9, rx: 0.25 });
      place("floodlight", -2.4, -109.0, 22, 0.76, { y: f + 0.25, rz: 0.12 });
      place("foundation_t0", -6.0, -108.0, 10, 0.72, { y: f + 0.05, rz: 0.03 });
      makeGlow(-6, f + 2.4, -108, 0x7f9cff, 3.4, 3.4, 0.11, glowTexSoft);
      makeGlow(-2.4, f + 5.0, -109.0, 0xffcf8a, 2.2, 2.2, 0.19, glowTexWide);
      addCore(2, "Abyssal Rift Wreck", "RIFT WRECK", "rift", -6.2, -108.2, 5.4, 0x9fc0ff, 80);
      var vent = { x: -2.2, y: f + 0.9, z: -105.6, phase: Math.random() * 6 };
      world.vents.push(vent);
      world.sites.wrecks[2].air = { x: vent.x, y: vent.y + 2.2, z: vent.z, r: 5.6, label: "BUBBLE VENT" };
      makeGlow(vent.x, vent.y + 1.4, vent.z, 0x9ff7ff, 2.2, 3.2, 0.46, glowTexCyan);
      world.wreckCenter.rift = { x: x, z: z, f: f };
    })();

    if (!world.vents) world.vents = [];

    /* ---------- merged props mesh ---------- */
    var propMat = ML.makeMaterial({ flatShading: true, roughness: 0.72, metalness: 0.2, normalScale: 0.42, glow: 1.25, worldSpace: true });
    var propMesh;
    if (window.TL_SOFT) { propMesh = chunkMesh(props, propMat, 28, true, true); propMesh.userData.cullDist = 105; }
    else { propMesh = props.build(propMat); propMesh.frustumCulled = false; }
    world.group.add(propMesh);
    world.propMesh = propMesh;

    /* ---------- rocks ---------- */
    var rockBatch = new Batch();
    var rockGeos = [makeRockGeo(1), makeRockGeo(2), makeRockGeo(3)];
    var rockCols = {
      shelf: [rgb(0x566770), rgb(0x768588), rgb(0x4f625d)],
      kelp: [rgb(0x3f5249), rgb(0x58685a), rgb(0x35463e)],
      coral: [rgb(0x675a63), rgb(0x876e6b), rgb(0x545a66)],
      rift: [rgb(0x202b38), rgb(0x2d3a4a), rgb(0x18222e)],
      deep: [rgb(0x2b3d4c), rgb(0x3a4e5c), rgb(0x24343f)]
    };
    (function () {
      var r = rng(4411);
      var count = 92;
      for (var i = 0; i < count; i++) {
        var x, z, tries = 0;
        do {
          x = (r() * 2 - 1) * 172; z = (r() * 2 - 1) * 172;
          tries++;
        } while ((Math.sqrt(x * x + z * z) > 172 || Math.sqrt(x * x + (z + 1) * (z + 1)) < 11 || Math.sqrt((x - fabSite.x) * (x - fabSite.x) + (z - fabSite.z) * (z - fabSite.z)) < 9) && tries < 14);
        var zone = W.biomeAt(x, z);
        var fy = W.floorY(x, z);
        var sc = 1.1 + r() * r() * 4.8;
        if (i < 10) sc = 4.2 + r() * 3.2;
        if (zone === "rift") sc *= 0.8 + r() * 0.6;
        e3.set((r() - 0.5) * 0.5, r() * TAU, (r() - 0.5) * 0.5, "YXZ");
        q4.setFromEuler(e3);
        v3.set(x, fy + sc * 0.16, z);
        s3.set(sc * (0.8 + r() * 0.7), sc * (0.55 + r() * 0.55), sc * (0.8 + r() * 0.7));
        m4.compose(v3, q4, s3);
        var cols = rockCols[zone] || rockCols.shelf;
        var col = cols[Math.floor(r() * cols.length)];
        col = mixc(col, cols[Math.floor(r() * cols.length)], r() * 0.5);
        var glow = (zone === "rift" && r() < 0.22) ? 0.25 : 0;
        rockBatch.addGeometry(rockGeos[i % 3], m4, 1, 1);
        // tint the vertices just added to the biome colour
        var added = rockGeos[i % 3].attributes.position.count;
        var baseIdx = rockBatch.p.length / 3 - added;
        for (var k = 0; k < added; k++) {
          var ci = (baseIdx + k) * 3;
          rockBatch.c[ci] = col[0] + (r() - 0.5) * 0.02;
          rockBatch.c[ci + 1] = col[1] + (r() - 0.5) * 0.02;
          rockBatch.c[ci + 2] = col[2] + (r() - 0.5) * 0.02;
          rockBatch.g[baseIdx + k] = glow * (0.4 + r() * 0.6);
        }
      }
    })();
    var rockMat = ML.makeMaterial({ flatShading: true, roughness: 0.94, metalness: 0.03, normalScale: 0.6, glow: 1.0, worldSpace: true });
    var rockMesh;
    if (window.TL_SOFT) { rockMesh = chunkMesh(rockBatch, rockMat, 72, true, true); rockMesh.userData.cullDist = 105; }
    else { rockMesh = rockBatch.build(rockMat); rockMesh.frustumCulled = false; }
    world.group.add(rockMesh);
    world.rockMesh = rockMesh;

    /* ---------- flora: kelp, seagrass, coral ---------- */
    var swayBatch = new SwayBatch();
    var swayMat = makeSwayMat();
    var kelpBase = rgb(0x4e5a22), kelpTip = rgb(0xd6ad48);
    var kelpBase2 = rgb(0x35542f), kelpTip2 = rgb(0xa8c25a);
    (function () {
      var r = rng(9182);
      // dense Kelp Cradle forest
      var planted = 0, guard = 0;
      while (planted < 118 && guard++ < 900) {
        var a = r() * TAU, rad = Math.sqrt(r()) * 48;
        var x = -80 + Math.cos(a) * rad * 0.86, z = 8 + Math.sin(a) * rad;
        if (Math.hypot(x + 82, z - 4) < 8.5 || Math.hypot(x - fabSite.x, z - fabSite.z) < 20) continue;
        if (W.biomeAt(x, z) !== "kelp" && r() < 0.82) continue;
        var fy = W.floorY(x, z);
        if (fy > -9) continue;
        var h = 7.0 + r() * 9.0;
        var useGold = r() < 0.68;
        addKelp(swayBatch, x, z, fy, r() * TAU, h, 0.85 + r() * 0.95, r() * 9, useGold ? kelpBase : kelpBase2, useGold ? kelpTip : kelpTip2);
        planted++;
      }
      // scattered kelp around the shelf and coral edges
      for (var i = 0; i < 26; i++) {
        var a2 = r() * TAU, rad2 = 26 + r() * 95;
        var x2 = Math.cos(a2) * rad2, z2 = Math.sin(a2) * rad2;
        if (W.biomeAt(x2, z2) === "rift" || W.biomeAt(x2, z2) === "deep") continue;
        if (Math.hypot(x2 - 0, z2 + 1) < 16 || Math.hypot(x2 - 88, z2 - 20) < 14) continue;
        addKelp(swayBatch, x2, z2, W.floorY(x2, z2), r() * TAU, 5.5 + r() * 5.5, 0.6 + r() * 0.6, r() * 9, kelpBase2, kelpTip);
      }
      // seagrass meadows on the shelf and around the pod
      var grassColA = rgb(0x2f6c52), grassColB = rgb(0x8fbf70);
      for (var g = 0; g < 210; g++) {
        var ga = r() * TAU, gr = 8 + Math.sqrt(r()) * 74;
        var gx = Math.cos(ga) * gr, gz = Math.sin(ga) * gr;
        if (Math.hypot(gx - fabSite.x, gz - fabSite.z) < 6.5 || Math.hypot(gx - bx, gz - bz) < 5.5) continue;
        if (W.biomeAt(gx, gz) !== "shelf" && W.biomeAt(gx, gz) !== "kelp") { if (r() < 0.75) continue; }
        var gcount = 3 + Math.floor(r() * 3);
        if (window.TL_SOFT) gcount = Math.max(2, gcount - 1);
        addGrass(swayBatch, gx, gz, W.floorY(gx, gz) + 0.02, g + 3, gcount, grassColA, grassColB);
      }
      // coral gardens
      var coralCols = [
        [rgb(0x9a3e62), rgb(0xffb7b0)],
        [rgb(0xb5543d), rgb(0xffd38c)],
        [rgb(0x5c4a9c), rgb(0xcdb4ff)],
        [rgb(0xa8407f), rgb(0xffb0dc)]
      ];
      for (var c = 0; c < 34; c++) {
        var ca = r() * TAU, cr = Math.sqrt(r()) * 38;
        var cx = 88 + Math.cos(ca) * cr * 0.92, cz = 16 + Math.sin(ca) * cr;
        if (Math.hypot(cx - 88.2, cz - 19.8) < 8.5) continue;
        if (W.biomeAt(cx, cz) !== "coral" && r() < 0.72) continue;
        var cfy = W.floorY(cx, cz);
        var pair = coralCols[Math.floor(r() * coralCols.length)];
        addCoralFan(swayBatch, cx, cfy + 0.15, cz, r() * Math.PI, 2.6 + r() * 2.2, r() * 8, pair[0], pair[1]);
      }
      // a few coral fans on the shelf for colour near the pod
      for (var cs = 0; cs < 14; cs++) {
        var sa = r() * TAU, sr = 16 + r() * 52;
        var sx = Math.cos(sa) * sr, sz = Math.sin(sa) * sr;
        if (Math.hypot(sx - 6.4, sz - 3.8) < 8 || Math.hypot(sx + 5.8, sz - 4.4) < 7) continue;
        var pair2 = coralCols[Math.floor(r() * coralCols.length)];
        addCoralFan(swayBatch, sx, W.floorY(sx, sz) + 0.1, sz, r() * Math.PI, 1.6 + r() * 1.4, r() * 8, pair2[0], pair2[1]);
      }
      for (var t = 0; t < 30; t++) {
        var ta = r() * TAU, tr = Math.sqrt(r()) * 38;
        var tx2 = 88 + Math.cos(ta) * tr, tz2 = 16 + Math.sin(ta) * tr;
        if (W.biomeAt(tx2, tz2) !== "coral" && r() < 0.8) continue;
        if (Math.hypot(tx2 - 88.2, tz2 - 19.8) < 7.5) continue;
        var tc = coralCols[Math.floor(r() * coralCols.length)];
        addTubeCoral(swayBatch, tx2, W.floorY(tx2, tz2), tz2, 0.8 + r() * 0.9, t + 1, tc[0], tc[1]);
      }
      for (var t2 = 0; t2 < 16; t2++) {
        var ta2 = r() * TAU, tr2 = 10 + Math.sqrt(r()) * 70;
        var tx3 = Math.cos(ta2) * tr2, tz3 = Math.sin(ta2) * tr2;
        if (Math.hypot(tx3 - 6.4, tz3 - 3.8) < 7 || Math.hypot(tx3 + 5.8, tz3 - 4.4) < 6) continue;
        var tc2 = coralCols[Math.floor(r() * coralCols.length)];
        addTubeCoral(swayBatch, tx3, W.floorY(tx3, tz3), tz3, 0.55 + r() * 0.65, t2 + 17, tc2[0], tc2[1]);
      }
    })();
    var floraMesh;
    if (window.TL_SOFT) { floraMesh = chunkMesh(swayBatch, swayMat, 40, false, true); floraMesh.userData.cullDist = 82; }
    else { floraMesh = swayBatch.build(swayMat); floraMesh.frustumCulled = false; }
    if (window.TL_SOFT) world.softChunkGroups = [propMesh, rockMesh, floraMesh, terrain];
    world.group.add(floraMesh);
    world.floraMat = swayMat;
    world.floraMesh = floraMesh;

    /* ---------- bioluminescent glows around flora and vents ---------- */
    (function () {
      var r = rng(517);
      var soft = !!window.TL_SOFT;
      var gp = [], gc = [], gs = [], go = [], gph = [], gr = [], gi = [];
      for (var i = 0; i < 30; i++) {
        var zone = i < 11 ? "kelp" : i < 20 ? "rift" : "shelf";
        var x, z, y;
        if (zone === "kelp") { var a = r() * TAU, rad = Math.sqrt(r()) * 44; x = -80 + Math.cos(a) * rad; z = 8 + Math.sin(a) * rad; }
        else if (zone === "rift") { x = -6 + (r() - 0.5) * 70; z = -108 + (r() - 0.5) * 55; }
        else { var a2 = r() * TAU, rad2 = 18 + r() * 62; x = Math.cos(a2) * rad2; z = Math.sin(a2) * rad2; }
        y = W.floorY(x, z) + 1.0 + r() * 5.5;
        var col = zone === "rift" ? (r() < 0.5 ? 0x7fd8ff : 0x9b8cff) : zone === "kelp" ? (r() < 0.5 ? 0x9effc4 : 0xffd27a) : 0x8feaff;
        var gsz = 1.1 + r() * 1.4, gop = 0.36 + r() * 0.2;
        if (soft) {
          var cc = new THREE.Color(col);
          gp.push(x, y, z); gc.push(cc.r, cc.g, cc.b); gs.push(gsz); go.push(gop);
          gph.push(Math.random() * 6.28); gr.push(1.2 + Math.random() * 1.4); gi.push(i);
        } else {
          var decorGlow = makeGlow(x, y, z, col, gsz, gsz, gop, glowTexSoft);
          decorGlow.userData.decor = true;
        }
      }
      if (soft) {
        /* One point-sprite batch for all decor glows: same look, 1 draw call
           instead of 30. The tier knob hides points past uCount. */
        var dg = new THREE.BufferGeometry();
        dg.setAttribute("position", new THREE.Float32BufferAttribute(gp, 3));
        dg.setAttribute("aColor", new THREE.Float32BufferAttribute(gc, 3));
        dg.setAttribute("aSize", new THREE.Float32BufferAttribute(gs, 1));
        dg.setAttribute("aOp", new THREE.Float32BufferAttribute(go, 1));
        dg.setAttribute("aPhase", new THREE.Float32BufferAttribute(gph, 1));
        dg.setAttribute("aRate", new THREE.Float32BufferAttribute(gr, 1));
        dg.setAttribute("aIdx", new THREE.Float32BufferAttribute(gi, 1));
        var dgm = new THREE.ShaderMaterial({
          transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
          uniforms: { uTime: { value: 0 }, uScale: { value: 300 }, uCount: { value: 30 }, uTex: { value: glowTexSoft } },
          vertexShader: [
            "attribute vec3 aColor; attribute float aSize, aOp, aPhase, aRate, aIdx;",
            "uniform float uTime, uScale, uCount; varying vec3 vC; varying float vA;",
            "void main(){",
            "  vC = aColor; vA = aOp * (0.76 + 0.24 * sin(uTime * aRate + aPhase));",
            "  vec4 mv = modelViewMatrix * vec4(position, 1.0);",
            "  gl_PointSize = clamp(aSize * uScale / max(-mv.z, 0.4), 1.0, 1023.0);",
            "  gl_Position = projectionMatrix * mv;",
            "  if (aIdx >= uCount) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);",
            "}"
          ].join("\n"),
          fragmentShader: [
            "uniform sampler2D uTex; varying vec3 vC; varying float vA;",
            "void main(){ vec4 t = texture2D(uTex, gl_PointCoord); gl_FragColor = vec4(vC, t.a * vA); }"
          ].join("\n")
        });
        var dpts = new THREE.Points(dg, dgm);
        dpts.frustumCulled = false; dpts.renderOrder = 5;
        world.group.add(dpts);
        world.decorGlowMat = dgm; world.decorGlowPoints = dpts;
        world.decorGlows = [];
        for (var di = 0; di < 30; di++) world.decorGlows.push({ sp: { visible: true } });
      } else {
        world.decorGlows = world.glows.filter(function (g) { return g.sp.userData.decor; });
      }
    })();

    /* ---------- caustic light shafts ---------- */
    var shaftMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false,
      uniforms: { uTime: { value: 0 }, uOp: { value: 1.0 }, uCol: { value: new THREE.Color(0xbdf8ff) } },
      vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: [
        "varying vec2 vUv; uniform float uTime, uOp; uniform vec3 uCol;",
        "void main(){",
        "  float edge = smoothstep(0.0, 0.34, vUv.x) * smoothstep(1.0, 0.66, vUv.x);",
        "  float fadeY = smoothstep(0.0, 0.72, vUv.y) * smoothstep(1.0, 0.9, vUv.y);",
        "  float rays = 0.72 + 0.28 * sin(vUv.x * 19.0 + uTime * 0.5) * sin(vUv.x * 7.0 - uTime * 0.3);",
        "  float a = edge * fadeY * rays * uOp * 0.24;",
        "  gl_FragColor = vec4(uCol * (0.8 + 0.7 * vUv.y), a);",
        "}"
      ].join("\n")
    });
    var shaftGeo = new THREE.PlaneGeometry(8, 32, 1, 1);
    var shaftPositions = [
      [-12, 20, 0.5], [16, 2, 1.1], [-25, -8, 0.2], [22, 30, 1.4], [-8, 42, 0.9],
      [72, 4, 0.8], [106, 34, 1.2], [94, -4, 0.3], [62, 28, 1.6],
      [-92, 28, 0.4], [-70, -18, 1.3], [-108, -4, 1.0], [-76, 46, 0.6]
    ];
    if (window.TL_SOFT) {
      /* One mesh for all light shafts: same quads and shader, 1 draw call.
         The tier knob trims shafts with setDrawRange (6 indices each). */
      var spArr = [], suvArr = [], sopArr = [], sidx = [];
      var sM = new THREE.Matrix4(), sQ = new THREE.Quaternion(), sE = new THREE.Euler(), sV = new THREE.Vector3(), sS = new THREE.Vector3(1, 1, 1);
      var bpos = shaftGeo.attributes.position, buv = shaftGeo.attributes.uv, bidx = shaftGeo.index;
      for (var si = 0; si < shaftPositions.length; si++) {
        var sp = shaftPositions[si];
        var sf = W.floorY(sp[0], sp[1]);
        sE.set(0, sp[2], 0.13 * ((si % 2) ? 1 : -1) + 0.05, "XYZ");
        sQ.setFromEuler(sE);
        sV.set(sp[0], Math.min(-8, sf + 17), sp[1]);
        sM.compose(sV, sQ, sS);
        var sop = 0.75 + (si % 3) * 0.16, sbase = si * 4;
        for (var sv = 0; sv < 4; sv++) {
          sV.set(bpos.getX(sv), bpos.getY(sv), bpos.getZ(sv)).applyMatrix4(sM);
          spArr.push(sV.x, sV.y, sV.z); suvArr.push(buv.getX(sv), buv.getY(sv)); sopArr.push(sop);
        }
        for (var sk = 0; sk < bidx.count; sk++) sidx.push(sbase + bidx.getX(sk));
      }
      var smg = new THREE.BufferGeometry();
      smg.setAttribute("position", new THREE.Float32BufferAttribute(spArr, 3));
      smg.setAttribute("uv", new THREE.Float32BufferAttribute(suvArr, 2));
      smg.setAttribute("aOp", new THREE.Float32BufferAttribute(sopArr, 1));
      smg.setIndex(sidx);
      smg.computeBoundingSphere();
      var smm = new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false,
        uniforms: { uTime: { value: 0 }, uCol: { value: new THREE.Color(0xbdf8ff) } },
        vertexShader: "varying vec2 vUv; varying float vOp; attribute float aOp; void main(){ vUv = uv; vOp = aOp; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
        fragmentShader: [
          "varying vec2 vUv; varying float vOp; uniform float uTime; uniform vec3 uCol;",
          "void main(){",
          "  float edge = smoothstep(0.0, 0.34, vUv.x) * smoothstep(1.0, 0.66, vUv.x);",
          "  float fadeY = smoothstep(0.0, 0.72, vUv.y) * smoothstep(1.0, 0.9, vUv.y);",
          "  float rays = 0.72 + 0.28 * sin(vUv.x * 19.0 + uTime * 0.5) * sin(vUv.x * 7.0 - uTime * 0.3);",
          "  float a = edge * fadeY * rays * vOp * 0.24;",
          "  gl_FragColor = vec4(uCol * (0.8 + 0.7 * vUv.y), a);",
          "}"
        ].join("\n")
      });
      var shaftMerged = new THREE.Mesh(smg, smm);
      shaftMerged.frustumCulled = false; shaftMerged.renderOrder = 3;
      world.group.add(shaftMerged);
      world.shaftMesh = shaftMerged; world.shaftMat = smm;
      for (var si2 = 0; si2 < shaftPositions.length; si2++) world.shafts.push({ visible: true });
    } else {
      for (var si = 0; si < shaftPositions.length; si++) {
        var sp = shaftPositions[si];
        var sm2 = shaftMat.clone();
        sm2.uniforms.uTime = shaftMat.uniforms.uTime;
        var shaft = new THREE.Mesh(shaftGeo, sm2);
        var sf = W.floorY(sp[0], sp[1]);
        shaft.position.set(sp[0], Math.min(-8, sf + 17), sp[1]);
        shaft.rotation.y = sp[2];
        shaft.rotation.z = 0.13 * ((si % 2) ? 1 : -1) + 0.05;
        shaft.renderOrder = 3;
        shaft.material.uniforms.uOp.value = 0.75 + (si % 3) * 0.16;
        world.group.add(shaft);
        world.shafts.push(shaft);
      }
      world.shaftMat = shaftMat;
    }

    /* ---------- beacon socket gems (shown as cores are fitted) ---------- */
    world.beaconGems = [];
    for (var gi = 0; gi < 3; gi++) {
      var ga = gi / 3 * TAU + 0.5;
      var gem = new THREE.Mesh(coreGeo, coreMat);
      gem.scale.setScalar(0.36);
      gem.position.set(bx + Math.cos(ga) * 1.5, pf + 2.75, bz + Math.sin(ga) * 1.5);
      gem.visible = false;
      world.group.add(gem);
      world.beaconGems.push(gem);
      makeGlow(bx + Math.cos(ga) * 1.5, pf + 2.85, bz + Math.sin(ga) * 1.5, 0x9ff6ff, 1.8, 1.8, 0.0, glowTexCyan).userData.bgem = gem;
    }
    world.gemGlows = world.glows.filter(function (g) { return g.sp.userData.bgem; });

    /* ---------- environment state ---------- */
    world.lit = false;
    world.coreTaken = function (i) {
      var c = world.cores[i];
      if (!c || c.taken) return;
      c.taken = true; c.group.visible = false;
    };
    world.resetCores = function () {
      for (var i = 0; i < world.cores.length; i++) {
        var c = world.cores[i]; c.taken = false; c.group.visible = true;
      }
      for (var g = 0; g < world.beaconGems.length; g++) world.beaconGems[g].visible = false;
      for (var h = 0; h < world.gemGlows.length; h++) world.gemGlows[h].op = 0;
      world.setLit(false);
    };
    world.setBeacon = function (n) {
      for (var g = 0; g < world.beaconGems.length; g++) {
        var on = g < n;
        world.beaconGems[g].visible = on;
        world.gemGlows[g].op = on ? 0.62 : 0;
      }
    };
    world.setLit = function (on) {
      world.lit = !!on;
      world.beaconBeam.material.opacity = on ? 0.92 : 0.06;
      world.beaconBeam.scale.set(on ? 9.0 : 4.6, on ? 22 : 34, 1);
      world.beaconBeam.position.y = pf + (on ? 8.6 : 17);
      world.beaconGlow.material.opacity = on ? 0.82 : 0.24;
      world.beaconGlow.scale.set(on ? 12 : 6.5, on ? 16 : 8.5, 1);
      world.beaconLight.intensity = on ? 6 : 0.8;
      world.beaconLight.distance = on ? 70 : 22;
    };
    // air zones: pod airlock + bubble vents at each wreck + surface
    world.airZones = [{ x: 0, y: pf + 3.0, z: 0.4, r: 9.5, label: "POD AIRLOCK" }];
    for (var wz = 0; wz < world.sites.wrecks.length; wz++) {
      var air = world.sites.wrecks[wz].air;
      if (air) world.airZones.push({ x: air.x, y: air.y, z: air.z, r: air.r, label: air.label });
    }
    // surface breathing handled by game using W.SURFACE_Y

    /* ---------- update: depth, fog, lights, sprites, cores ---------- */
    var tmpCol = new THREE.Color(), gc1 = new THREE.Color(0xbff4ff), gc2 = new THREE.Color(0x2f78a0), gg1 = new THREE.Color(0x2f6b6a), gg2 = new THREE.Color(0x03131f);
    var scSun = new THREE.Color(0xfff1d0), scDeep = new THREE.Color(0x76b4d6);
    world.update = function (dt, camera, post, time) {
      var cx = camera.position.x, cy = camera.position.y, cz = camera.position.z;
      var depth = Math.max(0, -cy);
      var u = sm(8, 46, depth);
      var w = W.zoneWeights(cx, cz);

      // fog + background
      cFog.copy(cFogShallow).lerp(cFogMid, sm(4, 26, depth)).lerp(cFogDeep, sm(22, 58, depth));
      cFog.lerp(cFogKelp, clamp(w.kelp * 0.46, 0, 0.46) * (1 - u * 0.35));
      cFog.lerp(cFogCoral, clamp(w.coral * 0.2, 0, 0.2));
      cFog.lerp(cFogRift, clamp(w.rift * 0.65, 0, 0.65) * (0.4 + 0.6 * u));
      scene.fog.color.copy(cFog);
      scene.fog.density = (lerp(0.0092, 0.0205, u) + w.rift * 0.0035 * (1 - u * 0.3)) * (world.fogMul || 1);
      if (scene.background && scene.background.isColor) scene.background.copy(cFog);

      // lights
      hemi.color.copy(gc1).lerp(gc2, u * 0.86);
      hemi.groundColor.copy(gg1).lerp(gg2, u * 0.86);
      hemi.intensity = lerp(1.08, 0.46, u) + w.rift * 0.05;
      sun.color.copy(scSun).lerp(scDeep, u * 0.82);
      sun.intensity = lerp(2.15, 0.42, u);
      sun.position.set(cx + 26, cy + 74, cz + 18);
      sun.target.position.set(cx, cy - 6, cz);
      sun.target.updateMatrixWorld();

      // post tuning
      if (post) {
        post.u.uExposure.value = lerp(1.07, 1.0, u) + (world.exposureAdd || 0);
        post.u.uBloom.value = lerp(0.52, 0.92, u) + (world.bloomAdd || 0);
        post.u.uVig.value = lerp(0.32, 0.52, u);
      }

      // software-GL tier: skip out-of-range props, rocks and kelp chunks
      if (world.softChunkGroups) {
        for (var ci = 0; ci < world.softChunkGroups.length; ci++) {
          var grp = world.softChunkGroups[ci], lim = grp.userData.cullDist, chunks = grp.children;
          for (var cj = 0; cj < chunks.length; cj++) {
            var ch = chunks[cj], bs = ch.geometry.boundingSphere;
            var ddx = cx - bs.center.x, ddy = cy - bs.center.y, ddz = cz - bs.center.z;
            var rr = lim + bs.radius;
            ch.visible = (ddx * ddx + ddy * ddy + ddz * ddz) <= rr * rr;
          }
        }
      }

      // plane shaders
      surfMat.uniforms.uTime.value = time;
      surfMat.uniforms.uFog.value.copy(cFog);
      surfMat.uniforms.uFogD.value = scene.fog.density;
      swayMat.userData.uTime.value = time;
      if (world.shaftMesh) world.shaftMat.uniforms.uTime.value = time;
      else for (var s = 0; s < world.shafts.length; s++) if (world.shafts[s].visible) world.shafts[s].material.uniforms.uTime.value = time;
      if (world.decorGlowMat) world.decorGlowMat.uniforms.uTime.value = time;

      // core crystals bob and glow
      for (var i = 0; i < world.cores.length; i++) {
        var c = world.cores[i]; if (c.taken) continue;
        c.group.position.y = c.baseY + Math.sin(time * 1.5 + i * 2.1) * 0.22;
        c.group.rotation.y += dt * (0.52 + i * 0.08);
        c.halo.scale.setScalar(3.3 + Math.sin(time * 2.2 + i) * 0.3);
        c.halo2.material.rotation += dt * 0.36;
        c.light.intensity = 0.9 + Math.sin(time * 2.6 + i) * 0.22;
      }
      for (var g = 0; g < world.beaconGems.length; g++) {
        var gem = world.beaconGems[g]; if (!gem.visible) continue;
        gem.rotation.y += dt * 1.1;
        gem.position.y = pf + 2.8 + Math.sin(time * 2.0 + g * 2) * 0.12;
      }
      // pulsing glow sprites
      for (var k = 0; k < world.glows.length; k++) {
        var gl = world.glows[k];
        if (!gl.sp.visible) continue;
        if (gl.sp.userData.fixed && !gl.sp.userData.bgem) continue;
        if (gl.sp.userData.bgem) { gl.sp.material.opacity = gl.op; continue; }
        var pulse = 0.76 + 0.24 * Math.sin(time * gl.rate + gl.phase);
        gl.sp.material.opacity = gl.op * pulse;
      }
      if (world.lit) {
        world.beaconBeam.material.opacity = 0.82 + 0.1 * Math.sin(time * 3.1);
        beaconGlow.material.opacity = 0.72 + 0.12 * Math.sin(time * 2.4);
        world.beaconLight.intensity = 5.5 + Math.sin(time * 4.2) * 0.8;
      }
      world.depth = depth; world.zone = W.biomeAt(cx, cz); world.under = u;
    };

    world.vents = world.vents || [];
    world.wreckCenter = world.wreckCenter || {};
    world.pf = pf;
    world.perfTier = -1;
    world.setPerfTier = function (t) {
      t = Math.max(0, Math.min(W.PERF_TIERS.length - 1, t | 0));
      var cfg = W.PERF_TIERS[t];
      world.fogMul = cfg.fogMul; world.perfTier = t;
      var i, n = 0;
      for (i = 0; i < world.decorGlows.length; i++) {
        var on = i < cfg.glows;
        world.decorGlows[i].sp.visible = on;
        if (on) n++;
      }
      for (i = 0; i < world.shafts.length; i++) world.shafts[i].visible = i < cfg.shafts;
      if (world.shaftMesh) world.shaftMesh.geometry.setDrawRange(0, Math.min(world.shafts.length, cfg.shafts) * 6);
      if (world.decorGlowMat) world.decorGlowMat.uniforms.uCount.value = cfg.glows;
      return { glows: n, shafts: Math.min(world.shafts.length, cfg.shafts), fogMul: cfg.fogMul, far: cfg.far };
    };
    world.snap = function () { world.update(0, { position: new THREE.Vector3(0, pf + 4, 24) }, null, 0); };
    world.snap();
    return world;
  };

  window.TLWorld = W;
})();
