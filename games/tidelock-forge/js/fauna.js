/* Tidelock Forge — procedural wildlife.
   High-detail smooth-shaded creatures built at load time: lofted bodies, fin
   grids, articulated limbs, PBR materials with rim light and bioluminescence,
   and GPU vertex animation (swimming waves, wing flaps, leg gaits, jaws, bell
   pulses). Every species shares one geometry and one draw call per creature. */
(function () {
  "use strict";
  var THREE = window.THREE, ML = window.TLModels;
  var TAU = Math.PI * 2;
  var F = {};
  var GEOMS = {};
  F.creatureKinds = ["gulp_eel", "ridge_stalker", "brinejaw", "tideray", "bloom_drifter", "glowmoth_swarm", "warden", "school"];

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function smooth(a, b, x) { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); }
  function hex(h) { h = new THREE.Color(h); return [h.r, h.g, h.b]; }
  function mixc(a, b, t) { t = clamp(t, 0, 1); return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
  function mulc(a, k) { return [a[0] * k, a[1] * k, a[2] * k]; }
  function rng(seed) { var s = (seed >>> 0) || 1; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  function norm3(v) { var l = Math.sqrt(v[0] * v[0] + v[1] * v[1] + v[2] * v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; }
  function cross3(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }

  var RIG0 = [0, 0, 0, 0], PIV0 = [0, 0, 0];

  /* ---------------------------------------------------------------- mesh builder */
  function Builder() {
    this.p = []; this.c = []; this.g = []; this.u = []; this.r = []; this.pv = []; this.i = []; this.n = 0;
    this.extraCenter = null; this.extraPhase = null;
  }
  Builder.prototype.v = function (x, y, z, col, glow, u, v, rig, piv) {
    this.p.push(x, y, z); this.c.push(col[0], col[1], col[2]); this.g.push(glow || 0); this.u.push(u || 0, v || 0);
    var rg = rig || RIG0; this.r.push(rg[0], rg[1], rg[2], rg[3]);
    var pv = piv || PIV0; this.pv.push(pv[0], pv[1], pv[2]);
    if (this.extraCenter) { var cc = this.curCenter || PIV0; this.extraCenter.push(cc[0], cc[1], cc[2]); }
    if (this.extraPhase) this.extraPhase.push(this.curPhase || 0);
    return this.n++;
  };
  Builder.prototype.tri = function (a, b, c) { this.i.push(a, b, c); };
  Builder.prototype.quad = function (a, b, c, d) { this.i.push(a, b, c, a, c, d); };
  Builder.prototype.build = function () {
    var g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute("color", new THREE.Float32BufferAttribute(this.c, 3));
    g.setAttribute("aGlow", new THREE.Float32BufferAttribute(this.g, 1));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(this.u, 2));
    g.setAttribute("aRig", new THREE.Float32BufferAttribute(this.r, 4));
    g.setAttribute("aPivot", new THREE.Float32BufferAttribute(this.pv, 3));
    if (this.extraCenter) g.setAttribute("aCenter", new THREE.Float32BufferAttribute(this.extraCenter, 3));
    if (this.extraPhase) g.setAttribute("aPhase", new THREE.Float32BufferAttribute(this.extraPhase, 1));
    g.setIndex(this.i);
    g.computeVertexNormals();
    g.computeBoundingSphere();
    return g;
  };

  /* ---------------------------------------------------------------- geometry helpers */
  /* rings: [{z, cy, rx, ry, cx?}] along +Z. Outward winding. */
  function addLoft(b, o) {
    var rings = o.rings, seg = o.seg || 14, base = b.n, i, j;
    /* software-GL tier: same silhouette and rig, fewer segments around the body */
    if (window.TL_SOFT) seg = Math.max(5, Math.round(seg * 0.72));
    for (i = 0; i < rings.length; i++) {
      var r = rings[i], t = i / (rings.length - 1);
      for (j = 0; j < seg; j++) {
        var th = j / seg * TAU, x = (r.cx || 0) + Math.cos(th) * r.rx, y = (r.cy || 0) + Math.sin(th) * r.ry, z = r.z;
        var ci = o.color ? o.color(t, th, x, y, z, i, j) : { c: r.col || [1, 1, 1], g: r.glow || 0 };
        var rg = o.rig ? o.rig(t, th, x, y, z, i, j) : [0, t, 0, 0];
        b.v(x, y, z, ci.c, ci.g, j / seg * (o.uRep || 2), t * (o.vRep || 6), rg, o.pivot || PIV0);
      }
    }
    for (i = 0; i < rings.length - 1; i++) for (j = 0; j < seg; j++) {
      var a = base + i * seg + j, b2 = base + i * seg + (j + 1) % seg, c4 = base + (i + 1) * seg + (j + 1) % seg, d = base + (i + 1) * seg + j;
      b.quad(a, b2, c4, d);
    }
    if (o.capStart) {
      var r0 = rings[0], c0 = o.color ? o.color(0, 0, r0.cx || 0, r0.cy || 0, r0.z, 0, 0) : { c: r0.col || [0.5, 0.5, 0.5], g: r0.glow || 0 };
      var rg0 = o.rig ? o.rig(0, 0, r0.cx || 0, r0.cy || 0, r0.z, 0, 0) : [0, 0, 0, 0];
      var p0 = b.v(r0.cx || 0, r0.cy || 0, r0.z, c0.c, c0.g, 0.5, 0, rg0, o.pivot || PIV0);
      for (j = 0; j < seg; j++) b.tri(p0, base + (j + 1) % seg, base + j);
    }
    if (o.capEnd) {
      var r1 = rings[rings.length - 1], nR = rings.length - 1;
      var c1 = o.color ? o.color(1, 0, r1.cx || 0, r1.cy || 0, r1.z, nR, 0) : { c: r1.col || [0.5, 0.5, 0.5], g: r1.glow || 0 };
      var rg1 = o.rig ? o.rig(1, 0, r1.cx || 0, r1.cy || 0, r1.z, nR, 0) : [0, 1, 0, 0];
      var p1 = b.v(r1.cx || 0, r1.cy || 0, r1.z, c1.c, c1.g, 0.5, 1, rg1, o.pivot || PIV0);
      for (j = 0; j < seg; j++) b.tri(p1, base + nR * seg + j, base + nR * seg + (j + 1) % seg);
    }
  }

  /* Tube along an arbitrary path. radii: number | array | fn(t)->{rx,ry}. */
  function addTube(b, o) {
    var pts = o.pts, n = pts.length, seg = o.seg || 6, base = b.n, i, j;
    if (window.TL_SOFT) seg = Math.max(3, Math.round(seg * 0.75));
    var frames = [];
    for (i = 0; i < n; i++) {
      var pa = pts[Math.max(0, i - 1)], pb = pts[Math.min(n - 1, i + 1)];
      var tan = norm3([pb[0] - pa[0], pb[1] - pa[1], pb[2] - pa[2]]);
      var ref = Math.abs(tan[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
      var right = norm3(cross3(ref, tan));
      var up = cross3(tan, right);
      frames.push({ tan: tan, right: right, up: up });
    }
    function radAt(t) {
      if (typeof o.radii === "function") return o.radii(t);
      if (typeof o.radii === "number") return { rx: o.radii, ry: o.radii };
      var v = o.radii[i] != null ? o.radii[i] : o.radii[o.radii.length - 1];
      return typeof v === "number" ? { rx: v, ry: v } : v;
    }
    for (i = 0; i < n; i++) {
      var t = i / (n - 1), p = pts[i], fr = frames[i], r = radAt(t);
      for (j = 0; j < seg; j++) {
        var th = j / seg * TAU, c = Math.cos(th), s = Math.sin(th);
        var x = p[0] + fr.right[0] * c * r.rx + fr.up[0] * s * r.ry;
        var y = p[1] + fr.right[1] * c * r.rx + fr.up[1] * s * r.ry;
        var z = p[2] + fr.right[2] * c * r.rx + fr.up[2] * s * r.ry;
        var ci = o.color ? o.color(t, th, x, y, z) : { c: o.col || [1, 1, 1], g: o.glow || 0 };
        var rg = o.rig ? o.rig(t, th, x, y, z, i, j) : [0, t, 0, 0];
        b.v(x, y, z, ci.c, ci.g, j / seg * (o.uRep || 1), t * (o.vRep || 4), rg, o.pivot || PIV0);
      }
    }
    for (i = 0; i < n - 1; i++) for (j = 0; j < seg; j++) {
      var a = base + i * seg + j, b2 = base + i * seg + (j + 1) % seg, c4 = base + (i + 1) * seg + (j + 1) % seg, d = base + (i + 1) * seg + j;
      b.quad(a, b2, c4, d);
    }
    if (o.capStart) {
      var c0 = o.color ? o.color(0, 0, pts[0][0], pts[0][1], pts[0][2]) : { c: o.col || [0.5, 0.5, 0.5], g: o.glow || 0 };
      var rg0 = o.rig ? o.rig(0, 0, pts[0][0], pts[0][1], pts[0][2], 0, 0) : [0, 0, 0, 0];
      var q0 = b.v(pts[0][0], pts[0][1], pts[0][2], c0.c, c0.g, 0.5, 0, rg0, o.pivot || PIV0);
      for (j = 0; j < seg; j++) b.tri(q0, base + (j + 1) % seg, base + j);
    }
    if (o.capEnd) {
      var cn = o.color ? o.color(1, 0, pts[n - 1][0], pts[n - 1][1], pts[n - 1][2]) : { c: o.col || [0.5, 0.5, 0.5], g: o.glow || 0 };
      var rgn = o.rig ? o.rig(1, 0, pts[n - 1][0], pts[n - 1][1], pts[n - 1][2], n - 1, 0) : [0, 1, 0, 0];
      var qn = b.v(pts[n - 1][0], pts[n - 1][1], pts[n - 1][2], cn.c, cn.g, 0.5, 1, rgn, o.pivot || PIV0);
      for (j = 0; j < seg; j++) b.tri(qn, base + (n - 1) * seg + j, base + (n - 1) * seg + (j + 1) % seg);
    }
  }

  /* Parametric surface grid; fn(u,v) -> {x,y,z,c,g,rig,piv}. Default winding +Y for u->x, v->z. */
  function addSurface(b, o) {
    var nu = o.nu || 8, nv = o.nv || 4, base = b.n, i, j;
    if (window.TL_SOFT) { nu = Math.max(1, Math.round(nu * 0.7)); nv = Math.max(1, Math.round(nv * 0.75)); }
    for (i = 0; i <= nu; i++) for (j = 0; j <= nv; j++) {
      var u = i / nu, v = j / nv, q = o.fn(u, v);
      var rg = q.rig || (o.rig ? o.rig(u, v, q) : [0, u, 0, 0]);
      b.v(q.x, q.y, q.z, q.c || [0.5, 0.5, 0.5], q.g || 0, u * (o.uRep || 1), v * (o.vRep || 1), rg, q.piv || o.pivot || PIV0);
    }
    for (i = 0; i < nu; i++) for (j = 0; j < nv; j++) {
      var a = base + i * (nv + 1) + j, b2 = a + 1, d = base + (i + 1) * (nv + 1) + j, c = d + 1;
      if (o.flip) b.quad(a, d, c, b2); else b.quad(a, b2, c, d);
    }
  }

  /* Cone / fang from p0 to p1. */
  function addSpike(b, o) {
    var p0 = o.p0, p1 = o.p1, seg = o.seg || 5, base = b.n;
    if (window.TL_SOFT) seg = Math.max(3, Math.round(seg * 0.75));
    var ax = norm3([p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]]);
    var ref = Math.abs(ax[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
    var right = norm3(cross3(ref, ax)), up = cross3(ax, right);
    var c0 = o.col || [0.8, 0.8, 0.8], c1 = o.colTip || c0, g0 = o.glow || 0, g1 = o.glowTip != null ? o.glowTip : g0;
    var r = o.r0 != null ? o.r0 : 0.2, i;
    var rig = o.rig || RIG0, piv = o.pivot || PIV0;
    for (i = 0; i < seg; i++) {
      var th = i / seg * TAU, c = Math.cos(th), s = Math.sin(th);
      b.v(p0[0] + right[0] * c * r + up[0] * s * r, p0[1] + right[1] * c * r + up[1] * s * r, p0[2] + right[2] * c * r + up[2] * s * r, c0, g0, i / seg, 0, rig, piv);
    }
    var tip = b.v(p1[0], p1[1], p1[2], c1, g1, 0.5, 1, rig, piv);
    for (i = 0; i < seg; i++) b.tri(base + i, base + (i + 1) % seg, tip);
    if (o.cap) {
      var ctr = b.v(p0[0], p0[1], p0[2], c0, g0, 0.5, 0, rig, piv);
      for (i = 0; i < seg; i++) b.tri(ctr, base + (i + 1) % seg, base + i);
    }
  }

  function addSphere(b, o) {
    var cx = o.cx || 0, cy = o.cy || 0, cz = o.cz || 0, rx = o.rx, ry = o.ry != null ? o.ry : rx, rz = o.rz != null ? o.rz : rx;
    var rows = o.rows || 5, seg = o.seg || 8, base = b.n, rig = o.rig || RIG0, piv = o.pivot || PIV0, i, j;
    if (window.TL_SOFT) { rows = Math.max(2, Math.round(rows * 0.75)); seg = Math.max(4, Math.round(seg * 0.75)); }
    for (i = 0; i < rows; i++) {
      var lat = -Math.PI / 2 + Math.PI * (i + 1) / (rows + 1);
      for (j = 0; j < seg; j++) {
        var lon = j / seg * TAU;
        var x = cx + Math.cos(lat) * Math.cos(lon) * rx, y = cy + Math.sin(lat) * ry, z = cz + Math.cos(lat) * Math.sin(lon) * rz;
        var ci = o.color ? o.color(lat, lon, x - cx, y - cy, z - cz) : { c: o.col || [1, 1, 1], g: o.glow || 0 };
        b.v(x, y, z, ci.c, ci.g, j / seg, (i + 1) / (rows + 1), rig, piv);
      }
    }
    var ciB = o.color ? o.color(-Math.PI / 2, 0, 0, -ry, 0) : { c: o.col || [1, 1, 1], g: o.glow || 0 };
    var pB = b.v(cx, cy - ry, cz, ciB.c, ciB.g, 0.5, 0, rig, piv);
    var ciT = o.color ? o.color(Math.PI / 2, 0, 0, ry, 0) : { c: o.col || [1, 1, 1], g: o.glow || 0 };
    var pT = b.v(cx, cy + ry, cz, ciT.c, ciT.g, 0.5, 1, rig, piv);
    for (j = 0; j < seg; j++) {
      var n1 = (j + 1) % seg;
      b.tri(pB, base + j, base + n1);
      var last = base + (rows - 1) * seg;
      b.tri(pT, last + n1, last + j);
    }
    for (i = 0; i < rows - 1; i++) for (j = 0; j < seg; j++) {
      var a = base + i * seg + j, b2 = base + i * seg + (j + 1) % seg, d = base + (i + 1) * seg + j, c = base + (i + 1) * seg + (j + 1) % seg;
      b.tri(a, d, c); b.tri(a, c, b2);
    }
  }

  /* Glowing eye: bright iris plus dark pupil along dir. */
  function addEye(b, x, y, z, r, dir, irisCol, rig, piv) {
    addSphere(b, { cx: x, cy: y, cz: z, rx: r, ry: r, rz: r, rows: 4, seg: 7, col: irisCol, glow: 1.25, rig: rig, pivot: piv });
    var d = norm3(dir);
    addSphere(b, { cx: x + d[0] * r * 0.66, cy: y + d[1] * r * 0.66, cz: z + d[2] * r * 0.66, rx: r * 0.58, ry: r * 0.58, rz: r * 0.58, rows: 3, seg: 6, col: [0.006, 0.008, 0.014], glow: 0, rig: rig, pivot: piv });
  }

  /* ---------------------------------------------------------------- materials + GPU animation */
  var ROT_GLSL = [
    "void rotAxis(inout vec3 p, inout vec3 n, vec3 piv, vec3 ax, float ang) {",
    "  float c = cos(ang), s = sin(ang);",
    "  vec3 q = p - piv; q = q * c + cross(ax, q) * s + ax * dot(ax, q) * (1.0 - c); p = piv + q;",
    "  vec3 v = n; n = v * c + cross(ax, v) * s + ax * dot(ax, v) * (1.0 - c);",
    "}",
    ""
  ].join("\n");

  var STD_HEAD_V = "attribute vec4 aRig;\nattribute vec3 aPivot;\nattribute float aGlow;\nuniform float uTime, uSeed, uWalk, uState, uStateT, uJaw, uFlash, uGlow, uAlert, uRim;\nuniform vec3 uRimCol, uFlashCol;\nvarying float vTlGlow;\nvarying float vTlPh;\n" + ROT_GLSL;
  var STD_HEAD_F = "uniform float uTime, uGlow, uFlash, uRim;\nuniform vec3 uRimCol, uFlashCol;\nvarying float vTlGlow;\nvarying float vTlPh;\n";
  var EMISSIVE_PATCH = [
    "#include <emissivemap_fragment>",
    "float tlPulse = 0.74 + 0.26 * sin(uTime * 2.1 + vTlPh * 6.283);",
    "totalEmissiveRadiance += diffuseColor.rgb * vTlGlow * uGlow * tlPulse;",
    "float tlRim = pow(1.0 - clamp(dot(normalize(vNormal), normalize(vViewPosition)), 0.0, 1.0), 2.2);",
    "totalEmissiveRadiance += uRimCol * tlRim * uRim * (0.55 + 0.45 * vTlGlow);",
    "totalEmissiveRadiance += uFlashCol * uFlash;"
  ].join("\n");

  function stdUniforms(o) {
    return {
      uTime: { value: 0 }, uSeed: { value: 0 }, uWalk: { value: 0 }, uState: { value: 0 }, uStateT: { value: 0 },
      uJaw: { value: 0.1 }, uFlash: { value: 0 }, uGlow: { value: o.glow != null ? o.glow : 2.5 }, uAlert: { value: 0 },
      uRim: { value: o.rim != null ? o.rim : 0.5 },
      uRimCol: { value: new THREE.Color(o.rimCol != null ? o.rimCol : 0x66d8ff) },
      uFlashCol: { value: new THREE.Color(1.0, 0.78, 0.45) }
    };
  }

  function makeStdMat(o) {
    if (window.TL_SOFT) {
      /* software-GL tier: keep the deform/rig animation, replace PBR shading with
         baked vertex light + emissive glow + fresnel rim (no lights, no maps). */
      var ms = new THREE.MeshBasicMaterial({
        vertexColors: true, side: THREE.DoubleSide,
        transparent: !!o.transparent, opacity: o.opacity != null ? o.opacity : 1,
        depthWrite: o.depthWrite !== false, fog: true
      });
      if (o.tint != null) ms.color.setHex(o.tint);
      var us = stdUniforms(o);
      ms.userData.u = us;
      ms.userData.u.uJaw.value = 0.1;
      ms.onBeforeCompile = function (sh) {
        var k; for (k in us) sh.uniforms[k] = us[k];
        sh.uniforms.uSunDir = { value: new THREE.Vector3(0.32, 0.86, 0.38).normalize() };
        sh.vertexShader = "uniform vec3 uSunDir;\nvarying vec3 vTlN;\nvarying vec3 vTlV;\nvarying float vTlLit;\n" + STD_HEAD_V + o.deform + "\n" + sh.vertexShader
          .replace("#include <begin_vertex>", "vec3 tlP = position; vec3 tlN = normal; tlDeform(tlP, tlN); vec3 transformed = tlP; vTlGlow = aGlow; vTlPh = aRig.z; vTlN = normalize(normalMatrix * tlN); vec4 tlMv = modelViewMatrix * vec4(tlP, 1.0); vTlV = normalize(-tlMv.xyz); vec3 tlNw = normalize(mat3(modelMatrix) * tlN); vTlLit = 0.70 + 0.55 * max(dot(tlNw, uSunDir), 0.0);");
        sh.fragmentShader = "uniform float uTime, uGlow, uFlash, uRim;\nuniform vec3 uRimCol, uFlashCol;\nvarying float vTlGlow; varying float vTlPh; varying vec3 vTlN; varying vec3 vTlV; varying float vTlLit;\n" +
          sh.fragmentShader.replace("outgoingLight = diffuseColor.rgb;",
            "float tlPulse = 0.74 + 0.26 * sin(uTime * 2.1 + vTlPh * 6.283);\n  float tlRim = pow(1.0 - clamp(dot(normalize(vTlN), normalize(vTlV)), 0.0, 1.0), 2.2);\n  outgoingLight = diffuseColor.rgb * vTlLit + diffuseColor.rgb * vTlGlow * uGlow * tlPulse * 0.5 + uRimCol * tlRim * uRim * (0.55 + 0.45 * vTlGlow) + uFlashCol * uFlash;");
        ms.userData.shader = sh;
      };
      ms.customProgramCacheKey = function () { return "tl-fa-soft-" + o.key; };
      return ms;
    }
    var m = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: o.roughness != null ? o.roughness : 0.46,
      metalness: o.metalness != null ? o.metalness : 0.18,
      side: THREE.DoubleSide,
      transparent: !!o.transparent,
      opacity: o.opacity != null ? o.opacity : 1,
      depthWrite: o.depthWrite !== false,
      normalMap: ML && ML.tex ? ML.tex.normal : null,
      normalScale: new THREE.Vector2(o.normalScale != null ? o.normalScale : 0.55, o.normalScale != null ? o.normalScale : 0.55),
      roughnessMap: ML && ML.tex ? ML.tex.rough : null,
      fog: true
    });
    if (o.tint != null) m.color.setHex(o.tint);
    var u = stdUniforms(o);
    m.userData.u = u;
    m.userData.u.uJaw.value = 0.1;
    var key = o.key;
    m.onBeforeCompile = function (sh) {
      var k; for (k in u) sh.uniforms[k] = u[k];
      sh.vertexShader = STD_HEAD_V + o.deform + "\n" + sh.vertexShader
        .replace("#include <beginnormal_vertex>", "vec3 tlP = position; vec3 tlN = normal; tlDeform(tlP, tlN); vec3 objectNormal = tlN;")
        .replace("#include <begin_vertex>", "vec3 transformed = tlP; vTlGlow = aGlow; vTlPh = aRig.z;");
      sh.fragmentShader = STD_HEAD_F + sh.fragmentShader.replace("#include <emissivemap_fragment>", EMISSIVE_PATCH);
      m.userData.shader = sh;
    };
    m.customProgramCacheKey = function () { return "tl-fa-" + key; };
    return m;
  }

  /* Swarm/school material: each vertex carries its own centre + phase, animated in the shader. */
  function makeSwarmMat(o) {
    if (window.TL_SOFT) {
      var mw = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, fog: true });
      if (o.tint != null) mw.color.setHex(o.tint);
      var uw = {
        uTime: { value: 0 }, uSeed: { value: 0 }, uGlow: { value: o.glow != null ? o.glow : 2.7 }, uRim: { value: o.rim != null ? o.rim : 0.45 },
        uRimCol: { value: new THREE.Color(o.rimCol != null ? o.rimCol : 0x8fffe0) }
      };
      mw.userData.u = uw;
      var headW = "attribute vec4 aRig;\nattribute vec3 aCenter;\nattribute float aPhase;\nattribute float aGlow;\nuniform float uTime, uSeed, uGlow, uRim;\nuniform vec3 uRimCol;\nuniform vec3 uSunDir;\nvarying float vTlGlow;\nvarying float vTlPh;\nvarying vec3 vTlN;\nvarying vec3 vTlV;\nvarying float vTlLit;\n" + ROT_GLSL;
      var fragW = "uniform float uTime, uGlow, uRim;\nuniform vec3 uRimCol;\nvarying float vTlGlow;\nvarying float vTlPh;\nvarying vec3 vTlN;\nvarying vec3 vTlV;\nvarying float vTlLit;\n";
      mw.onBeforeCompile = function (sh) {
        var k; for (k in uw) sh.uniforms[k] = uw[k];
        sh.uniforms.uSunDir = { value: new THREE.Vector3(0.32, 0.86, 0.38).normalize() };
        sh.vertexShader = headW + o.deform + "\n" + sh.vertexShader
          .replace("#include <begin_vertex>", "vec3 tlP = position; vec3 tlN = normal; tlDeform(tlP, tlN); vec3 transformed = tlP; vTlGlow = aGlow; vTlPh = aPhase; vTlN = normalize(normalMatrix * tlN); vec4 tlMv = modelViewMatrix * vec4(tlP, 1.0); vTlV = normalize(-tlMv.xyz); vec3 tlNw = normalize(mat3(modelMatrix) * tlN); vTlLit = 0.72 + 0.52 * max(dot(tlNw, uSunDir), 0.0);");
        sh.fragmentShader = fragW + sh.fragmentShader.replace("outgoingLight = diffuseColor.rgb;",
          "float tlPulse = 0.72 + 0.28 * sin(uTime * 2.4 + vTlPh * 6.283);\n  float tlRim = pow(1.0 - clamp(dot(normalize(vTlN), normalize(vTlV)), 0.0, 1.0), 2.2);\n  outgoingLight = diffuseColor.rgb * vTlLit + diffuseColor.rgb * vTlGlow * uGlow * tlPulse * 0.5 + uRimCol * tlRim * uRim * (0.5 + 0.5 * vTlGlow);");
        mw.userData.shader = sh;
      };
      mw.customProgramCacheKey = function () { return "tl-fa-soft-" + o.key; };
      return mw;
    }
    var m = new THREE.MeshStandardMaterial({
      vertexColors: true, roughness: o.roughness != null ? o.roughness : 0.5, metalness: o.metalness != null ? o.metalness : 0.08,
      side: THREE.DoubleSide, normalMap: ML && ML.tex ? ML.tex.normal : null, normalScale: new THREE.Vector2(0.3, 0.3),
      roughnessMap: ML && ML.tex ? ML.tex.rough : null, fog: true
    });
    if (o.tint != null) m.color.setHex(o.tint);
    var u = {
      uTime: { value: 0 }, uSeed: { value: 0 }, uGlow: { value: o.glow != null ? o.glow : 2.7 }, uRim: { value: o.rim != null ? o.rim : 0.45 },
      uRimCol: { value: new THREE.Color(o.rimCol != null ? o.rimCol : 0x8fffe0) }
    };
    m.userData.u = u;
    var head = "attribute vec4 aRig;\nattribute vec3 aCenter;\nattribute float aPhase;\nattribute float aGlow;\nuniform float uTime, uSeed, uGlow, uRim;\nuniform vec3 uRimCol;\nvarying float vTlGlow;\nvarying float vTlPh;\n" + ROT_GLSL;
    var frag = "uniform float uTime, uGlow, uRim;\nuniform vec3 uRimCol;\nvarying float vTlGlow;\nvarying float vTlPh;\n";
    var patch = [
      "#include <emissivemap_fragment>",
      "float tlPulse = 0.72 + 0.28 * sin(uTime * 2.4 + vTlPh * 6.283);",
      "totalEmissiveRadiance += diffuseColor.rgb * vTlGlow * uGlow * tlPulse;",
      "float tlRim = pow(1.0 - clamp(dot(normalize(vNormal), normalize(vViewPosition)), 0.0, 1.0), 2.2);",
      "totalEmissiveRadiance += uRimCol * tlRim * uRim * (0.5 + 0.5 * vTlGlow);"
    ].join("\n");
    m.onBeforeCompile = function (sh) {
      var k; for (k in u) sh.uniforms[k] = u[k];
      sh.vertexShader = head + o.deform + "\n" + sh.vertexShader
        .replace("#include <beginnormal_vertex>", "vec3 tlP = position; vec3 tlN = normal; tlDeform(tlP, tlN); vec3 objectNormal = tlN;")
        .replace("#include <begin_vertex>", "vec3 transformed = tlP; vTlGlow = aGlow; vTlPh = aPhase;");
      sh.fragmentShader = frag + sh.fragmentShader.replace("#include <emissivemap_fragment>", patch);
      m.userData.shader = sh;
    };
    m.customProgramCacheKey = function () { return "tl-fa-" + o.key; };
    return m;
  }

  /* ---------------------------------------------------------------- species vertex shaders */
  var DEFORM = {};

  DEFORM.gulp_eel = [
    "void tlDeform(inout vec3 p, inout vec3 n) {",
    "  float part = aRig.x; float w = clamp(aRig.y, 0.0, 1.0);",
    "  if (part > 0.5 && part < 1.5) {",
    "    rotAxis(p, n, aPivot, vec3(1.0, 0.0, 0.0), -(0.05 + uJaw * 0.78));",
    "  } else if (part > 1.5 && part < 3.5) {",
    "    float side = part < 2.5 ? -1.0 : 1.0;",
    "    float fl = sin(uTime * (4.2 + uWalk * 2.2) + uSeed + aRig.z * 6.283) * 0.24 + 0.10;",
    "    rotAxis(p, n, aPivot, vec3(0.0, 0.0, 1.0), -side * (0.26 + fl + uWalk * 0.12));",
    "    rotAxis(p, n, aPivot, vec3(1.0, 0.0, 0.0), side * 0.12);",
    "  }",
    "  float amp = mix(0.30, 0.86, uWalk); float k = 0.52; float sp = 3.0 + uWalk * 3.8;",
    "  float ph = uTime * sp - p.z * k + uSeed;",
    "  float ww = pow(w, 1.35);",
    "  float wave = sin(ph) * amp * ww + sin(ph * 0.5 + 1.3) * amp * 0.32 * pow(w, 1.8);",
    "  if (uState > 0.5 && uState < 1.5) { float kt = sin(clamp(uStateT / 0.55, 0.0, 1.0) * 3.14159); wave += kt * 0.48 * ww; p.y += kt * 0.26 * ww; }",
    "  if (uState > 1.5 && uState < 2.5) { float s = sin(clamp(uStateT / 0.42, 0.0, 1.0) * 3.14159); p.z *= 1.0 + 0.10 * s; wave *= 0.55; }",
    "  if (uState > 3.5) { p.y -= 0.22 * sin(uTime * 9.0 + p.z) * ww; wave += sin(uTime * 13.0 + p.z * 2.0 + uSeed) * 0.20 * ww; }",
    "  p.x += wave;",
    "  p.y += sin(ph * 0.7 + uSeed * 1.3) * 0.10 * ww;",
    "  float slope = cos(ph) * amp * ww * (-k);",
    "  float ang = atan(-slope); float ca = cos(ang), sa = sin(ang);",
    "  n = vec3(n.x * ca - n.z * sa, n.y, n.x * sa + n.z * ca);",
    "}"
  ].join("\n");

  DEFORM.ridge_stalker = [
    "void tlDeform(inout vec3 p, inout vec3 n) {",
    "  float part = aRig.x; float w = clamp(aRig.y, 0.0, 1.0);",
    "  float gait = uTime * (3.6 + uWalk * 5.2) + uSeed;",
    "  float stride = 0.46 * uWalk + 0.05;",
    "  float crouchS = (uState > 0.5 && uState < 1.5) ? sin(clamp(uStateT / 0.55, 0.0, 1.0) * 3.14159) : 0.0;",
    "  float lungeS = (uState > 1.5 && uState < 2.5) ? sin(clamp(uStateT / 0.42, 0.0, 1.0) * 3.14159) : 0.0;",
    "  if (part > 0.5 && part < 4.5) {",
    "    float lp = (part < 1.5 || part > 3.5) ? 0.0 : 3.14159;",
    "    float dir = part > 2.5 ? -0.85 : 1.0;",
    "    float sw = sin(gait + lp + uSeed) * stride * dir + crouchS * 0.42;",
    "    rotAxis(p, n, aPivot, vec3(1.0, 0.0, 0.0), sw);",
    "  } else if (part > 4.5 && part < 8.5) {",
    "    float lp = (part < 5.5 || part > 7.5) ? 0.0 : 3.14159;",
    "    float bend = 0.28 + 0.36 * max(0.0, sin(gait + lp + 1.3 + uSeed)) * uWalk + crouchS * 0.38 - lungeS * 0.28;",
    "    rotAxis(p, n, aPivot, vec3(1.0, 0.0, 0.0), bend);",
    "  } else if (part > 8.5 && part < 10.5) {",
    "    float side = part < 9.5 ? -1.0 : 1.0;",
    "    float open = 0.08 + uJaw * 0.58 + 0.07 * sin(uTime * 3.2 + uSeed + side);",
    "    rotAxis(p, n, aPivot, vec3(0.0, 1.0, 0.0), side * open);",
    "    rotAxis(p, n, aPivot, vec3(1.0, 0.0, 0.0), -uJaw * 0.28);",
    "  } else if (part > 10.5) {",
    "    float sway = sin(uTime * (2.6 + uWalk * 2.0) - w * 3.0 + uSeed) * (0.16 + 0.16 * uWalk) * w;",
    "    rotAxis(p, n, aPivot, vec3(0.0, 1.0, 0.0), sway);",
    "    float lift = 0.18 + 0.22 * uWalk + crouchS * 0.55 - lungeS * 0.35;",
    "    rotAxis(p, n, aPivot, vec3(1.0, 0.0, 0.0), -lift * w);",
    "  }",
    "  p.y += -0.30 * crouchS + 0.05 * sin(gait * 2.0) * uWalk + 0.16 * lungeS - (uState > 3.5 ? 0.12 : 0.0);",
    "  if (uState > 1.5 && uState < 2.5) p.z *= 1.0 + 0.14 * lungeS;",
    "  if (uState > 3.5) p.x += sin(uTime * 16.0 + p.y * 3.0) * 0.05;",
    "}"
  ].join("\n");

  DEFORM.brinejaw = [
    "void tlDeform(inout vec3 p, inout vec3 n) {",
    "  float part = aRig.x; float w = clamp(aRig.y, 0.0, 1.0);",
    "  if (part > 0.5 && part < 1.5) {",
    "    rotAxis(p, n, aPivot, vec3(1.0, 0.0, 0.0), -(0.05 + uJaw * 0.60));",
    "  } else if (part > 1.5 && part < 3.5) {",
    "    float side = part < 2.5 ? -1.0 : 1.0;",
    "    float fl = sin(uTime * (2.4 + uWalk * 1.8) + uSeed + side) * 0.18;",
    "    rotAxis(p, n, aPivot, vec3(0.0, 0.0, 1.0), -side * (0.25 + fl));",
    "    rotAxis(p, n, aPivot, vec3(1.0, 0.0, 0.0), side * 0.10);",
    "  } else if (part > 3.5 && part < 4.5) {",
    "    float tw = sin(uTime * (2.2 + uWalk * 2.0) - p.z * 0.28 + uSeed) * (0.16 + 0.12 * uWalk);",
    "    rotAxis(p, n, aPivot, vec3(0.0, 1.0, 0.0), tw * w);",
    "  } else if (part > 4.5 && part < 5.5) {",
    "    float sw = sin(uTime * 1.6 + uSeed) * 0.15 + sin(uTime * 2.7 + uSeed * 2.0) * 0.07;",
    "    rotAxis(p, n, aPivot, vec3(0.0, 0.0, 1.0), sw);",
    "    rotAxis(p, n, aPivot, vec3(1.0, 0.0, 0.0), sin(uTime * 1.2 + uSeed) * 0.08 + 0.05);",
    "  }",
    "  float amp = mix(0.24, 0.62, uWalk); float k = 0.34; float sp = 2.2 + uWalk * 2.8;",
    "  float ph = uTime * sp - p.z * k + uSeed; float ww = pow(w, 1.5);",
    "  float wave = sin(ph) * amp * ww;",
    "  float lunge = (uState > 1.5 && uState < 2.5) ? sin(clamp(uStateT / 0.55, 0.0, 1.0) * 3.14159) : 0.0;",
    "  float wind = (uState > 0.5 && uState < 1.5) ? sin(clamp(uStateT / 0.80, 0.0, 1.0) * 3.14159) : 0.0;",
    "  p.x += wave + wind * 0.30 * ww;",
    "  p.y += sin(ph * 0.6 + uSeed) * 0.12 * ww - wind * 0.22 * ww;",
    "  p.z *= 1.0 + 0.10 * lunge;",
    "  if (uState > 3.5) { p.y -= 0.22 * ww; p.x += sin(uTime * 11.0 + p.z * 1.7) * 0.14 * ww; }",
    "  float slope = cos(ph) * amp * ww * (-k); float ang = atan(-slope); float ca = cos(ang), sa = sin(ang);",
    "  n = vec3(n.x * ca - n.z * sa, n.y, n.x * sa + n.z * ca);",
    "}"
  ].join("\n");

  DEFORM.tideray = [
    "void tlDeform(inout vec3 p, inout vec3 n) {",
    "  float part = aRig.x; float w = clamp(aRig.y, 0.0, 1.0);",
    "  float flapT = uTime * (2.6 + uWalk * 1.7) + uSeed;",
    "  if (part > 0.5 && part < 2.5) {",
    "    float ax = abs(p.x); float ww = pow(w, 1.35); float ph = flapT - ax * 0.82;",
    "    float amp = 0.85 + 0.25 * uWalk;",
    "    p.y += sin(ph) * amp * ww;",
    "    p.z += cos(ph) * 0.30 * ww;",
    "    float sgn = p.x < 0.0 ? -1.0 : 1.0;",
    "    float dwdx = cos(ph) * (-0.82 * sgn) * amp * ww;",
    "    rotAxis(p, n, p, vec3(0.0, 0.0, 1.0), atan(dwdx));",
    "  } else if (part > 2.5 && part < 4.5) {",
    "    float side = part < 3.5 ? -1.0 : 1.0;",
    "    rotAxis(p, n, aPivot, vec3(0.0, 1.0, 0.0), side * (0.14 * sin(uTime * 2.2 + uSeed + side) + 0.06));",
    "    rotAxis(p, n, aPivot, vec3(1.0, 0.0, 0.0), 0.10 * sin(uTime * 1.8 + uSeed * 2.0 + side));",
    "  } else if (part > 4.5) {",
    "    float sw = sin(uTime * (1.8 + uWalk * 1.2) - p.z * 0.55 + uSeed) * (0.16 + 0.14 * w);",
    "    p.x += sw * w; p.y += sin(uTime * 1.2 + p.z * 0.4 + uSeed) * 0.06 * w;",
    "  }",
    "  p.y += sin(uTime * 1.4 + uSeed) * 0.08 * (1.0 - clamp(abs(p.z) / 5.0, 0.0, 1.0));",
    "}"
  ].join("\n");

  DEFORM.bloom_drifter = [
    "void tlDeform(inout vec3 p, inout vec3 n) {",
    "  float part = aRig.x; float w = clamp(aRig.y, 0.0, 1.0);",
    "  float pulse = sin(uTime * 1.55 + uSeed);",
    "  if (part < 1.5 || part > 3.5) {",
    "    float h = clamp(p.y / 5.6, 0.0, 1.0);",
    "    float rad = 1.0 - 0.13 * pulse * (1.0 - 0.30 * h);",
    "    p.x *= rad; p.z *= rad; p.y *= 1.0 + 0.075 * pulse;",
    "  } else {",
    "    float ph = aRig.z * 6.283 + uSeed; float sway = 1.0 + 0.25 * pulse;",
    "    p.x += (sin(uTime * 1.15 + p.y * 0.30 + ph) * 0.85 + sin(uTime * 0.6 + ph * 2.0) * 0.35) * w * sway;",
    "    p.z += (cos(uTime * 0.90 + p.y * 0.26 + ph) * 0.70 + cos(uTime * 0.5 + ph * 1.7) * 0.28) * w * sway;",
    "    p.y += pulse * 0.30 * w;",
    "    if (part < 2.5) p.x += sin(uTime * 1.8 + p.y * 0.9 + ph) * 0.25 * w;",
    "  }",
    "}"
  ].join("\n");

  DEFORM.warden = [
    "void tlDeform(inout vec3 p, inout vec3 n) {",
    "  float part = aRig.x; float w = clamp(aRig.y, 0.0, 1.0);",
    "  if (part > 0.5 && part < 1.5) {",
    "    rotAxis(p, n, aPivot, vec3(1.0, 0.0, 0.0), -(0.05 + uJaw * 0.50 + 0.03 * sin(uTime * 0.8 + uSeed)));",
    "  } else if (part > 1.5 && part < 3.5) {",
    "    float side = part < 2.5 ? -1.0 : 1.0;",
    "    rotAxis(p, n, aPivot, vec3(0.0, 0.0, 1.0), -side * (0.24 + sin(uTime * 1.1 + uSeed + side) * 0.20));",
    "  } else if (part > 3.5 && part < 5.5) {",
    "    float side = part < 4.5 ? -1.0 : 1.0;",
    "    rotAxis(p, n, aPivot, vec3(1.0, 0.0, 0.0), side * 0.14 * sin(uTime * 1.7 + uSeed * 2.0 + side));",
    "    rotAxis(p, n, aPivot, vec3(0.0, 1.0, 0.0), side * 0.12 * sin(uTime * 1.3 + uSeed));",
    "  }",
    "  float ph = uTime * 0.8 - p.z * 0.10 + uSeed; float ww = pow(w, 1.4);",
    "  float wave = sin(ph) * 9.0 * ww + sin(ph * 0.5 + 0.8) * 4.0 * pow(w, 1.8);",
    "  if (uState > 1.5 && uState < 2.5) { float s = sin(clamp(uStateT / 0.27, 0.0, 1.0) * 3.14159); wave *= 0.35; p.z *= 1.0 + 0.04 * s; }",
    "  p.x += wave; p.y += sin(ph * 0.6 + uSeed) * 1.4 * ww;",
    "  float slope = cos(ph) * 9.0 * ww * (-0.10); float ang = atan(-slope); float ca = cos(ang), sa = sin(ang);",
    "  n = vec3(n.x * ca - n.z * sa, n.y, n.x * sa + n.z * ca);",
    "}"
  ].join("\n");

  var SWARM_DEFORM = {};
  SWARM_DEFORM.glowmoth_swarm = [
    "void tlDeform(inout vec3 p, inout vec3 n) {",
    "  float part = aRig.x; float ph = aPhase + uSeed;",
    "  float ang = uTime * (0.52 + 0.12 * sin(ph * 1.7)) + ph * 2.1;",
    "  vec3 c = aCenter;",
    "  c.x += cos(ang) * (1.7 + 0.35 * sin(ph * 2.3)) + sin(uTime * 0.63 + ph * 3.0) * 0.35;",
    "  c.z += sin(ang) * (1.25 + 0.30 * cos(ph * 1.9));",
    "  c.y += sin(uTime * 1.7 + ph * 2.4) * 0.55 + sin(ang * 2.0 + ph) * 0.20;",
    "  float tx = -sin(ang) * (1.7 + 0.35 * sin(ph * 2.3));",
    "  float tz = cos(ang) * (1.25 + 0.30 * cos(ph * 1.9));",
    "  float yaw = atan(-tx, -tz);",
    "  float flap = sin(uTime * 15.0 + ph * 4.0) * 0.62 + 0.14;",
    "  if (part > 0.5 && part < 2.5) {",
    "    float side = part < 1.5 ? -1.0 : 1.0;",
    "    rotAxis(p, n, vec3(0.0, 0.02, -0.1), vec3(0.0, 0.0, 1.0), side * flap);",
    "  } else if (part > 2.5 && part < 4.5) {",
    "    float side = part < 3.5 ? -1.0 : 1.0;",
    "    rotAxis(p, n, vec3(0.0, 0.0, 0.14), vec3(0.0, 0.0, 1.0), side * (flap * 0.8 + 0.16));",
    "  }",
    "  p.y += sin(uTime * 3.0 + ph * 2.0) * 0.05;",
    "  float cy = cos(yaw), sy = sin(yaw);",
    "  p = vec3(p.x * cy + p.z * sy, p.y, -p.x * sy + p.z * cy) + c;",
    "  n = vec3(n.x * cy + n.z * sy, n.y, -n.x * sy + n.z * cy);",
    "}"
  ].join("\n");

  SWARM_DEFORM.school = [
    "void tlDeform(inout vec3 p, inout vec3 n) {",
    "  float part = aRig.x; float orb = aRig.y; float ph = aPhase + uSeed;",
    "  float dir = (fract(ph * 3.7) > 0.5) ? 1.0 : -1.0;",
    "  float ang = uTime * (0.34 + 0.10 * fract(ph * 5.3)) * dir + ph * 6.283;",
    "  vec3 c = aCenter;",
    "  c.x += cos(ang) * orb; c.z += sin(ang) * orb;",
    "  c.y += sin(uTime * 0.8 + ph * 11.0) * 0.75;",
    "  float tx = -sin(ang) * orb * dir, tz = cos(ang) * orb * dir;",
    "  float yaw = atan(-tx, -tz);",
    "  float wag = sin(uTime * (8.5 + 2.0 * fract(ph * 2.1)) + ph * 17.0 + p.z * 4.5);",
    "  p.x += wag * 0.11 * (0.55 - p.z * 0.55) + wag * 0.16 * part;",
    "  p.y += sin(uTime * 2.0 + ph * 9.0) * 0.02;",
    "  float cy = cos(yaw), sy = sin(yaw);",
    "  p = vec3(p.x * cy + p.z * sy, p.y, -p.x * sy + p.z * cy) + c;",
    "  n = vec3(n.x * cy + n.z * sy, n.y, -n.x * sy + n.z * cy);",
    "}"
  ].join("\n");

  /* ---------------------------------------------------------------- geometry builders */
  function eased(a, b, x) { var t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }

  /* ================================================================ Gulp Eel */
  var EEL = {
    back: hex("#173a3c"), mid: hex("#2b6b62"), belly: hex("#b9d6b4"), stripe: hex("#0e292d"),
    glow: hex("#6fffe0"), fin: hex("#2a716c"), finEdge: hex("#8affdf"), eye: hex("#ffc85a"),
    teeth: hex("#f3ecd8"), mouth: hex("#5a2638"), rim: hex("#7a3a46")
  };
  function eelRadius(z) {
    var u = clamp((z + 10.6) / 24.2, 0, 1);
    var r = 1.52 * (0.90 + 0.12 * Math.sin(u * Math.PI));
    r *= 1 - eased(0.58, 1, u) * 0.94;
    r *= 1 - eased(0, 0.08, u) * 0.10;
    return r;
  }
  function eelColor(z, th, back, mid, belly, bandK, glowK) {
    var s = Math.sin(th), bellyK = eased(-0.15, -0.85, s);
    var c = mixc(back, mid, 0.40 + 0.25 * Math.sin(z * 0.42 + 0.5));
    c = mixc(c, belly, bellyK * 0.92);
    var band = eased(0.45, 0.85, 0.5 + 0.5 * Math.sin(z * 1.35 + 0.6));
    c = mixc(c, bandK, band * 0.42 * (1 - bellyK));
    var side = Math.pow(Math.abs(Math.cos(th)), 7) * (z > -9.2 && z < 12.3 ? 1 : 0) * (1 - eased(10.8, 13.2, z));
    c = mixc(c, glowK, side * 0.85);
    var g = side * 0.95;
    var spot = Math.pow(Math.max(0, Math.sin(z * 1.25 + 0.6)), 10) * eased(0.35, 0.9, s) * (z > -7.5 && z < 11.5 ? 1 : 0);
    c = mixc(c, glowK, spot * 0.75); g = Math.max(g, spot * 0.85);
    return { c: c, g: g };
  }
  function buildEel() {
    var b = new Builder(), i, k;
    var rings = [];
    for (i = 0; i < 22; i++) {
      var z = lerp(-10.6, 13.6, i / 21), r = eelRadius(z);
      rings.push({ z: z, cy: 0.07 * Math.sin((i / 21) * Math.PI * 2) * 0.5, rx: r, ry: r * 0.90 });
    }
    function eelRig(t, th, x, y, z) { return [0, eased(-8.5, 13.6, z), 0, 0]; }
    addLoft(b, { rings: rings, seg: 16, uRep: 3, vRep: 9, rig: eelRig, color: function (t, th, x, y, z) { return eelColor(z, th, EEL.back, EEL.mid, EEL.belly, EEL.stripe, EEL.glow); } });

    /* upper head */
    var hs = [[-14.7, 0.18, 0.15, -0.05], [-14.25, 0.42, 0.30, 0.0], [-13.65, 0.74, 0.48, 0.05], [-12.95, 1.00, 0.64, 0.10], [-12.15, 1.20, 0.76, 0.14], [-11.35, 1.36, 0.84, 0.18], [-10.25, 1.50, 0.92, 0.20]];
    addLoft(b, { rings: hs.map(function (a) { return { z: a[0], rx: a[1], ry: a[2], cy: a[3] }; }), seg: 14, uRep: 2, vRep: 5, capStart: true, rig: function () { return [0, 0, 0, 0]; },
      color: function (t, th, x, y, z) {
        var r = eelColor(Math.max(z, -10.9), th, EEL.back, EEL.mid, EEL.belly, EEL.stripe, EEL.glow);
        var brow = eased(0.2, 0.8, Math.sin(th)) * eased(-0.95, -0.45, Math.sin(th));
        r.c = mixc(r.c, EEL.stripe, brow * 0.45);
        return r;
      } });

    /* lower jaw (part 1) */
    var js = [[-14.25, 0.14, 0.10, -0.32], [-13.85, 0.38, 0.20, -0.42], [-13.25, 0.68, 0.30, -0.50], [-12.55, 0.90, 0.38, -0.56], [-11.75, 1.08, 0.45, -0.58], [-10.40, 1.20, 0.50, -0.52]];
    addLoft(b, { rings: js.map(function (a) { return { z: a[0], rx: a[1], ry: a[2], cy: a[3] }; }), seg: 12, uRep: 2, vRep: 4, capStart: true, capEnd: true, pivot: [0, -0.35, -10.5], rig: function () { return [1, 0, 0, 0]; },
      color: function (t, th) {
        var s = Math.sin(th);
        var inner = eased(0.15, 0.85, s);
        var c = mixc(EEL.belly, EEL.rim, 0.45 + 0.2 * Math.sin(t * 6));
        c = mixc(c, EEL.mouth, inner * 0.82);
        return { c: c, g: inner * 0.10 };
      } });

    /* fangs */
    for (i = 0; i < 6; i++) for (k = -1; k <= 1; k += 2) {
      var tz = -14.0 + i * 0.60, tx = k * (0.20 + i * 0.12), ty = -0.42 - i * 0.025, tl = 0.55 + (i === 0 ? 0.30 : 0.12 * Math.sin(i * 1.7));
      addSpike(b, { p0: [tx, ty, tz], p1: [tx + k * 0.05, ty - tl, tz - 0.10], r0: 0.11, seg: 5, cap: true, col: EEL.teeth, colTip: [0.96, 0.97, 0.9], rig: [0, 0, 0, 0], pivot: PIV0 });
      var ljBaseY = -0.30 - (i === 0 ? 0.05 : 0.04 * Math.cos(i));
      addSpike(b, { p0: [tx * 0.9, ljBaseY, tz + 0.12], p1: [tx * 0.9 + k * 0.04, ljBaseY + 0.42 + 0.12 * Math.sin(i * 1.2), tz + 0.12], r0: 0.09, seg: 5, cap: true, col: EEL.teeth, colTip: [0.96, 0.97, 0.9], rig: [1, 0, 0, 0], pivot: [0, -0.35, -10.5] });
    }

    /* eyes + brow horns */
    for (k = -1; k <= 1; k += 2) {
      addEye(b, k * 0.80, 0.52, -12.0, 0.33, [k * 0.55, 0.05, -0.83], EEL.eye, [0, 0, 0, 0], PIV0);
      addSpike(b, { p0: [k * 0.82, 0.72, -11.5], p1: [k * 1.18, 1.10, -12.25], r0: 0.24, seg: 5, cap: true, col: EEL.back, colTip: EEL.fin, rig: [0, 0, 0, 0], pivot: PIV0 });
    }

    /* dorsal fin */
    addSurface(b, { nu: 14, nv: 2, fn: function (u, v) {
      var z = lerp(-6.8, 11.6, u), r = eelRadius(z), h = (0.62 + 0.48 * Math.sin(Math.PI * u)) * (0.72 + 0.28 * Math.sin(z * 2.2));
      var g = v > 0.55 ? 0.25 + 0.4 * Math.max(0, Math.sin(z * 2.2)) : 0.04;
      return { x: 0.07 * Math.sin(z * 0.9 + v * 2.0), y: r * 0.82 + v * h, z: z, c: mixc(EEL.fin, EEL.finEdge, v * v * 0.7), g: g, rig: [0, eased(-8.5, 13.6, z), 0, 0] };
    } });

    /* pectoral fins (parts 2 / 3) */
    for (k = -1; k <= 1; k += 2) {
      var part = k < 0 ? 2 : 3;
      addSurface(b, { nu: 6, nv: 3, fn: (function (side, pt) { return function (u, v) {
        var x = side * (1.05 + u * 2.95 + 0.22 * Math.sin(v * Math.PI) * u);
        var zc = lerp(-8.8, -5.1, u), chord = lerp(2.0, 1.0, u), z = zc + (v - 0.5) * chord;
        var y = lerp(-0.10, -0.92, u) - 0.38 * Math.sin(v * Math.PI) * u + 0.17 * Math.sin(u * Math.PI) * Math.sin(v * Math.PI);
        var edge = Math.pow(Math.abs(v - 0.5) * 2, 2.2);
        var c = mixc(EEL.fin, EEL.finEdge, edge * 0.55 + u * 0.28);
        var g = edge * 0.5 + (v > 0.42 && v < 0.58 ? 0.35 : 0);
        return { x: x, y: y, z: z, c: c, g: g, rig: [pt, u, side * 0.5 + 0.5, 0], piv: [side * 1.05, -0.10, -8.8] };
      }; })(k, part) });
    }

    /* tail fin */
    addSurface(b, { nu: 5, nv: 4, fn: function (u, v) {
      var z = lerp(12.1, 15.2, u), hh = lerp(0.26, 1.35, Math.pow(u, 0.7)), vy = (v * 2 - 1);
      var edge = Math.pow(Math.abs(vy), 1.6);
      return { x: 0.09 * Math.sin(vy * Math.PI * 0.5) * u, y: vy * hh, z: z + 0.35 * Math.abs(vy) * u, c: mixc(EEL.fin, EEL.finEdge, 0.25 + edge * 0.6), g: 0.12 + edge * 0.5, rig: [0, 1, 0, 0] };
    } });

    /* glowing dorsal nodes */
    for (i = 0; i < 7; i++) {
      var nz = -6.2 + i * 2.45, nr = eelRadius(nz);
      addSphere(b, { cx: 0, cy: nr * 0.86 + 0.10, cz: nz, rx: 0.18, ry: 0.13, rz: 0.24, rows: 3, seg: 6, col: EEL.glow, glow: 1.2, rig: [0, eased(-8.5, 13.6, nz), 0, 0], pivot: PIV0 });
    }
    return b.build();
  }

  /* ================================================================ Reef Stalker */
  var STK = {
    back: hex("#2a2440"), mid: hex("#463c66"), hi: hex("#7a68ad"), pale: hex("#b9aee0"), belly: hex("#9a90b5"),
    dark: hex("#1c1730"), glow: hex("#7be9ff"), eye: hex("#ff9a3a"), claw: hex("#e9dfd2"), rimCol: hex("#a58cff")
  };
  function stalkerBodyTop(z) { return 0.95 + 0.16 * Math.sin(clamp((z + 4.6) / 8.4, 0, 1) * Math.PI); }
  function buildStalker() {
    var b = new Builder(), i, k;
    /* carapace body */
    var rings = [];
    for (i = 0; i < 16; i++) {
      var u = i / 15, z = lerp(-4.7, 3.8, u);
      var bulge = 1 + 0.055 * Math.sin(u * 6 * Math.PI + 0.4);
      var rx = (1.22 + 0.30 * Math.sin(u * Math.PI) - eased(0.72, 1, u) * 0.52) * bulge;
      var ry = (0.86 + 0.20 * Math.sin(u * Math.PI) - eased(0.74, 1, u) * 0.36) * bulge;
      rings.push({ z: z, rx: rx, ry: ry, cy: 0.16 + 0.08 * Math.sin(u * Math.PI) });
    }
    addLoft(b, { rings: rings, seg: 16, uRep: 2, vRep: 6, rig: function () { return [0, 0, 0, 0]; },
      color: function (t, th, x, y, z) {
        var s = Math.sin(th), bellyK = eased(-0.1, -0.85, s), topK = eased(0.15, 0.9, s);
        var plate = eased(0.38, 0.78, 0.5 + 0.5 * Math.sin(z * 2.35 + 0.5));
        var c = mixc(STK.back, STK.mid, plate * 0.75 + topK * 0.15);
        c = mixc(c, STK.hi, topK * plate * 0.45);
        c = mixc(c, STK.belly, bellyK * 0.9);
        var ridge = Math.pow(topK, 3) * Math.pow(Math.abs(Math.cos(th)), 5) * eased(-4.5, 3.2, z);
        c = mixc(c, STK.pale, ridge * 0.55);
        var side = Math.pow(Math.abs(Math.cos(th)), 7) * (z > -3.6 && z < 3.0 ? 1 : 0);
        c = mixc(c, STK.glow, side * (0.55 + 0.35 * Math.sin(z * 2.6)));
        return { c: c, g: Math.max(0, side * (0.65 + 0.35 * Math.sin(z * 2.6))) };
      } });

    /* head shield */
    var hs = [[-5.85, 0.42, 0.34, 0.20], [-5.45, 0.86, 0.56, 0.22], [-5.0, 1.16, 0.74, 0.24], [-4.45, 1.34, 0.86, 0.22]];
    addLoft(b, { rings: hs.map(function (a) { return { z: a[0], rx: a[1], ry: a[2], cy: a[3] }; }), seg: 14, uRep: 2, vRep: 4, capStart: true, rig: function () { return [0, 0, 0, 0]; },
      color: function (t, th, x, y, z) {
        var s = Math.sin(th), brow = eased(0.15, 0.85, s);
        var c = mixc(STK.back, STK.mid, 0.35 + brow * 0.45);
        c = mixc(c, STK.hi, brow * 0.35 * eased(-5.4, -4.7, z));
        c = mixc(c, STK.belly, eased(-0.2, -0.9, s) * 0.7);
        return { c: c, g: 0.04 };
      } });
    /* brow horns + eyes */
    for (k = -1; k <= 1; k += 2) {
      addSpike(b, { p0: [k * 0.55, 0.74, -5.05], p1: [k * 0.98, 1.30, -6.05], r0: 0.22, seg: 5, cap: true, col: STK.hi, colTip: STK.pale, glow: 0.05, glowTip: 0.3, rig: [0, 0, 0, 0], pivot: PIV0 });
      addEye(b, k * 0.62, 0.52, -5.18, 0.245, [k * 0.5, 0.05, -0.86], STK.eye, [0, 0, 0, 0], PIV0);
    }
    /* mandibles (parts 9 / 10) */
    for (k = -1; k <= 1; k += 2) {
      var mpart = k < 0 ? 9 : 10, piv = [k * 0.58, -0.15, -4.9];
      var mp = [[k * 0.55, -0.15, -4.85], [k * 0.96, -0.12, -5.35], [k * 0.70, -0.04, -5.92], [k * 0.26, 0.06, -6.18]];
      addTube(b, { pts: mp, radii: [0.27, 0.23, 0.13, 0.035], seg: 6, pivot: piv, capEnd: true,
        rig: function (t) { return [mpart, t, k * 0.5 + 0.5, 0]; },
        color: function (t) { var c = mixc(STK.dark, STK.hi, 0.25 + t * 0.35); c = mixc(c, STK.claw, eased(0.62, 1, t) * 0.85); return { c: c, g: 0.04 + eased(0.6, 1, t) * 0.18 }; } });
      addSpike(b, { p0: [k * 0.98, -0.12, -5.35], p1: [k * 0.55, -0.32, -5.62], r0: 0.10, seg: 4, col: STK.claw, glow: 0.1, rig: [mpart, 0.5, 0, 0], pivot: piv });
    }

    /* dorsal spine ridge */
    for (i = 0; i < 6; i++) {
      var sz = -3.35 + i * 0.98, top = stalkerBodyTop(sz), hh = 0.72 + 0.24 * Math.sin((i / 5) * Math.PI);
      addSpike(b, { p0: [0, top - 0.18, sz], p1: [0, top + hh, sz + 0.42], r0: 0.24, seg: 5, cap: true, col: STK.mid, colTip: mixc(STK.pale, STK.glow, 0.45), glow: 0.05, glowTip: 0.7, rig: [0, 0, 0, 0], pivot: PIV0 });
    }

    /* four two-segment legs */
    var hipDefs = [
      { up: 1, lo: 5, hip: [-1.05, -0.10, -2.30], knee: [-2.15, -1.15, -2.65], foot: [-2.28, -2.25, -2.05], side: -1 },
      { up: 2, lo: 6, hip: [1.05, -0.10, -2.30], knee: [2.15, -1.15, -2.65], foot: [2.28, -2.25, -2.05], side: 1 },
      { up: 3, lo: 7, hip: [-0.95, -0.10, 1.40], knee: [-2.05, -1.15, 1.85], foot: [-2.18, -2.25, 1.15], side: -1 },
      { up: 4, lo: 8, hip: [0.95, -0.10, 1.40], knee: [2.05, -1.15, 1.85], foot: [2.18, -2.25, 1.15], side: 1 }
    ];
    for (i = 0; i < hipDefs.length; i++) {
      var L = hipDefs[i], ph = (i === 0 || i === 3) ? 0 : 0.5;
      addTube(b, { pts: [L.hip, [(L.hip[0] + L.knee[0]) * 0.5, (L.hip[1] + L.knee[1]) * 0.5 + 0.14, (L.hip[2] + L.knee[2]) * 0.5], L.knee], radii: [0.34, 0.30, 0.22], seg: 6, pivot: L.hip, capStart: true,
        rig: function (t) { return [L.up, t, ph, 0]; },
        color: function (t, th) { var s = Math.sin(th); var c = mixc(STK.mid, STK.back, 0.4 + 0.3 * (1 - s)); c = mixc(c, STK.pale, eased(0.25, 0.8, t) * 0.3); return { c: c, g: 0.04 }; } });
      addSpike(b, { p0: L.knee, p1: [L.knee[0] + L.side * 0.22, L.knee[1] + 0.58, L.knee[2] - 0.12], r0: 0.16, seg: 4, col: STK.hi, colTip: STK.pale, glow: 0.15, rig: [L.up, 1, ph, 0], pivot: L.hip });
      addTube(b, { pts: [L.knee, [(L.knee[0] + L.foot[0]) * 0.5, (L.knee[1] + L.foot[1]) * 0.5, (L.knee[2] + L.foot[2]) * 0.5 + 0.12], L.foot], radii: [0.22, 0.14, 0.055], seg: 6, pivot: L.knee, capEnd: true,
        rig: function (t) { return [L.lo, t, ph, 0]; },
        color: function (t) { var c = mixc(STK.back, STK.dark, 0.4 + t * 0.2); c = mixc(c, STK.claw, eased(0.72, 1, t) * 0.8); return { c: c, g: 0.03 }; } });
      addSpike(b, { p0: L.foot, p1: [L.foot[0] + L.side * 0.34, L.foot[1] - 0.08, L.foot[2] - 0.55], r0: 0.11, seg: 4, col: STK.claw, rig: [L.lo, 1, ph, 0], pivot: L.knee });
    }

    /* armoured tail + stinger (part 11) */
    var tpiv = [0, 0.20, 3.30];
    addTube(b, { pts: [[0, 0.20, 3.25], [0, 0.64, 4.48], [0, 1.32, 5.68], [0, 2.22, 6.58], [0, 3.02, 6.92]], radii: [0.76, 0.63, 0.49, 0.33, 0.16], seg: 8, pivot: tpiv, capStart: true,
      rig: function (t) { return [11, t, 0, 0]; },
      color: function (t, th, x, y, z) {
        var s = Math.sin(th), topK = eased(0.1, 0.9, s);
        var c = mixc(STK.back, STK.mid, 0.35 + 0.45 * topK);
        c = mixc(c, STK.hi, topK * eased(0.25, 0.9, t) * 0.45);
        c = mixc(c, STK.belly, eased(-0.2, -0.9, s) * 0.55);
        var band = eased(0.55, 0.85, 0.5 + 0.5 * Math.sin(z * 3.0));
        c = mixc(c, STK.dark, band * 0.28);
        return { c: c, g: topK * 0.10 + 0.15 * Math.sin(t * 9.0) * 0.5 };
      } });
    addSpike(b, { p0: [0, 3.02, 6.92], p1: [0, 2.66, 8.18], r0: 0.19, seg: 5, cap: true, col: STK.pale, colTip: mixc(STK.glow, STK.claw, 0.5), glow: 0.25, glowTip: 1.0, rig: [11, 1, 0, 0], pivot: tpiv });
    return b.build();
  }

  /* ================================================================ Brinejaw */
  var BRJ = {
    back: hex("#142636"), mid: hex("#28475c"), belly: hex("#9fb9c1"), navy: hex("#0d1b29"),
    armor: hex("#875a3b"), armorHi: hex("#c98d5a"), glow: hex("#74f2ff"), lure: hex("#8affd8"),
    eye: hex("#ff5a3c"), teeth: hex("#f3ecd9"), mouth: hex("#3b1c26"), fin: hex("#1c374e"), finEdge: hex("#7fe4f2")
  };
  function brineRadius(z) {
    var u = clamp((z + 8.0) / 17.0, 0, 1);
    var rx = 2.15 + 0.45 * Math.sin(u * Math.PI) - eased(0.62, 1, u) * 2.02;
    return { rx: Math.max(0.16, rx), ry: Math.max(0.15, Math.max(0.16, rx) * 0.95) };
  }
  function brineColor(z, th) {
    var s = Math.sin(th), bellyK = eased(-0.05, -0.82, s), topK = eased(0.1, 0.85, s);
    var c = mixc(BRJ.back, BRJ.mid, 0.35 + 0.25 * Math.sin(z * 0.35 + 0.8) + topK * 0.2);
    c = mixc(c, BRJ.belly, bellyK * 0.9);
    var plate = eased(0.52, 0.82, 0.5 + 0.5 * Math.sin(z * 1.72 - 0.45));
    c = mixc(c, BRJ.armor, topK * plate * 0.55);
    c = mixc(c, BRJ.armorHi, Math.pow(topK, 3) * plate * 0.35);
    var side = Math.pow(Math.abs(Math.cos(th)), 7) * (z > -6.8 && z < 8.2 ? 1 : 0) * (1 - eased(7.0, 8.8, z));
    c = mixc(c, BRJ.glow, side * (0.55 + 0.30 * Math.sin(z * 1.9)));
    var g = Math.max(0, side * (0.65 + 0.30 * Math.sin(z * 1.9)));
    var gill = z > -6.9 && z < -4.4 ? Math.pow(Math.max(0, Math.sin((z + 6.9) * 4.9)), 10) * side : 0;
    c = mixc(c, BRJ.glow, gill * 0.9); g = Math.max(g, gill * 1.05);
    return { c: c, g: g };
  }
  function buildBrinejaw() {
    var b = new Builder(), i, k;
    var rings = [];
    for (i = 0; i < 19; i++) {
      var z = lerp(-8.0, 9.0, i / 18), r = brineRadius(z);
      rings.push({ z: z, rx: r.rx, ry: r.ry, cy: 0.06 * Math.sin((i / 18) * Math.PI) });
    }
    function bodyRig(t, th, x, y, z) { return [0, eased(-4.5, 9.0, z), 0, 0]; }
    addLoft(b, { rings: rings, seg: 16, uRep: 3, vRep: 8, rig: bodyRig, color: function (t, th, x, y, z) { return brineColor(z, th); } });

    /* upper skull */
    var hs = [[-12.6, 0.50, 0.42, 0.05], [-12.1, 0.92, 0.76, 0.12], [-11.4, 1.42, 1.18, 0.18], [-10.6, 1.84, 1.52, 0.22], [-9.7, 2.12, 1.76, 0.25], [-8.7, 2.28, 1.90, 0.27], [-7.8, 2.32, 1.98, 0.28]];
    addLoft(b, { rings: hs.map(function (a) { return { z: a[0], rx: a[1], ry: a[2], cy: a[3] }; }), seg: 16, uRep: 2, vRep: 5, capStart: true, rig: function () { return [0, 0, 0, 0]; },
      color: function (t, th, x, y, z) {
        var s = Math.sin(th), topK = eased(-0.1, 0.8, s), bellyK = eased(-0.1, -0.8, s);
        var c = mixc(BRJ.navy, BRJ.mid, 0.35 + topK * 0.35);
        c = mixc(c, BRJ.armor, topK * eased(-12.2, -10.4, z) * 0.45);
        c = mixc(c, BRJ.armorHi, Math.pow(topK, 4) * 0.28);
        c = mixc(c, BRJ.belly, bellyK * 0.65);
        var edge = Math.pow(Math.abs(Math.cos(th)), 8) * eased(-11.8, -9.8, z);
        c = mixc(c, BRJ.glow, edge * 0.4);
        return { c: c, g: edge * 0.45 };
      } });

    /* lower jaw (part 1) */
    var jpiv = [0, -1.0, -7.9];
    var js = [[-12.35, 0.36, 0.14, -0.34], [-11.95, 0.72, 0.26, -0.46], [-11.35, 1.12, 0.42, -0.60], [-10.6, 1.52, 0.58, -0.74], [-9.7, 1.86, 0.72, -0.88], [-8.7, 2.08, 0.82, -1.02], [-7.9, 2.08, 0.86, -1.10]];
    addLoft(b, { rings: js.map(function (a) { return { z: a[0], rx: a[1], ry: a[2], cy: a[3] }; }), seg: 14, uRep: 2, vRep: 4, capStart: true, capEnd: true, pivot: jpiv, rig: function () { return [1, 0, 0, 0]; },
      color: function (t, th, x, y, z) {
        var s = Math.sin(th), inner = eased(0.05, 0.8, s), outer = eased(-0.2, -0.85, s);
        var c = mixc(BRJ.armor, BRJ.mid, 0.35 + 0.25 * Math.sin(t * 6));
        c = mixc(c, BRJ.belly, outer * 0.55);
        c = mixc(c, BRJ.mouth, inner * 0.88);
        c = mixc(c, BRJ.armorHi, (1 - outer) * (1 - inner) * 0.3);
        return { c: c, g: inner * 0.12 };
      } });

    /* fangs */
    for (i = 0; i < 5; i++) for (k = -1; k <= 1; k += 2) {
      var tz = -12.05 + i * 0.60, tx = k * (0.22 + i * 0.27), uy = -0.42 - i * 0.045;
      var lenU = 0.72 + (i === 0 ? 0.4 : 0.18 * Math.sin(i * 1.6 + 0.4));
      addSpike(b, { p0: [tx, uy, tz], p1: [tx + k * 0.08, uy - lenU, tz - 0.12], r0: 0.15, seg: 5, cap: true, col: BRJ.teeth, colTip: [0.97, 0.97, 0.9], rig: [0, 0, 0, 0], pivot: PIV0 });
      var ly = -0.34 - i * 0.035;
      addSpike(b, { p0: [tx * 0.88, ly, tz + 0.15], p1: [tx * 0.88 + k * 0.07, ly + lenU * 0.82, tz + 0.15], r0: 0.13, seg: 5, cap: true, col: BRJ.teeth, colTip: [0.97, 0.97, 0.9], rig: [1, 0, 0, 0], pivot: jpiv });
    }

    /* eyes + heavy brow horns */
    for (k = -1; k <= 1; k += 2) {
      addEye(b, k * 1.52, 0.92, -10.45, 0.33, [k * 0.52, 0.12, -0.85], BRJ.eye, [0, 0, 0, 0], PIV0);
      addSpike(b, { p0: [k * 1.42, 1.52, -9.85], p1: [k * 2.18, 2.22, -11.05], r0: 0.36, seg: 5, cap: true, col: BRJ.armor, colTip: BRJ.armorHi, glow: 0.04, glowTip: 0.3, rig: [0, 0, 0, 0], pivot: PIV0 });
    }

    /* glowing angler lure (part 5) */
    var lpiv = [0, 2.0, -9.6];
    addTube(b, { pts: [[0, 2.0, -9.6], [0.28, 3.55, -10.6], [0.05, 4.80, -12.5], [-0.24, 4.55, -14.2]], radii: [0.20, 0.14, 0.09, 0.05], seg: 6, pivot: lpiv,
      rig: function (t) { return [5, t, 0, 0]; },
      color: function (t) { var c = mixc(BRJ.navy, BRJ.armorHi, 0.25 + 0.35 * t); c = mixc(c, BRJ.lure, Math.pow(t, 5) * 0.7); return { c: c, g: Math.pow(t, 6) * 0.9 }; } });
    addSphere(b, { cx: -0.24, cy: 4.52, cz: -14.35, rx: 0.63, ry: 0.63, rz: 0.63, rows: 5, seg: 8, col: BRJ.lure, glow: 1.55, rig: [5, 1, 0, 0], pivot: lpiv });
    for (i = 0; i < 3; i++) {
      var la = i / 3 * TAU + 0.5;
      addTube(b, { pts: [[-0.24 + Math.cos(la) * 0.18, 4.25, -14.35 + Math.sin(la) * 0.18], [-0.24 + Math.cos(la) * 0.42, 3.35, -14.25 + Math.sin(la) * 0.42], [-0.24 + Math.cos(la) * 0.30, 2.55, -14.05 + Math.sin(la) * 0.30]], radii: [0.055, 0.035, 0.012], seg: 4, pivot: lpiv, rig: function () { return [5, 1, 0, 0]; }, col: mixc(BRJ.lure, BRJ.glow, 0.4), glow: 0.95 });
    }

    /* pectoral fins (parts 2 / 3) */
    for (k = -1; k <= 1; k += 2) {
      var fp = k < 0 ? 2 : 3;
      addSurface(b, { nu: 5, nv: 3, fn: (function (side, pt) { return function (u, v) {
        var x = side * (2.05 + u * 3.65 + 0.20 * Math.sin(v * Math.PI) * u);
        var zc = lerp(-6.2, -2.0, u), chord = lerp(2.4, 1.0, u), z = zc + (v - 0.5) * chord;
        var y = lerp(-0.80, -1.72, u) - 0.42 * Math.sin(v * Math.PI) * u + 0.18 * Math.sin(u * Math.PI) * Math.sin(v * Math.PI);
        var edge = Math.pow(Math.abs(v - 0.5) * 2, 2.0);
        var c = mixc(BRJ.fin, BRJ.mid, 0.35 + 0.25 * v); c = mixc(c, BRJ.armorHi, edge * 0.35 * u); c = mixc(c, BRJ.finEdge, edge * 0.25 + u * 0.15);
        var g = edge * 0.35 + (v > 0.44 && v < 0.56 ? 0.35 : 0) + u * 0.18;
        return { x: x, y: y, z: z, c: c, g: g, rig: [pt, u, side * 0.5 + 0.5, 0], piv: [side * 2.05, -0.80, -6.2] };
      }; })(k, fp) });
    }

    /* dorsal sail */
    addSurface(b, { nu: 12, nv: 2, fn: function (u, v) {
      var z = lerp(-5.6, 5.6, u), r = brineRadius(Math.min(z, 4.2)), h = (0.95 + 0.62 * Math.sin(Math.PI * u)) * (0.74 + 0.26 * Math.sin(z * 1.9));
      var edge = v * v;
      return { x: 0.08 * Math.sin(z * 0.8 + v * 2.2), y: r.ry * 0.86 + v * h, z: z, c: mixc(BRJ.fin, BRJ.finEdge, edge * 0.65), g: 0.06 + edge * 0.55, rig: [0, eased(-4.5, 9.0, z), 0, 0] };
    } });

    /* tail fin (part 4) */
    var tpiv = [0, 0, 8.2];
    addSurface(b, { nu: 5, nv: 4, fn: function (u, v) {
      var z = lerp(8.3, 13.1, u), hh = lerp(0.45, 2.85, Math.pow(u, 0.72)), vy = v * 2 - 1;
      var edge = Math.pow(Math.abs(vy), 1.5);
      var c = mixc(BRJ.fin, BRJ.mid, 0.25 + 0.25 * edge); c = mixc(c, BRJ.finEdge, edge * 0.45 * u + 0.12);
      return { x: 0.12 * Math.sin(vy * Math.PI * 0.5) * u, y: vy * hh, z: z + 0.5 * Math.abs(vy) * u, c: c, g: 0.1 + edge * 0.5 + u * 0.18, rig: [4, 1, 0, 0], piv: tpiv };
    } });

    /* glowing flank nodes */
    for (i = 0; i < 6; i++) for (k = -1; k <= 1; k += 2) {
      var nz = -3.6 + i * 2.2, nr = brineRadius(nz);
      addSphere(b, { cx: k * nr.rx * 0.93, cy: 0.25 - i * 0.03, cz: nz, rx: 0.16, ry: 0.16, rz: 0.26, rows: 3, seg: 6, col: BRJ.glow, glow: 1.15, rig: [0, eased(-4.5, 9.0, nz), 0, 0], pivot: PIV0 });
    }
    return b.build();
  }

  /* ================================================================ Tideray */
  var RAY = {
    back: hex("#174769"), mid: hex("#2b7da2"), hi: hex("#7fd4e8"), belly: hex("#e2f4f5"), pale: hex("#bfe9ee"),
    glow: hex("#7fffe6"), eye: hex("#6fe0ff"), tip: hex("#bff8ef"), rimCol: hex("#6fe8ff")
  };
  function rayBody(z) {
    var u = clamp((z + 4.8) / 9.7, 0, 1), env = Math.sin(Math.pow(u, 0.85) * Math.PI);
    var rx = 0.82 + 1.08 * env; if (u > 0.70) rx *= 1 - eased(0.70, 1, u) * 0.74;
    var ry = 0.30 + 0.34 * env; if (u > 0.70) ry *= 1 - eased(0.70, 1, u) * 0.55;
    return { rx: Math.max(0.3, rx), ry: Math.max(0.16, ry) };
  }
  function buildTideray() {
    var b = new Builder(), i, k;
    var rings = [];
    for (i = 0; i < 14; i++) {
      var z = lerp(-4.8, 4.9, i / 13), r = rayBody(z);
      rings.push({ z: z, rx: r.rx, ry: r.ry, cy: 0.04 * Math.sin((i / 13) * Math.PI) });
    }
    addLoft(b, { rings: rings, seg: 14, uRep: 2, vRep: 5, capStart: true, capEnd: true, rig: function () { return [0, 0, 0, 0]; },
      color: function (t, th, x, y, z) {
        var s = Math.sin(th), topK = eased(-0.05, 0.75, s), bellyK = eased(0.0, -0.75, s);
        var c = mixc(RAY.back, RAY.mid, 0.35 + 0.3 * topK + 0.12 * Math.sin(z * 0.5));
        c = mixc(c, RAY.belly, bellyK * 0.94);
        var shoulder = eased(-3.6, -2.2, z) * (1 - eased(-1.8, -0.2, z)) * topK;
        c = mixc(c, RAY.pale, shoulder * 0.35);
        var spots = Math.pow(Math.max(0, Math.sin(z * 1.95 + Math.cos(th) * 2.1)), 9) * topK * (z > -3.2 && z < 4.0 ? 1 : 0);
        c = mixc(c, RAY.glow, spots * 0.85);
        var gill = s < -0.15 ? Math.pow(Math.max(0, Math.sin((z + 2.7) * 4.4)), 11) * eased(-0.15, -0.55, s) : 0;
        c = mixc(c, RAY.pale, gill * 0.45);
        return { c: c, g: spots * 0.95 };
      } });

    /* wings (parts 1 / 2) */
    for (k = -1; k <= 1; k += 2) {
      var wp = k < 0 ? 1 : 2;
      addSurface(b, { nu: 9, nv: 5, fn: (function (side, pt) { return function (u, v) {
        var x = side * (0.85 + u * 6.55 + 0.15 * Math.sin(v * Math.PI) * u);
        var zc = lerp(-0.15, 2.55, Math.pow(u, 1.15)), chord = lerp(6.3, 1.55, Math.pow(u, 1.25));
        var z = zc + (v - 0.5) * chord;
        var y = Math.sin(v * Math.PI) * lerp(0.55, 0.06, u) * (0.35 + 0.65 * Math.sin(Math.PI * Math.pow(u, 0.8))) - 0.10 * u * u;
        y += 0.10 * Math.sin((v - 0.5) * Math.PI);
        var edgeLead = (1 - eased(0.0, 0.16, v)) * 0.55 + eased(0.84, 1.0, v) * 0.45;
        var c = mixc(RAY.back, RAY.mid, eased(0.0, 0.55, u));
        c = mixc(c, RAY.hi, eased(0.55, 1.0, u) * 0.62);
        c = mixc(c, RAY.pale, edgeLead * 0.38 + eased(0.78, 1, u) * 0.25);
        var spots = Math.pow(Math.max(0, Math.sin(u * 10.0 + Math.sin(v * 9.0) * 1.6 + side * 1.2)), 8) * (0.45 + 0.55 * eased(0.1, 0.4, u));
        c = mixc(c, RAY.glow, spots * 0.85 + eased(0.82, 1, u) * 0.35);
        var g = spots * 0.9 + eased(0.84, 1, u) * 0.45 + edgeLead * 0.10;
        return { x: x, y: y, z: z, c: c, g: g, rig: [pt, u, side * 0.5 + 0.5, 0], piv: [side * 0.85, 0, 0] };
      }; })(k, wp) });
    }

    /* cephalic lobes (parts 3 / 4) */
    for (k = -1; k <= 1; k += 2) {
      var lp = k < 0 ? 3 : 4;
      addTube(b, { pts: [[k * 0.93, -0.10, -4.30], [k * 1.34, -0.36, -5.25], [k * 1.14, -0.62, -6.05]], radii: [{ rx: 0.34, ry: 0.22 }, { rx: 0.28, ry: 0.18 }, { rx: 0.09, ry: 0.07 }], seg: 6, capEnd: true, pivot: [k * 0.93, -0.10, -4.30],
        rig: function (t) { return [lp, t, k * 0.5 + 0.5, 0]; },
        color: function (t, th, x, y, z) { var c = mixc(RAY.mid, RAY.hi, 0.25 + 0.4 * t); c = mixc(c, RAY.belly, eased(0.65, 1, t) * 0.6); return { c: c, g: 0.06 + t * 0.28 }; } });
    }

    /* whip tail (part 5) */
    var tpiv = [0, 0, 4.3];
    addTube(b, { pts: [[0, 0.04, 4.45], [0.12, -0.05, 6.0], [-0.08, -0.14, 8.0], [0.05, -0.22, 10.6]], radii: [0.28, 0.20, 0.12, 0.026], seg: 6, pivot: tpiv, capEnd: true,
      rig: function (t) { return [5, t, 0, 0]; },
      color: function (t) { var c = mixc(RAY.back, RAY.mid, 0.2 + 0.3 * t); c = mixc(c, RAY.glow, eased(0.45, 1, t) * 0.85); return { c: c, g: 0.12 + eased(0.35, 1, t) * 0.9 }; } });

    /* eyes */
    for (k = -1; k <= 1; k += 2) addEye(b, k * 0.64, 0.26, -4.12, 0.20, [k * 0.58, 0.14, -0.80], RAY.eye, [0, 0, 0, 0], PIV0);
    return b.build();
  }

  /* ================================================================ Bloom Drifter */
  var JEL = {
    bell1: hex("#6d6bff"), bell2: hex("#45d2cd"), rim: hex("#c9fff7"), inner: hex("#ff9ad5"),
    tent: hex("#9d8dff"), core: hex("#9afff0"), oral: hex("#ffb3e6"), deep: hex("#3c3fae")
  };
  function buildJelly() {
    var b = new Builder(), i, j, k;
    function addBell(part, rm, hm, rows, seg, innerBell) {
      var base = b.n, topY = 5.6 * hm + 0.02;
      var topCol = innerBell ? JEL.inner : JEL.bell1;
      var top = b.v(0, topY, 0, mixc(topCol, JEL.rim, 0.1), innerBell ? 0.95 : 0.35, 0.5, 0, [part, 1, 0, 0], PIV0);
      for (i = 1; i <= rows; i++) {
        var t = i / rows, y = 0.02 + 5.6 * hm * Math.pow(1 - t, 1.12);
        for (j = 0; j < seg; j++) {
          var th = j / seg * TAU, canal = Math.pow(Math.max(0, Math.cos(th * 4)), 14);
          var scallop = 1 + 0.055 * Math.cos(th * 10) * t * t;
          var r = 5.95 * rm * Math.sin(Math.pow(t, 0.62) * Math.PI * 0.5) * scallop;
          var x = Math.cos(th) * r, z = Math.sin(th) * r;
          var rimK = eased(0.76, 1, t);
          var c, g;
          if (innerBell) {
            c = mixc(JEL.inner, JEL.core, 0.25 + 0.55 * canal + 0.2 * Math.sin(t * 5));
            c = mixc(c, JEL.rim, rimK * 0.55);
            g = 0.85 + 0.35 * canal + rimK * 0.45;
          } else {
            c = mixc(JEL.deep, JEL.bell1, eased(0, 0.45, t) * 0.8);
            c = mixc(c, JEL.bell2, eased(0.28, 0.95, t) * 0.8);
            c = mixc(c, JEL.rim, canal * 0.55 + rimK * 0.60);
            g = 0.16 + canal * 0.62 + rimK * 0.85;
          }
          b.v(x, y, z, c, g, j / seg * 2, t * 2, [part, 1, 0, 0], PIV0);
        }
      }
      for (j = 0; j < seg; j++) b.tri(top, base + 1 + (j + 1) % seg, base + 1 + j);
      for (i = 0; i < rows - 1; i++) for (j = 0; j < seg; j++) {
        var a = base + 1 + i * seg + j, b2 = base + 1 + i * seg + (j + 1) % seg, c4 = base + 1 + (i + 1) * seg + (j + 1) % seg, d = base + 1 + (i + 1) * seg + j;
        b.quad(a, b2, c4, d);
      }
    }
    addBell(0, 1.0, 1.0, 10, 26, false);
    addBell(1, 0.80, 0.86, 7, 20, true);

    /* four frilled oral arms (part 2) */
    for (k = 0; k < 4; k++) {
      var a0 = k / 4 * TAU + 0.4;
      var pts = [];
      for (i = 0; i < 6; i++) {
        var t = i / 5, bulge = Math.sin(t * Math.PI) * 0.9;
        pts.push([Math.cos(a0) * (0.55 + 0.55 * bulge + 0.35 * Math.sin(t * 5.2 + k)), 0.15 - t * 7.0, Math.sin(a0) * (0.55 + 0.55 * bulge + 0.35 * Math.cos(t * 4.6 + k))]);
      }
      addTube(b, { pts: pts, radii: [{ rx: 0.40, ry: 0.62 }, { rx: 0.52, ry: 0.74 }, { rx: 0.44, ry: 0.66 }, { rx: 0.38, ry: 0.52 }, { rx: 0.26, ry: 0.36 }, { rx: 0.05, ry: 0.08 }], seg: 4, pivot: PIV0,
        rig: (function (kk) { return function (t) { return [2, t, kk / 4, 0]; }; })(k),
        color: function (t) { var c = mixc(JEL.oral, JEL.tent, eased(0.2, 1, t) * 0.65); c = mixc(c, JEL.core, eased(0.7, 1, t) * 0.5); return { c: c, g: 0.55 + 0.5 * eased(0.3, 1, t) }; } });
    }

    /* eight trailing tentacles (part 3) */
    for (k = 0; k < 8; k++) {
      var th = k / 8 * TAU + 0.2, rr = 4.55 + 0.55 * Math.sin(k * 1.9);
      var len = 10.5 + 3.4 * Math.sin(k * 1.37 + 0.6);
      var tp = [];
      for (i = 0; i < 7; i++) {
        var t = i / 6, wob = Math.sin(t * 5.0 + k * 1.1) * 0.55 * t;
        tp.push([Math.cos(th) * (rr + wob + t * 0.45), 0.05 - t * len, Math.sin(th) * (rr + wob + t * 0.35)]);
      }
      addTube(b, { pts: tp, radii: [0.16, 0.145, 0.125, 0.10, 0.078, 0.050, 0.020], seg: 3, pivot: PIV0, capEnd: true,
        rig: (function (kk) { return function (t) { return [3, t, kk / 8, 0]; }; })(k),
        color: function (t) { var c = mixc(JEL.tent, JEL.core, eased(0.15, 1, t) * 0.75); return { c: c, g: 0.35 + 0.7 * eased(0.2, 1, t) }; } });
    }

    /* glowing gonads / core (part 4) */
    for (k = 0; k < 4; k++) {
      var ka = k / 4 * TAU + 0.35;
      addSphere(b, { cx: Math.cos(ka) * 1.35, cy: 1.55 + 0.15 * Math.sin(ka * 2), cz: Math.sin(ka) * 1.35, rx: 1.0, ry: 0.64, rz: 1.0, rows: 3, seg: 6, col: mixc(JEL.core, JEL.inner, 0.25 + 0.15 * k), glow: 1.35, rig: [4, 1, 0, k / 4], pivot: PIV0 });
    }
    addSphere(b, { cx: 0, cy: 1.3, cz: 0, rx: 0.9, ry: 0.8, rz: 0.9, rows: 3, seg: 6, col: mixc(JEL.core, JEL.rim, 0.35), glow: 1.25, rig: [4, 1, 0, 0], pivot: PIV0 });
    return b.build();
  }

  /* ================================================================ Glowmoth swarm */
  var MOTH = {
    body: hex("#241e3a"), mid: hex("#4a3f78"), wing: hex("#9ff0d6"), wingHi: hex("#d9fff4"), dark: hex("#3a4a78"),
    glow: hex("#9effc9"), violet: hex("#b6a6ff")
  };
  function buildGlowmothSwarm() {
    var b = new Builder(), i, k;
    b.extraCenter = []; b.extraPhase = [];
    var rand = rng(7331);
    var mothN = window.TL_SOFT ? 4 : 5;
    for (var m = 0; m < mothN; m++) {
      var a = m / mothN * TAU + 0.3, rad = 0.55 + (m % 2) * 0.55 + rand() * 0.25;
      b.curCenter = [Math.cos(a) * rad, (rand() - 0.5) * 0.7, Math.sin(a) * rad];
      b.curPhase = rand();
      function mrig(part, w) { return [part, w || 0, 0, 0]; }
      /* body */
      var br = [];
      for (i = 0; i < 7; i++) {
        var u = i / 6, z = lerp(-0.42, 0.52, u), r = 0.11 + 0.075 * Math.sin(Math.pow(u, 0.8) * Math.PI) - eased(0.7, 1, u) * 0.06;
        br.push({ z: z, rx: r, ry: r * 0.9, cy: 0.02 });
      }
      addLoft(b, { rings: br, seg: 6, capStart: true, capEnd: true, rig: function () { return [0, 0, 0, 0]; },
        color: function (t, th) { var s = Math.sin(th), topK = eased(-0.1, 0.8, s); var c = mixc(MOTH.body, MOTH.mid, 0.25 + 0.4 * topK); c = mixc(c, MOTH.glow, eased(0.62, 1, t) * 0.85); return { c: c, g: eased(0.55, 1, t) * 1.0 }; } });
      addSphere(b, { cx: 0, cy: 0.06, cz: -0.47, rx: 0.13, ry: 0.12, rz: 0.13, rows: 3, seg: 6, col: MOTH.mid, glow: 0.12, rig: [0, 0, 0, 0], pivot: PIV0 });
      for (k = -1; k <= 1; k += 2) {
        addSphere(b, { cx: k * 0.075, cy: 0.10, cz: -0.55, rx: 0.036, ry: 0.036, rz: 0.036, rows: 2, seg: 5, col: MOTH.wingHi, glow: 1.3, rig: [0, 0, 0, 0], pivot: PIV0 });
        addTube(b, { pts: [[k * 0.06, 0.10, -0.48], [k * 0.24, 0.34, -0.72], [k * 0.44, 0.28, -0.98]], radii: [0.028, 0.022, 0.010], seg: 4, pivot: PIV0, rig: function () { return [0, 0, 0, 0]; }, col: mixc(MOTH.mid, MOTH.glow, 0.45), glow: 0.75 });
        /* upper wings */
        addSurface(b, { nu: 5, nv: 3, fn: (function (side, upper) { return function (u, v) {
          var x = side * (0.09 + u * (upper ? 0.94 : 0.68) + 0.05 * Math.sin(v * Math.PI) * u);
          var zc = upper ? lerp(-0.05, 0.38, u) : lerp(0.18, 0.70, u), chord = upper ? lerp(0.38, 0.52, Math.sin(u * Math.PI * 0.85 + 0.2)) : lerp(0.30, 0.36, Math.sin(u * Math.PI * 0.8 + 0.2));
          var z = zc + (v - 0.5) * chord;
          var y = upper ? (0.09 + 0.11 * Math.sin(v * Math.PI) * u + 0.09 * u - 0.08 * u * u) : (0.01 - 0.03 * Math.sin(v * Math.PI) * u - 0.06 * u * u);
          var edge = Math.pow(Math.abs(v - 0.5) * 2, 2.2), tipK = eased(0.68, 1, u);
          var vein = Math.pow(Math.max(0, Math.sin(v * Math.PI * 3.0 + u * 2.5 + side)), 8);
          var base = upper ? mixc(MOTH.wing, MOTH.violet, eased(0, 0.7, 1 - v) * 0.35) : mixc(MOTH.violet, MOTH.wing, 0.45);
          var c = mixc(base, MOTH.wingHi, edge * 0.45 + tipK * 0.35);
          c = mixc(c, MOTH.dark, vein * 0.35 * (1 - tipK));
          c = mixc(c, MOTH.glow, tipK * 0.25 + edge * 0.12);
          var g = 0.30 + edge * 0.55 + tipK * 0.75 + vein * 0.15;
          return { x: x, y: y, z: z, c: c, g: g, rig: [upper ? (side < 0 ? 1 : 2) : (side < 0 ? 3 : 4), u, side * 0.5 + 0.5, 0] };
        }; })(k, true) });
        addSurface(b, { nu: 4, nv: 3, fn: (function (side) { return function (u, v) {
          var x = side * (0.08 + u * 0.68 + 0.04 * Math.sin(v * Math.PI) * u);
          var zc = lerp(0.30, 0.76, u), chord = lerp(0.30, 0.36, Math.sin(u * Math.PI * 0.8 + 0.2));
          var z = zc + (v - 0.5) * chord;
          var y = -0.02 - 0.04 * Math.sin(v * Math.PI) * u - 0.07 * u * u;
          var edge = Math.pow(Math.abs(v - 0.5) * 2, 2.2), tipK = eased(0.64, 1, u);
          var c = mixc(MOTH.violet, MOTH.wing, 0.45 + tipK * 0.35); c = mixc(c, MOTH.wingHi, edge * 0.45); c = mixc(c, MOTH.glow, tipK * 0.3);
          return { x: x, y: y, z: z, c: c, g: 0.28 + edge * 0.5 + tipK * 0.65, rig: [side < 0 ? 3 : 4, u, side * 0.5 + 0.5, 0] };
        }; })(-1) });
      }
    }
    return b.build();
  }

  /* ================================================================ Warden */
  var WRD = {
    back: hex("#173747"), mid: hex("#2a5868"), belly: hex("#8fb6bc"), navy: hex("#0d2533"),
    armor: hex("#38596a"), hi: hex("#6d9eaa"), glow: hex("#66f5ff"), eye: hex("#7ff6ff"),
    teeth: hex("#eee6d4"), mouth: hex("#34222c"), fin: hex("#1d4254"), finEdge: hex("#7ee8f2"), rimCol: hex("#55d8ff")
  };
  function wardenRadius(z) {
    var u = clamp((z + 78) / 157, 0, 1);
    var r = 14.0 * (0.72 + 0.28 * Math.sin(u * Math.PI * 0.9 + 0.3));
    r *= 1 - eased(0.56, 1, u) * 0.93;
    r *= 1 - eased(0, 0.08, u) * 0.12;
    return Math.max(0.9, r);
  }
  function buildWarden() {
    var b = new Builder(), i, k;
    var rings = [];
    for (i = 0; i < 24; i++) {
      var u = i / 23, z = lerp(-78, 79, u), r = wardenRadius(z);
      rings.push({ z: z, rx: r, ry: r * 0.92, cy: 0.4 * Math.sin(u * Math.PI * 2.0) });
    }
    function wrig(t, th, x, y, z) { return [0, eased(-62, 80, z), 0, 0]; }
    addLoft(b, { rings: rings, seg: 20, uRep: 4, vRep: 14, rig: wrig,
      color: function (t, th, x, y, z) {
        var s = Math.sin(th), bellyK = eased(-0.1, -0.85, s), topK = eased(0.1, 0.88, s);
        var c = mixc(WRD.back, WRD.mid, 0.35 + 0.25 * Math.sin(z * 0.07 + 0.6) + topK * 0.2);
        c = mixc(c, WRD.belly, bellyK * 0.9);
        var plate = eased(0.52, 0.82, 0.5 + 0.5 * Math.sin(z * 0.24 + 0.4));
        c = mixc(c, WRD.armor, topK * plate * 0.55);
        c = mixc(c, WRD.hi, Math.pow(topK, 3) * plate * 0.32);
        var side = Math.pow(Math.abs(Math.cos(th)), 7) * (z > -62 && z < 74 ? 1 : 0) * (1 - eased(60, 76, z));
        c = mixc(c, WRD.glow, side * (0.6 + 0.3 * Math.sin(z * 0.22)));
        var g = Math.max(0, side * (0.7 + 0.3 * Math.sin(z * 0.22)));
        var gill = z > -70 && z < -56 ? Math.pow(Math.max(0, Math.sin((z + 70) * 0.95)), 10) * side : 0;
        c = mixc(c, WRD.glow, gill * 0.9); g = Math.max(g, gill * 1.05);
        return { c: c, g: g };
      } });

    /* head skull */
    var hs = [[-92.0, 1.6, 1.3, 0.0], [-89.4, 5.0, 3.8, 0.35], [-86.4, 8.4, 6.0, 0.55], [-83.0, 11.0, 7.8, 0.65], [-79.6, 12.6, 9.0, 0.65], [-77.0, 13.3, 9.6, 0.55]];
    addLoft(b, { rings: hs.map(function (a) { return { z: a[0], rx: a[1], ry: a[2], cy: a[3] }; }), seg: 20, uRep: 3, vRep: 6, capStart: true, rig: function () { return [0, 0, 0, 0]; },
      color: function (t, th, x, y, z) {
        var s = Math.sin(th), topK = eased(-0.1, 0.82, s), bellyK = eased(-0.1, -0.82, s);
        var c = mixc(WRD.navy, WRD.mid, 0.35 + 0.35 * topK);
        c = mixc(c, WRD.armor, topK * eased(-91, -84, z) * 0.5);
        c = mixc(c, WRD.hi, Math.pow(topK, 4) * 0.3);
        c = mixc(c, WRD.belly, bellyK * 0.7);
        var edge = Math.pow(Math.abs(Math.cos(th)), 8) * eased(-89, -82, z);
        c = mixc(c, WRD.glow, edge * 0.45);
        return { c: c, g: edge * 0.5 };
      } });

    /* lower jaw (part 1) */
    var jpiv = [0, -5.5, -78.0];
    var js = [[-90.8, 1.3, 0.8, -2.4], [-88.3, 3.8, 1.8, -3.0], [-85.3, 6.6, 3.0, -3.8], [-82.0, 9.0, 4.2, -4.6], [-78.8, 11.0, 5.2, -5.4], [-77.4, 11.8, 5.5, -5.9]];
    addLoft(b, { rings: js.map(function (a) { return { z: a[0], rx: a[1], ry: a[2], cy: a[3] }; }), seg: 16, uRep: 3, vRep: 5, capStart: true, capEnd: true, pivot: jpiv, rig: function () { return [1, 0, 0, 0]; },
      color: function (t, th) {
        var s = Math.sin(th), inner = eased(0.05, 0.8, s), outer = eased(-0.2, -0.85, s);
        var c = mixc(WRD.armor, WRD.mid, 0.35 + 0.25 * Math.sin(t * 5));
        c = mixc(c, WRD.belly, outer * 0.6); c = mixc(c, WRD.mouth, inner * 0.88);
        return { c: c, g: inner * 0.12 };
      } });

    /* fangs */
    for (i = 0; i < 6; i++) for (k = -1; k <= 1; k += 2) {
      var tz = -91.2 + i * 1.55, tx = k * (0.45 + i * 1.18), uy = -0.5 - i * 0.26;
      var len = 2.0 + (i === 0 ? 0.8 : 0.45 * Math.sin(i * 1.3 + 0.5));
      addSpike(b, { p0: [tx, uy, tz], p1: [tx + k * 0.25, uy - len, tz - 0.35], r0: 0.46, seg: 5, cap: true, col: WRD.teeth, colTip: [0.97, 0.97, 0.9], rig: [0, 0, 0, 0], pivot: PIV0 });
      var ly = -1.65 - i * 0.35;
      addSpike(b, { p0: [tx * 0.9, ly, tz + 0.3], p1: [tx * 0.9 + k * 0.22, ly + len * 0.86, tz + 0.3], r0: 0.42, seg: 5, cap: true, col: WRD.teeth, colTip: [0.97, 0.97, 0.9], rig: [1, 0, 0, 0], pivot: jpiv });
    }

    /* eyes + brow horns */
    for (k = -1; k <= 1; k += 2) {
      addEye(b, k * 7.0, 2.6, -86.6, 1.85, [k * 0.5, 0.12, -0.86], WRD.eye, [0, 0, 0, 0], PIV0);
      addSpike(b, { p0: [k * 6.0, 6.2, -85.2], p1: [k * 10.4, 10.6, -89.4], r0: 1.5, seg: 5, cap: true, col: WRD.armor, colTip: WRD.hi, glow: 0.04, glowTip: 0.35, rig: [0, 0, 0, 0], pivot: PIV0 });
    }

    /* barbels (parts 4 / 5) */
    for (k = -1; k <= 1; k += 2) {
      var bp = k < 0 ? 4 : 5;
      addTube(b, { pts: [[k * 3.0, -1.4, -90.2], [k * 5.6, -5.2, -99.0], [k * 4.2, -8.4, -111.0], [k * 6.6, -10.4, -122.0]], radii: [0.85, 0.60, 0.38, 0.08], seg: 5, capEnd: true, pivot: [k * 3.0, -1.4, -90.2],
        rig: function (t) { return [bp, t, k * 0.5 + 0.5, 0]; },
        color: function (t) { var c = mixc(WRD.armor, WRD.hi, 0.3 + 0.3 * t); c = mixc(c, WRD.glow, eased(0.45, 1, t) * 0.8); return { c: c, g: 0.12 + eased(0.35, 1, t) * 0.9 }; } });
    }

    /* pectoral fins (parts 2 / 3) */
    for (k = -1; k <= 1; k += 2) {
      var fp = k < 0 ? 2 : 3;
      addSurface(b, { nu: 6, nv: 4, fn: (function (side, pt) { return function (u, v) {
        var x = side * (11.0 + u * 19.5 + 1.0 * Math.sin(v * Math.PI) * u);
        var zc = lerp(-55.0, -32.0, u), chord = lerp(14.0, 6.0, u), z = zc + (v - 0.5) * chord;
        var y = lerp(-1.0, -7.2, u) - 2.2 * Math.sin(v * Math.PI) * u + 1.0 * Math.sin(u * Math.PI) * Math.sin(v * Math.PI);
        var edge = Math.pow(Math.abs(v - 0.5) * 2, 2.0);
        var c = mixc(WRD.fin, WRD.mid, 0.35 + 0.25 * v); c = mixc(c, WRD.hi, edge * 0.3 * u); c = mixc(c, WRD.finEdge, edge * 0.25 + u * 0.14);
        return { x: x, y: y, z: z, c: c, g: edge * 0.35 + (v > 0.44 && v < 0.56 ? 0.38 : 0) + u * 0.16, rig: [pt, u, side * 0.5 + 0.5, 0], piv: [side * 11.0, -1.0, -55.0] };
      }; })(k, fp) });
    }

    /* dorsal sail */
    addSurface(b, { nu: 16, nv: 2, fn: function (u, v) {
      var z = lerp(-58, 56, u), r = wardenRadius(Math.min(z, 40)), h = (8.0 + 5.0 * Math.sin(Math.PI * u)) * (0.74 + 0.26 * Math.sin(z * 0.23));
      var edge = v * v;
      return { x: 0.9 * Math.sin(z * 0.16 + v * 2.2), y: r * 0.86 + v * h, z: z, c: mixc(WRD.fin, WRD.finEdge, edge * 0.6), g: 0.06 + edge * 0.5, rig: [0, eased(-62, 80, z), 0, 0] };
    } });

    /* tail fin */
    addSurface(b, { nu: 6, nv: 4, fn: function (u, v) {
      var z = lerp(76.5, 99.0, u), hh = lerp(4.5, 13.0, Math.pow(u, 0.72)), vy = v * 2 - 1;
      var edge = Math.pow(Math.abs(vy), 1.5);
      var c = mixc(WRD.fin, WRD.mid, 0.25 + 0.25 * edge); c = mixc(c, WRD.finEdge, edge * 0.45 * u + 0.12);
      return { x: 1.1 * Math.sin(vy * Math.PI * 0.5) * u, y: vy * hh, z: z + 2.0 * Math.abs(vy) * u, c: c, g: 0.1 + edge * 0.45 + u * 0.15, rig: [0, 1, 0, 0] };
    } });

    /* glowing flank nodes */
    for (i = 0; i < 10; i++) for (k = -1; k <= 1; k += 2) {
      var nz = -54 + i * 12.5, nr = wardenRadius(nz);
      addSphere(b, { cx: k * nr * 0.94, cy: 0.4 - i * 0.1, cz: nz, rx: 0.85, ry: 0.85, rz: 1.5, rows: 3, seg: 6, col: WRD.glow, glow: 1.2, rig: [0, eased(-62, 80, nz), 0, 0], pivot: PIV0 });
    }
    return b.build();
  }

  /* ================================================================ Small reef fish school */
  var FSH = {
    back: hex("#1d425c"), mid: hex("#437696"), belly: hex("#9dbdcd"), hi: hex("#8fd4e6"), glow: hex("#66e2c6"), dark: hex("#122838")
  };
  function buildSchool() {
    var b = new Builder(), i, k;
    b.extraCenter = []; b.extraPhase = [];
    var rand = rng(4242);
    var fishN = window.TL_SOFT ? 8 : 12;
    for (var m = 0; m < fishN; m++) {
      var orb = 1.9 + rand() * 3.4, ph = rand();
      b.curCenter = [(rand() - 0.5) * 3.6, (rand() - 0.5) * 1.4, (rand() - 0.5) * 3.0];
      b.curPhase = ph;
      var rr = function (part) { return function () { return [part, orb, 0, 0]; }; };
      var rings = [];
      for (i = 0; i < 6; i++) {
        var u = i / 5, z = lerp(-0.42, 0.46, u), env = Math.sin(Math.pow(u, 0.9) * Math.PI);
        rings.push({ z: z, rx: 0.035 + 0.085 * env, ry: 0.06 + 0.155 * env, cy: 0.0 });
      }
      addLoft(b, { rings: rings, seg: 6, capStart: true, capEnd: true, rig: rr(0),
        color: function (t, th) {
          var s = Math.sin(th), bellyK = eased(-0.1, -0.8, s), topK = eased(0.05, 0.8, s);
          var c = mixc(FSH.back, FSH.mid, 0.35 + 0.4 * topK); c = mixc(c, FSH.belly, bellyK * 0.92);
          c = mixc(c, FSH.hi, Math.pow(topK, 3) * 0.3);
          var stripe = Math.pow(Math.abs(Math.cos(th)), 8) * (t > 0.22 && t < 0.82 ? 1 : 0);
          c = mixc(c, FSH.glow, stripe * 0.75);
          return { c: c, g: stripe * 0.85 };
        } });
      /* forked tail (part 1 gets extra wag) */
      addSurface(b, { nu: 2, nv: 2, rig: rr(1), flip: false, fn: function (u, v) {
        var vy = v * 2 - 1, z = 0.42 + u * 0.30 + 0.28 * Math.abs(vy) * u;
        var c = mixc(FSH.mid, FSH.hi, 0.3 + u * 0.3); c = mixc(c, FSH.glow, u * 0.25);
        return { x: 0.02 * Math.sin(vy * Math.PI * 0.5), y: vy * (0.08 + 0.20 * u), z: z, c: c, g: 0.15 + u * 0.35 };
      } });
      /* small dorsal fin */
      addSurface(b, { nu: 2, nv: 1, rig: rr(0), fn: function (u, v) {
        var z = lerp(-0.12, 0.24, u), env = Math.sin(u * Math.PI);
        return { x: 0, y: 0.16 + 0.09 * v * env, z: z + 0.05 * v * env, c: mixc(FSH.mid, FSH.hi, 0.35 + v * 0.3), g: 0.15 + v * 0.25 };
      } });
      /* tiny dark eyes */
      for (k = -1; k <= 1; k += 2) addSphere(b, { cx: k * 0.085, cy: 0.035, cz: -0.30, rx: 0.026, ry: 0.026, rz: 0.026, rows: 2, seg: 4, col: [0.008, 0.012, 0.018], glow: 0, rig: rr(0)(), pivot: PIV0 });
    }
    return b.build();
  }



  /* ---------------------------------------------------------------- factory */
  var MATCFG = {
    gulp_eel: { roughness: 0.50, metalness: 0.16, normalScale: 0.55, glow: 0.38, rim: 0.24, rimCol: "#4fd8ff" },
    ridge_stalker: { roughness: 0.38, metalness: 0.34, normalScale: 0.72, glow: 0.75, rim: 0.32, rimCol: "#a58cff" },
    brinejaw: { roughness: 0.52, metalness: 0.26, normalScale: 0.72, glow: 0.38, rim: 0.28, rimCol: "#4fb0ff" },
    tideray: { roughness: 0.46, metalness: 0.14, normalScale: 0.42, glow: 0.42, rim: 0.3, rimCol: "#5fd8ff" },
    bloom_drifter: { roughness: 0.26, metalness: 0.0, normalScale: 0.22, glow: 0.6, rim: 0.45, rimCol: "#8fffe0", transparent: true, opacity: 0.74, depthWrite: false },
    warden: { roughness: 0.50, metalness: 0.22, normalScale: 0.6, glow: 0.5, rim: 0.32, rimCol: "#55d8ff" }
  };
  var SPHERE_PAD = { gulp_eel: 1.2, ridge_stalker: 1.2, brinejaw: 1.2, tideray: 1.4, bloom_drifter: 1.45, warden: 1.2, glowmoth_swarm: -1, school: -1 };
  function getGeom(kind) {
    if (GEOMS[kind]) return GEOMS[kind];
    var g;
    if (kind === "gulp_eel") g = buildEel();
    else if (kind === "ridge_stalker") g = buildStalker();
    else if (kind === "brinejaw") g = buildBrinejaw();
    else if (kind === "tideray") g = buildTideray();
    else if (kind === "bloom_drifter") g = buildJelly();
    else if (kind === "warden") g = buildWarden();
    else if (kind === "glowmoth_swarm") g = buildGlowmothSwarm();
    else if (kind === "school") g = buildSchool();
    if (!g) return null;
    if (kind === "glowmoth_swarm") {
      g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0, 0), 4.6);
      g.boundingBox = new THREE.Box3(new THREE.Vector3(-4.6, -4.6, -4.6), new THREE.Vector3(4.6, 4.6, 4.6));
    } else if (kind === "school") {
      g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0, 0), 9.6);
      g.boundingBox = new THREE.Box3(new THREE.Vector3(-9.6, -9.6, -9.6), new THREE.Vector3(9.6, 9.6, 9.6));
    } else if (g.boundingSphere) {
      g.boundingSphere.radius *= SPHERE_PAD[kind] || 1.2;
    }
    GEOMS[kind] = g;
    return g;
  }

  F.creature = function (kind, opts) {
    opts = opts || {};
    var geom = getGeom(kind);
    if (!geom) return null;
    var mat, isPred = kind === "gulp_eel" || kind === "ridge_stalker" || kind === "brinejaw";
    if (kind === "glowmoth_swarm") {
      mat = makeSwarmMat({ key: kind, deform: SWARM_DEFORM.glowmoth_swarm, glow: 0.36, rim: 0.22, roughness: 0.52, metalness: 0.05, tint: opts.tint, rimCol: 0x9effd9 });
    } else if (kind === "school") {
      mat = makeSwarmMat({ key: kind, deform: SWARM_DEFORM.school, glow: 0.18, rim: 0.2, roughness: 0.42, metalness: 0.45, rimCol: 0x6fd8ff });
    } else {
      var cfg = Object.assign({ key: kind, deform: DEFORM[kind] }, MATCFG[kind] || {});
      if (opts.tint != null) cfg.tint = opts.tint;
      mat = makeStdMat(cfg);
    }
    if (opts.seed != null) mat.userData.u.uSeed.value = opts.seed;
    var mesh = new THREE.Mesh(geom, mat);
    mesh.castShadow = isPred || kind === "tideray";
    mesh.receiveShadow = kind !== "glowmoth_swarm" && kind !== "school";
    if (kind === "bloom_drifter") mesh.renderOrder = 3;
    var root = new THREE.Group();
    root.add(mesh);
    var rig = { kind: kind, root: root, mesh: mesh, mat: mat, u: mat.userData.u, centered: true, geom: geom, isPredator: isPred };
    if (isPred) {
      rig.pose = function (e) {
        var u = rig.u, st = 0;
        if (e.state === "windup") st = 1; else if (e.state === "charge") st = 2; else if (e.state === "recover") st = 3; else if (e.state === "stun") st = 4;
        u.uTime.value = e.t; u.uSeed.value = e.seed; u.uWalk.value = clamp(e.walk, 0, 1);
        u.uState.value = st; u.uStateT.value = e.stateT || 0;
        u.uJaw.value = clamp(e.jaw != null ? e.jaw : 0.1, 0, 1.4);
        u.uFlash.value = clamp(e.flash || 0, 0, 1.5) * 1.25;
        u.uAlert.value = e.alert || 0;
        u.uGlow.value = (kind === "gulp_eel" ? 0.38 : kind === "ridge_stalker" ? 0.75 : 0.38) * (1 + 0.55 * (e.alert || 0));
      };
    }
    return rig;
  };

  F.info = function (kind) {
    var g = getGeom(kind);
    if (!g) return null;
    return { kind: kind, tris: g.index ? g.index.count / 3 : g.attributes.position.count / 3, verts: g.attributes.position.count, bounds: g.boundingSphere ? g.boundingSphere.radius : 0 };
  };
  F.geoms = GEOMS;

  window.TLFauna = F;
})();
