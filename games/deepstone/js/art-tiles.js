/* Deepstone — detailed procedural tile textures (16x16, 4 variants each).
   Every tile is painted in code with layered shading, highlights and grain. */
import { T } from "./data.js?v=7";

const mk = (w, h) => { const c = document.createElement("canvas"); c.width = w; c.height = h; return c; };

function mulberry(a) {
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function variants(seed, fn) {
  const out = [];
  for (let v = 0; v < 4; v++) {
    const c = mk(16, 16), x = c.getContext("2d");
    const r = mulberry(seed + v * 977);
    fn(x, r, v, c);
    out.push(c);
  }
  return out;
}
function fillNoise(ctx, r, base, dark, light, n = 46) {
  ctx.fillStyle = base; ctx.fillRect(0, 0, 16, 16);
  for (let i = 0; i < n; i++) {
    const x = (r() * 16) | 0, y = (r() * 16) | 0;
    ctx.fillStyle = r() < 0.5 ? dark : light;
    ctx.globalAlpha = 0.18 + r() * 0.42;
    ctx.fillRect(x, y, 1, 1);
  }
  ctx.globalAlpha = 1;
}
function bevel(ctx, up = "rgba(255,255,255,.10)", down = "rgba(0,0,0,.26)") {
  ctx.fillStyle = up; ctx.fillRect(0, 0, 16, 1); ctx.fillRect(0, 0, 1, 16);
  ctx.fillStyle = down; ctx.fillRect(0, 15, 16, 1); ctx.fillRect(15, 0, 1, 16);
}
function blob(ctx, x, y, rad, inner, outer) {
  const g = ctx.createRadialGradient(x - rad * 0.35, y - rad * 0.35, rad * 0.15, x, y, rad);
  g.addColorStop(0, inner); g.addColorStop(1, outer);
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(x, y, rad, 0, 7); ctx.fill();
}
function px(ctx, x, y, w, h, col) { ctx.fillStyle = col; ctx.fillRect(x, y, w, h); }
function pebble(ctx, x, y, w, h, base, hi, lo) {
  ctx.fillStyle = lo; ctx.beginPath(); ctx.ellipse(x + 0.5, y + 0.7, w, h, 0, 0, 7); ctx.fill();
  ctx.fillStyle = base; ctx.beginPath(); ctx.ellipse(x, y, w, h, 0, 0, 7); ctx.fill();
  ctx.fillStyle = hi; ctx.fillRect(Math.round(x - w * 0.4), Math.round(y - h * 0.5), Math.max(1, Math.round(w * 0.6)), 1);
}
function crack(ctx, pts, col, w = 1) {
  ctx.strokeStyle = col; ctx.lineWidth = w; ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]);
  ctx.stroke();
}

function dirtBase(c, r, n = 34) {
  fillNoise(c, r, "#6f4a2c", "#52351c", "#875d36", n);
  pebble(c, 3 + r() * 3, 6 + r() * 4, 1.6, 1.1, "#8a6a48", "#a88a62", "#4a321c");
  pebble(c, 10 + r() * 3, 10 + r() * 3, 1.4, 1, "#7a5a3c", "#9a7c56", "#452e1a");
  if (r() < 0.6) crack(c, [4, 12, 7, 13, 9, 15], "rgba(60,38,20,.55)");
}

function oreTile(seed, col, hi, lo, gem) {
  return variants(seed, (c, r) => {
    fillNoise(c, r, "#747b87", "#5f6672", "#8b929e", 30);
    crack(c, [2, 3, 6, 6, 5, 10], "rgba(46,52,62,.5)");
    crack(c, [11, 9, 13, 12], "rgba(46,52,62,.45)");
    for (let i = 0; i < 4; i++) {
      const x = 2.5 + r() * 10, y = 2.5 + r() * 10, rad = 1.5 + r() * 1.6;
      blob(c, x, y, rad + 1.4, hi, "rgba(0,0,0,0)");
      c.fillStyle = lo; c.beginPath(); c.arc(x + 0.4, y + 0.5, rad, 0, 7); c.fill();
      c.fillStyle = col; c.beginPath(); c.arc(x, y, rad, 0, 7); c.fill();
      c.fillStyle = hi; c.beginPath(); c.arc(x - rad * 0.35, y - rad * 0.35, rad * 0.42, 0, 7); c.fill();
      if (gem) { px(c, Math.round(x), Math.round(y - rad - 1), 1, 1, "#ffffff"); }
    }
    bevel(c);
  });
}

export function buildTiles2() {
  const tex = {};

  tex[T.DIRT] = variants(11, (c, r) => { dirtBase(c, r); bevel(c); });

  tex[T.GRASS] = variants(21, (c, r) => {
    dirtBase(c, r, 26);
    // layered grass cap with a jagged overhang
    const lip = [];
    for (let x = 0; x < 16; x++) lip.push(4 + (r() < 0.38 ? 1 : 0) + (r() < 0.14 ? 1 : 0));
    for (let x = 0; x < 16; x++) {
      const h = lip[x];
      px(c, x, 0, 1, h, "#2f6a33");
      px(c, x, 0, 1, 2, "#4a9446");
      px(c, x, 0, 1, 1, "#6cba5c");
      if (r() < 0.5) px(c, x, 2, 1, 1, "#3f8a3e");
      px(c, x, h, 1, 1, "#245228");
    }
    for (let i = 0; i < 5; i++) {
      const x = (r() * 15) | 0;
      px(c, x, 0, 1, 1 + ((r() * 2) | 0), "#7fce6a");
    }
    if (r() < 0.22) { px(c, 4 + ((r() * 8) | 0), 1, 1, 1, "#ffe9a8"); px(c, 5 + ((r() * 8) | 0), 2, 1, 1, "#ffd0e0"); }
    bevel(c, "rgba(255,255,255,.08)", "rgba(0,0,0,.24)");
  });

  tex[T.STONE] = variants(31, (c, r) => {
    fillNoise(c, r, "#767d89", "#616874", "#8d94a0", 40);
    // chiselled blocks
    crack(c, [0, 5 + ((r() * 2) | 0), 6, 6, 9, 5, 16, 6], "rgba(48,54,64,.5)");
    crack(c, [7, 6, 7, 11, 6, 16], "rgba(48,54,64,.45)");
    crack(c, [2, 11, 5, 13, 4, 16], "rgba(48,54,64,.4)");
    px(c, 1, 1, 5, 1, "rgba(255,255,255,.12)");
    px(c, 9, 7, 4, 1, "rgba(255,255,255,.09)");
    if (r() < 0.4) {
      c.fillStyle = "rgba(74,128,74,.5)";
      c.beginPath(); c.arc(12, 13, 2.2, 0, 7); c.fill();
      c.beginPath(); c.arc(10, 14, 1.6, 0, 7); c.fill();
      px(c, 11, 12, 1, 1, "#7fc27a");
    }
    bevel(c);
  });

  tex[T.DEEP] = variants(41, (c, r) => {
    fillNoise(c, r, "#474e60", "#373d4d", "#5b6276", 38);
    px(c, 0, 4, 16, 1, "rgba(24,28,38,.55)");
    px(c, 0, 11, 16, 1, "rgba(24,28,38,.45)");
    px(c, 0, 5, 16, 1, "rgba(120,132,160,.14)");
    crack(c, [2, 12, 6, 9, 8, 4, 11, 2], "rgba(150,110,210,.55)");
    crack(c, [12, 13, 11, 9, 14, 7], "rgba(24,28,38,.8)");
    px(c, 8, 4, 1, 1, "#c9a8ff");
    px(c, 3, 12, 1, 1, "#a888e8");
    bevel(c, "rgba(255,255,255,.07)", "rgba(0,0,0,.3)");
  });

  tex[T.SAND] = variants(51, (c, r) => {
    fillNoise(c, r, "#d9bd7c", "#c2a35f", "#efdba4", 54);
    c.strokeStyle = "rgba(170,138,80,.55)"; c.lineWidth = 1;
    for (let i = 0; i < 3; i++) {
      const y = 3 + i * 5 + r() * 2;
      c.beginPath(); c.moveTo(0, y); c.quadraticCurveTo(5, y - 2, 9, y); c.quadraticCurveTo(13, y + 2, 16, y); c.stroke();
    }
    px(c, 2 + ((r() * 10) | 0), 2 + ((r() * 10) | 0), 1, 1, "#fff0c0");
    bevel(c, "rgba(255,255,255,.16)", "rgba(120,90,40,.22)");
  });

  tex[T.SANDSTONE] = variants(61, (c, r) => {
    fillNoise(c, r, "#c2a361", "#a8874c", "#d8be82", 30);
    px(c, 0, 4, 16, 1, "rgba(120,92,48,.5)");
    px(c, 0, 5, 16, 1, "rgba(255,240,200,.18)");
    px(c, 0, 11, 16, 1, "rgba(120,92,48,.45)");
    px(c, 0, 12, 16, 1, "rgba(255,240,200,.14)");
    for (let i = 0; i < 4; i++) px(c, 2 + ((r() * 12) | 0), 1 + ((r() * 2) | 0) + (r() < 0.5 ? 0 : 7), 1, 1, "rgba(110,84,44,.6)");
    bevel(c);
  });

  tex[T.SNOW] = variants(71, (c, r) => {
    fillNoise(c, r, "#e9f2fc", "#c9dcf0", "#ffffff", 56);
    c.fillStyle = "rgba(176,204,232,.5)";
    c.beginPath(); c.ellipse(4 + r() * 3, 10 + r() * 3, 3, 1.4, 0, 0, 7); c.fill();
    c.beginPath(); c.ellipse(10 + r() * 3, 5 + r() * 3, 2.4, 1.2, 0, 0, 7); c.fill();
    px(c, 2 + ((r() * 12) | 0), 2 + ((r() * 12) | 0), 1, 1, "#ffffff");
    bevel(c, "rgba(255,255,255,.5)", "rgba(120,150,190,.3)");
  });

  tex[T.ICE] = variants(81, (c, r) => {
    fillNoise(c, r, "#a6d5e8", "#86bdd6", "#d6f2ff", 34);
    crack(c, [2, 3, 8, 8, 6, 14], "rgba(255,255,255,.8)");
    crack(c, [8, 8, 13, 5, 15, 6], "rgba(255,255,255,.55)");
    crack(c, [8, 8, 11, 13], "rgba(70,140,170,.45)");
    px(c, 3, 3, 2, 1, "rgba(255,255,255,.85)");
    px(c, 12, 11, 1, 2, "rgba(255,255,255,.6)");
    bevel(c, "rgba(255,255,255,.4)", "rgba(20,80,110,.3)");
  });

  tex[T.WOOD] = variants(91, (c, r) => {
    px(c, 0, 0, 16, 16, "#6f4a2b");
    for (let x = 0; x < 16; x++) {
      const k = (x * 7 + ((r() * 3) | 0)) % 5;
      px(c, x, 0, 1, 16, k === 0 ? "#54361d" : k === 2 ? "#835a37" : k === 4 ? "#7a5231" : "#6b4729");
    }
    px(c, 0, 0, 1, 16, "rgba(255,220,170,.18)");
    px(c, 15, 0, 1, 16, "rgba(0,0,0,.28)");
    // knots
    const ky = 3 + ((r() * 9) | 0);
    c.fillStyle = "#4a2f18"; c.beginPath(); c.ellipse(5 + r() * 6, ky, 2, 1.4, 0, 0, 7); c.fill();
    c.fillStyle = "#8a623c"; c.beginPath(); c.ellipse(5 + r() * 5, ky, 1, 0.6, 0, 0, 7); c.fill();
    px(c, 0, 5, 16, 1, "rgba(40,24,10,.35)");
    px(c, 0, 12, 16, 1, "rgba(40,24,10,.3)");
    bevel(c, "rgba(255,255,255,.06)", "rgba(0,0,0,.28)");
  });

  tex[T.LEAVES] = variants(101, (c, r) => {
    c.clearRect(0, 0, 16, 16);
    const cols = ["#2c6232", "#3a7a3e", "#4a924a", "#5aa457", "#6fb85e"];
    for (let i = 0; i < 22; i++) {
      const x = r() * 16, y = r() * 16, rad = 1.8 + r() * 2.4;
      c.fillStyle = cols[(r() * cols.length) | 0];
      c.beginPath(); c.ellipse(x, y, rad, rad * 0.72, r() * 3, 0, 7); c.fill();
    }
    for (let i = 0; i < 9; i++) {
      const x = r() * 15, y = r() * 15;
      c.fillStyle = "rgba(160,225,130,.55)";
      c.beginPath(); c.ellipse(x, y, 1.5, 0.9, -0.5, 0, 7); c.fill();
    }
    for (let i = 0; i < 5; i++) {
      c.fillStyle = "rgba(16,40,20,.45)";
      c.beginPath(); c.ellipse(r() * 16, r() * 16, 1.6, 1, 0.4, 0, 7); c.fill();
    }
  });

  tex[T.PLANKS] = variants(111, (c, r) => {
    px(c, 0, 0, 16, 16, "#a1784a");
    for (let y = 0; y < 16; y += 5) {
      px(c, 0, y, 16, 1, "#6f4c28");
      px(c, 0, y + 1, 16, 1, "rgba(255,235,200,.18)");
      px(c, 0, y + 4, 16, 1, "rgba(70,44,20,.3)");
    }
    for (let i = 0; i < 22; i++) {
      px(c, (r() * 15) | 0, (r() * 16) | 0, 2 + ((r() * 3) | 0), 1, r() < 0.5 ? "rgba(90,60,30,.45)" : "rgba(210,170,120,.32)");
    }
    for (const [x, y] of [[3, 2], [12, 2], [3, 7], [12, 7], [3, 12], [12, 12]]) px(c, x, y, 1, 1, "#3d2a16");
    bevel(c);
  });

  tex[T.BRICK] = variants(121, (c, r) => {
    fillNoise(c, r, "#6b707c", "#585d68", "#80868f", 24);
    px(c, 0, 7, 16, 1, "rgba(34,38,46,.8)");
    px(c, 0, 15, 16, 1, "rgba(34,38,46,.8)");
    px(c, 7, 0, 1, 8, "rgba(34,38,46,.8)");
    px(c, 3, 8, 1, 8, "rgba(34,38,46,.8)");
    px(c, 1, 1, 5, 1, "rgba(255,255,255,.13)");
    px(c, 9, 9, 5, 1, "rgba(255,255,255,.11)");
    px(c, 5, 9, 4, 1, "rgba(0,0,0,.18)");
    if (r() < 0.35) { c.fillStyle = "rgba(72,120,74,.5)"; c.beginPath(); c.arc(11, 5, 2, 0, 7); c.fill(); px(c, 10, 4, 1, 1, "#86c47e"); }
    bevel(c);
  });

  tex[T.GLASS] = variants(131, (c, r) => {
    c.clearRect(0, 0, 16, 16);
    c.fillStyle = "rgba(150,215,235,.22)"; c.fillRect(1, 1, 14, 14);
    c.fillStyle = "rgba(210,245,255,.16)"; c.fillRect(2, 2, 5, 12);
    c.strokeStyle = "rgba(196,240,250,.85)"; c.lineWidth = 1; c.strokeRect(0.5, 0.5, 15, 15);
    c.strokeStyle = "rgba(255,255,255,.6)"; c.beginPath(); c.moveTo(3, 12); c.lineTo(11, 3); c.stroke();
    c.strokeStyle = "rgba(255,255,255,.3)"; c.beginPath(); c.moveTo(6, 13); c.lineTo(13, 5); c.stroke();
    px(c, 12, 11, 1, 1, "#ffffff");
    if (r() < 0.5) px(c, 4, 4, 1, 1, "rgba(255,255,255,.7)");
  });

  tex[T.TORCH] = variants(141, (c) => {
    c.clearRect(0, 0, 16, 16);
    // wall bracket
    px(c, 7, 9, 2, 7, "#5b3a20");
    px(c, 7, 9, 1, 7, "#8c5f35");
    px(c, 6, 12, 4, 1, "#3d3a3a");
    px(c, 6, 12, 4, 1, "rgba(255,255,255,.12)");
    px(c, 6, 8, 4, 2, "#4a3020");
    blob(c, 8, 5, 5, "rgba(255,214,130,.55)", "rgba(255,120,30,0)");
    c.fillStyle = "#ff9a3c"; c.beginPath(); c.ellipse(8, 5, 2.6, 3.8, 0, 0, 7); c.fill();
    c.fillStyle = "#ffe9a8"; c.beginPath(); c.ellipse(8, 5.6, 1.3, 2.2, 0, 0, 7); c.fill();
    px(c, 8, 1, 1, 2, "#ffd27a");
  });

  tex[T.BENCH] = variants(151, (c) => {
    c.clearRect(0, 0, 16, 16);
    // legs
    px(c, 2, 9, 2, 7, "#5b3d22"); px(c, 12, 9, 2, 7, "#5b3d22");
    px(c, 2, 9, 1, 7, "#7a5430"); px(c, 12, 9, 1, 7, "#7a5430");
    // top
    px(c, 0, 6, 16, 4, "#a87c48");
    px(c, 0, 6, 16, 1, "#d0a56c");
    px(c, 0, 9, 16, 1, "#6f4c28");
    px(c, 1, 7, 14, 1, "rgba(90,60,30,.35)");
    // saw
    c.strokeStyle = "#c8d2dc"; c.lineWidth = 1.2;
    c.beginPath(); c.moveTo(3, 6); c.lineTo(7, 2); c.stroke();
    px(c, 2, 5, 3, 1, "#8a6b42");
    // hammer
    px(c, 10, 2, 1, 4, "#8a623c");
    px(c, 9, 1, 4, 2, "#9aa4b0");
    px(c, 9, 1, 4, 1, "#c8d2dc");
    // blueprint
    px(c, 12, 5, 3, 2, "#d8e6f0");
    px(c, 13, 5, 1, 1, "#5a8ab0");
    bevel(c, "rgba(255,255,255,.08)", "rgba(0,0,0,.2)");
  });

  tex[T.FURNACE] = variants(161, (c) => {
    px(c, 0, 0, 16, 16, "#5f6570");
    px(c, 1, 1, 14, 14, "#6f7580");
    px(c, 1, 1, 14, 1, "#8a909c");
    px(c, 1, 1, 1, 14, "#828894");
    px(c, 14, 1, 1, 14, "#4c515c");
    px(c, 1, 14, 14, 1, "#4c515c");
    // chimney
    px(c, 10, 1, 4, 4, "#565b66");
    px(c, 10, 1, 4, 1, "#7a808c");
    px(c, 11, 2, 2, 2, "#2a2e36");
    // firebox arch
    px(c, 3, 6, 10, 9, "#2c3038");
    px(c, 4, 5, 8, 1, "#2c3038");
    px(c, 4, 5, 8, 1, "#3d424c");
    blob(c, 8, 12, 6, "rgba(255,190,90,.75)", "rgba(200,60,10,0)");
    px(c, 5, 11, 6, 4, "#ff8f3a");
    px(c, 6, 12, 4, 2, "#ffd884");
    px(c, 6, 9, 1, 2, "#ffb054"); px(c, 9, 8, 1, 3, "#ffb054");
    // grate bars
    px(c, 5, 10, 1, 5, "#1c1f26"); px(c, 8, 10, 1, 5, "#1c1f26"); px(c, 11, 10, 1, 5, "#1c1f26");
    // soot
    px(c, 4, 4, 3, 1, "rgba(20,20,24,.45)");
    bevel(c);
  });

  tex[T.ANVIL] = variants(171, (c) => {
    c.clearRect(0, 0, 16, 16);
    px(c, 2, 13, 12, 2, "#3f444e");
    px(c, 2, 13, 12, 1, "#5a606c");
    px(c, 5, 8, 6, 6, "#525966");
    px(c, 5, 8, 2, 6, "#6b7382");
    px(c, 1, 6, 14, 3, "#6b7382");
    px(c, 1, 6, 14, 1, "#a4adba");
    px(c, 10, 4, 5, 3, "#5d6572");
    px(c, 10, 4, 5, 1, "#8a93a0");
    px(c, 2, 8, 12, 1, "#3a404a");
    px(c, 6, 14, 4, 1, "#2c3038");
    px(c, 3, 6, 2, 1, "#e8f0f8");
  });

  tex[T.CHEST] = variants(181, (c) => {
    c.clearRect(0, 0, 16, 16);
    // body
    px(c, 1, 6, 14, 9, "#6b431f");
    px(c, 2, 7, 12, 7, "#8f5c2b");
    px(c, 2, 7, 12, 1, "#b07a40");
    for (let y = 9; y < 14; y += 2) px(c, 2, y, 12, 1, "rgba(70,40,16,.35)");
    // lid
    px(c, 1, 2, 14, 5, "#7a4c22");
    px(c, 2, 2, 12, 4, "#a97037");
    px(c, 2, 2, 12, 1, "#d09a58");
    px(c, 2, 5, 12, 1, "#5c3a18");
    // iron bands
    px(c, 3, 2, 2, 13, "#4e5560"); px(c, 3, 2, 1, 13, "#7a8492");
    px(c, 11, 2, 2, 13, "#4e5560"); px(c, 11, 2, 1, 13, "#7a8492");
    for (const y of [3, 8, 12]) { px(c, 3, y, 1, 1, "#c8d2dc"); px(c, 12, y, 1, 1, "#c8d2dc"); }
    // lock
    px(c, 7, 6, 2, 3, "#f0c24a");
    px(c, 7, 6, 2, 1, "#fff0a8");
    px(c, 7, 8, 1, 1, "#3a2410");
    bevel(c, "rgba(255,255,255,.08)", "rgba(0,0,0,.25)");
  });

  tex[T.LADDER] = variants(191, (c) => {
    c.clearRect(0, 0, 16, 16);
    px(c, 3, 0, 2, 16, "#b98d4f"); px(c, 3, 0, 1, 16, "#dcb272");
    px(c, 11, 0, 2, 16, "#a87c42"); px(c, 11, 0, 1, 16, "#cfa25f");
    for (let y = 2; y < 16; y += 4) {
      px(c, 4, y, 8, 2, "#8f6a38");
      px(c, 4, y, 8, 1, "#c39a5c");
      px(c, 4, y + 1, 8, 1, "#6f5028");
    }
    px(c, 3, 1, 2, 1, "#5a4020"); px(c, 11, 1, 2, 1, "#5a4020");
  });

  tex[T.COPPER] = oreTile(201, "#c07a4a", "#f2a868", "#8a4f2a", false);
  tex[T.IRON] = oreTile(211, "#b9c4cf", "#f4f8fc", "#7e8a96", false);
  tex[T.GOLD] = oreTile(221, "#f0c54a", "#fff2a8", "#b8862a", true);

  tex[T.CRYSTAL] = variants(231, (c, r) => {
    fillNoise(c, r, "#454c5e", "#353b4b", "#596076", 26);
    px(c, 0, 5, 16, 1, "rgba(24,28,38,.5)");
    for (let i = 0; i < 3; i++) {
      const x = 3 + r() * 10, y = 3 + r() * 10, s = 2.2 + r() * 1.8;
      blob(c, x, y, s + 3, "rgba(110,230,255,.55)", "rgba(40,140,190,0)");
      c.save(); c.translate(x, y); c.rotate(Math.PI / 4 + (r() - 0.5) * 0.5);
      px(c, -s, -s, s * 2, s * 2, "#2f9ac0");
      px(c, -s + 0.8, -s + 0.8, s * 2 - 1.6, s * 2 - 1.6, "#6fe6ff");
      px(c, -s + 1.2, -s + 1.2, s * 0.8, s * 0.8, "#d8fbff");
      c.restore();
    }
    bevel(c);
  });

  tex[T.BEDROCK] = variants(241, (c, r) => {
    fillNoise(c, r, "#2b2f38", "#1b1e25", "#3c414c", 44);
    crack(c, [2, 3, 8, 7, 6, 13], "rgba(8,10,14,.85)");
    crack(c, [8, 7, 13, 5, 15, 9], "rgba(8,10,14,.7)");
    px(c, 3, 2, 3, 1, "rgba(255,255,255,.08)");
    bevel(c, "rgba(255,255,255,.04)", "rgba(0,0,0,.4)");
  });

  tex[T.LAVA] = variants(251, (c, r) => {
    const g = c.createLinearGradient(0, 0, 0, 16);
    g.addColorStop(0, "#ffb04a"); g.addColorStop(0.45, "#f26522"); g.addColorStop(1, "#b93312");
    c.fillStyle = g; c.fillRect(0, 0, 16, 16);
    for (let i = 0; i < 5; i++) {
      c.fillStyle = "rgba(120,26,8,.5)";
      c.beginPath(); c.ellipse(r() * 16, r() * 16, 2 + r() * 2.4, 1.2 + r() * 1.4, r() * 3, 0, 7); c.fill();
    }
    c.strokeStyle = "rgba(255,236,160,.75)"; c.lineWidth = 1;
    c.beginPath(); c.moveTo(1, 5 + r() * 3); c.quadraticCurveTo(6, 2 + r() * 3, 10, 6 + r() * 2); c.quadraticCurveTo(13, 8, 15, 6); c.stroke();
    for (let i = 0; i < 4; i++) { c.fillStyle = "rgba(255,246,200,.8)"; c.beginPath(); c.arc(r() * 16, r() * 16, 0.8 + r() * 1.2, 0, 7); c.fill(); }
  });

  tex[T.SEAL] = variants(261, (c) => {
    px(c, 0, 0, 16, 16, "#2f2540");
    px(c, 1, 1, 14, 14, "#44345f");
    px(c, 1, 1, 14, 1, "#5c4880");
    px(c, 1, 1, 1, 14, "#54406f");
    px(c, 14, 1, 1, 14, "#2a2038");
    px(c, 1, 14, 14, 1, "#2a2038");
    c.strokeStyle = "#a672d6"; c.lineWidth = 1; c.strokeRect(2.5, 2.5, 11, 11);
    c.save(); c.translate(8, 8); c.rotate(Math.PI / 4);
    px(c, -3, -3, 6, 6, "#8a5cc0");
    px(c, -2, -2, 4, 4, "#c98cff");
    px(c, -1, -1, 2, 2, "#f6e8ff");
    c.restore();
    for (const [x, y] of [[4, 4], [11, 4], [4, 11], [11, 11]]) px(c, x, y, 1, 1, "#d8b0ff");
    blob(c, 8, 8, 7, "rgba(180,90,255,.45)", "rgba(180,90,255,0)");
    bevel(c, "rgba(255,255,255,.12)", "rgba(0,0,0,.4)");
  });

  tex[T.TUFT] = variants(271, (c, r) => {
    c.clearRect(0, 0, 16, 16);
    const cols = ["#2f6a33", "#3f8a3e", "#5aa354", "#7cc46a"];
    for (let i = 0; i < 7; i++) {
      const x = 2 + i * 1.9 + r() * 1.2;
      const h = 5 + r() * 6;
      c.strokeStyle = cols[(r() * cols.length) | 0]; c.lineWidth = 1.2; c.lineCap = "round";
      c.beginPath(); c.moveTo(x, 15); c.quadraticCurveTo(x + (r() - 0.5) * 4, 15 - h * 0.6, x + (r() - 0.5) * 5, 15 - h); c.stroke();
    }
    if (r() < 0.4) { px(c, 5 + ((r() * 6) | 0), 4 + ((r() * 3) | 0), 1, 1, "#ffe9a8"); }
  });

  tex[T.MUSHROOM] = variants(281, (c) => {
    c.clearRect(0, 0, 16, 16);
    px(c, 7, 9, 2, 6, "#e8d6b0");
    px(c, 7, 9, 1, 6, "#f8ecd0");
    c.fillStyle = "#a85a2a"; c.beginPath(); c.ellipse(8, 8, 5.4, 3.4, 0, Math.PI, 0); c.fill();
    c.fillStyle = "#d98a4a"; c.beginPath(); c.ellipse(8, 7.4, 4.8, 2.8, 0, Math.PI, 0); c.fill();
    px(c, 5, 5, 2, 1, "#f0b070");
    for (const [x, y] of [[5.4, 6.6], [8.6, 5.8], [10.8, 7]]) { c.fillStyle = "#fbe9c8"; c.beginPath(); c.arc(x, y, 0.9, 0, 7); c.fill(); }
    px(c, 3, 14, 10, 1, "rgba(0,0,0,.25)");
  });

  tex[T.STALACTITE] = variants(301, (c, r) => {
    c.clearRect(0, 0, 16, 16);
    const w = 3 + r() * 1.6, len = 9 + r() * 5;
    c.fillStyle = "#4a5262";
    c.beginPath(); c.moveTo(8 - w, 0); c.lineTo(8 + w, 0); c.lineTo(8 + w * 0.3, len * 0.55); c.lineTo(8, len); c.lineTo(8 - w * 0.3, len * 0.55); c.closePath(); c.fill();
    c.fillStyle = "#6a7386";
    c.beginPath(); c.moveTo(8 - w, 0); c.lineTo(8 - w * 0.2, 0); c.lineTo(8 - w * 0.1, len * 0.6); c.lineTo(8, len); c.lineTo(8 - w * 0.3, len * 0.55); c.closePath(); c.fill();
    px(c, 8 - w + 1, 1, 1, 2, "#9aa4b8");
    px(c, 8, len - 1, 1, 2, "rgba(160,220,255,.6)");
  });

  tex[T.GLOWSHROOM] = variants(311, (c, r) => {
    c.clearRect(0, 0, 16, 16);
    blob(c, 8, 10, 7, "rgba(95,224,200,.35)", "rgba(40,140,130,0)");
    // two caps
    const cap = (cx, cy, rad, col, hi) => {
      px(c, cx - 0.5, cy, 1.4, 14 - cy, "#2a8a80");
      px(c, cx - 0.5, cy, 0.7, 14 - cy, "#5fc8b8");
      c.fillStyle = "#1f6f68"; c.beginPath(); c.ellipse(cx + 0.3, cy, rad, rad * 0.72, 0, Math.PI, 0); c.fill();
      c.fillStyle = col; c.beginPath(); c.ellipse(cx, cy - 0.4, rad, rad * 0.68, 0, Math.PI, 0); c.fill();
      px(c, Math.round(cx - rad * 0.5), Math.round(cy - rad * 0.6), Math.max(1, Math.round(rad * 0.6)), 1, hi);
    };
    cap(5.5, 8, 3.6, "#5fe0c8", "#d0fff6");
    cap(10.5, 10, 2.8, "#7ae8d0", "#e0fff8");
    px(c, 4, 5, 1, 1, "#ffffff"); px(c, 10, 8, 1, 1, "#ffffff");
    px(c, 2, 14, 12, 1, "rgba(0,0,0,.25)");
  });

  tex[T.VINE] = variants(321, (c, r) => {
    c.clearRect(0, 0, 16, 16);
    for (let i = 0; i < 3; i++) {
      const x = 3 + i * 4.4 + r() * 1.4;
      c.strokeStyle = i % 2 ? "#3f8a3e" : "#2f6a33"; c.lineWidth = 1.2; c.lineCap = "round";
      c.beginPath(); c.moveTo(x, 0);
      c.bezierCurveTo(x + 2, 5, x - 2, 10, x + 1, 16); c.stroke();
      for (let k = 0; k < 3; k++) {
        const y = 2 + k * 4.4 + r() * 1.5;
        c.fillStyle = k % 2 ? "#5aa457" : "#4a924a";
        c.beginPath(); c.ellipse(x + (k % 2 ? 2 : -2), y, 2.2, 1.1, k % 2 ? 0.5 : -0.5, 0, 7); c.fill();
      }
    }
  });

  tex[T.CAMPFIRE] = variants(331, (c, r) => {
    c.clearRect(0, 0, 16, 16);
    // stone ring
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      pebble(c, 8 + Math.cos(a) * 5.6, 12.5 + Math.sin(a) * 2.2, 2, 1.4, "#7a808c", "#a4acb8", "#4a505c");
    }
    // logs
    c.strokeStyle = "#5b3a20"; c.lineWidth = 2.2; c.lineCap = "round";
    c.beginPath(); c.moveTo(4, 12); c.lineTo(12, 9); c.stroke();
    c.beginPath(); c.moveTo(4, 9); c.lineTo(12, 12); c.stroke();
    c.strokeStyle = "#8a5c34"; c.lineWidth = 1;
    c.beginPath(); c.moveTo(4, 11.4); c.lineTo(12, 8.4); c.stroke();
    // embers
    blob(c, 8, 10, 5, "rgba(255,170,70,.7)", "rgba(255,90,20,0)");
    px(c, 6, 10, 4, 2, "#ff8f3a"); px(c, 7, 10, 2, 1, "#ffe08a");
    // static flame base (animated flame is drawn on top)
    c.fillStyle = "#ff9a3c"; c.beginPath(); c.ellipse(8, 8, 2.6, 3.6, 0, 0, 7); c.fill();
    c.fillStyle = "#ffe9a8"; c.beginPath(); c.ellipse(8, 8.6, 1.2, 2, 0, 0, 7); c.fill();
  });

  tex[T.FLOWER] = variants(341, (c, r) => {
    c.clearRect(0, 0, 16, 16);
    const cols = [["#ff8fb0", "#ffd0e0"], ["#ffd166", "#fff0b8"], ["#8fc8ff", "#d8ecff"], ["#c99cff", "#ecd8ff"]];
    const col = cols[(r() * cols.length) | 0];
    c.strokeStyle = "#3f8a3e"; c.lineWidth = 1.2; c.lineCap = "round";
    c.beginPath(); c.moveTo(8, 15); c.quadraticCurveTo(7, 10, 8, 7); c.stroke();
    c.fillStyle = "#4a924a";
    c.beginPath(); c.ellipse(5.4, 11, 2.2, 1, -0.5, 0, 7); c.fill();
    c.beginPath(); c.ellipse(10.6, 12, 2.2, 1, 0.5, 0, 7); c.fill();
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
      c.fillStyle = col[0];
      c.beginPath(); c.ellipse(8 + Math.cos(a) * 2.4, 6 + Math.sin(a) * 2.4, 1.7, 1.3, a, 0, 7); c.fill();
    }
    c.fillStyle = col[1]; c.beginPath(); c.arc(8, 6, 1.3, 0, 7); c.fill();
    c.fillStyle = "#ffe9a8"; c.beginPath(); c.arc(8, 6, 0.6, 0, 7); c.fill();
  });

  return tex;
}
