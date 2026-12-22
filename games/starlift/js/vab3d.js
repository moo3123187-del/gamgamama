/* Starlift Program — 3D Vehicle Assembly Building view (Three.js via local three.min.js).
   Draws the rocket design standing in a 3D hangar with a service gantry and crew.
   Original code and procedural art. Exposes window.SLVab3D. */
(function () {
  "use strict";
  var T = window.THREE, D = window.SLData;
  var PARTS = D ? D.PARTS : {};
  var S = window.SLVab3D = window.SLVab3D || {};
  var TAU = Math.PI * 2;
  var renderer = null, scene = null, camera = null, canvas = null, failed = false;
  var active = false, W = 2, H = 2, VW = 1, VH = 1, pixelRatio = 1;
  var cam = { yaw: 0.52, pitch: 0.16, zoom: 1 };
  var last = { calls: 0, tris: 0, height: 0, parts: 0, built: false };
  var ambient, keyLight, warmLight, coolLight, floorMesh, backdrop, rocketGroup = null, gantryGroup = null, crewGroup = null, hangarGroup = null;
  var crewBits = [], beacon = null, beaconGlow = null, mountGroup = null;
  var clockT = 0, sigNow = "";
  var MATS = {}, BASIC = {};
  var ROCKET = { sig: "", group: null, height: 8, halfWidth: 2 };

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function prng(seed) { var s = (seed >>> 0) || 1; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  function makeCanvas(w, h, draw) { var c = document.createElement("canvas"); c.width = w; c.height = h; draw(c.getContext("2d"), w, h); return c; }
  function canvasTex(w, h, draw) { return new T.CanvasTexture(makeCanvas(w, h, draw)); }
  function lam(color, opts) {
    var key = color + "|" + (opts ? JSON.stringify(opts) : "");
    if (!MATS[key]) { var p = { color: color }; if (opts) for (var k in opts) p[k] = opts[k]; MATS[key] = new T.MeshLambertMaterial(p); }
    return MATS[key];
  }
  function bas(color, opts) {
    var key = color + "|" + (opts ? JSON.stringify(opts) : "");
    if (!BASIC[key]) { var p = { color: color }; if (opts) for (var k in opts) p[k] = opts[k]; BASIC[key] = new T.MeshBasicMaterial(p); }
    return BASIC[key];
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
  function glowSprite(parent, x, y, z, size, color, opacity, map) {
    var m = new T.SpriteMaterial({ map: map, color: color, transparent: true, opacity: opacity == null ? 0.6 : opacity, depthWrite: false, fog: false, blending: T.AdditiveBlending });
    if (!map || map.__own !== false) m.__own = true;
    var sp = new T.Sprite(m); sp.position.set(x || 0, y || 0, z || 0); sp.scale.set(size || 6, size || 6, 1); parent.add(sp);
    return sp;
  }

  /* ------------------------------------------------------------ textures */
  var TX = {};
  function buildTextures() {
    TX.soft = canvasTex(64, 64, function (x) {
      var g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
      g.addColorStop(0, "rgba(255,255,255,1)"); g.addColorStop(0.35, "rgba(255,255,255,.6)"); g.addColorStop(1, "rgba(255,255,255,0)");
      x.fillStyle = g; x.fillRect(0, 0, 64, 64);
    });
    TX.floor = canvasTex(1024, 1024, function (x) {
      var R = prng(771);
      x.fillStyle = "#252c40"; x.fillRect(0, 0, 1024, 1024);
      for (var i = 0; i < 2600; i++) {
        var g = 130 + Math.floor(R() * 70);
        x.fillStyle = "rgba(" + g + "," + (g + 6) + "," + (g + 20) + "," + (0.025 + R() * 0.05) + ")";
        x.fillRect(R() * 1024, R() * 1024, 2 + R() * 8, 2 + R() * 8);
      }
      /* expansion joints every 5 m (floor is 95 m across, 1024 px) */
      var pxm = 1024 / 95;
      x.strokeStyle = "rgba(8,12,24,.5)"; x.lineWidth = 2;
      for (var k = -9; k <= 9; k++) {
        x.beginPath(); x.moveTo(512 + k * 5 * pxm, 0); x.lineTo(512 + k * 5 * pxm, 1024); x.stroke();
        x.beginPath(); x.moveTo(0, 512 + k * 5 * pxm); x.lineTo(1024, 512 + k * 5 * pxm); x.stroke();
      }
      x.strokeStyle = "rgba(150,175,220,.1)"; x.lineWidth = 1;
      for (var k2 = -18; k2 <= 18; k2++) {
        x.beginPath(); x.moveTo(512 + k2 * 2.5 * pxm, 0); x.lineTo(512 + k2 * 2.5 * pxm, 1024); x.stroke();
        x.beginPath(); x.moveTo(0, 512 + k2 * 2.5 * pxm); x.lineTo(1024, 512 + k2 * 2.5 * pxm); x.stroke();
      }
      /* amber safety ring around the launch mount */
      x.strokeStyle = "rgba(255,180,84,.85)"; x.lineWidth = 7; x.beginPath(); x.arc(512, 512, 5.6 * pxm, 0, TAU); x.stroke();
      x.strokeStyle = "rgba(255,180,84,.3)"; x.lineWidth = 26; x.beginPath(); x.arc(512, 512, 6.5 * pxm, 0, TAU); x.stroke();
      /* hazard chevrons ring */
      for (var c = 0; c < 48; c++) {
        var a = c / 48 * TAU, r1 = 4.55 * pxm, r2 = 5.15 * pxm;
        x.strokeStyle = c % 2 ? "#ffb454" : "#1a2032"; x.lineWidth = 10;
        x.beginPath(); x.arc(512, 512, (r1 + r2) / 2, a, a + TAU / 48 - 0.02); x.stroke();
      }
      /* guide lanes to the bay door */
      x.fillStyle = "rgba(255,180,84,.32)";
      x.fillRect(512 - 0.35 * pxm, 0, 0.22 * pxm, 350); x.fillRect(512 + 0.13 * pxm, 0, 0.22 * pxm, 350);
      x.fillStyle = "rgba(95,227,240,.16)";
      x.fillRect(0, 512 - 0.22 * pxm, 512 - 7 * pxm, 0.44 * pxm); x.fillRect(512 + 7 * pxm, 512 - 0.22 * pxm, 512, 0.44 * pxm);
      /* grime ring near mount + corner vignette */
      var vg = x.createRadialGradient(512, 512, 120, 512, 512, 700);
      vg.addColorStop(0, "rgba(0,0,0,0)"); vg.addColorStop(0.72, "rgba(0,0,0,.08)"); vg.addColorStop(1, "rgba(0,0,0,.62)");
      x.fillStyle = vg; x.fillRect(0, 0, 1024, 1024);
    });
    TX.floor.anisotropy = 4;
    TX.sky = canvasTex(1024, 512, function (x) {
      var R = prng(4411);
      var g = x.createLinearGradient(0, 0, 0, 512);
      g.addColorStop(0, "#050a1c"); g.addColorStop(0.34, "#121d46"); g.addColorStop(0.58, "#3b2c62"); g.addColorStop(0.74, "#a04f5c"); g.addColorStop(0.86, "#f0a45c"); g.addColorStop(1, "#ffd08a");
      x.fillStyle = g; x.fillRect(0, 0, 1024, 512);
      for (var i = 0; i < 340; i++) {
        var sy = R() * 330, a = (1 - sy / 360) * 0.85;
        x.fillStyle = "rgba(235,242,255," + a.toFixed(2) + ")";
        var sz = R() < 0.12 ? 2.2 : 1.2; x.fillRect(R() * 1024, sy, sz, sz);
      }
      /* a soft moon and a small comet streak */
      var mg = x.createRadialGradient(760, 132, 4, 760, 132, 58); mg.addColorStop(0, "rgba(255,248,225,.9)"); mg.addColorStop(0.3, "rgba(255,238,200,.35)"); mg.addColorStop(1, "rgba(255,238,200,0)");
      x.fillStyle = mg; x.fillRect(690, 62, 140, 140);
      x.fillStyle = "#fff6de"; x.beginPath(); x.arc(760, 132, 17, 0, TAU); x.fill();
      x.strokeStyle = "rgba(220,235,255,.5)"; x.lineWidth = 2; x.beginPath(); x.moveTo(180, 96); x.lineTo(255, 120); x.stroke();
      /* far ridge line */
      x.fillStyle = "#0d1328";
      x.beginPath(); x.moveTo(0, 512);
      for (var rx = 0; rx <= 1024; rx += 32) x.lineTo(rx, 418 - Math.sin(rx * 0.011) * 26 - Math.sin(rx * 0.031 + 1.3) * 12);
      x.lineTo(1024, 512); x.closePath(); x.fill();
      x.fillStyle = "#080d1e";
      x.beginPath(); x.moveTo(0, 512);
      for (var rx2 = 0; rx2 <= 1024; rx2 += 24) x.lineTo(rx2, 462 - Math.sin(rx2 * 0.017 + 2.2) * 20);
      x.lineTo(1024, 512); x.closePath(); x.fill();
    });
    TX.sign = canvasTex(768, 128, function (x) {
      x.fillStyle = "#0b1326"; x.fillRect(0, 0, 768, 128);
      x.strokeStyle = "#ffb454"; x.lineWidth = 6; x.strokeRect(6, 6, 756, 116);
      x.fillStyle = "#ffb454"; x.fillRect(22, 22, 10, 84); x.fillRect(736, 22, 10, 84);
      x.textAlign = "center"; x.textBaseline = "middle";
      x.fillStyle = "#f4f1e6"; x.font = "800 46px ui-sans-serif, system-ui, Arial, sans-serif";
      x.fillText("STARLIFT VEHICLE ASSEMBLY", 384, 48);
      x.fillStyle = "#8fa6cf"; x.font = "700 20px ui-monospace, Menlo, monospace";
      x.fillText("BAY 01  ·  VERTICAL INTEGRATION  ·  PAD ONE", 384, 92);
    });
    TX.plate = canvasTex(512, 64, function (x) {
      x.fillStyle = "rgba(0,0,0,0)"; x.fillRect(0, 0, 512, 64);
      x.textAlign = "center"; x.textBaseline = "middle"; x.fillStyle = "#ffd9a2"; x.font = "800 25px ui-monospace, Menlo, monospace";
      x.fillText("CAUTION · ASSEMBLY BAY", 256, 34);
    });
  }

  /* ------------------------------------------------------------ rocket models (adapted from render3d.js) */
  var TANK_STYLE = {
    finch: ["#f4f1e6", "#8fe9f5"], dove: ["#f4f1e6", "#2fd0e0"], sparrow: ["#f4f1e6", "#ffb454"], albatross: ["#f4f1e6", "#ff6b4a"], pelican: ["#f4f1e6", "#ffb454"], aurora: ["#e8edf5", "#c9d6e8"],
    taper: ["#d5dbe6", "#98a5bd"], wren: ["#f4f1e6", "#5fe3f0"], kestrelT: ["#f4f1e6", "#ffd08a"], longtank: ["#c6d2e6", "#8fa6cf"], cormorant: ["#eef1f4", "#ff9a58"], titan: ["#dfe7f5", "#5fe3f0"], squirt: ["#e8edf5", "#8fa6cf"]
  };
  var WIDTHS = {
    pod: 1.7, probe: 1.1, lander: 1.9, cabin: 2.3, finch: 1.15, dove: 1.5, sparrow: 1.8, albatross: 2.1, pelican: 2.35, aurora: 2.65, taper: 1.9, nose: 1.2, pip: 1.3, tern: 1.5, skipper: 1.8, heron: 1.6, gale: 1.7, osprey: 2.4, chute: 0.95, clamp: 2.0, separator: 1.9, heatshield: 1.85, heatshield2: 2.0, docking: 1.6, battery: 1.4, reaction: 1.4, antenna: 1.0, thermo: 0.8, baro: 0.8, magnet: 0.8, goo: 1.3, materials: 1.7, telescope: 1.2, rover: 1.55, fairing: 1.6, jet: 1.45, batteryLarge: 1.5,
    wren: 1.0, kite: 1.1, thistle: 1.0, kestrelT: 1.9, skua: 1.6, longtank: 2.1, cormorant: 2.8, gannet: 2.3, colossus: 2.7, cedar: 1.5, redwood: 1.9, clampHeavy: 2.6, adapter2: 2.4, noseHeavy: 2.4, fairingBig: 2.6, titan: 3.2, torch: 1.8, atom: 2.0, ion: 1.1, puff: 1.2, squirt: 1.3, reaction2: 1.6, rcsBig: 1.5, truss: 1.7, airlock: 2.0, hub: 2.1, hab: 2.3, cupola: 2.0, delta: 1.8, canard: 1.2, tail: 1.6, heatshield3: 2.4, legsHeavy: 1.8, ridge: 1.6, seismo: 1.1, drill: 1.4, spectro: 0.9, reactor: 1.5, solarHuge: 1.8, antennaBig: 1.4
  };
  function widthFor(id) { return WIDTHS[id] || 1.6; }

  function tankModel(pg, id, w, h) {
    var st = TANK_STYLE[id] || ["#f4f1e6", "#ffb454"], r = w / 2;
    cyl(pg, r, r, h * 0.97, st[0], 0, 0, 0, 18);
    cyl(pg, r * 1.015, r * 1.015, h * 0.055, "#b9c0cd", 0, h * 0.47, 0, 18);
    cyl(pg, r * 1.015, r * 1.015, h * 0.055, "#8a93a4", 0, -h * 0.47, 0, 18);
    cyl(pg, r * 1.02, r * 1.02, h * 0.1, st[1], 0, h * 0.24, 0, 18);
    if (id === "albatross" || id === "pelican" || id === "aurora" || id === "cormorant") cyl(pg, r * 1.02, r * 1.02, h * 0.06, st[1], 0, -h * 0.3, 0, 18);
    if (id === "cormorant" || id === "titan" || id === "longtank") cyl(pg, r * 1.025, r * 1.025, h * 0.045, "#2b3448", 0, -h * 0.14, 0, 18);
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
          var pt = mesh(pg, new T.CylinderGeometry(r * 0.34, r * 0.34, r * 0.55, 12), lam("#8fa0ba"), Math.cos(a) * r * 0.95, 0, Math.sin(a) * r * 0.95);
          pt.rotation.z = Math.PI / 2; pt.rotation.y = -a;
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
      var big = id === "fairing" || id === "fairingBig";
      cyl(pg, r * 0.96, r * 0.96, h * (big ? 0.42 : 0.18), "#f4f1e6", 0, -h * (big ? 0.29 : 0.4), 0, 18);
      cyl(pg, r * 0.08, r * 0.96, h * (big ? 0.58 : 0.8), "#f4f1e6", 0, h * (big ? 0.21 : 0.1), 0, 18);
      if (big) cyl(pg, r * 0.97, r * 0.97, h * 0.07, "#ffb454", 0, -h * 0.36, 0, 18);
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
      [[-1, 1], [1, 1], [1, -1], [-1, -1]].forEach(function (o) {
        box(pg, tr, 0.16, 0.16, "#8fa0ba", o[0] * tr * 0.5, h * 0.47, o[1] * tr); box(pg, 0.16, 0.16, tr, "#8fa0ba", o[0] * tr, h * 0.47, o[1] * tr * 0.5);
        box(pg, tr, 0.16, 0.16, "#8fa0ba", o[0] * tr * 0.5, -h * 0.47, o[1] * tr); box(pg, 0.16, 0.16, tr, "#8fa0ba", o[0] * tr, -h * 0.47, o[1] * tr * 0.5);
      });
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
      if (id === "goo") sph(pg, h * 0.42, "#7fe08a", 0, 0, r * 0.86);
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

  var BOOSTER_STYLE = { alder: "#ffb454", birch: "#e8edf5", cedar: "#ff8a4c", redwood: "#dfe7f5" };
  function buildRocket(design) {
    if (ROCKET.group) { scene.remove(ROCKET.group); disposeGeos(ROCKET.group); ROCKET.group = null; }
    var grp = new T.Group();
    var stack = design.stack || [], radials = design.radials || [];
    var y = 0, anchors = [], lastY = 0, i;
    for (i = stack.length - 1; i >= 0; i--) {
      var q = stack[i], p = PARTS[q.id]; if (!p) continue;
      var h = p.h || 1.2, w = widthFor(q.id);
      anchors[i] = { y: y, r: w / 2 };
      var pg = new T.Group(); pg.position.y = y + h / 2; grp.add(pg);
      if (p.kind === "Tank") tankModel(pg, q.id, w, h);
      else if (p.kind === "Engine") engineModel(pg, q.id, p, w, h);
      else bodyModel(pg, q.id, p, w, h);
      y += h; lastY = y;
    }
    var Hm = Math.max(1.6, lastY);
    ROCKET.height = Hm;
    ROCKET.parts = stack.length + radials.length;
    var halfW = 1;
    for (i = 0; i < stack.length; i++) { var sw = widthFor(stack[i].id) / 2; if (sw > halfW) halfW = sw; }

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
          if (bx + br > halfW) halfW = bx + br;
          var bg = new T.Group(); bg.position.set(bx, anc.y, 0); rg.add(bg);
          var bcol = BOOSTER_STYLE[rr.id] || "#f4f1e6";
          cyl(bg, br * 0.96, br * 0.96, bh * 0.84, bcol, 0, bh * 0.42, 0, 14);
          cyl(bg, br * 0.14, br * 0.96, bh * 0.16, "#ffb454", 0, bh * 0.92, 0, 14);
          cyl(bg, br * 1.02, br * 1.02, bh * 0.08, rr.id === "thistle" ? "#5fe3f0" : "#ff6b4a", 0, bh * 0.62, 0, 14);
          cyl(bg, br * 1.02, br * 1.02, bh * 0.05, "#2b3448", 0, bh * 0.34, 0, 14);
          cyl(bg, br * 0.34, br * 0.46, bh * 0.06, "#2b3448", 0, -bh * 0.03, 0, 10);
        } else if (rr.id === "fin" || rr.id === "wing" || rr.id === "delta" || rr.id === "canard" || rr.id === "tail") {
          var fcol = rr.id === "fin" ? "#ff8a4c" : (rr.id === "wing" ? "#dfe4ec" : (rr.id === "delta" ? "#e8a05a" : (rr.id === "canard" ? "#ffb454" : "#c6d2e6")));
          var span = rr.id === "wing" ? 2.8 : (rr.id === "delta" ? 2.4 : (rr.id === "fin" ? 1.7 : (rr.id === "tail" ? 1.2 : 0.95)));
          var hgt = rr.id === "fin" ? 2.1 : (rr.id === "wing" ? 1.15 : (rr.id === "delta" ? 1.5 : (rr.id === "tail" ? 2.1 : 0.75)));
          if (x0 + span > halfW) halfW = x0 + span;
          var yb = anc.y + 0.05, yt = anc.y + hgt;
          var geo = prismGeo(x0, yb, yt, x0 + span, yb + hgt * 0.32, yt - hgt * 0.28, 0.14);
          mesh(rg, geo, lam(fcol, { side: T.DoubleSide }), 0, 0, 0);
          if (rr.id === "wing" || rr.id === "delta") box(rg, 0.32, hgt * 0.5, 0.18, "#ff6b4a", x0 + span - 0.14, anc.y + hgt * 0.28, 0);
        } else if (rr.id === "legs" || rr.id === "legsHeavy" || rp.legs) {
          var out = rr.id === "legsHeavy" ? 2.1 : 1.35, topY = anc.y + 1.3, L = Math.sqrt(out * out + topY * topY);
          if (x0 + out > halfW) halfW = x0 + out;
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
          if (x0 + 0.2 + sp > halfW) halfW = x0 + 0.2 + sp;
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
    ROCKET.halfWidth = halfW;
    grp.position.y = 0.16;
    scene.add(grp);
    ROCKET.group = grp;
    last.built = true;
    return ROCKET;
  }

  /* ------------------------------------------------------------ crew figures */
  function buildCrewFigure(suit, accent, hasHat) {
    var g = new T.Group();
    sph(g, 0.3, "#f2f5fa", 0, 1.55, 0);
    if (hasHat) {
      cyl(g, 0.34, 0.34, 0.1, accent, 0, 1.78, 0, 12);
      sph(g, 0.26, accent, 0, 1.86, 0, 1, 0.72, 1);
    } else {
      sphereCapCrew(g, 0.26, 0, 1.55, 0.12);
    }
    box(g, 0.6, 0.7, 0.4, suit, 0, 0.98, 0);
    box(g, 0.62, 0.12, 0.42, accent, 0, 0.72, 0);
    box(g, 0.46, 0.56, 0.26, "#aab6cc", 0, 1.02, -0.32);
    box(g, 0.32, 0.2, 0.06, "#1c2742", 0, 1.14, 0.22);
    for (var s = -1; s <= 1; s += 2) {
      var arm = mesh(g, new T.BoxGeometry(0.19, 0.62, 0.22), lam(suit), s * 0.4, 1.0, 0.06); arm.rotation.x = -0.32;
      box(g, 0.17, 0.14, 0.16, accent, s * 0.4, 0.7, 0.2);
      box(g, 0.21, 0.68, 0.25, "#e3e9f2", s * 0.17, 0.36, 0);
      box(g, 0.24, 0.16, 0.34, "#2b3448", s * 0.17, 0.08, 0.04);
    }
    return g;
  }
  function sphereCapCrew(g, r, x, y, z) {
    var v = mesh(g, new T.SphereGeometry(r, 12, 8), bas("#e8b24a"), x, y, z); v.scale.set(0.86, 0.72, 0.55);
  }
  function buildCrew(design) {
    if (crewGroup) { scene.remove(crewGroup); disposeGeos(crewGroup); }
    crewGroup = new T.Group();
    var hw = Math.max(2.2, ROCKET.halfWidth || 2);
    var c1 = buildCrewFigure("#ffb454", "#2b3448", false); c1.position.set(hw + 2.0, 0, 3.4); c1.rotation.y = -0.5; crewGroup.add(c1);
    var c2 = buildCrewFigure("#5fe3f0", "#17243f", true); c2.position.set(-(hw + 1.8), 0, 3.0); c2.rotation.y = 0.55; crewGroup.add(c2);
    var c3 = buildCrewFigure("#eef2f8", "#ff6b4a", false); c3.position.set(9.5, 0, 8.6); c3.rotation.y = -0.85; crewGroup.add(c3);
    crewBits = [{ g: c1, ph: 0 }, { g: c2, ph: 1.7 }, { g: c3, ph: 3.1 }];
    scene.add(crewGroup);
  }

  /* ------------------------------------------------------------ hangar */
  function buildHangar() {
    hangarGroup = new T.Group();
    /* floor */
    var fmat = new T.MeshLambertMaterial({ map: TX.floor });
    floorMesh = new T.Mesh(new T.PlaneGeometry(95, 95), fmat);
    floorMesh.rotation.x = -Math.PI / 2; floorMesh.position.y = 0; hangarGroup.add(floorMesh);
    /* launch mount: steel deck with a ring and four hold-down clamps */
    mountGroup = new T.Group();
    cyl(mountGroup, 3.3, 3.6, 0.34, "#4c5872", 0, 0.17, 0, 24);
    cyl(mountGroup, 2.6, 2.6, 0.12, "#2a3248", 0, 0.38, 0, 24);
    mesh(mountGroup, new T.TorusGeometry(2.9, 0.16, 6, 28), lam("#ffb454"), 0, 0.37, 0).rotation.x = Math.PI / 2;
    for (var c = 0; c < 4; c++) {
      var ca = c * Math.PI / 2 + Math.PI / 4;
      var cg = new T.Group(); cg.position.set(Math.cos(ca) * 2.15, 0.4, Math.sin(ca) * 2.15); cg.rotation.y = -ca; mountGroup.add(cg);
      box(cg, 0.5, 1.1, 0.5, "#7a8598", 0, 0.55, 0);
      box(cg, 0.56, 0.22, 0.56, "#ffb454", 0, 1.2, 0);
      box(cg, 0.75, 0.26, 0.6, "#3b4660", -0.32, 1.05, 0);
    }
    glowSprite(mountGroup, 0, 0.55, 0, 13, 0xffb454, 0.26, TX.soft);
    hangarGroup.add(mountGroup);

    /* back wall with a huge open bay door */
    var wallZ = -30, wallH = 46, wallX = 46, doorHalf = 11, doorTop = 27;
    var wallCol = "#1b2440", ribCol = "#28345a", edge = "#0e152a";
    box(hangarGroup, wallX - doorHalf, wallH, 1.4, wallCol, -(doorHalf + (wallX - doorHalf) / 2), wallH / 2, wallZ);
    box(hangarGroup, wallX - doorHalf, wallH, 1.4, wallCol, (doorHalf + (wallX - doorHalf) / 2), wallH / 2, wallZ);
    box(hangarGroup, doorHalf * 2, wallH - doorTop, 1.4, wallCol, 0, doorTop + (wallH - doorTop) / 2, wallZ);
    /* wall panel ribs */
    for (var rx = -wallX + 3; rx < wallX; rx += 6) {
      if (Math.abs(rx) < doorHalf + 0.5) { box(hangarGroup, 0.35, wallH - doorTop, 0.3, ribCol, rx, doorTop + (wallH - doorTop) / 2, wallZ + 0.8); continue; }
      box(hangarGroup, 0.35, wallH, 0.3, ribCol, rx, wallH / 2, wallZ + 0.8);
    }
    for (var ry = 6; ry < wallH; ry += 7) {
      box(hangarGroup, wallX * 2, 0.3, 0.3, ribCol, 0, ry, wallZ + 0.82);
    }
    /* bay door frame and open shutter */
    box(hangarGroup, 0.9, doorTop, 2.0, edge, -doorHalf, doorTop / 2, wallZ + 0.2);
    box(hangarGroup, 0.9, doorTop, 2.0, edge, doorHalf, doorTop / 2, wallZ + 0.2);
    box(hangarGroup, doorHalf * 2 + 1.8, 1.1, 2.0, edge, 0, doorTop, wallZ + 0.2);
    box(hangarGroup, doorHalf * 2, 1.5, 1.0, "#39466c", 0, doorTop - 1.4, wallZ - 1.2);
    for (var sl = -4; sl <= 4; sl++) box(hangarGroup, 1.6, 0.14, 1.06, "#ffb454", sl * 2.3, doorTop - 3.1, wallZ - 1.2).visible = false;
    /* amber light bars over the door */
    box(hangarGroup, doorHalf * 2 - 2, 0.34, 0.4, "#ffcf8a", 0, doorTop - 2.2, wallZ + 0.95);
    glowSprite(hangarGroup, 0, doorTop - 2.2, wallZ + 1.6, 22, 0xffb454, 0.22, TX.soft);

    /* outside backdrop through the open door: dusk sky, stars and far ridges */
    backdrop = new T.Mesh(new T.PlaneGeometry(64, 38), new T.MeshBasicMaterial({ map: TX.sky, fog: false, depthWrite: false }));
    backdrop.position.set(0, 15.5, wallZ - 14); hangarGroup.add(backdrop);
    /* pad apron and distant launch tower silhouette outside the door */
    box(hangarGroup, 46, 0.3, 16, "#0b1122", 0, -0.5, wallZ - 7);
    box(hangarGroup, 1.3, 17, 1.3, "#0d1428", 7.5, 8.2, wallZ - 8.5);
    box(hangarGroup, 6.2, 0.5, 0.9, "#0d1428", 5, 12.5, wallZ - 8.5);
    box(hangarGroup, 6.2, 0.5, 0.9, "#0d1428", 5, 7.5, wallZ - 8.5);
    for (var tb = 0; tb < 5; tb++) box(hangarGroup, 0.16, 1.9, 0.16, "#0d1428", 3.3 + tb * 1.2, 10 + (tb % 2) * 1.5, wallZ - 8.5, tb % 2 ? 0.5 : -0.5);

    /* side walls with high strip windows */
    box(hangarGroup, 1.2, wallH, 46, wallCol, -wallX, wallH / 2, wallZ + 23);
    box(hangarGroup, 1.2, wallH, 46, wallCol, wallX, wallH / 2, wallZ + 23);
    for (var sw = 0; sw < 5; sw++) {
      for (var side = -1; side <= 1; side += 2) {
        box(hangarGroup, 0.16, 2.0, 4.6, "#9fd6ff", side * (wallX - 0.7), 24 + (sw % 2) * 6, wallZ + 8 + sw * 8).material = bas("#7fc4ee");
        glowSprite(hangarGroup, side * (wallX - 1.4), 24 + (sw % 2) * 6, wallZ + 8 + sw * 8, 7, 0x7fc4ee, 0.2, TX.soft);
      }
    }
    /* roof trusses */
    var roofY = 39;
    for (var rz = wallZ + 2; rz < 14; rz += 9) {
      box(hangarGroup, wallX * 2, 0.8, 0.8, "#222d4e", 0, roofY, rz);
      for (var tx = -wallX + 6; tx < wallX; tx += 10) {
        var tb1 = box(hangarGroup, 0.5, 0.5, 11.5, "#2a365c", tx, roofY + 1.6, rz + 4.2); tb1.rotation.x = 0.62;
        var tb2 = box(hangarGroup, 0.5, 0.5, 11.5, "#2a365c", tx, roofY + 1.6, rz + 4.2); tb2.rotation.x = -0.62;
      }
    }
    box(hangarGroup, wallX * 2, 0.9, 0.9, "#1c2646", 0, roofY + 4.2, wallZ + 4);
    box(hangarGroup, wallX * 2, 0.9, 0.9, "#1c2646", 0, roofY + 4.2, wallZ + 26);

    /* ceiling strip lights */
    for (var lx = -24; lx <= 24; lx += 12) {
      for (var lz = -18; lz <= 6; lz += 12) {
        box(hangarGroup, 5.5, 0.3, 1.1, "#f4f1e6", lx, roofY - 0.9, lz).material = bas("#fff0d0");
        glowSprite(hangarGroup, lx, roofY - 1.6, lz, 16, 0xffe6b8, 0.34, TX.soft);
      }
    }
    /* bay sign over the door */
    var sign = new T.Mesh(new T.PlaneGeometry(22, 3.7), new T.MeshBasicMaterial({ map: TX.sign, fog: false }));
    sign.position.set(0, doorTop + 5.2, wallZ + 1.05); hangarGroup.add(sign);
    glowSprite(hangarGroup, 0, doorTop + 5.2, wallZ + 2.2, 34, 0xffb454, 0.12, TX.soft);
    /* caution floor sign leaning on the left wall */
    var plate = new T.Mesh(new T.PlaneGeometry(7, 0.9), new T.MeshBasicMaterial({ map: TX.plate, transparent: true, fog: false }));
    plate.position.set(-(doorHalf + 17), 3.3, wallZ + 1.0); hangarGroup.add(plate);

    /* crates, barrels and a tool cart along the walls */
    function crateAt(x, z, s, col) {
      var g = new T.Group(); g.position.set(x, 0, z); g.rotation.y = (x > 0 ? -1 : 1) * 0.24; hangarGroup.add(g);
      box(g, 1.5 * s, 1.2 * s, 1.5 * s, col || "#6b5a44", 0, 0.6 * s, 0);
      box(g, 1.56 * s, 0.12 * s, 1.56 * s, "#3a3026", 0, 0.62 * s, 0);
      box(g, 1.56 * s, 0.12 * s, 1.56 * s, "#3a3026", 0, 1.18 * s, 0);
      box(g, 0.7 * s, 0.1 * s, 0.2 * s, "#ffb454", 0, 1.24 * s, 0.2 * s);
      return g;
    }
    crateAt(-15, -6, 1.15, "#5c6b52"); crateAt(-14, -8, 0.95, "#6b5a44"); crateAt(-16.4, -8.4, 0.8, "#6b5a44");
    crateAt(16.5, -4, 1.2, "#4f5d72"); crateAt(17.8, -6.2, 0.9, "#6b5a44"); crateAt(15.2, -13.5, 1.4, "#3f4c66");
    [[-21, 4], [-22.4, 5.4], [-19.8, 5.6], [21, 2], [22.3, 3.4]].forEach(function (p, idx) {
      cyl(hangarGroup, 0.55, 0.55, 1.5, idx % 2 ? "#ff8a4c" : "#dfe7f5", p[0], 0.75, p[1], 14);
      cyl(hangarGroup, 0.58, 0.58, 0.12, "#2b3448", p[0], 1.1, p[1], 14);
    });
    /* a small tool cart with a lamp */
    var cart = new T.Group(); cart.position.set(11.5, 0, 9.2); cart.rotation.y = -0.5; hangarGroup.add(cart);
    box(cart, 2.4, 0.16, 1.2, "#ffb454", 0, 1.05, 0);
    box(cart, 2.3, 0.9, 1.1, "#8fa0ba", 0, 0.58, 0);
    [[-1.0, -0.45], [1.0, -0.45], [-1.0, 0.45], [1.0, 0.45]].forEach(function (p) { cyl(cart, 0.16, 0.16, 0.12, "#1b2233", p[0], 0.16, p[1], 10).rotation.x = Math.PI / 2; });
    box(cart, 0.5, 0.34, 0.4, "#2b3448", -0.6, 1.3, 0);
    glowSprite(cart, -0.6, 1.55, 0, 2.4, 0xffd9a2, 0.55, TX.soft);

    scene.add(hangarGroup);
  }

  function buildGantry(h) {
    if (gantryGroup) { scene.remove(gantryGroup); disposeGeos(gantryGroup); }
    gantryGroup = new T.Group();
    var x0 = Math.max(3.4, (ROCKET.halfWidth || 2) + 2.0), z0 = -1.05, z1 = 1.05, top = h + 5.2, w = 0.34;
    var steel = "#98a5bd", dark = "#5e6b86", amber = "#ffb454";
    /* four uprights and cross braces */
    [[x0, z0], [x0 + 2.1, z0], [x0, z1], [x0 + 2.1, z1]].forEach(function (p) { box(gantryGroup, w, top, w, steel, p[0], top / 2, p[1]); });
    for (var y = 2.2; y < top; y += 2.8) {
      box(gantryGroup, 2.44, 0.16, 0.16, dark, x0 + 1.05, y, z0); box(gantryGroup, 2.44, 0.16, 0.16, dark, x0 + 1.05, y, z1);
      box(gantryGroup, 0.16, 0.16, 2.44, dark, x0, y, 0); box(gantryGroup, 0.16, 0.16, 2.44, dark, x0 + 2.1, y, 0);
      var d1 = box(gantryGroup, 3.0, 0.12, 0.12, dark, x0 + 1.05, y + 1.4, z0); d1.rotation.z = 0.89;
      var d2 = box(gantryGroup, 3.0, 0.12, 0.12, dark, x0 + 1.05, y + 1.4, z1); d2.rotation.z = -0.89;
    }
    /* top platform, rail, beacon */
    box(gantryGroup, 3.3, 0.3, 3.1, "#8794ae", x0 + 1.05, top + 0.15, 0);
    box(gantryGroup, 0.14, 1.2, 3.1, amber, x0 - 0.35, top + 0.9, 0);
    box(gantryGroup, 3.3, 1.2, 0.12, amber, x0 + 1.05, top + 0.9, 1.5);
    box(gantryGroup, 3.3, 1.2, 0.12, amber, x0 + 1.05, top + 0.9, -1.5);
    cyl(gantryGroup, 0.09, 0.09, 2.4, "#c8d4ee", x0 + 0.5, top + 1.5, 0.4, 6);
    beacon = mesh(gantryGroup, new T.SphereGeometry(0.2, 8, 6), bas("#ff5a3c"), x0 + 0.5, top + 2.8, 0.4);
    beaconGlow = glowSprite(gantryGroup, x0 + 0.5, top + 2.8, 0.4, 2.6, 0xff5a3c, 0.7, TX.soft);
    /* service arms that reach to the rocket */
    var reach = x0 - (ROCKET.halfWidth || 2) - 0.35;
    if (reach > 0.2) {
      [h * 0.62, h * 0.84].forEach(function (ay) {
        box(gantryGroup, reach + 0.6, 0.34, 0.9, "#7c89a2", x0 - (reach + 0.6) / 2 + 0.2, ay, 0);
        box(gantryGroup, 0.5, 0.5, 1.05, amber, x0 - reach - 0.22, ay, 0);
        box(gantryGroup, 0.16, 0.9, 0.16, dark, x0 - reach + 0.2, ay - 0.55, 0);
      });
    }
    /* a ladder up the tower */
    for (var ly = 0.4; ly < top; ly += 0.42) box(gantryGroup, 0.07, 0.06, 0.5, "#c6d2e6", x0 - 0.12, ly, 0);
    box(gantryGroup, 0.07, top, 0.07, "#c6d2e6", x0 - 0.12, top / 2, -0.25);
    box(gantryGroup, 0.07, top, 0.07, "#c6d2e6", x0 - 0.12, top / 2, 0.25);
    scene.add(gantryGroup);
  }

  /* ------------------------------------------------------------ init */
  function tryInit(canvasEl) {
    if (renderer) return true;
    if (failed) return false;
    try {
      if (!T || !D || !PARTS || !PARTS.pod) { failed = true; return false; }
      canvas = canvasEl || (S.canvas || null) || document.getElementById("vab3d");
      if (!canvas) { failed = true; return false; }
      renderer = new T.WebGLRenderer({ canvas: canvas, antialias: false, alpha: false, powerPreference: "high-performance", stencil: false });
      pixelRatio = Math.min(window.devicePixelRatio || 1, 1.5);
      renderer.setPixelRatio(pixelRatio);
      renderer.autoClear = true;
      renderer.setClearColor(0x070b18, 1);
      scene = new T.Scene();
      scene.fog = new T.FogExp2(0x0a1226, 0.0062);
      camera = new T.PerspectiveCamera(46, 1, 0.2, 420);
      buildTextures();
      ambient = new T.AmbientLight(0xffffff, 0.62); scene.add(ambient);
      keyLight = new T.DirectionalLight(0xfff1dc, 1.05); keyLight.position.set(14, 34, 22); scene.add(keyLight);
      var fill = new T.DirectionalLight(0x8fb6ff, 0.42); fill.position.set(-20, 16, 12); scene.add(fill);
      warmLight = new T.PointLight(0xffb454, 0.7, 70, 1.6); warmLight.position.set(0, 12, 8); scene.add(warmLight);
      coolLight = new T.PointLight(0x5fe3f0, 0.4, 70, 1.8); coolLight.position.set(-14, 10, -12); scene.add(coolLight);
      buildHangar();
      wireInput();
      last.webgl = renderer.capabilities.isWebGL2 ? 2 : 1;
      return true;
    } catch (e) {
      failed = true; renderer = null;
      try { if (window.console && window.console.warn) window.console.warn("SLVab3D init failed, using 2D hangar:", e && e.message); } catch (e2) {}
      return false;
    }
  }
  function wireInput() {
    if (!canvas || canvas.__slvab3d) return; canvas.__slvab3d = true;
    var drag = null, touches = {};
    function pinchDist() { var k = Object.keys(touches); if (k.length < 2) return 0; var a = touches[k[0]], b = touches[k[1]]; return Math.hypot(a.x - b.x, a.y - b.y); }
    canvas.addEventListener("pointerdown", function (e) {
      if (!active) return;
      touches[e.pointerId] = { x: e.clientX, y: e.clientY };
      if (Object.keys(touches).length === 1) drag = { id: e.pointerId, x: e.clientX, y: e.clientY, yaw: cam.yaw, pitch: cam.pitch };
      else if (Object.keys(touches).length === 2) { drag = { pinch: pinchDist(), zoom: cam.zoom }; }
      try { canvas.setPointerCapture(e.pointerId); } catch (e2) {}
    });
    canvas.addEventListener("pointermove", function (e) {
      if (!active || !drag) return;
      if (touches[e.pointerId]) { touches[e.pointerId].x = e.clientX; touches[e.pointerId].y = e.clientY; }
      if (drag.pinch) { var d = pinchDist(); if (d > 0) cam.zoom = clamp(drag.zoom * drag.pinch / d, 0.6, 2.0); return; }
      if (e.pointerId !== drag.id) return;
      var dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      cam.yaw = clamp(drag.yaw - dx * 0.006, -1.15, 1.15);
      cam.pitch = clamp(drag.pitch + dy * 0.004, 0.02, 0.62);
    });
    function up(e) { delete touches[e.pointerId]; if (Object.keys(touches).length === 0) drag = null; else if (Object.keys(touches).length === 1) drag = null; }
    canvas.addEventListener("pointerup", up); canvas.addEventListener("pointercancel", up); canvas.addEventListener("pointerleave", function (e) { if (drag && drag.id === e.pointerId) up(e); });
    canvas.addEventListener("wheel", function (e) { if (!active) return; e.preventDefault(); cam.zoom = clamp(cam.zoom * (1 + clamp(e.deltaY, -120, 120) * 0.0012), 0.6, 2.0); }, { passive: false });
    canvas.addEventListener("dblclick", function () { if (active) S.resetCamera(); });
  }

  /* ------------------------------------------------------------ render */
  function render(design, opts) {
    opts = opts || {};
    if (!renderer && !tryInit(opts.canvas)) return false;
    if (!design) design = { stack: [], radials: [] };
    var dt = clamp(opts.dt || 0.016, 0.001, 0.05), t = opts.time || 0;
    clockT = t;
    W = Math.max(2, opts.W || W); H = Math.max(2, opts.H || H);
    if (VW !== W || VH !== H) { VW = W; VH = H; renderer.setSize(W, H, false); camera.aspect = W / H; camera.updateProjectionMatrix(); }
    var sig = (design.stack || []).map(function (q) { return q.uid + q.id; }).join(",") + "|" + (design.radials || []).map(function (r) { return r.uid + r.id + ":" + r.anchor; }).join(",");
    if (sig !== ROCKET.sig || !ROCKET.group) {
      ROCKET.sig = sig;
      buildRocket(design);
      buildGantry(ROCKET.height);
      buildCrew(design);
    }
    /* gentle idle motion: rocket suspended on the mount, crew watching, beacon pulse */
    var bump = clamp(opts.bump || 0, 0, 1);
    if (ROCKET.group) {
      ROCKET.group.position.y = 0.16 + Math.sin(t * 1.8) * 0.02 + bump * 0.22;
      ROCKET.group.rotation.y = Math.sin(t * 0.22) * 0.012;
    }
    if (crewBits.length) {
      for (var ci = 0; ci < crewBits.length; ci++) { var cb = crewBits[ci]; cb.g.position.y = Math.sin(t * 1.4 + cb.ph) * 0.025; cb.g.rotation.z = Math.sin(t * 0.9 + cb.ph) * 0.025; }
    }
    if (beacon) { var bl = 0.5 + 0.5 * Math.sin(t * 2.6); beacon.material = bas(bl > 0.5 ? "#ff5a3c" : "#5a1c14"); }
    if (beaconGlow) beaconGlow.material.opacity = 0.35 + 0.5 * (0.5 + 0.5 * Math.sin(t * 2.6));
    if (warmLight) warmLight.intensity = 0.62 + 0.08 * Math.sin(t * 1.3);
    if (mountGroup) mountGroup.scale.setScalar(1 + bump * 0.04);
    if (backdrop) {
      /* tiny shimmer of the dusk sky stars */
      backdrop.material.opacity = 1;
    }
    /* camera: orbit around the rocket's midpoint, fit its height */
    var h = ROCKET.height || 6;
    var targetY = h * 0.5 + 0.2;
    var baseDist = Math.max(13, h * 1.22 + 7.5);
    var dist = baseDist * cam.zoom;
    var cp = Math.cos(cam.pitch);
    camera.position.set(Math.sin(cam.yaw) * cp * dist, targetY + Math.sin(cam.pitch) * dist, Math.cos(cam.yaw) * cp * dist);
    camera.lookAt(0, targetY, 0);
    camera.fov = W / H < 0.8 ? 54 : 44;
    camera.updateProjectionMatrix();
    renderer.render(scene, camera);
    last.calls = renderer.info.render.calls; last.tris = renderer.info.render.triangles;
    last.height = h; last.parts = ROCKET.parts || 0;
    last.yaw = cam.yaw; last.pitch = cam.pitch; last.zoom = cam.zoom;
    return true;
  }

  /* ------------------------------------------------------------ public API */
  S.canvas = null;
  S.available = function () { return !failed && !!T && !!D && !!PARTS && !!PARTS.pod; };
  S.init = function (canvasEl) { if (canvasEl) { S.canvas = canvasEl; if (renderer && canvas !== canvasEl) return false; } return tryInit(canvasEl); };
  S.setActive = function (on) { active = !!on; };
  S.resize = function (w, h) { W = Math.max(2, w || W); H = Math.max(2, h || H); };
  S.resetCamera = function () { cam.yaw = 0.52; cam.pitch = 0.16; cam.zoom = 1; };
  S.orbit = function (yaw, pitch, zoom) {
    if (yaw != null) cam.yaw = clamp(yaw, -1.15, 1.15);
    if (pitch != null) cam.pitch = clamp(pitch, 0.02, 0.62);
    if (zoom != null) cam.zoom = clamp(zoom, 0.6, 2.0);
    return { yaw: cam.yaw, pitch: cam.pitch, zoom: cam.zoom };
  };
  S.render = render;
  S.info = function () {
    return {
      available: S.available(), active: active, webgl: last.webgl || 0, calls: last.calls, triangles: last.tris,
      rocketParts: last.parts || 0, height: last.height || 0, yaw: cam.yaw, pitch: cam.pitch, zoom: cam.zoom,
      canvas: !!canvas, canvasW: canvas ? canvas.width : 0, canvasH: canvas ? canvas.height : 0, failed: failed
    };
  };
})();
