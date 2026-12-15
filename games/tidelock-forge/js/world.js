/* Tidelock Forge — the atoll: terrain, water, sky, forge deck, camp props,
   lantern and the time-of-day lighting rig. Pure three.js (r160). */
(function () {
  "use strict";
  var THREE = window.THREE;
  var ML = window.TLModels;
  var FX = window.TLFX;
  var TAU = Math.PI * 2;
  var W = {};

  W.WATER_Y = 0;
  W.DECK_R = 29;
  W.DECK_Y = 3.3;
  W.PAD_R = 21;
  W.PAD_TOP = 3.3 + 0.86;
  W.SOLID_R = 7.9;

  /* ---------- terrain shape ---------- */
  W.islandRadius = function (theta) {
    return 58 + 6 * Math.sin(3 * theta + 0.7) + 3 * Math.sin(5 * theta + 2.1);
  };
  var ISLETS = [
    { x: -112, z: -78, s: 24, h: 29 },
    { x: 98, z: -96, s: 27, h: 31 },
    { x: 128, z: 62, s: 22, h: 22 },
    { x: -84, z: 114, s: 19, h: 17 },
    { x: -146, z: 44, s: 16, h: 16 }
  ];
  W.ISLETS = ISLETS;
  function sm(a, b, x) { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); }
  W.smooth = sm;
  W.terrainHeight = function (x, z) {
    var r = Math.sqrt(x * x + z * z);
    var th = Math.atan2(z, x);
    var R = W.islandRadius(th);
    var h;
    if (r <= R) { var t = r / R; h = 2.2 - 1.75 * Math.pow(t, 1.7); }
    else h = 0.45 - (r - R) * 0.115;
    var dune = Math.sin(x * 0.085 + 1.3) * Math.cos(z * 0.105 - 0.4) * 0.34 + Math.sin(x * 0.21 + z * 0.17 + 0.6) * 0.13;
    h += dune * sm(18, 36, r) * (1 - sm(52, 66, r) * 0.5);
    // sand bars / rock teeth on the beach
    for (var i = 0; i < 5; i++) {
      var a = i * 1.37 + 0.4, rr = 47 + (i % 3) * 4;
      var bx = Math.cos(a) * rr, bz = Math.sin(a) * rr;
      var d2 = (x - bx) * (x - bx) + (z - bz) * (z - bz);
      h += 1.5 * Math.exp(-d2 / 22);
    }
    for (var k = 0; k < ISLETS.length; k++) {
      var is = ISLETS[k];
      var dx = x - is.x, dz = z - is.z;
      var q = (dx * dx + dz * dz) / (2 * is.s * is.s);
      if (q < 9) {
        var g = Math.exp(-q);
        var rough = 0.86 + 0.14 * Math.sin(x * 0.21 + k) * Math.cos(z * 0.19 - k);
        h += is.h * g * rough;
      }
    }
    return h;
  };
  W.groundHeight = function (x, z) {
    var r = Math.sqrt(x * x + z * z);
    if (r <= W.DECK_R) return W.DECK_Y;
    var h = W.terrainHeight(x, z);
    if (r < W.DECK_R + 2.4) {
      var t = (r - W.DECK_R) / 2.4;
      var edge = Math.max(h, W.DECK_Y - 2.05);
      return W.DECK_Y * (1 - t) + edge * t;
    }
    return h;
  };
  W.yawTo = function (dx, dz) { return Math.atan2(-dx, -dz); };   // kit models face -Z
  W.padAngle = function (i) { return Math.PI / 2 + i * Math.PI / 4; };
  W.padPos = function (i) { var a = W.padAngle(i); return { x: Math.cos(a) * W.PAD_R, z: Math.sin(a) * W.PAD_R, a: a }; };

  /* ---------- colour helpers ---------- */
  function s2l(c) { return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); }
  function rgb(hex) {
    var c = new THREE.Color(hex); // ColorManagement converts hex -> linear working space
    return [c.r, c.g, c.b];
  }
  function rgbRaw(hex) { // sRGB bytes -> linear floats
    return [s2l(((hex >> 16) & 255) / 255), s2l(((hex >> 8) & 255) / 255), s2l((hex & 255) / 255)];
  }
  W.rgbRaw = rgbRaw;

  /* ---------- geometry accumulator (bakes props / deck into one mesh) ---------- */
  function Batch() { this.p = []; this.c = []; this.g = []; this.u = []; }
  Batch.prototype.quad = function (ax, ay, az, bx, by, bz, cx, cy, cz, dx, dy, dz, col, glow) {
    var ux = bx - ax, uy = by - ay, uz = bz - az, vx = cx - ax, vy = cy - ay, vz = cz - az;
    var nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    var ln = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1; nx /= ln; ny /= ln; nz /= ln;
    var gl = glow || 0;
    var verts = [[ax, ay, az], [bx, by, bz], [cx, cy, cz], [ax, ay, az], [cx, cy, cz], [dx, dy, dz]];
    for (var i = 0; i < 6; i++) {
      var v = verts[i]; this.p.push(v[0], v[1], v[2]); this.c.push(col[0], col[1], col[2]); this.g.push(gl);
      if (Math.abs(ny) > 0.7) this.u.push(v[0] * 0.24, v[2] * 0.24);
      else if (Math.abs(nx) > Math.abs(nz)) this.u.push(v[2] * 0.24, v[1] * 0.24);
      else this.u.push(v[0] * 0.24, v[1] * 0.24);
    }
  };
  // flat ring band between r0 and r1, y0 / y1, colour or per-seg fn(i)
  Batch.prototype.band = function (cx, cz, r0, r1, y0, y1, seg, col, glow, gap) {
    for (var i = 0; i < seg; i++) {
      if (gap && gap(i)) continue;
      var a0 = i / seg * TAU, a1 = (i + 1) / seg * TAU;
      var c0 = Math.cos(a0), s0 = Math.sin(a0), c1 = Math.cos(a1), s1 = Math.sin(a1);
      this.quad(cx + c0 * r0, y0, cz + s0 * r0, cx + c1 * r0, y0, cz + s1 * r0,
                cx + c1 * r1, y1, cz + s1 * r1, cx + c0 * r1, y1, cz + s0 * r1, col, glow);
    }
  };
  Batch.prototype.wall = function (cx, cz, r0, r1, y0, y1, seg, col, glow) {
    for (var i = 0; i < seg; i++) {
      var a0 = i / seg * TAU, a1 = (i + 1) / seg * TAU;
      var c0 = Math.cos(a0), s0 = Math.sin(a0), c1 = Math.cos(a1), s1 = Math.sin(a1);
      this.quad(cx + c0 * r0, y0, cz + s0 * r0, cx + c0 * r1, y1, cz + s0 * r1,
                cx + c1 * r1, y1, cz + s1 * r1, cx + c1 * r0, y0, cz + s1 * r0, col, glow);
    }
  };
  Batch.prototype.addGeometry = function (geo, matrix, colMul) {
    var pos = geo.attributes.position, col = geo.attributes.color, glow = geo.attributes.aGlow, uv = geo.attributes.uv;
    var v = new THREE.Vector3(), m = matrix, cm = colMul || 1;
    var n = pos.count;
    for (var i = 0; i < n; i++) {
      v.fromBufferAttribute(pos, i).applyMatrix4(m);
      this.p.push(v.x, v.y, v.z);
      this.c.push(col.getX(i) * cm, col.getY(i) * cm, col.getZ(i) * cm);
      this.g.push(glow ? glow.getX(i) : 0);
      this.u.push(uv ? uv.getX(i) : 0, uv ? uv.getY(i) : 0);
    }
  };
  Batch.prototype.build = function (mat) {
    var g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(this.p), 3));
    g.setAttribute("color", new THREE.BufferAttribute(new Float32Array(this.c), 3));
    g.setAttribute("aGlow", new THREE.BufferAttribute(new Float32Array(this.g), 1));
    g.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(this.u), 2));
    g.computeVertexNormals();
    var m = new THREE.Mesh(g, mat);
    m.castShadow = true; m.receiveShadow = true;
    return m;
  };

  /* ---------- palettes ---------- */
  var PAL = {
    dusk: {
      top: 0x14224e, mid: 0x6a3d78, horizon: 0xff9b5e, sunCol: 0xffc978, sun: [-0.74, 0.13, 0.34], moon: [0.5, 0.5, -0.4], moonCol: 0x000000,
      stars: 0.2, cloud: 0xffb37e, cloudAmt: 0.72, fog: 0xe69a76, fogD: 0.0024,
      hemiSky: 0xffc79c, hemiGround: 0x27506a, hemiI: 0.85, dirCol: 0xffa35e, dirI: 2.7, dirPos: [-0.74, 0.34, 0.34],
      exposure: 0.96, bloom: 0.6, vig: 0.36, deep: 0x083650, shallow: 0x2fa9a2, sunPow: 1.0, night: 0.0
    },
    night: {
      top: 0x030812, mid: 0x0a2038, horizon: 0x15506c, sunCol: 0x000000, sun: [-0.74, -0.3, 0.34], moon: [0.42, 0.55, -0.46], moonCol: 0xc2e2ff,
      stars: 1.0, cloud: 0x183650, cloudAmt: 0.5, fog: 0x0b2034, fogD: 0.0040,
      hemiSky: 0x3f7196, hemiGround: 0x0a1c26, hemiI: 0.72, dirCol: 0x9fc8ff, dirI: 1.5, dirPos: [0.42, 0.7, -0.46],
      exposure: 1.03, bloom: 0.86, vig: 0.48, deep: 0x03152a, shallow: 0x0d5c70, sunPow: 0.0, night: 1.0
    },
    dawn: {
      top: 0x24407c, mid: 0xc26c88, horizon: 0xffcf80, sunCol: 0xffe3a6, sun: [0.56, 0.16, -0.46], moon: [0.5, 0.5, -0.4], moonCol: 0x000000,
      stars: 0.0, cloud: 0xffd9ac, cloudAmt: 0.78, fog: 0xf2b68e, fogD: 0.0021,
      hemiSky: 0xffd9b4, hemiGround: 0x35566c, hemiI: 0.95, dirCol: 0xffc280, dirI: 2.9, dirPos: [0.56, 0.3, -0.46],
      exposure: 0.98, bloom: 0.64, vig: 0.32, deep: 0x0c4866, shallow: 0x48c4b4, sunPow: 1.0, night: 0.0
    }
  };
  var PCOL = ["top", "mid", "horizon", "sunCol", "moonCol", "cloud", "fog", "hemiSky", "hemiGround", "dirCol", "deep", "shallow"];
  var PNUM = ["stars", "cloudAmt", "fogD", "hemiI", "dirI", "exposure", "bloom", "vig", "sunPow", "night"];
  var PVEC = ["sun", "moon", "dirPos"];
  function prepal(p) {
    var o = { c: {}, n: {}, v: {} };
    PCOL.forEach(function (k) { o.c[k] = rgb(p[k]); });
    PNUM.forEach(function (k) { o.n[k] = p[k]; });
    PVEC.forEach(function (k) { var v = p[k]; var l = Math.sqrt(v[0] * v[0] + v[1] * v[1] + v[2] * v[2]) || 1; o.v[k] = [v[0] / l, v[1] / l, v[2] / l]; });
    return o;
  }
  var PP = { dusk: prepal(PAL.dusk), night: prepal(PAL.night), dawn: prepal(PAL.dawn) };

  /* ================================================================ build */
  W.build = function (scene, renderer) {
    var world = { group: new THREE.Group(), colliders: [], pads: [] };
    scene.add(world.group);
    world.camera = null;

    /* ---------- fog + lights ---------- */
    scene.fog = new THREE.FogExp2(0xe69a76, 0.0024);
    var hemi = new THREE.HemisphereLight(0xffffff, 0x334455, 0.85);
    scene.add(hemi);
    var sun = new THREE.DirectionalLight(0xffffff, 2.6);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.left = -72; sun.shadow.camera.right = 72;
    sun.shadow.camera.top = 72; sun.shadow.camera.bottom = -72;
    sun.shadow.camera.near = 10; sun.shadow.camera.far = 320;
    sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.55;
    scene.add(sun); scene.add(sun.target);
    world.hemi = hemi; world.sun = sun;

    /* ---------- sky ---------- */
    var skyU = {
      uTop: { value: new THREE.Color(0x14224e) }, uMid: { value: new THREE.Color(0x6a3d78) }, uHorizon: { value: new THREE.Color(0xff9b5e) },
      uSunCol: { value: new THREE.Color(0xffc978) }, uMoonCol: { value: new THREE.Color(0) }, uCloud: { value: new THREE.Color(0xffb37e) },
      uSunDir: { value: new THREE.Vector3(-0.74, 0.13, 0.34).normalize() }, uMoonDir: { value: new THREE.Vector3(0.42, 0.55, -0.46).normalize() },
      uStars: { value: 0.2 }, uNight: { value: 0 }, uTime: { value: 0 }, uCloudAmt: { value: 0.72 }
    };
    var skyMat = new THREE.ShaderMaterial({
      uniforms: skyU, side: THREE.BackSide, depthTest: false, depthWrite: false, fog: false,
      vertexShader: "varying vec3 vDir; void main(){ vDir = position; vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position = p; }",
      fragmentShader: [
        "varying vec3 vDir;",
        "uniform vec3 uTop, uMid, uHorizon, uSunCol, uMoonCol, uCloud, uSunDir, uMoonDir;",
        "uniform float uStars, uNight, uTime, uCloudAmt;",
        "float hash21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }",
        "float vnoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);",
        " float a = hash21(i), b = hash21(i + vec2(1.0, 0.0)), c = hash21(i + vec2(0.0, 1.0)), d = hash21(i + vec2(1.0, 1.0));",
        " return mix(mix(a, b, f.x), mix(c, d, f.x), f.y); }",
        "float fbm(vec2 p){ float v = 0.0, a = 0.5; for (int i = 0; i < 4; i++){ v += a * vnoise(p); p = p * 2.03 + vec2(11.3, 7.1); a *= 0.5; } return v; }",
        "void main(){",
        "  vec3 d = normalize(vDir);",
        "  float y = d.y;",
        "  vec3 col = mix(uHorizon, uMid, smoothstep(0.0, 0.20, y));",
        "  col = mix(col, uTop, smoothstep(0.16, 0.72, y));",
        "  col = mix(uHorizon * 0.42, col, smoothstep(-0.10, 0.0, y));",
        "  float sd = max(dot(d, uSunDir), 0.0);",
        "  col += uSunCol * (pow(sd, 18.0) * 0.42 + pow(sd, 160.0) * 1.1);",
        "  col = mix(col, uSunCol * 6.0, smoothstep(0.9990, 0.9996, sd));",
        "  float md = max(dot(d, uMoonDir), 0.0);",
        "  col += uMoonCol * (pow(md, 50.0) * 0.35 + smoothstep(0.9991, 0.9997, md) * 3.0) * uNight;",
        "  if (y > -0.02) {",
        "    vec2 sp = d.xz / (0.35 + abs(d.y)) * 30.0;",
        "    vec2 ip = floor(sp); vec2 fp = fract(sp) - 0.5;",
        "    float h = hash21(ip);",
        "    float star = step(0.986, h) * smoothstep(0.24, 0.0, length(fp + (vec2(hash21(ip + 3.1), hash21(ip + 7.7)) - 0.5) * 0.5));",
        "    float tw = 0.6 + 0.4 * sin(uTime * (1.2 + h * 4.0) + h * 40.0);",
        "    col += vec3(0.72, 0.84, 1.0) * star * tw * uStars * smoothstep(0.0, 0.22, y) * 1.6;",
        "  }",
        "  if (y > 0.005) {",
        "    vec2 cp = d.xz / (y + 0.24) * 1.15 + vec2(uTime * 0.005, uTime * 0.0025);",
        "    float c1 = fbm(cp); float c2 = fbm(cp * 2.3 + 9.0);",
        "    float cl = smoothstep(0.50, 0.86, c1 * 0.72 + c2 * 0.38) * smoothstep(0.005, 0.14, y) * uCloudAmt;",
        "    vec3 ccol = mix(uMid + uCloud * 0.35, uSunCol * 1.25 + uCloud * 0.22, pow(sd, 2.0) * 0.7 + 0.12);",
        "    col = mix(col, ccol, cl * 0.82);",
        "  }",
        "  gl_FragColor = vec4(col, 1.0);",
        "}"
      ].join("\n")
    });
    var sky = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 24), skyMat);
    sky.scale.setScalar(760); sky.renderOrder = -100; sky.frustumCulled = false;
    scene.add(sky);
    world.sky = sky;

    /* ---------- terrain ---------- */
    var TSEG = 112, TSIZE = 460;
    var tg = new THREE.PlaneGeometry(TSIZE, TSIZE, TSEG, TSEG);
    tg.rotateX(-Math.PI / 2);
    var tp = tg.attributes.position, tuv = tg.attributes.uv;
    var tglow = new Float32Array(tp.count);
    var _tc = new Float32Array(tp.count * 3);
    var cDry2 = rgbRaw(0xe6c48d), cDry3 = rgbRaw(0xb58e58);
    var cWet = rgbRaw(0x6c6252), cUnder = rgbRaw(0x1b3740), cRock1 = rgbRaw(0x39434e), cRock2 = rgbRaw(0x606a76), cMoss = rgbRaw(0x3f5c50);
    for (var ti = 0; ti < tp.count; ti++) {
      var tx = tp.getX(ti), tz = tp.getZ(ti);
      var th = W.terrainHeight(tx, tz);
      tp.setY(ti, th);
      tuv.setXY(ti, tuv.getX(ti) * 74, tuv.getY(ti) * 74);
      var tr = Math.sqrt(tx * tx + tz * tz);
      var nn = Math.sin(tx * 0.17 + tz * 0.11) * 0.5 + Math.sin(tx * 0.37 - tz * 0.29 + 1.7) * 0.3 + Math.sin(tx * 0.05 + 2.1) * 0.2;
      var nk = Math.max(0, Math.min(1, nn * 0.5 + 0.5));
      var o = 0;
      if (th > 2.9 && tr > 78) {
        var ms = sm(11, 23, th + nn * 2.6) * 0.8;
        for (var c = 0; c < 3; c++) _tc[ti * 3 + c] = (cRock1[c] * (1 - nk) + cRock2[c] * nk) * (1 - ms) + cMoss[c] * ms;
      } else if (th > 0.55) {
        var wet = sm(1.05, 0.55, th) * 0.9;
        for (var c2 = 0; c2 < 3; c2++) {
          var sand = cDry3[c2] * (1 - nk) + cDry2[c2] * nk;
          _tc[ti * 3 + c2] = sand * (1 - wet) + cWet[c2] * wet;
        }
      } else {
        var w2 = sm(-0.7, 0.55, th);
        for (var c3 = 0; c3 < 3; c3++) _tc[ti * 3 + c3] = cUnder[c3] * (1 - w2) + cWet[c3] * w2;
      }
      tglow[ti] = 0;
      o++;
    }
    tg.deleteAttribute("uv");
    tg.setAttribute("color", new THREE.BufferAttribute(_tc, 3));
    tg.setAttribute("aGlow", new THREE.BufferAttribute(tglow, 1));
    var _tuv = new Float32Array(tp.count * 2);
    for (var tu = 0; tu < tp.count; tu++) { _tuv[tu * 2] = tp.getX(tu) * 0.2; _tuv[tu * 2 + 1] = tp.getZ(tu) * 0.2; }
    tg.setAttribute("uv", new THREE.BufferAttribute(_tuv, 2));
    tg.computeVertexNormals();
    var terrainMat = ML.makeMaterial({ flatShading: true, roughness: 0.94, metalness: 0.02, normalScale: 0.55, glow: 0 });
    var terrain = new THREE.Mesh(tg, terrainMat);
    terrain.receiveShadow = true; terrain.castShadow = true;
    world.group.add(terrain);
    world.terrain = terrain;

    /* ---------- water ---------- */
    var radii = [];
    for (var rr = 22; rr < 96; rr += 1.8) radii.push(rr);
    var r2 = 96; while (r2 < 470) { radii.push(r2); r2 += Math.max(5, r2 * 0.14); } radii.push(470);
    var SEG = 160;
    var wpos = [], wdepth = [], widx = [];
    for (var ri = 0; ri < radii.length; ri++) {
      var rad = radii[ri];
      for (var si = 0; si < SEG; si++) {
        var ang = si / SEG * TAU;
        var wx = Math.cos(ang) * rad, wz = Math.sin(ang) * rad;
        wpos.push(wx, 0, wz);
        wdepth.push(Math.max(0, W.terrainHeight(wx, wz)));
      }
    }
    for (var ri2 = 0; ri2 < radii.length - 1; ri2++) {
      for (var si2 = 0; si2 < SEG; si2++) {
        var a0 = ri2 * SEG + si2, a1 = ri2 * SEG + (si2 + 1) % SEG;
        var b0 = (ri2 + 1) * SEG + si2, b1 = (ri2 + 1) * SEG + (si2 + 1) % SEG;
        widx.push(a0, b0, a1, a1, b0, b1);
      }
    }
    var wg = new THREE.BufferGeometry();
    wg.setAttribute("position", new THREE.Float32BufferAttribute(wpos, 3));
    wg.setAttribute("aDepth", new THREE.Float32BufferAttribute(wdepth, 1));
    wg.setIndex(widx);
    wg.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 480);
    var waterU = {
      uTime: { value: 0 }, uDeep: { value: new THREE.Color(0x083650) }, uShallow: { value: new THREE.Color(0x2fa9a2) },
      uTop: { value: new THREE.Color(0x14224e) }, uMid: { value: new THREE.Color(0x6a3d78) }, uHorizon: { value: new THREE.Color(0xff9b5e) },
      uSunCol: { value: new THREE.Color(0xffc978) }, uMoonCol: { value: new THREE.Color(0) }, uSunDir: { value: new THREE.Vector3(-0.74, 0.13, 0.34) },
      uMoonDir: { value: new THREE.Vector3(0.42, 0.55, -0.46) }, uFog: { value: new THREE.Color(0xe69a76) }, uFogD: { value: 0.0024 }, uNight: { value: 0 }
    };
    var waterMat = new THREE.ShaderMaterial({
      uniforms: waterU, fog: false,
      vertexShader: [
        "attribute float aDepth;",
        "uniform float uTime;",
        "varying vec3 vWorld; varying float vDepth; varying vec3 vNrm; varying float vH;",
        "void main(){",
        "  vec3 p = position;",
        "  float amp = clamp(aDepth * 0.55 + 0.12, 0.1, 1.0);",
        "  float f1 = p.x * 0.235 + p.z * 0.152 + uTime * 1.05;",
        "  float f2 = p.x * -0.171 + p.z * 0.311 + uTime * 1.5;",
        "  float f3 = p.x * 0.62 - p.z * 0.48 + uTime * 2.15;",
        "  float f4 = p.x * 1.31 + p.z * 1.07 + uTime * 3.1;",
        "  float h = (sin(f1) * 0.34 + sin(f2) * 0.2 + sin(f3) * 0.1) * amp;",
        "  float dx = (cos(f1) * 0.235 * 0.34 - cos(f2) * 0.171 * 0.2 + cos(f3) * 0.62 * 0.1) * amp;",
        "  float dz = (cos(f1) * 0.152 * 0.34 + cos(f2) * 0.311 * 0.2 - cos(f3) * 0.48 * 0.1) * amp;",
        "  dx += cos(f4) * 0.035 * amp; dz += cos(f4) * 0.028 * amp;",
        "  p.y += h;",
        "  vNrm = normalize(vec3(-dx * 2.6, 1.0, -dz * 2.6));",
        "  vH = h; vDepth = aDepth;",
        "  vec4 wp = modelMatrix * vec4(p, 1.0); vWorld = wp.xyz;",
        "  gl_Position = projectionMatrix * viewMatrix * wp;",
        "}"
      ].join("\n"),
      fragmentShader: [
        "uniform float uTime, uFogD, uNight;",
        "uniform vec3 uDeep, uShallow, uTop, uMid, uHorizon, uSunCol, uMoonCol, uFog, uSunDir, uMoonDir;",
        "varying vec3 vWorld; varying float vDepth; varying vec3 vNrm; varying float vH;",
        "void main(){",
        "  vec3 V = normalize(cameraPosition - vWorld);",
        "  vec3 n = normalize(vNrm);",
        "  float t = uTime;",
        "  // fine ripple normals",
        "  vec2 q = vWorld.xz;",
        "  float r1 = cos(q.x * 0.85 + q.y * 0.62 + t * 2.6) + cos(q.x * -0.5 + q.y * 1.31 + t * 3.3);",
        "  float r2 = cos(q.x * 1.9 - q.y * 0.7 + t * 3.9) + cos(q.x * 0.4 + q.y * 2.3 - t * 2.9);",
        "  n = normalize(n + vec3(r1 * 0.055, 0.0, r2 * 0.055));",
        "  float ndv = max(dot(n, V), 0.0);",
        "  float fres = pow(1.0 - ndv, 4.0) * 0.88 + 0.03;",
        "  vec3 R = reflect(-V, n);",
        "  float ry = clamp(R.y, 0.0, 1.0);",
        "  vec3 sky = mix(uHorizon, uMid, smoothstep(0.0, 0.22, ry));",
        "  sky = mix(sky, uTop, smoothstep(0.2, 0.8, ry));",
        "  float sd = max(dot(R, uSunDir), 0.0);",
        "  float md = max(dot(R, uMoonDir), 0.0);",
        "  vec3 spec = uSunCol * (pow(sd, 260.0) * 5.0 + pow(sd, 26.0) * 0.35) + uMoonCol * (pow(md, 180.0) * 2.6 + pow(md, 18.0) * 0.2) * uNight;",
        "  float sh = exp(-vDepth * 0.55);",
        "  vec3 body = mix(uDeep, uShallow, sh * 0.72 + 0.05);",
        "  // a little sub-surface glow on wave crests",
        "  body += uShallow * 0.22 * smoothstep(0.05, 0.45, vH) * sh;",
        "  vec3 col = mix(body, sky, fres) + spec;",
        "  // shoreline foam",
        "  float nz = sin(q.x * 0.7 + t * 0.8) * 0.5 + sin(q.y * 0.83 - t * 0.65 + 1.9) * 0.5;",
        "  float shore = smoothstep(1.15, 0.0, vDepth + nz * 0.22 + vH * 0.5);",
        "  float band = smoothstep(0.62, 0.94, sin(vDepth * 7.5 - t * 1.7 + nz * 1.6) * 0.5 + 0.5) * smoothstep(2.4, 0.3, vDepth);",
        "  float foam = clamp(shore * 0.95 + band * 0.65, 0.0, 1.0);",
        "  vec3 foamCol = mix(uHorizon, vec3(1.0), 0.55) * (0.55 + 0.45 * uSunCol / max(max(uSunCol.r, uSunCol.g), max(uSunCol.b, 0.05)) ) ;",
        "  foamCol = mix(foamCol, vec3(0.55, 0.8, 0.95), uNight);",
        "  col = mix(col, foamCol * 1.05, foam * 0.85);",
        "  float dist = length(cameraPosition - vWorld);",
        "  float ff = 1.0 - exp(-uFogD * uFogD * dist * dist);",
        "  col = mix(col, uFog, clamp(ff, 0.0, 1.0));",
        "  gl_FragColor = vec4(col, 1.0);",
        "}"
      ].join("\n")
    });
    var water = new THREE.Mesh(wg, waterMat);
    water.frustumCulled = false; water.renderOrder = -1;
    world.group.add(water);
    world.water = water; world.waterU = waterU; world.waterMat = waterMat;

    /* ---------- forge deck (procedural, vertex-coloured) ---------- */
    var deck = new Batch();
    var cDeck = rgbRaw(0x2c3a4a), cDeck2 = rgbRaw(0x26333f), cSeam = rgbRaw(0x16202b), cRim = rgbRaw(0x1b2632), cSkirt = rgbRaw(0x161f29);
    var cHaz = rgb(0xd9a52c), cGlowT = rgb(0x36e2d6), cGold = rgb(0xd8a63a), cStep = rgbRaw(0x222e3b), cPlinth = rgbRaw(0x2a3746);
    var DY = W.DECK_Y;
    var DSEG = 64;
    // deck top bands
    deck.band(0, 0, 7.9, 8.7, DY, DY, DSEG, cSeam, 0);
    deck.band(0, 0, 8.7, 12.8, DY, DY, DSEG, cDeck, 0, function (i) { return i % 2 === 1; });
    deck.band(0, 0, 8.7, 12.8, DY, DY, DSEG, cDeck2, 0, function (i) { return i % 2 !== 1; });
    deck.band(0, 0, 12.8, 13.28, DY + 0.01, DY + 0.01, DSEG, cGlowT, 0.95);
    deck.band(0, 0, 13.28, 16.6, DY, DY, DSEG, cDeck, 0);
    deck.band(0, 0, 16.6, 17.05, DY, DY, DSEG, cSeam, 0);
    deck.band(0, 0, 17.05, 27.3, DY, DY, DSEG, cDeck, 0, function (i) { return (i % 8) > 3; });
    deck.band(0, 0, 17.05, 27.3, DY, DY, DSEG, cDeck2, 0, function (i) { return (i % 8) <= 3; });
    deck.band(0, 0, 27.3, 27.85, DY + 0.02, DY + 0.02, DSEG, cHaz, 0, function (i) { return i % 2 === 1; });
    deck.band(0, 0, 27.3, 27.85, DY + 0.02, DY + 0.02, DSEG, cSeam, 0, function (i) { return i % 2 !== 1; });
    deck.band(0, 0, 27.85, 29.0, DY + 0.09, DY + 0.09, DSEG, cRim, 0);
    // radial seams on the deck
    for (var sp = 0; sp < 16; sp++) {
      var sa = sp / 16 * TAU + 0.05, cs = Math.cos(sa), ss = Math.sin(sa);
      var tx = -ss * 0.09, tz = cs * 0.09;
      deck.quad(cs * 8.7 - tx, DY + 0.012, ss * 8.7 - tz, cs * 8.7 + tx, DY + 0.012, ss * 8.7 + tz,
                cs * 27.3 + tx, DY + 0.012, ss * 27.3 + tz, cs * 27.3 - tx, DY + 0.012, ss * 27.3 - tz, cSeam, 0);
    }
    // glow spokes to each pad
    for (var gp = 0; gp < 8; gp++) {
      var ga = W.padAngle(gp), gc = Math.cos(ga), gs = Math.sin(ga);
      var gtx = -gs * 0.16, gtz = gc * 0.16;
      deck.quad(gc * 7.9 - gtx, DY + 0.015, gs * 7.9 - gtz, gc * 7.9 + gtx, DY + 0.015, gs * 7.9 + gtz,
                gc * 12.8 + gtx, DY + 0.015, gs * 12.8 + gtz, gc * 12.8 - gtx, DY + 0.015, gs * 12.8 - gtz, cGlowT, 0.75);
    }
    // outer wall + skirt
    function skirt() {
      for (var i = 0; i < DSEG; i++) {
        var a0 = i / DSEG * TAU, a1 = (i + 1) / DSEG * TAU;
        var x0 = Math.cos(a0), z0 = Math.sin(a0), x1 = Math.cos(a1), z1 = Math.sin(a1);
        // outer vertical wall
        deck.quad(x0 * 29.0, DY + 0.09, z0 * 29.0, x1 * 29.0, DY + 0.09, z1 * 29.0,
                  x1 * 29.0, DY - 0.35, z1 * 29.0, x0 * 29.0, DY - 0.35, z0 * 29.0, cRim, 0);
        // sloped skirt down to the sand
        deck.quad(x0 * 29.0, DY - 0.35, z0 * 29.0, x1 * 29.0, DY - 0.35, z1 * 29.0,
                  x1 * 31.1, DY - 2.15, z1 * 31.1, x0 * 31.1, DY - 2.15, z0 * 31.1, cSkirt, 0);
        // glow notch on the wall
        if (i % 8 === 0) {
          deck.quad(x0 * 29.03, DY + 0.02, z0 * 29.03, x1 * 29.03, DY + 0.02, z1 * 29.03,
                    x1 * 29.03, DY - 0.18, z1 * 29.03, x0 * 29.03, DY - 0.18, z0 * 29.03, cGlowT, 0.85);
        }
      }
    }
    skirt();
    // lantern plinth (octagonal dais)
    for (var pi2 = 0; pi2 < 8; pi2++) {
      var pa0 = pi2 / 8 * TAU, pa1 = (pi2 + 1) / 8 * TAU;
      var p0x = Math.cos(pa0), p0z = Math.sin(pa0), p1x = Math.cos(pa1), p1z = Math.sin(pa1);
      // step 1 wall: r 8.6 -> 7.9, DY -> DY+0.55
      deck.quad(p0x * 8.6, DY, p0z * 8.6, p1x * 8.6, DY, p1z * 8.6, p1x * 7.9, DY + 0.55, p1z * 7.9, p0x * 7.9, DY + 0.55, p0z * 7.9, cStep, 0);
      // step 1 top
      deck.quad(p0x * 7.9, DY + 0.55, p0z * 7.9, p1x * 7.9, DY + 0.55, p1z * 7.9, p1x * 7.2, DY + 0.55, p1z * 7.2, p0x * 7.2, DY + 0.55, p0z * 7.2, cPlinth, 0);
      // step 2 wall
      deck.quad(p0x * 7.2, DY + 0.55, p0z * 7.2, p1x * 7.2, DY + 0.55, p1z * 7.2, p1x * 6.7, DY + 0.95, p1z * 6.7, p0x * 6.7, DY + 0.95, p0z * 6.7, cStep, 0);
      // top ring: gold trim + dark top
      deck.quad(p0x * 6.7, DY + 0.95, p0z * 6.7, p1x * 6.7, DY + 0.95, p1z * 6.7, p1x * 6.1, DY + 0.95, p1z * 6.1, p0x * 6.1, DY + 0.95, p0z * 6.1, cGold, 0);
      deck.quad(p0x * 6.1, DY + 0.95, p0z * 6.1, p1x * 6.1, DY + 0.95, p1z * 6.1, p1x * 5.3, DY + 0.95, p1z * 5.3, p0x * 5.3, DY + 0.95, p0z * 5.3, cDeck2, 0);
      // teal glow channel on top
      deck.quad(p0x * 5.3, DY + 0.955, p0z * 5.3, p1x * 5.3, DY + 0.955, p1z * 5.3, p1x * 4.9, DY + 0.955, p1z * 4.9, p0x * 4.9, DY + 0.955, p0z * 4.9, cGlowT, 1.0);
      deck.quad(p0x * 4.9, DY + 0.95, p0z * 4.9, p1x * 4.9, DY + 0.95, p1z * 4.9, p1x * 4.1, DY + 0.95, p1z * 4.1, p0x * 4.1, DY + 0.95, p0z * 4.1, cRim, 0);
    }
    // pad sockets (glow ring + target mark under each foundation pad)
    for (var pk = 0; pk < 8; pk++) {
      var pp = W.padPos(pk);
      deck.band(pp.x, pp.z, 4.55, 5.05, DY + 0.012, DY + 0.012, 28, cSeam, 0);
    }
    var deckMat = ML.makeMaterial({ flatShading: true, roughness: 0.62, metalness: 0.32, normalScale: 0.38, glow: 2.4 });
    var deckMesh = deck.build(deckMat);
    world.group.add(deckMesh);

    /* ---------- merged static props ---------- */
    var props = new Batch();
    var m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), e3 = new THREE.Euler(), v3 = new THREE.Vector3(), s3 = new THREE.Vector3();
    function place(name, x, z, yawDeg, scale, opts) {
      opts = opts || {};
      var def = ML.defs[name]; if (!def) return null;
      var y = opts.y != null ? opts.y : W.groundHeight(x, z);
      if (opts.terrain) y = W.terrainHeight(x, z);
      e3.set(opts.rx || 0, (yawDeg || 0) * Math.PI / 180, opts.rz || 0, "YXZ");
      q4.setFromEuler(e3);
      v3.set(x, y + (opts.dy || 0), z);
      s3.set(scale, scale, scale);
      m4.compose(v3, q4, s3);
      props.addGeometry(ML.geoms[name], m4, opts.tint || 1);
      if (opts.collide) world.colliders.push({ x: x, z: z, r: opts.collide });
      return { x: x, y: y, z: z };
    }
    world.place = place;
    // build pads (foundation pads at ring)
    for (var pj = 0; pj < 8; pj++) {
      var pd = W.padPos(pj);
      var yawToCentre = W.yawTo(-pd.x, -pd.z) * 180 / Math.PI;
      place("foundation_t0", pd.x, pd.z, yawToCentre, 0.86, { y: DY });
      world.pads.push({ x: pd.x, z: pd.z, yaw: W.yawTo(-pd.x, -pd.z), top: W.PAD_TOP });
    }
    // ---- camp (south-west beach) ----
    place("outpost_pod_t0", -39.5, 25.5, 128, 0.85, { collide: 5.6 });
    place("hab_room_t0", -24.5, 39.5, 145, 0.7, { collide: 7.4 });
    place("fabricator_t0", -32.2, 22.6, 120, 1.2, { collide: 2.4 });
    place("chest_t1", -28.0, 25.0, 40, 1.0, { collide: 1.9 });
    place("chest_t1", -30.2, 29.4, -30, 1.0, { collide: 1.9 });
    place("locker_t0", -36.0, 32.4, 150, 1.0, { collide: 1.7 });
    place("tank_small_t1", -42.0, 33.0, 160, 0.9, { collide: 2.8 });
    place("water_filter_t1", -43.8, 27.4, 140, 0.9, { collide: 2.6 });
    place("power_pole_t1", -20.5, 25.0, 0, 1.0, { collide: 0.8 });
    place("bed_t0", -44.5, 20.5, 115, 1.0, { collide: 2.2 });
    place("pipe_t1", -35.6, 27.0, 60, 0.7, { y: W.groundHeight(-35.6, 27.0) + 0.2 });
    place("mule_t2", -15.5, 34.5, 118, 0.9, { collide: 4.4 });
    place("dart_t1", -11.0, 42.5, 150, 1.15, { collide: 2.8 });
    // ---- old annex (east-north) ----
    place("corridor_t0", 36.5, -25.0, 150, 0.7, { collide: 4.6 });
    place("airlock_t0", 42.2, -20.6, 130, 0.78, { collide: 4.4 });
    place("tank_large_t2", 33.0, -32.0, 20, 0.68, { collide: 4.8 });
    place("silo_t2", 43.5, -30.0, 40, 0.62, { collide: 3.2 });
    place("pipe_t1", 38.2, -28.6, -20, 0.8, { y: W.groundHeight(38.2, -28.6) + 0.4 });
    place("chest_t1", 38.6, -21.8, 10, 1.0, { collide: 1.9 });
    place("power_pole_t1", 30.5, -21.5, 0, 1.0, { collide: 0.8 });
    place("kite_t2", 24.5, 37.5, 35, 0.8, { rx: 0.16, rz: 0.22, collide: 4.2 });
    // water props (float at water level)
    place("needle_t2", -57.0, -35.0, 115, 1.1, { y: -0.9, rz: 0.04, collides: 0 });
    place("plunge_t3", 53.0, 24.0, 165, 0.9, { y: -1.6 });
    // NPC spots are kept for game.js
    world.npcSpots = [
      { name: "Captain Vesna Orlov", model: "orlov", x: -29.4, z: 27.4, yaw: 140, lines: ["The Lantern is holding. Keep the forge warm.", "Every machine in the ring buys us another minute."] },
      { name: "Dov Hallan", model: "dov", x: -30.8, z: 35.0, yaw: 120, lines: ["I hear the Warden on the radio. Low and long.", "Tide comes in fast tonight. Watch the west shallows."] }
    ];
    // ---- far islets ----
    function isletProp(name, ix, iz, yawDeg, scale, dy) {
      var y = W.terrainHeight(ix, iz) + (dy || 0);
      var yy = y;
      if (yy < 2) yy = 2;
      place(name, ix, iz, yawDeg, scale, { y: yy - 0.4 });
    }
    isletProp("observatory_t1", -110, -76, 40, 0.86);
    isletProp("water_filter_t1", -98, -64, 20, 1.2);
    isletProp("refinery_t2", 95, -94, 25, 1.5);
    isletProp("silo_t2", 103, -84, 0, 1.0);
    isletProp("wind_t1", 110, -101, 0, 1.0);
    isletProp("ropeway_t2", 126, 61, 15, 1.2);
    isletProp("tank_large_t2", 133, 68, 50, 0.9);
    isletProp("power_pole_t1", -82, 112, 0, 1.3);
    var propMat = ML.makeMaterial({ flatShading: true, roughness: 0.74, metalness: 0.18, normalScale: 0.42, glow: 2.5 });
    var propMesh = props.build(propMat);
    propMesh.frustumCulled = false;
    world.group.add(propMesh);
    world.propMesh = propMesh;

    /* ---------- the Lantern (Keeper model + glow) ---------- */
    var lantern = new THREE.Group();
    lantern.position.set(0, DY + 0.95, 0);
    var keeper = ML.mesh("keeper", { mat: ML.makeMaterial({ glow: 1.35, color: 0xffd2a2 }), scale: 1.55 });
    keeper.castShadow = true;
    lantern.add(keeper);
    var glowTex = FX.glowTexture("rgba(255,236,190,0.95)", "rgba(255,170,80,0.22)");
    var coreMat = new THREE.SpriteMaterial({ map: glowTex, color: 0xffd28a, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, opacity: 0.9 });
    var core = new THREE.Sprite(coreMat); core.scale.set(9, 12.5, 1); core.position.y = 11.5; lantern.add(core);
    var haloMat = new THREE.SpriteMaterial({ map: FX.glowTexture("rgba(120,235,255,0.5)", "rgba(60,190,230,0.12)"), color: 0x9fe8ff, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, opacity: 0.55 });
    var halo = new THREE.Sprite(haloMat); halo.scale.set(32, 20, 1); halo.position.y = 10; lantern.add(halo);
    world.group.add(lantern);
    world.lantern = lantern; world.core = core; world.halo = halo;
    var lantLight = new THREE.PointLight(0xffc27a, 3.4, 62, 1.5);
    lantLight.position.set(0, DY + 13.5, 0);
    scene.add(lantLight);
    world.lanternLight = lantLight;
    var forgeLight = new THREE.PointLight(0xffb060, 0, 30, 1.6);
    forgeLight.position.set(0, 10, 0); scene.add(forgeLight);
    world.forgeLight = forgeLight;
    world.lanternPos = new THREE.Vector3(0, DY + 0.95, 0);

    /* ---------- environment state ---------- */
    var env = { w: [1, 0, 0], t: [1, 0, 0], speed: 1.2, cur: { c: {}, n: {}, v: {} } };
    world.env = env;
    world.setTime = function (name) {
      var t = name === "night" ? [0, 1, 0] : name === "dawn" ? [0, 0, 1] : [1, 0, 0];
      env.t = t;
    };
    world.snapTime = function (name) { world.setTime(name); env.w = env.t.slice(); };
    var vA = new THREE.Vector3(), cA = new THREE.Color();
    function C(target, a, b, c, w) { target.setRGB(a[0] * w[0] + b[0] * w[1] + c[0] * w[2], a[1] * w[0] + b[1] * w[1] + c[1] * w[2], a[2] * w[0] + b[2] * w[1] + c[2] * w[2]); }
    function V(target, a, b, c, w) { target.set(a[0] * w[0] + b[0] * w[1] + c[0] * w[2], a[1] * w[0] + b[1] * w[1] + c[1] * w[2], a[2] * w[0] + b[2] * w[1] + c[2] * w[2]).normalize(); }
    function N(a, b, c, w, key) { return a.n[key] * w[0] + b.n[key] * w[1] + c.n[key] * w[2]; }

    world.update = function (dt, camera, post, t) {
      world.camera = camera;
      // blend weights toward target
      var k = 1 - Math.exp(-dt * env.speed);
      var sum = 0;
      for (var i = 0; i < 3; i++) { env.w[i] += (env.t[i] - env.w[i]) * k; sum += env.w[i]; }
      if (sum > 0) for (var j = 0; j < 3; j++) env.w[j] /= sum;
      var w = env.w, A = PP.dusk, B = PP.night, D = PP.dawn;
      // sky
      skyU.uTop.value.setRGB(A.c.top[0] * w[0] + B.c.top[0] * w[1] + D.c.top[0] * w[2], A.c.top[1] * w[0] + B.c.top[1] * w[1] + D.c.top[1] * w[2], A.c.top[2] * w[0] + B.c.top[2] * w[1] + D.c.top[2] * w[2]);
      skyU.uMid.value.setRGB(A.c.mid[0] * w[0] + B.c.mid[0] * w[1] + D.c.mid[0] * w[2], A.c.mid[1] * w[0] + B.c.mid[1] * w[1] + D.c.mid[1] * w[2], A.c.mid[2] * w[0] + B.c.mid[2] * w[1] + D.c.mid[2] * w[2]);
      skyU.uHorizon.value.setRGB(A.c.horizon[0] * w[0] + B.c.horizon[0] * w[1] + D.c.horizon[0] * w[2], A.c.horizon[1] * w[0] + B.c.horizon[1] * w[1] + D.c.horizon[1] * w[2], A.c.horizon[2] * w[0] + B.c.horizon[2] * w[1] + D.c.horizon[2] * w[2]);
      skyU.uSunCol.value.setRGB(A.c.sunCol[0] * w[0] + B.c.sunCol[0] * w[1] + D.c.sunCol[0] * w[2], A.c.sunCol[1] * w[0] + B.c.sunCol[1] * w[1] + D.c.sunCol[1] * w[2], A.c.sunCol[2] * w[0] + B.c.sunCol[2] * w[1] + D.c.sunCol[2] * w[2]);
      skyU.uMoonCol.value.setRGB(A.c.moonCol[0] * w[0] + B.c.moonCol[0] * w[1] + D.c.moonCol[0] * w[2], A.c.moonCol[1] * w[0] + B.c.moonCol[1] * w[1] + D.c.moonCol[1] * w[2], A.c.moonCol[2] * w[0] + B.c.moonCol[2] * w[1] + D.c.moonCol[2] * w[2]);
      skyU.uCloud.value.setRGB(A.c.cloud[0] * w[0] + B.c.cloud[0] * w[1] + D.c.cloud[0] * w[2], A.c.cloud[1] * w[0] + B.c.cloud[1] * w[1] + D.c.cloud[1] * w[2], A.c.cloud[2] * w[0] + B.c.cloud[2] * w[1] + D.c.cloud[2] * w[2]);
      V(skyU.uSunDir.value, A.v.sun, B.v.sun, D.v.sun, w);
      V(skyU.uMoonDir.value, A.v.moon, B.v.moon, D.v.moon, w);
      skyU.uStars.value = N(A, B, D, w, "stars");
      skyU.uNight.value = N(A, B, D, w, "night");
      skyU.uCloudAmt.value = N(A, B, D, w, "cloudAmt");
      skyU.uTime.value = t;
      // water
      waterU.uTime.value = t;
      waterU.uDeep.value.setRGB(A.c.deep[0] * w[0] + B.c.deep[0] * w[1] + D.c.deep[0] * w[2], A.c.deep[1] * w[0] + B.c.deep[1] * w[1] + D.c.deep[1] * w[2], A.c.deep[2] * w[0] + B.c.deep[2] * w[1] + D.c.deep[2] * w[2]);
      waterU.uShallow.value.setRGB(A.c.shallow[0] * w[0] + B.c.shallow[0] * w[1] + D.c.shallow[0] * w[2], A.c.shallow[1] * w[0] + B.c.shallow[1] * w[1] + D.c.shallow[1] * w[2], A.c.shallow[2] * w[0] + B.c.shallow[2] * w[1] + D.c.shallow[2] * w[2]);
      waterU.uTop.value.copy(skyU.uTop.value); waterU.uMid.value.copy(skyU.uMid.value); waterU.uHorizon.value.copy(skyU.uHorizon.value);
      waterU.uSunCol.value.copy(skyU.uSunCol.value); waterU.uMoonCol.value.copy(skyU.uMoonCol.value);
      waterU.uSunDir.value.copy(skyU.uSunDir.value); waterU.uMoonDir.value.copy(skyU.uMoonDir.value);
      waterU.uNight.value = skyU.uNight.value;
      // fog
      scene.fog.color.setRGB(A.c.fog[0] * w[0] + B.c.fog[0] * w[1] + D.c.fog[0] * w[2], A.c.fog[1] * w[0] + B.c.fog[1] * w[1] + D.c.fog[1] * w[2], A.c.fog[2] * w[0] + B.c.fog[2] * w[1] + D.c.fog[2] * w[2]);
      scene.fog.density = N(A, B, D, w, "fogD");
      waterU.uFog.value.copy(scene.fog.color); waterU.uFogD.value = scene.fog.density;
      // lights
      hemi.color.setRGB(A.c.hemiSky[0] * w[0] + B.c.hemiSky[0] * w[1] + D.c.hemiSky[0] * w[2], A.c.hemiSky[1] * w[0] + B.c.hemiSky[1] * w[1] + D.c.hemiSky[1] * w[2], A.c.hemiSky[2] * w[0] + B.c.hemiSky[2] * w[1] + D.c.hemiSky[2] * w[2]);
      hemi.groundColor.setRGB(A.c.hemiGround[0] * w[0] + B.c.hemiGround[0] * w[1] + D.c.hemiGround[0] * w[2], A.c.hemiGround[1] * w[0] + B.c.hemiGround[1] * w[1] + D.c.hemiGround[1] * w[2], A.c.hemiGround[2] * w[0] + B.c.hemiGround[2] * w[1] + D.c.hemiGround[2] * w[2]);
      hemi.intensity = N(A, B, D, w, "hemiI");
      sun.color.setRGB(A.c.dirCol[0] * w[0] + B.c.dirCol[0] * w[1] + D.c.dirCol[0] * w[2], A.c.dirCol[1] * w[0] + B.c.dirCol[1] * w[1] + D.c.dirCol[1] * w[2], A.c.dirCol[2] * w[0] + B.c.dirCol[2] * w[1] + D.c.dirCol[2] * w[2]);
      sun.intensity = N(A, B, D, w, "dirI");
      V(vA, A.v.dirPos, B.v.dirPos, D.v.dirPos, w);
      sun.position.set(vA.x * 120, Math.max(8, vA.y * 120), vA.z * 120);
      // lantern pulse & sky follow
      if (camera) sky.position.copy(camera.position);
      var nightAmt = skyU.uNight.value;
      var flick = 0.9 + 0.1 * Math.sin(t * 7.3) * Math.sin(t * 3.1 + 1.2);
      lantLight.intensity = (2.2 + nightAmt * 2.6) * flick * (world.lanternBoost || 1);
      lantLight.color.setRGB(1.0, 0.72 + 0.06 * nightAmt, 0.44 + 0.22 * nightAmt);
      core.material.opacity = (0.4 + 0.14 * nightAmt) * flick;
      core.scale.set(8 + 2 * flick, 11.5 + 2.5 * flick, 1);
      halo.material.opacity = 0.2 + 0.18 * nightAmt;
      world.lantern.rotation.y += dt * 0.12;
      // post
      if (post) {
        post.u.uExposure.value = N(A, B, D, w, "exposure") * (world.exposureMul || 1);
        post.u.uBloom.value = N(A, B, D, w, "bloom");
        post.u.uVig.value = N(A, B, D, w, "vig");
      }
      world.nightAmt = nightAmt;
      world.sunDir = vA;
    };

    world.snapTime("dusk");
    return world;
  };

  window.TLWorld = W;
})();
