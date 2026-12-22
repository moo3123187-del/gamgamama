/* Starlift Program — 3D flight view (Three.js via the local three.min.js).
   Renders the rocket, launch complex, sky, planets, moons, station, EVA, flags and rover.
   Original code and procedural art. Falls back to the 2D view in game.js when WebGL is missing. */
(function () {
  "use strict";
  var T = window.THREE, D = window.SLData;
  var PARTS = D ? D.PARTS : {}, C = D ? D.CONST : {};
  var S = window.SL3D = window.SL3D || {};
  var TAU = Math.PI * 2;
  var renderer = null, scene = null, camera = null, canvas = null, failed = false;
  var active = false, W = 1, H = 1, VW = 1, VH = 1, pixelRatio = 1;
  var cam = { yaw: 0.42, pitch: 0.15, zoom: 1 };
  var last = { calls: 0, tris: 0, webgl: 0, body: "", mode: "rocket", built: false };
  var clockT = 0, lastKey = "";

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function smoothstep(a, b, x) { var t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }
  function hex(h) {
    h = String(h || "#ffffff").replace("#", "");
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    var n = parseInt(h, 16) || 0;
    return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255];
  }
  function mixc(a, b, t) { return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)]; }
  function css(c, a) { return "rgba(" + Math.round(clamp(c[0], 0, 1) * 255) + "," + Math.round(clamp(c[1], 0, 1) * 255) + "," + Math.round(clamp(c[2], 0, 1) * 255) + "," + (a == null ? 1 : a) + ")"; }
  function prng(seed) { var s = (seed >>> 0) || 1; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  function rgbHex(c) { function h2(v) { var n = Math.round(clamp(v, 0, 1) * 255).toString(16); return n.length < 2 ? "0" + n : n; } return "#" + h2(c[0]) + h2(c[1]) + h2(c[2]); }
  function makeCanvas(w, h, draw) { var c = document.createElement("canvas"); c.width = w; c.height = h; draw(c.getContext("2d"), w, h); return c; }
  function canvasTex(w, h, draw) { return new T.CanvasTexture(makeCanvas(w, h, draw)); }

  var matC = {}, basicC = {};
  function lam(color, opts) {
    var key = color + "|" + (opts ? JSON.stringify(opts) : "");
    if (!matC[key]) { var p = { color: color }; if (opts) for (var k in opts) p[k] = opts[k]; matC[key] = new T.MeshLambertMaterial(p); }
    return matC[key];
  }
  function bas(color, opts) {
    var key = color + "|" + (opts ? JSON.stringify(opts) : "");
    if (!basicC[key]) { var p = { color: color }; if (opts) for (var k in opts) p[k] = opts[k]; basicC[key] = new T.MeshBasicMaterial(p); }
    return basicC[key];
  }
  function mesh(parent, geo, mat, x, y, z) { var m = new T.Mesh(geo, mat); m.position.set(x || 0, y || 0, z || 0); parent.add(m); return m; }
  function box(parent, w, h, d, color, x, y, z, ry) { var m = mesh(parent, new T.BoxGeometry(w, h, d), lam(color), x, y, z); if (ry) m.rotation.y = ry; return m; }
  function cyl(parent, rt, rb, h, color, x, y, z, seg, open) { return mesh(parent, new T.CylinderGeometry(rt, rb, h, seg || 12, 1, !!open), lam(color), x, y, z); }
  function sph(parent, r, color, x, y, z, sx, sy, sz, opts) { var m = mesh(parent, new T.SphereGeometry(r, opts && opts.seg || 14, opts && opts.rings || 10), lam(color, opts && opts.mat), x, y, z); if (sx != null) m.scale.set(sx, sy == null ? sx : sy, sz == null ? sx : sz); return m; }
  function prismGeo(x0, yA0, yA1, x1, yB0, yB1, thick) {
    var z = thick / 2;
    var v = [x0, yA0, -z, x0, yA1, -z, x1, yB1, -z, x1, yB0, -z, x0, yA0, z, x0, yA1, z, x1, yB1, z, x1, yB0, z];
    var idx = [0, 1, 2, 0, 2, 3, 4, 6, 5, 4, 7, 6, 0, 4, 5, 0, 5, 1, 3, 2, 6, 3, 6, 7, 1, 5, 6, 1, 6, 2, 0, 3, 7, 0, 7, 4];
    var g = new T.BufferGeometry();
    g.setAttribute("position", new T.BufferAttribute(new Float32Array(v), 3));
    g.setIndex(idx); g.computeVertexNormals();
    return g;
  }
  function disposeGeos(root) {
    root.traverse(function (o) {
      if (o.geometry) o.geometry.dispose();
      if (o.isSprite && o.material && o.material.__own) { if (o.material.map && o.material.map.__own) o.material.map.dispose(); o.material.dispose(); }
    });
  }

  /* ------------------------------------------------------------ textures */
  var TX = {};
  function buildTextures() {
    TX.soft = canvasTex(64, 64, function (x) {
      var g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
      g.addColorStop(0, "rgba(255,255,255,1)"); g.addColorStop(0.35, "rgba(255,255,255,.65)"); g.addColorStop(1, "rgba(255,255,255,0)");
      x.fillStyle = g; x.fillRect(0, 0, 64, 64);
    });
    TX.smoke = canvasTex(64, 64, function (x) {
      var g = x.createRadialGradient(32, 32, 2, 32, 32, 32);
      g.addColorStop(0, "rgba(255,255,255,.9)"); g.addColorStop(0.5, "rgba(255,255,255,.45)"); g.addColorStop(1, "rgba(255,255,255,0)");
      x.fillStyle = g; x.fillRect(0, 0, 64, 64);
    });
    TX.flame = canvasTex(32, 64, function (x) {
      var g = x.createLinearGradient(0, 0, 0, 64);
      g.addColorStop(0, "rgba(255,255,255,1)"); g.addColorStop(0.25, "rgba(255,255,255,.92)"); g.addColorStop(0.65, "rgba(255,255,255,.45)"); g.addColorStop(1, "rgba(255,255,255,0)");
      x.fillStyle = g; x.fillRect(0, 0, 32, 64);
    });
    TX.cloud = canvasTex(128, 96, function (x) {
      var R = prng(551);
      for (var i = 0; i < 18; i++) {
        var cx = 20 + R() * 88, cy = 30 + R() * 36, r = 14 + R() * 20;
        var g = x.createRadialGradient(cx, cy, 0, cx, cy, r);
        g.addColorStop(0, "rgba(255,255,255,.92)"); g.addColorStop(0.55, "rgba(250,252,255,.6)"); g.addColorStop(1, "rgba(255,255,255,0)");
        x.fillStyle = g; x.fillRect(cx - r, cy - r, r * 2, r * 2);
      }
    });
    TX.ring = canvasTex(128, 16, function (x) {
      var g = x.createLinearGradient(0, 0, 128, 0);
      g.addColorStop(0, "rgba(255,255,255,0)"); g.addColorStop(0.12, "rgba(255,255,255,.55)"); g.addColorStop(0.35, "rgba(255,255,255,.2)");
      g.addColorStop(0.55, "rgba(255,255,255,.7)"); g.addColorStop(0.72, "rgba(255,255,255,.18)"); g.addColorStop(0.9, "rgba(255,255,255,.45)"); g.addColorStop(1, "rgba(255,255,255,0)");
      x.fillStyle = g; x.fillRect(0, 0, 128, 16);
    });
    TX.chute = canvasTex(128, 64, function (x) {
      for (var i = 0; i < 8; i++) { x.fillStyle = i % 2 ? "#ffb454" : "#fff3dc"; x.fillRect(i * 16, 0, 16, 64); }
      x.fillStyle = "rgba(120,54,20,.25)"; x.fillRect(0, 40, 128, 2); x.fillRect(0, 54, 128, 2);
    });
  }

  /* ------------------------------------------------------------ sky, sun, stars */
  var skyMesh, skyMat, skyDirs = null, skyKey = "";
  var starsMat, starsObj, sunSprite, sunGlow, ambient, sunLight;

  function buildSky() {
    var g = new T.SphereGeometry(4500, 28, 18);
    var pos = g.attributes.position, cols = new Float32Array(pos.count * 3);
    skyDirs = new Float32Array(pos.count * 3);
    for (var i = 0; i < pos.count; i++) {
      var x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i), l = Math.sqrt(x * x + y * y + z * z) || 1;
      skyDirs[i * 3] = x / l; skyDirs[i * 3 + 1] = y / l; skyDirs[i * 3 + 2] = z / l;
    }
    g.setAttribute("color", new T.BufferAttribute(cols, 3));
    skyMat = new T.MeshBasicMaterial({ vertexColors: true, side: T.BackSide, depthWrite: false, fog: false });
    skyMesh = new T.Mesh(g, skyMat); skyMesh.frustumCulled = false; skyMesh.renderOrder = -100;
    scene.add(skyMesh);

    starsMat = new T.PointsMaterial({ color: 0xeaf2ff, size: 2.1, sizeAttenuation: false, transparent: true, opacity: 0.95, depthWrite: false, fog: false });
    var sp = new Float32Array(720 * 3), Rs = prng(90210);
    for (var s = 0; s < 720; s++) {
      var a = Rs() * TAU, e = Math.acos(2 * Rs() - 1), r = 4200;
      sp[s * 3] = Math.sin(e) * Math.cos(a) * r; sp[s * 3 + 1] = Math.cos(e) * r; sp[s * 3 + 2] = Math.sin(e) * Math.sin(a) * r;
    }
    var sg = new T.BufferGeometry(); sg.setAttribute("position", new T.BufferAttribute(sp, 3));
    starsObj = new T.Points(sg, starsMat); starsObj.frustumCulled = false; starsObj.renderOrder = -90;
    scene.add(starsObj);

    var sm = new T.SpriteMaterial({ map: TX.soft, color: 0xfff2cf, transparent: true, opacity: 1, depthWrite: false, fog: false, blending: T.AdditiveBlending });
    sunGlow = new T.Sprite(sm); sunGlow.scale.set(340, 340, 1); sunGlow.renderOrder = -88; scene.add(sunGlow);
    var dm = new T.SpriteMaterial({ map: TX.soft, color: 0xffffff, transparent: true, opacity: 1, depthWrite: false, fog: false });
    sunSprite = new T.Sprite(dm); sunSprite.scale.set(120, 120, 1); sunSprite.renderOrder = -87; scene.add(sunSprite);
  }
  var SKY_STYLE = {
    verdant: { day: [0.56, 0.78, 0.95], zen: [0.09, 0.27, 0.62] },
    ember: { day: [0.78, 0.52, 0.38], zen: [0.24, 0.14, 0.15] },
    mire: { day: [0.58, 0.74, 0.66], zen: [0.12, 0.24, 0.26] },
    aurelia: { day: [0.9, 0.74, 0.5], zen: [0.34, 0.23, 0.12] }
  };
  function atmoStyle(body) { return SKY_STYLE[body.id] || { day: [0.32, 0.42, 0.56], zen: [0.05, 0.08, 0.16] }; }
  var skyHorizon = [0.02, 0.04, 0.1];
  /* Sky dome gradient follows the local up vector U of the camera, so the horizon stays level in 3D. */
  function updateSky(body, k, U) {
    var key = body.id + "|" + Math.round(k * 30) + "|" + Math.round(U.x * 180) + "," + Math.round(U.y * 180) + "," + Math.round(U.z * 180);
    if (key === skyKey) return;
    skyKey = key;
    var st = atmoStyle(body), glow = hex(body.glow && body.glow.indexOf("rgba") === 0 ? "#8fb8d8" : (body.glow || "#8fb8d8"));
    var spaceHor = [0.012, 0.02, 0.055], spaceZen = [0.004, 0.008, 0.022];
    var hor = mixc(st.day, spaceHor, 1 - k), zen = mixc(st.zen, spaceZen, 1 - k);
    if (k <= 0.01) hor = mixc(spaceHor, glow, 0.035);
    skyHorizon = hor;
    var cols = skyMesh.geometry.attributes.color, low = mixc(hor, [0, 0, 0], 0.62);
    for (var i = 0; i < skyDirs.length / 3; i++) {
      var h = skyDirs[i * 3] * U.x + skyDirs[i * 3 + 1] * U.y + skyDirs[i * 3 + 2] * U.z, c;
      if (h >= 0) c = mixc(hor, zen, smoothstep(0, 0.78, h));
      else c = mixc(hor, low, smoothstep(0, -0.4, h));
      cols.setXYZ(i, c[0], c[1], c[2]);
    }
    cols.needsUpdate = true;
    renderer.setClearColor(new T.Color(hor[0], hor[1], hor[2]));
  }

  /* ------------------------------------------------------------ planets (procedural textures) */
  var planets = {}, patches = {};
  function planetRadius(b) { return clamp(900 + b.radius * 0.004, 900, 2400); }
  function planetTex(b) {
    return canvasTex(512, 256, function (x) {
      var R = prng((b.id.length + 3) * 7919 + Math.round(b.radius));
      var c1 = hex(b.col), c2 = hex(b.col2);
      var g = x.createLinearGradient(0, 0, 0, 256);
      g.addColorStop(0, css(mixc(c2, [1, 1, 1], 0.22))); g.addColorStop(0.2, css(c1)); g.addColorStop(0.5, css(mixc(c1, c2, 0.35))); g.addColorStop(0.8, css(c2)); g.addColorStop(1, css(mixc(c2, [0.04, 0.05, 0.09], 0.45)));
      x.fillStyle = g; x.fillRect(0, 0, 512, 256);
      function blob(cx, cy, rx, ry, color, alpha) {
        x.globalAlpha = alpha == null ? 1 : alpha; x.fillStyle = color;
        for (var kk = -1; kk <= 1; kk++) { x.beginPath(); x.ellipse(cx + kk * 512, cy, rx, ry, 0, 0, TAU); x.fill(); }
        x.globalAlpha = 1;
      }
      var gas = b.id === "halcyon" || b.id === "nemeris";
      if (gas) {
        for (var i = 0; i < 26; i++) {
          var yy = 8 + i * 9.4 + (R() - 0.5) * 5, hh = 4 + R() * 9, cc = mixc(c1, c2, R());
          if (R() < 0.32) cc = mixc(cc, [1, 1, 1], 0.22 + R() * 0.12);
          blob(256, yy, 330, hh, css(cc), 0.5 + R() * 0.3);
        }
        var sx = b.id === "halcyon" ? 332 : 178, sy = b.id === "halcyon" ? 152 : 102;
        blob(sx, sy, 34, 13, css(mixc(c1, c2, 0.78)), 0.9); blob(sx, sy, 21, 8, css(mixc(c1, [1, 1, 1], 0.3)), 0.88);
      } else {
        var sea = b.id === "verdant" || b.id === "moss" || b.id === "mire";
        for (var k = 0; k < 30; k++) {
          var cx = R() * 512, cy = 30 + R() * 196, rx = 14 + R() * 54, ry = 8 + R() * 24;
          var base = sea ? c2 : (b.id === "ember" || b.id === "kiln" || b.id === "aurelia") ? mixc(c2, [0, 0, 0], 0.25) : mixc(c2, c1, R() * 0.55);
          blob(cx, cy, rx, ry, css(mixc(base, [1, 1, 1], R() * 0.16)), 0.5 + R() * 0.4);
        }
        if (b.id === "verdant") {
          for (var k2 = 0; k2 < 26; k2++) blob(R() * 512, 40 + R() * 180, 16 + R() * 50, 9 + R() * 26, css(mixc(c2, [0.12, 0.42, 0.2], R() * 0.55)), 0.85);
          for (var k2b = 0; k2b < 14; k2b++) blob(R() * 512, 44 + R() * 172, 10 + R() * 26, 6 + R() * 14, css(mixc(c2, [0.62, 0.58, 0.34], R() * 0.5)), 0.7);
          for (var ko = 0; ko < 18; ko++) blob(R() * 512, 36 + R() * 184, 16 + R() * 46, 8 + R() * 20, "rgba(34,98,152," + (0.5 + R() * 0.3) + ")", 1);
          for (var k3 = 0; k3 < 70; k3++) blob(R() * 512, 16 + R() * 224, 14 + R() * 40, 3.5 + R() * 8, "rgba(255,255,255," + (0.35 + R() * 0.4) + ")", 1);
        }
        if (b.id === "ember" || b.id === "kiln") { blob(R() * 512, 60 + R() * 130, 46, 12, "rgba(255,214,120,.4)", 1); }
        if (b.id === "moss") { for (var k4 = 0; k4 < 12; k4++) blob(R() * 512, 40 + R() * 176, 20 + R() * 40, 8 + R() * 18, "rgba(120,214,220,.5)", 1); }
        if (b.id === "mire") { for (var k5 = 0; k5 < 14; k5++) blob(R() * 512, 30 + R() * 196, 26 + R() * 46, 5 + R() * 8, "rgba(226,240,228,.28)", 1); }
        if (b.id !== "verdant" && (b.atmo || 0) > 0) { for (var k6 = 0; k6 < 24; k6++) blob(R() * 512, 18 + R() * 220, 14 + R() * 40, 4 + R() * 10, "rgba(255,255,255," + (0.16 + R() * 0.26) + ")", 1); }
        var catcha = b.id === "ember" || b.id === "kiln" || b.id === "aurelia";
        if (catcha) {
          for (var v = 0; v < 12; v++) blob(R() * 512, 20 + R() * 212, 40 + R() * 64, 2 + R() * 4, b.id === "aurelia" ? "rgba(120,74,34,.42)" : "rgba(40,12,8,.5)", 1);
          if (b.id !== "aurelia") blob(R() * 512, 60 + R() * 130, 28, 7, "rgba(255,190,90,.36)", 1);
        }
        if (!sea) {
          var craters = 56;
          for (var cr = 0; cr < craters; cr++) {
            var cx2 = R() * 512, cy2 = 16 + R() * 224, r2 = 3 + R() * 13;
            for (var kk2 = -1; kk2 <= 1; kk2++) {
              x.fillStyle = "rgba(0,0,0,.3)"; x.beginPath(); x.ellipse(cx2 + kk2 * 512, cy2, r2, r2 * 0.72, 0, 0, TAU); x.fill();
              x.strokeStyle = "rgba(255,255,255,.28)"; x.lineWidth = 1.4; x.beginPath(); x.ellipse(cx2 + kk2 * 512, cy2 - 0.8, r2, r2 * 0.72, 0, Math.PI * 1.05, Math.PI * 1.95); x.stroke();
            }
          }
        }
        if (b.id === "verdant" || b.id === "moss" || b.id === "tessaly" || b.id === "willow" || b.id === "sable" || b.id === "ember") {
          for (var p2 = 0; p2 < 16; p2++) {
            blob(R() * 512, 2 + R() * 16, 30 + R() * 44, 7 + R() * 8, "rgba(255,255,255," + (0.5 + R() * 0.35) + ")", 1);
            blob(R() * 512, 238 + R() * 16, 30 + R() * 44, 7 + R() * 8, "rgba(255,255,255," + (0.5 + R() * 0.35) + ")", 1);
          }
        }
      }
      for (var n = 0; n < 800; n++) {
        var a = 0.025 + R() * 0.05;
        x.fillStyle = R() < 0.5 ? "rgba(255,255,255," + a + ")" : "rgba(0,0,0," + a + ")";
        x.fillRect(R() * 512, R() * 256, 1 + R() * 2, 1 + R() * 2);
      }
    });
  }
  function glowColor(b) {
    var m = /rgba?\((\d+)\s*,\s*(\d+)\s*,\s*(\d+)/.exec(b.glow || "");
    if (!m) return 0x8fc8ff;
    return ((+m[1] & 255) << 16) | ((+m[2] & 255) << 8) | (+m[3] & 255);
  }
  function getPlanet(b) {
    if (planets[b.id]) return planets[b.id];
    var Rv = planetRadius(b), pivot = new T.Group();
    /* tilt the globe so mid-latitudes face up toward the rocket instead of a blank pole */
    var tilt = new T.Group(); tilt.rotation.x = 1.02; tilt.rotation.z = 0.2; pivot.add(tilt);
    var map = planetTex(b);
    var pm = new T.MeshLambertMaterial({ map: map });
    var meshP = new T.Mesh(new T.SphereGeometry(Rv, 72, 48), pm);
    tilt.add(meshP);
    var gc = glowColor(b), hasAir = (b.atmo || 0) > 0;
    var hOp = hasAir ? 0.16 : 0.085;
    var haloMat = new T.MeshBasicMaterial({ color: gc, transparent: true, opacity: hOp, side: T.BackSide, blending: T.AdditiveBlending, depthWrite: false, fog: false });
    haloMat.__base = hOp;
    var halo = mesh(pivot, new T.SphereGeometry(Rv * 1.04, 40, 28), haloMat, 0, 0, 0);
    var rim = null;
    if (hasAir) rim = mesh(pivot, new T.SphereGeometry(Rv * 1.085, 36, 24), new T.MeshBasicMaterial({ color: gc, transparent: true, opacity: 0.06, side: T.BackSide, blending: T.AdditiveBlending, depthWrite: false, fog: false }), 0, 0, 0);
    /* cloud decks are painted into the planet texture below (a separate cloud shell rendered black on some GPUs) */
    var cloud = null;
    var ring = null;
    if (b.ring) {
      var rm = new T.MeshBasicMaterial({ map: TX.ring, color: new T.Color(b.col), transparent: true, opacity: 0.72, side: T.DoubleSide, depthWrite: false, fog: false });
      ring = new T.Mesh(new T.RingGeometry(Rv * 1.42, Rv * 2.5, 72, 1), rm);
      ring.rotation.x = -Math.PI / 2;
      tilt.add(ring);
    }
    scene.add(pivot);
    planets[b.id] = { pivot: pivot, tilt: tilt, mesh: meshP, halo: halo, rim: rim, cloud: cloud, ring: ring, Rv: Rv };
    return planets[b.id];
  }
  /* small deterministic value noise for landing-site relief */
  function hash2(ix, iz, seed) {
    var h = (ix * 374761393 + iz * 668265263 + seed * 1442695041) | 0;
    h = (h ^ (h >>> 13)) * 1274126177; h = (h ^ (h >>> 16)) >>> 0;
    return h / 4294967295;
  }
  function vnoise(x, z, seed) {
    var ix = Math.floor(x), iz = Math.floor(z), fx = x - ix, fz = z - iz;
    var u = fx * fx * (3 - 2 * fx), v = fz * fz * (3 - 2 * fz);
    var a = hash2(ix, iz, seed), b = hash2(ix + 1, iz, seed), c = hash2(ix, iz + 1, seed), d = hash2(ix + 1, iz + 1, seed);
    return lerp(lerp(a, b, u), lerp(c, d, u), v);
  }
  function fbm(x, z, seed) { return vnoise(x, z, seed) * 0.55 + vnoise(x * 2.03, z * 2.03, seed + 7) * 0.28 + vnoise(x * 4.1, z * 4.1, seed + 13) * 0.17; }
  function getPatch(b) {
    if (patches[b.id]) return patches[b.id];
    var Rv = planetRadius(b), R = 290, SEG = 72;
    var g = new T.PlaneGeometry(R * 2, R * 2, SEG, SEG);
    g.rotateX(-Math.PI / 2);
    var pos = g.attributes.position, cols = new Float32Array(pos.count * 3);
    var airless = !((b.atmo || 0) > 0);
    var c1 = b.id === "verdant" ? hex("#4f8a52") : hex(b.col), c2 = b.id === "verdant" ? hex("#6ea25e") : hex(b.col2);
    var seed = b.id.length * 131 + 7, Rp = prng(seed), seedN = 17 + b.id.length * 31;
    /* craters: airless worlds get bowls with raised rims, thick-air worlds get shallow basins */
    var craters = [];
    var nCr = airless ? 11 : 5;
    for (var ci = 0; ci < nCr; ci++) {
      var crA = Rp() * TAU, crR = 46 + Rp() * 220, crRad = (airless ? 10 : 16) + Rp() * (airless ? 26 : 30);
      craters.push({ x: Math.cos(crA) * crR, z: Math.sin(crA) * crR, r: crRad, d: (airless ? 2.2 : 1.4) + Rp() * (airless ? 3.2 : 1.6) });
    }
    function dropOf(r) { return Rv - Math.sqrt(Math.max(1, Rv * Rv - Math.min(r * r, Rv * Rv * 0.9))); }
    function hAt(x, z) {
      var r = Math.sqrt(x * x + z * z), flat = smoothstep(13, 52, r);
      var h = (fbm(x * 0.012 + 40, z * 0.012 + 40, seedN) - 0.5) * (airless ? 11 : 7.5);
      h += smoothstep(105, 280, r) * (airless ? 30 : 19) * (0.3 + fbm(x * 0.006 + 5, z * 0.006 + 5, seedN + 3));
      var bowl = 0;
      for (var i = 0; i < craters.length; i++) {
        var cr = craters[i], dx = x - cr.x, dz = z - cr.z, dd = Math.sqrt(dx * dx + dz * dz);
        if (dd > cr.r * 1.7) continue;
        if (dd < cr.r) { var q = 1 - (dd / cr.r) * (dd / cr.r); bowl = Math.max(bowl, q * q); h -= (q * q) * cr.d; }
        var rimD = (dd - cr.r) / (cr.r * 0.2); h += Math.exp(-rimD * rimD) * cr.d * 0.38;
      }
      return { h: h * flat, bowl: bowl * flat, flat: flat };
    }
    for (var i = 0; i < pos.count; i++) {
      var x = pos.getX(i), z = pos.getZ(i), r = Math.sqrt(x * x + z * z);
      var hs = hAt(x, z);
      pos.setY(i, -dropOf(r) + hs.h + (fbm(x * 0.09, z * 0.09, seedN + 5) - 0.5) * 0.35 * hs.flat);
      var n = fbm(x * 0.022 + 3, z * 0.022 + 9, seedN + 11), n2 = fbm(x * 0.07, z * 0.07, seedN + 31);
      var c = mixc(c2, c1, clamp(n * 1.35 - 0.12, 0, 1));
      if (b.id === "verdant") c = mixc(c, hex("#a99a64"), smoothstep(0.6, 0.82, n2) * 0.5);
      c = mixc(c, mixc(c, [1, 1, 1], 0.22), smoothstep(0.58, 0.86, n2) * 0.55);
      c = mixc(c, mixc(c2, [0.05, 0.05, 0.08], 0.45), hs.bowl * 0.55);
      var sh = 0.84 + 0.3 * n;
      cols[i * 3] = c[0] * sh; cols[i * 3 + 1] = c[1] * sh; cols[i * 3 + 2] = c[2] * sh;
    }
    g.setAttribute("color", new T.BufferAttribute(cols, 3));
    g.computeVertexNormals();
    var grp = new T.Group();
    grp.add(new T.Mesh(g, new T.MeshLambertMaterial({ vertexColors: true })));
    /* scattered boulders and a few big outcrops give the landing site scale */
    var rockA = rgbHex(mixc(c1, [0.35, 0.35, 0.38], 0.45)), rockB = rgbHex(mixc(c2, [0.2, 0.2, 0.24], 0.35));
    for (var rk = 0; rk < 58; rk++) {
      var ang = Rp() * TAU, rr = 14 + Math.pow(Rp(), 1.4) * 240, big = rk >= 52, rs = big ? 3.2 + Rp() * 3.4 : 0.4 + Rp() * 2.1;
      if (Math.abs(Math.sin(ang)) < 0.16 && rr < 32) ang += 0.55;
      var rx2 = Math.cos(ang) * rr, rz2 = Math.sin(ang) * rr;
      var hsR = hAt(rx2, rz2);
      var rm = mesh(grp, new T.DodecahedronGeometry(rs, 0), lam(rk % 3 ? rockA : rockB), rx2, -dropOf(rr) + hsR.h + rs * 0.28, rz2);
      rm.rotation.set(Rp() * 3, Rp() * 3, Rp() * 3);
      rm.scale.set(1 + Rp() * 0.5, 0.65 + Rp() * 0.5, 1 + Rp() * 0.4);
    }
    grp.visible = false; scene.add(grp);
    patches[b.id] = grp;
    return grp;
  }

  /* ------------------------------------------------------------ launch complex */
  var padGroup = null, cloudGroup = null, cloudDefs = [], padClamps = [], padArms = [], padGlow = null, padRetract = 0;
  function buildPad() {
    padGroup = new T.Group();
    /* terrain disc: fields near the pad, sea beyond */
    var g = new T.CircleGeometry(16000, 72);
    g.rotateX(-Math.PI / 2);
    var pos = g.attributes.position, cols = new Float32Array(pos.count * 3);
    var grass1 = hex("#3d7a46"), grass2 = hex("#5f9a54"), field = hex("#8fae5c"), tan = hex("#b9a878"), sea = hex("#1f5d86"), sea2 = hex("#15466b");
    for (var i = 0; i < pos.count; i++) {
      var x = pos.getX(i), z = pos.getZ(i), r = Math.sqrt(x * x + z * z);
      var n = Math.sin(x * 0.004 + 1.3) * Math.cos(z * 0.0037 - 0.4) * 0.5 + 0.5;
      var c;
      if (r < 1400) c = mixc(grass1, grass2, n);
      else if (r < 3600) { var k = smoothstep(1400, 3600, r); c = mixc(mixc(grass2, field, n), tan, k * 0.55); }
      else c = mixc(tan, r < 5200 ? sea : sea2, smoothstep(3600, 5600, r));
      var q = 0.86 + 0.22 * (Math.sin(x * 0.01) + Math.cos(z * 0.012)) * 0.5;
      cols[i * 3] = c[0] * q; cols[i * 3 + 1] = c[1] * q; cols[i * 3 + 2] = c[2] * q;
      if (r > 900 && r < 3600) pos.setY(i, Math.sin(x * 0.0035 + 0.7) * Math.cos(z * 0.003 + 1.1) * smoothstep(900, 1600, r) * (1 - smoothstep(2700, 3600, r)) * 42);
    }
    g.setAttribute("color", new T.BufferAttribute(cols, 3));
    g.computeVertexNormals();
    var terrain = new T.Mesh(g, new T.MeshLambertMaterial({ vertexColors: true }));
    terrain.position.y = -0.08; padGroup.add(terrain);

    /* concrete pad, apron, flame trench, hazard ring */
    cyl(padGroup, 62, 68, 4, "#6c7688", 0, -2, 0, 8);
    cyl(padGroup, 48, 48, 0.3, "#4e586a", 0, 0.06, 0, 28);
    box(padGroup, 15, 0.3, 96, "#141a28", 0, 0.16, 0);
    box(padGroup, 10, 0.22, 96, "#0a0e18", 0, 0.24, 0);
    for (var h = 0; h < 16; h++) { var a = h / 16 * TAU; box(padGroup, 11, 0.16, 1.6, h % 2 ? "#ffb454" : "#262f42", Math.cos(a) * 56, 0.26, Math.sin(a) * 56, -a + Math.PI / 2); }
    /* hold-down clamps: pivoted so they tilt outward and fall away at liftoff */
    padClamps = [];
    for (var cidx = 0; cidx < 4; cidx++) {
      var ca = cidx * Math.PI / 2 + Math.PI / 4;
      var cg = new T.Group(); cg.position.set(Math.cos(ca) * 7.2, 0.2, Math.sin(ca) * 7.2); cg.rotation.y = -ca; padGroup.add(cg);
      box(cg, 0.85, 2.6, 0.85, "#7a8598", 0, 1.3, 0);
      box(cg, 0.9, 0.5, 0.9, "#ffb454", 0, 2.9, 0);
      box(cg, 1.3, 0.45, 1.0, "#3b4660", -0.85, 2.65, 0);
      padClamps.push(cg);
    }
    /* engine glow on the pad, lit at ignition */
    padGlow = new T.Sprite(new T.SpriteMaterial({ map: TX.soft, color: 0xffb668, transparent: true, opacity: 0, depthWrite: false, fog: false, blending: T.AdditiveBlending }));
    padGlow.position.set(0, 1.5, 0); padGlow.scale.set(64, 34, 1); padGroup.add(padGlow);

    /* gantry tower */
    var tx = -27, tz = -5, th = 88, hw = 4.6;
    [[-hw, -hw], [hw, -hw], [hw, hw], [-hw, hw]].forEach(function (p) { box(padGroup, 0.9, th, 0.9, "#aeb9cc", tx + p[0], th / 2, tz + p[1]); });
    for (var lv = 6; lv < th; lv += 11) {
      box(padGroup, hw * 2, 0.45, 0.45, "#8e9aae", tx, lv, tz - hw); box(padGroup, hw * 2, 0.45, 0.45, "#8e9aae", tx, lv, tz + hw);
      box(padGroup, 0.45, 0.45, hw * 2, "#8e9aae", tx - hw, lv, tz); box(padGroup, 0.45, 0.45, hw * 2, "#8e9aae", tx + hw, lv, tz);
      var dg = box(padGroup, 13.6, 0.3, 0.3, "#7f8ca2", tx, lv + 5.5, tz + hw);
      dg.rotation.z = (Math.round(lv / 11) % 2 ? 1 : -1) * Math.atan2(hw * 2, 11);
    }
    box(padGroup, 13, 1.3, 13, "#b6c0d2", tx, th, tz);
    box(padGroup, 20, 0.7, 0.7, "#9aa6be", tx + 13, th - 2, tz);
    padArms = [];
    [39, 63].forEach(function (ay) {
      var ag = new T.Group(); ag.position.set(tx + hw, ay, tz); padGroup.add(ag);
      box(ag, 18, 0.55, 2.2, "#9aa6be", 9.8, 0, 0);
      box(ag, 2.4, 0.7, 2.6, "#ffb454", 19.2, 0, 0);
      box(ag, 0.5, 2.9, 0.5, "#7c8798", 18.6, -1.3, 0);
      padArms.push(ag);
    });
    box(padGroup, 1.8, th - 6, 1.8, "#33405c", tx + 3.4, (th - 6) / 2, tz + 3.4);
    function beacon(x, y, z) {
      mesh(padGroup, new T.SphereGeometry(1.15, 8, 6), bas("#ff5a3c"), x, y, z);
      var sp = new T.Sprite(new T.SpriteMaterial({ map: TX.soft, color: 0xff5a3c, transparent: true, opacity: 0.75, depthWrite: false, fog: false, blending: T.AdditiveBlending }));
      sp.position.set(x, y, z); sp.scale.set(14, 14, 1); padGroup.add(sp);
    }
    beacon(tx, th + 3.4, tz); beacon(tx - hw, 46, tz - hw); beacon(tx + hw, 72, tz + hw);

    /* lightning masts */
    [[42, 40], [-42, 42], [50, -44]].forEach(function (p) {
      cyl(padGroup, 0.55, 0.95, 112, "#a8b4c8", p[0], 56, p[1], 8);
      mesh(padGroup, new T.SphereGeometry(1, 8, 6), bas("#ff5a3c"), p[0], 113.2, p[1]);
    });

    /* water tower */
    var wx = -82, wz = 48, wy = 48;
    [[-5, -5], [5, -5], [5, 5], [-5, 5]].forEach(function (p) { cyl(padGroup, 0.45, 0.6, wy, "#9aa6be", wx + p[0], wy / 2, wz + p[1], 6); });
    cyl(padGroup, 9.5, 9.5, 18, "#dfe7f5", wx, wy + 9, wz, 16);
    cyl(padGroup, 9.7, 9.7, 2.2, "#ffb454", wx, wy + 6, wz, 16);
    mesh(padGroup, new T.ConeGeometry(10.6, 6, 16), lam("#c0503a"), wx, wy + 22, wz);

    /* hangar */
    var hx = 98, hz = 16;
    box(padGroup, 60, 24, 42, "#2a3654", hx, 12, hz);
    box(padGroup, 64, 2.6, 46, "#3c4c70", hx, 25, hz);
    box(padGroup, 1, 17, 28, "#4d6287", hx - 30.6, 8.5, hz);
    for (var wn = 0; wn < 5; wn++) box(padGroup, 0.6, 3.2, 6.2, wn % 2 ? "#9fd6ff" : "#ffe7b0", hx - 30.4, 20, hz - 14 + wn * 7);

    /* fuel tanks */
    [[60, -52], [76, -58]].forEach(function (p, idx) {
      cyl(padGroup, 6, 6, 17, "#c6d2e6", p[0], 8.5, p[1], 16);
      sph(padGroup, 6, "#c6d2e6", p[0], 17, p[1], 1, 0.5, 1);
      cyl(padGroup, 6.15, 6.15, 2.4, "#ffb454", p[0], 11, p[1], 16);
    });

    /* floodlight masts */
    [[-74, 66], [74, 66], [-74, -66], [74, -66]].forEach(function (p) {
      cyl(padGroup, 0.4, 0.55, 30, "#94a0b6", p[0], 15, p[1], 6);
      box(padGroup, 3.2, 1.5, 1.8, "#ffe7b0", p[0], 30.4, p[1]);
      var sp = new T.Sprite(new T.SpriteMaterial({ map: TX.soft, color: 0xffe6b0, transparent: true, opacity: 0.5, depthWrite: false, fog: false, blending: T.AdditiveBlending }));
      sp.position.set(p[0], 30.4, p[1]); sp.scale.set(22, 22, 1); padGroup.add(sp);
    });

    /* fence posts around the pad */
    for (var f = 0; f < 26; f++) {
      var fa = f / 26 * TAU, fr = 168;
      box(padGroup, 0.5, 4.2, 0.5, "#7c8798", Math.cos(fa) * fr, 2.1, Math.sin(fa) * fr);
    }
    scene.add(padGroup);
    return padGroup;
  }
  function buildClouds() {
    cloudGroup = new T.Group();
    var R = prng(31415), layers = [1100, 1500, 2100, 2800, 3600, 4600, 5800, 7000];
    for (var i = 0; i < 32; i++) {
      var m = new T.SpriteMaterial({ map: TX.cloud, transparent: true, opacity: 0.7, depthWrite: false, fog: true });
      m.__own = true;
      var sp = new T.Sprite(m);
      sp.position.set(0, -9999, 0);
      cloudGroup.add(sp);
      cloudDefs.push({ sp: sp, ang: R() * TAU, rad: 650 + R() * 2300, alt: layers[i % layers.length] + R() * 240, size: 190 + R() * 280, baseOp: 0.34 + R() * 0.32, spd: 0.0012 + R() * 0.0026 });
    }
    scene.add(cloudGroup);
  }

  /* ------------------------------------------------------------ rocket */
  var ROCKET = { sig: "", group: null, flames: [], boosters: [], height: 8, chute: null };
  var FLAME_KINDS = { chem: 0xffb050, ion: 0x6fc8ff, nuclear: 0xbff0ff, jet: 0xffc98a };
  function widthFor(id) {
    var W2 = {
      pod: 1.7, probe: 1.1, lander: 1.9, cabin: 2.3, finch: 1.15, dove: 1.5, sparrow: 1.8, albatross: 2.1, pelican: 2.35, aurora: 2.65, taper: 1.9, nose: 1.2, pip: 1.3, tern: 1.5, skipper: 1.8, heron: 1.6, gale: 1.7, osprey: 2.4, chute: 0.95, clamp: 2.0, separator: 1.9, heatshield: 1.85, heatshield2: 2.0, docking: 1.6, battery: 1.4, reaction: 1.4, antenna: 1.0, thermo: 0.8, baro: 0.8, magnet: 0.8, goo: 1.3, materials: 1.7, telescope: 1.2, rover: 1.55, fairing: 1.6, jet: 1.45, batteryLarge: 1.5,
      wren: 1.0, kite: 1.1, thistle: 1.0, kestrelT: 1.9, skua: 1.6, longtank: 2.1, cormorant: 2.8, gannet: 2.3, colossus: 2.7, cedar: 1.5, redwood: 1.9, clampHeavy: 2.6, adapter2: 2.4, noseHeavy: 2.4, fairingBig: 2.6, titan: 3.2, torch: 1.8, atom: 2.0, ion: 1.1, puff: 1.2, squirt: 1.3, reaction2: 1.6, rcsBig: 1.5, truss: 1.7, airlock: 2.0, hub: 2.1, hab: 2.3, cupola: 2.0, delta: 1.8, canard: 1.2, tail: 1.6, heatshield3: 2.4, legsHeavy: 1.8, ridge: 1.6, seismo: 1.1, drill: 1.4, spectro: 0.9, reactor: 1.5, solarHuge: 1.8, antennaBig: 1.4
    };
    return W2[id] || 1.6;
  }
  var TANK_STYLE = {
    finch: ["#f4f1e6", "#8fe9f5"], dove: ["#f4f1e6", "#2fd0e0"], sparrow: ["#f4f1e6", "#ffb454"], albatross: ["#f4f1e6", "#ff6b4a"], pelican: ["#f4f1e6", "#ffb454"], aurora: ["#e8edf5", "#c9d6e8"],
    taper: ["#d5dbe6", "#98a5bd"], wren: ["#f4f1e6", "#5fe3f0"], kestrelT: ["#f4f1e6", "#ffd08a"], longtank: ["#c6d2e6", "#8fa6cf"], cormorant: ["#eef1f4", "#ff9a58"], titan: ["#dfe7f5", "#5fe3f0"], squirt: ["#e8edf5", "#8fa6cf"]
  };
  var ENGINE_IDS = { pip: 0.42, tern: 0.44, heron: 0.5, skipper: 0.58, gale: 0.48, osprey: 0.62, jet: 0.44, kite: 0.3, skua: 0.42, gannet: 0.75, colossus: 0.62, torch: 0.46, atom: 0.5, ion: 0.24, puff: 0.26 };
  function flameKind(id) { return id === "ion" ? "ion" : (id === "atom" ? "nuclear" : (id === "jet" ? "jet" : "chem")); }

  function tankModel(pg, id, w, h) {
    var st = TANK_STYLE[id] || ["#f4f1e6", "#ffb454"], r = w / 2;
    cyl(pg, r, r, h * 0.97, st[0], 0, 0, 0, 18);
    cyl(pg, r * 1.015, r * 1.015, h * 0.055, "#b9c0cd", 0, h * 0.47, 0, 18);
    cyl(pg, r * 1.015, r * 1.015, h * 0.055, "#8a93a4", 0, -h * 0.47, 0, 18);
    cyl(pg, r * 1.02, r * 1.02, h * 0.1, st[1], 0, h * 0.24, 0, 18);
    if (id === "albatross" || id === "pelican" || id === "aurora" || id === "cormorant") cyl(pg, r * 1.02, r * 1.02, h * 0.06, st[1], 0, -h * 0.3, 0, 18);
    if (id === "cormorant" || id === "titan" || id === "longtank") { cyl(pg, r * 1.025, r * 1.025, h * 0.045, "#2b3448", 0, -h * 0.14, 0, 18); }
    if (id === "titan") cyl(pg, r * 1.02, r * 1.02, h * 0.07, st[1], 0, 0.08 * h, 0, 18);
  }
  function engineModel(pg, id, p, w, h) {
    var r = w / 2, bf = p && p.airBreathing ? 0.6 : 0.95;
    if (id === "ion") {
      cyl(pg, r * 0.3, r * 0.36, h * 0.34, "#3b4660", 0, h * 0.36, 0, 12);
      cyl(pg, r * 0.26, r * 0.36, h * 0.36, "#7fd6ff", 0, -h * 0.08, 0, 12);
      mesh(pg, new T.TorusGeometry(r * 0.34, r * 0.06, 6, 14), bas("#6fc8ff"), 0, -h * 0.28, 0).rotation.x = Math.PI / 2;
      return;
    }
    if (id === "colossus") {
      cyl(pg, r * 0.5, r * 0.52, h * 0.34, "#3b4660", 0, h * 0.36, 0, 14);
      [[-0.44, -0.44], [0.44, -0.44], [-0.44, 0.44], [0.44, 0.44], [0, 0]].forEach(function (o) {
        cyl(pg, r * 0.16, r * 0.3, h * 0.56, "#8b97b0", o[0] * w, h * 0.02, o[1] * w, 12, true);
      });
      return;
    }
    cyl(pg, r * 0.4, r * 0.42, h * 0.24, "#3b4660", 0, h * 0.4, 0, 12);
    if (id === "atom") {
      cyl(pg, r * 0.62, r * 0.52, h * 0.3, "#4c5872", 0, h * 0.3, 0, 12);
      for (var f = 0; f < 8; f++) { var fa = f / 8 * TAU; box(pg, 0.1, h * 0.5, r * 0.55, "#8b97b0", Math.cos(fa) * r * 0.72, h * 0.1, Math.sin(fa) * r * 0.72, -fa); }
      cyl(pg, r * 0.3, r * 0.62, h * 0.5, "#c8d4ee", 0, -h * 0.2, 0, 14, true);
      return;
    }
    if (id === "torch") {
      cyl(pg, r * 0.42, r * 0.5, h * 0.42, "#5b6780", 0, h * 0.26, 0, 14);
      cyl(pg, r * 0.5, r * 0.2, h * 0.36, "#aab6cc", 0, -h * 0.14, 0, 14);
      cyl(pg, r * 0.2, r * 0.08, h * 0.26, "#ffcf8a", 0, -h * 0.34, 0, 12);
      return;
    }
    if (id === "jet") {
      cyl(pg, r * 0.78, r * 0.78, h * 0.5, "#9aa6be", 0, h * 0.28, 0, 14);
      cyl(pg, r * 0.7, r * 0.7, h * 0.12, "#1b3f7a", 0, h * 0.46, 0, 14);
      cyl(pg, r * 0.6, r * 0.86, h * 0.34, "#4c5872", 0, -h * 0.12, 0, 14, true);
      cyl(pg, r * 0.62, r * 0.62, h * 0.06, "#5fe3f0", 0, h * 0.16, 0, 14);
      return;
    }
    cyl(pg, r * 0.5 * bf, r * (p && p.thrust > 500 ? 0.98 : 0.78), h * (p && p.thrust > 400 ? 0.72 : 0.68), "#8b97b0", 0, -h * 0.14, 0, 16, true);
    cyl(pg, r * 0.5 * bf, r * 0.58 * bf, h * 0.1, "#2b3448", 0, -h * 0.44, 0, 12);
    mesh(pg, new T.TorusGeometry(r * 0.56 * bf, r * 0.05, 6, 16), lam("#4c5872"), 0, -h * 0.3, 0).rotation.x = Math.PI / 2;
  }
  function bodyModel(pg, id, p, w, h) {
    var r = w / 2;
    if (id === "pod") {
      cyl(pg, r * 0.96, r * 0.98, h * 0.56, "#f4f1e6", 0, -h * 0.12, 0, 18);
      cyl(pg, r * 0.2, r * 0.96, h * 0.34, "#f4f1e6", 0, h * 0.33, 0, 18);
      cyl(pg, r * 1.04, r * 0.84, h * 0.12, "#2b3448", 0, -h * 0.44, 0, 18);
      cyl(pg, r * 1.01, r * 1.01, h * 0.06, "#ffb454", 0, -h * 0.12, 0, 18);
      var port = mesh(pg, new T.CylinderGeometry(r * 0.24, r * 0.24, 0.12, 14), lam("#17243f"), 0, h * 0.04, r * 0.92); port.rotation.x = Math.PI / 2;
      var glass = mesh(pg, new T.CylinderGeometry(r * 0.17, r * 0.17, 0.14, 14), bas("#63cdec"), 0, h * 0.04, r * 0.94); glass.rotation.x = Math.PI / 2;
      cyl(pg, 0.035, 0.035, h * 0.42, "#c8d4ee", r * 0.4, h * 0.5 + h * 0.16, 0, 6);
      mesh(pg, new T.SphereGeometry(0.09, 6, 5), bas("#ff6b4a"), r * 0.4, h * 0.5 + h * 0.37, 0);
    } else if (id === "probe") {
      cyl(pg, r * 0.9, r * 0.9, h * 0.68, "#c6d2e6", 0, 0, 0, 12);
      box(pg, r * 2.6, h * 0.5, 0.07, "#1b3f7a", 0, 0, 0);
      box(pg, r * 2.62, h * 0.52, 0.03, "#8fa6cf", 0, 0, 0);
      cyl(pg, r * 0.55, r * 0.1, h * 0.16, "#e6edf8", -r * 0.2, h * 0.42, 0, 12);
      cyl(pg, 0.03, 0.03, h * 0.5, "#c8d4ee", 0, h * 0.55, 0, 5);
      mesh(pg, new T.SphereGeometry(0.07, 6, 5), bas("#ff6b4a"), 0, h * 0.5 + 0.34, 0);
    } else if (id === "lander") {
      cyl(pg, r * 0.98, r * 0.98, h * 0.74, "#f4f1e6", 0, -h * 0.02, 0, 18);
      mesh(pg, new T.SphereGeometry(r * 0.98, 18, 8, 0, TAU, 0, Math.PI / 2), lam("#f4f1e6"), 0, h * 0.35, 0, 1, 0.5, 1);
      cyl(pg, r * 1.02, r * 1.02, h * 0.12, "#2b3448", 0, -h * 0.42, 0, 18);
      cyl(pg, r * 1.01, r * 1.01, h * 0.07, "#ff6b4a", 0, h * 0.12, 0, 18);
      for (var wi = -1; wi <= 1; wi++) { var wp = mesh(pg, new T.CylinderGeometry(r * 0.2, r * 0.2, 0.1, 12), bas("#5fe3f0"), wi * r * 0.55, -h * 0.06, r * 0.92); wp.rotation.x = Math.PI / 2; }
    } else if (id === "cabin" || id === "hab") {
      cyl(pg, r * 0.96, r * 0.96, h * 0.94, id === "hab" ? "#eef1f6" : "#c6d2e6", 0, 0, 0, 18);
      cyl(pg, r * 1.0, r * 1.0, h * 0.07, "#ffb454", 0, h * 0.34, 0, 18);
      cyl(pg, r * 1.0, r * 1.0, h * 0.06, "#ffb454", 0, -h * 0.34, 0, 18);
      var band = mesh(pg, new T.CylinderGeometry(r * 0.82, r * 0.82, h * 0.2, 16, 1, false), bas("#17243f"), 0, 0, r * 0.36); band.scale.set(1, 1, 0.5);
      for (var wj = -2; wj <= 2; wj++) { var ww = mesh(pg, new T.CylinderGeometry(r * 0.1, r * 0.1, 0.06, 10), bas("#7fdcf2"), wj * r * 0.3, 0, r * 0.93); ww.rotation.x = Math.PI / 2; }
    } else if (id === "cupola") {
      cyl(pg, r * 0.92, r * 0.96, h * 0.52, "#c6d2e6", 0, -h * 0.18, 0, 18);
      var dome = mesh(pg, new T.SphereGeometry(r * 0.86, 16, 9, 0, TAU, 0, Math.PI * 0.5), bas("#7fdcf2"), 0, h * 0.1, 0); dome.scale.set(1, 0.72, 1);
      mesh(pg, new T.TorusGeometry(r * 0.86, r * 0.07, 6, 18), lam("#4c5872"), 0, h * 0.08, 0).rotation.x = Math.PI / 2;
    } else if (id === "hub" || id === "airlock") {
      cyl(pg, r * 0.9, r * 0.9, h * 0.72, "#c6d2e6", 0, 0, 0, 16);
      if (id === "hub") {
        [0, Math.PI / 2, Math.PI, -Math.PI / 2].forEach(function (a) {
          var port = mesh(pg, new T.CylinderGeometry(r * 0.34, r * 0.34, r * 0.55, 12), lam("#8fa0ba"), Math.cos(a) * r * 0.95, 0, Math.sin(a) * r * 0.95);
          port.rotation.z = Math.PI / 2; port.rotation.y = -a;
        });
      } else {
        box(pg, r * 0.5, h * 0.34, 0.16, "#33405c", 0, 0, r * 0.92);
      }
      cyl(pg, r * 0.93, r * 0.93, h * 0.06, "#ffb454", 0, h * 0.28, 0, 16);
    } else if (id === "chute") {
      cyl(pg, r * 0.8, r * 0.8, h * 0.44, "#c6d2e6", 0, -h * 0.24, 0, 14);
      cyl(pg, r * 0.18, r * 0.88, h * 0.56, "#ffb454", 0, h * 0.2, 0, 14);
      cyl(pg, r * 0.9, r * 0.9, h * 0.06, "#ff6b4a", 0, -h * 0.12, 0, 14);
      mesh(pg, new T.SphereGeometry(0.09, 6, 5), bas("#5fe3f0"), r * 0.5, h * 0.05, r * 0.62);
    } else if (id === "clamp" || id === "separator" || id === "clampHeavy" || p.decoupler) {
      cyl(pg, r * 0.98, r * 0.98, h * 0.78, "#2b3448", 0, 0, 0, 18);
      cyl(pg, r * 1.03, r * 1.03, h * 0.34, "#ffb454", 0, 0, 0, 18);
      for (var bi = 0; bi < 10; bi++) { var ba = bi / 10 * TAU; box(pg, 0.2, 0.24, 0.2, "#151b2c", Math.cos(ba) * r * 1.05, 0, Math.sin(ba) * r * 1.05, -ba); }
    } else if (id === "nose" || id === "noseHeavy" || id === "fairing" || id === "fairingBig") {
      var big = id === "fairing" || id === "fairingBig", nr = big ? r : r;
      cyl(pg, nr * 0.96, nr * 0.96, h * (big ? 0.42 : 0.18), "#f4f1e6", 0, -h * (big ? 0.29 : 0.4), 0, 18);
      cyl(pg, nr * 0.08, nr * 0.96, h * (big ? 0.58 : 0.8), "#f4f1e6", 0, h * (big ? 0.21 : 0.1), 0, 18);
      if (big) { cyl(pg, nr * 0.97, nr * 0.97, h * 0.07, "#ffb454", 0, -h * 0.36, 0, 18); }
    } else if (id === "taper" || id === "adapter2") {
      cyl(pg, r * 0.62, r * 0.98, h * 0.94, id === "taper" ? "#c6d2e6" : "#dfe7f5", 0, 0, 0, 18);
      cyl(pg, r * 0.65, r * 0.65, h * 0.06, "#8fa0ba", 0, h * 0.44, 0, 18);
    } else if (id === "heatshield" || id === "heatshield2" || id === "heatshield3" || p.heatShield) {
      cyl(pg, r * 0.98, r * 0.98, h * 0.4, "#30364a", 0, h * 0.24, 0, 18);
      var hd = mesh(pg, new T.SphereGeometry(r, 18, 8, 0, TAU, Math.PI * 0.5, Math.PI * 0.5), lam("#3a2a24"), 0, h * 0.06, 0); hd.scale.set(1, 0.5, 1);
      mesh(pg, new T.TorusGeometry(r * 0.86, r * 0.08, 6, 20), lam("#5a3a2a"), 0, h * 0.05, 0).rotation.x = Math.PI / 2;
    } else if (id === "docking") {
      cyl(pg, r * 0.94, r * 0.94, h * 0.8, "#c6d2e6", 0, 0, 0, 18);
      mesh(pg, new T.TorusGeometry(r * 0.62, r * 0.12, 8, 18), lam("#8b97b0"), 0, h * 0.44, 0).rotation.x = Math.PI / 2;
      cyl(pg, r * 0.5, r * 0.5, h * 0.14, "#151b2c", 0, h * 0.46, 0, 16);
      cyl(pg, r * 0.96, r * 0.96, h * 0.07, "#ffb454", 0, 0, 0, 18);
    } else if (id === "truss") {
      var tr = r * 0.82;
      [[-tr, -tr], [tr, -tr], [tr, tr], [-tr, tr]].forEach(function (o) { box(pg, 0.22, h * 0.98, 0.22, "#c6d2e6", o[0], 0, o[1]); });
      [[-1, 1], [1, 1], [1, -1], [-1, -1]].forEach(function (o) { box(pg, tr, 0.16, 0.16, "#8fa0ba", o[0] * tr * 0.5, h, o[1] * tr); box(pg, 0.16, 0.16, tr, "#8fa0ba", o[0] * tr, h, o[1] * tr * 0.5); box(pg, tr, 0.16, 0.16, "#8fa0ba", o[0] * tr * 0.5, -h, o[1] * tr); box(pg, 0.16, 0.16, tr, "#8fa0ba", o[0] * tr, -h, o[1] * tr * 0.5); });
    } else if (id === "battery" || id === "batteryLarge" || id === "reactor" || p.kind === "Power") {
      cyl(pg, r * 0.86, r * 0.86, h * 0.84, id === "reactor" ? "#3b4660" : "#c6d2e6", 0, 0, 0, 14);
      cyl(pg, r * 0.9, r * 0.9, h * 0.12, id === "reactor" ? "#5fe3f0" : "#ffb454", 0, h * 0.2, 0, 14);
      cyl(pg, r * 0.9, r * 0.9, h * 0.08, "#5fe3f0", 0, -h * 0.22, 0, 14);
      if (id === "reactor") { for (var rf = 0; rf < 6; rf++) { var ra = rf / 6 * TAU; box(pg, 0.1, h * 0.5, r * 0.5, "#8b97b0", Math.cos(ra) * r * 0.95, 0, Math.sin(ra) * r * 0.95, -ra); } }
    } else if (id === "antenna" || id === "antennaBig" || p.antenna) {
      cyl(pg, r * 0.55, r * 0.8, h * 0.44, "#6c7688", 0, -h * 0.2, 0, 10);
      cyl(pg, 0.07, 0.07, h * 0.4, "#c8d4ee", 0, h * 0.1, 0, 6);
      var dishR = id === "antennaBig" ? r * 1.9 : r * 1.15;
      cyl(pg, dishR, dishR * 0.2, h * 0.3, "#dfe7f5", 0, h * 0.36, 0, 16, true);
      mesh(pg, new T.SphereGeometry(0.1, 6, 5), bas("#ff6b4a"), 0, h * 0.36 + h * 0.1, 0);
    } else if (p.kind === "Rover") {
      box(pg, r * 1.5, h * 0.5, r * 1.1, id === "ridge" ? "#ffd08a" : "#f4f1e6", 0, 0.1, 0);
      box(pg, r * 1.5, h * 0.12, r * 1.12, "#ffb454", 0, 0.1, 0);
      cyl(pg, 0.06, 0.06, h * 0.7, "#c8d4ee", r * 0.4, h * 0.3, 0.2, 6);
      mesh(pg, new T.SphereGeometry(0.11, 6, 5), bas("#5fe3f0"), r * 0.4, h * 0.3 + h * 0.36, 0.2);
      for (var rw = -1; rw <= 1; rw += 2) for (var rw2 = -1; rw2 <= 1; rw2 += 2) { var wheel = mesh(pg, new T.CylinderGeometry(h * 0.18, h * 0.18, 0.16, 10), lam("#1b2233"), rw * r * 0.55, -h * 0.28, rw2 * r * 0.42); wheel.rotation.x = Math.PI / 2; }
    } else if (p.kind === "Control") {
      cyl(pg, r * 0.8, r * 0.8, h * 0.66, "#4a5670", 0, 0, 0, 12);
      for (var rc = 0; rc < 4; rc++) { var rca = rc / 4 * TAU + Math.PI / 4; cyl(pg, 0.06, 0.1, 0.22, "#2b3448", Math.cos(rca) * r * 0.9, 0, Math.sin(rca) * r * 0.9, 6); }
    } else if (p.kind === "Science") {
      cyl(pg, r * 0.82, r * 0.82, h * 0.84, "#c6d2e6", 0, 0, 0, 12);
      var sciCol = { thermo: "#ff6b4a", baro: "#5fe3f0", goo: "#7fe08a", materials: "#ffd166", telescope: "#eef1f6", magnet: "#b48cff", spectro: "#ffb454", seismo: "#90a0b8", drill: "#ff9a58" }[id] || "#9fe6b8";
      if (id === "goo") sph(pg, h * 0.42, "#7fe08a", 0, 0, r * 0.86, 1, 1, 1);
      else if (id === "materials") box(pg, r * 0.9, h * 0.5, r * 0.5, sciCol, 0, 0, r * 0.8);
      else if (id === "telescope") { var tel = cyl(pg, r * 0.22, r * 0.22, h * 0.9, sciCol, r * 0.8, h * 0.1, r * 0.6, 10); tel.rotation.z = -0.5; }
      else if (id === "magnet") { box(pg, r * 0.5, h * 0.4, r * 0.5, sciCol, r * 0.9, 0, r * 0.6); cyl(pg, 0.04, 0.04, 0.8, "#c8d4ee", r * 0.9, h * 0.45, r * 0.6, 6); }
      else if (id === "seismo") { box(pg, r * 0.6, h * 0.5, r * 0.5, sciCol, r * 0.85, 0, r * 0.5); for (var sl = 0; sl < 3; sl++) { var sa = sl / 3 * TAU; box(pg, 0.07, 0.06, 0.5, "#90a0b8", r * 0.85 + Math.cos(sa) * 0.35, -h * 0.3, r * 0.5 + Math.sin(sa) * 0.35, -sa); } }
      else if (id === "drill") { cyl(pg, r * 0.3, r * 0.12, h * 0.9, "#c6d2e6", r * 0.85, 0, r * 0.5, 10); cyl(pg, r * 0.14, 0.02, h * 0.34, "#ff9a58", r * 0.85, -h * 0.5, r * 0.5, 8); }
      else { cyl(pg, r * 0.2, r * 0.2, 0.05, sciCol, 0, 0, r * 0.95, 10).rotation.x = Math.PI / 2; box(pg, r * 0.4, h * 0.3, r * 0.22, "#2b3448", r * 0.75, 0, r * 0.6); }
    } else {
      cyl(pg, r * 0.9, r * 0.9, h * 0.9, "#c6d2e6", 0, 0, 0, 14);
      cyl(pg, r * 0.93, r * 0.93, h * 0.08, "#ffb454", 0, 0, 0, 14);
    }
  }

  var flameMats = {};
  function flameMaterial(kind, core) {
    var key = kind + (core ? "|c" : "");
    if (!flameMats[key]) {
      flameMats[key] = new T.MeshBasicMaterial({ map: TX.flame, color: core ? 0xe6f7ff : (FLAME_KINDS[kind] || 0xffb050), transparent: true, opacity: core ? 0.92 : 0.88, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, fog: false });
    }
    return flameMats[key];
  }
  function addFlame(list, x, y, z, nr, kind) {
    var g = new T.Group(); g.position.set(x, y, z);
    var outer = mesh(g, new T.CylinderGeometry(nr, 0.02, 1, 10, 1, true), flameMaterial(kind, false), 0, -0.5, 0);
    var core = mesh(g, new T.CylinderGeometry(nr * 0.55, 0.01, 0.7, 8, 1, true), flameMaterial(kind, true), 0, -0.35, 0);
    var glow = new T.Sprite(new T.SpriteMaterial({ map: TX.soft, color: FLAME_KINDS[kind] || 0xffb050, transparent: true, opacity: 0.55, depthWrite: false, blending: T.AdditiveBlending, fog: false }));
    glow.scale.set(nr * 6, nr * 6, 1); g.add(glow);
    g.visible = false;
    list.push({ g: g, outer: outer, core: core, glow: glow, nr: nr, kind: kind, seed: list.length * 1.7 });
    return g;
  }
  function buildRocket(vd) {
    if (ROCKET.group) { scene.remove(ROCKET.group); disposeGeos(ROCKET.group); }
    if (ROCKET.chute) { scene.remove(ROCKET.chute); disposeGeos(ROCKET.chute); ROCKET.chute = null; }
    var grp = new T.Group();
    var stack = vd.stack || [], radials = vd.radials || [];
    var y = 0, anchors = [], flames = [], boosters = [];
    var lastY = 0;
    for (var i = stack.length - 1; i >= 0; i--) {
      var q = stack[i], p = PARTS[q.id]; if (!p) continue;
      var h = p.h || 1.2, w = widthFor(q.id);
      anchors[i] = { y: y, r: w / 2 };
      var pg = new T.Group(); pg.position.y = y + h / 2; grp.add(pg);
      if (p.kind === "Tank") tankModel(pg, q.id, w, h);
      else if (p.kind === "Engine") engineModel(pg, q.id, p, w, h);
      else bodyModel(pg, q.id, p, w, h);
      if (p.thrust && p.kind === "Engine") {
        var ek = flameKind(q.id), er = (ENGINE_IDS[q.id] || 0.4) * w * 0.55;
        if (q.id === "colossus") {
          [[-0.44, -0.44], [0.44, -0.44], [-0.44, 0.44], [0.44, 0.44], [0, 0]].forEach(function (o) { addFlame(flames, o[0] * w, y - 0.06, o[1] * w, er * 0.42, ek).__core = true; grp.add(flames[flames.length - 1].g); });
        } else { addFlame(flames, 0, y - 0.06, 0, er, ek).__core = true; grp.add(flames[flames.length - 1].g); }
      }
      y += h; lastY = y;
    }
    var Hm = Math.max(1.6, lastY);
    ROCKET.height = Hm;

    /* radials grouped by anchor, spread around the core */
    var byAnchor = {};
    for (i = 0; i < radials.length; i++) {
      var r = radials[i], rp = PARTS[r.id]; if (!rp) continue;
      var a = clamp(r.anchor == null ? stack.length - 1 : r.anchor, 0, Math.max(0, stack.length - 1));
      if (!anchors[a]) continue;
      (byAnchor[a] = byAnchor[a] || []).push(r);
    }
    Object.keys(byAnchor).forEach(function (aKey) {
      var list = byAnchor[aKey], n = list.length, anc = anchors[aKey];
      for (var k = 0; k < n; k++) {
        var rr = list[k], rp = PARTS[rr.id]; if (!rp) continue;
        var th = (k / n) * TAU;
        var rg = new T.Group(); rg.rotation.y = -th; grp.add(rg);
        var cr = anc.r, x0 = cr * 0.96;
        if (rp.thrust && rp.radial) {
          var bw = widthFor(rr.id), bh = rp.h || 3.4, br = bw / 2;
          var bx = cr + br + 0.2;
          var bg = new T.Group(); bg.position.set(bx, anc.y, 0); rg.add(bg);
          cyl(bg, br * 0.96, br * 0.96, bh * 0.84, "#f4f1e6", 0, bh * 0.42, 0, 14);
          cyl(bg, br * 0.14, br * 0.96, bh * 0.16, "#ffb454", 0, bh * 0.92, 0, 14);
          cyl(bg, br * 1.02, br * 1.02, bh * 0.08, rr.id === "thistle" ? "#5fe3f0" : "#ff6b4a", 0, bh * 0.62, 0, 14);
          cyl(bg, br * 1.02, br * 1.02, bh * 0.05, "#2b3448", 0, bh * 0.34, 0, 14);
          cyl(bg, br * 0.34, br * 0.46, bh * 0.06, "#2b3448", 0, -bh * 0.03, 0, 10);
          var worldX = Math.cos(th) * bx, worldZ = Math.sin(th) * bx;
          var bf = addFlame(flames, worldX, anc.y - 0.14, worldZ, br * 0.62, "chem");
          bf.__booster = boosters.length; grp.add(bf);
          boosters.push({ x: worldX, z: worldZ, y: anc.y, r: br });
        } else if (rr.id === "fin" || rr.id === "wing" || rr.id === "delta" || rr.id === "canard" || rr.id === "tail") {
          var fcol = rr.id === "fin" ? "#ff8a4c" : (rr.id === "wing" ? "#dfe4ec" : (rr.id === "delta" ? "#e8a05a" : (rr.id === "canard" ? "#ffb454" : "#c6d2e6")));
          var span = rr.id === "wing" ? 2.8 : (rr.id === "delta" ? 2.4 : (rr.id === "fin" ? 1.7 : (rr.id === "tail" ? 1.2 : 0.95)));
          var hgt = rr.id === "fin" ? 2.1 : (rr.id === "wing" ? 1.15 : (rr.id === "delta" ? 1.5 : (rr.id === "tail" ? 2.1 : 0.75)));
          var yb = anc.y + 0.05, yt = anc.y + hgt;
          var geo = prismGeo(x0, yb, yt, x0 + span, yb + hgt * 0.32, yt - hgt * 0.28, 0.14);
          mesh(rg, geo, lam(fcol, { side: T.DoubleSide }), 0, 0, 0);
          if (rr.id === "wing" || rr.id === "delta") box(rg, 0.32, hgt * 0.5, 0.18, "#ff6b4a", x0 + span - 0.14, anc.y + hgt * 0.28, 0);
        } else if (rr.id === "legs" || rr.id === "legsHeavy" || rp.legs) {
          var out = rr.id === "legsHeavy" ? 2.1 : 1.35, topY = anc.y + 1.3, L = Math.sqrt(out * out + topY * topY);
          var strut = box(rg, L, 0.17, 0.17, "#9aa6be", x0 + out / 2, topY / 2, 0); strut.rotation.z = Math.atan2(-topY, out);
          box(rg, 0.2, 0.2, 0.9, "#5b6780", x0 + out * 0.55, topY * 0.5, 0).rotation.z = Math.atan2(-topY, out);
          cyl(rg, 0.5, 0.6, 0.14, "#3a4358", x0 + out, 0.08, 0, 10);
        } else if (rr.id === "rcs" || rr.id === "rcsBig" || rp.rcs) {
          var big2 = rr.id === "rcsBig";
          box(rg, big2 ? 0.7 : 0.5, big2 ? 0.85 : 0.6, big2 ? 0.62 : 0.44, "#2b3448", x0 + 0.26, anc.y + 0.55, 0);
          box(rg, 0.18, 0.16, 0.18, "#ffb454", x0 + 0.52, anc.y + 0.55, 0.2);
          cyl(rg, 0.05, 0.09, 0.2, "#151b2c", x0 + 0.6, anc.y + 0.8, 0, 6).rotation.z = -Math.PI / 2;
        } else if (rr.id === "solar" || rr.id === "solarLarge" || rr.id === "solarHuge" || rp.gen) {
          var sp = rr.id === "solarHuge" ? 4.0 : (rr.id === "solarLarge" ? 3.0 : 2.0), sh = rr.id === "solarHuge" ? 1.9 : 1.25;
          box(rg, 0.2, 0.2, 0.2, "#c6d2e6", x0 + 0.1, anc.y + 0.68, 0);
          box(rg, sp, sh, 0.07, "#1b3f7a", x0 + 0.2 + sp / 2, anc.y + 0.68, 0);
          box(rg, sp + 0.08, 0.08, 0.1, "#8fa6cf", x0 + 0.2 + sp / 2, anc.y + 0.68 + sh / 2, 0);
          box(rg, sp + 0.08, 0.08, 0.1, "#8fa6cf", x0 + 0.2 + sp / 2, anc.y + 0.68 - sh / 2, 0);
          box(rg, 0.07, sh, 0.1, "#5fe3f0", x0 + 0.2 + sp * 0.5, anc.y + 0.68, 0);
        } else if (rr.id === "ladder" || rp.ladder) {
          box(rg, 0.08, 1.7, 0.08, "#c6d2e6", x0 + 0.16, anc.y + 0.85, -0.22);
          box(rg, 0.08, 1.7, 0.08, "#c6d2e6", x0 + 0.16, anc.y + 0.85, 0.22);
          for (var lg = 0; lg < 5; lg++) box(rg, 0.07, 0.06, 0.5, "#c6d2e6", x0 + 0.16, anc.y + 0.25 + lg * 0.34, 0);
        }
      }
    });

    /* parachute */
    var hasChute = stack.some(function (q) { var pp = PARTS[q.id]; return pp && (pp.kind === "Recovery" || q.id === "chute"); });
    if (hasChute) ROCKET.chute = buildChute();

    scene.add(grp);
    ROCKET.group = grp; ROCKET.flames = flames; ROCKET.boosters = boosters; ROCKET.anchorCount = stack.length;
    last.built = true;
    return ROCKET;
  }
  function buildChute() {
    var g = new T.Group();
    var can = new T.Mesh(new T.SphereGeometry(4.4, 18, 8, 0, TAU, 0, Math.PI * 0.44), new T.MeshLambertMaterial({ map: TX.chute, side: T.DoubleSide }));
    can.position.y = 5.5; g.add(can);
    var pts = [];
    for (var i = 0; i < 10; i++) {
      var a = i / 10 * TAU, cx = Math.cos(a) * 4.25, cz = Math.sin(a) * 4.25;
      pts.push(cx, 5.55, cz, cx * 0.1, 0.25, cz * 0.1);
    }
    var lg = new T.BufferGeometry(); lg.setAttribute("position", new T.BufferAttribute(new Float32Array(pts), 3));
    g.add(new T.LineSegments(lg, new T.LineBasicMaterial({ color: 0xece6d8, transparent: true, opacity: 0.8 })));
    g.visible = false; scene.add(g);
    return g;
  }

  /* ------------------------------------------------------------ astronaut, station, flags, rover, explosion */
  var ASTRONAUT = null, STATION = null, stationLabel = null, flagGroup = null, flagKey = "";
  var roverObj = null, explosion = null;
  function buildAstronaut() {
    var g = new T.Group();
    sph(g, 0.31, "#f2f5fa", 0, 1.5, 0, 1, 1, 1);
    sphereCap(g, 0.26, 0, 1.5, 0.12);
    box(g, 0.62, 0.72, 0.42, "#eef2f8", 0, 0.96, 0);
    box(g, 0.5, 0.6, 0.28, "#aab6cc", 0, 1.0, -0.34);
    box(g, 0.34, 0.22, 0.07, "#1c2742", 0, 1.1, 0.23);
    box(g, 0.12, 0.06, 0.08, "#5fe3f0", 0, 1.13, 0.25);
    box(g, 0.16, 0.12, 0.06, "#ffb454", 0, 0.9, 0.23);
    for (var s = -1; s <= 1; s += 2) {
      box(g, 0.2, 0.62, 0.24, "#eef2f8", s * 0.42, 1.0, 0);
      box(g, 0.22, 0.7, 0.26, "#e3e9f2", s * 0.17, 0.38, 0);
      box(g, 0.24, 0.18, 0.34, "#2b3448", s * 0.17, 0.09, 0.04);
      mesh(g, new T.SphereGeometry(0.13, 8, 6), lam("#ffb454"), s * 0.43, 0.68, 0);
    }
    return g;
  }
  function sphereCap(g, r, x, y, z) {
    var v = mesh(g, new T.SphereGeometry(r, 12, 8), bas("#e8b24a"), x, y, z); v.scale.set(0.86, 0.72, 0.55);
  }
  function buildStation() {
    var g = new T.Group();
    var tr = mesh(g, new T.CylinderGeometry(0.6, 0.6, 22, 8), lam("#c6d2e6"), 0, 0, 0); tr.rotation.z = Math.PI / 2;
    for (var i = -1; i <= 1; i++) {
      cyl(g, 2.3, 2.3, 6.2, i === 0 ? "#eef2f8" : "#dfe7f5", i * 7.4, 0, 0, 14);
      cyl(g, 2.36, 2.36, 0.5, "#ffb454", i * 7.4, 2.2, 0, 14);
    }
    cyl(g, 2.0, 2.0, 5.4, "#dfe7f5", 0, 4.2, 0, 14);
    sph(g, 2.0, "#dfe7f5", 0, 6.9, 0, 1, 0.55, 1);
    mesh(g, new T.TorusGeometry(1.4, 0.34, 8, 16), lam("#8b97b0"), 0, -3.1, 0).rotation.x = Math.PI / 2;
    cyl(g, 1.05, 1.05, 0.5, "#151b2c", 0, -3.3, 0, 14);
    for (var s = -1; s <= 1; s += 2) {
      box(g, 9, 0.12, 4.6, "#1b3f7a", s * 13.2, 0, 0);
      box(g, 9.1, 0.16, 0.2, "#8fa6cf", s * 13.2, 0, 2.25);
      box(g, 9.1, 0.16, 0.2, "#8fa6cf", s * 13.2, 0, -2.25);
      box(g, 0.3, 0.3, 0.3, "#c6d2e6", s * 8.5, 0, 0);
    }
    cyl(g, 0.09, 0.09, 7, "#c8d4ee", 0, 10.5, 0, 6);
    mesh(g, new T.SphereGeometry(0.28, 8, 6), bas("#ff5a3c"), 0, 14.1, 0);
    var dish = mesh(g, new T.ConeGeometry(1.9, 1.2, 14, 1, true), lam("#dfe7f5", { side: T.DoubleSide }), 7, 4.4, 0); dish.rotation.x = Math.PI;
    scene.add(g);
    return g;
  }
  function makeLabelSprite(text, color, w, h) {
    var cvs = makeCanvas(256, 64, function (x) {
      x.font = "700 28px ui-monospace, Menlo, monospace"; x.textAlign = "center"; x.textBaseline = "middle";
      x.fillStyle = "rgba(4,8,18,.52)"; var tw = Math.min(244, x.measureText(text).width + 22); x.fillRect(128 - tw / 2, 12, tw, 40);
      x.fillStyle = color || "#dbe9ff"; x.fillText(text, 128, 33);
    });
    var tex = new T.CanvasTexture(cvs); tex.__own = true;
    var mat = new T.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, fog: false }); mat.__own = true;
    var sp = new T.Sprite(mat); sp.scale.set(w, h, 1); sp.renderOrder = -80;
    scene.add(sp);
    return sp;
  }
  function setLabel(sp, text) { if (!sp || sp.__t === text) return; sp.__t = text; var tex = sp.material.map; tex.image = makeCanvas(256, 64, function (x) { x.clearRect(0, 0, 256, 64); x.font = "700 28px ui-monospace, Menlo, monospace"; x.textAlign = "center"; x.textBaseline = "middle"; x.fillStyle = "rgba(4,8,18,.52)"; var tw = Math.min(244, x.measureText(text).width + 22); x.fillRect(128 - tw / 2, 12, tw, 40); x.fillStyle = sp.__col || "#dbe9ff"; x.fillText(text, 128, 33); }); tex.needsUpdate = true; }
  function buildRover() {
    var g = new T.Group();
    box(g, 3.4, 0.8, 1.8, "#f4f1e6", 0, 1.0, 0);
    box(g, 3.44, 0.18, 1.84, "#ffb454", 0, 1.02, 0);
    box(g, 1.3, 0.75, 1.5, "#dfe7f5", -0.3, 1.7, 0);
    box(g, 1.1, 0.32, 0.06, "#7fdcf2", -0.3, 1.74, 0.77);
    box(g, 0.16, 0.16, 1.4, "#c6d2e6", -1.1, 1.2, 0);
    cyl(g, 0.06, 0.06, 1.5, "#c8d4ee", 1.25, 2.0, 0, 6);
    mesh(g, new T.SphereGeometry(0.16, 8, 6), bas("#5fe3f0"), 1.25, 2.78, 0);
    box(g, 2.2, 0.08, 1.5, "#1b3f7a", 0.1, 2.2, -0.35).rotation.x = -0.28;
    var wheels = [];
    [[-1.25, 1], [-1.25, -1], [0, 1], [0, -1], [1.25, 1], [1.25, -1]].forEach(function (p) {
      var wgeo = new T.CylinderGeometry(0.56, 0.56, 0.42, 14); wgeo.rotateX(Math.PI / 2);
      var wm = mesh(g, wgeo, lam("#1b2233"), p[0], 0.56, p[1] * 0.96);
      var hgeo = new T.CylinderGeometry(0.26, 0.26, 0.44, 10); hgeo.rotateX(Math.PI / 2);
      mesh(wm, hgeo, lam("#8b98b5"), 0, 0, 0);
      wheels.push(wm);
    });
    g.__wheels = wheels;
    g.visible = false; scene.add(g);
    return g;
  }
  /* ------------------------------------------------------------ IVA cockpit (camera-local interior) */
  var COCKPIT = null, cockpitKnob = null;
  function buildCockpit() {
    var g = new T.Group(); g.visible = false;
    function cm(col, op) { return new T.MeshBasicMaterial({ color: col, fog: false, transparent: op != null, opacity: op == null ? 1 : op, depthWrite: op == null }); }
    function pn(w, h, d, mat, x, y, z, rz) { var m = new T.Mesh(new T.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); if (rz) m.rotation.z = rz; g.add(m); return m; }
    var dark = cm(0x0a1120), mid = cm(0x17243c), edge = cm(0x2c4166), trim = cm(0x0f1a2e);
    var amber = cm(0xffb454), cyan = cm(0x5fe3f0), pale = cm(0xdfe9ff), red = cm(0xff6b4a);
    var zF = -1.32, dF = 0.12;
    /* frame around the window opening: x -0.64..0.64, y -0.34..0.46 */
    pn(4.8, 0.9, dF, dark, 0, 0.91, zF);              /* brow  y 0.46..1.36 */
    pn(4.8, 1.3, dF, dark, 0, -0.99, zF);             /* dash  y -1.64..-0.34 */
    pn(1.9, 1.0, dF, dark, -1.59, 0.06, zF);          /* left pillar  x -2.54..-0.64 */
    pn(1.9, 1.0, dF, dark, 1.59, 0.06, zF);           /* right pillar */
    /* bevel trim strips on the inside edges of the window */
    pn(1.34, 0.045, dF + 0.03, edge, 0, 0.46, zF + 0.02);
    pn(1.34, 0.045, dF + 0.03, edge, 0, -0.34, zF + 0.02);
    pn(0.045, 0.84, dF + 0.03, edge, -0.64, 0.06, zF + 0.02);
    pn(0.045, 0.84, dF + 0.03, edge, 0.64, 0.06, zF + 0.02);
    /* amber seal line under the brow, cyan strip along the dash */
    pn(1.3, 0.028, dF + 0.05, amber, 0, 0.415, zF + 0.04);
    pn(0.9, 0.03, dF + 0.05, cyan, 0, -0.31, zF + 0.04);
    /* corner gussets */
    pn(0.36, 0.06, dF + 0.04, mid, -0.79, 0.34, zF + 0.03, -0.78);
    pn(0.36, 0.06, dF + 0.04, mid, 0.79, 0.34, zF + 0.03, 0.78);
    pn(0.3, 0.06, dF + 0.04, mid, -0.76, -0.24, zF + 0.03, 0.72);
    pn(0.3, 0.06, dF + 0.04, mid, 0.76, -0.24, zF + 0.03, -0.72);
    /* sloped instrument panel that sticks out toward the pilot */
    var dash = new T.Group(); dash.position.set(0, -0.52, zF + 0.08); dash.rotation.x = -0.42; g.add(dash);
    function dp(w, h, d, mat, x, y, z) { var m = new T.Mesh(new T.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); dash.add(m); return m; }
    dp(2.5, 0.46, 0.1, mid, 0, -0.06, 0);
    dp(2.5, 0.04, 0.12, trim, 0, 0.18, 0);
    /* two multi-function displays and a gauge cluster */
    dp(0.46, 0.26, 0.02, cm(0x0b2a3c), -0.62, 0.01, 0.062);
    dp(0.40, 0.02, 0.025, cyan, -0.62, 0.08, 0.066); dp(0.28, 0.02, 0.025, cyan, -0.68, 0.03, 0.066); dp(0.34, 0.02, 0.025, cyan, -0.66, -0.02, 0.066); dp(0.2, 0.02, 0.025, amber, -0.72, -0.07, 0.066);
    dp(0.46, 0.26, 0.02, cm(0x0b2a3c), 0.62, 0.01, 0.062);
    dp(0.38, 0.02, 0.025, cyan, 0.62, 0.08, 0.066); dp(0.3, 0.02, 0.025, cyan, 0.58, 0.03, 0.066); dp(0.36, 0.02, 0.025, amber, 0.6, -0.02, 0.066); dp(0.22, 0.02, 0.025, cyan, 0.66, -0.07, 0.066);
    [[-0.2, amber], [-0.09, cyan], [0.02, pale], [0.13, red], [0.24, cyan]].forEach(function (b) { dp(0.06, 0.06, 0.03, b[1], b[0], 0.1, 0.065); });
    dp(0.5, 0.16, 0.02, cm(0x101a2c), 0, -0.06, 0.062);
    dp(0.1, 0.1, 0.03, cm(0x11223a), 0, -0.04, 0.066);
    /* throttle lever: the knob slides as the throttle opens */
    dp(0.44, 0.035, 0.03, trim, 0, -0.13, 0.07);
    cockpitKnob = dp(0.085, 0.15, 0.075, amber, -0.14, -0.12, 0.095);
    /* overhead switch row on the brow */
    for (var s = -2; s <= 2; s++) { pn(0.08, 0.045, 0.04, s === 0 ? amber : pale, s * 0.13, 0.55, zF + 0.075); pn(0.11, 0.03, 0.035, trim, s * 0.13, 0.55, zF + 0.06); }
    /* side console ribs */
    pn(0.05, 0.72, 0.07, mid, -0.86, -0.02, zF + 0.09); pn(0.05, 0.72, 0.07, mid, 0.86, -0.02, zF + 0.09);
    pn(0.2, 0.05, 0.06, trim, -0.86, 0.28, zF + 0.1); pn(0.2, 0.05, 0.06, trim, 0.86, 0.28, zF + 0.1);
    pn(0.6, 0.05, 0.06, mid, 0, -0.52, zF + 0.09);
    /* subtle glass pane in the window */
    var glass = new T.Mesh(new T.PlaneGeometry(1.3, 0.82), new T.MeshBasicMaterial({ color: 0xaad8ff, transparent: true, opacity: 0.05, depthWrite: false, fog: false }));
    glass.position.set(0, 0.06, zF - 0.02); g.add(glass);
    g.frustumCulled = false;
    scene.add(g);
    COCKPIT = g;
    return g;
  }
  function buildExplosion() {
    var m = new T.SpriteMaterial({ map: TX.soft, color: 0xffa050, transparent: true, opacity: 0.95, depthWrite: false, blending: T.AdditiveBlending, fog: false });
    explosion = new T.Sprite(m); explosion.scale.set(18, 18, 1); explosion.visible = false; scene.add(explosion);
  }
  function getRoverGround(body) {
    if (roverObj && roverObj.__body === body.id) return roverObj;
    if (roverObj) { scene.remove(roverObj); disposeGeos(roverObj); }
    var g = buildRover();
    var Rv = planetRadius(body), R = 150;
    var geo = new T.CircleGeometry(R, 36).rotateX(-Math.PI / 2);
    var pos = geo.attributes.position, cols = new Float32Array(pos.count * 3), c1 = hex(body.col), c2 = hex(body.col2), Rp = prng(body.id.length * 771 + 3);
    for (var i = 0; i < pos.count; i++) {
      var x = pos.getX(i), z = pos.getZ(i);
      var n = Math.sin(x * 0.09 + 0.6) * Math.cos(z * 0.08 - 1.1) * 0.5 + 0.5;
      pos.setY(i, (n - 0.5) * 1.6 * smoothstep(4, 26, Math.abs(x)) + Math.sin(x * 0.02) * 0.8);
      var c = mixc(mixc(c2, c1, n), mixc(c1, [0.04, 0.05, 0.08], 0.25), Rp() * 0.3);
      cols[i * 3] = c[0] * 0.92; cols[i * 3 + 1] = c[1] * 0.92; cols[i * 3 + 2] = c[2] * 0.92;
    }
    geo.setAttribute("color", new T.BufferAttribute(cols, 3)); geo.computeVertexNormals();
    var ground = new T.Mesh(geo, new T.MeshLambertMaterial({ vertexColors: true })); g.add(ground);
    var rockCol = mixc(c1, [0.25, 0.25, 0.27], 0.55), rockMat = lam(rgbHex(rockCol));
    var rocks = [];
    for (var k = 0; k < 18; k++) {
      var rx = (Rp() - 0.5) * 130, rz = (Rp() - 0.5) * 130, rs = 0.5 + Rp() * 1.6;
      if (Math.abs(rz) < 4) rz += rz > 0 ? 5 : -5;
      var rk = mesh(g, new T.DodecahedronGeometry(rs, 0), rockMat, rx, rs * 0.35, rz);
      rk.rotation.set(Rp() * 3, Rp() * 3, Rp() * 3); rk.userData.sx = rx; rk.userData.rs = rs; rocks.push(rk);
    }
    mesh(g, new T.ConeGeometry(70, 34, 14, 1, true), lam(rgbHex(mixc(c2, [0.1, 0.1, 0.12], 0.35)), { side: T.DoubleSide }), 0, 12, -95);
    g.__rocks = rocks; g.__body = body.id;
    roverObj = g;
    return g;
  }

  /* ------------------------------------------------------------ smoke pool */
  var smokes = [], EXPL = null;
  function spawnSmoke(x, y, z, vx, vy, vz, size, life, colr) {
    if (smokes.length >= 46) { var old = smokes.shift(); scene.remove(old.sp); old.sp.material.dispose(); }
    var m = new T.SpriteMaterial({ map: TX.smoke, color: colr || 0xe8e4dc, transparent: true, opacity: 0.72, depthWrite: false, fog: true });
    m.__own = true;
    var sp = new T.Sprite(m); sp.position.set(x, y, z); sp.scale.set(size, size, 1);
    scene.add(sp);
    smokes.push({ sp: sp, vx: vx, vy: vy, vz: vz, life: life, max: life, size0: size });
  }

  /* ------------------------------------------------------------ init */
  function tryInit() {
    if (renderer) return true;
    if (failed) return false;
    try {
      if (!T) { failed = true; return false; }
      canvas = document.getElementById("scene3d");
      if (!canvas) {
        canvas = document.createElement("canvas");
        canvas.id = "scene3d"; canvas.setAttribute("aria-hidden", "true");
        var sc = document.getElementById("scene");
        sc.parentNode.insertBefore(canvas, sc);
      }
      renderer = new T.WebGLRenderer({ canvas: canvas, antialias: false, alpha: false, powerPreference: "high-performance", stencil: false });
      pixelRatio = Math.min(window.devicePixelRatio || 1, 1.5);
      renderer.setPixelRatio(pixelRatio);
      renderer.autoClear = true;
      renderer.setClearColor(0x070b18, 1);
      scene = new T.Scene();
      scene.fog = new T.FogExp2(0x9fc8e8, 0.0002);
      camera = new T.PerspectiveCamera(48, 1, 0.35, 9000);
      camera.position.set(10, 12, 40);
      ambient = new T.AmbientLight(0xffffff, 0.42); scene.add(ambient);
      sunLight = new T.DirectionalLight(0xffffff, 0.95); sunLight.position.set(0, 70, 70); scene.add(sunLight);
      buildTextures();
      buildSky();
      buildPad();
      buildClouds();
      ASTRONAUT = buildAstronaut(); ASTRONAUT.visible = false; scene.add(ASTRONAUT);
      STATION = buildStation(); STATION.visible = false;
      stationLabel = makeLabelSprite("STARLIFT STATION", "#bfe9f5", 150, 38); stationLabel.visible = false; stationLabel.__col = "#bfe9f5";
      buildExplosion();
      buildCockpit();
      wireInput();
      last.webgl = renderer.capabilities.isWebGL2 ? 2 : 1;
      return true;
    } catch (e) {
      failed = true; renderer = null;
      try { if (window.console && console.warn) console.warn("SL3D init failed, using 2D view:", e && e.message); } catch (e2) {}
      return false;
    }
  }
  function wireInput() {
    var ev = document.getElementById("scene"); if (!ev || ev.__sl3d) return; ev.__sl3d = true;
    var drag = null, touches = {};
    function pinchDist() { var k = Object.keys(touches); if (k.length < 2) return 0; var a = touches[k[0]], b = touches[k[1]]; return Math.hypot(a.x - b.x, a.y - b.y); }
    ev.addEventListener("pointerdown", function (e) {
      if (!active) return;
      touches[e.pointerId] = { x: e.clientX, y: e.clientY };
      if (Object.keys(touches).length === 1) drag = { id: e.pointerId, x: e.clientX, y: e.clientY };
      else if (Object.keys(touches).length === 2) { drag = { pinch: pinchDist(), zoom: cam.zoom }; }
    });
    ev.addEventListener("pointermove", function (e) {
      if (!active || !drag) return;
      if (touches[e.pointerId]) { touches[e.pointerId].x = e.clientX; touches[e.pointerId].y = e.clientY; }
      if (drag.pinch) { var d = pinchDist(); if (d > 0) cam.zoom = clamp(drag.zoom * drag.pinch / d, 0.55, 3.2); return; }
      if (e.pointerId !== drag.id) return;
      var dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.x = e.clientX; drag.y = e.clientY;
      cam.yaw = clamp(cam.yaw - dx * 0.006, -1.5, 1.5);
      cam.pitch = clamp(cam.pitch + dy * 0.004, -0.22, 0.85);
    });
    function up(e) { delete touches[e.pointerId]; if (Object.keys(touches).length < 2) drag = Object.keys(touches).length === 1 ? null : null; if (Object.keys(touches).length === 0) drag = null; }
    ev.addEventListener("pointerup", up); ev.addEventListener("pointercancel", up); ev.addEventListener("pointerleave", function (e) { if (drag && drag.id === e.pointerId) { up(e); } });
    ev.addEventListener("wheel", function (e) { if (!active) return; e.preventDefault(); cam.zoom = clamp(cam.zoom * (1 + clamp(e.deltaY, -120, 120) * 0.0012), 0.55, 3.2); }, { passive: false });
    ev.addEventListener("dblclick", function () { if (active) { cam.yaw = 0.42; cam.pitch = 0.15; cam.zoom = 1; } });
  }

  /* ------------------------------------------------------------ 3D local frame helpers */
  var AXIS_N = { x: 0, y: 0, z: 1 }, IDENT_Q = [0, 0, 0, 1];
  function dot3(a, b) { return a.x * b.x + a.y * b.y + a.z * b.z; }
  function cross3(a, b) { return { x: a.y * b.z - a.z * b.y, y: a.z * b.x - a.x * b.z, z: a.x * b.y - a.y * b.x }; }
  function norm3(v) { var l = Math.sqrt(v.x * v.x + v.y * v.y + v.z * v.z) || 1; return { x: v.x / l, y: v.y / l, z: v.z / l }; }
  /* Local frame in sim coordinates (= Three coordinates): U is radial up, E is east (prograde in the
     ecliptic), C = E x U closes the right-handed basis. Rocket, planet, pad and camera all use it. */
  function localFrame(U) {
    var E = cross3(U, AXIS_N), l = Math.sqrt(E.x * E.x + E.y * E.y + E.z * E.z);
    if (l < 0.05) { E = cross3(U, { x: 1, y: 0, z: 0 }); l = Math.sqrt(E.x * E.x + E.y * E.y + E.z * E.z) || 1; }
    E = { x: E.x / l, y: E.y / l, z: E.z / l };
    var Cv = cross3(E, U);
    var f = {
      U: U, E: E, C: Cv,
      v: function (e, c, u) { return new T.Vector3(E.x * e + Cv.x * c + U.x * u, E.y * e + Cv.y * c + U.y * u, E.z * e + Cv.z * c + U.z * u); },
      mat: new T.Matrix4().makeBasis(new T.Vector3(E.x, E.y, E.z), new T.Vector3(U.x, U.y, U.z), new T.Vector3(Cv.x, Cv.y, Cv.z))
    };
    f.quat = function () { return new T.Quaternion().setFromRotationMatrix(f.mat); };
    return f;
  }
  function simQuat(q) { q = q && q.length === 4 ? q : IDENT_Q; return new T.Quaternion(q[0], q[1], q[2], q[3]).normalize(); }
  /* Quaternion that stands an upright model (nose +Y, facing +Z) on radial up with a chosen facing. */
  function uprightQuat(U, facing) {
    var E = cross3(U, AXIS_N), l = Math.sqrt(E.x * E.x + E.y * E.y + E.z * E.z);
    if (l < 0.05) { E = cross3(U, { x: 1, y: 0, z: 0 }); l = Math.sqrt(E.x * E.x + E.y * E.y + E.z * E.z) || 1; }
    E = { x: E.x / l, y: E.y / l, z: E.z / l };
    var Zf = facing ? norm3(facing) : E, zz = dot3(Zf, U);
    var Zp = { x: Zf.x - U.x * zz, y: Zf.y - U.y * zz, z: Zf.z - U.z * zz };
    if (Math.sqrt(Zp.x * Zp.x + Zp.y * Zp.y + Zp.z * Zp.z) < 0.02) Zp = E;
    var X = cross3(U, Zp), xl = Math.sqrt(X.x * X.x + X.y * X.y + X.z * X.z) || 1;
    X = { x: X.x / xl, y: X.y / xl, z: X.z / xl };
    var Z2 = cross3(X, U);
    var m = new T.Matrix4().makeBasis(new T.Vector3(X.x, X.y, X.z), new T.Vector3(U.x, U.y, U.z), new T.Vector3(Z2.x, Z2.y, Z2.z));
    return new T.Quaternion().setFromRotationMatrix(m);
  }
  function spawnSmokeLocal(F, base, e, c, u, ve, vc, vu, size, life, colr) {
    var p = F.v((base ? base.x : 0) + e, (base ? base.y : 0) + c, (base ? base.z : 0) + u), v = F.v(ve, vc, vu);
    spawnSmoke(p.x, p.y, p.z, v.x, v.y, v.z, size, life, colr);
  }

  /* ------------------------------------------------------------ render */
  function render(sim, s, vd, opts) {
    if (!renderer && !tryInit()) return false;
    opts = opts || {};
    var dt = clamp(opts.dt || 0.016, 0.001, 0.05), t = opts.time || 0, time = t;
    clockT = t;
    if (mapGroup && mapGroup.visible) { mapGroup.visible = false; }
    W = Math.max(2, opts.W || W); H = Math.max(2, opts.H || H);
    if (VW !== W || VH !== H) { VW = W; VH = H; renderer.setSize(W, H, false); camera.aspect = W / H; camera.updateProjectionMatrix(); }
    var body = D.BODY[s.body] || D.BODY.verdant, tb = sim.missionTime || 0;
    var bp = D.bodyPos(body, tb);
    var sx = sim.x || 0, sy = sim.y || 0, sz = sim.z || 0;
    var rx = sx - bp.x, ry = sy - bp.y, rz = sz - (bp.z || 0);
    var rd = Math.sqrt(rx * rx + ry * ry + rz * rz) || 1;
    var U = { x: rx / rd, y: ry / rd, z: rz / rd };
    if (body.star) { var vr = Math.sqrt(sx * sx + sy * sy + sz * sz) || 1; U = { x: sx / vr, y: sy / vr, z: sz / vr }; }
    var F = localFrame(U);
    var alt = Math.max(0, body.star ? s.alt : (s.inBodySOI ? s.relAlt : s.alt));
    var atmo = body.atmo || 0;
    var k = atmo > 0 ? clamp(1 - alt / atmo, 0, 1) : 0;
    var isRover = !!(s.rov && !s.crashed);
    var rocketVisible = !s.crashed && !isRover;
    last.body = body.id; last.mode = isRover ? "rover" : "rocket";

    /* the sun keeps its true 3D direction from the ship */
    var sunP = D.bodyPos("solace", tb) || { x: 0, y: 0, z: 0 };
    var sunDir = norm3({ x: sunP.x - sx, y: sunP.y - sy, z: (sunP.z || 0) - sz });
    var sunV = F.v(dot3(sunDir, F.E), dot3(sunDir, F.C), dot3(sunDir, F.U));

    /* sky, fog, lights */
    updateSky(body, k, U);
    starsMat.opacity = clamp((1 - k * 1.1) * 0.95, 0.02, 0.95);
    sunSprite.material.opacity = 1; sunGlow.material.opacity = 0.5;
    scene.fog.color.setRGB(skyHorizon[0], skyHorizon[1], skyHorizon[2]);
    scene.fog.density = k > 0.01 ? 0.00034 * k + 0.000015 : 0.0000012;
    sunLight.position.set(sunDir.x * 100, sunDir.y * 100, sunDir.z * 100);
    sunLight.intensity = 0.86 + 0.24 * (1 - k);
    ambient.intensity = 0.4 + 0.1 * k;

    /* hide all planets and patches, then show the one under the ship */
    for (var pk in planets) planets[pk].pivot.visible = false;
    for (var qk in patches) patches[qk].visible = false;
    var P = body.star ? null : getPlanet(body);
    var RvP = P ? P.Rv : 0, depthP = 0;
    last.planet = false; last.planetId = ""; last.planetDepth = 0;
    if (P) {
      /* true altitude near the ground, then a compressed orbit diorama so the limb fills the lower view */
      var dvBase = clamp(RvP * 0.065, 40, 160);
      if (alt <= 800) depthP = alt;
      else if (alt >= 3200) depthP = dvBase;
      else { var ttP = (alt - 800) / 2400; ttP = ttP * ttP * (3 - 2 * ttP); depthP = lerp(800, dvBase, ttP); }
      P.pivot.position.copy(F.v(0, 0, -(depthP + RvP)));
      P.pivot.quaternion.copy(F.quat());
      setPlanetOpacity(P, 1);
      P.pivot.visible = !isRover;
      P.mesh.rotation.y = t * 0.012;
      last.planet = P.pivot.visible; last.planetDepth = depthP; last.planetId = last.planet ? body.id : "";
    }

    /* launch pad and landing patch, placed in the local tangent frame */
    var padDx = sx, padDy = sy - C.R, padDz = sz;
    var padDist = Math.sqrt(padDx * padDx + padDy * padDy + padDz * padDz);
    var padPos = null;
    if (padGroup) {
      padGroup.visible = false;
      if (body.id === "verdant" && alt < 5600 && padDist < 7000 && !isRover) {
        padGroup.visible = true;
        var pe2 = dot3({ x: -padDx, y: -padDy, z: -padDz }, F.E), pc2 = dot3({ x: -padDx, y: -padDy, z: -padDz }, F.C);
        padPos = { x: pe2, y: pc2, z: -depthP };
        padGroup.position.copy(F.v(pe2, pc2, -depthP));
        padGroup.quaternion.copy(F.quat());
      }
    }
    var patchObj = null;
    if (P && !isRover && alt < 360 && (body.id !== "verdant" || padDist >= 7000)) {
      patchObj = getPatch(body);
      patchObj.visible = true;
      patchObj.position.copy(F.v(0, 0, -alt));
      patchObj.quaternion.copy(F.quat());
    }

    /* clouds (atmosphere only) */
    var tint = body.id === "verdant" ? [1, 1, 1] : body.id === "ember" ? [1, 0.78, 0.66] : body.id === "mire" ? [0.86, 1, 0.92] : [1, 0.9, 0.74];
    for (var ci = 0; ci < cloudDefs.length; ci++) {
      var cd = cloudDefs[ci], cy = cd.alt - alt;
      if (atmo <= 0 || isRover || !P || cy < -140 || cy > 7200) { cd.sp.visible = false; continue; }
      var ca = cd.ang + t * cd.spd;
      cd.sp.visible = true;
      cd.sp.position.copy(F.v(Math.cos(ca) * cd.rad, Math.sin(ca) * cd.rad, cy));
      var fade = smoothstep(-140, 260, cy) * (1 - smoothstep(4200, 7200, cy)) * clamp(k * 1.25, 0, 1);
      cd.sp.material.opacity = cd.baseOp * fade;
      cd.sp.material.color.setRGB(tint[0], tint[1], tint[2]);
      var sc = cd.size * (0.9 + 0.2 * Math.sin(cd.ang));
      cd.sp.scale.set(sc, sc * 0.62, 1);
    }

    /* rocket: true 3D attitude from the simulation quaternion, sitting at the camera focus */
    var sig = (vd.stack || []).map(function (q) { return q.uid + q.id; }).join(",") + "|" + (vd.radials || []).map(function (r) { return r.uid + r.id + ":" + r.anchor; }).join(",");
    if (sig !== ROCKET.sig || !ROCKET.group) { ROCKET.sig = sig; buildRocket(vd); }
    var R = ROCKET;
    var ivaOn = !!opts.iva && !isRover && !s.crashed && !s.eva && rocketVisible;
    last.iva = ivaOn;
    var qR = simQuat(sim.q);
    var nose = new T.Vector3(0, 1, 0).applyQuaternion(qR);
    if (COCKPIT) COCKPIT.visible = ivaOn;
    if (R.group) {
      R.group.visible = rocketVisible && !ivaOn;
      R.group.quaternion.copy(qR);
      R.group.position.set(0, 0, 0);
    }
    if (R.chute) R.chute.visible = !!(s.chuteDeployed && !s.crashed && !isRover && !ivaOn);
    if (R.chute && R.chute.visible) {
      var open = clamp(s.chuteOpen == null ? 1 : s.chuteOpen, 0, 1), chLen = R.height + 1.2 + 5.6 * open, sway = Math.sin(t * 1.5) * 0.4 * open;
      R.chute.position.set(nose.x * chLen + F.E.x * sway, nose.y * chLen + F.E.y * sway, nose.z * chLen + F.E.z * sway);
      R.chute.quaternion.copy(qR);
      R.chute.scale.setScalar(0.22 + 0.78 * open);
      R.chute.rotateY(Math.sin(t * 1.2) * 0.06 * open);
    }

    /* flames and launch pad effects */
    var info = sim.engineInfo ? sim.engineInfo() : { coreOn: s.thrust > 0, boosterAlive: 0 };
    var th = s.throttle || 0, burningCore = !!(s.active && !s.eva && !s.crashed && th > 0.02 && info.coreOn);
    var burningBoost = !!(s.active && !s.eva && !s.crashed && th > 0.02 && info.boosterAlive > 0);
    var padRetractT = ((burningCore || burningBoost) && alt < 900) ? 1 : 0;
    padRetract += clamp(padRetractT - padRetract, -dt * 1.8, dt * 1.8);
    if (padRetract < 0.002) padRetract = 0;
    for (var pc = 0; pc < padClamps.length; pc++) padClamps[pc].rotation.z = -padRetract * 1.15;
    for (var pa = 0; pa < padArms.length; pa++) padArms[pa].rotation.z = padRetract * 1.05;
    var padLit = (burningCore || burningBoost) && alt < 180;
    if (padGlow) padGlow.material.opacity = padLit ? 0.4 + 0.16 * Math.sin(t * 41) : 0;
    if (padLit && alt < 60 && padPos) {
      for (var ds = 0; ds < 2; ds++) {
        var side = Math.random() < 0.5 ? -1 : 1;
        spawnSmokeLocal(F, padPos, side * (10 + Math.random() * 26), (Math.random() - 0.5) * 20, 0.7 + Math.random() * 2.2, side * (7 + Math.random() * 17), (Math.random() - 0.5) * 9, 3 + Math.random() * 7, 3.2 + Math.random() * 4.2, 1.15 + Math.random() * 0.95, ds ? 0xf2f5fa : 0xdde3ee);
      }
    }
    for (var fi = 0; fi < R.flames.length; fi++) {
      var fo = R.flames[fi], on = fo.__booster != null ? burningBoost : burningCore;
      fo.g.visible = !!on && rocketVisible && !ivaOn;
      if (!on) continue;
      var flick = 0.86 + 0.1 * Math.sin(t * 43 + fo.seed) + 0.07 * Math.sin(t * 71 + fo.seed * 2.3);
      var len = (1.3 + th * 3.4) * (fo.kind === "ion" ? 0.75 : 1) * flick * Math.max(1.4, fo.nr * 2.2) * (alt < 80 ? 1.3 : 1);
      fo.outer.scale.set(1, len, 1); fo.core.scale.set(1, len, 1);
      fo.outer.material.opacity = 0.9; fo.core.material.opacity = 0.92;
      fo.glow.scale.set(fo.nr * 6.5 * (0.85 + 0.2 * flick), fo.nr * 6.5 * (0.85 + 0.2 * flick), 1);
    }
    if ((burningCore || burningBoost) && alt < 450 && Math.random() < 0.8) {
      spawnSmokeLocal(F, null, (Math.random() - 0.5) * 14, (Math.random() - 0.5) * 8, Math.random() * 2, (Math.random() < 0.5 ? -1 : 1) * (5 + Math.random() * 12), (Math.random() - 0.5) * 5, 2 + Math.random() * 5, 2.6 + Math.random() * 3.4, 0.9 + Math.random() * 0.8);
    }
    var highUp = alt > 900;
    for (var si = smokes.length - 1; si >= 0; si--) {
      var smk = smokes[si]; smk.life -= dt * (highUp ? 7 : 1);
      if (smk.life <= 0) { scene.remove(smk.sp); smk.sp.material.dispose(); smokes.splice(si, 1); continue; }
      smk.sp.position.x += smk.vx * dt; smk.sp.position.y += smk.vy * dt; smk.sp.position.z += smk.vz * dt;
      smk.vx *= Math.exp(-0.6 * dt); smk.vy *= Math.exp(-0.4 * dt); smk.vz *= Math.exp(-0.6 * dt);
      var sk = smk.life / smk.max, ssize = smk.size0 * (1.5 - sk * 0.7);
      smk.sp.scale.set(ssize, ssize, 1);
      smk.sp.material.opacity = 0.34 * sk;
    }

    /* explosion on a crash */
    if (explosion) {
      explosion.visible = !!s.crashed && !isRover;
      if (explosion.visible) { var ek2 = 0.8 + 0.2 * Math.sin(t * 23), ep = F.v(0, 0, R.height * 0.3); explosion.position.copy(ep); explosion.scale.set(16 * ek2, 16 * ek2, 1); explosion.material.opacity = 0.75 + 0.2 * Math.sin(t * 31); }
    }

    /* distant bodies keep their true 3D directions */
    updateSkyBodies(body, tb, sim, F, k);

    /* astronaut outside in 3D */
    if (ASTRONAUT) {
      ASTRONAUT.visible = !!(s.eva && !isRover && rocketVisible);
      if (ASTRONAUT.visible) {
        var ew = sim.evaWorld ? sim.evaWorld() : s.eva;
        ASTRONAUT.position.set(ew.x - sx, ew.y - sy, ew.z - sz);
        var eb = D.BODY[ew.body || s.body] || body, ebp = D.bodyPos(eb, tb);
        var eu = norm3({ x: (ew.rx != null ? ew.rx : ew.x - ebp.x), y: (ew.ry != null ? ew.ry : ew.y - ebp.y), z: (ew.rz != null ? ew.rz : (ew.z || 0) - (ebp.z || 0)) });
        var mv = { x: sim.eva ? (sim.eva.ax || 0) : 0, y: sim.eva ? (sim.eva.ay || 0) : 0, z: sim.eva ? (sim.eva.az || 0) : 0 };
        var md = dot3(mv, eu), mf = { x: mv.x - eu.x * md, y: mv.y - eu.y * md, z: mv.z - eu.z * md };
        var face = Math.sqrt(mf.x * mf.x + mf.y * mf.y + mf.z * mf.z) > 0.15 ? mf : null;
        ASTRONAUT.quaternion.copy(uprightQuat(eu, face));
      }
    }

    /* flags on the current body */
    var flags = sim.flags || [], fkey = body.id + "|" + flags.length;
    if (fkey !== flagKey) {
      flagKey = fkey;
      if (flagGroup) { scene.remove(flagGroup); disposeGeos(flagGroup); }
      flagGroup = new T.Group();
      for (var fg = 0; fg < flags.length; fg++) {
        var one = new T.Group();
        mesh(one, new T.CylinderGeometry(0.05, 0.06, 2.8, 6), lam("#e8e4f2"), 0, 1.4, 0);
        box(one, 1.5, 0.85, 0.05, "#ffb454", 0.78, 2.3, 0);
        box(one, 0.4, 0.24, 0.06, "#1c2742", 0.62, 2.3, 0.01);
        mesh(one, new T.SphereGeometry(0.1, 6, 5), bas("#ffd27a"), 0, 2.86, 0);
        flagGroup.add(one);
      }
      scene.add(flagGroup);
    }
    if (flagGroup) {
      flagGroup.visible = !isRover && !s.crashed;
      for (var fj = 0; fj < flags.length; fj++) {
        var f = flags[fj], fgObj = flagGroup.children[fj]; if (!fgObj) continue;
        if (f.body !== sim.body) { fgObj.visible = false; continue; }
        fgObj.visible = true;
        var fb2 = D.BODY[f.body] || body, fbp = D.bodyPos(fb2, tb);
        fgObj.position.set(f.x - sx, f.y - sy, (f.z != null ? f.z : (sim.z || 0)) - sz);
        var frx = f.rx != null ? f.rx : f.x - fbp.x, fry = f.ry != null ? f.ry : f.y - fbp.y, frz = f.rz != null ? f.rz : (f.z || 0) - (fbp.z || 0);
        fgObj.quaternion.copy(uprightQuat(norm3({ x: frx, y: fry, z: frz }), null));
        fgObj.rotateY(Math.sin(t * 1.2 + fj) * 0.15);
      }
    }

    /* station in orbit (true 3D offset when close, direction marker when far) */
    if (STATION) {
      var sr = sim.stationRelative ? sim.stationRelative() : null;
      STATION.visible = false; stationLabel.visible = false;
      if (sr && body.id === "verdant" && sr.dist < 80000 && !isRover && !s.crashed) {
        var srx = -sr.x, sry = -sr.y, srz = -(sr.z || 0);
        if (sr.dist < 2400) {
          STATION.visible = true; STATION.position.set(srx, sry, srz); STATION.quaternion.identity(); STATION.scale.setScalar(1);
          stationLabel.visible = true; stationLabel.position.copy(STATION.position).add(F.v(0, 0, 13));
          var lw2 = clamp(sr.dist * 0.3, 10, 64); stationLabel.scale.set(lw2, lw2 * 0.25, 1);
          stationLabel.__col = "#bfe9f5"; setLabel(stationLabel, "STARLIFT STATION · " + fmtDistShort(sr.dist));
        } else {
          var sl = Math.sqrt(srx * srx + sry * sry + srz * srz) || 1, bx2 = srx / sl * 1500, by2 = sry / sl * 1500, bz2 = srz / sl * 1500;
          STATION.visible = true; STATION.position.set(bx2, by2, bz2); STATION.quaternion.identity(); STATION.scale.setScalar(3.2);
          stationLabel.visible = true; stationLabel.position.copy(STATION.position).add(F.v(0, 0, 46)); stationLabel.scale.set(210, 52, 1);
          stationLabel.__col = "#bfe9f5"; setLabel(stationLabel, "STARLIFT STATION · " + fmtDistShort(sr.dist));
        }
      }
    }

    /* rover mode keeps its dedicated ground diorama */
    if (isRover) {
      var robj = getRoverGround(body);
      robj.visible = true; robj.position.set(0, 0, 0);
      var rv = s.rov.rv || 0, spin = (sim.rov && sim.rov.wheel) || t * rv;
      if (robj.__wheels) for (var wi2 = 0; wi2 < robj.__wheels.length; wi2++) robj.__wheels[wi2].rotation.z = -spin;
      if (robj.__rocks) for (var ri = 0; ri < robj.__rocks.length; ri++) {
        var rk2 = robj.__rocks[ri]; rk2.position.x -= rv * dt; if (rk2.position.x < -68) rk2.position.x += 136; if (rk2.position.x > 68) rk2.position.x -= 136;
      }
      if (Math.abs(rv) > 1 && Math.random() < 0.5) spawnSmoke((rv > 0 ? -1 : 1) * (1.6 + Math.random() * 0.6), 0.4, (Math.random() - 0.5) * 1.8, (rv > 0 ? -1 : 1) * 2.5, 0.8 + Math.random(), (Math.random() - 0.5), 0.7 + Math.random() * 0.6, 0.9 + Math.random() * 0.5, 0xd8cfc0);
    } else if (roverObj) roverObj.visible = false;

    /* camera: local-up orbit view, the way a 3D space sim frames a ship */
    var shake = 0, zf = 1;
    if (opts.launchCine && opts.launchCine.active && alt < 9000) {
      var kk = clamp(opts.launchCine.t / 1.6, 0, 1), amp = (1 - kk) * 0.24 + 0.035;
      shake = amp; zf = 1 + (1 - kk) * 0.2;
    }
    if (ivaOn) {
      var eyeB = new T.Vector3(0, ROCKET.eyeY || R.height * 0.8, 0.04).applyQuaternion(qR);
      var upB = new T.Vector3(0, 0, 1).applyQuaternion(qR);
      var lookM = new T.Matrix4().lookAt(eyeB, eyeB.clone().add(nose), upB);
      camera.position.copy(eyeB);
      camera.quaternion.setFromRotationMatrix(lookM);
      camera.up.set(0, 1, 0);
      camera.fov = 62;
      if (COCKPIT) {
        COCKPIT.position.copy(camera.position); COCKPIT.quaternion.copy(camera.quaternion);
        var asp = W / H;
        COCKPIT.scale.set(clamp(asp / 1.6, 0.36, 1), clamp(asp / 1.1, 0.55, 1), 1);
      }
      if (cockpitKnob) cockpitKnob.position.x = -0.14 + clamp(th, 0, 1) * 0.28;
    } else if (isRover) {
      var distR = 11.5 * (0.6 + 0.4 * cam.zoom);
      camera.up.set(0, 1, 0);
      camera.position.set(Math.sin(cam.yaw) * distR, 3.4 + Math.sin(cam.pitch) * 9, Math.cos(cam.yaw) * distR);
      camera.lookAt(0, 1.3, 0);
      camera.fov = 46;
    } else {
      var base = R.height * 1.45 + 10, dist = base * cam.zoom * zf, midU = R.height * 0.48;
      var pitch = cam.pitch + (shake ? Math.sin(t * 53) * shake * 0.03 : 0);
      var cp = Math.cos(pitch), ce2 = Math.sin(cam.yaw) * cp, cc2 = Math.cos(cam.yaw) * cp, cu2 = Math.sin(pitch);
      camera.position.copy(F.v(ce2 * dist + (shake ? Math.sin(t * 61) * shake * 0.5 : 0), cc2 * dist, midU + cu2 * dist + (shake ? Math.sin(t * 47) * shake * 0.4 : 0)));
      camera.up.set(U.x, U.y, U.z);
      camera.lookAt(F.v(0, 0, midU));
      camera.fov = W / H < 0.7 ? 58 : 48;
    }
    camera.near = 0.3; camera.far = 9500; camera.updateProjectionMatrix();

    /* sky dome, stars and sun sit at infinity around the camera */
    skyMesh.position.copy(camera.position);
    if (starsObj) starsObj.position.copy(camera.position);
    sunGlow.position.copy(camera.position).addScaledVector(sunV, 3600);
    sunSprite.position.copy(sunGlow.position);

    renderer.render(scene, camera);
    last.calls = renderer.info.render.calls; last.tris = renderer.info.render.triangles;
    last.yaw = cam.yaw; last.pitch = cam.pitch; last.zoom = cam.zoom; last.rocketParts = R.anchorCount || 0; last.alt = alt;
    return true;
  }
  function fmtDistShort(m) { if (m >= 1000) return (m / 1000).toFixed(m >= 10000 ? 0 : 1) + " km"; return Math.round(m) + " m"; }
  function setPlanetOpacity(P, op) {
    op = clamp(op, 0, 1);
    var tr = op < 0.999;
    var hm = P.halo.material, rimM = P.rim ? P.rim.material : null, cloudM = P.cloud ? P.cloud.material : null, ringM = P.ring ? P.ring.material : null;
    P.mesh.material.transparent = tr; P.mesh.material.opacity = op;
    hm.transparent = tr; hm.opacity = (hm.__base || 0.1) * op;
    if (rimM) { rimM.transparent = tr; rimM.opacity = 0.06 * op; }
    if (cloudM) { cloudM.transparent = tr; cloudM.opacity = 0.72 * op; cloudM.depthWrite = false; }
    if (ringM) { ringM.transparent = tr; ringM.opacity = 0.72 * op; }
    P.pivot.visible = op > 0.01;
  }

  var skyBodies = {}, skyLabelGroup = null;
  function updateSkyBodies(body, tb, sim, F, k) {
    if (!skyLabelGroup) { skyLabelGroup = new T.Group(); scene.add(skyLabelGroup); }
    var vis = clamp(0.25 + 0.75 * (1 - k), 0, 0.96);
    var ids = ["verdant", "cinder", "moss", "ember", "halcyon", "kiln", "willow", "nemeris", "scoria", "tessaly", "aurelia", "sable", "mire"];
    for (var n = 0; n < ids.length; n++) {
      var id = ids[n], ob = D.BODY[id];
      if (!ob || !D.bodyPos) continue;
      if (id === body.id) { hideSky(id); continue; }
      var op2 = D.bodyPos(id, tb);
      var d = { x: op2.x - sim.x, y: op2.y - sim.y, z: (op2.z || 0) - (sim.z || 0) };
      var de = dot3(d, F.E), dc = dot3(d, F.C), du = dot3(d, F.U), l = Math.sqrt(de * de + dc * dc + du * du) || 1;
      var size = clamp(9 + Math.sqrt(ob.radius) * 0.05, 12, 74);
      var sb = skyBodies[id];
      if (!sb) {
        sb = skyBodies[id] = { mesh: new T.Mesh(new T.SphereGeometry(1, 20, 14), new T.MeshBasicMaterial({ color: new T.Color(ob.col), fog: false, transparent: true, opacity: 1 })), label: null };
        scene.add(sb.mesh);
        sb.label = makeLabelSprite(ob.name.toUpperCase(), "#cfe2ff", 120, 30); sb.label.__col = "#cfe2ff";
      }
      var pos = F.v(de / l * 3100, dc / l * 3100, du / l * 3100);
      sb.mesh.visible = true; sb.mesh.position.copy(pos); sb.mesh.scale.setScalar(size);
      sb.mesh.material.opacity = vis;
      sb.label.visible = true;
      sb.label.position.copy(pos).add(F.v(0, 0, -(size + 26)));
      sb.label.scale.set(size * 3.2 + 40, size * 0.8 + 10, 1);
    }
    function hideSky(id) { var sb = skyBodies[id]; if (sb) { sb.mesh.visible = false; sb.label.visible = false; } }
  }

  /* ------------------------------------------------------------ public API */
  S.available = function () { return !failed && !!T; };
  S.init = function () { return tryInit(); };
  S.setActive = function (on) {
    on = !!on;
    if (on === active && document.body && document.body.classList.contains("mode-3d") === on) return;
    active = on;
    if (document.body) document.body.classList.toggle("mode-3d", active);
    if (active && !renderer) tryInit();
  };
  S.resize = function (w, h) { W = Math.max(2, w || W); H = Math.max(2, h || H); };
  S.resetCamera = function () { cam.yaw = 0.42; cam.pitch = 0.15; cam.zoom = 1; };
  S.orbit = function (yaw, pitch, zoom) { if (yaw != null) cam.yaw = clamp(yaw, -1.5, 1.5); if (pitch != null) cam.pitch = clamp(pitch, -0.22, 0.85); if (zoom != null) cam.zoom = clamp(zoom, 0.55, 3.2); return { yaw: cam.yaw, pitch: cam.pitch, zoom: cam.zoom }; };
  S.clearEffects = function () {
    for (var i = smokes.length - 1; i >= 0; i--) { scene.remove(smokes[i].sp); smokes[i].sp.material.dispose(); }
    smokes.length = 0;
    if (explosion) explosion.visible = false;
  };
  /* ------------------------------------------------------------ 3D orbit map (shown when M is pressed) */
  var mapGroup = null, mapBodyObjs = {}, mapLabels = {}, mapSunSpr = null, mapSunLabel = null, mapStation = null, mapStationLabel = null;
  var mapShip = null, mapShipLabel = null, mapApSpr = null, mapPeSpr = null, mapApLabel = null, mapPeLabel = null, mapNodeSpr = null, mapNodeLabel = null;
  var mapLines = [], mapLineCache = [];
  function mapLabelSprite(text, color, w, h) {
    var cvs = makeCanvas(256, 64, function (x) {
      x.font = "700 26px ui-monospace, Menlo, monospace"; x.textAlign = "center"; x.textBaseline = "middle";
      x.fillStyle = "rgba(4,8,18,.6)"; var tw = Math.min(244, x.measureText(text).width + 22); x.fillRect(128 - tw / 2, 12, tw, 40);
      x.fillStyle = color || "#dbe9ff"; x.fillText(text, 128, 33);
    });
    var tex = new T.CanvasTexture(cvs); tex.__own = true;
    var mat = new T.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, depthTest: false, fog: false }); mat.__own = true;
    var sp = new T.Sprite(mat); sp.scale.set(w || 14, h || 3.5, 1); sp.renderOrder = 30;
    return sp;
  }
  function mapLabelText(sp, text) {
    if (!sp || sp.__t === text) return;
    sp.__t = text;
    var tex = sp.material.map;
    tex.image = makeCanvas(256, 64, function (x) {
      x.clearRect(0, 0, 256, 64); x.font = "700 26px ui-monospace, Menlo, monospace"; x.textAlign = "center"; x.textBaseline = "middle";
      x.fillStyle = "rgba(4,8,18,.6)"; var tw = Math.min(244, x.measureText(text).width + 22); x.fillRect(128 - tw / 2, 12, tw, 40);
      x.fillStyle = sp.__col || "#dbe9ff"; x.fillText(text, 128, 33);
    });
    tex.needsUpdate = true;
  }
  function mapDot(color, size) {
    var m = new T.SpriteMaterial({ map: TX.soft, color: color, transparent: true, opacity: 0.95, depthWrite: false, depthTest: false, fog: false, blending: T.AdditiveBlending });
    var s = new T.Sprite(m); s.scale.set(size, size, 1); s.renderOrder = 20;
    return s;
  }
  function ensureMap() {
    if (mapGroup) return mapGroup;
    mapGroup = new T.Group(); mapGroup.visible = false; scene.add(mapGroup);
    mapLines = [];
    for (var i = 0; i < 6; i++) {
      var lm = new T.LineBasicMaterial({ color: 0x5fe3f0, transparent: true, opacity: 0.75, depthWrite: false, fog: false });
      var line = new T.Line(new T.BufferGeometry(), lm); line.frustumCulled = false; line.visible = false; line.renderOrder = 10;
      mapGroup.add(line); mapLines.push(line);
    }
    return mapGroup;
  }
  function setMapLine(i, pts, color, opacity, dashed) {
    var line = mapLines[i]; if (!line) return;
    if (!pts || pts.length < 2) { line.visible = false; return; }
    var arr = new Float32Array(pts.length * 3);
    for (var k = 0; k < pts.length; k++) { arr[k * 3] = pts[k].x; arr[k * 3 + 1] = pts[k].y; arr[k * 3 + 2] = pts[k].z || 0; }
    if (line.geometry) line.geometry.dispose();
    var g = new T.BufferGeometry(); g.setAttribute("position", new T.BufferAttribute(arr, 3));
    line.geometry = g;
    line.material.color.setHex(color); line.material.opacity = opacity == null ? 0.8 : opacity;
    line.visible = true;
  }
  function renderMap(sim, s, opts) {
    if (!renderer && !tryInit()) return false;
    opts = opts || {};
    var t = opts.time || 0, sys = !!opts.sys, tb = sim.missionTime || 0;
    W = Math.max(2, opts.W || W); H = Math.max(2, opts.H || H);
    if (VW !== W || VH !== H) { VW = W; VH = H; renderer.setSize(W, H, false); camera.aspect = W / H; }
    ensureMap();
    /* hide the flight scene */
    for (var pk in planets) planets[pk].pivot.visible = false;
    for (var qk in patches) patches[qk].visible = false;
    if (padGroup) padGroup.visible = false;
    if (ROCKET.group) ROCKET.group.visible = false;
    if (ROCKET.chute) ROCKET.chute.visible = false;
    if (COCKPIT) COCKPIT.visible = false;
    if (ASTRONAUT) ASTRONAUT.visible = false;
    if (flagGroup) flagGroup.visible = false;
    if (STATION) STATION.visible = false;
    if (stationLabel) stationLabel.visible = false;
    if (roverObj) roverObj.visible = false;
    if (explosion) explosion.visible = false;
    if (sunSprite) sunSprite.visible = false;
    if (sunGlow) sunGlow.visible = false;
    for (var cdi = 0; cdi < cloudDefs.length; cdi++) cloudDefs[cdi].sp.visible = false;
    for (var sbi in skyBodies) { skyBodies[sbi].mesh.visible = false; skyBodies[sbi].label.visible = false; }
    for (var smi = 0; smi < smokes.length; smi++) smokes[smi].sp.visible = false;
    mapGroup.visible = true;

    /* dark space backdrop with the local horizon level on the map plane */
    updateSky(D.BODY.verdant, 0, { x: 0, y: 1, z: 0 });
    starsMat.opacity = 0.92;
    scene.fog.density = 0.0000012;
    ambient.intensity = 0.75; sunLight.intensity = 1;

    var body = D.BODY[s.body] || D.BODY.verdant;
    var span = opts.span || 4600000;
    var k = 100 / span;
    function off(t) { if (!sys) return { x: 0, y: 0, z: 0 }; return D.systemPos("verdant", t == null ? tb : t) || { x: 0, y: 0, z: 0 }; }
    function mpos(x, y, z, t) { var o = off(t); return new T.Vector3((o.x + x) * k, (o.y + y) * k, ((o.z || 0) + (z || 0)) * k); }
    function bodyMapPos(id, t) { var b = D.BODY[id] || D.BODY.verdant; if (sys) { var p = D.systemPos(b, t); return new T.Vector3(p.x * k, p.y * k, (p.z || 0) * k); } var q = D.bodyPos(b, t); return new T.Vector3(q.x * k, q.y * k, (q.z || 0) * k); }

    /* clear old lane lines and body objects each rebuild (sprites reused through caches) */
    setMapLine(0, null); setMapLine(1, null); setMapLine(2, null); setMapLine(3, null); setMapLine(4, null); setMapLine(5, null);
    /* lanes */
    var laneIdx = 0;
    function lane(center, orbit, inc, color, opacity) {
      if (laneIdx >= mapLines.length) return;
      var pts = [], ci = Math.cos(inc || 0), si = Math.sin(inc || 0), n = 72;
      for (var i = 0; i <= n; i++) { var a = i / n * TAU, r = orbit * k; pts.push({ x: center.x + Math.cos(a) * r, y: center.y + Math.sin(a) * r * ci, z: center.z + Math.sin(a) * r * si }); }
      setMapLine(laneIdx++, pts, color, opacity);
    }
    if (sys) {
      D.BODIES.forEach(function (b) {
        if (b.parent !== "solace") return;
        if (b.orbit * k > 108) return;
        lane(new T.Vector3(0, 0, 0), b.orbit, b.inc || 0, 0xffb454, 0.22);
      });
      if (!mapSunSpr) { mapSunSpr = mapDot(0xffd27a, 12); mapGroup.add(mapSunSpr); mapSunLabel = mapLabelSprite("SOLACE", "#ffe6a8", 12, 3); mapSunLabel.position.set(0, -4.6, 0); mapGroup.add(mapSunLabel); }
      mapSunSpr.visible = true; mapSunLabel.visible = true;
      mapSunSpr.position.set(0, 0, 0);
    } else {
      if (mapSunSpr) { mapSunSpr.visible = false; mapSunLabel.visible = false; }
      /* moon lanes around other planets, when they fit on the map */
      D.BODIES.forEach(function (b) {
        if (!b.parent || b.star) return;
        var par = D.BODY[b.parent];
        if (!par || b.parent === "solace" || b.parent === "verdant") return;
        if (b.orbit * k < 3 || b.orbit * k > 110) return;
        var pp = D.bodyPos(par, tb);
        lane(new T.Vector3(pp.x * k, pp.y * k, (pp.z || 0) * k), b.orbit, b.inc || 0, 0xffb454, 0.24);
      });
      /* station orbit and station marker */
      if (D.CONST.STATION_R * k > 2 && D.CONST.STATION_R * k < 110) lane(new T.Vector3(0, 0, 0), D.CONST.STATION_R, 0, 0x5fe3f0, 0.22);
      var sp0 = sim.stationPosition(tb);
      if (!mapStation) { mapStation = mapDot(0x5fe3f0, 4); mapGroup.add(mapStation); mapStationLabel = mapLabelSprite("STATION", "#5fe3f0", 11, 2.8); mapGroup.add(mapStationLabel); }
      mapStation.visible = true; mapStationLabel.visible = true;
      mapStation.position.set(sp0.x * k, sp0.y * k, (sp0.z || 0) * k);
      mapStationLabel.position.copy(mapStation.position).add(new T.Vector3(0, -3.1, 0));
    }

    /* bodies */
    var shown = {};
    D.BODIES.forEach(function (bb) {
      if (bb.star || bb.id === "verdant" && false) return;
      if (sys && bb.id === "verdant") { /* still shown as a planet */ }
      if (!sys && bb.parent === "solace") {
        /* planets other than Verdant can sit inside the local span when close */
        var q0 = D.bodyPos(bb.id, tb);
        if (Math.abs(q0.x) * k > 118 || Math.abs(q0.y) * k > 118) return;
      }
      shown[bb.id] = true;
      var bp = bodyMapPos(bb.id, tb);
      var ob = mapBodyObjs[bb.id];
      if (!ob) {
        var g = new T.Group();
        var meshB = new T.Mesh(new T.SphereGeometry(1, 16, 12), new T.MeshBasicMaterial({ color: new T.Color(bb.col), fog: false }));
        g.add(meshB);
        var halo = mapDot(new T.Color(bb.col).getHex(), 1); g.add(halo);
        var lab = mapLabelSprite(bb.name.toUpperCase(), "#eaf2ff", 13, 3.2);
        g.add(lab);
        mapGroup.add(g);
        ob = mapBodyObjs[bb.id] = { g: g, mesh: meshB, halo: halo, label: lab, r: 2 };
      }
      var br = clamp(bb.radius * k * 3.2, sys ? 1.2 : 1.7, sys ? 3.4 : 5.5);
      ob.r = br;
      ob.mesh.scale.setScalar(br);
      ob.halo.scale.set(br * 7, br * 7, 1);
      ob.label.scale.set(13, 3.2, 1);
      ob.label.position.set(0, -(br + 3.4), 0);
      ob.label.__col = (sim.body === bb.id) ? "#5fe3f0" : "#eaf2ff";
      var ltxt = bb.name.toUpperCase() + (sim.visited && sim.visited[bb.id] ? " ✓" : "");
      mapLabelText(ob.label, ltxt);
      ob.g.visible = true; ob.g.position.copy(bp);
    });
    for (var bid in mapBodyObjs) if (!shown[bid]) mapBodyObjs[bid].g.visible = false;

    /* predicted trajectory */
    var node = sim.node;
    var pts = sim.predictPoints(node, node ? 460 : 560, 26);
    function mapPts(list) { var out = []; for (var i = 0; i < list.length; i++) out.push(mpos(list[i].x, list[i].y, list[i].z, list[i].t)); return out; }
    var li = laneIdx;
    if (node) {
      var split = pts.length, best = 1e9;
      for (var q2 = 0; q2 < pts.length; q2++) { var dd = Math.abs(pts[q2].t - node.t); if (dd < best) { best = dd; split = q2 + 1; } }
      setMapLine(li++, mapPts(pts.slice(0, split)), 0xffffff, 0.4);
      setMapLine(li++, mapPts(pts.slice(split)), 0x5fe3f0, 0.95);
    } else setMapLine(li++, mapPts(pts), 0x5fe3f0, 0.9);

    /* AP / PE markers for the current orbit */
    var el = sim.elements(sim.body), bb2 = D.BODY[sim.body] || D.BODY.verdant;
    var cWorld = bodyMapPos(sim.body, tb), cu = { x: cWorld.x / k, y: cWorld.y / k, z: cWorld.z / k };
    function orbitPoint(rRel, dir) { return new T.Vector3((cu.x + dir.x * rRel) * k, (cu.y + dir.y * rRel) * k, (cu.z + (dir.z || 0) * rRel) * k); }
    if (!mapApSpr) {
      mapApSpr = mapDot(0xffb454, 4); mapGroup.add(mapApSpr); mapApLabel = mapLabelSprite("APO", "#ffb454", 13, 3.2); mapGroup.add(mapApLabel);
      mapPeSpr = mapDot(0x5fe3f0, 4); mapGroup.add(mapPeSpr); mapPeLabel = mapLabelSprite("PE", "#5fe3f0", 13, 3.2); mapGroup.add(mapPeLabel);
    }
    mapApSpr.visible = mapApLabel.visible = false; mapPeSpr.visible = mapPeLabel.visible = false;
    if (!el.escape && isFinite(el.apo) && el.apo > 0) {
      var pa = orbitPoint(bb2.radius + el.apo, el.peDir);
      mapApSpr.visible = true; mapApSpr.position.copy(pa); mapApLabel.visible = true; mapApLabel.position.copy(pa).add(new T.Vector3(0, 3.4, 0));
      mapLabelText(mapApLabel, "APO " + fmtDistShort(el.apo));
    }
    if (el.pe > 0 && !el.escape) {
      var pp2 = orbitPoint(bb2.radius + el.pe, { x: -el.peDir.x, y: -el.peDir.y, z: -el.peDir.z });
      mapPeSpr.visible = true; mapPeSpr.position.copy(pp2); mapPeLabel.visible = true; mapPeLabel.position.copy(pp2).add(new T.Vector3(0, -3.4, 0));
      mapLabelText(mapPeLabel, "PE " + fmtDistShort(el.pe));
    }

    /* node marker */
    if (!mapNodeSpr) { mapNodeSpr = mapDot(0xffd166, 6); mapGroup.add(mapNodeSpr); mapNodeLabel = mapLabelSprite("NODE", "#ffd166", 20, 3.2); mapGroup.add(mapNodeLabel); }
    mapNodeSpr.visible = mapNodeLabel.visible = false;
    if (node) {
      var pn = sim.propagate(sim.missionTime, node.t, null, 20);
      if (pn.length) {
        var np = pn[pn.length - 1], nv = mpos(np.x, np.y, np.z, node.t);
        mapNodeSpr.visible = true; mapNodeSpr.position.copy(nv); mapNodeLabel.visible = true; mapNodeLabel.position.copy(nv).add(new T.Vector3(0, 3.8, 0));
        mapLabelText(mapNodeLabel, "NODE " + Math.round(sim.nodeDv()) + " m/s · T" + Math.max(0, Math.round(node.t - sim.missionTime)) + "s");
      }
    }

    /* ship marker */
    if (!mapShip) {
      mapShip = new T.Group();
      var core = new T.Mesh(new T.SphereGeometry(1, 10, 8), new T.MeshBasicMaterial({ color: 0xffffff, fog: false })); core.scale.setScalar(1.0); mapShip.add(core);
      var halo2 = mapDot(0x9fe6ff, 6); mapShip.add(halo2);
      mapShipLabel = mapLabelSprite("SHIP", "#ffffff", 9, 2.4); mapShipLabel.position.set(0, 2.8, 0); mapShip.add(mapShipLabel);
      mapGroup.add(mapShip);
    }
    mapShip.visible = true;
    mapShip.position.copy(mpos(sim.x || 0, sim.y || 0, sim.z || 0, tb));

    /* camera looks down on the ecliptic from a slight tilt so the 3D planes show as ellipses */
    var aspect = W / H, tilt = 0.34, halfH = 112 * (aspect < 1 ? 1 / aspect : 1), dist = halfH / Math.tan(21 * Math.PI / 180);
    scene.fog.color.setRGB(0.012, 0.02, 0.055);
    renderer.setClearColor(new T.Color(0.012, 0.02, 0.055));
    camera.position.set(0, -Math.sin(tilt) * dist, Math.cos(tilt) * dist);
    camera.up.set(0, 1, 0);
    camera.lookAt(0, 0, 0);
    camera.fov = 42; camera.near = 0.5; camera.far = 16000; camera.updateProjectionMatrix();
    skyMesh.position.copy(camera.position);
    if (starsObj) starsObj.position.copy(camera.position);
    renderer.render(scene, camera);
    last.calls = renderer.info.render.calls; last.tris = renderer.info.render.triangles;
    last.mode = "map"; last.planet = false; last.planetId = ""; last.planetDepth = 0; last.iva = false; last.body = s.body; last.alt = s.inBodySOI ? s.relAlt : s.alt;
    return true;
  }
  S.render = render;
  S.renderMap = renderMap;
  S.info = function () {
    return {
      available: !failed && !!T, active: active, webgl: last.webgl || 0, calls: last.calls, triangles: last.tris,
      rocketParts: last.rocketParts || 0, rocketHeight: ROCKET.height || 0, yaw: cam.yaw, pitch: cam.pitch, zoom: cam.zoom,
      body: last.body, mode: last.mode, planet: !!last.planet, planetId: last.planetId || "", planetDepth: last.planetDepth || 0,
      canvas: !!canvas, canvasW: canvas ? canvas.width : 0, canvasH: canvas ? canvas.height : 0, alt: last.alt || 0, iva: !!last.iva, failed: failed
    };
  };
})();
