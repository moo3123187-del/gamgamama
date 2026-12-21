/* Ironwake — procedural retro textures and shared geometry helpers.
   Every surface, decal glow and enemy skin is painted in code on a small
   canvas and uploaded once as a pixel-art texture. */
(function () {
  "use strict";
  var IW = window.IW = window.IW || {};
  var T = IW.Tex = {};
  var THREE = window.THREE;

  function rng(seed) {
    var s = seed >>> 0 || 1;
    return function () { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return ((s >>> 0) / 4294967296); };
  }
  function makeCanvas(size) {
    var c = document.createElement("canvas"); c.width = c.height = size;
    return c;
  }
  function toTex(canvas) {
    var tex = new THREE.CanvasTexture(canvas);
    tex.magFilter = THREE.NearestFilter;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.anisotropy = 1;
    tex.needsUpdate = true;
    return tex;
  }
  function fill(g, c, s) { g.fillStyle = c; g.fillRect(0, 0, s, s); }
  function speck(g, s, r, n, cols, w, h) {
    for (var i = 0; i < n; i++) {
      g.fillStyle = cols[(r() * cols.length) | 0];
      g.globalAlpha = 0.25 + r() * 0.45;
      g.fillRect((r() * s) | 0, (r() * s) | 0, w || 1 + ((r() * 2) | 0), h || 1);
    }
    g.globalAlpha = 1;
  }
  function rivet(g, x, y, base, hi) {
    g.fillStyle = "rgba(0,0,0,0.55)"; g.fillRect(x - 1, y, 4, 3);
    g.fillStyle = base; g.fillRect(x, y, 2, 2);
    g.fillStyle = hi; g.fillRect(x, y, 1, 1);
  }
  function scratches(g, r, n, cols, len) {
    g.lineWidth = 1;
    for (var i = 0; i < n; i++) {
      g.strokeStyle = cols[(r() * cols.length) | 0];
      g.globalAlpha = 0.2 + r() * 0.4;
      var x = r() * 64, y = r() * 64, a = r() * Math.PI, l = 2 + r() * (len || 7);
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke();
    }
    g.globalAlpha = 1;
  }
  function cracks(g, r, n, dark, glow) {
    for (var i = 0; i < n; i++) {
      var x = r() * 64, y = r() * 64, a = r() * 6.28, l = 0;
      g.lineWidth = 1;
      for (var j = 0; j < 5; j++) {
        var nx = x + Math.cos(a) * (3 + r() * 5), ny = y + Math.sin(a) * (3 + r() * 5);
        if (glow) { g.strokeStyle = glow; g.globalAlpha = 0.9; g.beginPath(); g.moveTo(x, y); g.lineTo(nx, ny); g.stroke(); }
        g.strokeStyle = dark; g.globalAlpha = 1; g.beginPath(); g.moveTo(x, y); g.lineTo(nx, ny); g.stroke();
        x = nx; y = ny; a += (r() - 0.5) * 1.7; l++;
        if (x < 0 || x > 64 || y < 0 || y > 64) break;
      }
    }
    g.globalAlpha = 1;
  }

  var painters = {
    wallFoundry: function (g, S) {
      var r = rng(11);
      fill(g, "#4a3d33", S);
      var gr = g.createLinearGradient(0, 0, 0, S); gr.addColorStop(0, "#3a2f28"); gr.addColorStop(0.42, "#5c4a3c"); gr.addColorStop(0.72, "#4a3a30"); gr.addColorStop(1, "#2e2520");
      g.fillStyle = gr; g.fillRect(0, 0, S, S);
      // vertical plate seams and riveted strips
      for (var x = 0; x < S; x += 16) {
        g.fillStyle = "rgba(0,0,0,0.55)"; g.fillRect(x, 0, 1, S);
        g.fillStyle = "rgba(255,220,170,0.16)"; g.fillRect(x + 1, 0, 1, S);
        for (var y = 4; y < S; y += 12) rivet(g, x + 3, y, "#8f7a63", "#e2bf8c");
        for (var y2 = 4; y2 < S; y2 += 12) rivet(g, x + 11, y2, "#6e5c4b", "#b8966f");
      }
      // glowing furnace vent slits near the top
      for (var v = 0; v < 3; v++) {
        var vx = 6 + v * 20, vy = 12;
        g.fillStyle = "#120c0a"; g.fillRect(vx, vy, 12, 5);
        g.fillStyle = "#ff8a2a"; g.fillRect(vx + 1, vy + 1, 10, 3);
        g.fillStyle = "#ffd27a"; g.fillRect(vx + 2, vy + 2, 8, 1);
        g.fillStyle = "rgba(255,140,50,0.2)"; g.fillRect(vx - 2, vy - 2, 16, 9);
      }
      // heavy horizontal beam with warm highlight
      g.fillStyle = "#1b1614"; g.fillRect(0, 24, S, 8);
      g.fillStyle = "#7a6048"; g.fillRect(0, 25, S, 2);
      g.fillStyle = "#c99a5e"; g.fillRect(0, 25, S, 1);
      g.fillStyle = "rgba(0,0,0,0.55)"; g.fillRect(0, 31, S, 1);
      for (var rx = 5; rx < S; rx += 11) rivet(g, rx, 27, "#b08f6a", "#ffe0a8");
      // hazard chevrons just above the trim
      for (var hx = -8; hx < S; hx += 12) {
        g.fillStyle = "#d39a24"; g.beginPath(); g.moveTo(hx, 40); g.lineTo(hx + 6, 40); g.lineTo(hx + 12, 46); g.lineTo(hx + 6, 46); g.closePath(); g.fill();
        g.fillStyle = "#1b1917"; g.beginPath(); g.moveTo(hx + 6, 40); g.lineTo(hx + 12, 40); g.lineTo(hx + 18, 46); g.lineTo(hx + 12, 46); g.closePath(); g.fill();
      }
      // rust runnels
      for (var i = 0; i < 7; i++) {
        var px = (r() * S) | 0, py = 32 + (r() * 16) | 0, hh = 6 + r() * 20;
        var rg = g.createLinearGradient(0, py, 0, py + hh); rg.addColorStop(0, "rgba(190,92,32,0.6)"); rg.addColorStop(1, "rgba(130,60,22,0)");
        g.fillStyle = rg; g.fillRect(px, py, 1 + ((r() * 2) | 0), hh);
      }
      speck(g, S, r, 110, ["#1c1715", "#7a624c", "#a86a34", "#e0c090"], 1, 1);
      scratches(g, r, 12, ["#d0b896", "#171310"], 8);
      var lg = g.createLinearGradient(0, 48, 0, 64); lg.addColorStop(0, "rgba(0,0,0,0)"); lg.addColorStop(1, "rgba(0,0,0,0.4)");
      g.fillStyle = lg; g.fillRect(0, 48, S, 16);
    },
    wallOssuary: function (g, S) {
      var r = rng(23);
      fill(g, "#202423", S);
      var rows = 5, bh = S / rows;
      for (var row = 0; row < rows; row++) {
        var off = (row % 2) * 8;
        for (var col = -1; col < 4; col++) {
          var x = col * 16 + off + 1, y = row * bh + 1, w = 14, h = bh - 2;
          var cols = ["#7a7462", "#8a826c", "#6c6656", "#948a70", "#7c8074"];
          g.fillStyle = cols[(r() * cols.length) | 0]; g.fillRect(x, y, w, h);
          g.fillStyle = "rgba(255,240,200,0.16)"; g.fillRect(x, y, w, 1); g.fillRect(x, y, 1, h);
          g.fillStyle = "rgba(0,0,0,0.35)"; g.fillRect(x, y + h - 1, w, 1); g.fillRect(x + w - 1, y, 1, h);
          if (r() < 0.28) { g.fillStyle = "rgba(28,58,52,0.55)"; g.fillRect(x + 2, y + 2, 1 + ((r() * 3) | 0), 2 + ((r() * 6) | 0)); }
        }
      }
      // damp teal streaks and moss
      for (var i = 0; i < 10; i++) {
        var px = (r() * S) | 0, py = (r() * 30) | 0, hh = 10 + r() * 28;
        var lg = g.createLinearGradient(0, py, 0, py + hh); lg.addColorStop(0, "rgba(40,104,90,0.5)"); lg.addColorStop(1, "rgba(24,52,48,0)");
        g.fillStyle = lg; g.fillRect(px, py, 1 + ((r() * 3) | 0), hh);
      }
      // little carved sigil rings
      for (var k = 0; k < 4; k++) {
        var cx = 8 + ((k * 17) % 52), cy = 7 + ((k * 23) % 48);
        g.strokeStyle = "rgba(190,178,142,0.45)"; g.lineWidth = 1; g.beginPath(); g.arc(cx, cy, 4, 0, 6.283); g.stroke();
        g.fillStyle = "rgba(190,178,142,0.35)"; g.fillRect(cx - 1, cy - 1, 2, 2);
      }
      speck(g, S, r, 120, ["#141715", "#8b8168", "#2c5a50", "#3c372d"], 1, 2);
      scratches(g, r, 8, ["#a59b82", "#0e1110"], 6);
    },
    wallReactor: function (g, S) {
      var r = rng(37);
      fill(g, "#26282e", S);
      // large dark panels
      for (var py = 0; py < 2; py++) for (var px = 0; px < 2; px++) {
        var x = px * 32, y = py * 32;
        var lg = g.createLinearGradient(x, y, x + 32, y + 32); lg.addColorStop(0, "#464a52"); lg.addColorStop(1, "#2c2e35");
        g.fillStyle = lg; g.fillRect(x + 1, y + 1, 30, 30);
        g.fillStyle = "rgba(255,255,255,0.12)"; g.fillRect(x + 1, y + 1, 30, 1); g.fillRect(x + 1, y + 1, 1, 30);
        g.fillStyle = "rgba(0,0,0,0.55)"; g.fillRect(x + 31, y + 1, 1, 30); g.fillRect(x + 1, y + 31, 30, 1);
        rivet(g, x + 5, y + 5, "#77736d", "#c9c2b3"); rivet(g, x + 25, y + 5, "#77736d", "#c9c2b3");
        rivet(g, x + 5, y + 25, "#77736d", "#c9c2b3"); rivet(g, x + 25, y + 25, "#77736d", "#c9c2b3");
      }
      // glowing conduits
      g.fillStyle = "#0d0c0c";
      g.fillRect(31, 0, 2, 64); g.fillRect(0, 31, 64, 2);
      g.fillStyle = "#ffb23e"; g.fillRect(31, 2, 1, 14); g.fillRect(31, 37, 1, 10); g.fillRect(3, 31, 16, 1); g.fillRect(39, 31, 22, 1);
      g.fillStyle = "#ffe39a"; g.fillRect(31, 5, 1, 5); g.fillRect(10, 31, 5, 1); g.fillRect(48, 31, 6, 1);
      g.fillStyle = "rgba(255,150,40,0.20)"; g.fillRect(29, 0, 5, 64); g.fillRect(0, 29, 64, 5);
      speck(g, S, r, 90, ["#0b0b0d", "#6b6660", "#b76522", "#3e4047"], 1, 1);
      scratches(g, r, 9, ["#9b968c", "#0a0a0b"], 7);
    },
    floorFoundry: function (g, S) {
      var r = rng(51);
      fill(g, "#3b3836", S);
      // 2x2 steel tread plates
      for (var py = 0; py < 2; py++) for (var px = 0; px < 2; px++) {
        var x = px * 32, y = py * 32;
        g.fillStyle = (px + py) % 2 ? "#4a4642" : "#423e3a"; g.fillRect(x, y, 32, 32);
        g.fillStyle = "rgba(255,255,255,0.12)"; g.fillRect(x + 1, y + 1, 30, 1); g.fillRect(x + 1, y + 1, 1, 30);
        g.fillStyle = "rgba(0,0,0,0.6)"; g.fillRect(x, y + 31, 32, 1); g.fillRect(x + 31, y, 1, 32);
        for (var i = 0; i < 4; i++) for (var j = 0; j < 4; j++) {
          var tx = x + 5 + i * 6, ty = y + 5 + j * 6;
          g.fillStyle = "rgba(0,0,0,0.4)"; g.fillRect(tx + 1, ty + 2, 3, 1);
          g.fillStyle = "#7c756c"; g.fillRect(tx, ty, 3, 1); g.fillRect(tx + 1, ty - 1, 1, 3);
        }
        rivet(g, x + 3, y + 3, "#a39a8c", "#f0e2cc"); rivet(g, x + 27, y + 3, "#a39a8c", "#f0e2cc");
        rivet(g, x + 3, y + 27, "#a39a8c", "#f0e2cc"); rivet(g, x + 27, y + 27, "#a39a8c", "#f0e2cc");
        // amber corner marker
        g.fillStyle = "rgba(255,160,60,0.5)"; g.fillRect(x + 14, y + 2, 4, 2);
      }
      for (var k = 0; k < 5; k++) {
        var ox = (r() * 56) | 0, oy = (r() * 56) | 0, rad = 3 + ((r() * 7) | 0);
        var rg = g.createRadialGradient(ox, oy, 0, ox, oy, rad); rg.addColorStop(0, "rgba(170,80,28,0.55)"); rg.addColorStop(1, "rgba(120,56,22,0)");
        g.fillStyle = rg; g.fillRect(ox - rad, oy - rad, rad * 2, rad * 2);
      }
      speck(g, S, r, 120, ["#1a1816", "#7a7166", "#a86a34", "#111"], 1, 1);
    },
    floorOssuary: function (g, S) {
      var r = rng(67);
      fill(g, "#1c2424", S);
      for (var py = 0; py < 2; py++) for (var px = 0; px < 2; px++) {
        var x = px * 32, y = py * 32;
        var cols = ["#4c5a56", "#42504d", "#58645c", "#4a504a"];
        g.fillStyle = cols[(r() * cols.length) | 0]; g.fillRect(x + 1, y + 1, 30, 30);
        g.fillStyle = "rgba(210,230,220,0.10)"; g.fillRect(x + 1, y + 1, 30, 2); g.fillRect(x + 1, y + 1, 2, 30);
        g.fillStyle = "rgba(0,0,0,0.4)"; g.fillRect(x + 1, y + 29, 30, 2); g.fillRect(x + 29, y + 1, 2, 30);
        // old carved ring
        if ((px + py) % 2 === 0) { g.strokeStyle = "rgba(150,172,160,0.25)"; g.lineWidth = 1; g.beginPath(); g.arc(x + 16, y + 16, 7, 0, 6.283); g.stroke(); }
      }
      // wet teal puddles
      for (var i = 0; i < 6; i++) {
        var ox = (r() * 56) | 0, oy = (r() * 56) | 0, rad = 4 + ((r() * 6) | 0);
        var rg = g.createRadialGradient(ox, oy, 0, ox, oy, rad); rg.addColorStop(0, "rgba(36,118,102,0.45)"); rg.addColorStop(1, "rgba(24,70,64,0)");
        g.fillStyle = rg; g.fillRect(ox - rad, oy - rad, rad * 2, rad * 2);
      }
      speck(g, S, r, 110, ["#0d1212", "#63726a", "#2e6e60", "#1b2423"], 1, 1);
    },
    floorReactor: function (g, S) {
      var r = rng(83);
      fill(g, "#1e2024", S);
      for (var py = 0; py < 2; py++) for (var px = 0; px < 2; px++) {
        var x = px * 32, y = py * 32;
        g.fillStyle = (px + py) % 2 ? "#32353c" : "#2a2d33"; g.fillRect(x + 1, y + 1, 30, 30);
        g.fillStyle = "rgba(255,255,255,0.09)"; g.fillRect(x + 1, y + 1, 30, 1); g.fillRect(x + 1, y + 1, 1, 30);
        g.fillStyle = "rgba(0,0,0,0.6)"; g.fillRect(x + 1, y + 31, 30, 1); g.fillRect(x + 31, y + 1, 1, 30);
        g.strokeStyle = "rgba(255,165,55,0.42)"; g.lineWidth = 1; g.beginPath(); g.moveTo(x + 7, y + 16); g.lineTo(x + 16, y + 7); g.lineTo(x + 25, y + 16); g.lineTo(x + 16, y + 25); g.closePath(); g.stroke();
        g.fillStyle = "rgba(255,190,90,0.7)"; g.fillRect(x + 15, y + 15, 2, 2);
        rivet(g, x + 4, y + 4, "#6d6962", "#c2bbaf"); rivet(g, x + 26, y + 26, "#6d6962", "#c2bbaf");
      }
      speck(g, S, r, 80, ["#0a0a0c", "#514d48", "#b36a28"], 1, 1);
    },
    wallCryo: function (g, S) {
      var r = rng(131);
      fill(g, "#283a4c", S);
      var gr = g.createLinearGradient(0, 0, 0, S); gr.addColorStop(0, "#1c2c3e"); gr.addColorStop(0.4, "#4c6c86"); gr.addColorStop(0.72, "#34506a"); gr.addColorStop(1, "#162432");
      g.fillStyle = gr; g.fillRect(0, 0, S, S);
      // riveted vertical plates
      for (var x = 0; x < S; x += 16) {
        g.fillStyle = "rgba(0,0,0,0.5)"; g.fillRect(x, 0, 1, S);
        g.fillStyle = "rgba(200,240,255,0.22)"; g.fillRect(x + 1, 0, 1, S);
        for (var y = 5; y < S; y += 13) rivet(g, x + 3, y, "#7a9ab4", "#d6f2ff");
      }
      // frozen vent slits with cyan glow
      for (var v = 0; v < 3; v++) {
        var vx = 6 + v * 20, vy = 33;
        g.fillStyle = "#08131c"; g.fillRect(vx, vy, 12, 5);
        g.fillStyle = "#6fdcff"; g.fillRect(vx + 1, vy + 1, 10, 3);
        g.fillStyle = "#e2fbff"; g.fillRect(vx + 2, vy + 2, 8, 1);
        g.fillStyle = "rgba(110,220,255,0.18)"; g.fillRect(vx - 2, vy - 2, 16, 9);
      }
      // horizontal support beam with rime along the top edge
      g.fillStyle = "#0d1924"; g.fillRect(0, 22, S, 8);
      g.fillStyle = "#5d7e98"; g.fillRect(0, 23, S, 2);
      g.fillStyle = "#d8f4ff"; g.fillRect(0, 22, S, 1);
      for (var rx = 6; rx < S; rx += 11) rivet(g, rx, 25, "#93b3c9", "#effcff");
      // icicles hanging under the beam
      for (var ic = 2; ic < S; ic += 9) {
        var il = 3 + ((r() * 7) | 0);
        g.fillStyle = "rgba(196,238,255,0.8)"; g.beginPath(); g.moveTo(ic, 30); g.lineTo(ic + 2, 30); g.lineTo(ic + 1, 30 + il); g.closePath(); g.fill();
      }
      // frost blooms in the corners
      for (var fb = 0; fb < 8; fb++) {
        var fx2 = (r() * S) | 0, fy = (r() * S) | 0, fr = 3 + r() * 7;
        var rg = g.createRadialGradient(fx2, fy, 0, fx2, fy, fr); rg.addColorStop(0, "rgba(210,244,255,0.45)"); rg.addColorStop(1, "rgba(180,230,255,0)");
        g.fillStyle = rg; g.fillRect(fx2 - fr, fy - fr, fr * 2, fr * 2);
      }
      speck(g, S, r, 100, ["#0c1722", "#6a8ba4", "#b8e6fa", "#4a6a84"], 1, 1);
      scratches(g, r, 9, ["#d4f0ff", "#0a141d"], 7);
    },
    floorCryo: function (g, S) {
      var r = rng(149);
      fill(g, "#16222e", S);
      for (var py = 0; py < 2; py++) for (var px = 0; px < 2; px++) {
        var x = px * 32, y = py * 32;
        g.fillStyle = (px + py) % 2 ? "#2c4256" : "#263a4c"; g.fillRect(x + 1, y + 1, 30, 30);
        g.fillStyle = "rgba(214,244,255,0.14)"; g.fillRect(x + 1, y + 1, 30, 1); g.fillRect(x + 1, y + 1, 1, 30);
        g.fillStyle = "rgba(0,0,0,0.6)"; g.fillRect(x + 1, y + 31, 30, 1); g.fillRect(x + 31, y + 1, 1, 30);
        // crystal inlay
        g.strokeStyle = "rgba(120,226,255,0.55)"; g.lineWidth = 1; g.beginPath(); g.moveTo(x + 16, y + 6); g.lineTo(x + 25, y + 16); g.lineTo(x + 16, y + 26); g.lineTo(x + 7, y + 16); g.closePath(); g.stroke();
        g.fillStyle = "rgba(190,246,255,0.85)"; g.fillRect(x + 15, y + 15, 2, 2);
        rivet(g, x + 4, y + 4, "#6f93ad", "#d8f4ff"); rivet(g, x + 26, y + 26, "#6f93ad", "#d8f4ff");
      }
      // pale frost drifts
      for (var k = 0; k < 5; k++) {
        var ox = (r() * 56) | 0, oy = (r() * 56) | 0, rad = 4 + ((r() * 6) | 0);
        var rg = g.createRadialGradient(ox, oy, 0, ox, oy, rad); rg.addColorStop(0, "rgba(200,238,255,0.35)"); rg.addColorStop(1, "rgba(150,220,255,0)");
        g.fillStyle = rg; g.fillRect(ox - rad, oy - rad, rad * 2, rad * 2);
      }
      speck(g, S, r, 90, ["#08121a", "#55748c", "#a8e0f4", "#20364a"], 1, 1);
    },
    frost: function (g, S) {
      var r = rng(163);
      fill(g, "#9fe4f4", S);
      // dark water channels under cracked ice
      for (var i = 0; i < 9; i++) {
        var x = r() * S, y = r() * S, a = r() * 6.28;
        g.strokeStyle = "rgba(20,60,84,0.8)"; g.lineWidth = 1 + ((r() * 2) | 0);
        g.beginPath(); g.moveTo(x, y);
        for (var k = 0; k < 4; k++) { x += Math.cos(a) * (4 + r() * 6); y += Math.sin(a) * (4 + r() * 6); a += (r() - 0.5) * 1.8; g.lineTo(x, y); }
        g.stroke();
      }
      // bright cyan veins
      for (var v = 0; v < 6; v++) {
        var vx = r() * S, vy = r() * S;
        g.strokeStyle = "rgba(110,226,255,0.9)"; g.lineWidth = 1; g.beginPath(); g.moveTo(vx, vy);
        g.lineTo(vx + (r() - 0.5) * 16, vy + (r() - 0.5) * 16); g.stroke();
      }
      speck(g, S, r, 130, ["#ffffff", "#4a90aa", "#c8f6ff", "#1c4a62"], 1, 2);
      scratches(g, r, 8, ["#f0fdff", "#2a6a86"], 6);
    },
    hazard: function (g, S) {
      var r = rng(97);
      fill(g, "#d39a24", S);
      g.fillStyle = "#1b1917";
      for (var i = -S; i < S * 2; i += 16) {
        g.beginPath(); g.moveTo(i, 0); g.lineTo(i + 8, 0); g.lineTo(i + 8 - S, S); g.lineTo(i - S, S); g.closePath(); g.fill();
      }
      for (var k = 0; k < 28; k++) { g.fillStyle = r() < 0.5 ? "rgba(0,0,0,0.35)" : "rgba(120,80,30,0.4)"; g.fillRect((r() * S) | 0, (r() * S) | 0, 1 + ((r() * 4) | 0), 1 + ((r() * 2) | 0)); }
      speck(g, S, r, 60, ["#f5c84c", "#5a3c14", "#101010"], 1, 1);
    },
    trim: function (g, S) {
      fill(g, "#211e1c", S);
      for (var x = 0; x < S; x += 8) {
        g.fillStyle = "rgba(255,220,170,0.10)"; g.fillRect(x + 1, 0, 1, S);
        g.fillStyle = "rgba(0,0,0,0.45)"; g.fillRect(x + 5, 0, 2, S);
        g.fillStyle = "#594535"; g.fillRect(x + 2, 0, 2, S);
      }
      g.fillStyle = "#8e6a3f"; g.fillRect(0, 0, S, 3);
      g.fillStyle = "#d5ad66"; g.fillRect(0, 0, S, 1);
      g.fillStyle = "#0c0b0a"; g.fillRect(0, 9, S, 3);
      for (var rx = 4; rx < S; rx += 12) rivet(g, rx, 4, "#c39a58", "#ffe1a1");
      var gr = g.createLinearGradient(0, 12, 0, S); gr.addColorStop(0, "rgba(0,0,0,0)"); gr.addColorStop(1, "rgba(0,0,0,0.5)");
      g.fillStyle = gr; g.fillRect(0, 12, S, S - 12);
    },
    ceiling: function (g, S) {
      var r = rng(101);
      fill(g, "#1e1c1b", S);
      for (var x = 0; x < S; x += 16) {
        g.fillStyle = "#2a2725"; g.fillRect(x + 1, 0, 14, S);
        g.fillStyle = "rgba(255,255,255,0.08)"; g.fillRect(x + 1, 0, 1, S);
        g.fillStyle = "rgba(0,0,0,0.55)"; g.fillRect(x + 15, 0, 1, S);
      }
      for (var y = 0; y < S; y += 32) {
        g.fillStyle = "#3a302a"; g.fillRect(0, y, S, 5);
        g.fillStyle = "#8a6a4a"; g.fillRect(0, y, S, 1);
        g.fillStyle = "rgba(0,0,0,0.55)"; g.fillRect(0, y + 5, S, 1);
        for (var rx = 3; rx < S; rx += 9) rivet(g, rx, y + 1, "#b0906a", "#f2d2a0");
      }
      // hanging vent grilles
      for (var v = 0; v < 2; v++) {
        var vx = 10 + v * 32, vy = 12;
        g.fillStyle = "#0e0c0b"; g.fillRect(vx, vy, 14, 8);
        for (var s = 0; s < 4; s++) { g.fillStyle = "#4a3e34"; g.fillRect(vx + 1, vy + 1 + s * 2, 12, 1); }
      }
      speck(g, S, r, 60, ["#090808", "#4a403a", "#6a5036"], 1, 1);
    },
    lava: function (g, S) {
      var r = rng(113);
      fill(g, "#d64a12", S);
      // hot pools and dark cooled crust blobs
      for (var i = 0; i < 16; i++) {
        var x = r() * S, y = r() * S, rad = 4 + r() * 10;
        var rg = g.createRadialGradient(x, y, 0, x, y, rad);
        rg.addColorStop(0, "#ffe58a"); rg.addColorStop(0.35, "#ffb33c"); rg.addColorStop(0.7, "#e85e17"); rg.addColorStop(1, "rgba(180,50,10,0)");
        g.fillStyle = rg; g.beginPath(); g.arc(x, y, rad, 0, 6.283); g.fill();
      }
      for (var k = 0; k < 10; k++) {
        var cx = r() * S, cy = r() * S, rr = 3 + r() * 6;
        g.fillStyle = "rgba(72,24,12,0.8)"; g.beginPath();
        for (var a = 0; a < 7; a++) { var an = a / 7 * 6.283, rr2 = rr * (0.6 + r() * 0.6); g.lineTo(cx + Math.cos(an) * rr2, cy + Math.sin(an) * rr2); }
        g.closePath(); g.fill();
        g.strokeStyle = "rgba(255,190,80,0.6)"; g.lineWidth = 1; g.stroke();
      }
      speck(g, S, r, 60, ["#ffefb0", "#7a260c", "#ff8b24"], 1, 1);
    },
    toxic: function (g, S) {
      var r = rng(127);
      fill(g, "#176e56", S);
      for (var i = 0; i < 16; i++) {
        var x = r() * S, y = r() * S, rad = 4 + r() * 11;
        var rg = g.createRadialGradient(x, y, 0, x, y, rad);
        rg.addColorStop(0, "#c9ffa6"); rg.addColorStop(0.32, "#54e58d"); rg.addColorStop(0.7, "#1c9c78"); rg.addColorStop(1, "rgba(12,70,62,0)");
        g.fillStyle = rg; g.beginPath(); g.arc(x, y, rad, 0, 6.283); g.fill();
      }
      for (var k = 0; k < 8; k++) {
        g.strokeStyle = "rgba(6,44,42,0.55)"; g.lineWidth = 2; g.beginPath(); g.arc(r() * S, r() * S, 4 + r() * 8, r() * 6, r() * 6 + 2); g.stroke();
      }
      speck(g, S, r, 50, ["#d6ffd0", "#0a3c3a", "#8dffbe"], 1, 1);
    },
    energy: function (g, S) {
      fill(g, "#0b3038", S);
      for (var i = 0; i < 10; i++) {
        g.strokeStyle = i % 2 ? "#63f2ff" : "#d3fcff"; g.globalAlpha = 0.7; g.lineWidth = 1 + (i % 2);
        g.beginPath(); g.arc(32, 32, 3 + i * 3.2, 0, 6.283); g.stroke();
      }
      g.globalAlpha = 1; g.fillStyle = "#f4ffff"; g.beginPath(); g.arc(32, 32, 6, 0, 6.283); g.fill();
    },
    runeGlow: function (g, S) {
      fill(g, "#2c1409", S);
      g.strokeStyle = "#ff9a2e"; g.lineWidth = 3; g.strokeRect(5, 5, 54, 54);
      g.strokeStyle = "#ffd477"; g.lineWidth = 1; g.strokeRect(9, 9, 46, 46);
      g.beginPath(); g.moveTo(32, 12); g.lineTo(52, 32); g.lineTo(32, 52); g.lineTo(12, 32); g.closePath(); g.strokeStyle = "#ffb746"; g.stroke();
    },

    hideAsh: function (g, S) {
      var r = rng(201); fill(g, "#1d1716", S);
      var lg = g.createLinearGradient(0, 0, 0, S); lg.addColorStop(0, "#2c2220"); lg.addColorStop(0.5, "#1c1514"); lg.addColorStop(1, "#120d0c");
      g.fillStyle = lg; g.fillRect(0, 0, S, S);
      // charred scales
      for (var i = 0; i < 26; i++) {
        var x = (r() * S) | 0, y = (r() * S) | 0, w = 4 + ((r() * 7) | 0), h = 3 + ((r() * 5) | 0);
        g.fillStyle = r() < 0.5 ? "rgba(62,46,42,0.75)" : "rgba(10,7,6,0.7)";
        g.fillRect(x, y, w, h);
        g.fillStyle = "rgba(130,98,82,0.3)"; g.fillRect(x, y, w, 1);
      }
      // glowing magma cracks
      cracks(g, r, 12, "#0a0605", "#ff7a22");
      cracks(g, r, 6, "rgba(255,170,70,0.85)", "#ffd27a");
      speck(g, S, r, 70, ["#ff8a2a", "#ffb050", "#3a2a26"], 1, 1);
    },
    brutePlate: function (g, S) {
      var r = rng(211); fill(g, "#36363a", S);
      var lg = g.createLinearGradient(0, 0, 0, S); lg.addColorStop(0, "#4a4a50"); lg.addColorStop(0.5, "#333338"); lg.addColorStop(1, "#222226");
      g.fillStyle = lg; g.fillRect(0, 0, S, S);
      for (var y = 0; y < 64; y += 16) {
        g.fillStyle = "rgba(255,255,255,0.12)"; g.fillRect(0, y, S, 1);
        g.fillStyle = "rgba(0,0,0,0.55)"; g.fillRect(0, y + 15, S, 1);
        for (var x = 4; x < S; x += 14) rivet(g, x, y + 4, "#9a938a", "#e2d8c8");
      }
      cracks(g, r, 7, "#0d0c0c", "#ff8c2f");
      speck(g, S, r, 90, ["#19191b", "#5a5650", "#c0702e"], 1, 1);
    },
    spitterSac: function (g, S) {
      var r = rng(223); fill(g, "#4a4f2c", S);
      speck(g, S, r, 120, ["#33381e", "#646838", "#847a3c", "#2a2e18"], 2, 2);
      for (var i = 0; i < 12; i++) {
        var x = r() * S, y = r() * S, rad = 2 + r() * 4;
        g.fillStyle = "#151a0d"; g.beginPath(); g.arc(x, y, rad + 1, 0, 6.283); g.fill();
        g.fillStyle = i % 3 ? "#b9e35a" : "#ffc44d"; g.beginPath(); g.arc(x, y, rad, 0, 6.283); g.fill();
        g.fillStyle = "rgba(255,255,255,0.5)"; g.fillRect(x - 1, y - 1, 1, 1);
      }
      g.strokeStyle = "rgba(20,24,12,0.6)"; g.lineWidth = 1;
      for (var k = 0; k < 7; k++) { g.beginPath(); g.moveTo(r() * S, r() * S); g.lineTo(r() * S, r() * S); g.stroke(); }
    },
    bossIron: function (g, S) {
      var r = rng(229); fill(g, "#2a282c", S);
      var lg = g.createLinearGradient(0, 0, 0, S); lg.addColorStop(0, "#3a373c"); lg.addColorStop(0.5, "#26242a"); lg.addColorStop(1, "#1a181c");
      g.fillStyle = lg; g.fillRect(0, 0, S, S);
      for (var y = 0; y < 64; y += 21) {
        g.fillStyle = "rgba(255,235,200,0.14)"; g.fillRect(0, y, S, 1);
        g.fillStyle = "rgba(0,0,0,0.6)"; g.fillRect(0, y + 20, S, 1);
        for (var x = 7; x < S; x += 17) rivet(g, x, y + 5, "#8a8072", "#d8c8b0");
      }
      cracks(g, r, 10, "#080707", "#ff942e");
      // rune marks
      g.strokeStyle = "rgba(255,186,78,0.95)"; g.lineWidth = 2;
      g.strokeRect(7, 7, 12, 12); g.beginPath(); g.moveTo(29, 10); g.lineTo(40, 22); g.lineTo(29, 34); g.stroke();
      g.fillStyle = "rgba(255,206,102,0.9)"; g.fillRect(48, 44, 8, 2); g.fillRect(51, 41, 2, 8);
      speck(g, S, r, 80, ["#0a0a0b", "#5a534c", "#c06a24"], 1, 1);
    },
    ivory: function (g, S) {
      var r = rng(233); fill(g, "#a99b7c", S);
      var lg = g.createLinearGradient(0, 0, 0, S); lg.addColorStop(0, "#c9bd9c"); lg.addColorStop(0.55, "#a4967a"); lg.addColorStop(1, "#6f6450");
      g.fillStyle = lg; g.fillRect(0, 0, S, S);
      for (var i = 0; i < 8; i++) { g.strokeStyle = "rgba(74,62,44,0.45)"; g.lineWidth = 1; g.beginPath(); g.moveTo(0, 6 + i * 8); g.bezierCurveTo(20, 2 + i * 8, 40, 12 + i * 8, 64, 7 + i * 8); g.stroke(); }
      for (var k = 0; k < 5; k++) { var x = r() * 56, y = r() * 56; g.strokeStyle = "rgba(40,32,22,0.7)"; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 4 + r() * 6, y + (r() - 0.5) * 8); g.stroke(); }
      speck(g, S, r, 70, ["#6f6450", "#e2d8ba", "#4a4030"], 1, 2);
    },
    gunMetal: function (g, S) {
      var r = rng(241); fill(g, "#2e3138", S);
      var lg = g.createLinearGradient(0, 0, 0, 64); lg.addColorStop(0, "#4e535d"); lg.addColorStop(0.5, "#2b2d33"); lg.addColorStop(1, "#1c1e22");
      g.fillStyle = lg; g.fillRect(0, 0, S, S);
      g.fillStyle = "rgba(255,255,255,0.13)"; g.fillRect(0, 0, S, 2);
      for (var x = 0; x < S; x += 8) { g.fillStyle = "rgba(0,0,0,0.22)"; g.fillRect(x, 0, 1, S); }
      speck(g, S, r, 70, ["#14151a", "#8a8f99", "#61656f"], 1, 1);
      scratches(g, r, 7, ["#b9bec8", "#07080a"], 8);
    },
    brass: function (g, S) {
      var r = rng(251); fill(g, "#9a6a2c", S);
      var lg = g.createLinearGradient(0, 0, S, S); lg.addColorStop(0, "#d8a44e"); lg.addColorStop(0.5, "#a47635"); lg.addColorStop(1, "#6d4b20");
      g.fillStyle = lg; g.fillRect(0, 0, S, S);
      for (var y = 0; y < S; y += 4) { g.fillStyle = "rgba(255,235,180,0.12)"; g.fillRect(0, y, S, 1); }
      speck(g, S, r, 40, ["#4a3318", "#ffe6a6"], 1, 1);
    },
    grip: function (g, S) {
      var r = rng(257); fill(g, "#2a211c", S);
      for (var y = 0; y < S; y += 6) { g.fillStyle = "rgba(0,0,0,0.4)"; g.fillRect(0, y, S, 2); g.fillStyle = "rgba(255,220,180,0.08)"; g.fillRect(0, y + 2, S, 1); }
      speck(g, S, r, 60, ["#17110e", "#5b4435"], 1, 1);
    },
    glow: function (g, S) {
      g.clearRect(0, 0, S, S);
      var rg = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
      rg.addColorStop(0, "rgba(255,255,255,1)"); rg.addColorStop(0.32, "rgba(255,255,255,0.55)"); rg.addColorStop(0.68, "rgba(255,255,255,0.14)"); rg.addColorStop(1, "rgba(255,255,255,0)");
      g.fillStyle = rg; g.fillRect(0, 0, S, S);
    }
  };

  var cache = {};
  T.get = function (name) {
    if (cache[name]) return cache[name];
    var c = makeCanvas(name === "glow" ? 64 : 64);
    var g = c.getContext("2d");
    (painters[name] || painters.wallFoundry)(g, 64);
    var tex = toTex(c);
    if (name === "glow") { tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping; }
    cache[name] = tex;
    return tex;
  };
  T.warm = function () {
    for (var k in painters) if (k !== "glow") T.get(k);
  };
  T.rng = rng;

  /* Software-GL tier: real GPUs get full PBR materials. When the browser
     renders WebGL on the CPU (SwiftShader / llvmpipe), lit PBR fragments cost
     far more than the whole scene. The same materials then use unlit basic
     shading with the texture, tint and emissive glow folded into the colour.
     A tiny emissive shim keeps hit flashes and pulsing cores working. */
  T.software = false;
  T._shimMat = function (m, opts) {
    opts = opts || {};
    var base = new THREE.Color(opts.color != null ? opts.color : 0xffffff);
    var em = new THREE.Color(opts.emissive != null ? opts.emissive : 0x000000);
    var ei = opts.emissiveIntensity != null ? opts.emissiveIntensity : 1;
    var hasEmMap = !!opts.emissiveMap;
    m._liteBase = base;
    m._liteEm = em;
    m._liteEi = ei;
    m._liteHasEmMap = hasEmMap;
    m._liteSync = function () {
      var k = Math.max(0, Math.min(1, (m._liteEi || 0) * (m._liteHasEmMap ? 0.55 : 0.36)));
      m.color.copy(m._liteBase).lerp(m._liteEm, k);
    };
    Object.defineProperty(m, 'emissiveIntensity', {
      configurable: true,
      get: function () { return m._liteEi; },
      set: function (v) { m._liteEi = +v || 0; m._liteSync(); }
    });
    m._liteSync();
    return m;
  };
  /* Never assign .emissive on a Basic material: three.js treats any material
     with .emissive as lit and looks up emissive uniforms that basic shaders
     do not have. Route every dynamic glow change through these helpers. */
  T.setEmissive = function (m, hex) {
    if (!m) return;
    if (m._liteBase) { m._liteEm.setHex(hex); m._liteSync(); }
    else if (m.emissive) m.emissive.setHex(hex);
  };
  T.getEmissive = function (m) {
    if (!m) return 0;
    if (m._liteBase) return m._liteEm.getHex();
    return m.emissive ? m.emissive.getHex() : 0;
  };
  T.syncEmissive = function (m) { if (m && m._liteSync) m._liteSync(); };
  T.std = function (o) {
    o = o || {};
    if (!T.software) return new THREE.MeshStandardMaterial(o);
    var m = new THREE.MeshBasicMaterial({
      color: 0xffffff, map: o.map || null, vertexColors: !!o.vertexColors,
      side: o.side != null ? o.side : THREE.FrontSide,
      transparent: !!o.transparent, opacity: o.opacity != null ? o.opacity : 1,
      depthWrite: o.depthWrite !== false, depthTest: o.depthTest !== false,
      fog: o.fog !== false, toneMapped: o.toneMapped !== false,
      blending: o.blending != null ? o.blending : THREE.NormalBlending
    });
    return T._shimMat(m, o);
  };
  T.cloneMat = function (m) {
    if (!m) return m;
    if (!m._liteBase) return m.clone();
    var c = m.clone();
    c._liteBase = m._liteBase.clone();
    c._liteEm = m._liteEm.clone();
    c._liteEi = m._liteEi;
    c._liteHasEmMap = m._liteHasEmMap;
    c._liteSync = function () {
      var k = Math.max(0, Math.min(1, (c._liteEi || 0) * (c._liteHasEmMap ? 0.55 : 0.36)));
      c.color.copy(c._liteBase).lerp(c._liteEm, k);
    };
    Object.defineProperty(c, 'emissiveIntensity', {
      configurable: true,
      get: function () { return c._liteEi; },
      set: function (v) { c._liteEi = +v || 0; c._liteSync(); }
    });
    c._liteSync();
    return c;
  };

  /* Merge static direct-child meshes of each Group by material. Keeps the
     articulated rig (groups) intact while cutting draw calls on CPU WebGL. */
  T.mergeRigid = function (root, skip) {
    var merged = [];
    if (!root || !root.traverse) return merged;
    var groups = [];
    root.traverse(function (o) { if (o.isGroup || o === root) groups.push(o); });
    for (var gi = 0; gi < groups.length; gi++) {
      var grp = groups[gi], kids = grp.children.slice(), buckets = [], mats = [];
      for (var ki = 0; ki < kids.length; ki++) {
        var kid = kids[ki];
        if (!kid.isMesh || kid.isInstancedMesh || kid.isSkinnedMesh || kid.children.length) continue;
        if (skip && skip.indexOf(kid) !== -1) continue;
        if (!kid.visible) continue;
        var mat = kid.material;
        if (!mat || Array.isArray(mat) || mat.transparent) continue;
        kid.updateMatrix();
        if (kid.matrix.determinant() < 0) continue;
        var bi = mats.indexOf(mat);
        if (bi === -1) { mats.push(mat); buckets.push([kid]); } else buckets[bi].push(kid);
      }
      for (var b = 0; b < buckets.length; b++) {
        var list = buckets[b];
        if (list.length < 2) continue;
        var pos = [], nor = [], uv = [], total = 0, ok = true;
        for (var j = 0; j < list.length; j++) {
          var src = list[j].geometry;
          if (!src || !src.getAttribute("position")) { ok = false; break; }
          var g = src.index ? src.toNonIndexed() : src.clone();
          g.applyMatrix4(list[j].matrix);
          var pa = g.getAttribute("position"), na = g.getAttribute("normal"), ua = g.getAttribute("uv");
          if (!na) { g.computeVertexNormals(); na = g.getAttribute("normal"); }
          for (var q = 0; q < pa.count; q++) {
            pos.push(pa.getX(q), pa.getY(q), pa.getZ(q));
            nor.push(na.getX(q), na.getY(q), na.getZ(q));
            if (ua) uv.push(ua.getX(q), ua.getY(q)); else uv.push(0, 0);
          }
          total += pa.count;
          g.dispose();
        }
        if (!ok || !total) continue;
        var out = new THREE.BufferGeometry();
        out.setAttribute("position", new THREE.BufferAttribute(new Float32Array(pos), 3));
        out.setAttribute("normal", new THREE.BufferAttribute(new Float32Array(nor), 3));
        out.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(uv), 2));
        out.computeBoundingSphere();
        var mesh = new THREE.Mesh(out, mats[b]);
        mesh.name = "merged";
        grp.add(mesh);
        for (var r = 0; r < list.length; r++) grp.remove(list[r]);
        merged.push(out);
      }
    }
    return merged;
  };

  /* Shared material factory. Avoids creating the same material twice. */
  var mats = {};
  var matDefs = {
    wallFoundry: { map: "wallFoundry", roughness: 0.82, metalness: 0.32 },
    wallOssuary: { map: "wallOssuary", roughness: 0.9, metalness: 0.08 },
    wallReactor: { map: "wallReactor", roughness: 0.62, metalness: 0.5 },
    floorFoundry: { map: "floorFoundry", roughness: 0.78, metalness: 0.42 },
    floorOssuary: { map: "floorOssuary", roughness: 0.84, metalness: 0.12 },
    floorReactor: { map: "floorReactor", roughness: 0.64, metalness: 0.46 },
    wallCryo: { map: "wallCryo", roughness: 0.58, metalness: 0.42 },
    floorCryo: { map: "floorCryo", roughness: 0.5, metalness: 0.48 },
    frost: { map: "frost", roughness: 0.32, metalness: 0.08, emissive: 0x2ad0ff, emissiveIntensity: 0.8 },
    hazard: { map: "hazard", roughness: 0.8, metalness: 0.18 },
    trim: { map: "trim", roughness: 0.7, metalness: 0.5 },
    ceiling: { map: "ceiling", roughness: 0.95, metalness: 0.2 },
    lava: { map: "lava", roughness: 0.45, metalness: 0.05, emissive: 0xff5a12, emissiveIntensity: 1.35 },
    toxic: { map: "toxic", roughness: 0.35, metalness: 0.05, emissive: 0x1f9a68, emissiveIntensity: 0.85 },
    energy: { map: "energy", roughness: 0.3, metalness: 0.1, emissive: 0x68eaff, emissiveIntensity: 1.3 },
    runeGlow: { map: "runeGlow", roughness: 0.5, metalness: 0.3, emissive: 0xff8b2b, emissiveIntensity: 1.5 },
    hideAsh: { map: "hideAsh", roughness: 0.88, metalness: 0.05 },
    brutePlate: { map: "brutePlate", roughness: 0.62, metalness: 0.55 },
    spitterSac: { map: "spitterSac", roughness: 0.7, metalness: 0.0 },
    bossIron: { map: "bossIron", roughness: 0.55, metalness: 0.6 },
    ivory: { map: "ivory", roughness: 0.78, metalness: 0.04 },
    gunMetal: { map: "gunMetal", roughness: 0.42, metalness: 0.72 },
    brass: { map: "brass", roughness: 0.4, metalness: 0.8 },
    grip: { map: "grip", roughness: 0.8, metalness: 0.1 }
  };
  T.mat = function (key, tweaks) {
    if (mats[key] && !tweaks) return mats[key];
    var d = matDefs[key] || { color: key };
    var o = {};
    for (var k in d) if (Object.prototype.hasOwnProperty.call(d, k)) o[k] = d[k];
    if (o.map) o.map = T.get(o.map);
    if (tweaks) for (var j in tweaks) o[j] = tweaks[j];
    var m = T.std(o);
    if (o.map) m.map.needsUpdate = true;
    if (!tweaks) mats[key] = m;
    return m;
  };
  T.sprite = function (color, scale, opacity) {
    var m = new THREE.SpriteMaterial({ map: T.get("glow"), color: color, transparent: true, opacity: opacity == null ? 0.9 : opacity, depthWrite: false, blending: THREE.AdditiveBlending });
    var s = new THREE.Sprite(m); s.scale.setScalar(scale || 1);
    return s;
  };
  T.disposeMat = function (m) {
    if (!m) return;
    if (Array.isArray(m)) { for (var i = 0; i < m.length; i++) m[i].dispose(); return; }
    m.dispose();
  };
})();
