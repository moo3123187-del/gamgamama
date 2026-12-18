/* Crownbreakers — procedural storybook art. Every shape is drawn in code. */
(function () {
  "use strict";
  var INK = "#2a1a12";
  var GROUND_TOP = 438, GROUND_BOT = 660;
  var BG = [];
  function mk(w, h) { var c = document.createElement("canvas"); c.width = w; c.height = h; return c; }
  function rng(seed) { var s = seed >>> 0 || 1; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  function rr(c, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    c.beginPath(); c.moveTo(x + r, y); c.lineTo(x + w - r, y); c.quadraticCurveTo(x + w, y, x + w, y + r);
    c.lineTo(x + w, y + h - r); c.quadraticCurveTo(x + w, y + h, x + w - r, y + h); c.lineTo(x + r, y + h);
    c.quadraticCurveTo(x, y + h, x, y + h - r); c.lineTo(x, y + r); c.quadraticCurveTo(x, y, x + r, y); c.closePath();
  }
  function ell(c, x, y, rx, ry, rot) { c.beginPath(); c.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), rot || 0, 0, Math.PI * 2); }
  function poly(c, pts, fill, stroke, lw) {
    c.beginPath(); for (var i = 0; i < pts.length; i++) { if (i) c.lineTo(pts[i][0], pts[i][1]); else c.moveTo(pts[i][0], pts[i][1]); }
    c.closePath(); if (fill) { c.fillStyle = fill; c.fill(); } if (stroke) { c.strokeStyle = stroke; c.lineWidth = lw || 3; c.lineJoin = "round"; c.stroke(); }
  }
  function limb(c, x1, y1, x2, y2, w, color, outline) {
    c.lineCap = "round"; c.strokeStyle = outline || INK; c.lineWidth = w + 5; c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke();
    c.strokeStyle = color; c.lineWidth = w; c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke();
  }
  function glow(c, x, y, r, color, alpha) {
    var g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, color); g.addColorStop(1, "rgba(0,0,0,0)");
    c.save(); c.globalAlpha = alpha == null ? 1 : alpha; c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill(); c.restore();
  }
  function cloud(c, x, y, s, col, a) {
    c.save(); c.globalAlpha = a == null ? 0.8 : a; c.fillStyle = col || "#ffffff";
    ell(c, x, y, 46 * s, 20 * s); c.fill(); ell(c, x + 34 * s, y - 10 * s, 32 * s, 22 * s); c.fill(); ell(c, x - 34 * s, y - 4 * s, 28 * s, 17 * s); c.fill(); ell(c, x + 8 * s, y - 20 * s, 26 * s, 18 * s); c.fill(); c.restore();
  }
  function tree(c, x, y, s, pal, seed) {
    var r = rng(seed || 7);
    c.save(); c.translate(x, y); c.scale(s, s);
    c.fillStyle = "rgba(20,12,10,.25)"; ell(c, 6, 4, 54, 14); c.fill();
    c.fillStyle = "#5a3a24"; c.strokeStyle = INK; c.lineWidth = 4; c.lineJoin = "round";
    c.beginPath(); c.moveTo(-15, 0); c.lineTo(-9, -120); c.lineTo(9, -120); c.lineTo(16, 0); c.closePath(); c.fill(); c.stroke();
    c.strokeStyle = pal[0]; c.lineWidth = 3; c.beginPath(); c.moveTo(-4, -12); c.lineTo(-2, -100); c.moveTo(6, -30); c.lineTo(5, -88); c.stroke();
    c.strokeStyle = "#5a3a24"; c.lineWidth = 8; c.lineCap = "round";
    c.beginPath(); c.moveTo(0, -92); c.lineTo(-34, -128); c.moveTo(2, -100); c.lineTo(36, -134); c.stroke();
    var blobs = [[0, -168, 62, 46], [-46, -142, 42, 34], [48, -146, 44, 34], [-18, -196, 40, 30], [28, -190, 38, 28], [0, -132, 48, 30]];
    for (var i = 0; i < blobs.length; i++) {
      var b = blobs[i]; c.fillStyle = i % 2 ? pal[1] : pal[0]; c.strokeStyle = INK; c.lineWidth = 4;
      ell(c, b[0], b[1], b[2], b[3]); c.fill(); c.stroke();
    }
    for (var k = 0; k < 16; k++) {
      var a = r() * Math.PI * 2, d = r() * 52; c.fillStyle = pal[2]; c.globalAlpha = 0.75;
      ell(c, Math.cos(a) * d, -160 + Math.sin(a) * d * 0.62, 9 + r() * 9, 6 + r() * 6); c.fill();
    }
    c.globalAlpha = 1; c.restore();
  }
  function bush(c, x, y, s, col, flower) {
    c.save(); c.translate(x, y); c.scale(s, s);
    c.fillStyle = "rgba(20,12,10,.22)"; ell(c, 0, 4, 34, 8); c.fill();
    var pts = [[-24, -8, 22, 16], [0, -18, 26, 20], [24, -8, 22, 16], [-10, -2, 20, 14], [12, -2, 20, 14]];
    for (var i = 0; i < pts.length; i++) { c.fillStyle = i % 2 ? col[1] : col[0]; c.strokeStyle = INK; c.lineWidth = 3; ell(c, pts[i][0], pts[i][1], pts[i][2], pts[i][3]); c.fill(); c.stroke(); }
    if (flower) { for (var k = 0; k < 5; k++) { c.fillStyle = flower; ell(c, -18 + k * 9, -14 - (k % 2) * 7, 3.5, 3.5); c.fill(); } }
    c.restore();
  }
  function lantern(c, x, y, s, col) {
    c.save(); c.translate(x, y); c.scale(s, s);
    glow(c, 0, 0, 120, col || "rgba(255,205,110,.75)", 0.55);
    c.strokeStyle = INK; c.lineWidth = 5; c.lineCap = "round"; c.beginPath(); c.moveTo(0, 0); c.lineTo(0, 64); c.stroke();
    c.strokeStyle = "#6b4a30"; c.lineWidth = 3; c.beginPath(); c.moveTo(0, 2); c.lineTo(0, 62); c.stroke();
    c.fillStyle = "#3a2a22"; c.strokeStyle = INK; c.lineWidth = 3; rr(c, -11, -14, 22, 28, 5); c.fill(); c.stroke();
    c.fillStyle = col || "#ffd27a"; rr(c, -7, -10, 14, 20, 3); c.fill();
    c.fillStyle = "#3a2a22"; rr(c, -14, -19, 28, 7, 3); c.fill(); c.stroke(); rr(c, -12, 13, 24, 6, 2); c.fill(); c.stroke();
    c.restore();
  }
  function banner(c, x, y, w, h, col, emblem) {
    c.save(); c.translate(x, y);
    c.fillStyle = col; c.strokeStyle = INK; c.lineWidth = 3.5;
    c.beginPath(); c.moveTo(0, 0); c.lineTo(w, 0); c.lineTo(w, h); c.lineTo(w / 2, h - 18); c.lineTo(0, h); c.closePath(); c.fill(); c.stroke();
    c.fillStyle = "rgba(255,255,255,.18)"; c.fillRect(4, 4, w * 0.22, h - 12);
    if (emblem) { c.fillStyle = emblem; c.beginPath(); c.arc(w / 2, h * 0.42, w * 0.22, 0, Math.PI * 2); c.fill(); c.strokeStyle = INK; c.lineWidth = 2.5; c.stroke(); }
    c.restore();
  }

  /* ============================================================ backgrounds */
  function stage0() {
    var far = mk(1280, 720), c = far.getContext("2d"), r = rng(11), i;
    var g = c.createLinearGradient(0, 0, 0, 470); g.addColorStop(0, "#5fbdf5"); g.addColorStop(0.55, "#b9e8fb"); g.addColorStop(1, "#fff1c8"); c.fillStyle = g; c.fillRect(0, 0, 1280, 720);
    glow(c, 1010, 120, 240, "rgba(255,246,200,.95)", 0.85); c.fillStyle = "#fff8d8"; c.beginPath(); c.arc(1010, 120, 48, 0, Math.PI * 2); c.fill();
    for (i = 0; i < 7; i++) cloud(c, 80 + i * 190 + r() * 60, 70 + r() * 110, 0.8 + r() * 0.7, "#ffffff", 0.55 + r() * 0.25);
    // distant mountains
    poly(c, [[-40, 430], [120, 250], [250, 360], [390, 220], [540, 380], [690, 270], [840, 390], [1000, 250], [1160, 370], [1320, 290], [1320, 470], [-40, 470]], "#8fb9c9");
    poly(c, [[-40, 440], [180, 330], [330, 400], [520, 300], [700, 410], [900, 320], [1080, 410], [1320, 340], [1320, 480], [-40, 480]], "#7aa6b5");
    // snow caps
    poly(c, [[120, 250], [150, 292], [128, 286], [108, 300], [88, 288]], "#eef8ff"); poly(c, [[390, 220], [426, 272], [400, 264], [378, 280], [356, 266]], "#eef8ff"); poly(c, [[1000, 250], [1034, 296], [1008, 288], [986, 302], [964, 290]], "#eef8ff");
    // hills
    c.fillStyle = "#6fa66a"; c.beginPath(); c.moveTo(-40, 470); c.quadraticCurveTo(180, 340, 430, 430); c.quadraticCurveTo(650, 350, 900, 420); c.quadraticCurveTo(1120, 350, 1320, 420); c.lineTo(1320, 500); c.lineTo(-40, 500); c.fill();
    c.fillStyle = "#5b9458"; c.beginPath(); c.moveTo(-40, 490); c.quadraticCurveTo(260, 400, 560, 460); c.quadraticCurveTo(860, 390, 1320, 460); c.lineTo(1320, 520); c.lineTo(-40, 520); c.fill();
    // castle on the hill
    c.save(); c.translate(860, 250);
    c.fillStyle = "#7d8fa8"; c.strokeStyle = "#4a5a72"; c.lineWidth = 3;
    c.fillRect(0, 70, 190, 100); c.strokeRect(0, 70, 190, 100);
    for (i = 0; i < 7; i++) { c.fillStyle = "#7d8fa8"; c.fillRect(4 + i * 27, 58, 16, 16); c.strokeRect(4 + i * 27, 58, 16, 16); }
    var towers = [[-14, 26, 44, 144], [64, 0, 48, 170], [154, 34, 42, 136]];
    for (i = 0; i < towers.length; i++) {
      var t = towers[i]; c.fillStyle = "#8a9cb5"; c.fillRect(t[0], t[1] + 26, t[2], t[3]); c.strokeRect(t[0], t[1] + 26, t[2], t[3]);
      poly(c, [[t[0] - 8, t[1] + 28], [t[0] + t[2] / 2, t[1] - 20], [t[0] + t[2] + 8, t[1] + 28]], "#b65a4a", "#4a5a72", 3);
      c.fillStyle = "#ffd98a"; rr(c, t[0] + t[2] / 2 - 5, t[1] + 62, 10, 18, 5); c.fill();
      c.strokeStyle = "#4a5a72"; c.lineWidth = 2.5; c.beginPath(); c.moveTo(t[0] + t[2] / 2, t[1] - 20); c.lineTo(t[0] + t[2] / 2, t[1] - 44); c.stroke();
      poly(c, [[t[0] + t[2] / 2, t[1] - 44], [t[0] + t[2] / 2 + 22, t[1] - 37], [t[0] + t[2] / 2, t[1] - 30]], "#f6c453", "#4a5a72", 2);
    }
    c.fillStyle = "#4a5a72"; rr(c, 80, 118, 30, 52, 15); c.fill(); c.fillStyle = "#ffd98a"; rr(c, 85, 124, 20, 40, 10); c.fill();
    c.restore();
    // far tree line
    for (i = 0; i < 26; i++) { var tx = i * 52 + r() * 20, th = 40 + r() * 44; c.fillStyle = i % 2 ? "#3f7a52" : "#356b49"; c.beginPath(); c.moveTo(tx, 470); c.lineTo(tx + 24, 470 - th); c.lineTo(tx + 48, 470); c.closePath(); c.fill(); }
    c.fillStyle = "#4a8250"; c.fillRect(0, 466, 1280, 60);

    var mid = mk(1280, 720), m = mid.getContext("2d");
    tree(m, 74, 446, 1.15, ["#3f8a48", "#2f6b3a", "#8fd06a"], 21);
    tree(m, 1212, 452, 1.05, ["#3f8a48", "#2f6b3a", "#8fd06a"], 33);
    tree(m, 1130, 436, 0.62, ["#4a9a52", "#357a42", "#a5e07a"], 44);
    tree(m, 178, 438, 0.58, ["#4a9a52", "#357a42", "#a5e07a"], 55);
    bush(m, 270, 444, 1.0, ["#4a9a52", "#357a42"], "#fff3d6"); bush(m, 1010, 446, 1.1, ["#4a9a52", "#357a42"], "#ffd27a");
    bush(m, 640, 436, 0.7, ["#5aa85a", "#3f8a48"], "#ffb0c8");
    // signpost
    m.save(); m.translate(360, 436); m.strokeStyle = INK; m.lineWidth = 4; m.fillStyle = "#8a5a34"; m.fillRect(-6, -70, 12, 72); m.strokeRect(-6, -70, 12, 72);
    poly(m, [[-44, -82], [36, -82], [54, -64], [36, -46], [-44, -46]], "#d9b37a", INK, 4); m.fillStyle = "#5a3a24"; m.font = "bold 13px Georgia"; m.fillText("KEEP →", -32, -59); m.restore();
    // foreground grass tufts
    for (i = 0; i < 22; i++) { var gx = i * 60 + r() * 20; m.strokeStyle = i % 2 ? "#2f6b3a" : "#3f8a48"; m.lineWidth = 3; m.lineCap = "round"; m.beginPath(); m.moveTo(gx, 438); m.quadraticCurveTo(gx - 5, 420, gx - 10, 412); m.moveTo(gx + 4, 438); m.quadraticCurveTo(gx + 7, 418, gx + 12, 410); m.stroke(); }

    var ground = mk(1280, 290), q = ground.getContext("2d"), rr2 = rng(77);
    var gg = q.createLinearGradient(0, 0, 0, 290); gg.addColorStop(0, "#86cc5e"); gg.addColorStop(0.35, "#5da548"); gg.addColorStop(1, "#2c5a2c"); q.fillStyle = gg; q.fillRect(0, 0, 1280, 290);
    // dirt road
    q.fillStyle = "#d2a66c"; q.beginPath(); q.moveTo(0, 58); q.bezierCurveTo(260, 40, 420, 74, 640, 62); q.bezierCurveTo(880, 48, 1080, 76, 1280, 56); q.lineTo(1280, 208); q.bezierCurveTo(1040, 226, 820, 196, 600, 212); q.bezierCurveTo(380, 228, 180, 196, 0, 214); q.closePath(); q.fill();
    q.fillStyle = "rgba(255,230,180,.28)"; q.beginPath(); q.moveTo(0, 74); q.bezierCurveTo(260, 56, 420, 90, 640, 78); q.bezierCurveTo(880, 64, 1080, 92, 1280, 72); q.lineTo(1280, 118); q.bezierCurveTo(1040, 136, 820, 108, 600, 124); q.bezierCurveTo(380, 140, 180, 110, 0, 128); q.closePath(); q.fill();
    for (i = 0; i < 70; i++) { var sx = rr2() * 1280, sy = 62 + rr2() * 140; q.fillStyle = rr2() > 0.5 ? "rgba(120,80,44,.35)" : "rgba(255,238,200,.4)"; ell(q, sx, sy, 2 + rr2() * 5, 1.5 + rr2() * 3); q.fill(); }
    for (i = 0; i < 46; i++) { var fx = rr2() * 1280, fy = 8 + rr2() * 40; q.strokeStyle = "#3f8a48"; q.lineWidth = 2.5; q.lineCap = "round"; q.beginPath(); q.moveTo(fx, fy + 12); q.lineTo(fx - 4, fy); q.moveTo(fx + 2, fy + 12); q.lineTo(fx + 5, fy - 2); q.stroke(); if (i % 5 === 0) { q.fillStyle = i % 2 ? "#fff3d6" : "#ffd27a"; ell(q, fx, fy - 3, 4, 4); q.fill(); } }
    for (i = 0; i < 26; i++) { var bx = rr2() * 1280, by = 220 + rr2() * 60; q.strokeStyle = "rgba(30,70,34,.55)"; q.lineWidth = 3; q.beginPath(); q.moveTo(bx, by + 14); q.quadraticCurveTo(bx - 6, by, bx - 12, by - 8); q.moveTo(bx + 3, by + 14); q.quadraticCurveTo(bx + 8, by, bx + 14, by - 6); q.stroke(); }
    var vg = q.createLinearGradient(0, 190, 0, 290); vg.addColorStop(0, "rgba(10,20,14,0)"); vg.addColorStop(1, "rgba(10,20,14,.55)"); q.fillStyle = vg; q.fillRect(0, 190, 1280, 100);
    return { far: far, mid: mid, ground: ground };
  }

  function stage1() {
    var far = mk(1280, 720), c = far.getContext("2d"), r = rng(101), i;
    var g = c.createLinearGradient(0, 0, 0, 470); g.addColorStop(0, "#0b1030"); g.addColorStop(0.45, "#2a2360"); g.addColorStop(0.78, "#7a3f6e"); g.addColorStop(1, "#e08a7a"); c.fillStyle = g; c.fillRect(0, 0, 1280, 720);
    for (i = 0; i < 170; i++) { var sx = r() * 1280, sy = r() * 360, sr = 0.6 + r() * 1.8; c.fillStyle = "rgba(255,245,220," + (0.35 + r() * 0.6) + ")"; c.beginPath(); c.arc(sx, sy, sr, 0, Math.PI * 2); c.fill(); }
    glow(c, 1000, 130, 230, "rgba(255,225,180,.55)", 0.9); c.fillStyle = "#fff1cf"; c.beginPath(); c.arc(1000, 130, 68, 0, Math.PI * 2); c.fill();
    c.fillStyle = "rgba(210,180,150,.35)"; ell(c, 978, 112, 14, 12); c.fill(); ell(c, 1022, 148, 18, 14); c.fill(); ell(c, 1010, 100, 8, 7); c.fill(); ell(c, 968, 152, 9, 8); c.fill();
    for (i = 0; i < 6; i++) cloud(c, 100 + i * 220 + r() * 50, 120 + r() * 90, 0.9 + r() * 0.6, "#b9a6d6", 0.22);
    // distant cliffs
    poly(c, [[-40, 470], [-40, 300], [80, 250], [170, 320], [240, 290], [330, 380], [330, 470]], "#1d1a3f");
    poly(c, [[950, 470], [980, 360], [1080, 300], [1180, 330], [1320, 270], [1320, 470]], "#1d1a3f");
    // far castle on left cliff
    c.save(); c.translate(90, 190); c.fillStyle = "#2b2752"; c.strokeStyle = "#14122c"; c.lineWidth = 3;
    c.fillRect(0, 60, 110, 90); c.strokeRect(0, 60, 110, 90);
    var tw = [[-10, 20, 34, 130], [40, -6, 36, 156], [92, 30, 32, 120]];
    for (i = 0; i < tw.length; i++) { var t = tw[i]; c.fillStyle = "#322d60"; c.fillRect(t[0], t[1] + 24, t[2], t[3]); c.strokeRect(t[0], t[1] + 24, t[2], t[3]); poly(c, [[t[0] - 6, t[1] + 26], [t[0] + t[2] / 2, t[1] - 14], [t[0] + t[2] + 6, t[1] + 26]], "#4a3a78", "#14122c", 3); c.fillStyle = "#ffd27a"; rr(c, t[0] + t[2] / 2 - 4, t[1] + 56, 8, 14, 4); c.fill(); }
    c.restore();
    // river
    var rg = c.createLinearGradient(0, 400, 0, 520); rg.addColorStop(0, "#5a3f7a"); rg.addColorStop(1, "#2a2a63"); c.fillStyle = rg; c.fillRect(0, 400, 1280, 120);
    for (i = 0; i < 34; i++) { var wx = r() * 1280, wy = 410 + r() * 80; c.strokeStyle = "rgba(255,220,190," + (0.12 + r() * 0.25) + ")"; c.lineWidth = 2; c.beginPath(); c.moveTo(wx, wy); c.lineTo(wx + 24 + r() * 40, wy); c.stroke(); }
    for (i = 0; i < 12; i++) { var mx = r() * 1280, my = 405 + r() * 70; c.fillStyle = "rgba(255,225,170,.35)"; ell(c, mx, my, 14 + r() * 20, 2.5); c.fill(); }
    // far tree silhouettes
    for (i = 0; i < 20; i++) { var tx = i * 68 + r() * 30, th = 50 + r() * 50; c.fillStyle = "#1a1a3a"; c.beginPath(); c.moveTo(tx, 430); c.lineTo(tx + 26, 430 - th); c.lineTo(tx + 52, 430); c.closePath(); c.fill(); }

    var mid = mk(1280, 720), m = mid.getContext("2d");
    // bridge railing
    m.fillStyle = "#3a3558"; m.strokeStyle = INK; m.lineWidth = 4;
    m.fillRect(0, 372, 1280, 16); m.strokeRect(0, 372, 1280, 16);
    for (i = 0; i < 9; i++) {
      var px = 40 + i * 160;
      m.fillStyle = "#4a4468"; rr(m, px - 14, 330, 28, 112, 6); m.fill(); m.stroke();
      m.fillStyle = "#5a5478"; rr(m, px - 20, 322, 40, 14, 5); m.fill(); m.stroke();
      if (i % 2 === 0) lantern(m, px, 286, 0.9, "#ffd27a");
    }
    // rope/chain
    m.strokeStyle = "#2a2542"; m.lineWidth = 5; m.beginPath(); m.moveTo(0, 360); for (i = 0; i < 8; i++) { m.quadraticCurveTo(80 + i * 160, 392, 160 + i * 160, 360); } m.stroke();
    // willow trees at edges
    tree(m, 50, 440, 1.0, ["#2f5a5a", "#234848", "#6ab0a0"], 91);
    tree(m, 1235, 444, 1.0, ["#2f5a5a", "#234848", "#6ab0a0"], 92);
    // reeds
    for (i = 0; i < 18; i++) { var rx = i < 9 ? 10 + i * 9 : 1190 + (i - 9) * 9; m.strokeStyle = "#2a5a4a"; m.lineWidth = 3; m.lineCap = "round"; m.beginPath(); m.moveTo(rx, 438); m.quadraticCurveTo(rx + 4, 400, rx + 10, 380); m.stroke(); }

    var ground = mk(1280, 290), q = ground.getContext("2d"), r2 = rng(303);
    var gg = q.createLinearGradient(0, 0, 0, 290); gg.addColorStop(0, "#6a6888"); gg.addColorStop(0.3, "#4a4868"); gg.addColorStop(1, "#22213a"); q.fillStyle = gg; q.fillRect(0, 0, 1280, 290);
    // stone slabs
    for (i = 0; i < 6; i++) { var sy = 26 + i * 42; q.strokeStyle = "rgba(20,18,40,.55)"; q.lineWidth = 3; q.beginPath(); q.moveTo(0, sy); q.lineTo(1280, sy); q.stroke(); }
    for (i = 0; i < 40; i++) { var sx = r2() * 1280, sy2 = 30 + Math.floor(r2() * 6) * 42; q.strokeStyle = "rgba(20,18,40,.45)"; q.lineWidth = 2.5; q.beginPath(); q.moveTo(sx, sy2); q.lineTo(sx, sy2 + 42); q.stroke(); }
    for (i = 0; i < 26; i++) { var cx = r2() * 1280, cy = 40 + r2() * 190; q.strokeStyle = "rgba(180,200,255,.16)"; q.lineWidth = 2; q.beginPath(); q.moveTo(cx, cy); q.lineTo(cx + 14 + r2() * 22, cy + 8 + r2() * 10); q.lineTo(cx + 26 + r2() * 20, cy + 2); q.stroke(); }
    // warm lantern pools
    for (i = 0; i < 5; i++) glow(q, 120 + i * 260, 120, 150, "rgba(255,200,120,.35)", 0.8);
    // moss
    for (i = 0; i < 30; i++) { var mx2 = r2() * 1280, my2 = 12 + r2() * 30; q.fillStyle = "rgba(80,150,110,.35)"; ell(q, mx2, my2, 8 + r2() * 16, 3 + r2() * 4); q.fill(); }
    var vg = q.createLinearGradient(0, 180, 0, 290); vg.addColorStop(0, "rgba(8,8,22,0)"); vg.addColorStop(1, "rgba(8,8,22,.65)"); q.fillStyle = vg; q.fillRect(0, 180, 1280, 110);
    return { far: far, mid: mid, ground: ground };
  }

  function stage2() {
    var far = mk(1280, 720), c = far.getContext("2d"), r = rng(202), i;
    var g = c.createLinearGradient(0, 0, 0, 470); g.addColorStop(0, "#2a1626"); g.addColorStop(0.45, "#7a2a2a"); g.addColorStop(0.8, "#e07a3a"); g.addColorStop(1, "#ffc46a"); c.fillStyle = g; c.fillRect(0, 0, 1280, 720);
    glow(c, 640, 420, 420, "rgba(255,180,90,.55)", 0.9);
    for (i = 0; i < 8; i++) cloud(c, 80 + i * 170 + r() * 60, 80 + r() * 130, 1.2 + r() * 0.8, "#3a1c2a", 0.5);
    // castle wall
    c.fillStyle = "#4a2a30"; c.strokeStyle = "#24141a"; c.lineWidth = 4;
    c.fillRect(0, 250, 1280, 220); c.strokeRect(0, 250, 1280, 220);
    for (i = 0; i < 22; i++) { c.fillStyle = "#4a2a30"; c.fillRect(i * 60, 228, 34, 26); c.strokeRect(i * 60, 228, 34, 26); }
    // stone lines
    for (i = 0; i < 8; i++) { c.strokeStyle = "rgba(20,10,14,.35)"; c.lineWidth = 2; c.beginPath(); c.moveTo(0, 280 + i * 26); c.lineTo(1280, 280 + i * 26); c.stroke(); }
    // towers
    var towers = [[40, 150, 110, 320], [1080, 130, 120, 340], [560, 180, 90, 290]];
    for (i = 0; i < towers.length; i++) {
      var t = towers[i]; c.fillStyle = "#3f232a"; c.fillRect(t[0], t[1], t[2], t[3]); c.strokeRect(t[0], t[1], t[2], t[3]);
      for (var k = 0; k < 4; k++) { c.fillStyle = "#3f232a"; c.fillRect(t[0] + k * (t[2] / 4) + 3, t[1] - 20, t[2] / 4 - 8, 24); c.strokeRect(t[0] + k * (t[2] / 4) + 3, t[1] - 20, t[2] / 4 - 8, 24); }
      c.fillStyle = "#ffb45a"; rr(c, t[0] + t[2] / 2 - 9, t[1] + 60, 18, 30, 9); c.fill();
      glow(c, t[0] + t[2] / 2, t[1] + 75, 60, "rgba(255,170,80,.5)", 0.8);
    }
    // banners
    banner(c, 250, 270, 46, 120, "#b83a32", "#f6c453"); banner(c, 880, 270, 46, 120, "#b83a32", "#f6c453");
    // fires on wall
    for (i = 0; i < 5; i++) { var fx = 190 + i * 230; glow(c, fx, 300, 90, "rgba(255,150,60,.55)", 0.9); poly(c, [[fx - 22, 320], [fx - 12, 286], [fx - 2, 300], [fx + 8, 270], [fx + 18, 300], [fx + 26, 320]], "#ffb347"); poly(c, [[fx - 10, 320], [fx - 2, 296], [fx + 6, 306], [fx + 12, 320]], "#ffe08a"); }
    // smoke
    for (i = 0; i < 5; i++) cloud(c, 180 + i * 240, 170 - (i % 2) * 40, 1.4, "#2a1820", 0.35);
    // distant siege silhouettes
    c.fillStyle = "#2a1820"; c.fillRect(760, 390, 150, 60); c.beginPath(); c.arc(790, 450, 26, 0, Math.PI * 2); c.arc(880, 450, 26, 0, Math.PI * 2); c.fill(); c.strokeStyle = "#2a1820"; c.lineWidth = 8; c.beginPath(); c.moveTo(800, 390); c.lineTo(870, 330); c.stroke();

    var mid = mk(1280, 720), m = mid.getContext("2d");
    // broken pillars
    function pillar(x, h, broken) {
      m.save(); m.translate(x, 440); m.fillStyle = "#5a3a3a"; m.strokeStyle = INK; m.lineWidth = 4;
      m.fillRect(-26, -h, 52, h); m.strokeRect(-26, -h, 52, h);
      m.fillStyle = "#6b4646"; m.fillRect(-34, -h - 14, 68, 18); m.strokeRect(-34, -h - 14, 68, 18);
      if (broken) { poly(m, [[-26, -h], [-8, -h - 26], [6, -h - 8], [20, -h - 30], [26, -h]], "#5a3a3a", INK, 4); }
      m.fillStyle = "rgba(20,10,14,.3)"; m.fillRect(6, -h + 8, 12, h - 12);
      m.strokeStyle = "rgba(20,10,14,.45)"; m.lineWidth = 2; m.beginPath(); m.moveTo(-14, -h + 30); m.lineTo(-2, -h + 52); m.lineTo(-10, -h + 76); m.stroke();
      m.restore();
    }
    pillar(90, 250, true); pillar(1190, 280, false); pillar(360, 170, true); pillar(930, 190, true);
    // braziers
    function brazier(x, y, s) {
      m.save(); m.translate(x, y); m.scale(s, s);
      glow(m, 0, -56, 110, "rgba(255,150,60,.65)", 0.9);
      m.strokeStyle = INK; m.lineWidth = 5; m.lineCap = "round"; m.beginPath(); m.moveTo(-18, 0); m.lineTo(-10, -34); m.moveTo(18, 0); m.lineTo(10, -34); m.moveTo(0, 0); m.lineTo(0, -34); m.stroke();
      m.fillStyle = "#3a2a2a"; m.strokeStyle = INK; m.lineWidth = 4; m.beginPath(); m.moveTo(-28, -34); m.lineTo(28, -34); m.lineTo(20, -52); m.lineTo(-20, -52); m.closePath(); m.fill(); m.stroke();
      poly(m, [[-16, -52], [-8, -82], [0, -66], [8, -92], [16, -52]], "#ff9a3c"); poly(m, [[-8, -52], [-2, -72], [4, -62], [8, -52]], "#ffe08a");
      m.restore();
    }
    brazier(220, 442, 1.0); brazier(1060, 442, 1.0);
    // barricades / rubble
    for (i = 0; i < 14; i++) { var rx = r() * 1280, ry = 430 + r() * 10; m.fillStyle = i % 2 ? "#5a4444" : "#6b5050"; m.strokeStyle = INK; m.lineWidth = 3; ell(m, rx, ry, 10 + r() * 14, 6 + r() * 6); m.fill(); m.stroke(); }
    banner(m, 470, 150, 40, 100, "#8a2a2a", "#f6c453"); banner(m, 800, 140, 40, 100, "#8a2a2a", "#f6c453");

    var ground = mk(1280, 290), q = ground.getContext("2d"), r2 = rng(404);
    var gg = q.createLinearGradient(0, 0, 0, 290); gg.addColorStop(0, "#7a6258"); gg.addColorStop(0.35, "#56413c"); gg.addColorStop(1, "#2a1e20"); q.fillStyle = gg; q.fillRect(0, 0, 1280, 290);
    // cobbles
    for (i = 0; i < 9; i++) {
      var rowY = 20 + i * 30;
      for (var j = 0; j < 22; j++) {
        var cx = j * 62 + (i % 2 ? 31 : 0) + r2() * 8, cy = rowY + r2() * 6;
        q.fillStyle = "rgba(255,220,190," + (0.04 + r2() * 0.08) + ")"; rr(q, cx, cy, 52, 22, 6); q.fill();
        q.strokeStyle = "rgba(24,14,16,.45)"; q.lineWidth = 2.5; rr(q, cx, cy, 52, 22, 6); q.stroke();
      }
    }
    for (i = 0; i < 5; i++) glow(q, 140 + i * 260, 110, 160, "rgba(255,150,70,.3)", 0.8);
    for (i = 0; i < 18; i++) { var dx = r2() * 1280, dy = 40 + r2() * 200; q.fillStyle = "rgba(30,20,22,.35)"; ell(q, dx, dy, 6 + r2() * 12, 4 + r2() * 6); q.fill(); }
    var vg = q.createLinearGradient(0, 180, 0, 290); vg.addColorStop(0, "rgba(16,8,10,0)"); vg.addColorStop(1, "rgba(16,8,10,.65)"); q.fillStyle = vg; q.fillRect(0, 180, 1280, 110);
    return { far: far, mid: mid, ground: ground };
  }

  function stage3() {
    var far = mk(1280, 720), c = far.getContext("2d"), r = rng(505), i;
    var g = c.createLinearGradient(0, 0, 0, 470); g.addColorStop(0, "#100812"); g.addColorStop(0.5, "#2a0d18"); g.addColorStop(1, "#5a1620"); c.fillStyle = g; c.fillRect(0, 0, 1280, 720);
    // gothic windows
    function window3(x, w, h, hue) {
      c.save(); c.translate(x, 430 - h);
      c.fillStyle = "#1a0c14"; c.strokeStyle = "#3a1a22"; c.lineWidth = 8;
      c.beginPath(); c.moveTo(0, h); c.lineTo(0, w * 0.5); c.quadraticCurveTo(0, 0, w / 2, -w * 0.28); c.quadraticCurveTo(w, 0, w, w * 0.5); c.lineTo(w, h); c.closePath(); c.fill(); c.stroke();
      var cols = ["#ff7a3c", "#ffb347", "#d6453d", "#8a2a4a", "#ffd27a"];
      for (var yy = 0; yy < 6; yy++) for (var xx = 0; xx < 3; xx++) {
        c.fillStyle = cols[(xx + yy + hue) % cols.length]; c.globalAlpha = 0.78;
        c.fillRect(w * 0.16 + xx * w * 0.24, w * 0.36 + yy * (h - w * 0.36) / 6 + 4, w * 0.2, (h - w * 0.36) / 6 - 8);
      }
      c.globalAlpha = 1; c.strokeStyle = "#1a0c14"; c.lineWidth = 5;
      c.beginPath(); c.moveTo(w / 2, 0); c.lineTo(w / 2, h); c.moveTo(0, w * 0.5); c.lineTo(w, w * 0.5); c.stroke();
      c.restore(); glow(c, x + w / 2, 430 - h * 0.55, w * 1.5, "rgba(255,120,60,.28)", 0.8);
    }
    window3(150, 150, 330, 0); window3(565, 170, 380, 1); window3(1000, 150, 330, 2);
    // pillars
    for (i = 0; i < 6; i++) { var px = 40 + i * 240; c.fillStyle = "#1c0e18"; c.fillRect(px - 22, 120, 44, 330); c.fillStyle = "#2a1420"; c.fillRect(px - 30, 110, 60, 22); c.fillRect(px - 30, 420, 60, 24); c.fillStyle = "rgba(255,120,60,.25)"; c.fillRect(px - 22, 140, 6, 270); }
    // throne silhouette on right
    c.save(); c.translate(1050, 250); c.fillStyle = "#160a12"; c.strokeStyle = "#3a1a22"; c.lineWidth = 4;
    c.beginPath(); c.moveTo(0, 190); c.lineTo(0, 40); c.lineTo(20, 40); c.lineTo(20, 10); c.lineTo(44, 10); c.lineTo(44, 40); c.lineTo(70, 40); c.lineTo(70, 0); c.lineTo(96, 0); c.lineTo(96, 40); c.lineTo(122, 40); c.lineTo(122, 10); c.lineTo(146, 10); c.lineTo(146, 40); c.lineTo(166, 40); c.lineTo(166, 190); c.closePath(); c.fill(); c.stroke();
    c.fillStyle = "#3a1420"; c.fillRect(26, 70, 114, 90); c.strokeRect(26, 70, 114, 90); c.restore();
    // chains
    for (i = 0; i < 5; i++) { var cx = 90 + i * 270; c.strokeStyle = "#2a1a22"; c.lineWidth = 5; c.setLineDash([10, 8]); c.beginPath(); c.moveTo(cx, 0); c.quadraticCurveTo(cx + 14, 80, cx - 6, 150 + (i % 2) * 40); c.stroke(); c.setLineDash([]); }
    // lava falls at sides
    for (i = 0; i < 2; i++) { var lx = i ? 1210 : 20; var lg = c.createLinearGradient(0, 180, 0, 450); lg.addColorStop(0, "rgba(255,120,40,0)"); lg.addColorStop(0.4, "#ff8a3c"); lg.addColorStop(1, "#ffd27a"); c.fillStyle = lg; c.fillRect(lx, 180, 34, 270); glow(c, lx + 17, 360, 130, "rgba(255,120,40,.55)", 0.8); }
    // stars/ash
    for (i = 0; i < 60; i++) { c.fillStyle = "rgba(255,180,120," + (0.2 + r() * 0.5) + ")"; c.beginPath(); c.arc(r() * 1280, r() * 300, 0.8 + r() * 1.8, 0, Math.PI * 2); c.fill(); }

    var mid = mk(1280, 720), m = mid.getContext("2d");
    function pillar2(x, h) {
      m.save(); m.translate(x, 442); m.fillStyle = "#2a1622"; m.strokeStyle = "#0e070c"; m.lineWidth = 4;
      m.fillRect(-30, -h, 60, h); m.strokeRect(-30, -h, 60, h);
      m.fillStyle = "#3a1e2c"; m.fillRect(-40, -h - 16, 80, 22); m.strokeRect(-40, -h - 16, 80, 22); m.fillRect(-40, -20, 80, 22); m.strokeRect(-40, -20, 80, 22);
      m.strokeStyle = "rgba(255,120,50,.55)"; m.lineWidth = 3; m.beginPath(); m.moveTo(-10, -h + 30); m.lineTo(-2, -h + 70); m.lineTo(-12, -h + 110); m.lineTo(-4, -h + 150); m.stroke();
      m.restore();
    }
    pillar2(70, 300); pillar2(1210, 300); pillar2(390, 220); pillar2(900, 220);
    function fire(x, y, s) {
      m.save(); m.translate(x, y); m.scale(s, s); glow(m, 0, -50, 120, "rgba(255,100,50,.65)", 0.9);
      m.fillStyle = "#1c0e16"; m.strokeStyle = "#0e070c"; m.lineWidth = 4; m.beginPath(); m.moveTo(-26, 0); m.lineTo(-18, -36); m.lineTo(18, -36); m.lineTo(26, 0); m.closePath(); m.fill(); m.stroke();
      poly(m, [[-18, -36], [-10, -72], [-2, -54], [6, -86], [16, -36]], "#ff6a3c"); poly(m, [[-8, -36], [-2, -58], [4, -48], [8, -36]], "#ffd27a"); m.restore();
    }
    fire(200, 444, 1.0); fire(1080, 444, 1.0);
    banner(m, 520, 120, 44, 120, "#5a1620", "#f6c453"); banner(m, 720, 120, 44, 120, "#5a1620", "#f6c453");
    for (i = 0; i < 12; i++) { var rx = r() * 1280, ry = 432 + r() * 8; m.fillStyle = "#2a1622"; m.strokeStyle = "#0e070c"; m.lineWidth = 3; ell(m, rx, ry, 10 + r() * 14, 6 + r() * 5); m.fill(); m.stroke(); }

    var ground = mk(1280, 290), q = ground.getContext("2d"), r2 = rng(606);
    var gg = q.createLinearGradient(0, 0, 0, 290); gg.addColorStop(0, "#3a2230"); gg.addColorStop(0.4, "#22131e"); gg.addColorStop(1, "#0e080e"); q.fillStyle = gg; q.fillRect(0, 0, 1280, 290);
    // obsidian tiles
    for (i = 0; i < 8; i++) { var sy = 24 + i * 34; q.strokeStyle = "rgba(8,4,8,.6)"; q.lineWidth = 3; q.beginPath(); q.moveTo(0, sy); q.lineTo(1280, sy); q.stroke(); }
    for (i = 0; i < 44; i++) { var sx = r2() * 1280, sy2 = 24 + Math.floor(r2() * 8) * 34; q.strokeStyle = "rgba(8,4,8,.5)"; q.lineWidth = 2.5; q.beginPath(); q.moveTo(sx, sy2); q.lineTo(sx, sy2 + 34); q.stroke(); }
    // red carpet
    var cg = q.createLinearGradient(0, 0, 0, 290); cg.addColorStop(0, "#7a1e2a"); cg.addColorStop(1, "#3a0e18"); q.fillStyle = cg; q.beginPath(); q.moveTo(0, 86); q.lineTo(1280, 86); q.lineTo(1280, 186); q.lineTo(0, 186); q.closePath(); q.fill();
    q.strokeStyle = "#f6c453"; q.lineWidth = 4; q.beginPath(); q.moveTo(0, 90); q.lineTo(1280, 90); q.moveTo(0, 182); q.lineTo(1280, 182); q.stroke();
    for (i = 0; i < 16; i++) { var dx = 40 + i * 82; q.fillStyle = "rgba(246,196,83,.35)"; poly(q, [[dx, 136], [dx + 10, 124], [dx + 20, 136], [dx + 10, 148]], "rgba(246,196,83,.3)"); }
    // lava cracks
    for (i = 0; i < 12; i++) { var lx = r2() * 1280, ly = 20 + r2() * 250; q.strokeStyle = "rgba(255,110,40,.65)"; q.lineWidth = 3; q.beginPath(); q.moveTo(lx, ly); q.lineTo(lx + 18 + r2() * 20, ly + 8); q.lineTo(lx + 34 + r2() * 26, ly - 4 + r2() * 16); q.stroke(); q.strokeStyle = "rgba(255,210,120,.8)"; q.lineWidth = 1.2; q.stroke(); }
    for (i = 0; i < 4; i++) glow(q, 160 + i * 320, 130, 150, "rgba(255,90,50,.22)", 0.8);
    var vg = q.createLinearGradient(0, 180, 0, 290); vg.addColorStop(0, "rgba(6,3,8,0)"); vg.addColorStop(1, "rgba(6,3,8,.75)"); q.fillStyle = vg; q.fillRect(0, 180, 1280, 110);
    return { far: far, mid: mid, ground: ground };
  }

  function build() { if (!BG.length) BG = [stage0(), stage1(), stage2(), stage3()]; }
  function drawBackground(c, stage, camX, VW, time) {
    build(); var b = BG[stage] || BG[0];
    var fo = -((camX * 0.07) % 1280); if (fo > 0) fo -= 1280;
    for (var x = fo; x < VW; x += 1280) c.drawImage(b.far, x, 0);
    // animated sky touches
    if (stage === 0) {
      c.save(); c.globalAlpha = 0.18 + 0.05 * Math.sin(time * 0.7); glow(c, 1010 - camX * 0.03, 120, 260, "rgba(255,250,210,.9)", 1); c.restore();
      for (var i0 = 0; i0 < 5; i0++) {
        var cx0 = ((i0 * 290 + time * (10 + i0 * 2.4)) % (VW + 340)) - 170;
        cloud(c, cx0, 66 + (i0 % 3) * 52 + Math.sin(time * 0.5 + i0) * 5, 0.7 + (i0 % 2) * 0.4, "#ffffff", 0.5 + (i0 % 2) * 0.14);
      }
      for (var b0 = 0; b0 < 3; b0++) {
        var bx0 = ((time * (24 + b0 * 6) + b0 * 310) % (VW + 120)) - 60, by0 = 110 + b0 * 34 + Math.sin(time * 1.1 + b0) * 12, fl0 = Math.sin(time * 8 + b0 * 1.9) * 6;
        c.save(); c.strokeStyle = "rgba(42,26,18,.55)"; c.lineWidth = 2.4; c.lineCap = "round";
        c.beginPath(); c.moveTo(bx0 - 10, by0 - fl0); c.quadraticCurveTo(bx0 - 4, by0 - 2, bx0, by0); c.quadraticCurveTo(bx0 + 4, by0 - 2, bx0 + 10, by0 - fl0); c.stroke(); c.restore();
      }
    }
    if (stage === 1) {
      c.save(); c.globalAlpha = 0.12 + 0.04 * Math.sin(time * 0.8); glow(c, 1000 - camX * 0.03, 130, 260, "rgba(255,225,180,.9)", 1); c.restore();
      for (var s1 = 0; s1 < 26; s1++) {
        var sx1 = (((s1 * 173 + 37) - camX * 0.07) % 1280 + 1280) % 1280; if (sx1 > VW) continue;
        var sy1 = 20 + ((s1 * 97) % 280);
        c.save(); c.globalAlpha = 0.25 + 0.55 * (0.5 + 0.5 * Math.sin(time * 2.2 + s1 * 1.3)); c.fillStyle = "#fff5dc"; c.beginPath(); c.arc(sx1, sy1, 1.2 + (s1 % 3) * 0.5, 0, Math.PI * 2); c.fill(); c.restore();
      }
      for (var r1 = 0; r1 < 16; r1++) {
        var rx1 = ((r1 * 131 + time * (18 + r1 % 4 * 5)) % (VW + 80)) - 40, ry1 = 412 + (r1 * 37) % 82;
        c.save(); c.globalAlpha = 0.18 + 0.16 * Math.sin(time * 1.8 + r1); c.strokeStyle = "#ffe2c4"; c.lineWidth = 2; c.lineCap = "round";
        c.beginPath(); c.moveTo(rx1, ry1); c.lineTo(rx1 + 22 + (r1 % 3) * 12, ry1); c.stroke(); c.restore();
      }
      for (var f1 = 0; f1 < 12; f1++) {
        var fx1 = ((f1 * 149 + time * (14 + f1 % 3 * 6)) % (VW + 40)) - 20, fy1 = 300 + ((f1 * 71) % 150) + Math.sin(time * 1.6 + f1 * 1.4) * 18;
        c.save(); c.globalAlpha = 0.35 + 0.45 * (0.5 + 0.5 * Math.sin(time * 3 + f1 * 2)); glow(c, fx1, fy1, 12, "rgba(255,230,140,.9)", 1); c.fillStyle = "#fff3b0"; c.beginPath(); c.arc(fx1, fy1, 2, 0, Math.PI * 2); c.fill(); c.restore();
      }
    }
    if (stage === 2) {
      c.save(); c.globalAlpha = 0.16 + 0.05 * Math.sin(time * 2.1); glow(c, 640, 430, 420, "rgba(255,160,80,.8)", 1); c.restore();
      for (var f2 = 0; f2 < 5; f2++) {
        var fx2 = fo + 190 + f2 * 230; if (fx2 < -60 || fx2 > VW + 60) continue;
        var fl2 = 0.7 + 0.3 * Math.sin(time * 9 + f2 * 2.1) + 0.12 * Math.sin(time * 17 + f2);
        c.save(); c.globalAlpha = 0.5 * fl2; glow(c, fx2, 292, 96 * fl2, "rgba(255,150,60,.8)", 1);
        c.fillStyle = "rgba(255,190,90,.85)"; c.beginPath(); c.moveTo(fx2 - 14, 318); c.quadraticCurveTo(fx2 - 10, 296 - fl2 * 8, fx2 - 2, 286 - fl2 * 12); c.quadraticCurveTo(fx2 + 2, 300, fx2 + 8, 292 - fl2 * 8); c.quadraticCurveTo(fx2 + 14, 304, fx2 + 14, 318); c.closePath(); c.fill(); c.restore();
      }
      for (var e2 = 0; e2 < 14; e2++) {
        var ex2 = ((e2 * 113 + time * (10 + e2 % 4 * 4)) % (VW + 40)) - 20, ey2 = 430 - ((time * (26 + e2 % 5 * 9) + e2 * 67) % 330);
        c.save(); c.globalAlpha = 0.35 + 0.4 * Math.sin(time * 4 + e2); c.fillStyle = e2 % 2 ? "#ffb347" : "#ff7a3c"; c.beginPath(); c.arc(ex2, ey2, 1.8 + (e2 % 3) * 0.7, 0, Math.PI * 2); c.fill(); c.restore();
      }
      for (var sm = 0; sm < 3; sm++) cloud(c, ((sm * 420 + time * 12) % (VW + 300)) - 150, 150 + sm * 30, 1.5, "#2a1820", 0.22);
    }
    if (stage === 3) {
      c.save(); c.globalAlpha = 0.12 + 0.04 * Math.sin(time * 1.7); glow(c, 640, 300, 460, "rgba(255,100,50,.7)", 1); c.restore();
      for (var l3 = 0; l3 < 2; l3++) {
        var lx3 = fo + (l3 ? 1210 : 20); if (lx3 < -80 || lx3 > VW + 80) continue;
        for (var k3 = 0; k3 < 5; k3++) {
          var ly3 = 200 + ((time * (60 + k3 * 14) + k3 * 53) % 240);
          c.save(); c.globalAlpha = 0.5; c.fillStyle = "#ffe08a"; c.beginPath(); c.ellipse(lx3 + 17 + Math.sin(time * 3 + k3) * 6, ly3, 5, 12, 0, 0, Math.PI * 2); c.fill(); c.restore();
        }
      }
      for (var e3 = 0; e3 < 18; e3++) {
        var ex3 = ((e3 * 97 + time * (12 + e3 % 4 * 5)) % (VW + 40)) - 20, ey3 = 440 - ((time * (22 + e3 % 5 * 8) + e3 * 71) % 360);
        c.save(); c.globalAlpha = 0.3 + 0.45 * Math.sin(time * 3.4 + e3 * 1.3); c.fillStyle = e3 % 3 ? "#ff9a4a" : "#ffd27a"; c.beginPath(); c.arc(ex3, ey3, 1.6 + (e3 % 3) * 0.8, 0, Math.PI * 2); c.fill(); c.restore();
      }
    }
    var mo = -((camX * 0.2) % 1280); if (mo > 0) mo -= 1280;
    for (var x2 = mo; x2 < VW; x2 += 1280) c.drawImage(b.mid, x2, 0);
    // mid-layer animated touches
    if (stage === 1) {
      for (var x3 = mo; x3 < VW; x3 += 1280) {
        for (var li = 0; li < 9; li += 2) {
          var lx4 = x3 + 40 + li * 160; if (lx4 < -80 || lx4 > VW + 80) continue;
          c.save(); c.globalAlpha = 0.28 + 0.14 * Math.sin(time * 5 + li * 1.7); glow(c, lx4, 286, 64, "rgba(255,205,110,.8)", 1); c.restore();
        }
      }
      for (var mi = 0; mi < 3; mi++) cloud(c, ((mi * 460 + time * 16) % (VW + 360)) - 180, 392 + mi * 14, 1.7, "#c9b6e0", 0.12);
    }
    if (stage === 2) {
      for (var x4 = mo; x4 < VW; x4 += 1280) {
        for (var bi = 0; bi < 2; bi++) {
          var bx4 = x4 + (bi ? 800 : 470); if (bx4 < -80 || bx4 > VW + 80) continue;
          var sw = Math.sin(time * 2.6 + bi * 1.4) * 7;
          c.save(); c.fillStyle = "#8a2a2a"; c.strokeStyle = INK; c.lineWidth = 3; c.lineJoin = "round";
          c.beginPath(); c.moveTo(bx4, 150); c.quadraticCurveTo(bx4 + 20, 152 + sw * 0.4, bx4 + 40, 150 + sw); c.lineTo(bx4 + 40, 250 + sw); c.lineTo(bx4 + 20, 236 + sw); c.lineTo(bx4, 250); c.closePath(); c.fill(); c.stroke();
          c.fillStyle = "#f6c453"; c.beginPath(); c.arc(bx4 + 20, 192 + sw * 0.5, 7, 0, Math.PI * 2); c.fill(); c.restore();
        }
      }
    }
    if (stage === 3) {
      for (var x5 = mo; x5 < VW; x5 += 1280) {
        for (var fi = 0; fi < 2; fi++) {
          var fx5 = x5 + (fi ? 1080 : 200); if (fx5 < -80 || fx5 > VW + 80) continue;
          var fl5 = 0.75 + 0.25 * Math.sin(time * 8 + fi * 2.3);
          c.save(); c.globalAlpha = 0.45 * fl5; glow(c, fx5, 396, 90 * fl5, "rgba(255,100,50,.8)", 1); c.restore();
        }
      }
    }
  }
  function drawGround(c, stage, camX, VW, time) {
    build(); var b = BG[stage] || BG[0];
    var off = -((camX * 0.72) % 1280); if (off > 0) off -= 1280;
    for (var x = off; x < VW; x += 1280) c.drawImage(b.ground, x, 430);
    // soft top edge highlight
    var g = c.createLinearGradient(0, 430, 0, 448); g.addColorStop(0, "rgba(255,240,200,.22)"); g.addColorStop(1, "rgba(255,240,200,0)"); c.fillStyle = g; c.fillRect(0, 430, VW, 18);
    if (stage === 0) {
      for (var i = 0; i < 26; i++) {
        var gx = (((i * 53 + off * 0.9) % (VW + 60)) + VW + 60) % (VW + 60) - 30;
        var sw = Math.sin(time * 2 + i * 0.9) * 4;
        c.save(); c.strokeStyle = i % 2 ? "#3f8a48" : "#2f6b3a"; c.lineWidth = 2.6; c.lineCap = "round";
        c.beginPath(); c.moveTo(gx, 438); c.quadraticCurveTo(gx + sw * 0.4, 428, gx + sw, 420); c.moveTo(gx + 4, 438); c.quadraticCurveTo(gx + 6 + sw * 0.3, 430, gx + 8 + sw, 424); c.stroke(); c.restore();
      }
    } else if (stage === 1) {
      for (var j = 0; j < 5; j++) {
        var lx = (((j * 260 + off) % (VW + 300)) + VW + 300) % (VW + 300) - 150;
        c.save(); c.globalAlpha = 0.08 + 0.05 * Math.sin(time * 3 + j); glow(c, lx, 540, 150, "rgba(255,200,120,.8)", 1); c.restore();
      }
    } else if (stage === 2) {
      for (var k = 0; k < 4; k++) {
        var fx = (((k * 320 + off) % (VW + 360)) + VW + 360) % (VW + 360) - 180;
        c.save(); c.globalAlpha = 0.07 + 0.04 * Math.sin(time * 6 + k * 1.7); glow(c, fx, 560, 170, "rgba(255,150,70,.8)", 1); c.restore();
      }
    } else if (stage === 3) {
      c.save(); c.globalAlpha = 0.1 + 0.05 * Math.sin(time * 2.4); c.fillStyle = "#ff7a3c"; c.fillRect(0, 430, VW, 290); c.restore();
      for (var m = 0; m < 6; m++) {
        var mx = (((m * 230 + off) % (VW + 280)) + VW + 280) % (VW + 280) - 140;
        c.save(); c.globalAlpha = 0.1 + 0.08 * Math.sin(time * 3.2 + m * 1.3); glow(c, mx, 560, 140, "rgba(255,90,50,.8)", 1); c.restore();
      }
    }
  }
  function drawForeground(c, stage, camX, VW, time) {
    var off = -((camX * 1.25) % 420); if (off > 0) off -= 420;
    if (stage === 0) {
      for (var i = 0; i < 12; i++) {
        var gx = off + i * 46 + 20, sw = Math.sin(time * 1.8 + i * 0.8) * 12, h = 34 + (i % 3) * 14;
        c.save(); c.fillStyle = "rgba(18,44,26,.85)";
        c.beginPath(); c.moveTo(gx - 9, 720); c.quadraticCurveTo(gx - 4 + sw * 0.4, 720 - h * 0.6, gx + sw, 720 - h); c.quadraticCurveTo(gx + 6 + sw * 0.4, 720 - h * 0.5, gx + 10, 720); c.closePath(); c.fill(); c.restore();
      }
    } else if (stage === 1) {
      for (var j = 0; j < 10; j++) {
        var rx = off + j * 54 + 14, sw2 = Math.sin(time * 1.5 + j) * 10, h2 = 44 + (j % 3) * 16;
        c.save(); c.strokeStyle = "rgba(14,16,34,.85)"; c.lineWidth = 5; c.lineCap = "round";
        c.beginPath(); c.moveTo(rx, 720); c.quadraticCurveTo(rx + sw2 * 0.4, 720 - h2 * 0.6, rx + sw2, 720 - h2); c.stroke();
        if (j % 3 === 0) { c.fillStyle = "rgba(14,16,34,.9)"; ell(c, rx + sw2, 720 - h2 - 8, 6, 16); c.fill(); }
        c.restore();
      }
    } else if (stage === 2) {
      for (var k = 0; k < 8; k++) {
        var bx = off + k * 64 + 10, sw3 = Math.sin(time * 2.2 + k * 1.1) * 8;
        c.save(); c.fillStyle = "rgba(26,14,18,.8)";
        c.beginPath(); c.moveTo(bx - 10, 720); c.quadraticCurveTo(bx - 4 + sw3 * 0.4, 720 - 26, bx + sw3, 720 - 38); c.quadraticCurveTo(bx + 6 + sw3 * 0.4, 720 - 22, bx + 12, 720); c.closePath(); c.fill(); c.restore();
      }
    } else {
      for (var m = 0; m < 8; m++) {
        var fx = off + m * 62 + 12, sw4 = Math.sin(time * 2.6 + m * 1.3) * 9;
        c.save(); c.fillStyle = "rgba(10,5,10,.85)";
        c.beginPath(); c.moveTo(fx - 8, 720); c.quadraticCurveTo(fx - 2 + sw4 * 0.4, 720 - 30, fx + sw4, 720 - 46); c.quadraticCurveTo(fx + 6 + sw4 * 0.4, 720 - 24, fx + 10, 720); c.closePath(); c.fill(); c.restore();
      }
    }
    for (var l = 0; l < 5; l++) {
      var lx = ((l * 260 + time * (30 + l * 8)) % (VW + 80)) - 40, ly = 120 + ((l * 131 + time * (34 + l * 6)) % 520);
      c.save(); c.translate(lx, ly); c.rotate(time * 1.8 + l); c.globalAlpha = 0.55; c.fillStyle = stage === 1 ? "#c9b6e0" : stage === 3 ? "#ff9a4a" : "#8fd06a"; ell(c, 0, 0, 7, 3.2); c.fill(); c.restore();
    }
  }

  /* ============================================================ shared character bits */
  function drawShadow(c, x, y, rx, ry, a) { c.save(); c.globalAlpha = a == null ? 0.32 : a; c.fillStyle = "#120a10"; ell(c, x, y, rx, ry); c.fill(); c.restore(); }
  function eye(c, x, y, r, look, angry) {
    c.fillStyle = "#fff"; ell(c, x, y, r, r * 1.15); c.fill(); c.strokeStyle = INK; c.lineWidth = 2; c.stroke();
    c.fillStyle = "#2a1a12"; ell(c, x + (look || 0) * r * 0.35, y + 0.5, r * 0.5, r * 0.62); c.fill();
    c.fillStyle = "#fff"; ell(c, x + (look || 0) * r * 0.35 - r * 0.16, y - r * 0.2, r * 0.18, r * 0.2); c.fill();
    if (angry) { c.strokeStyle = INK; c.lineWidth = 2.6; c.lineCap = "round"; c.beginPath(); c.moveTo(x - r * 1.1, y - r * 1.25); c.lineTo(x + r * 1.0, y - r * 0.75); c.stroke(); }
  }
  function drawSlash(c, s) {
    var p = 1 - s.life / s.maxLife; if (p < 0 || p > 1) return;
    c.save(); c.translate(s.x, s.y - (s.z || 0)); c.scale(s.facing || 1, 1);
    var a = Math.sin(Math.min(1, p * 1.25) * Math.PI) * (s.alpha == null ? 0.9 : s.alpha);
    c.globalAlpha = Math.max(0, a);
    var rad = s.radius || 90, start = -1.25 + p * 0.5, end = 0.85 + p * 0.3;
    c.strokeStyle = s.color || "#fff3d6"; c.lineWidth = s.width || 16; c.lineCap = "round";
    c.beginPath(); c.arc(0, -s.cy || -62, rad, start, end); c.stroke();
    c.strokeStyle = "rgba(255,255,255,.85)"; c.lineWidth = Math.max(2, (s.width || 16) * 0.35);
    c.beginPath(); c.arc(0, -62, rad - 4, start + 0.12, end - 0.1); c.stroke();
    c.restore();
  }
  function drawParticles(c, parts, popups) {
    for (var i = 0; i < parts.length; i++) {
      var p = parts[i], a = Math.max(0, p.life / p.maxLife);
      c.save(); c.globalAlpha = a * (p.alpha == null ? 1 : p.alpha);
      if (p.type === "ring") {
        c.strokeStyle = p.color; c.lineWidth = Math.max(1, 5 * a); c.globalAlpha = a * 0.8;
        ell(c, p.x, p.y - (p.z || 0), p.size * (1.6 - a * 0.6), p.size * 0.42 * (1.6 - a * 0.6)); c.stroke();
      } else if (p.type === "star") {
        c.translate(p.x, p.y - (p.z || 0)); c.rotate(p.rot || 0); c.fillStyle = p.color;
        c.beginPath(); for (var k = 0; k < 8; k++) { var ang = k * Math.PI / 4, rr2 = k % 2 ? p.size * 0.42 : p.size; c.lineTo(Math.cos(ang) * rr2, Math.sin(ang) * rr2); } c.closePath(); c.fill();
      } else if (p.type === "dust") {
        c.fillStyle = p.color || "rgba(255,240,210,.6)"; ell(c, p.x, p.y - (p.z || 0), p.size * (1.4 - a * 0.4), p.size * 0.8); c.fill();
      } else if (p.type === "afterimage") {
        c.globalAlpha = a * 0.28; c.fillStyle = p.color; ell(c, p.x, p.y - 52, 26, 46); c.fill();
      } else {
        c.fillStyle = p.color; ell(c, p.x, p.y - (p.z || 0), p.size * (0.5 + a * 0.5), p.size * (0.5 + a * 0.5)); c.fill();
      }
      c.restore();
    }
    for (var j = 0; j < popups.length; j++) {
      var q = popups[j], al = Math.max(0, Math.min(1, q.life / 0.35));
      c.save(); c.globalAlpha = al; c.font = "900 " + (q.size || 22) + "px Georgia, serif"; c.textAlign = "center"; c.lineJoin = "round";
      c.strokeStyle = INK; c.lineWidth = 5; c.strokeText(q.text, q.x, q.y); c.fillStyle = q.color || "#fff3d6"; c.fillText(q.text, q.x, q.y); c.restore();
    }
  }
  /* ============================================================ knights */
  var KSTYLE = {
    bramble: { color: "#3f9b4a", dark: "#2a6b36", light: "#8fd06a", accent: "#d9f99d", metal: "#c9d2dc", cape: "#2f6b3a" },
    cinder: { color: "#d6453d", dark: "#9a2a2a", light: "#ff8a6a", accent: "#ffd166", metal: "#e2e8f0", cape: "#8a1f2a" },
    marigold: { color: "#e0a52e", dark: "#a86a18", light: "#ffe08a", accent: "#fff3c4", metal: "#f4d27a", cape: "#f6ecd0" },
    tide: { color: "#2f7fc4", dark: "#1f5a94", light: "#8fd8ff", accent: "#a5f3fc", metal: "#d8e6f2", cape: "#1f4f86" }
  };
  function drawWeapon(c, type, st, C) {
    c.lineJoin = "round"; c.strokeStyle = INK; c.lineWidth = 3.5;
    if (type === "sword" || type === "dagger") {
      var len = type === "dagger" ? 40 : 66, w = type === "dagger" ? 7 : 9;
      c.fillStyle = C("#6b4a30"); rr(c, -3, -4, 6, 16, 2); c.fill(); c.stroke();
      c.fillStyle = C("#f6c453"); rr(c, -13, -8, 26, 7, 3); c.fill(); c.stroke();
      c.fillStyle = C("#e6eef5"); c.beginPath(); c.moveTo(-w, -8); c.lineTo(w, -8); c.lineTo(w * 0.8, -len + 10); c.lineTo(0, -len - 6); c.lineTo(-w * 0.8, -len + 10); c.closePath(); c.fill(); c.stroke();
      c.strokeStyle = C("#ffffff"); c.lineWidth = 2; c.beginPath(); c.moveTo(-1, -12); c.lineTo(-1, -len + 4); c.stroke();
    } else if (type === "hammer") {
      c.fillStyle = C("#7a5230"); rr(c, -4, -62, 8, 78, 3); c.fill(); c.stroke();
      c.fillStyle = C("#f6c453"); rr(c, -5, 6, 10, 12, 3); c.fill(); c.stroke();
      c.fillStyle = C(st.metal); rr(c, -24, -84, 48, 28, 8); c.fill(); c.stroke();
      c.fillStyle = C(st.accent); rr(c, -24, -76, 48, 6, 2); c.fill(); c.strokeStyle = INK; c.lineWidth = 2; c.stroke();
      c.fillStyle = C("#fff"); rr(c, -17, -80, 10, 5, 2); c.fill();
    } else if (type === "spear") {
      c.fillStyle = C("#7a5230"); rr(c, -3, -86, 6, 104, 3); c.fill(); c.stroke();
      c.fillStyle = C(st.accent); c.beginPath(); c.moveTo(-8, -84); c.lineTo(8, -84); c.lineTo(0, -112); c.closePath(); c.fill(); c.stroke();
      c.fillStyle = C("#f6c453"); rr(c, -6, -88, 12, 6, 2); c.fill(); c.stroke();
      c.strokeStyle = C(st.light); c.lineWidth = 3; c.beginPath(); c.moveTo(0, -82); c.quadraticCurveTo(18, -70, 12, -52); c.stroke();
    }
  }
  function drawKnight(c, k, p, time) {
    var st = KSTYLE[k.id] || KSTYLE.bramble;
    var face = p.facing || 1, state = p.state || "idle", t = p.stateT || 0, flash = p.flash > 0;
    var C = function (col) { return flash ? "#fff7e8" : col; };
    c.save(); c.translate(p.x, p.y - (p.z || 0)); c.scale(face * (p.scale || 1), p.scale || 1);
    var bob = 0, lean = 0, legA = 0, legB = 0, armA = 0.25, armB = -0.4, weaponRot = -0.5, weaponGlow = 0, tuck = false;
    if (state === "run") {
      var ph = p.runPhase || t * 11; legA = Math.sin(ph) * 0.75; legB = -Math.sin(ph) * 0.75; armA = -Math.sin(ph) * 0.55; armB = Math.sin(ph) * 0.55 - 0.2; bob = Math.abs(Math.sin(ph)) * 4; lean = 0.08; weaponRot = -0.55 + Math.sin(ph) * 0.12;
    } else if (state === "jump") {
      legA = -0.55; legB = 0.45; armA = -0.7; armB = -0.9; weaponRot = -0.9; tuck = true;
    } else if (state === "dodge") {
      tuck = true; legA = -0.7; legB = 0.6; armA = -0.9; armB = -1.2; weaponRot = -1.1;
    } else if (state === "hurt") {
      lean = -0.22; armA = 0.5; armB = 0.6; weaponRot = -1.1;
    } else if (state === "attack") {
      var heavy = p.attackKind === "heavy", dur = heavy ? 0.62 : 0.36, u = Math.min(1, t / dur), step = p.attackStep || 0;
      if (heavy) {
        if (u < 0.42) { armB = -2.1 - u * 0.5; weaponRot = -1.6 - u * 0.3; lean = -0.12; }
        else if (u < 0.64) { var v = (u - 0.42) / 0.22; armB = -2.3 + v * 3.3; weaponRot = -1.7 + v * 3.1; lean = 0.16 * v; }
        else { armB = 1.0 - (u - 0.64) * 1.4; weaponRot = 1.4 - (u - 0.64) * 1.8; lean = 0.16 * (1 - (u - 0.64) / 0.36); }
        legA = -0.25; legB = 0.3;
      } else {
        var base = step === 2 ? -1.9 : -1.45;
        if (u < 0.28) { armB = base - u * 0.8; weaponRot = base + 0.25; lean = -0.08; }
        else if (u < 0.55) { var v2 = (u - 0.28) / 0.27; armB = base - 0.2 + v2 * (step === 2 ? 3.1 : 2.5); weaponRot = base + 0.25 + v2 * (step === 2 ? 2.9 : 2.3); lean = 0.12 * v2; }
        else { armB = 0.9 - (u - 0.55) * 1.5; weaponRot = 1.2 - (u - 0.55) * 1.8; lean = 0.12 * (1 - (u - 0.55) / 0.45); }
        legA = -0.18; legB = 0.22;
      }
    } else if (state === "magic") {
      var u2 = Math.min(1, t / 0.45); armB = -2.2 + Math.sin(u2 * Math.PI) * 0.35; weaponRot = -1.3; weaponGlow = 1; bob = Math.sin(u2 * Math.PI) * 6; lean = -0.05;
    } else if (state === "victory") {
      bob = Math.abs(Math.sin(t * 7)) * 12; armB = -2.75 + Math.sin(t * 7) * 0.16; armA = -2.2 + Math.sin(t * 7 + 0.6) * 0.2; weaponRot = -0.12; weaponGlow = 1; legA = -0.12; legB = 0.12;
    } else if (state === "cheer") {
      bob = Math.abs(Math.sin(t * 9 + (p.seed || 0))) * 9; armB = -2.6 + Math.sin(t * 9 + (p.seed || 0)) * 0.2; armA = -2.0; weaponRot = -0.2; legA = -0.1; legB = 0.1;
    } else if (state === "dead") {
      lean = 0; tuck = false;
    } else {
      bob = Math.sin(time * 3 + (p.seed || 0)) * 1.6; armB = -0.4 + Math.sin(time * 2.4 + (p.seed || 0)) * 0.08; armA = 0.25; weaponRot = -0.55 + Math.sin(time * 2.4 + (p.seed || 0)) * 0.06;
    }
    if (state === "dodge") { c.translate(0, -46); c.rotate((t / 0.32) * Math.PI * 2 * face); c.translate(0, 46); }
    else if (state === "dead") { c.translate(0, -28); c.rotate(1.35); c.translate(0, 28); }
    else { c.translate(0, -bob); c.rotate(lean * 0.35); }
    // cape
    var sway = Math.sin(time * 4 + (p.seed || 0)) * 6 + (state === "run" ? -10 : 0) + (state === "dodge" ? -16 : 0);
    c.fillStyle = C(st.cape); c.strokeStyle = INK; c.lineWidth = 4; c.lineJoin = "round";
    c.beginPath(); c.moveTo(-14, -88); c.quadraticCurveTo(-46 + sway * 0.4, -64, -52 + sway, -14); c.quadraticCurveTo(-30 + sway * 0.5, -22, -8, -40); c.closePath(); c.fill(); c.stroke();
    c.fillStyle = C(st.dark); c.beginPath(); c.moveTo(-14, -86); c.quadraticCurveTo(-34 + sway * 0.3, -60, -40 + sway * 0.8, -22); c.quadraticCurveTo(-26 + sway * 0.4, -30, -12, -44); c.closePath(); c.fill();
    // legs
    var hipY = -42, l1x = Math.sin(legA) * 20, l1y = hipY + Math.cos(legA) * 40, l2x = Math.sin(legB) * 20, l2y = hipY + Math.cos(legB) * 40;
    if (tuck) { l1x = -10; l1y = -16; l2x = 12; l2y = -14; }
    limb(c, -8, hipY, -8 + l1x, l1y, 12, C(st.dark)); limb(c, 8, hipY, 8 + l2x, l2y, 12, C(st.color));
    c.fillStyle = C("#4a3020"); c.strokeStyle = INK; c.lineWidth = 3.5;
    rr(c, -8 + l1x - 10, l1y - 5, 24, 12, 5); c.fill(); c.stroke(); rr(c, 8 + l2x - 8, l2y - 5, 24, 12, 5); c.fill(); c.stroke();
    // back arm
    var shBX = -17, shBY = -80, elbX = shBX - 10 + Math.sin(armA) * 12, elbY = shBY + 18 + Math.cos(armA) * 6, handBX = elbX - 4 + Math.sin(armA) * 16, handBY = elbY + 18;
    limb(c, shBX, shBY, elbX, elbY, 11, C(st.dark)); limb(c, elbX, elbY, handBX, handBY, 10, C(st.dark));
    c.fillStyle = C("#f2c9a0"); c.strokeStyle = INK; c.lineWidth = 3; ell(c, handBX, handBY, 7, 7); c.fill(); c.stroke();
    // torso
    c.fillStyle = C(st.color); c.strokeStyle = INK; c.lineWidth = 4; c.lineJoin = "round";
    c.beginPath(); c.moveTo(-22, -86); c.quadraticCurveTo(-28, -64, -18, -40); c.lineTo(18, -40); c.quadraticCurveTo(28, -64, 22, -86); c.closePath(); c.fill(); c.stroke();
    c.fillStyle = C(st.light); c.beginPath(); c.moveTo(2, -84); c.quadraticCurveTo(18, -70, 14, -44); c.lineTo(18, -40); c.quadraticCurveTo(28, -64, 22, -86); c.closePath(); c.fill();
    c.fillStyle = C("#4a3020"); rr(c, -20, -52, 40, 10, 4); c.fill(); c.strokeStyle = INK; c.lineWidth = 3; c.stroke();
    c.fillStyle = C("#f6c453"); rr(c, -6, -54, 12, 14, 3); c.fill(); c.stroke();
    // emblem
    c.save(); c.translate(0, -68); c.fillStyle = C(st.accent); c.strokeStyle = INK; c.lineWidth = 2.5;
    if (k.id === "bramble") { c.beginPath(); c.moveTo(0, -9); c.quadraticCurveTo(10, -2, 0, 9); c.quadraticCurveTo(-10, -2, 0, -9); c.fill(); c.stroke(); c.beginPath(); c.moveTo(0, -7); c.lineTo(0, 7); c.stroke(); }
    else if (k.id === "cinder") { c.beginPath(); c.moveTo(0, -10); c.lineTo(8, 0); c.lineTo(4, 9); c.lineTo(-4, 9); c.lineTo(-8, 0); c.closePath(); c.fill(); c.stroke(); }
    else if (k.id === "marigold") { c.beginPath(); c.moveTo(0, -10); c.lineTo(9, -4); c.lineTo(7, 6); c.lineTo(0, 10); c.lineTo(-7, 6); c.lineTo(-9, -4); c.closePath(); c.fill(); c.stroke(); }
    else { c.beginPath(); c.arc(0, 0, 8, 0, Math.PI * 2); c.fill(); c.stroke(); c.beginPath(); c.arc(0, 0, 4, 0, Math.PI * 2); c.stroke(); }
    c.restore();
    // head
    c.save(); c.translate(0, -108);
    c.fillStyle = C("#f7d7b5"); c.strokeStyle = INK; c.lineWidth = 4; ell(c, 2, 2, 21, 21); c.fill(); c.stroke();
    c.fillStyle = "rgba(230,120,110,.35)"; ell(c, -10, 8, 5, 3.5); c.fill(); ell(c, 16, 8, 5, 3.5); c.fill();
    eye(c, -4, 0, 4.2, 0.6, false); eye(c, 12, 0, 4.2, 0.6, false);
    c.strokeStyle = INK; c.lineWidth = 2.4; c.lineCap = "round"; c.beginPath(); c.moveTo(0, 11); c.quadraticCurveTo(5, 15, 10, 11); c.stroke();
    c.fillStyle = C(st.metal); c.strokeStyle = INK; c.lineWidth = 4; c.lineJoin = "round";
    if (k.id === "bramble") {
      c.fillStyle = C(st.color); c.beginPath(); c.moveTo(-24, -2); c.quadraticCurveTo(-28, -28, 0, -30); c.quadraticCurveTo(26, -30, 26, -6); c.quadraticCurveTo(18, -16, 4, -14); c.quadraticCurveTo(-10, -12, -24, -2); c.closePath(); c.fill(); c.stroke();
      c.fillStyle = C(st.light); c.beginPath(); c.moveTo(-2, -28); c.quadraticCurveTo(2, -46, 16, -44); c.quadraticCurveTo(8, -38, 10, -26); c.closePath(); c.fill(); c.stroke();
      c.strokeStyle = INK; c.lineWidth = 2.5; c.beginPath(); c.moveTo(4, -34); c.lineTo(14, -34); c.stroke();
      c.fillStyle = C("#f6c453"); rr(c, -24, -8, 8, 12, 3); c.fill(); c.stroke();
    } else if (k.id === "cinder") {
      c.fillStyle = C(st.color); c.beginPath(); c.moveTo(-25, -2); c.quadraticCurveTo(-26, -30, 0, -32); c.quadraticCurveTo(26, -30, 26, -4); c.lineTo(18, -10); c.quadraticCurveTo(4, -16, -8, -12); c.lineTo(-18, -2); c.closePath(); c.fill(); c.stroke();
      c.fillStyle = C(st.accent); c.beginPath(); c.moveTo(-4, -30); c.quadraticCurveTo(-12, -52, 4, -58); c.quadraticCurveTo(2, -46, 14, -40); c.quadraticCurveTo(16, -32, 8, -28); c.closePath(); c.fill(); c.stroke();
      c.fillStyle = C("#ffe08a"); c.beginPath(); c.moveTo(2, -32); c.quadraticCurveTo(0, -44, 8, -48); c.quadraticCurveTo(8, -40, 12, -34); c.closePath(); c.fill();
      c.fillStyle = C(st.metal); c.beginPath(); c.moveTo(-26, -6); c.lineTo(-34, -16); c.lineTo(-24, -18); c.closePath(); c.fill(); c.stroke();
    } else if (k.id === "marigold") {
      c.fillStyle = C(st.metal); c.beginPath(); c.moveTo(-25, -2); c.lineTo(-24, -24); c.quadraticCurveTo(0, -36, 24, -24); c.lineTo(25, -2); c.lineTo(18, -8); c.lineTo(18, -16); c.lineTo(-18, -16); c.lineTo(-18, -8); c.closePath(); c.fill(); c.stroke();
      c.fillStyle = C(st.accent); c.beginPath(); c.moveTo(-22, -24); c.quadraticCurveTo(-46, -38, -40, -54); c.quadraticCurveTo(-26, -44, -14, -30); c.closePath(); c.fill(); c.stroke();
      c.beginPath(); c.moveTo(22, -24); c.quadraticCurveTo(46, -38, 40, -54); c.quadraticCurveTo(26, -44, 14, -30); c.closePath(); c.fill(); c.stroke();
      c.fillStyle = C("#f6c453"); rr(c, -4, -34, 8, 14, 3); c.fill(); c.stroke();
    } else {
      c.fillStyle = C(st.color); c.beginPath(); c.moveTo(-26, 0); c.quadraticCurveTo(-30, -30, 0, -34); c.quadraticCurveTo(30, -30, 26, 0); c.quadraticCurveTo(18, -14, 0, -16); c.quadraticCurveTo(-16, -14, -26, 0); c.closePath(); c.fill(); c.stroke();
      c.fillStyle = C(st.accent); c.beginPath(); c.moveTo(-2, -32); c.quadraticCurveTo(4, -52, 22, -48); c.quadraticCurveTo(12, -42, 12, -30); c.closePath(); c.fill(); c.stroke();
      c.fillStyle = C("#f6c453"); c.beginPath(); c.arc(0, -26, 4, 0, Math.PI * 2); c.fill(); c.stroke();
      c.fillStyle = C(st.light); c.beginPath(); c.moveTo(-24, -4); c.lineTo(-34, -12); c.lineTo(-24, -16); c.closePath(); c.fill(); c.stroke();
    }
    c.restore();
    // front arm + weapon
    var shX = 16, shY = -80, elb2X = shX + Math.sin(armB) * 16, elb2Y = shY + Math.cos(armB) * 16, handX = elb2X + Math.sin(armB * 0.8 + 0.2) * 18, handY = elb2Y + Math.cos(armB * 0.8 + 0.2) * 18;
    limb(c, shX, shY, elb2X, elb2Y, 12, C(st.color)); limb(c, elb2X, elb2Y, handX, handY, 11, C(st.light));
    c.fillStyle = C("#f2c9a0"); c.strokeStyle = INK; c.lineWidth = 3; ell(c, handX, handY, 7.5, 7.5); c.fill(); c.stroke();
    c.save(); c.translate(handX, handY); c.rotate(weaponRot);
    if (weaponGlow) glow(c, 0, -30, 46, st.accent, 0.8);
    drawWeapon(c, k.weapon === "twin" ? "dagger" : k.weapon, st, C);
    c.restore();
    if (k.weapon === "twin") { c.save(); c.translate(handBX, handBY); c.rotate(armA - 0.8); drawWeapon(c, "dagger", st, C); c.restore(); }
    c.restore();
  }
  function drawKnightPortrait(canvas, k, time) {
    var c = canvas.getContext("2d"), w = canvas.width, h = canvas.height, st = KSTYLE[k.id] || KSTYLE.bramble;
    c.clearRect(0, 0, w, h);
    var g = c.createRadialGradient(w * 0.5, h * 0.42, 10, w * 0.5, h * 0.5, w * 0.72); g.addColorStop(0, st.color); g.addColorStop(0.55, st.dark); g.addColorStop(1, "#1a1220"); c.fillStyle = g; c.fillRect(0, 0, w, h);
    c.save(); c.globalAlpha = 0.14; c.fillStyle = st.accent; for (var i = 0; i < 12; i++) { c.save(); c.translate(w / 2, h * 0.45); c.rotate(i * Math.PI / 6 + time * 0.08); c.beginPath(); c.moveTo(0, 0); c.lineTo(w * 0.9, -w * 0.07); c.lineTo(w * 0.9, w * 0.07); c.closePath(); c.fill(); c.restore(); } c.restore();
    c.fillStyle = "rgba(20,12,24,.35)"; ell(c, w / 2, h - 14, w * 0.3, 10); c.fill();
    drawKnight(c, k, { x: w / 2, y: h - 12, z: 0, facing: 1, state: "idle", stateT: 0, seed: k.id.length, scale: Math.min(w, h) / 150 }, time);
  }

  /* ============================================================ title diorama */
  function drawTitleScene(c, VW, time, knights) {
    build();
    var camX = 240 + Math.sin(time * 0.11) * 46;
    drawBackground(c, 0, camX, VW, time); drawGround(c, 0, camX, VW, time);
    // drifting clouds behind the cast
    for (var cl = 0; cl < 5; cl++) {
      var cx = ((cl * 330 + time * (9 + cl * 2.2)) % (VW + 360)) - 180;
      cloud(c, cx, 74 + (cl % 3) * 46 + Math.sin(time * 0.4 + cl) * 6, 0.75 + (cl % 2) * 0.35, "#ffffff", 0.42 + (cl % 2) * 0.12);
    }
    // birds crossing the sky
    for (var bd = 0; bd < 4; bd++) {
      var bx = ((time * (26 + bd * 5) + bd * 260) % (VW + 120)) - 60, by = 120 + bd * 26 + Math.sin(time * 1.2 + bd) * 10, fl = Math.sin(time * 9 + bd * 1.7) * 7;
      c.save(); c.strokeStyle = "rgba(42,26,18,.6)"; c.lineWidth = 2.6; c.lineCap = "round";
      c.beginPath(); c.moveTo(bx - 11, by - fl); c.quadraticCurveTo(bx - 4, by - 2, bx, by); c.quadraticCurveTo(bx + 4, by - 2, bx + 11, by - fl); c.stroke(); c.restore();
    }
    var base = VW > 900 ? VW * 0.72 : VW * 0.64;
    var cyc = (time % 4.6) / 4.6, heroState = "idle", heroT = 0, heroStep = 0;
    if (cyc > 0.5 && cyc < 0.8) { heroState = "attack"; heroStep = cyc < 0.6 ? 0 : cyc < 0.7 ? 1 : 2; heroT = ((cyc - 0.5) / 0.3) * 0.36; }
    var cheer = cyc > 0.62 && cyc < 0.97, hit = cyc > 0.58 && cyc < 0.76;
    var actors = [
      { k: knights[3], x: base + 58, y: 640, state: cheer ? "cheer" : "idle", stateT: time, seed: 3, facing: 1 },
      { k: knights[2], x: base + 178, y: 548, state: cheer ? "cheer" : "idle", stateT: time + 0.12, seed: 2, facing: 1 },
      { k: knights[1], x: base + 118, y: 604, state: cheer ? "cheer" : "idle", stateT: time + 0.06, seed: 1, facing: 1 },
      { k: knights[0], x: base, y: 574, state: heroState, stateT: heroT, attackStep: heroStep, attackKind: "light", seed: 0, facing: 1 }
    ];
    var foes = [
      { x: base - 170 + (hit ? 16 : 0), y: 588, facing: 1, state: hit ? "hurt" : "idle", stateT: hit ? 0.1 : 0, type: "grunt", hp: 1, maxHp: 1, seed: 1, hitFlash: hit ? 0.2 : 0 },
      { x: base - 92 + (hit ? 22 : 0), y: 636, facing: 1, state: hit ? "hurt" : "idle", stateT: hit ? 0.1 : 0, type: "grunt", hp: 1, maxHp: 1, seed: 2, hitFlash: hit ? 0.2 : 0 }
    ];
    // banner pole with a waving pennant
    if (VW > 560) {
      var poleX = Math.min(base + 268, VW - 46), poleY = 648;
      c.save();
      c.strokeStyle = INK; c.lineWidth = 8; c.lineCap = "round"; c.beginPath(); c.moveTo(poleX, poleY); c.lineTo(poleX, poleY - 214); c.stroke();
      c.strokeStyle = "#8a5a34"; c.lineWidth = 4.5; c.beginPath(); c.moveTo(poleX, poleY); c.lineTo(poleX, poleY - 214); c.stroke();
      c.fillStyle = "#f6c453"; c.strokeStyle = INK; c.lineWidth = 3.5; c.beginPath(); c.arc(poleX, poleY - 220, 8, 0, Math.PI * 2); c.fill(); c.stroke();
      var w1 = Math.sin(time * 3.2) * 8, w2 = Math.sin(time * 3.2 + 1.1) * 12;
      c.fillStyle = "#d6453d"; c.strokeStyle = INK; c.lineWidth = 3.5; c.lineJoin = "round";
      c.beginPath(); c.moveTo(poleX + 2, poleY - 204); c.quadraticCurveTo(poleX + 42, poleY - 210 + w1, poleX + 84, poleY - 200 + w2); c.lineTo(poleX + 70, poleY - 172 + w2 * 0.8); c.lineTo(poleX + 84, poleY - 144 + w2); c.quadraticCurveTo(poleX + 42, poleY - 154 + w1, poleX + 2, poleY - 148); c.closePath(); c.fill(); c.stroke();
      c.fillStyle = "#f6c453"; c.beginPath(); c.arc(poleX + 40, poleY - 176 + w1 * 0.6, 9, 0, Math.PI * 2); c.fill(); c.stroke();
      c.restore();
    }
    var list = [];
    for (var i = 0; i < actors.length; i++) list.push({ y: actors[i].y, kind: "k", a: actors[i] });
    for (var j = 0; j < foes.length; j++) list.push({ y: foes[j].y, kind: "e", a: foes[j] });
    list.sort(function (a, b) { return a.y - b.y; });
    for (var n = 0; n < list.length; n++) {
      var it = list[n], sc = 0.9 + (it.a.y - 438) / 222 * 0.16;
      drawShadow(c, it.a.x, it.a.y, 34 * sc, 10 * sc, 0.3);
      if (it.kind === "k") drawKnight(c, it.a.k, { x: it.a.x, y: it.a.y, z: 0, facing: it.a.facing, state: it.a.state, stateT: it.a.stateT, attackStep: it.a.attackStep, attackKind: it.a.attackKind, seed: it.a.seed, scale: sc }, time);
      else drawEnemy(c, it.a, time);
    }
    if (heroState === "attack") {
      var hx = base + 62, hy = 574 - 62;
      drawSlash(c, { x: hx, y: hy, facing: 1, life: 0.14, maxLife: 0.22, radius: 86, width: 14, color: "#d9f99d" });
      if (heroStep === 2) drawSlash(c, { x: hx + 6, y: hy + 6, facing: 1, life: 0.1, maxLife: 0.22, radius: 96, width: 10, color: "#fff3d6" });
    }
    // drifting leaves
    for (var lf = 0; lf < 7; lf++) {
      var lx = ((lf * 230 + time * (22 + lf * 4)) % (VW + 80)) - 40, ly = 180 + ((lf * 97 + time * (26 + lf * 3)) % 420);
      c.save(); c.translate(lx, ly); c.rotate(time * 1.4 + lf); c.globalAlpha = 0.75; c.fillStyle = lf % 2 ? "#8fd06a" : "#f6c453"; ell(c, 0, 0, 7, 3.4); c.fill(); c.restore();
    }
    // drifting pollen / fireflies
    for (var p = 0; p < 26; p++) {
      var px = ((p * 197 + time * (10 + p % 5 * 4)) % (VW + 60)) - 30, py = 250 + ((p * 83) % 330) + Math.sin(time * 1.3 + p) * 16;
      c.save(); c.globalAlpha = 0.25 + 0.35 * (0.5 + 0.5 * Math.sin(time * 2 + p * 1.7)); c.fillStyle = p % 3 ? "#fff3c4" : "#ffe08a"; ell(c, px, py, 2.2 + (p % 3), 2.2 + (p % 3)); c.fill(); c.restore();
    }
    // swaying foreground grass
    for (var g = 0; g < 14; g++) {
      var gx = (g / 13) * VW + Math.sin(time * 1.6 + g) * 4, gh = 26 + (g % 4) * 12, sway = Math.sin(time * 2.1 + g * 0.7) * 10;
      c.strokeStyle = g % 2 ? "#1f4a2c" : "#2a5a34"; c.lineWidth = 5; c.lineCap = "round";
      c.beginPath(); c.moveTo(gx, 720); c.quadraticCurveTo(gx + sway * 0.4, 720 - gh * 0.6, gx + sway, 720 - gh); c.stroke();
    }
  }

  /* ============================================================ enemies */
  function drawEnemy(c, e, time) {
    var flash = e.hitFlash > 0.12, C = function (col) { return flash ? "#fff7e8" : col; };
    var sc = (e.scale || 1) * (0.9 + (e.y - 438) / 222 * 0.16);
    var st = e.state || "idle", t = e.stateT || 0, seed = e.seed || 0;
    c.save(); c.translate(e.x, e.y - (e.z || 0)); c.scale((e.facing || -1) * sc, sc);
    if (e.type === "boss") { drawBoss(c, e, C, time); c.restore(); return; }
    if (st === "spawn") {
      var su = Math.max(0, Math.min(1, t / 0.35)), se = 1 - Math.pow(1 - su, 3);
      c.globalAlpha = 0.2 + 0.8 * se; c.translate(0, (1 - se) * 34); c.scale(0.72 + 0.28 * se, 0.72 + 0.28 * se);
    } else if (st === "down") {
      c.translate(-6, -26); c.rotate(-1.38);
    }
    if (st === "windup" || st === "aim" || st === "cast") {
      var wu = Math.min(1, t / 0.3), wy = e.type === "hound" ? -98 : e.type === "hexer" ? -184 : e.type === "archer" ? -166 : e.type === "bulwark" ? -182 : -164;
      c.save(); c.translate(0, wy - Math.sin(time * 14) * 3); c.rotate(Math.PI / 4); c.globalAlpha = 0.55 + 0.45 * wu;
      c.fillStyle = "#ffe08a"; c.strokeStyle = INK; c.lineWidth = 3; var ws = 10 + wu * 4; c.fillRect(-ws / 2, -ws / 2, ws, ws); c.strokeRect(-ws / 2, -ws / 2, ws, ws);
      c.restore();
      c.save(); c.translate(0, wy - Math.sin(time * 14) * 3); c.fillStyle = INK; c.font = "900 15px Georgia"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText("!", 0, 1); c.restore();
    }
    if (e.type === "grunt") {
      var arm = st === "windup" ? -2.2 : st === "attack" ? 1.0 : -0.3 + Math.sin(time * 4 + seed) * 0.14;
      var bob = Math.sin(time * 5 + seed) * 2, lean = st === "windup" ? -0.12 : st === "attack" ? 0.16 : st === "hurt" ? -0.2 : 0;
      c.translate(0, -bob); c.rotate(lean * 0.4);
      limb(c, -9, -34, -11, -6, 11, C("#5a3a24")); limb(c, 9, -34, 11, -6, 11, C("#6b4630"));
      c.fillStyle = C("#2a1a12"); rr(c, -22, -8, 22, 10, 4); c.fill(); rr(c, 2, -8, 22, 10, 4); c.fill();
      c.fillStyle = C("#7a5230"); c.strokeStyle = INK; c.lineWidth = 4; c.beginPath(); c.moveTo(-24, -74); c.quadraticCurveTo(-29, -52, -20, -32); c.lineTo(20, -32); c.quadraticCurveTo(29, -52, 24, -74); c.closePath(); c.fill(); c.stroke();
      c.fillStyle = C("#5a3a24"); c.beginPath(); c.moveTo(-14, -66); c.quadraticCurveTo(0, -50, 14, -66); c.lineTo(12, -40); c.quadraticCurveTo(0, -34, -12, -40); c.closePath(); c.fill();
      c.fillStyle = C("#3a2418"); rr(c, -22, -46, 44, 8, 3); c.fill(); c.fillStyle = C("#f6c453"); rr(c, -5, -48, 10, 12, 2); c.fill(); c.strokeStyle = INK; c.lineWidth = 2; c.stroke();
      // back arm
      limb(c, -18, -68, -28, -48, 10, C("#7a5230"));
      // head
      c.save(); c.translate(4, -92);
      c.fillStyle = C("#7fa856"); c.strokeStyle = INK; c.lineWidth = 4; ell(c, 0, 2, 22, 20); c.fill(); c.stroke();
      poly(c, [[-20, -4], [-36, -14], [-17, -16]], C("#7fa856"), INK, 3.5); poly(c, [[20, -4], [35, -14], [17, -16]], C("#7fa856"), INK, 3.5);
      c.fillStyle = C("#5a3a24"); c.beginPath(); c.moveTo(-22, -10); c.quadraticCurveTo(0, -28, 22, -10); c.lineTo(18, -2); c.quadraticCurveTo(0, -14, -18, -2); c.closePath(); c.fill(); c.stroke();
      c.fillStyle = C("#b83a32"); rr(c, -23, -8, 46, 8, 3); c.fill(); c.stroke();
      eye(c, -7, 3, 4, 0.8, true); eye(c, 9, 3, 4, 0.8, true);
      c.fillStyle = C("#3a2418"); c.beginPath(); c.arc(1, 11, 3, 0, Math.PI * 2); c.fill();
      c.fillStyle = C("#fff"); poly(c, [[-4, 15], [-1, 21], [3, 16]], "#fff"); poly(c, [[4, 16], [8, 21], [10, 15]], "#fff");
      c.restore();
      // front arm + club
      var ex = 18 + Math.sin(arm) * 16, ey = -66 + Math.cos(arm) * 16, hx = ex + Math.sin(arm * 0.8 + 0.2) * 18, hy = ey + Math.cos(arm * 0.8 + 0.2) * 18;
      limb(c, 18, -68, ex, ey, 11, C("#8fb860")); limb(c, ex, ey, hx, hy, 10, C("#7fa856"));
      c.save(); c.translate(hx, hy); c.rotate(arm + 0.6);
      c.strokeStyle = INK; c.lineWidth = 12; c.lineCap = "round"; c.beginPath(); c.moveTo(0, 6); c.lineTo(0, -36); c.stroke(); c.strokeStyle = C("#7a5230"); c.lineWidth = 7; c.beginPath(); c.moveTo(0, 6); c.lineTo(0, -36); c.stroke();
      c.fillStyle = C("#5a3a24"); c.strokeStyle = INK; c.lineWidth = 3.5; ell(c, 0, -42, 11, 14); c.fill(); c.stroke();
      c.restore();
    } else if (e.type === "archer") {
      var aim = st === "aim" ? 1 : 0, bob2 = Math.sin(time * 4 + seed) * 1.8;
      c.translate(0, -bob2); c.rotate(st === "aim" ? -0.04 : 0);
      // cloak
      c.fillStyle = C("#2c6e76"); c.strokeStyle = INK; c.lineWidth = 4; c.beginPath(); c.moveTo(-12, -78); c.quadraticCurveTo(-42, -50, -46, -8); c.quadraticCurveTo(-22, -18, -4, -30); c.closePath(); c.fill(); c.stroke();
      limb(c, -8, -34, -10, -6, 10, C("#3a2a22")); limb(c, 8, -34, 10, -6, 10, C("#4a3428"));
      c.fillStyle = C("#2a1a12"); rr(c, -20, -8, 20, 9, 4); c.fill(); rr(c, 2, -8, 20, 9, 4); c.fill();
      c.fillStyle = C("#3a8a8f"); c.strokeStyle = INK; c.lineWidth = 4; c.beginPath(); c.moveTo(-20, -76); c.quadraticCurveTo(-24, -52, -16, -32); c.lineTo(16, -32); c.quadraticCurveTo(24, -52, 20, -76); c.closePath(); c.fill(); c.stroke();
      c.fillStyle = C("#e8d9b8"); rr(c, -16, -46, 32, 7, 3); c.fill(); c.strokeStyle = INK; c.lineWidth = 2; c.stroke();
      // head: fox face with hood
      c.save(); c.translate(2, -94);
      c.fillStyle = C("#d9813c"); c.strokeStyle = INK; c.lineWidth = 4; ell(c, 0, 2, 21, 19); c.fill(); c.stroke();
      poly(c, [[-18, -10], [-16, -36], [-2, -18]], C("#d9813c"), INK, 3.5); poly(c, [[18, -10], [16, -36], [2, -18]], C("#d9813c"), INK, 3.5);
      c.fillStyle = C("#fff3e0"); c.beginPath(); c.moveTo(-8, 6); c.quadraticCurveTo(8, 0, 24, 8); c.quadraticCurveTo(12, 20, -2, 16); c.closePath(); c.fill(); c.stroke();
      c.fillStyle = C("#2a1a12"); ell(c, 23, 8, 4, 3.5); c.fill();
      eye(c, -6, 0, 4, 0.8, true); eye(c, 9, 0, 4, 0.8, true);
      c.fillStyle = C("#2c6e76"); c.beginPath(); c.moveTo(-24, -6); c.quadraticCurveTo(-24, -30, 0, -30); c.quadraticCurveTo(24, -30, 24, -8); c.quadraticCurveTo(8, -20, -4, -16); c.quadraticCurveTo(-14, -14, -24, -6); c.closePath(); c.fill(); c.stroke();
      c.fillStyle = C("#f6c453"); poly(c, [[8, -28], [22, -42], [20, -22]], C("#f6c453"), INK, 3); c.restore();
      // crossbow
      var bowY = aim ? -64 : -52, bowX = aim ? 26 : 30;
      c.save(); c.translate(bowX, bowY); c.rotate(aim ? 0.02 : 0.25);
      c.strokeStyle = INK; c.lineWidth = 8; c.lineCap = "round"; c.beginPath(); c.moveTo(-14, -22); c.quadraticCurveTo(10, 0, -14, 22); c.stroke(); c.strokeStyle = C("#8a5a34"); c.lineWidth = 4.5; c.beginPath(); c.moveTo(-14, -22); c.quadraticCurveTo(10, 0, -14, 22); c.stroke();
      c.strokeStyle = INK; c.lineWidth = 7; c.beginPath(); c.moveTo(-18, 0); c.lineTo(26, 0); c.stroke(); c.strokeStyle = C("#b98a55"); c.lineWidth = 3.5; c.beginPath(); c.moveTo(-18, 0); c.lineTo(26, 0); c.stroke(); c.strokeStyle = C("#fff3d6"); c.lineWidth = 1.6; c.beginPath(); c.moveTo(-14, -22); c.lineTo(-2, 0); c.lineTo(-14, 22); c.stroke();
      c.restore();
      limb(c, 14, -68, bowX - 8, bowY - 2, 10, C("#3a8a8f")); limb(c, -14, -68, bowX - 14, bowY + 4, 9, C("#2c6e76"));
    } else if (e.type === "bulwark") {
      var gb = (e.guardBreak || 0) > 0, armB2 = st === "windup" ? -2.3 : st === "attack" ? 0.7 : 0.3 + Math.sin(time * 2.5 + seed) * 0.05;
      var bob3 = Math.sin(time * 2.6 + seed) * 1.5, lean3 = st === "windup" ? -0.15 : st === "attack" ? 0.2 : st === "hurt" ? -0.1 : 0;
      c.translate(0, -bob3); c.rotate(lean3 * 0.35);
      limb(c, -16, -38, -20, -6, 16, C("#4a4a62")); limb(c, 16, -38, 20, -6, 16, C("#55556e"));
      c.fillStyle = C("#2a2232"); rr(c, -34, -9, 28, 12, 5); c.fill(); rr(c, 6, -9, 28, 12, 5); c.fill();
      // massive torso armor
      c.fillStyle = C("#6a7088"); c.strokeStyle = INK; c.lineWidth = 4.5; c.beginPath(); c.moveTo(-36, -86); c.quadraticCurveTo(-48, -58, -30, -34); c.lineTo(30, -34); c.quadraticCurveTo(48, -58, 36, -86); c.closePath(); c.fill(); c.stroke();
      c.fillStyle = C("#8a92ad"); c.beginPath(); c.moveTo(2, -84); c.quadraticCurveTo(34, -72, 28, -38); c.lineTo(30, -34); c.quadraticCurveTo(48, -58, 36, -86); c.closePath(); c.fill();
      c.fillStyle = C("#3f8a8f"); rr(c, -18, -62, 36, 28, 8); c.fill(); c.strokeStyle = INK; c.lineWidth = 3; c.stroke(); c.fillStyle = C("#f6c453"); poly(c, [[0, -56], [10, -48], [0, -40], [-10, -48]], C("#f6c453"), INK, 2.5);
      // pauldrons
      c.fillStyle = C("#596078"); c.strokeStyle = INK; c.lineWidth = 4; ell(c, -36, -80, 18, 14); c.fill(); c.stroke(); ell(c, 36, -80, 18, 14); c.fill(); c.stroke();
      // small helmed head
      c.save(); c.translate(2, -104);
      c.fillStyle = C("#6a7088"); c.strokeStyle = INK; c.lineWidth = 4; c.beginPath(); c.moveTo(-20, 6); c.lineTo(-18, -10); c.quadraticCurveTo(0, -24, 18, -10); c.lineTo(20, 6); c.lineTo(12, 0); c.lineTo(12, -6); c.lineTo(-12, -6); c.lineTo(-12, 0); c.closePath(); c.fill(); c.stroke();
      c.fillStyle = C("#f7d7b5"); rr(c, -11, -5, 22, 15, 6); c.fill(); c.strokeStyle = INK; c.lineWidth = 3; c.stroke();
      eye(c, -5, 2, 3.4, 0.7, true); eye(c, 6, 2, 3.4, 0.7, true);
      c.fillStyle = C("#f6c453"); rr(c, -2, -14, 4, 24, 2); c.fill();
      c.restore();
      // mace arm (back)
      c.save(); c.translate(34, -72); c.rotate(armB2 + 0.5);
      limb(c, 0, 0, 12, 20, 12, C("#596078")); c.save(); c.translate(12, 20); c.rotate(0.3); c.strokeStyle = INK; c.lineWidth = 8; c.beginPath(); c.moveTo(0, 8); c.lineTo(0, -38); c.stroke(); c.strokeStyle = C("#8a5a34"); c.lineWidth = 4.5; c.beginPath(); c.moveTo(0, 8); c.lineTo(0, -38); c.stroke(); c.fillStyle = C("#8a92ad"); c.strokeStyle = INK; c.lineWidth = 3.5; ell(c, 0, -44, 13, 13); c.fill(); c.stroke(); for (var sp = 0; sp < 6; sp++) { var a = sp * Math.PI / 3; poly(c, [[Math.cos(a) * 11, -44 + Math.sin(a) * 11], [Math.cos(a) * 21, -44 + Math.sin(a) * 21], [Math.cos(a + 0.5) * 12, -44 + Math.sin(a + 0.5) * 12]], C("#b8c0d8"), INK, 2.5); } c.restore(); c.restore();
      // tower shield
      c.save();
      if (gb) { c.translate(-6, -62); c.rotate(-1.15); } else { c.translate(34, -62); c.rotate(0.04 + (st === "attack" ? 0.25 : 0)); }
      c.fillStyle = C("#7b839e"); c.strokeStyle = INK; c.lineWidth = 4.5; c.beginPath(); c.moveTo(-20, -38); c.quadraticCurveTo(0, -50, 20, -38); c.lineTo(18, 26); c.quadraticCurveTo(0, 42, -18, 26); c.closePath(); c.fill(); c.stroke();
      c.fillStyle = C("#a8b0c8"); c.beginPath(); c.moveTo(-20, -38); c.quadraticCurveTo(0, -50, 20, -38); c.lineTo(16, -26); c.quadraticCurveTo(0, -36, -16, -26); c.closePath(); c.fill(); c.stroke();
      c.fillStyle = C("#3f8a8f"); c.beginPath(); c.arc(0, -4, 15, 0, Math.PI * 2); c.fill(); c.strokeStyle = INK; c.lineWidth = 3; c.stroke(); c.fillStyle = C("#f6c453"); poly(c, [[0, -15], [8, -4], [0, 8], [-8, -4]], C("#f6c453"), INK, 2.5);
      c.fillStyle = C("#596078"); for (var rv = 0; rv < 4; rv++) { rr(c, -16, -30 + rv * 14, 32, 3, 2); c.fill(); }
      c.restore();
    } else if (e.type === "hexer") {
      var bob4 = Math.sin(time * 2.2 + seed) * 6 + 8;
      c.translate(0, -bob4); c.rotate(Math.sin(time * 1.4 + seed) * 0.05);
      glow(c, 0, -50, 62, "rgba(150,110,255,.35)", 0.9);
      // robe
      c.fillStyle = C("#4a3278"); c.strokeStyle = INK; c.lineWidth = 4; c.beginPath(); c.moveTo(-22, -76); c.quadraticCurveTo(-44, -46, -34, -4); c.quadraticCurveTo(-22, 4, -14, -6); c.quadraticCurveTo(-4, 6, 6, -6); c.quadraticCurveTo(16, 4, 28, -4); c.quadraticCurveTo(40, -46, 22, -76); c.closePath(); c.fill(); c.stroke();
      c.fillStyle = C("#6a4aa8"); c.beginPath(); c.moveTo(2, -72); c.quadraticCurveTo(28, -48, 24, -8); c.quadraticCurveTo(36, -40, 22, -76); c.closePath(); c.fill();
      for (var stx = 0; stx < 5; stx++) { c.fillStyle = C("#ffe08a"); c.beginPath(); c.arc(-24 + stx * 12, -30 + (stx % 2) * 18, 2.4, 0, Math.PI * 2); c.fill(); }
      // arms
      limb(c, -18, -64, -38, -50, 10, C("#4a3278")); limb(c, 18, -64, 40, -62, 10, C("#5a3e8c"));
      // face in hood
      c.fillStyle = C("#1a1220"); c.strokeStyle = INK; c.lineWidth = 3.5; ell(c, 0, -88, 19, 18); c.fill(); c.stroke();
      c.fillStyle = C("#d7ff8a"); ell(c, -7, -89, 4.2, 3.2); c.fill(); ell(c, 7, -89, 4.2, 3.2); c.fill(); glow(c, -7, -89, 12, "rgba(215,255,138,.7)", 0.9); glow(c, 7, -89, 12, "rgba(215,255,138,.7)", 0.9);
      // wide hat
      c.fillStyle = C("#3a2860"); c.strokeStyle = INK; c.lineWidth = 4; ell(c, 0, -102, 44, 12); c.fill(); c.stroke();
      c.beginPath(); c.moveTo(-20, -102); c.quadraticCurveTo(-14, -138, 6, -136); c.quadraticCurveTo(18, -136, 22, -102); c.closePath(); c.fill(); c.stroke();
      c.fillStyle = C("#ffd27a"); c.beginPath(); c.arc(8, -106, 5, 0, Math.PI * 2); c.fill(); c.strokeStyle = INK; c.lineWidth = 2.5; c.stroke();
      // staff with orb
      c.save(); c.translate(42, -60); c.rotate(st === "cast" ? -0.25 : 0.06);
      c.strokeStyle = INK; c.lineWidth = 9; c.lineCap = "round"; c.beginPath(); c.moveTo(0, 48); c.quadraticCurveTo(6, 6, 2, -34); c.stroke(); c.strokeStyle = C("#8a5a34"); c.lineWidth = 5; c.beginPath(); c.moveTo(0, 48); c.quadraticCurveTo(6, 6, 2, -34); c.stroke();
      glow(c, 2, -44, 34, "rgba(170,130,255,.9)", 0.9); c.fillStyle = C("#b99cff"); c.strokeStyle = INK; c.lineWidth = 3; c.beginPath(); c.arc(2, -44, 11, 0, Math.PI * 2); c.fill(); c.stroke(); c.fillStyle = C("#fff"); c.beginPath(); c.arc(-1, -47, 3.5, 0, Math.PI * 2); c.fill();
      c.restore();
    } else if (e.type === "hound") {
      var ph = time * (st === "lunge" ? 20 : 9) + seed, crouch = st === "windup" ? 6 : 0;
      c.translate(0, crouch); c.rotate(st === "lunge" ? 0.12 : 0);
      // tail
      c.strokeStyle = INK; c.lineWidth = 11; c.lineCap = "round"; c.beginPath(); c.moveTo(-34, -42); c.quadraticCurveTo(-58, -56, -54, -72 + Math.sin(ph) * 6); c.stroke(); c.strokeStyle = C("#5a3a4a"); c.lineWidth = 6.5; c.beginPath(); c.moveTo(-34, -42); c.quadraticCurveTo(-58, -56, -54, -72 + Math.sin(ph) * 6); c.stroke();
      // legs
      for (var l = 0; l < 4; l++) { var lx = l < 2 ? -22 + l * 16 : 12 + (l - 2) * 16, sw = Math.sin(ph + l * 1.6) * 9; limb(c, lx, -30, lx + sw, -4, 9, C(l % 2 ? "#4a3040" : "#5a3a4a")); }
      // body
      c.fillStyle = C("#5a3a4a"); c.strokeStyle = INK; c.lineWidth = 4; ell(c, -2, -38, 36, 21, -0.08); c.fill(); c.stroke();
      c.fillStyle = C("#7a5060"); ell(c, 2, -32, 24, 11); c.fill();
      // spikes
      for (var sk = 0; sk < 5; sk++) { var sx = -28 + sk * 13, sh = 14 + (sk % 2) * 8; poly(c, [[sx - 6, -52], [sx, -52 - sh], [sx + 7, -52]], C("#8a5a6a"), INK, 3); }
      // head
      c.save(); c.translate(30, -46);
      c.fillStyle = C("#6a4656"); c.strokeStyle = INK; c.lineWidth = 4; ell(c, 0, 0, 22, 17); c.fill(); c.stroke();
      poly(c, [[-8, -14], [-2, -32], [8, -14]], C("#6a4656"), INK, 3.5); poly(c, [[8, -12], [20, -28], [20, -8]], C("#6a4656"), INK, 3.5);
      c.fillStyle = C("#8a5a6a"); c.beginPath(); c.moveTo(8, 2); c.quadraticCurveTo(28, 2, 32, 8); c.quadraticCurveTo(24, 16, 8, 12); c.closePath(); c.fill(); c.stroke();
      c.fillStyle = C("#2a1a12"); ell(c, 30, 8, 4, 3.2); c.fill();
      c.fillStyle = C("#fff"); poly(c, [[14, 12], [17, 22], [21, 12]], "#fff", INK, 2); poly(c, [[22, 12], [25, 21], [28, 12]], "#fff", INK, 2);
      c.fillStyle = C("#ff6a4a"); glow(c, 4, -4, 14, "rgba(255,100,70,.7)", 0.9); ell(c, 4, -4, 3.6, 2.8); c.fill();
      c.restore();
    } else {
      c.fillStyle = C("#888"); c.strokeStyle = INK; c.lineWidth = 4; ell(c, 0, -40, 24, 36); c.fill(); c.stroke();
    }
    c.restore();
  }

  /* ============================================================ props, pickups, shots, hazards */
  function drawProp(c, p, time) {
    var C = function (col) { return p.hitFlash > 0.08 ? "#fff7e8" : col; };
    var sc = 0.9 + (p.y - 438) / 222 * 0.16;
    c.save(); c.translate(p.x, p.y); c.scale(sc, sc);
    if (p.type === "crate") {
      c.fillStyle = C("#b98a55"); c.strokeStyle = INK; c.lineWidth = 4; rr(c, -24, -50, 48, 50, 5); c.fill(); c.stroke();
      c.strokeStyle = C("#7a5230"); c.lineWidth = 4; c.beginPath(); c.moveTo(-20, -46); c.lineTo(20, -4); c.moveTo(20, -46); c.lineTo(-20, -4); c.moveTo(-22, -26); c.lineTo(22, -26); c.stroke();
      c.fillStyle = C("#6b4a30"); for (var i = 0; i < 4; i++) { c.beginPath(); c.arc(i < 2 ? -18 : 18, i % 2 ? -6 : -44, 3, 0, Math.PI * 2); c.fill(); }
    } else if (p.type === "barrel") {
      c.fillStyle = C("#8a5a34"); c.strokeStyle = INK; c.lineWidth = 4; c.beginPath(); c.moveTo(-20, -52); c.quadraticCurveTo(-28, -26, -20, 0); c.lineTo(20, 0); c.quadraticCurveTo(28, -26, 20, -52); c.closePath(); c.fill(); c.stroke();
      c.strokeStyle = C("#5a3a24"); c.lineWidth = 3; c.beginPath(); c.moveTo(-13, -50); c.lineTo(-14, -2); c.moveTo(0, -52); c.lineTo(0, 0); c.moveTo(13, -50); c.lineTo(14, -2); c.stroke();
      c.strokeStyle = C("#5a5a6a"); c.lineWidth = 5; c.beginPath(); c.moveTo(-21, -40); c.lineTo(21, -40); c.moveTo(-23, -14); c.lineTo(23, -14); c.stroke();
      c.fillStyle = C("#6b4630"); ell(c, 0, -52, 20, 6); c.fill(); c.strokeStyle = INK; c.lineWidth = 3.5; c.stroke();
    } else {
      var col = p.type === "bush" ? ["#3f8a48", "#2f6b3a"] : ["#6a7048", "#4f5838"];
      for (var k = 0; k < 5; k++) { c.fillStyle = C(k % 2 ? col[1] : col[0]); c.strokeStyle = INK; c.lineWidth = 3.5; ell(c, -24 + k * 12, -16 - (k % 2) * 8, 18, 16); c.fill(); c.stroke(); }
      if (p.type === "bush") { c.fillStyle = C("#ff8aa8"); for (var f = 0; f < 4; f++) { c.beginPath(); c.arc(-20 + f * 13, -26 - (f % 2) * 6, 3.6, 0, Math.PI * 2); c.fill(); } }
    }
    c.restore();
  }
  function drawPickup(c, p, time) {
    var bob = Math.sin(time * 5 + p.x * 0.05) * 3;
    c.save(); c.translate(p.x, p.y - 16 - (p.z || 0) + bob);
    if (p.type === "coin") {
      glow(c, 0, 0, 20, "rgba(255,220,120,.6)", 0.8); c.fillStyle = p.hitFlash > 0.2 ? "#fff" : "#f6c453"; c.strokeStyle = INK; c.lineWidth = 3; ell(c, 0, 0, 8 + Math.sin(time * 8 + p.x) * 2, 10); c.fill(); c.stroke();
      c.fillStyle = "#fff3c4"; ell(c, -2, -3, 2.2, 3); c.fill();
    } else if (p.type === "gem") {
      glow(c, 0, 0, 24, "rgba(120,230,255,.7)", 0.9); poly(c, [[0, -13], [11, -2], [0, 13], [-11, -2]], "#8fe8ff", INK, 3); poly(c, [[0, -13], [5, -2], [0, 13], [-4, -2]], "#e8fbff");
    } else if (p.type === "food") {
      glow(c, 0, 0, 22, "rgba(255,150,120,.55)", 0.8); c.fillStyle = "#d6453d"; c.strokeStyle = INK; c.lineWidth = 3; c.beginPath(); c.arc(0, 1, 10, 0, Math.PI * 2); c.fill(); c.stroke(); c.fillStyle = "#fff"; poly(c, [[-4, 1], [0, -5], [3, 0], [8, -1], [4, 6], [-2, 8]], "#ffe6d6"); c.strokeStyle = "#6b4a30"; c.lineWidth = 3.5; c.beginPath(); c.moveTo(1, -9); c.lineTo(5, -16); c.stroke(); c.fillStyle = "#4a9a52"; ell(c, 7, -14, 6, 3, -0.4); c.fill();
    } else if (p.type === "potion") {
      glow(c, 0, 0, 26, "rgba(255,120,140,.65)", 0.9);
      c.fillStyle = "#d6455a"; c.strokeStyle = INK; c.lineWidth = 3;
      c.beginPath(); c.moveTo(-4, -12); c.lineTo(4, -12); c.lineTo(4, -6); c.quadraticCurveTo(12, -2, 11, 7); c.quadraticCurveTo(9, 14, 0, 14); c.quadraticCurveTo(-9, 14, -11, 7); c.quadraticCurveTo(-12, -2, -4, -6); c.closePath(); c.fill(); c.stroke();
      c.fillStyle = "#ff9aa8"; c.beginPath(); c.ellipse(-4, 2, 3, 5, 0.3, 0, Math.PI * 2); c.fill();
      c.fillStyle = "#b98a55"; c.strokeStyle = INK; c.lineWidth = 2.5; rr(c, -5, -18, 10, 7, 2); c.fill(); c.stroke();
      c.fillStyle = "#fff3d6"; rr(c, -6, -1, 12, 6, 2); c.fill(); c.strokeStyle = INK; c.lineWidth = 1.5; c.stroke();
    } else {
      glow(c, 0, 0, 24, "rgba(110,190,255,.7)", 0.9); c.fillStyle = "#5fb8ff"; c.strokeStyle = INK; c.lineWidth = 3; c.beginPath(); c.arc(0, 0, 10, 0, Math.PI * 2); c.fill(); c.stroke(); c.fillStyle = "#d6f4ff"; c.beginPath(); c.arc(-3, -3, 3.5, 0, Math.PI * 2); c.fill();
    }
    c.restore();
  }
  function drawProjectile(c, p, time) {
    c.save(); c.translate(p.x, p.y - (p.z || 26));
    if (p.type === "arrow") {
      c.rotate(Math.atan2(p.vy || 0, p.vx || 1)); c.strokeStyle = INK; c.lineWidth = 6; c.lineCap = "round"; c.beginPath(); c.moveTo(-26, 0); c.lineTo(14, 0); c.stroke(); c.strokeStyle = "#d9b37a"; c.lineWidth = 3; c.beginPath(); c.moveTo(-26, 0); c.lineTo(14, 0); c.stroke(); poly(c, [[14, -7], [32, 0], [14, 7]], "#dfe8f0", INK, 2.5); c.strokeStyle = "#d6453d"; c.lineWidth = 3; c.beginPath(); c.moveTo(-24, 0); c.lineTo(-34, -7); c.moveTo(-24, 0); c.lineTo(-34, 7); c.stroke();
    } else if (p.type === "coin") {
      glow(c, 0, 0, 24, "rgba(255,210,100,.65)", 0.8); c.fillStyle = "#f6c453"; c.strokeStyle = INK; c.lineWidth = 3; ell(c, 0, 0, 11 + Math.sin(time * 14 + p.x) * 4, 12); c.fill(); c.stroke();
    } else if (p.type === "orb" || p.type === "bubble") {
      var col = p.type === "bubble" ? "rgba(140,235,255,.5)" : (p.color || "rgba(180,140,255,.85)");
      glow(c, 0, 0, p.radius ? p.radius * 2.2 : 30, p.type === "bubble" ? "rgba(140,235,255,.6)" : "rgba(170,120,255,.65)", 0.85); c.fillStyle = col; c.strokeStyle = p.type === "bubble" ? "#bff4ff" : INK; c.lineWidth = p.type === "bubble" ? 2 : 3; c.beginPath(); c.arc(0, 0, p.radius || 11, 0, Math.PI * 2); c.fill(); c.stroke(); c.fillStyle = "rgba(255,255,255,.8)"; c.beginPath(); c.arc(-3, -4, 3.2, 0, Math.PI * 2); c.fill();
    } else if (p.type === "wave") {
      c.scale(p.dir || p.vx >= 0 ? 1 : -1, 1); glow(c, 10, 0, 54, "rgba(120,220,255,.65)", 0.85);
      c.strokeStyle = "#bff4ff"; c.lineWidth = 10; c.lineCap = "round"; c.beginPath(); c.moveTo(-12, -42); c.quadraticCurveTo(24, -10, -12, 30); c.stroke(); c.strokeStyle = "#fff"; c.lineWidth = 4; c.beginPath(); c.moveTo(-6, -32); c.quadraticCurveTo(22, -8, -6, 20); c.stroke(); c.strokeStyle = "rgba(80,170,255,.7)"; c.lineWidth = 5; c.beginPath(); c.moveTo(-22, -30); c.quadraticCurveTo(6, -4, -22, 22); c.stroke();
    } else if (p.type === "shock") {
      glow(c, 0, 0, p.radius || 40, "rgba(255,150,70,.6)", 0.85); c.strokeStyle = p.color || "#ffb347"; c.lineWidth = 8; c.lineCap = "round"; c.beginPath(); c.arc(0, 0, p.radius || 26, 0.25, Math.PI * 1.35); c.stroke(); c.strokeStyle = "#fff3c4"; c.lineWidth = 3; c.beginPath(); c.arc(0, 0, (p.radius || 26) - 3, 0.4, Math.PI * 1.2); c.stroke();
    } else if (p.type === "fire") {
      glow(c, 0, 0, 38, "rgba(255,120,50,.8)", 0.9); poly(c, [[-14, 10], [-10, -12], [-2, -4], [4, -24], [12, -6], [16, 10]], "#ff8a3c", INK, 3); poly(c, [[-6, 10], [-2, -4], [4, 0], [8, 10]], "#ffe08a");
    } else {
      glow(c, 0, 0, 22, "rgba(255,120,120,.6)", 0.8); c.fillStyle = "#ff7a6a"; c.strokeStyle = INK; c.lineWidth = 3; c.beginPath(); c.arc(0, 0, 10, 0, Math.PI * 2); c.fill(); c.stroke();
    }
    c.restore();
  }
  function drawHazard(c, h, time) {
    if (h.t <= 0) return;
    var p = Math.max(0, Math.min(1, 1 - h.t / h.delay));
    c.save(); c.translate(h.x, h.y);
    var rx = h.radius, ry = h.radius * 0.42;
    if (h.kind === "whirl") {
      c.strokeStyle = "rgba(120,235,255,.8)"; c.lineWidth = 5; c.globalAlpha = 0.35 + p * 0.5;
      for (var i = 0; i < 4; i++) { c.beginPath(); c.ellipse(0, 0, rx * (0.45 + i * 0.18) * (0.7 + p * 0.3), ry * (0.45 + i * 0.18) * (0.7 + p * 0.3), time * (1.4 - i * 0.2), 0, Math.PI * 1.5); c.stroke(); }
      c.globalAlpha = 1; c.fillStyle = "rgba(120,235,255,.12)"; c.beginPath(); c.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2); c.fill();
    } else {
      var col = h.kind === "meteor" ? "255,130,60" : h.kind === "slam" ? "255,180,80" : "255,80,70";
      c.fillStyle = "rgba(" + col + "," + (0.1 + p * 0.22) + ")"; c.beginPath(); c.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2); c.fill();
      c.strokeStyle = "rgba(" + col + ",.9)"; c.lineWidth = 4; c.beginPath(); c.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2); c.stroke();
      c.strokeStyle = "rgba(255,255,255,.75)"; c.lineWidth = 3; c.beginPath(); c.ellipse(0, 0, rx * p, ry * p, 0, 0, Math.PI * 2); c.stroke();
      c.strokeStyle = "rgba(" + col + ",.75)"; c.lineWidth = 2.5; c.beginPath(); c.moveTo(-rx * 0.35, 0); c.lineTo(rx * 0.35, 0); c.moveTo(0, -ry * 0.4); c.lineTo(0, ry * 0.4); c.stroke();
    }
    c.restore();
  }

  /* ============================================================ bosses */
  function drawBoss(c, e, C, time) {
    var kind = e.bossKind || "taxman", st = e.state || "idle", t = e.stateT || 0, act = e.actKind || "", u = Math.max(0, Math.min(1, t / (e.actDur || 0.8)));
    if (kind === "taxman") {
      var bob = Math.sin(time * 2.4 + 1) * 2, slam = act === "slam" && (st === "windup" || st === "act"), summon = act === "summon";
      c.translate(0, -bob); c.rotate(st === "windup" ? -0.08 : st === "act" ? 0.07 : 0);
      // legs
      limb(c, -17, -30, -20, -5, 18, C("#3a2a2e")); limb(c, 17, -30, 20, -5, 18, C("#463338"));
      c.fillStyle = C("#241a1c"); rr(c, -34, -8, 30, 12, 5); c.fill(); rr(c, 4, -8, 30, 12, 5); c.fill();
      // money bag (back or raised)
      if (!slam) { c.save(); c.translate(-46, -62); c.rotate(-0.12); c.fillStyle = C("#b98a55"); c.strokeStyle = INK; c.lineWidth = 4; c.beginPath(); c.moveTo(-8, -32); c.quadraticCurveTo(-30, -14, -22, 12); c.quadraticCurveTo(0, 26, 22, 12); c.quadraticCurveTo(30, -14, 8, -32); c.closePath(); c.fill(); c.stroke(); c.strokeStyle = C("#7a5230"); c.lineWidth = 5; c.beginPath(); c.moveTo(-10, -30); c.lineTo(10, -30); c.stroke(); c.fillStyle = C("#f6c453"); c.font = "900 22px Georgia"; c.textAlign = "center"; c.fillText("$", 0, 6); c.restore(); }
      // coat body
      c.fillStyle = C("#8a2434"); c.strokeStyle = INK; c.lineWidth = 5; c.beginPath(); c.moveTo(-37, -88); c.quadraticCurveTo(-56, -58, -34, -24); c.lineTo(34, -24); c.quadraticCurveTo(56, -58, 37, -88); c.closePath(); c.fill(); c.stroke();
      c.fillStyle = C("#a83242"); c.beginPath(); c.moveTo(4, -86); c.quadraticCurveTo(42, -70, 32, -28); c.lineTo(34, -24); c.quadraticCurveTo(56, -58, 37, -88); c.closePath(); c.fill();
      c.fillStyle = C("#f6e2b8"); c.beginPath(); c.moveTo(-20, -82); c.quadraticCurveTo(-28, -54, -14, -30); c.lineTo(14, -30); c.quadraticCurveTo(28, -54, 20, -82); c.closePath(); c.fill(); c.strokeStyle = INK; c.lineWidth = 3.5; c.stroke();
      c.fillStyle = C("#f6c453"); for (var b = 0; b < 3; b++) { ell(c, 0, -70 + b * 15, 4.2, 4.2); c.fill(); c.strokeStyle = INK; c.lineWidth = 2; c.stroke(); }
      c.strokeStyle = C("#f6c453"); c.lineWidth = 4; c.beginPath(); c.moveTo(-18, -78); c.quadraticCurveTo(0, -62, 18, -78); c.stroke();
      // head: badger with top hat
      c.save(); c.translate(2, -116);
      c.fillStyle = C("#8a8a98"); c.strokeStyle = INK; c.lineWidth = 4.5; ell(c, 0, 0, 27, 24); c.fill(); c.stroke();
      poly(c, [[-25, -12], [-32, -34], [-12, -22]], C("#6a6a78"), INK, 3.5); poly(c, [[25, -12], [32, -34], [12, -22]], C("#6a6a78"), INK, 3.5);
      c.fillStyle = C("#f2ead8"); c.beginPath(); c.moveTo(-8, -22); c.lineTo(8, -22); c.lineTo(5, 16); c.lineTo(-5, 16); c.closePath(); c.fill();
      c.fillStyle = C("#3a3038"); c.beginPath(); c.moveTo(-25, -6); c.quadraticCurveTo(-10, -12, -4, 0); c.quadraticCurveTo(-12, 8, -24, 6); c.closePath(); c.fill(); c.beginPath(); c.moveTo(25, -6); c.quadraticCurveTo(10, -12, 4, 0); c.quadraticCurveTo(12, 8, 24, 6); c.closePath(); c.fill();
      eye(c, -10, 0, 4.4, 0.6, true); eye(c, 10, 0, 4.4, 0.6, true);
      c.fillStyle = C("#f2ead8"); c.beginPath(); c.ellipse(0, 11, 14, 11, 0, 0, Math.PI * 2); c.fill(); c.strokeStyle = INK; c.lineWidth = 3; c.stroke();
      c.fillStyle = C("#2a1a12"); ell(c, 0, 7, 5.5, 4.2); c.fill();
      c.strokeStyle = INK; c.lineWidth = 2.5; c.beginPath(); c.arc(0, 14, 5, 0.2, Math.PI - 0.2); c.stroke();
      c.strokeStyle = C("#f6c453"); c.lineWidth = 3; c.beginPath(); c.arc(11, 1, 8, 0, Math.PI * 2); c.stroke(); c.beginPath(); c.moveTo(15, 7); c.lineTo(20, 20); c.stroke();
      // top hat
      c.fillStyle = C("#2a1c24"); c.strokeStyle = INK; c.lineWidth = 4; ell(c, 0, -23, 31, 8); c.fill(); c.stroke(); rr(c, -21, -58, 42, 34, 5); c.fill(); c.stroke();
      c.fillStyle = C("#f6c453"); rr(c, -21, -36, 42, 8, 2); c.fill(); c.strokeStyle = INK; c.lineWidth = 2.5; c.stroke(); c.fillStyle = C("#b83a32"); rr(c, -6, -35, 12, 12, 3); c.fill(); c.stroke();
      c.restore();
      // cannon arm
      var ca = st === "windup" && act === "cannon" ? -1.0 + u * 0.2 : st === "act" && act === "cannon" ? -0.15 : 0.22 + Math.sin(time * 2 + 1) * 0.04;
      c.save(); c.translate(34, -76); c.rotate(ca);
      limb(c, 0, 0, 14, 14, 16, C("#8a2434")); c.fillStyle = C("#f2ead8"); c.strokeStyle = INK; c.lineWidth = 3; ell(c, 14, 16, 8, 8); c.fill(); c.stroke();
      c.translate(14, 16); c.rotate(-0.25);
      c.fillStyle = C("#7a5230"); c.strokeStyle = INK; c.lineWidth = 4; c.beginPath(); c.moveTo(-16, -3); c.lineTo(10, -7); c.lineTo(10, 8); c.lineTo(-12, 10); c.closePath(); c.fill(); c.stroke();
      c.fillStyle = C("#e0a23c"); c.strokeStyle = INK; c.lineWidth = 4; c.beginPath(); c.moveTo(8, -10); c.lineTo(44, -15); c.lineTo(50, -20); c.lineTo(50, 16); c.lineTo(44, 11); c.lineTo(8, 9); c.closePath(); c.fill(); c.stroke();
      c.fillStyle = C("#2a1a12"); ell(c, 48, -2, 1.8, 10, 0.05); c.fill(); c.restore();
      // bag arm / slam bag
      if (slam) {
        var bagY = st === "windup" ? -150 - u * 22 : -150 + u * 110, bagX = 6, bagR = st === "windup" ? -0.2 - u * 0.25 : -0.45 + u * 0.9;
        c.save(); c.translate(24, -72); c.rotate(st === "windup" ? -2.2 - u * 0.3 : -2.5 + u * 2.8); limb(c, 0, 0, 0, -34, 16, C("#8a2434")); c.restore();
        c.save(); c.translate(bagX, bagY); c.rotate(bagR); c.fillStyle = C("#b98a55"); c.strokeStyle = INK; c.lineWidth = 5; c.beginPath(); c.moveTo(-10, -38); c.quadraticCurveTo(-40, -16, -30, 14); c.quadraticCurveTo(0, 32, 30, 14); c.quadraticCurveTo(40, -16, 10, -38); c.closePath(); c.fill(); c.stroke(); c.strokeStyle = C("#7a5230"); c.lineWidth = 6; c.beginPath(); c.moveTo(-12, -36); c.lineTo(12, -36); c.stroke(); c.fillStyle = C("#f6c453"); c.font = "900 28px Georgia"; c.textAlign = "center"; c.fillText("$", 0, 10); c.restore();
      } else {
        c.save(); c.translate(-30, -76); c.rotate(summon ? -2.4 - Math.sin(time * 8) * 0.1 : -0.2); limb(c, 0, 0, -8, 22, 16, C("#8a2434")); c.fillStyle = C("#f2ead8"); c.strokeStyle = INK; c.lineWidth = 3; ell(c, -9, 25, 8, 8); c.fill(); c.stroke(); c.restore();
      }
      if (e.phase >= 2) { glow(c, 0, -60, 96, "rgba(255,90,60,.28)", 0.8); }
    } else if (kind === "mirewitch") {
      var bob2 = Math.sin(time * 2 + 2) * 6 + 12; c.translate(0, -bob2); c.rotate(Math.sin(time * 1.3) * 0.05);
      if (e.phase >= 2) glow(c, 0, -60, 100, "rgba(120,255,190,.25)", 0.8);
      // robe with tentacle hem
      c.fillStyle = C("#2a6a6a"); c.strokeStyle = INK; c.lineWidth = 4.5; c.beginPath(); c.moveTo(-26, -98); c.quadraticCurveTo(-54, -60, -42, -6); c.quadraticCurveTo(-32, 8, -20, -4); c.quadraticCurveTo(-10, 10, 0, -4); c.quadraticCurveTo(10, 10, 20, -4); c.quadraticCurveTo(32, 8, 42, -6); c.quadraticCurveTo(54, -60, 26, -98); c.closePath(); c.fill(); c.stroke();
      c.fillStyle = C("#3f8f86"); c.beginPath(); c.moveTo(2, -94); c.quadraticCurveTo(38, -62, 30, -8); c.quadraticCurveTo(40, -50, 26, -98); c.closePath(); c.fill();
      c.fillStyle = C("#8a3a8a"); c.beginPath(); c.moveTo(-26, -40); c.quadraticCurveTo(0, -52, 26, -40); c.lineTo(24, -28); c.quadraticCurveTo(0, -38, -24, -28); c.closePath(); c.fill(); c.strokeStyle = INK; c.lineWidth = 3; c.stroke();
      for (var w = 0; w < 5; w++) { c.fillStyle = C("#bff4ff"); c.beginPath(); c.arc(-22 + w * 11, -24 + (w % 2) * 10, 3.2, 0, Math.PI * 2); c.fill(); }
      // arms
      var armL = act === "whirl" ? -1.9 : -0.5 + Math.sin(time * 1.7) * 0.1, armR = act === "bubbles" || act === "whirl" ? -1.7 - (st === "act" ? u * 0.4 : 0) : -0.25;
      c.save(); c.translate(-24, -84); c.rotate(armL); limb(c, 0, 0, 0, 30, 13, C("#2a6a6a")); limb(c, 0, 30, 0, 54, 11, C("#3f8f86")); c.fillStyle = C("#9be08a"); c.strokeStyle = INK; c.lineWidth = 3; ell(c, 0, 58, 7, 7); c.fill(); c.stroke(); c.restore();
      c.save(); c.translate(24, -84); c.rotate(armR); limb(c, 0, 0, 0, 30, 13, C("#3f8f86")); limb(c, 0, 30, 0, 52, 11, C("#2a6a6a")); c.restore();
      // staff
      c.save(); c.translate(36, -70); c.rotate(act === "bubbles" ? -0.3 : 0.08);
      c.strokeStyle = INK; c.lineWidth = 10; c.lineCap = "round"; c.beginPath(); c.moveTo(4, 56); c.quadraticCurveTo(12, 6, 2, -48); c.stroke(); c.strokeStyle = C("#5a3a24"); c.lineWidth = 5.5; c.beginPath(); c.moveTo(4, 56); c.quadraticCurveTo(12, 6, 2, -48); c.stroke();
      c.strokeStyle = C("#5a3a24"); c.lineWidth = 5; c.beginPath(); c.arc(2, -48, 16, 0.4, Math.PI * 1.5); c.stroke();
      glow(c, -6, -54, 38, "rgba(140,240,255,.9)", 0.9); c.fillStyle = C("rgba(170,245,255,.75)"); c.strokeStyle = "#bff4ff"; c.lineWidth = 3; c.beginPath(); c.arc(-6, -54, 15, 0, Math.PI * 2); c.fill(); c.stroke(); c.fillStyle = "rgba(255,255,255,.85)"; c.beginPath(); c.arc(-11, -60, 4.5, 0, Math.PI * 2); c.fill();
      c.restore();
      // head
      c.save(); c.translate(2, -108);
      c.fillStyle = C("#a4d48a"); c.strokeStyle = INK; c.lineWidth = 4.5; ell(c, 0, 0, 24, 23); c.fill(); c.stroke();
      c.fillStyle = C("#4a8a6a"); c.beginPath(); c.moveTo(-24, -4); c.quadraticCurveTo(-42, 10, -26, 22); c.quadraticCurveTo(-32, 8, -20, 4); c.closePath(); c.fill(); c.stroke(); c.beginPath(); c.moveTo(24, -4); c.quadraticCurveTo(42, 10, 26, 22); c.quadraticCurveTo(32, 8, 20, 4); c.closePath(); c.fill(); c.stroke();
      c.fillStyle = C("#ffe08a"); glow(c, -8, -2, 16, "rgba(255,225,120,.8)", 0.9); ell(c, -8, -2, 5, 4.2); c.fill(); glow(c, 8, -2, 16, "rgba(255,225,120,.8)", 0.9); ell(c, 8, -2, 5, 4.2); c.fill();
      c.strokeStyle = INK; c.lineWidth = 3; c.lineCap = "round"; c.beginPath(); c.moveTo(-10, 11); c.quadraticCurveTo(0, 17, 10, 10); c.stroke();
      c.fillStyle = C("#f6a0c8"); ell(c, -15, 8, 4.5, 3); c.fill(); ell(c, 16, 8, 4.5, 3); c.fill();
      // lilypad hat
      c.fillStyle = C("#4a9a52"); c.strokeStyle = INK; c.lineWidth = 4; ell(c, 0, -22, 52, 14); c.fill(); c.stroke();
      poly(c, [[40, -27], [56, -22], [38, -18]], "#2f6b3a", INK, 3);
      c.fillStyle = C("#3f8a48"); c.beginPath(); c.moveTo(-22, -24); c.quadraticCurveTo(-8, -50, 10, -48); c.quadraticCurveTo(18, -46, 22, -26); c.closePath(); c.fill(); c.stroke();
      c.fillStyle = C("#ff8ab0"); for (var fl = 0; fl < 5; fl++) { var fa = fl * Math.PI * 2 / 5; ell(c, 10 + Math.cos(fa) * 7, -50 + Math.sin(fa) * 5, 6, 4.5, fa); c.fill(); c.strokeStyle = INK; c.lineWidth = 2; c.stroke(); } c.fillStyle = C("#ffe08a"); c.beginPath(); c.arc(10, -50, 4.5, 0, Math.PI * 2); c.fill(); c.stroke();
      c.restore();
    } else if (kind === "boarbaron") {
      var bob3 = Math.sin(time * 2.2) * 2, charging = st === "windup" && act === "charge" || st === "act" && act === "charge", crouch = st === "windup" && act === "leap";
      c.translate(0, crouch ? 8 : -bob3); c.rotate(charging ? 0.18 : 0);
      // banner pole back
      c.save(); c.translate(-34, -96); c.rotate(-0.12); c.strokeStyle = INK; c.lineWidth = 8; c.lineCap = "round"; c.beginPath(); c.moveTo(0, 20); c.lineTo(0, -118); c.stroke(); c.strokeStyle = C("#7a5230"); c.lineWidth = 4.5; c.beginPath(); c.moveTo(0, 20); c.lineTo(0, -118); c.stroke();
      c.fillStyle = C("#b83a32"); c.strokeStyle = INK; c.lineWidth = 3.5; c.beginPath(); c.moveTo(2, -114); c.quadraticCurveTo(40, -112, 46, -96); c.quadraticCurveTo(28, -90, 40, -74); c.quadraticCurveTo(18, -82, 2, -78); c.closePath(); c.fill(); c.stroke(); c.fillStyle = C("#f6c453"); c.beginPath(); c.arc(22, -96, 7, 0, Math.PI * 2); c.fill(); c.restore();
      // legs
      limb(c, -22, -34, -26, -6, 22, C("#4a3228")); limb(c, 22, -34, 26, -6, 22, C("#5a3e30"));
      c.fillStyle = C("#241a1c"); rr(c, -44, -10, 36, 14, 5); c.fill(); rr(c, 8, -10, 36, 14, 5); c.fill();
      // huge torso
      c.fillStyle = C("#6a4a38"); c.strokeStyle = INK; c.lineWidth = 5; c.beginPath(); c.moveTo(-44, -98); c.quadraticCurveTo(-62, -66, -40, -30); c.lineTo(40, -30); c.quadraticCurveTo(62, -66, 44, -98); c.closePath(); c.fill(); c.stroke();
      c.fillStyle = C("#8a6048"); ell(c, 0, -52, 30, 26); c.fill();
      // armor plates
      c.fillStyle = C("#5a6278"); c.strokeStyle = INK; c.lineWidth = 4; c.beginPath(); c.moveTo(-36, -94); c.quadraticCurveTo(0, -108, 36, -94); c.lineTo(30, -70); c.quadraticCurveTo(0, -82, -30, -70); c.closePath(); c.fill(); c.stroke();
      c.fillStyle = C("#f6c453"); c.beginPath(); c.arc(0, -86, 9, 0, Math.PI * 2); c.fill(); c.strokeStyle = INK; c.lineWidth = 3; c.stroke();
      c.fillStyle = C("#5a6278"); c.strokeStyle = INK; c.lineWidth = 4; ell(c, -46, -86, 20, 16); c.fill(); c.stroke(); ell(c, 46, -86, 20, 16); c.fill(); c.stroke();
      // boar head
      c.save(); c.translate(14, -112); c.rotate(charging ? 0.12 : 0);
      c.fillStyle = C("#6a4a38"); c.strokeStyle = INK; c.lineWidth = 5; ell(c, 0, 0, 34, 30); c.fill(); c.stroke();
      poly(c, [[-26, -18], [-34, -44], [-10, -28]], C("#5a3e30"), INK, 4); poly(c, [[20, -22], [32, -46], [8, -30]], C("#5a3e30"), INK, 4);
      c.fillStyle = C("#8a6048"); c.strokeStyle = INK; c.lineWidth = 4; ell(c, 24, 6, 20, 15); c.fill(); c.stroke(); c.fillStyle = C("#3a2620"); ell(c, 32, 2, 6, 4.5); c.fill(); ell(c, 38, 10, 5, 4); c.fill();
      c.fillStyle = C("#fff3d6"); poly(c, [[26, 15], [38, 36], [18, 22]], C("#fff3d6"), INK, 3.5); poly(c, [[6, 18], [-2, 36], [-8, 16]], C("#fff3d6"), INK, 3.5);
      c.fillStyle = C("#ff6a4a"); ell(c, -8, -6, 5, 4.2); c.fill(); c.fillStyle = C("#2a1a12"); ell(c, -8, -6, 2.2, 2.6); c.fill();
      // iron helmet
      c.fillStyle = C("#5a6278"); c.strokeStyle = INK; c.lineWidth = 4; c.beginPath(); c.moveTo(-32, -8); c.quadraticCurveTo(-30, -38, 0, -38); c.quadraticCurveTo(30, -38, 32, -10); c.lineTo(22, -18); c.lineTo(18, -8); c.lineTo(-18, -8); c.lineTo(-22, -18); c.closePath(); c.fill(); c.stroke();
      c.fillStyle = C("#b83a32"); c.beginPath(); c.moveTo(-2, -38); c.quadraticCurveTo(2, -56, 18, -54); c.quadraticCurveTo(10, -46, 10, -36); c.closePath(); c.fill(); c.stroke();
      c.restore();
      // arms + hammer
      var ha = act === "slam" ? (st === "windup" ? -2.3 - u * 0.3 : st === "act" ? -2.5 + u * 3.0 : 0.5) : (charging ? 0.9 : -0.35 + Math.sin(time * 2) * 0.06);
      c.save(); c.translate(44, -78); c.rotate(ha); limb(c, 0, 0, 4, 26, 18, C("#6a4a38")); limb(c, 4, 26, 6, 48, 16, C("#8a6048"));
      c.fillStyle = C("#f2ead8"); c.strokeStyle = INK; c.lineWidth = 3; ell(c, 6, 52, 10, 10); c.fill(); c.stroke();
      c.translate(6, 52); c.rotate(-0.5);
      c.strokeStyle = INK; c.lineWidth = 14; c.lineCap = "round"; c.beginPath(); c.moveTo(0, 8); c.lineTo(0, -82); c.stroke(); c.strokeStyle = C("#7a5230"); c.lineWidth = 8.5; c.beginPath(); c.moveTo(0, 8); c.lineTo(0, -82); c.stroke();
      c.fillStyle = C("#6a7088"); c.strokeStyle = INK; c.lineWidth = 5; rr(c, -32, -112, 64, 40, 10); c.fill(); c.stroke(); c.fillStyle = C("#f6c453"); rr(c, -32, -101, 64, 8, 2); c.fill(); c.strokeStyle = INK; c.lineWidth = 3; c.stroke(); c.fillStyle = C("#a8b0c8"); rr(c, -24, -108, 14, 8, 3); c.fill();
      c.restore();
      // off arm
      c.save(); c.translate(-42, -78); c.rotate(charging ? -0.6 : 0.4); limb(c, 0, 0, -4, 26, 18, C("#6a4a38")); skin: c.fillStyle = C("#8a6048"); c.strokeStyle = INK; c.lineWidth = 3; ell(c, -4, 31, 10, 10); c.fill(); c.stroke(); c.restore();
      if (e.phase >= 2) { glow(c, 0, -70, 104, "rgba(255,90,50,.24)", 0.8); }
    } else {
      // Ashen Regent
      var bob4 = Math.sin(time * 2) * 1.5, enr = e.phase >= 3, aura = e.phase >= 2;
      if (aura) glow(c, 0, -70, enr ? 120 : 96, enr ? "rgba(255,90,40,.4)" : "rgba(255,130,60,.25)", 0.9);
      // burning cape
      var fl = Math.sin(time * 8) * 5;
      c.fillStyle = C("#3a1620"); c.strokeStyle = INK; c.lineWidth = 5; c.beginPath(); c.moveTo(-22, -102); c.quadraticCurveTo(-62 + fl * 0.4, -66, -64, -6); c.quadraticCurveTo(-44, -22, -34 + fl * 0.4, -38); c.closePath(); c.fill(); c.stroke();
      c.fillStyle = C(enr ? "#ff6a3c" : "#b83a2a"); c.beginPath(); c.moveTo(-24, -100); c.quadraticCurveTo(-54 + fl, -68, -58, -14); c.quadraticCurveTo(-46, -44, -34, -46); c.quadraticCurveTo(-38 - fl * 0.5, -70, -24, -100); c.closePath(); c.fill();
      c.fillStyle = C("#ffb347"); c.beginPath(); c.moveTo(-30, -82); c.quadraticCurveTo(-46, -56, -46 + fl * 0.5, -28); c.quadraticCurveTo(-38, -52, -28, -58); c.closePath(); c.fill();
      c.translate(0, -bob4); c.rotate(st === "windup" ? -0.06 : st === "act" ? 0.08 : 0);
      // legs
      limb(c, -17, -40, -20, -5, 18, C("#2a2434")); limb(c, 17, -40, 20, -5, 18, C("#3a3246"));
      c.fillStyle = C("#1c1622"); rr(c, -35, -9, 32, 13, 5); c.fill(); rr(c, 3, -9, 32, 13, 5); c.fill(); c.fillStyle = C("#f6c453"); rr(c, -32, -11, 26, 4, 2); c.fill(); rr(c, 6, -11, 26, 4, 2); c.fill();
      // armor torso
      c.fillStyle = C("#2f283c"); c.strokeStyle = INK; c.lineWidth = 5; c.beginPath(); c.moveTo(-34, -100); c.quadraticCurveTo(-46, -68, -26, -36); c.lineTo(26, -36); c.quadraticCurveTo(46, -68, 34, -100); c.closePath(); c.fill(); c.stroke();
      c.fillStyle = C("#433a56"); c.beginPath(); c.moveTo(2, -98); c.quadraticCurveTo(32, -84, 26, -40); c.lineTo(26, -36); c.quadraticCurveTo(46, -68, 34, -100); c.closePath(); c.fill();
      c.fillStyle = C("#f6c453"); c.strokeStyle = INK; c.lineWidth = 3; poly(c, [[0, -88], [12, -74], [0, -58], [-12, -74]], C("#f6c453"), INK, 3); c.fillStyle = C(enr ? "#ff6a3c" : "#d6453d"); poly(c, [[0, -82], [6, -74], [0, -65], [-6, -74]], C(enr ? "#ff6a3c" : "#d6453d"));
      c.strokeStyle = C("#f6c453"); c.lineWidth = 4; c.beginPath(); c.moveTo(-26, -46); c.lineTo(26, -46); c.stroke();
      c.fillStyle = C("#3a3246"); c.strokeStyle = INK; c.lineWidth = 4.5; ell(c, -38, -94, 19, 16); c.fill(); c.stroke(); ell(c, 38, -94, 19, 16); c.fill(); c.stroke(); c.fillStyle = C("#f6c453"); ell(c, -38, -96, 8, 6); c.fill(); ell(c, 38, -96, 8, 6); c.fill();
      // head
      c.save(); c.translate(2, -120);
      c.fillStyle = C("#d8cdc4"); c.strokeStyle = INK; c.lineWidth = 4.5; ell(c, 0, 0, 23, 26); c.fill(); c.stroke();
      c.fillStyle = C(enr ? "#ff5a2a" : "#ffb347"); glow(c, -8, -2, 15, "rgba(255,140,60,.8)", 0.9); ell(c, -8, -2, 4.6, 4); c.fill(); glow(c, 8, -2, 15, "rgba(255,140,60,.8)", 0.9); ell(c, 8, -2, 4.6, 4); c.fill();
      c.fillStyle = C("#3a2a2a"); c.beginPath(); c.moveTo(-12, 11); c.quadraticCurveTo(0, 17, 12, 9); c.lineTo(10, 15); c.quadraticCurveTo(0, 21, -10, 16); c.closePath(); c.fill();
      c.fillStyle = C("#8a7a7a"); c.beginPath(); c.moveTo(-6, 22); c.lineTo(0, 34); c.lineTo(6, 22); c.closePath(); c.fill(); c.strokeStyle = INK; c.lineWidth = 2.5; c.stroke();
      // jagged crown
      c.fillStyle = C("#f6c453"); c.strokeStyle = INK; c.lineWidth = 4; c.beginPath(); c.moveTo(-26, -18); c.lineTo(-30, -48); c.lineTo(-14, -32); c.lineTo(-6, -56); c.lineTo(4, -34); c.lineTo(16, -58); c.lineTo(22, -32); c.lineTo(36, -46); c.lineTo(28, -16); c.closePath(); c.fill(); c.stroke();
      c.fillStyle = C("#d6453d"); ell(c, 2, -28, 4.5, 4.5); c.fill(); c.strokeStyle = INK; c.lineWidth = 2; c.stroke(); c.fillStyle = C(enr ? "#ffb347" : "#8fe8ff"); ell(c, -16, -28, 3.5, 3.5); c.fill(); ell(c, 20, -28, 3.5, 3.5); c.fill();
      c.restore();
      // arms + flame greatsword
      var sa = act === "meteor" ? (st === "windup" ? -2.4 - u * 0.2 : st === "act" ? -2.6 + u * 2.4 : -0.4) : act === "dash" ? (st === "windup" ? -1.4 : 0.9) : -0.5 + Math.sin(time * 2) * 0.08;
      c.save(); c.translate(36, -86); c.rotate(sa); limb(c, 0, 0, 4, 24, 17, C("#433a56")); limb(c, 4, 24, 6, 44, 15, C("#5a506e")); c.fillStyle = C("#d8cdc4"); c.strokeStyle = INK; c.lineWidth = 3; ell(c, 6, 48, 9, 9); c.fill(); c.stroke();
      c.translate(6, 48); c.rotate(-0.45);
      c.fillStyle = C("#7a5230"); c.strokeStyle = INK; c.lineWidth = 4; rr(c, -4, -8, 8, 24, 3); c.fill(); c.stroke(); c.fillStyle = C("#f6c453"); rr(c, -16, -12, 32, 8, 3); c.fill(); c.stroke();
      if (enr || st === "act") glow(c, 0, -60, 46, "rgba(255,120,50,.75)", 0.9);
      c.fillStyle = C(enr ? "#ffb347" : "#e6eef5"); c.strokeStyle = INK; c.lineWidth = 4; c.beginPath(); c.moveTo(-8, -12); c.lineTo(-7, -84); c.lineTo(0, -104); c.lineTo(7, -84); c.lineTo(8, -12); c.closePath(); c.fill(); c.stroke();
      if (enr || aura) { c.fillStyle = C("rgba(255,110,50,.75)"); c.beginPath(); c.moveTo(-11, -30); c.quadraticCurveTo(-22, -58, -6, -70); c.quadraticCurveTo(-10, -52, 0, -50); c.quadraticCurveTo(4, -78, 18, -72); c.quadraticCurveTo(6, -54, 10, -32); c.closePath(); c.fill(); }
      c.restore();
      c.save(); c.translate(-34, -86); c.rotate(0.45); limb(c, 0, 0, -4, 24, 17, C("#2f283c")); c.fillStyle = C("#d8cdc4"); c.strokeStyle = INK; c.lineWidth = 3; ell(c, -5, 29, 9, 9); c.fill(); c.stroke(); c.restore();
      if (enr) { for (var f = 0; f < 6; f++) { var fx = -40 + f * 16, fy = -50 - Math.sin(time * 6 + f) * 18; c.fillStyle = "rgba(255,120,50,.55)"; c.beginPath(); c.moveTo(fx - 8, -36); c.quadraticCurveTo(fx - 2, fy - 16, fx + 2, fy); c.quadraticCurveTo(fx + 8, fy - 10, fx + 10, -36); c.closePath(); c.fill(); } }
    }
  }

  window.CBArt = {
    INK: INK, GROUND_TOP: GROUND_TOP, GROUND_BOT: GROUND_BOT, KSTYLE: KSTYLE, build: build, drawBackground: drawBackground, drawGround: drawGround, drawForeground: drawForeground,
    drawKnight: drawKnight, drawKnightPortrait: drawKnightPortrait, drawEnemy: drawEnemy, drawTitleScene: drawTitleScene,
    drawProp: drawProp, drawPickup: drawPickup, drawProjectile: drawProjectile, drawHazard: drawHazard,
    drawShadow: drawShadow, drawSlash: drawSlash, drawParticles: drawParticles, _rr: rr, _ell: ell, _poly: poly, _limb: limb, _glow: glow, _eye: eye, _mk: mk, _rng: rng
  };
})();
