/* Driftdeep — world foundations: noise, terrain, underwater atmosphere,
   lighting, water surface, sun shafts, plankton and bubbles. */
(function () {
  "use strict";
  var DW = window.DDWorld = window.DDWorld || {};
  var T = window.THREE;
  var TAU = Math.PI * 2, PI = Math.PI;
  /* Software-WebGL / low-power fallback: build the same shapes with a lighter
     vertex budget. Real GPUs keep the full-detail meshes. */
  DW.LOW_SPEC = false;
  /* Software GL tier: real GPUs render full PBR materials. On CPU WebGL a lit
     physically-based fragment costs more than the whole frame, so the same art
     is drawn with unlit basic shading, fog and a small emissive colour shim.
     Every mesh, texture, creature, light-driven gameplay effect and overlay
     stays in place; only the shading model is lighter. */
  DW.SOFT_MAT = false;
  function syncSoftMat(m) {
    if (!m._softBase) return;
    var ei = m._softEi == null ? 0 : m._softEi;
    var k = Math.max(0, Math.min(1, ei * 0.34));
    m.color.copy(m._softBase).lerp(m._softEm, k);
  }
  /* Never assign a custom .emissive on a Basic material: three.js assumes any
     material with .emissive has emissive uniforms and would fail to render it. */
  DW.setEmissive = function (m, hex) {
    if (!m) return;
    if (m._softBase) { m._softEm.setHex(hex); syncSoftMat(m); }
    else if (m.emissive) m.emissive.setHex(hex);
  };
  DW.smat = function (opts) {
    opts = opts || {};
    if (!DW.SOFT_MAT) return new T.MeshStandardMaterial(opts);
    var m = new T.MeshBasicMaterial({
      color: 0xffffff, map: opts.map || null, vertexColors: !!opts.vertexColors,
      side: opts.side != null ? opts.side : T.FrontSide,
      transparent: !!opts.transparent, opacity: opts.opacity != null ? opts.opacity : 1,
      depthWrite: opts.depthWrite !== false, depthTest: opts.depthTest !== false,
      fog: opts.fog !== false, toneMapped: opts.toneMapped !== false,
      blending: opts.blending != null ? opts.blending : T.NormalBlending
    });
    m._softBase = new T.Color(opts.color != null ? opts.color : 0xffffff);
    m._softEm = new T.Color(opts.emissive != null ? opts.emissive : 0x000000);
    m._softEi = opts.emissiveIntensity != null ? opts.emissiveIntensity : 1;
    m._softHasEmMap = !!opts.emissiveMap;
    m.syncSoft = function () { syncSoftMat(m); };
    Object.defineProperty(m, 'emissiveIntensity', {
      configurable: true,
      get: function () { return m._softEi; },
      set: function (v) { m._softEi = +v || 0; syncSoftMat(m); }
    });
    syncSoftMat(m);
    return m;
  };
  DW.cloneMat = function (m) {
    if (!m) return m;
    if (!m._softBase) return m.clone();
    var c = m.clone();
    c._softBase = m._softBase.clone();
    c._softEm = m._softEm.clone();
    c._softEi = m._softEi;
    c._softHasEmMap = m._softHasEmMap;
    c.syncSoft = function () { syncSoftMat(c); };
    Object.defineProperty(c, 'emissiveIntensity', {
      configurable: true,
      get: function () { return c._softEi; },
      set: function (v) { c._softEi = +v || 0; syncSoftMat(c); }
    });
    syncSoftMat(c);
    return c;
  };

  /* ------------------------------------------------------------- helpers */
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function smoothstep(a, b, x) { var t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }
  function damp(a, b, l, dt) { return a + (b - a) * (1 - Math.exp(-l * dt)); }
  function hash2(ix, iz) {
    var n = Math.imul(ix | 0, 374761393) + Math.imul(iz | 0, 668265263);
    n = Math.imul(n ^ (n >>> 13), 1274126177);
    return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
  }
  function vnoise(x, z) {
    var ix = Math.floor(x), iz = Math.floor(z), fx = x - ix, fz = z - iz;
    var u = fx * fx * (3 - 2 * fx), v = fz * fz * (3 - 2 * fz);
    return lerp(lerp(hash2(ix, iz), hash2(ix + 1, iz), u), lerp(hash2(ix, iz + 1), hash2(ix + 1, iz + 1), u), v);
  }
  function fbm(x, z, oct) {
    var a = 0.5, s = 0, n = 0;
    for (var i = 0; i < (oct || 3); i++) { s += vnoise(x, z) * a; n += a; x = x * 2.03 + 11.7; z = z * 2.03 - 5.3; a *= 0.5; }
    return s / n;
  }
  function rng(seed) {
    var s = (seed >>> 0) || 1;
    return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  }
  var _lcache = {};
  function lin(hex) {
    if (_lcache[hex]) return _lcache[hex];
    var c = new T.Color(hex);
    if (!(T.ColorManagement && T.ColorManagement.enabled) && c.convertSRGBToLinear) c.convertSRGBToLinear();
    var a = [c.r, c.g, c.b];
    _lcache[hex] = a;
    return a;
  }
  function mixc(a, b, t) { t = clamp(t, 0, 1); return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
  function mulc(a, k) { return [a[0] * k, a[1] * k, a[2] * k]; }

  /* ------------------------------------------------------------- world layout */
  DW.BOUND = 190;
  DW.POD = { x: 0, y: -1.45, z: 8 };
  DW.TRENCH = { x: 32, z: -62, rx: 26, rz: 31 };
  DW.KELP = { x: -27, z: -12, rx: 20, rz: 20 };
  DW.CARGO = { x: -42, z: -38 };
  DW.TRENCH_WRECK = { x: 34, z: -64 };
  DW.SPAWN = { x: 0.7, y: -4.2, z: 18.4, yaw: 0.06, pitch: 0.04 };
  /* Named regions of the reef shelf. The first four are the home shelf;
     the rest are the deeper and wider biomes that open the story. */
  DW.REGIONS = [
    { id: "shallows", name: "SUNLIT SHALLOWS", sub: "Warm water. Plenty of salvage in the coral.", x: 0, z: 14, rx: 27, rz: 25 },
    { id: "kelp", name: "KELP WILDS", sub: "Green cover. Watch the gaps between the stems.", x: -27, z: -12, rx: 20, rz: 20 },
    { id: "shelf", name: "WRECK SHELF", sub: "Old wreckage on the shelf. Salvage in sight.", x: -42, z: -38, rx: 17, rz: 16 },
    { id: "trench", name: "THE TRENCH", sub: "Cold water. Something large is circling.", x: 32, z: -62, rx: 26, rz: 31 },
    { id: "plateau", name: "CRIMSON PLATEAU", sub: "Red grass to the horizon. Copper glints between the blades.", x: 64, z: 8, rx: 30, rz: 28 },
    { id: "mushroom", name: "MUSHROOM GROVES", sub: "Towering caps drift in the current.", x: -68, z: -60, rx: 28, rz: 26 },
    { id: "jelly", name: "LANTERN RAVINE", sub: "Blue light pulses in the dark. Lumen pods grow on the walls.", x: -56, z: 52, rx: 26, rz: 28 },
    { id: "bloodkelp", name: "BLOOD-KELP TRENCH", sub: "Crimson fronds hide something enormous.", x: 14, z: 82, rx: 30, rz: 28 },
    { id: "dunes", name: "THE DUNES", sub: "Open sand. A roar rolls across the flats.", x: 88, z: 78, rx: 30, rz: 30 },
    { id: "grandreef", name: "GRAND REEF", sub: "Deep shelves on the edge of the dark. Crystal grows here.", x: 78, z: -74, rx: 32, rz: 30 },
    { id: "lostriver", name: "THE LOST RIVER", sub: "Green fog. Bones of something ancient.", x: -18, z: -104, rx: 36, rz: 26 },
    { id: "lava", name: "EMBER HOLLOW", sub: "The water burns. Something glows below.", x: -74, z: -100, rx: 28, rz: 26 },
    { id: "coralspires", name: "CORAL SPIRES", sub: "Bright towers of coral reach up toward the sun.", x: 150, z: 20, rx: 32, rz: 28 },
    { id: "frostkelp", name: "FROST KELP", sub: "Pale blue kelp on a cold northern shelf.", x: -20, z: -165, rx: 34, rz: 28 },
    { id: "whalefall", name: "WHALEFALL BASIN", sub: "Ribs the size of trees. Deep, cold and quiet.", x: -150, z: -80, rx: 34, rz: 30 },
    { id: "glassreef", name: "GLASS REEF", sub: "Deep crystal gardens glitter past the first crush limit.", x: 42, z: 165, rx: 32, rz: 24 },
    { id: "sunken", name: "SUNKEN CITY", sub: "Ruined halls of the wardens. The Atlas sleeps below.", x: 152, z: -152, rx: 36, rz: 34 },
    { id: "abyssgate", name: "ABYSS GATE", sub: "The black mouth of the trench. Something enormous circles here.", x: -152, z: 148, rx: 32, rz: 28 }
  ];
  function regionDist(r, x, z) { return Math.hypot((x - r.x) / r.rx, (z - r.z) / r.rz); }
  function regDist(id, x, z) {
    for (var i = 0; i < DW.REGIONS.length; i++) if (DW.REGIONS[i].id === id) return regionDist(DW.REGIONS[i], x, z);
    return 99;
  }
  DW.regDist = regDist;
  DW.regionAt = function (x, z) {
    var best = null, bd = 1.05;
    for (var i = 0; i < DW.REGIONS.length; i++) {
      var r = DW.REGIONS[i], d = regionDist(r, x, z);
      if (d < bd) { bd = d; best = r; }
    }
    return best;
  };

  DW.STATIONS = {
    fab: { x: 1.85, y: DW.POD.y - 2.05, z: DW.POD.z + 2.35 },
    antenna: { x: -1.85, y: DW.POD.y - 2.05, z: DW.POD.z + 2.35 }
  };

  function trenchDist(x, z) { return Math.hypot((x - DW.TRENCH.x) / DW.TRENCH.rx, (z - DW.TRENCH.z) / DW.TRENCH.rz); }
  function kelpDist(x, z) { return Math.hypot((x - DW.KELP.x) / DW.KELP.rx, (z - DW.KELP.z) / DW.KELP.rz); }
  function cargoDist(x, z) { return Math.hypot((x - DW.CARGO.x) / 16, (z - DW.CARGO.z) / 15); }

  function floorY(x, z) {
    var h = -11.2 + (fbm(x * 0.034 + 3.1, z * 0.034 - 1.7, 4) - 0.5) * 3.4;
    h += Math.sin(x * 0.18 + z * 0.11) * 0.32 + Math.sin(x * 0.41 - z * 0.33) * 0.14;
    var kd = kelpDist(x, z);
    h += smoothstep(1.25, 0.15, kd) * 0.9;
    var cd = cargoDist(x, z);
    h += smoothstep(1.15, 0.1, cd) * 2.8;
    var rd = Math.hypot((x + 7) / 11, (z - 1) / 8);
    h += smoothstep(1.25, 0.1, rd) * 1.25;
    var td = trenchDist(x, z);
    h -= smoothstep(1.05, 0.05, td) * 20.5;
    h += smoothstep(1.3, 0.98, td) * (1 - smoothstep(0.98, 0.74, td)) * 1.5;
    /* wider shelf biomes */
    var pd = regDist("plateau", x, z);
    h += smoothstep(1.2, 0.25, pd) * 2.1;
    var md = regDist("mushroom", x, z);
    h += smoothstep(1.15, 0.2, md) * 1.2 + smoothstep(0.75, 0.12, md) * 0.9 + Math.sin(x * 0.23 + z * 0.19) * smoothstep(1.05, 0.3, md) * 0.55;
    var jd = regDist("jelly", x, z);
    h -= smoothstep(1.05, 0.12, jd) * 12.5;
    h += smoothstep(1.3, 0.98, jd) * (1 - smoothstep(0.98, 0.72, jd)) * 1.2;
    var bd = regDist("bloodkelp", x, z);
    h -= smoothstep(1.05, 0.08, bd) * 27;
    h += smoothstep(1.3, 0.98, bd) * (1 - smoothstep(0.98, 0.72, bd)) * 1.6;
    var dd = regDist("dunes", x, z);
    h += smoothstep(1.2, 0.2, dd) * (2.0 + Math.sin(x * 0.085 + z * 0.06) * 1.5 + Math.sin(z * 0.12 - x * 0.05) * 0.8);
    var gd = regDist("grandreef", x, z);
    h -= smoothstep(1.08, 0.15, gd) * 10.5;
    h += smoothstep(1.3, 0.98, gd) * (1 - smoothstep(0.98, 0.72, gd)) * 1.4;
    var ld = regDist("lostriver", x, z);
    h -= smoothstep(1.1, 0.12, ld) * 34;
    h += smoothstep(1.32, 0.98, ld) * (1 - smoothstep(0.98, 0.7, ld)) * 2.2;
    var vd = regDist("lava", x, z);
    h -= smoothstep(1.08, 0.1, vd) * 44;
    h += smoothstep(1.32, 0.98, vd) * (1 - smoothstep(0.98, 0.7, vd)) * 2.4;
    /* outer ring biomes */
    var csd = regDist("coralspires", x, z);
    h += smoothstep(1.15, 0.2, csd) * 4.2 + Math.sin(x * 0.27 + z * 0.19) * smoothstep(1.05, 0.3, csd) * 0.9;
    var fkd = regDist("frostkelp", x, z);
    h += smoothstep(1.15, 0.2, fkd) * 2.2;
    var wfd = regDist("whalefall", x, z);
    h -= smoothstep(1.1, 0.15, wfd) * 58;
    h += smoothstep(1.3, 0.98, wfd) * (1 - smoothstep(0.98, 0.72, wfd)) * 1.6;
    var grd = regDist("glassreef", x, z);
    h -= smoothstep(1.1, 0.15, grd) * 88;
    h += smoothstep(1.3, 0.98, grd) * (1 - smoothstep(0.98, 0.72, grd)) * 1.8;
    var sud = regDist("sunken", x, z);
    h -= smoothstep(1.08, 0.12, sud) * 140;
    h += smoothstep(1.32, 0.98, sud) * (1 - smoothstep(0.98, 0.7, sud)) * 2.0;
    var abd = regDist("abyssgate", x, z);
    h -= smoothstep(1.08, 0.12, abd) * 152;
    h += smoothstep(1.32, 0.98, abd) * (1 - smoothstep(0.98, 0.7, abd)) * 2.2;
    var edge = Math.max(Math.abs(x), Math.abs(z));
    h += smoothstep(172, 198, edge) * 18;
    return h;
  }
  DW.floorY = floorY;

  DW.zoneAt = function (x, y, z) {
    if (window.DDSurf && DDSurf.zoneAt) { var sz = DDSurf.zoneAt(x, y, z); if (sz) return sz; }
    var r = DW.regionAt(x, z);
    if (r) return { id: r.id, name: r.name, sub: r.sub };
    if (y < -24) return { id: "deep", name: "THE OPEN DEEP", sub: "Cold, dark water between the biomes. Watch your air." };
    return { id: "shallows", name: "SUNLIT SHALLOWS", sub: "Warm water. Plenty of salvage in the coral." };
  };

  var ventRaw = [
    { x: 3.4, z: 2.2 },
    { x: -25.5, z: -15.5 },
    { x: -46.6, z: -35.6 },
    { x: 29.6, z: -56.6 },
    { x: 60, z: 4 },
    { x: -64, z: -56 },
    { x: -52, z: 50 },
    { x: 10, z: 84 },
    { x: 84, z: 72 },
    { x: 74, z: -70 },
    { x: -14, z: -100 },
    { x: -68, z: -94 }
  ];
  DW.VENTS = ventRaw.map(function (v) {
    var fy = floorY(v.x, v.z);
    return { x: v.x, z: v.z, y: fy + 0.35, ey: fy + 1.2 };
  });

  /* ------------------------------------------------------------- geometry toolkit */
  function GeoBuilder() { this.p = []; this.c = []; }
  GeoBuilder.prototype.tri = function (a, b, c, ca, cb, cc) {
    this.p.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
    cb = cb || ca; cc = cc || ca;
    this.c.push(ca[0], ca[1], ca[2], cb[0], cb[1], cb[2], cc[0], cc[1], cc[2]);
  };
  GeoBuilder.prototype.triC = function (a, b, c, ca, cb, cc) {
    this.p.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
    this.c.push(ca[0], ca[1], ca[2], cb[0], cb[1], cb[2], cc[0], cc[1], cc[2]);
  };
  GeoBuilder.prototype.quad = function (a, b, c, d, col, col2) {
    this.triC(a, b, c, col, col, col);
    this.triC(a, c, d, col2 || col, col2 || col, col2 || col);
  };
  GeoBuilder.prototype.quadC = function (a, b, c, d, ca, cb, cc, cd) {
    this.triC(a, b, c, ca, cb, cc);
    this.triC(a, c, d, ca, cc, cd);
  };
  GeoBuilder.prototype.addTube = function (points, radii, sides, c0, c1, tipCol, flatTip) {
    var n = points.length, rings = [], i, k;
    tipCol = tipCol || c1;
    if (DW.LOW_SPEC) sides = Math.max(3, Math.round(sides * 0.38));
    for (i = 0; i < n; i++) {
      var p = points[i];
      var prev = points[Math.max(0, i - 1)], next = points[Math.min(n - 1, i + 1)];
      var dx = next[0] - prev[0], dy = next[1] - prev[1], dz = next[2] - prev[2];
      var dl = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1; dx /= dl; dy /= dl; dz /= dl;
      var rx, ry, rz;
      if (Math.abs(dy) > 0.88) { rx = 1; ry = 0; rz = 0; } else { rx = 0; ry = 1; rz = 0; }
      /* u = d x ref, v = d x u */
      var ux = dy * rz - dz * ry, uy = dz * rx - dx * rz, uz = dx * ry - dy * rx;
      var ul = Math.sqrt(ux * ux + uy * uy + uz * uz) || 1; ux /= ul; uy /= ul; uz /= ul;
      var vx = dy * uz - dz * uy, vy = dz * ux - dx * uz, vz = dx * uy - dy * ux;
      var ring = [];
      for (k = 0; k < sides; k++) {
        var a = k / sides * TAU, cs = Math.cos(a) * radii[i], sn = Math.sin(a) * radii[i];
        ring.push([p[0] + ux * cs + vx * sn, p[1] + uy * cs + vy * sn, p[2] + uz * cs + vz * sn]);
      }
      rings.push(ring);
    }
    for (i = 0; i < n - 1; i++) {
      var t0 = i / (n - 1), t1 = (i + 1) / (n - 1);
      var a0 = mixc(c0, c1, t0), a1 = mixc(c0, c1, t1);
      a0 = mixc(a0, tipCol, smoothstep(0.62, 1, t0) * 0.55);
      a1 = mixc(a1, tipCol, smoothstep(0.62, 1, t1) * 0.55);
      for (k = 0; k < sides; k++) {
        var kn = (k + 1) % sides;
        this.quadC(rings[i][k], rings[i][kn], rings[i + 1][kn], rings[i + 1][k], a0, a0, a1, a1);
      }
    }
    if (flatTip !== false) {
      var last = points[n - 1], lastRing = rings[n - 1];
      var tip = [last[0] + (points[n - 1][0] - points[n - 2][0]) * 0.6, last[1] + (points[n - 1][1] - points[n - 2][1]) * 0.6, last[2] + (points[n - 1][2] - points[n - 2][2]) * 0.6];
      if (radii[n - 1] > 0.001) for (k = 0; k < sides; k++) this.tri(lastRing[k], lastRing[(k + 1) % sides], tip, tipCol, tipCol, tipCol);
      var firstRing = rings[0], first = points[0];
      var base = [first[0] - (points[1][0] - points[0][0]) * 0.3, first[1] - (points[1][1] - points[0][1]) * 0.3, first[2] - (points[1][2] - points[0][2]) * 0.3];
      for (k = 0; k < sides; k++) this.tri(firstRing[k], firstRing[(k + 1) % sides], base, c0, c0, c0);
    }
  };
  GeoBuilder.prototype.addBlob = function (cx, cy, cz, rx, ry, rz, cTop, cBot, seg, rings) {
    seg = seg || 8; rings = rings || 5;
    if (DW.LOW_SPEC) { seg = Math.max(4, Math.round(seg * 0.4)); rings = Math.max(3, Math.round(rings * 0.4)); }
    var rows = [], i, k;
    for (i = 0; i <= rings; i++) {
      var lat = -PI / 2 + (i / rings) * PI;
      var cl = Math.cos(lat), sl = Math.sin(lat);
      var row = [];
      for (k = 0; k < seg; k++) {
        var lon = k / seg * TAU;
        row.push([cx + Math.cos(lon) * rx * cl, cy + sl * ry, cz + Math.sin(lon) * rz * cl]);
      }
      rows.push(row);
    }
    for (i = 0; i < rings; i++) {
      var t0 = i / rings, t1 = (i + 1) / rings;
      var c0 = mixc(cBot, cTop, t0), c1 = mixc(cBot, cTop, t1);
      for (k = 0; k < seg; k++) {
        var kn = (k + 1) % seg;
        if (i === 0) this.triC(rows[0][0], rows[1][k], rows[1][kn], cBot, c0, c0);
        else if (i === rings - 1) this.triC(rows[i][k], rows[i][kn], rows[rings][0], c0, c0, cTop);
        else this.quadC(rows[i][k], rows[i][kn], rows[i + 1][kn], rows[i + 1][k], c0, c0, c1, c1);
      }
    }
  };
  GeoBuilder.prototype.geo = function () {
    var g = new T.BufferGeometry();
    g.setAttribute("position", new T.BufferAttribute(new Float32Array(this.p), 3));
    g.setAttribute("color", new T.BufferAttribute(new Float32Array(this.c), 3));
    g.computeVertexNormals();
    g.computeBoundingSphere();
    return g;
  };

  /* Lofted surface through a list of rings (each an array of [x,y,z]). */
  function loftRings(rings, colorFn, opts) {
    opts = opts || {};
    var rowN = rings.length, colN = rings[0].length;
    var pos = [], col = [], idx = [], i, k;
    for (i = 0; i < rowN; i++) {
      for (k = 0; k < colN; k++) {
        var p = rings[i][k];
        pos.push(p[0], p[1], p[2]);
        var c = colorFn(i, k, p, rowN, colN);
        col.push(c[0], c[1], c[2]);
      }
    }
    var closed = opts.closed !== false;
    for (i = 0; i < rowN - 1; i++) {
      for (k = 0; k < colN; k++) {
        var kn = (k + 1) % colN;
        if (!closed && k === colN - 1) continue;
        var a = i * colN + k, b = (i + 1) * colN + k, c2 = (i + 1) * colN + kn, d = i * colN + kn;
        idx.push(a, b, d, b, c2, d);
      }
    }
    function addCap(row, flip) {
      var cx = 0, cy = 0, cz = 0;
      for (k = 0; k < colN; k++) { var q = rings[row][k]; cx += q[0]; cy += q[1]; cz += q[2]; }
      cx /= colN; cy /= colN; cz /= colN;
      var ci = pos.length / 3;
      pos.push(cx, cy, cz);
      var cc = colorFn(row, -1, [cx, cy, cz], rowN, colN);
      col.push(cc[0], cc[1], cc[2]);
      for (k = 0; k < colN; k++) {
        var kn2 = (k + 1) % colN;
        if (!closed && k === colN - 1) continue;
        var v0 = row * colN + k, v1 = row * colN + kn2;
        if (flip) idx.push(ci, v1, v0); else idx.push(ci, v0, v1);
      }
    }
    if (opts.capStart) addCap(0, false);
    if (opts.capEnd) addCap(rowN - 1, true);
    var g = new T.BufferGeometry();
    g.setAttribute("position", new T.BufferAttribute(new Float32Array(pos), 3));
    g.setAttribute("color", new T.BufferAttribute(new Float32Array(col), 3));
    g.setIndex(idx.length > 65535 ? new T.Uint32BufferAttribute(idx, 1) : new T.Uint16BufferAttribute(idx, 1));
    g.computeVertexNormals();
    g.computeBoundingSphere();
    return g;
  }

  /* Combine geometries that have position, normal and color attributes. */
  function mergeAll(geos) {
    var total = 0, list = [], i;
    for (i = 0; i < geos.length; i++) {
      var g = geos[i];
      if (!g) continue;
      if (g.index) g = g.toNonIndexed();
      if (!g.getAttribute("normal")) g.computeVertexNormals();
      if (!g.getAttribute("color")) {
        var n0 = g.getAttribute("position").count;
        var ca = new Float32Array(n0 * 3); for (var j = 0; j < ca.length; j++) ca[j] = 1;
        g.setAttribute("color", new T.BufferAttribute(ca, 3));
      }
      list.push(g); total += g.getAttribute("position").count;
    }
    var pos = new Float32Array(total * 3), nor = new Float32Array(total * 3), col = new Float32Array(total * 3);
    var off = 0;
    for (i = 0; i < list.length; i++) {
      var gg = list[i], pa = gg.getAttribute("position"), na = gg.getAttribute("normal"), ca2 = gg.getAttribute("color");
      pos.set(pa.array.subarray(0, pa.count * 3), off * 3);
      nor.set(na.array.subarray(0, na.count * 3), off * 3);
      col.set(ca2.array.subarray(0, ca2.count * 3), off * 3);
      off += pa.count;
    }
    var out = new T.BufferGeometry();
    out.setAttribute("position", new T.BufferAttribute(pos, 3));
    out.setAttribute("normal", new T.BufferAttribute(nor, 3));
    out.setAttribute("color", new T.BufferAttribute(col, 3));
    out.computeBoundingSphere();
    return out;
  }

  function blobGeo(cx, cy, cz, rx, ry, rz, colorTop, colorBot, seg, rings, opts) {
    seg = seg || 12; rings = rings || 7;
    if (DW.LOW_SPEC) { seg = Math.max(5, Math.round(seg * 0.55)); rings = Math.max(3, Math.round(rings * 0.5)); }
    var list = [];
    for (var i = 0; i <= rings; i++) {
      var lat = -PI / 2 + (i / rings) * PI;
      var cl = Math.cos(lat), sl = Math.sin(lat), row = [];
      for (var k = 0; k < seg; k++) {
        var lon = k / seg * TAU;
        row.push([cx + Math.cos(lon) * rx * cl, cy + sl * ry, cz + Math.sin(lon) * rz * cl]);
      }
      list.push(row);
    }
    return loftRings(list, function (ri, ki, p) {
      var t = clamp((p[1] - (cy - ry)) / (2 * ry), 0, 1);
      return opts && opts.colorFn ? opts.colorFn(ri, ki, p, t) : mixc(colorBot, colorTop, t);
    }, { capStart: false, capEnd: false, closed: true });
  }

  /* Softly beveled box built as a superellipsoid loft (never a raw box). */
  function pillowGeo(w, h, d, colorFn, opts) {
    opts = opts || {};
    var n = opts.seg || 16, steps = opts.steps || 10, p = opts.power || 4.2;
    if (DW.LOW_SPEC) { n = Math.max(6, Math.round(n * 0.55)); steps = Math.max(3, Math.round(steps * 0.5)); }
    var rings = [];
    for (var s = 0; s <= steps; s++) {
      var u = -1 + 2 * (s / steps);
      u = clamp(u, -0.9995, 0.9995);
      var k = Math.pow(Math.max(0.0001, 1 - Math.pow(Math.abs(u), p)), 1 / p);
      var row = [];
      for (var j = 0; j < n; j++) {
        var a = j / n * TAU, ct = Math.cos(a), st = Math.sin(a);
        var x = Math.sign(ct) * Math.pow(Math.abs(ct), 2 / p) * (w / 2) * k;
        var y = Math.sign(st) * Math.pow(Math.abs(st), 2 / p) * (h / 2) * k;
        row.push([x, y, u * d / 2]);
      }
      rings.push(row);
    }
    return loftRings(rings, function (ri, ki, pt) {
      return colorFn(ri, ki, pt, ri / steps, n);
    }, { capStart: true, capEnd: true, closed: true });
  }

  function torusGeo(R, r, major, minor, colorFn, axis) {
    if (DW.LOW_SPEC) { major = Math.max(5, Math.round(major * 0.38)); minor = Math.max(3, Math.round(minor * 0.42)); }
    var rings = [], i, k;
    for (i = 0; i < major; i++) {
      var a = i / major * TAU, row = [];
      for (k = 0; k < minor; k++) {
        var b = k / minor * TAU, rr = R + Math.cos(b) * r;
        var px = Math.cos(a) * rr, py = Math.sin(b) * r, pz = Math.sin(a) * rr;
        if (axis === "y") row.push([px, pz, py]);
        else if (axis === "x") row.push([py, px, pz]);
        else row.push([px, py, pz]);
      }
      rings.push(row);
    }
    rings.push(rings[0].map(function (p) { return p.slice(); }));
    return loftRings(rings, function (ri, ki, p, rn, cn) { return colorFn(ri % major, ki, p); }, { closed: true });
  }

  function xformGeo(g, pos, euler, scale) {
    var m = new T.Matrix4();
    var q = new T.Quaternion().setFromEuler(new T.Euler(euler ? euler[0] : 0, euler ? euler[1] : 0, euler ? euler[2] : 0, "YXZ"));
    var s = typeof scale === "number" ? [scale, scale, scale] : (scale || [1, 1, 1]);
    m.compose(new T.Vector3(pos ? pos[0] : 0, pos ? pos[1] : 0, pos ? pos[2] : 0), q, new T.Vector3(s[0], s[1], s[2]));
    g.applyMatrix4(m);
    return g;
  }

  DW.U = { clamp: clamp, lerp: lerp, smoothstep: smoothstep, damp: damp, hash2: hash2, vnoise: vnoise, fbm: fbm, rng: rng, lin: lin, mixc: mixc, mulc: mulc, TAU: TAU, PI: PI };
  DW.GEO = {
    GeoBuilder: GeoBuilder, loftRings: loftRings, mergeAll: mergeAll, blobGeo: blobGeo,
    pillowGeo: pillowGeo, torusGeo: torusGeo, xformGeo: xformGeo
  };

  /* ------------------------------------------------------------- canvas textures */
  function canvasTex(w, h, draw, opts) {
    opts = opts || {};
    var c = document.createElement("canvas"); c.width = w; c.height = h;
    var ctx = c.getContext("2d");
    draw(ctx, w, h);
    var tex = new T.CanvasTexture(c);
    if (opts.repeat) { tex.wrapS = T.RepeatWrapping; tex.wrapT = T.RepeatWrapping; }
    if (opts.nearest) { tex.magFilter = T.NearestFilter; tex.minFilter = T.LinearMipmapLinearFilter; }
    if ("colorSpace" in tex && T.SRGBColorSpace) tex.colorSpace = T.SRGBColorSpace;
    else tex.encoding = T.sRGBEncoding;
    if (opts.aniso) tex.anisotropy = opts.aniso;
    tex.needsUpdate = true;
    return tex;
  }

  function softTexture() {
    return canvasTex(64, 64, function (ctx, w, h) {
      var g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
      g.addColorStop(0, "rgba(255,255,255,1)");
      g.addColorStop(0.35, "rgba(255,255,255,.55)");
      g.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    });
  }
  function bubbleTexture() {
    return canvasTex(64, 64, function (ctx, w, h) {
      ctx.clearRect(0, 0, w, h);
      var g = ctx.createRadialGradient(32, 32, 8, 32, 32, 29);
      g.addColorStop(0, "rgba(190,245,255,0.03)");
      g.addColorStop(0.72, "rgba(200,248,255,0.10)");
      g.addColorStop(0.9, "rgba(230,252,255,0.85)");
      g.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(32, 32, 30, 0, TAU); ctx.fill();
      ctx.strokeStyle = "rgba(255,255,255,.72)"; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.arc(32, 32, 25, 0, TAU); ctx.stroke();
      ctx.fillStyle = "rgba(255,255,255,.9)"; ctx.beginPath(); ctx.ellipse(24, 21, 5.5, 3.2, -0.6, 0, TAU); ctx.fill();
    });
  }
  function beamTexture() {
    return canvasTex(64, 256, function (ctx, w, h) {
      ctx.clearRect(0, 0, w, h);
      var v = ctx.createLinearGradient(0, 0, 0, h);
      v.addColorStop(0, "rgba(255,255,255,.95)");
      v.addColorStop(0.25, "rgba(255,255,255,.55)");
      v.addColorStop(0.65, "rgba(255,255,255,.16)");
      v.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = v; ctx.fillRect(0, 0, w, h);
      ctx.globalCompositeOperation = "destination-in";
      var hgrad = ctx.createLinearGradient(0, 0, w, 0);
      hgrad.addColorStop(0, "rgba(0,0,0,0)");
      hgrad.addColorStop(0.35, "rgba(0,0,0,.7)");
      hgrad.addColorStop(0.5, "rgba(0,0,0,1)");
      hgrad.addColorStop(0.65, "rgba(0,0,0,.7)");
      hgrad.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = hgrad; ctx.fillRect(0, 0, w, h);
    }, { repeat: false });
  }
  function makeCausticTexture() {
    return canvasTex(256, 256, function (ctx, w, h) {
      ctx.fillStyle = "#000"; ctx.fillRect(0, 0, w, h);
      ctx.globalCompositeOperation = "lighter";
      ctx.lineCap = "round"; ctx.lineJoin = "round";
      var rnd = rng(4171);
      function loop(cx, cy, r, alpha, lw, seed) {
        var pts = [], N = 7;
        for (var i = 0; i < N; i++) {
          var a = i / N * TAU + (hash2(seed + i * 7, seed * 3 - i) - 0.5) * 0.4;
          var rr = r * (0.68 + hash2(seed * 5 + i, 41 + i) * 0.58);
          pts.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr * 0.82]);
        }
        ctx.beginPath();
        var mx = (pts[N - 1][0] + pts[0][0]) / 2, my = (pts[N - 1][1] + pts[0][1]) / 2;
        ctx.moveTo(mx, my);
        for (var j = 0; j < N; j++) {
          var p = pts[j], q = pts[(j + 1) % N];
          ctx.quadraticCurveTo(p[0], p[1], (p[0] + q[0]) / 2, (p[1] + q[1]) / 2);
        }
        ctx.closePath();
        ctx.strokeStyle = "rgba(255,255,255," + alpha + ")";
        ctx.lineWidth = lw; ctx.stroke();
      }
      for (var layer = 0; layer < 2; layer++) {
        var n = layer === 0 ? 7 : 10, cell = w / n, off = layer === 0 ? 0 : 0.5;
        for (var gi = -1; gi <= n; gi++) {
          for (var gj = -1; gj <= n; gj++) {
            var cx = (gi + off) * cell + (hash2(gi * 13 + layer, gj * 17) - 0.5) * cell * 0.55;
            var cy = (gj + off) * cell + (hash2(gj * 19 + 3, gi * 23 + layer) - 0.5) * cell * 0.55;
            var r = cell * (layer === 0 ? 0.44 : 0.30);
            var seed = (gi + 31) * 67 + (gj + 17) * 131 + layer * 977;
            loop(cx, cy, r, layer === 0 ? 0.30 : 0.20, layer === 0 ? 2.4 : 1.7, seed);
            if (cx < 36) loop(cx + w, cy, r, layer === 0 ? 0.30 : 0.20, layer === 0 ? 2.4 : 1.7, seed);
            if (cx > w - 36) loop(cx - w, cy, r, layer === 0 ? 0.30 : 0.20, layer === 0 ? 2.4 : 1.7, seed);
            if (cy < 36) loop(cx, cy + h, r, layer === 0 ? 0.30 : 0.20, layer === 0 ? 2.4 : 1.7, seed);
            if (cy > h - 36) loop(cx, cy - h, r, layer === 0 ? 0.30 : 0.20, layer === 0 ? 2.4 : 1.7, seed);
          }
        }
      }
      /* bright knots where light pools */
      var rnd2 = rng(844);
      for (var d = 0; d < 26; d++) {
        var x = rnd2() * w, y = rnd2() * h, rr2 = 4 + rnd2() * 11;
        var gr = ctx.createRadialGradient(x, y, 0, x, y, rr2);
        gr.addColorStop(0, "rgba(255,255,255,.42)"); gr.addColorStop(1, "rgba(255,255,255,0)");
        ctx.fillStyle = gr; ctx.fillRect(x - rr2, y - rr2, rr2 * 2, rr2 * 2);
      }
    }, { repeat: true });
  }
  function grainTexture() {
    return canvasTex(128, 128, function (ctx, w, h) {
      ctx.fillStyle = "#ddd7c8"; ctx.fillRect(0, 0, w, h);
      var rnd = rng(9203);
      for (var i = 0; i < 3200; i++) {
        var x = rnd() * w, y = rnd() * h, a = 0.03 + rnd() * 0.11;
        ctx.fillStyle = rnd() > 0.5 ? "rgba(60,44,24," + a + ")" : "rgba(255,248,224," + a * 0.9 + ")";
        var s = rnd() > 0.86 ? 2 : 1;
        ctx.fillRect(x, y, s, s);
      }
      for (var k = 0; k < 18; k++) {
        var yy = rnd() * h;
        ctx.strokeStyle = "rgba(120,96,58,.07)"; ctx.lineWidth = 1.4;
        ctx.beginPath(); ctx.moveTo(0, yy);
        ctx.bezierCurveTo(w * 0.3, yy + (rnd() - 0.5) * 8, w * 0.7, yy + (rnd() - 0.5) * 8, w, yy + (rnd() - 0.5) * 5);
        ctx.stroke();
      }
    }, { repeat: true });
  }
  function screenTexture(label, hue) {
    return canvasTex(128, 80, function (ctx, w, h) {
      var gr = ctx.createLinearGradient(0, 0, w, h);
      gr.addColorStop(0, hue === "amber" ? "#2a1b08" : "#062534");
      gr.addColorStop(1, hue === "amber" ? "#120e08" : "#03121c");
      ctx.fillStyle = gr; ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = hue === "amber" ? "rgba(255,186,92,.7)" : "rgba(112,238,255,.7)";
      ctx.lineWidth = 2; ctx.strokeRect(4, 4, w - 8, h - 8);
      ctx.fillStyle = hue === "amber" ? "#ffc46b" : "#7cefff";
      ctx.font = "700 26px ui-monospace, Menlo, Consolas, monospace";
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText(label, w / 2, h / 2 - 4);
      ctx.fillStyle = hue === "amber" ? "rgba(255,196,107,.5)" : "rgba(124,239,255,.5)";
      for (var i = 0; i < 5; i++) ctx.fillRect(14 + i * 21, h - 17, 14, 3);
      for (var y = 0; y < h; y += 4) { ctx.fillStyle = "rgba(0,0,0,.12)"; ctx.fillRect(0, y, w, 1); }
    });
  }

  DW.TEX = { canvasTex: canvasTex, soft: softTexture, bubble: bubbleTexture, beam: beamTexture, caustic: makeCausticTexture, grain: grainTexture, screen: screenTexture };

  /* ------------------------------------------------------------- bubble particles */
  function createBubbleSystem(texBubble) {
    var MAX = 280;
    var pos = new Float32Array(MAX * 3), col = new Float32Array(MAX * 3), size = new Float32Array(MAX), alpha = new Float32Array(MAX);
    var data = [], next = 0, i;
    for (i = 0; i < MAX; i++) data.push({ life: 0, max: 1, vx: 0, vy: 0, vz: 0, phase: 0, wob: 0, sz: 0.2, a0: 0.8, rise: 1.2 });
    var geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.BufferAttribute(pos, 3).setUsage(T.DynamicDrawUsage));
    geo.setAttribute("aColor", new T.BufferAttribute(col, 3).setUsage(T.DynamicDrawUsage));
    geo.setAttribute("aSize", new T.BufferAttribute(size, 1).setUsage(T.DynamicDrawUsage));
    geo.setAttribute("aAlpha", new T.BufferAttribute(alpha, 1).setUsage(T.DynamicDrawUsage));
    var mat = new T.ShaderMaterial({
      uniforms: { uMap: { value: texBubble }, uPix: { value: 520 } },
      vertexShader: [
        "attribute float aSize; attribute float aAlpha; attribute vec3 aColor;",
        "varying float vAlpha; varying vec3 vColor; uniform float uPix;",
        "void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv;",
        " float d = max(0.8, -mv.z); gl_PointSize = min(64.0, aSize * (uPix / d)); vAlpha = aAlpha; vColor = aColor; }"
      ].join("\n"),
      fragmentShader: [
        "uniform sampler2D uMap; varying float vAlpha; varying vec3 vColor;",
        "void main(){ vec4 t = texture2D(uMap, gl_PointCoord); if (t.a < 0.01) discard; gl_FragColor = vec4(vColor * t.rgb, t.a * vAlpha); }"
      ].join("\n"),
      transparent: true, depthWrite: false, blending: T.NormalBlending
    });
    var points = new T.Points(geo, mat);
    points.frustumCulled = false; points.renderOrder = 5;

    function emit(x, y, z, o) {
      o = o || {};
      var idx = next; next = (next + 1) % MAX;
      var d = data[idx];
      d.max = d.life = o.life == null ? 1.6 + Math.random() * 1.4 : o.life * (0.8 + Math.random() * 0.5);
      d.vx = (o.vx || 0) + (Math.random() - 0.5) * (o.jitter == null ? 0.35 : o.jitter);
      d.vz = (o.vz || 0) + (Math.random() - 0.5) * (o.jitter == null ? 0.35 : o.jitter);
      d.vy = (o.vy == null ? 0.4 : o.vy) + Math.random() * 0.35;
      d.phase = Math.random() * TAU;
      d.wob = o.wob == null ? 0.25 : o.wob;
      d.sz = (o.size || 0.2) * (0.65 + Math.random() * 0.75);
      d.a0 = o.alpha == null ? 0.85 : o.alpha;
      d.rise = o.rise == null ? 1.1 : o.rise;
      var c = o.color || [0.72, 0.95, 1.0];
      pos[idx * 3] = x; pos[idx * 3 + 1] = y; pos[idx * 3 + 2] = z;
      col[idx * 3] = c[0]; col[idx * 3 + 1] = c[1]; col[idx * 3 + 2] = c[2];
      size[idx] = d.sz; alpha[idx] = d.a0 * 0.5;
    }
    function burst(x, y, z, n, o) {
      o = o || {};
      var spread = o.spread == null ? 1.6 : o.spread, up = o.up == null ? 0.8 : o.up;
      for (var k = 0; k < n; k++) {
        var a = Math.random() * TAU, el = Math.random() * 2 - 1, sp = Math.random() * spread;
        var hz = Math.sqrt(Math.max(0, 1 - el * el));
        emit(x + (Math.random() - 0.5) * 0.3, y + (Math.random() - 0.5) * 0.3, z + (Math.random() - 0.5) * 0.3, {
          life: (o.life || 1.5), size: (o.size || 0.2) * (0.7 + Math.random() * 0.7),
          vx: Math.cos(a) * hz * sp, vz: Math.sin(a) * hz * sp, vy: up + el * sp * 0.5,
          color: o.color, alpha: o.alpha == null ? 0.9 : o.alpha, rise: o.rise == null ? 0.9 : o.rise, jitter: 0.1
        });
      }
    }
    function update(dt, time) {
      for (var k = 0; k < MAX; k++) {
        var d = data[k];
        if (d.life <= 0) { alpha[k] = 0; size[k] = 0; continue; }
        d.life -= dt;
        if (d.life <= 0) { alpha[k] = 0; size[k] = 0; continue; }
        var j = k * 3;
        d.vy += (0.25 + d.rise * 0.5) * dt;
        pos[j] += (d.vx + Math.sin(time * 3.1 + d.phase) * d.wob) * dt;
        pos[j + 1] += d.vy * dt;
        pos[j + 2] += (d.vz + Math.cos(time * 2.4 + d.phase) * d.wob) * dt;
        var lf = d.life / d.max;
        alpha[k] = d.a0 * Math.min(1, lf * 2.4) * (0.7 + 0.3 * Math.sin(time * 6 + d.phase));
        size[k] = d.sz * (0.8 + 0.3 * (1 - lf));
      }
      geo.attributes.position.needsUpdate = true;
      geo.attributes.aColor.needsUpdate = true;
      geo.attributes.aSize.needsUpdate = true;
      geo.attributes.aAlpha.needsUpdate = true;
    }
    return { points: points, emit: emit, burst: burst, update: update, max: MAX };
  }

  /* ------------------------------------------------------------- environment */
  DW.createEnvironment = function (scene, quality, renderer) {
    var env = { quality: quality || "high", time: 0 };
    var texSoft = softTexture(), texCaustic = makeCausticTexture(), texGrain = grainTexture();
    env.texSoft = texSoft;

    scene.fog = new T.Fog(0x0c6f8f, 2.2, 94);
    scene.background = new T.Color(0x0c6f8f);
    var fogShallow = new T.Color(0x157f9d), fogMid = new T.Color(0x0b4c73), fogDeep = new T.Color(0x051e3c);
    var fogCol = new T.Color();

    /* lights */
    var hemi = new T.HemisphereLight(0xa6efff, 0x143f5c, 1.0);
    scene.add(hemi);
    var sun = new T.DirectionalLight(0xfff0c4, 1.7);
    sun.position.set(22, 46, 14);
    sun.target.position.set(0, 0, 0);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.camera.left = -25; sun.shadow.camera.right = 25;
    sun.shadow.camera.top = 25; sun.shadow.camera.bottom = -25;
    sun.shadow.camera.near = 2; sun.shadow.camera.far = 105;
    sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.06;
    scene.add(sun); scene.add(sun.target);
    env.hemi = hemi; env.sun = sun;

    var reefLight = new T.PointLight(0xff8a6a, 10, 20, 2); reefLight.position.set(7, -4.5, 1.5); scene.add(reefLight);
    var podLight = new T.PointLight(0xffb86b, 9, 14, 2); podLight.position.set(0, -3.9, 10.9); scene.add(podLight);
    env.lights = [reefLight, podLight];
    env.reefLight = reefLight; env.podLight = podLight;

    /* water surface seen from below */
    var ctex1 = texCaustic.clone(); ctex1.needsUpdate = true; ctex1.wrapS = ctex1.wrapT = T.RepeatWrapping; ctex1.repeat.set(4.5, 4.5);
    var ctex2 = texCaustic.clone(); ctex2.needsUpdate = true; ctex2.wrapS = ctex2.wrapT = T.RepeatWrapping; ctex2.repeat.set(7.5, 7.5);
    var waterMat1 = new T.MeshBasicMaterial({ map: ctex1, color: 0x8ceeff, transparent: true, opacity: 0.62, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, fog: false });
    var w1 = new T.Mesh(new T.PlaneGeometry(280, 280), waterMat1);
    w1.rotation.x = -PI / 2; w1.position.y = 0.0; w1.renderOrder = 3; w1.frustumCulled = false; scene.add(w1);
    var waterMat2 = new T.MeshBasicMaterial({ map: ctex2, color: 0x58c9e8, transparent: true, opacity: 0.34, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, fog: false });
    var w2 = new T.Mesh(new T.PlaneGeometry(280, 280), waterMat2);
    w2.rotation.x = -PI / 2; w2.position.y = 0.07; w2.renderOrder = 3; w2.frustumCulled = false; scene.add(w2);
    env.waterMats = [waterMat1, waterMat2]; env.causticTex = texCaustic;

    function glowSprite(color, scale, opacity, x, y, z) {
      var m = new T.SpriteMaterial({ map: texSoft, color: color, transparent: true, opacity: opacity, depthWrite: false, depthTest: false, blending: T.AdditiveBlending, fog: false });
      var s = new T.Sprite(m); s.scale.set(scale, scale, 1); s.position.set(x, y, z); s.renderOrder = 2; scene.add(s);
      return s;
    }
    var sunGlow = glowSprite(0xffeab0, 28, 0.42, 18, 3.0, -8);
    var sunGlow2 = glowSprite(0x7fe8ff, 62, 0.18, 12, 4.5, -10);
    env.sunGlow = sunGlow; env.sunGlow2 = sunGlow2;

    /* god-ray planes */
    var beamTex = beamTexture();
    env.texBeam = beamTex;
    var beams = [], rndB = rng(3817);
    var beamSpots = [
      [-17, -11], [-9, -4], [1, -8], [9, -2], [17, -9], [-13, 5], [-3, 4], [6, 6]
    ];
    for (var bi = 0; bi < beamSpots.length; bi++) {
      var bx = beamSpots[bi][0] + (rndB() - 0.5) * 4, bz = beamSpots[bi][1] + (rndB() - 0.5) * 4;
      var bw = 1.7 + rndB() * 2.8, bh = 36 + rndB() * 8;
      var bm = new T.MeshBasicMaterial({ map: beamTex, color: bi % 3 === 0 ? 0xd8fbff : 0x93e9ff, transparent: true, opacity: 0.14 + rndB() * 0.08, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, fog: false });
      var plane = new T.Mesh(new T.PlaneGeometry(bw, bh), bm);
      plane.position.set(bx, -16, bz);
      plane.rotation.y = (rndB() - 0.5) * 1.6;
      plane.rotation.z = (rndB() - 0.5) * 0.16;
      plane.renderOrder = 2;
      scene.add(plane);
      beams.push({ mat: bm, mesh: plane, base: bm.opacity, ph: rndB() * TAU });
    }
    env.beams = beams;

    /* drifting plankton that follows the camera */
    var pCount = DW.LOW_SPEC ? 300 : 460, pPos = new Float32Array(pCount * 3);
    var rndP = rng(7301);
    for (var pi = 0; pi < pCount; pi++) {
      pPos[pi * 3] = (rndP() - 0.5) * 46;
      pPos[pi * 3 + 1] = (rndP() - 0.5) * 20;
      pPos[pi * 3 + 2] = (rndP() - 0.5) * 46;
    }
    var pGeo = new T.BufferGeometry();
    pGeo.setAttribute("position", new T.BufferAttribute(pPos, 3));
    var pMat = new T.PointsMaterial({ size: 0.075, map: texSoft, color: 0xbcefff, transparent: true, opacity: 0.5, depthWrite: false, blending: T.AdditiveBlending, sizeAttenuation: true, fog: false });
    var plankton = new T.Points(pGeo, pMat); plankton.frustumCulled = false; plankton.renderOrder = 4;
    scene.add(plankton);
    env.plankton = plankton;

    var bubbles = createBubbleSystem(bubbleTexture());
    scene.add(bubbles.points);
    env.bubbles = bubbles;

    /* Toggle the underwater-only effects when the camera is above the waves. */
    env.setAbove = function (above) {
      var low = env.quality === "low";
      w1.visible = !above;
      w2.visible = !above && !low;
      sunGlow.visible = !above;
      sunGlow2.visible = !above && !low;
      plankton.visible = !above;
      bubbles.points.visible = !above;
      for (var i = 0; i < beams.length; i++) beams[i].mesh.visible = !above && (!low || i < 2);
    };
    env.applyQuality = function (q) {
      env.quality = q;
      var low = q === "low";
      sun.castShadow = !low;
      w2.visible = !low;
      /* software / low-power tier: fewer fill-heavy lights and shafts */
      reefLight.visible = !low;
      podLight.visible = !low;
      for (var i = 0; i < beams.length; i++) beams[i].mat.visible = !low || i < 2;
      sunGlow2.visible = !low;
      bubbles.points.visible = true;
      if (rendererRef) rendererRef.shadowMap.needsUpdate = true;
    };

    var rendererRef = renderer || null;
    env.setRenderer = function (r) { rendererRef = r; };

    env.update = function (dt, time, camera) {
      env.time = time;
      var cx = camera.position.x, cy = camera.position.y, cz = camera.position.z;
      var d = clamp(-cy / 32, 0, 1);
      fogCol.copy(fogShallow).lerp(fogMid, smoothstep(0.08, 0.58, d)).lerp(fogDeep, smoothstep(0.5, 1, d));
      scene.fog.color.copy(fogCol);
      scene.background.copy(fogCol);
      var farMul = env.quality === "low" ? 0.8 : 1;
      scene.fog.near = lerp(2.0, 1.4, d);
      scene.fog.far = lerp(96, 58, smoothstep(0.15, 1, d)) * farMul;
      /* shadow frustum follows the diver */
      sun.target.position.set(cx, 0, cz);
      sun.position.set(cx + 20, 44, cz + 13);
      sun.target.updateMatrixWorld();
      /* caustic detail fades with depth */
      ctex1.offset.x = time * 0.013; ctex1.offset.y = time * 0.008 + Math.sin(time * 0.11) * 0.02;
      ctex2.offset.x = -time * 0.009; ctex2.offset.y = time * 0.012;
      var surfFade = 1 - 0.74 * smoothstep(0.28, 0.92, d);
      waterMat1.opacity = (0.56 + 0.06 * Math.sin(time * 0.7)) * surfFade;
      waterMat2.opacity = (0.3 + 0.04 * Math.cos(time * 0.5)) * surfFade;
      waterMat1.color.setRGB(0.55 + 0.08 * Math.sin(time * 0.33), 0.93, 1.0);
      /* beams sway subtly */
      for (var i = 0; i < beams.length; i++) {
        var b = beams[i];
        b.mat.opacity = b.base * (0.78 + 0.22 * Math.sin(time * 0.55 + b.ph)) * (1 - d * 0.35);
      }
      sunGlow.material.opacity = (0.38 + 0.05 * Math.sin(time * 0.4)) * (1 - 0.55 * d);
      sunGlow2.material.opacity = (0.16 + 0.03 * Math.cos(time * 0.3)) * (1 - 0.5 * d);
      sunGlow.material.rotation = 0; /* sprites always face the camera */
      /* plankton cloud stays centred on the camera */
      plankton.position.set(cx, cy, cz);
      plankton.rotation.y = time * 0.009;
      plankton.rotation.x = Math.sin(time * 0.06) * 0.05;
      /* reef light glints gently */
      reefLight.intensity = 9.5 + 2 * Math.sin(time * 1.4);
      podLight.intensity = 8.5 + 1.2 * Math.sin(time * 2.1);
      bubbles.update(dt, time);
    };

    env.applyQuality(quality || "high");
    return env;
  };
})();
