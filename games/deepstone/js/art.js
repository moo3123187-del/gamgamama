/* Deepstone — all art is drawn in code: tiles, item icons, creatures and sky. */
import { T, TILES, ITEMS, TS } from "./data.js?v=7";
import { buildTiles2 } from "./art-tiles.js?v=6";
import {
  drawPlayer2, drawMob2, drawCaveBackdrop, drawCampfire, drawGlowshroom,
  drawVine, drawFlower, drawStalactite, drawBirds, drawShootingStar
} from "./art-actors.js?v=6";

const mk = (w, h) => { const c = document.createElement("canvas"); c.width = w; c.height = h; return c; };
const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);

function mulberry(a) {
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hexRgb(hex) {
  const v = parseInt(hex.slice(1), 16);
  return [(v >> 16) & 255, (v >> 8) & 255, v & 255];
}
function mixC(a, b, t) {
  const A = hexRgb(a), B = hexRgb(b);
  return "rgb(" + Math.round(A[0] + (B[0] - A[0]) * t) + "," +
    Math.round(A[1] + (B[1] - A[1]) * t) + "," +
    Math.round(A[2] + (B[2] - A[2]) * t) + ")";
}
function shade(hex, amt) {
  const [r, g, b] = hexRgb(hex);
  const f = (v) => Math.max(0, Math.min(255, Math.round(v + amt)));
  return "rgb(" + f(r) + "," + f(g) + "," + f(b) + ")";
}
function rr(ctx, x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
function fillNoise(ctx, r, base, dark, light, n = 46) {
  ctx.fillStyle = base; ctx.fillRect(0, 0, 16, 16);
  for (let i = 0; i < n; i++) {
    const x = (r() * 16) | 0, y = (r() * 16) | 0;
    ctx.fillStyle = r() < 0.5 ? dark : light;
    ctx.globalAlpha = 0.2 + r() * 0.4;
    ctx.fillRect(x, y, 1, 1);
  }
  ctx.globalAlpha = 1;
}
function bevel(ctx, up = "rgba(255,255,255,.09)", down = "rgba(0,0,0,.22)") {
  ctx.fillStyle = up; ctx.fillRect(0, 0, 16, 1); ctx.fillRect(0, 0, 1, 16);
  ctx.fillStyle = down; ctx.fillRect(0, 15, 16, 1); ctx.fillRect(15, 0, 1, 16);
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
function blob(ctx, x, y, rad, inner, outer) {
  const g = ctx.createRadialGradient(x - rad * 0.35, y - rad * 0.35, rad * 0.15, x, y, rad);
  g.addColorStop(0, inner); g.addColorStop(1, outer);
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(x, y, rad, 0, 7); ctx.fill();
}

/* ---------------- tiles ---------------- */
function buildTiles() {
  const tex = {};
  tex[T.DIRT] = variants(11, (c, r) => { fillNoise(c, r, "#6f4a2c", "#57381f", "#865c36"); bevel(c); });
  tex[T.GRASS] = variants(21, (c, r) => {
    fillNoise(c, r, "#6f4a2c", "#57381f", "#865c36", 34);
    c.fillStyle = "#3f7d3e"; c.fillRect(0, 0, 16, 3);
    for (let x = 0; x < 16; x++) {
      if (r() > 0.4) { c.fillStyle = "#4d9448"; c.fillRect(x, 0, 1, 1 + ((r() * 3) | 0)); }
      if (r() > 0.7) { c.fillStyle = "#5ba354"; c.fillRect(x, 3, 1, 1); }
    }
    c.fillStyle = "rgba(255,255,255,.10)"; c.fillRect(0, 0, 16, 1);
    bevel(c, "rgba(255,255,255,.03)", "rgba(0,0,0,.22)");
  });
  tex[T.STONE] = variants(31, (c, r) => {
    fillNoise(c, r, "#767d88", "#636a75", "#8b929d");
    c.strokeStyle = "rgba(50,55,64,.55)"; c.lineWidth = 1;
    c.beginPath(); c.moveTo(3, 2); c.lineTo(6, 7); c.lineTo(5, 11); c.stroke();
    c.beginPath(); c.moveTo(11, 8); c.lineTo(13, 12); c.stroke();
    bevel(c);
  });
  tex[T.DEEP] = variants(41, (c, r) => {
    fillNoise(c, r, "#4a5162", "#3a4050", "#5d6478");
    c.strokeStyle = "rgba(122,102,158,.55)";
    c.beginPath(); c.moveTo(2, 12); c.lineTo(7, 8); c.lineTo(9, 3); c.stroke();
    c.strokeStyle = "rgba(30,34,44,.8)";
    c.beginPath(); c.moveTo(12, 13); c.lineTo(11, 9); c.lineTo(14, 6); c.stroke();
    bevel(c, "rgba(255,255,255,.06)", "rgba(0,0,0,.28)");
  });
  tex[T.SAND] = variants(51, (c, r) => { fillNoise(c, r, "#d9bd7a", "#c3a560", "#eed79c", 52); bevel(c); });
  tex[T.SANDSTONE] = variants(61, (c, r) => {
    fillNoise(c, r, "#c2a361", "#a8874c", "#d6bc80", 30);
    c.fillStyle = "rgba(120,92,48,.4)"; c.fillRect(0, 4, 16, 1); c.fillRect(0, 11, 16, 1);
    bevel(c);
  });
  tex[T.SNOW] = variants(71, (c, r) => { fillNoise(c, r, "#e7f0fa", "#cddff0", "#ffffff", 60); bevel(c); });
  tex[T.ICE] = variants(81, (c, r) => {
    fillNoise(c, r, "#a9d7e8", "#8cc2d8", "#d8f4ff", 36);
    c.strokeStyle = "rgba(255,255,255,.8)"; c.beginPath();
    c.moveTo(2, 4); c.lineTo(8, 8); c.lineTo(6, 13); c.stroke();
    bevel(c, "rgba(255,255,255,.35)", "rgba(20,80,100,.25)");
  });
  tex[T.WOOD] = variants(91, (c, r) => {
    c.fillStyle = "#7a5433"; c.fillRect(0, 0, 16, 16);
    for (let i = 0; i < 16; i++) {
      c.fillStyle = i % 4 === 0 ? "#5f3f25" : i % 5 === 2 ? "#8a623c" : "#74502f";
      c.globalAlpha = 0.6; c.fillRect(i, 0, 1, 16); c.globalAlpha = 1;
    }
    c.fillStyle = "rgba(50,30,15,.55)"; c.fillRect(0, 3, 16, 1); c.fillRect(0, 12, 16, 1);
    c.fillStyle = "rgba(255,255,255,.08)"; c.fillRect(0, 0, 16, 1);
    bevel(c, "rgba(255,255,255,.05)", "rgba(0,0,0,.25)");
  });
  tex[T.LEAVES] = variants(101, (c, r) => {
    c.clearRect(0, 0, 16, 16);
    const cols = ["#3c7a40", "#4c924c", "#2f6634", "#5aa457"];
    for (let i = 0; i < 26; i++) {
      c.fillStyle = cols[(r() * cols.length) | 0];
      c.beginPath(); c.arc(r() * 16, r() * 16, 1.5 + r() * 2.2, 0, 7); c.fill();
    }
  });
  tex[T.PLANKS] = variants(111, (c, r) => {
    c.fillStyle = "#a1784a"; c.fillRect(0, 0, 16, 16);
    for (let y = 0; y < 16; y += 5) {
      c.fillStyle = "#7d5730"; c.fillRect(0, y, 16, 1);
      c.fillStyle = "rgba(255,255,255,.10)"; c.fillRect(0, y + 1, 16, 1);
    }
    for (let i = 0; i < 18; i++) {
      c.fillStyle = r() < 0.5 ? "rgba(90,60,30,.5)" : "rgba(200,160,110,.35)";
      c.fillRect((r() * 16) | 0, (r() * 16) | 0, 2, 1);
    }
    c.fillStyle = "#5a3d22";
    c.fillRect(3, 2, 1, 1); c.fillRect(12, 7, 1, 1); c.fillRect(7, 12, 1, 1);
    bevel(c);
  });
  tex[T.BRICK] = variants(121, (c, r) => {
    fillNoise(c, r, "#6f7480", "#5e636e", "#828894", 26);
    c.fillStyle = "rgba(38,42,50,.75)";
    c.fillRect(0, 7, 16, 1); c.fillRect(0, 15, 16, 1);
    c.fillRect(7, 0, 1, 8); c.fillRect(3, 8, 1, 8);
    bevel(c);
  });
  tex[T.GLASS] = variants(131, (c) => {
    c.clearRect(0, 0, 16, 16);
    c.fillStyle = "rgba(180,230,240,.20)"; c.fillRect(1, 1, 14, 14);
    c.strokeStyle = "rgba(190,240,250,.75)"; c.lineWidth = 1; c.strokeRect(0.5, 0.5, 15, 15);
    c.strokeStyle = "rgba(255,255,255,.5)"; c.beginPath(); c.moveTo(3, 12); c.lineTo(11, 3); c.stroke();
  });
  tex[T.TORCH] = variants(141, (c) => {
    c.clearRect(0, 0, 16, 16);
    c.fillStyle = "#6b4527"; c.fillRect(7, 8, 2, 8);
    c.fillStyle = "#8c5f35"; c.fillRect(7, 8, 1, 8);
    blob(c, 8, 5.5, 4.2, "#ffd98a", "rgba(255,120,30,0)");
    c.fillStyle = "#ff9a3c"; c.beginPath(); c.ellipse(8, 5, 2.4, 3.6, 0, 0, 7); c.fill();
    c.fillStyle = "#ffe9a8"; c.beginPath(); c.ellipse(8, 5.6, 1.2, 2.1, 0, 0, 7); c.fill();
  });
  tex[T.BENCH] = variants(151, (c) => {
    c.clearRect(0, 0, 16, 16);
    c.fillStyle = "#5b3d22"; c.fillRect(3, 9, 2, 6); c.fillRect(11, 9, 2, 6);
    c.fillStyle = "#a87c48"; c.fillRect(1, 6, 14, 4);
    c.fillStyle = "#c79a62"; c.fillRect(1, 6, 14, 1);
    c.fillStyle = "#7d5a33"; c.fillRect(0, 9, 16, 1);
    c.strokeStyle = "#8e99a6"; c.lineWidth = 1;
    c.beginPath(); c.moveTo(3, 6); c.lineTo(6, 2); c.stroke();
    c.fillStyle = "#9aa0a6"; c.fillRect(5, 1, 3, 1);
    c.fillStyle = "#8b5a2b"; c.fillRect(10, 3, 3, 3);
  });
  tex[T.FURNACE] = variants(161, (c) => {
    c.fillStyle = "#6a6f7a"; c.fillRect(0, 0, 16, 16);
    c.fillStyle = "#565b66"; c.fillRect(1, 1, 14, 14);
    c.fillStyle = "#343945"; c.fillRect(4, 6, 8, 9);
    blob(c, 8, 12, 5, "#ffcf70", "rgba(200,60,10,0)");
    c.fillStyle = "#ff8f3a"; c.fillRect(5, 11, 6, 4);
    c.fillStyle = "#ffd884"; c.fillRect(6, 12, 4, 2);
    c.fillStyle = "#4a4f5a"; c.fillRect(11, 2, 3, 3);
    bevel(c);
  });
  tex[T.ANVIL] = variants(171, (c) => {
    c.clearRect(0, 0, 16, 16);
    c.fillStyle = "#4b515c"; c.fillRect(2, 13, 12, 2);
    c.fillStyle = "#5d6572"; c.fillRect(5, 8, 6, 6);
    c.fillStyle = "#707a88"; c.fillRect(2, 6, 12, 3);
    c.fillRect(10, 4, 5, 3);
    c.fillStyle = "rgba(255,255,255,.22)"; c.fillRect(3, 6, 9, 1);
    c.fillStyle = "#3a404a"; c.fillRect(6, 14, 4, 1);
  });
  tex[T.CHEST] = variants(181, (c) => {
    c.clearRect(0, 0, 16, 16);
    c.fillStyle = "#6b431f"; c.fillRect(1, 5, 14, 10);
    c.fillStyle = "#8f5c2b"; c.fillRect(2, 6, 12, 8);
    c.fillStyle = "#a97037"; c.fillRect(2, 2, 12, 4);
    c.fillStyle = "#7a4c22"; c.fillRect(2, 5, 12, 1);
    c.fillStyle = "#4e3016"; c.fillRect(3, 2, 1, 13); c.fillRect(12, 2, 1, 13);
    c.fillStyle = "#f0c24a"; c.fillRect(7, 7, 2, 3);
    c.fillStyle = "#3a2410"; c.fillRect(7, 8, 1, 1);
    bevel(c);
  });
  tex[T.LADDER] = variants(191, (c) => {
    c.clearRect(0, 0, 16, 16);
    c.fillStyle = "#b98d4f"; c.fillRect(3, 0, 2, 16); c.fillRect(11, 0, 2, 16);
    c.fillStyle = "#8f6a38";
    for (let y = 2; y < 16; y += 4) c.fillRect(4, y, 8, 2);
    c.fillStyle = "rgba(255,255,255,.2)"; c.fillRect(3, 0, 1, 16); c.fillRect(11, 0, 1, 16);
  });
  const ore = (seed, col, hi) => variants(seed, (c, r) => {
    fillNoise(c, r, "#767d88", "#636a75", "#8b929d", 30);
    for (let i = 0; i < 4; i++) {
      const x = 2 + r() * 11, y = 2 + r() * 11, rad = 1.6 + r() * 1.8;
      blob(c, x, y, rad + 1, hi, "rgba(0,0,0,0)");
      c.fillStyle = col; c.beginPath(); c.arc(x, y, rad, 0, 7); c.fill();
    }
    bevel(c);
  });
  tex[T.COPPER] = ore(201, "#c07a4a", "#e89a62");
  tex[T.IRON] = ore(211, "#b9c4cf", "#eef3f8");
  tex[T.GOLD] = ore(221, "#f0c54a", "#fff0a0");
  tex[T.CRYSTAL] = variants(231, (c, r) => {
    fillNoise(c, r, "#4f5566", "#3f4453", "#626a7d", 24);
    for (let i = 0; i < 3; i++) {
      const x = 3 + r() * 10, y = 3 + r() * 10;
      c.fillStyle = "#6fe6ff";
      c.save(); c.translate(x, y); c.rotate(Math.PI / 4);
      c.fillRect(-2, -2, 4, 4); c.restore();
      c.fillStyle = "#d8fbff"; c.fillRect(x - 1, y - 1, 1, 1);
    }
    bevel(c);
  });
  tex[T.BEDROCK] = variants(241, (c, r) => {
    fillNoise(c, r, "#2b2f38", "#1d2027", "#3a3f4a", 40);
    c.strokeStyle = "rgba(10,12,16,.8)"; c.beginPath(); c.moveTo(2, 3); c.lineTo(9, 8); c.lineTo(6, 14); c.stroke();
    bevel(c, "rgba(255,255,255,.04)", "rgba(0,0,0,.35)");
  });
  tex[T.LAVA] = variants(251, (c, r) => {
    const g = c.createLinearGradient(0, 0, 0, 16);
    g.addColorStop(0, "#ff9a3c"); g.addColorStop(0.5, "#f26522"); g.addColorStop(1, "#b93312");
    c.fillStyle = g; c.fillRect(0, 0, 16, 16);
    for (let i = 0; i < 10; i++) {
      c.fillStyle = r() < 0.5 ? "rgba(255,220,120,.7)" : "rgba(140,30,10,.55)";
      c.beginPath(); c.arc(r() * 16, r() * 16, 0.8 + r() * 1.8, 0, 7); c.fill();
    }
    c.fillStyle = "rgba(255,240,170,.5)"; c.fillRect(2, 4, 5, 1); c.fillRect(9, 11, 4, 1);
  });
  tex[T.SEAL] = variants(261, (c) => {
    c.fillStyle = "#332844"; c.fillRect(0, 0, 16, 16);
    c.fillStyle = "#453562"; c.fillRect(1, 1, 14, 14);
    c.strokeStyle = "#a672d6"; c.lineWidth = 1; c.strokeRect(2.5, 2.5, 11, 11);
    c.save(); c.translate(8, 8); c.rotate(Math.PI / 4);
    c.fillStyle = "#c98cff"; c.fillRect(-3, -3, 6, 6);
    c.fillStyle = "#f0d8ff"; c.fillRect(-1, -1, 2, 2);
    c.restore();
    blob(c, 8, 8, 6.5, "rgba(180,90,255,.5)", "rgba(180,90,255,0)");
    bevel(c, "rgba(255,255,255,.12)", "rgba(0,0,0,.4)");
  });
  tex[T.TUFT] = variants(271, (c, r) => {
    c.clearRect(0, 0, 16, 16);
    c.strokeStyle = "#5aa354"; c.lineWidth = 1.4; c.lineCap = "round";
    for (let i = 0; i < 5; i++) {
      const x = 3 + i * 2.4 + r() * 1.5;
      c.beginPath(); c.moveTo(x, 15); c.quadraticCurveTo(x + (r() - 0.5) * 4, 9, x + (r() - 0.5) * 5, 5 + r() * 2); c.stroke();
    }
  });
  tex[T.MUSHROOM] = variants(281, (c) => {
    c.clearRect(0, 0, 16, 16);
    c.fillStyle = "#e8d6b0"; c.fillRect(7, 9, 2, 6);
    c.fillStyle = "#c98f4a"; c.beginPath(); c.ellipse(8, 8, 5, 3.2, 0, Math.PI, 0); c.fill();
    c.fillStyle = "#e8b877"; c.beginPath(); c.ellipse(8, 7.4, 4.6, 2.6, 0, Math.PI, 0); c.fill();
    c.fillStyle = "#f6e6c8"; c.beginPath(); c.arc(6, 6.6, 0.9, 0, 7); c.fill();
    c.beginPath(); c.arc(10, 7, 0.9, 0, 7); c.fill();
  });
  return tex;
}

/* ---------------- item icons ---------------- */
function iconFor(id, getTile) {
  const it = ITEMS[id];
  const c = mk(32, 32), x = c.getContext("2d");
  const ic = it.icon;

  if (ic.k === "block") {
    x.imageSmoothingEnabled = false;
    x.drawImage(getTile(ic.t, 0), 0, 0, 32, 32);
    x.strokeStyle = "rgba(0,0,0,.25)"; x.lineWidth = 1; x.strokeRect(0.5, 0.5, 31, 31);
    return c;
  }
  if (ic.k === "food") {
    // roasted skewer: stick with mushroom caps and a pepper
    x.lineCap = "round";
    x.strokeStyle = "#8a6b42"; x.lineWidth = 2.4;
    x.beginPath(); x.moveTo(5, 27); x.lineTo(27, 5); x.stroke();
    x.strokeStyle = "#c9a66b"; x.lineWidth = 1;
    x.beginPath(); x.moveTo(5, 26); x.lineTo(26, 5); x.stroke();
    const caps = [[11, 21, "#e8a24a", "#ffd08a"], [16, 16, "#d98a4a", "#ffc07a"], [21, 11, "#e8a24a", "#ffd08a"]];
    for (const [cx, cy, c1, c2] of caps) {
      x.fillStyle = "#5a3a22"; x.beginPath(); x.arc(cx + 0.8, cy + 1, 5.2, 0, 7); x.fill();
      x.fillStyle = c1; x.beginPath(); x.arc(cx, cy, 4.6, 0, 7); x.fill();
      x.fillStyle = c2; x.beginPath(); x.arc(cx - 1.4, cy - 1.6, 2, 0, 7); x.fill();
      x.fillStyle = "rgba(255,255,255,.5)"; x.beginPath(); x.arc(cx - 2, cy - 2.2, 0.9, 0, 7); x.fill();
    }
    x.fillStyle = "#6fbf5a"; x.beginPath(); x.ellipse(8, 24, 3.4, 2, -0.7, 0, 7); x.fill();
    return c;
  }
  if (ic.k === "bow") {
    const col = ic.c, dk = shade(col, -55), lt = shade(col, 50);
    x.lineCap = "round";
    x.strokeStyle = "rgba(0,0,0,.35)"; x.lineWidth = 2.4;
    x.beginPath(); x.moveTo(17, 3); x.lineTo(14.5, 16); x.lineTo(17, 29); x.stroke();
    x.strokeStyle = "rgba(238,244,248,.9)"; x.lineWidth = 1.3;
    x.beginPath(); x.moveTo(17, 3); x.lineTo(14.5, 16); x.lineTo(17, 29); x.stroke();
    x.strokeStyle = dk; x.lineWidth = 5.6;
    x.beginPath(); x.arc(9, 16, 16.5, -1.08, 1.08); x.stroke();
    x.strokeStyle = col; x.lineWidth = 3.6;
    x.beginPath(); x.arc(9, 16, 16.5, -1.08, 1.08); x.stroke();
    x.strokeStyle = lt; x.lineWidth = 1.2;
    x.beginPath(); x.arc(9, 16, 17.6, -0.85, 0.85); x.stroke();
    x.fillStyle = "#5a3a22"; rr(x, 23.2, 12, 4.4, 8, 2); x.fill();
    return c;
  }
  if (ic.k === "arrow") {
    x.save();
    x.translate(16, 16); x.rotate(-Math.PI / 4);
    x.strokeStyle = "#8a6b42"; x.lineWidth = 2.4; x.lineCap = "round";
    x.beginPath(); x.moveTo(-11, 0); x.lineTo(9, 0); x.stroke();
    x.fillStyle = "#e8eef2";
    x.beginPath(); x.moveTo(14, 0); x.lineTo(6, -4.4); x.lineTo(6, 4.4); x.closePath(); x.fill();
    x.fillStyle = ic.c;
    x.beginPath(); x.moveTo(-12, 0); x.lineTo(-6, -4.4); x.lineTo(-3, -1.2); x.lineTo(-7, 0); x.lineTo(-3, 1.2); x.lineTo(-6, 4.4); x.closePath(); x.fill();
    x.restore();
    return c;
  }
  if (ic.k === "potion") {
    x.fillStyle = "#7a5228"; x.fillRect(13, 2, 6, 3);
    x.fillStyle = "rgba(200,230,240,.35)"; x.fillRect(12, 5, 8, 4);
    x.fillStyle = "rgba(200,230,240,.22)";
    rr(x, 7, 8, 18, 21, 6); x.fill();
    x.strokeStyle = "rgba(220,245,255,.6)"; x.lineWidth = 1.2;
    rr(x, 7.5, 8.5, 17, 20, 6); x.stroke();
    const lg = x.createLinearGradient(0, 14, 0, 28);
    lg.addColorStop(0, ic.c); lg.addColorStop(1, shade(ic.c, -45));
    x.fillStyle = lg;
    rr(x, 9, 14, 14, 13, 4); x.fill();
    x.fillStyle = "rgba(255,255,255,.55)";
    rr(x, 11, 16, 3, 8, 1.5); x.fill();
    x.fillStyle = "#efe0c8"; x.fillRect(13, 5, 6, 2);
    return c;
  }
  if (ic.k === "tool") {
    const col = ic.c, dark = shade(col, -55), lite = shade(col, 45);
    x.lineCap = "round";
    x.strokeStyle = "rgba(0,0,0,.35)"; x.lineWidth = 5;
    x.beginPath(); x.moveTo(9, 28); x.lineTo(21, 9); x.stroke();
    x.strokeStyle = "#7a5232"; x.lineWidth = 3.4;
    x.beginPath(); x.moveTo(9, 27); x.lineTo(21, 9); x.stroke();
    x.strokeStyle = "rgba(255,255,255,.25)"; x.lineWidth = 1;
    x.beginPath(); x.moveTo(9, 26); x.lineTo(20, 9); x.stroke();

    if (ic.type === "pick") {
      x.strokeStyle = dark; x.lineWidth = 6;
      x.beginPath(); x.moveTo(10, 12); x.quadraticCurveTo(17, 2, 29, 9); x.stroke();
      x.strokeStyle = col; x.lineWidth = 4;
      x.beginPath(); x.moveTo(10, 12); x.quadraticCurveTo(17, 3.5, 28.5, 9.5); x.stroke();
      x.strokeStyle = lite; x.lineWidth = 1.4;
      x.beginPath(); x.moveTo(12, 9.5); x.quadraticCurveTo(18, 3.5, 27.5, 8.5); x.stroke();
    } else if (ic.type === "axe") {
      x.fillStyle = dark;
      x.beginPath(); x.moveTo(18, 5); x.lineTo(29, 10); x.lineTo(24, 20); x.lineTo(16, 13); x.closePath(); x.fill();
      x.fillStyle = col;
      x.beginPath(); x.moveTo(19, 6.5); x.lineTo(27.5, 10.5); x.lineTo(23, 18); x.lineTo(17, 12.5); x.closePath(); x.fill();
      x.strokeStyle = lite; x.lineWidth = 1.3;
      x.beginPath(); x.moveTo(20, 8); x.lineTo(26, 11); x.stroke();
    } else {
      x.fillStyle = "#4a3320"; x.fillRect(9, 22, 6, 3);
      x.fillStyle = "#c9a24a"; x.fillRect(7, 20, 9, 3);
      x.strokeStyle = dark; x.lineWidth = 6;
      x.beginPath(); x.moveTo(12, 23); x.lineTo(25, 5); x.stroke();
      x.strokeStyle = col; x.lineWidth = 4.2;
      x.beginPath(); x.moveTo(12, 23); x.lineTo(25, 5); x.stroke();
      x.strokeStyle = lite; x.lineWidth = 1.3;
      x.beginPath(); x.moveTo(13, 22); x.lineTo(25.5, 5.5); x.stroke();
    }
    return c;
  }

  const col = ic.c;
  const dark = shade(col, -60), lite = shade(col, 55);
  if (ic.shape === "orb" || ic.shape === "gel") {
    blob(x, 16, 17, ic.shape === "gel" ? 11 : 10, lite, dark);
    x.fillStyle = "rgba(255,255,255,.55)";
    x.beginPath(); x.arc(12, 13, 2.6, 0, 7); x.fill();
    if (ic.shape === "gel") { x.fillStyle = "rgba(255,255,255,.25)"; x.beginPath(); x.ellipse(16, 24, 7, 3, 0, 0, 7); x.fill(); }
  } else if (ic.shape === "bar") {
    x.fillStyle = dark; x.fillRect(5, 13, 22, 11);
    const g = x.createLinearGradient(0, 13, 0, 21);
    g.addColorStop(0, lite); g.addColorStop(0.5, col); g.addColorStop(1, dark);
    x.fillStyle = g; x.fillRect(6, 12, 21, 8);
    x.fillStyle = "rgba(255,255,255,.5)"; x.fillRect(8, 13, 14, 1.6);
  } else if (ic.shape === "shard") {
    x.fillStyle = dark;
    x.beginPath(); x.moveTo(16, 3); x.lineTo(27, 16); x.lineTo(20, 29); x.lineTo(9, 16); x.closePath(); x.fill();
    x.fillStyle = col;
    x.beginPath(); x.moveTo(16, 5); x.lineTo(24, 16); x.lineTo(19, 26); x.lineTo(11, 16); x.closePath(); x.fill();
    x.fillStyle = "rgba(255,255,255,.65)";
    x.beginPath(); x.moveTo(16, 6); x.lineTo(19, 15); x.lineTo(15, 15); x.closePath(); x.fill();
  } else if (ic.shape === "ore") {
    for (const p of [[12, 14, 5], [21, 18, 4.5], [17, 9, 3.5]]) {
      blob(x, p[0], p[1], p[2], lite, dark);
      x.fillStyle = "rgba(255,255,255,.5)"; x.beginPath(); x.arc(p[0] - 1.4, p[1] - 1.6, 1.3, 0, 7); x.fill();
    }
  } else if (ic.shape === "shroom") {
    x.fillStyle = "#e8d6b0"; x.fillRect(14, 16, 4, 12);
    x.fillStyle = dark; x.beginPath(); x.ellipse(16, 16, 12, 8, 0, Math.PI, 0); x.fill();
    x.fillStyle = col; x.beginPath(); x.ellipse(16, 15, 10.5, 6.5, 0, Math.PI, 0); x.fill();
    x.fillStyle = "#f6e6c8";
    x.beginPath(); x.arc(11, 11, 1.7, 0, 7); x.fill();
    x.beginPath(); x.arc(20, 12, 1.4, 0, 7); x.fill();
  } else if (ic.shape === "heart") {
    x.fillStyle = dark;
    x.beginPath(); x.moveTo(16, 28); x.bezierCurveTo(2, 18, 3, 6, 10, 6); x.bezierCurveTo(14, 6, 16, 10, 16, 10);
    x.bezierCurveTo(16, 10, 18, 6, 22, 6); x.bezierCurveTo(29, 6, 30, 18, 16, 28); x.fill();
    const g = x.createLinearGradient(10, 8, 18, 26);
    g.addColorStop(0, lite); g.addColorStop(1, col);
    x.fillStyle = g;
    x.beginPath(); x.moveTo(16, 26); x.bezierCurveTo(4, 17, 5, 7.5, 10.5, 7.5); x.bezierCurveTo(14, 7.5, 16, 11, 16, 11);
    x.bezierCurveTo(16, 11, 18, 7.5, 21.5, 7.5); x.bezierCurveTo(27, 7.5, 28, 17, 16, 26); x.fill();
    x.fillStyle = "rgba(255,255,255,.5)"; x.beginPath(); x.ellipse(11.5, 11.5, 2.4, 1.6, -0.5, 0, 7); x.fill();
  } else if (ic.shape === "core") {
    x.fillStyle = "#2a1c3f"; x.beginPath(); x.arc(16, 16, 12, 0, 7); x.fill();
    blob(x, 16, 16, 11, "rgba(180,110,255,.55)", "rgba(80,20,120,.1)");
    x.strokeStyle = "#d8b4ff"; x.lineWidth = 2;
    x.beginPath(); x.moveTo(16, 6); x.lineTo(25, 16); x.lineTo(16, 26); x.lineTo(7, 16); x.closePath(); x.stroke();
    x.fillStyle = "#f0e0ff"; x.beginPath(); x.arc(16, 16, 3, 0, 7); x.fill();
  }
  return c;
}

/* ---------------- art object ---------------- */
export function buildArt() {
  const tiles = buildTiles2();
  const icons = {};
  const urls = {};
  for (const id in ITEMS) {
    const cv = iconFor(id, tileCanvas);
    icons[id] = cv;
    try { urls[id] = cv.toDataURL(); } catch (e) { urls[id] = ""; }
  }

  // cave backdrop
  const cave = mk(16, 16);
  {
    const c = cave.getContext("2d"), r = mulberry(777);
    c.fillStyle = "#161d2a"; c.fillRect(0, 0, 16, 16);
    for (let i = 0; i < 40; i++) {
      c.fillStyle = r() < 0.5 ? "#111722" : "#1e2736";
      c.globalAlpha = 0.35 + r() * 0.4;
      c.fillRect((r() * 16) | 0, (r() * 16) | 0, 1 + ((r() * 2) | 0), 1);
    }
    c.globalAlpha = 1;
    c.strokeStyle = "rgba(9,12,18,.8)"; c.beginPath(); c.moveTo(2, 1); c.lineTo(6, 7); c.lineTo(4, 12); c.stroke();
  }

  function tileCanvas(id, v) {
    const arr = tiles[id];
    return arr ? arr[v & 3] : tiles[T.STONE][0];
  }

  const stars = [];
  {
    const r = mulberry(4242);
    for (let i = 0; i < 110; i++) stars.push({ x: r(), y: r() * 0.62, s: 0.6 + r() * 1.5, tw: r() * 6.28 });
  }

  const art = {
    tiles, icons, urls, cave,
    tileCanvas,

    sky(ctx, w, h, dayT, time, camX) {
      const dl = dayT < 0.04 ? clamp01(dayT / 0.04) : dayT < 0.56 ? 1 : dayT < 0.66 ? 1 - (dayT - 0.56) / 0.1 : 0;
      const night = 1 - dl;
      const top = mixC("#060b17", "#4a93c7", dl);
      const bot = mixC("#14243a", "#d3ecf2", dl);
      const mid = mixC("#0b1c33", "#bce2ed", dl);
      const g = ctx.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, top); g.addColorStop(0.62, mid); g.addColorStop(1, bot);
      ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);

      // stars
      if (night > 0.05) {
        for (const s of stars) {
          const a = night * (0.45 + 0.55 * Math.sin(time * 1.6 + s.tw));
          ctx.globalAlpha = Math.max(0, a);
          ctx.fillStyle = "#dceaff";
          ctx.fillRect(s.x * w, s.y * h, s.s, s.s);
        }
        ctx.globalAlpha = 1;
      }

      // aurora on deep nights
      if (night > 0.12) {
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        for (let b = 0; b < 2; b++) {
          const g = ctx.createLinearGradient(0, h * 0.08, 0, h * 0.52);
          g.addColorStop(0, `rgba(${b ? 120 : 80},${b ? 255 : 200},${b ? 200 : 255},${(0.18 * night).toFixed(3)})`);
          g.addColorStop(0.5, `rgba(${b ? 160 : 60},${b ? 200 : 255},${b ? 255 : 210},${(0.11 * night).toFixed(3)})`);
          g.addColorStop(1, "rgba(0,0,0,0)");
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.moveTo(0, h * 0.55);
          for (let x = 0; x <= w; x += 24) {
            const y = h * 0.3 + Math.sin(x * 0.006 + time * 0.35 + b * 1.7) * h * 0.07 + b * h * 0.055;
            ctx.lineTo(x, y);
          }
          ctx.lineTo(w, h * 0.55); ctx.closePath(); ctx.fill();
        }
        ctx.restore();
      }

      // sun or moon
      const isDay = dayT < 0.6;
      const p = isDay ? dayT / 0.6 : (dayT - 0.6) / 0.4;
      const px = w * (0.07 + 0.86 * p);
      const py = h * (0.74 - Math.sin(p * Math.PI) * 0.58);
      if (isDay) {
        const glow = ctx.createRadialGradient(px, py, 4, px, py, 68);
        glow.addColorStop(0, "rgba(255,232,160,.42)");
        glow.addColorStop(0.35, "rgba(255,190,90,.12)");
        glow.addColorStop(1, "rgba(255,170,70,0)");
        ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(px, py, 68, 0, 7); ctx.fill();
        ctx.fillStyle = "#fff2c2"; ctx.beginPath(); ctx.arc(px, py, 17, 0, 7); ctx.fill();
      } else {
        const mg = ctx.createRadialGradient(px, py, 2, px, py, 58);
        mg.addColorStop(0, "rgba(215,232,255,.22)");
        mg.addColorStop(0.5, "rgba(170,200,240,.07)");
        mg.addColorStop(1, "rgba(150,180,220,0)");
        ctx.fillStyle = mg; ctx.beginPath(); ctx.arc(px, py, 58, 0, 7); ctx.fill();
        ctx.fillStyle = "#dfe9f7"; ctx.beginPath(); ctx.arc(px, py, 14, 0, 7); ctx.fill();
        ctx.fillStyle = "#c3d2e6";
        ctx.beginPath(); ctx.arc(px - 4, py - 2, 3, 0, 7); ctx.fill();
        ctx.beginPath(); ctx.arc(px + 5, py + 4, 2, 0, 7); ctx.fill();
      }

      // soft sun rays
      if (isDay && dayT > 0.06 && dayT < 0.54) {
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        ctx.translate(px, py);
        ctx.rotate(time * 0.02);
        for (let i = 0; i < 5; i++) {
          ctx.rotate(1.256);
          const g = ctx.createLinearGradient(0, 0, 0, -h * 0.7);
          g.addColorStop(0, "rgba(255,235,170,.035)");
          g.addColorStop(0.5, "rgba(255,210,130,.014)");
          g.addColorStop(1, "rgba(255,190,100,0)");
          ctx.fillStyle = g;
          ctx.beginPath(); ctx.moveTo(-5, 0); ctx.lineTo(5, 0); ctx.lineTo(26, -h * 0.7); ctx.lineTo(-26, -h * 0.7); ctx.closePath(); ctx.fill();
        }
        ctx.restore();
      }

      // sunset / sunrise glow
      const edge = Math.max(clamp01(1 - Math.abs(dayT - 0.02) / 0.07), clamp01(1 - Math.abs(dayT - 0.6) / 0.08));
      if (edge > 0) {
        const eg = ctx.createLinearGradient(0, h * 0.4, 0, h);
        eg.addColorStop(0, "rgba(255,150,80,0)");
        eg.addColorStop(1, "rgba(255,130,70," + (0.38 * edge).toFixed(3) + ")");
        ctx.fillStyle = eg; ctx.fillRect(0, 0, w, h);
      }

      // clouds
      const r = mulberry(99);
      for (let i = 0; i < 7; i++) {
        const bx = r() * (w + 400), by = 30 + r() * 100, sz = 0.6 + r() * 0.8;
        const x = ((bx + time * 5 - camX * 0.05) % (w + 400) + w + 400) % (w + 400) - 200;
        ctx.globalAlpha = 0.10 + dl * 0.20;
        ctx.fillStyle = "#f2f7fb";
        ctx.beginPath();
        ctx.ellipse(x, by, 54 * sz, 14 * sz, 0, 0, 7);
        ctx.ellipse(x + 32 * sz, by - 8 * sz, 32 * sz, 12 * sz, 0, 0, 7);
        ctx.ellipse(x - 36 * sz, by + 3 * sz, 30 * sz, 10 * sz, 0, 0, 7);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // high, slow clouds add depth
      const r2 = mulberry(777);
      for (let i = 0; i < 5; i++) {
        const bx = r2() * (w + 500), by = 20 + r2() * 120, sz = 0.5 + r2() * 0.7;
        const x = ((bx + time * 10 - camX * 0.12) % (w + 500) + w + 500) % (w + 500) - 250;
        ctx.globalAlpha = 0.05 + dl * 0.1;
        ctx.fillStyle = "#eaf4fa";
        ctx.beginPath();
        ctx.ellipse(x, by, 70 * sz, 16 * sz, 0, 0, 7);
        ctx.ellipse(x + 40 * sz, by - 9 * sz, 40 * sz, 13 * sz, 0, 0, 7);
        ctx.ellipse(x - 46 * sz, by + 4 * sz, 36 * sz, 11 * sz, 0, 0, 7);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // parallax hills
      const hill = (base, amp, speed, col, seed) => {
        ctx.beginPath(); ctx.moveTo(0, h);
        for (let x = 0; x <= w; x += 16) {
          const wx = (x + camX * speed) * 0.006 + seed;
          const y = base - (Math.sin(wx) * 0.5 + Math.sin(wx * 2.3 + 1.7) * 0.28 + 0.5) * amp;
          ctx.lineTo(x, y);
        }
        ctx.lineTo(w, h); ctx.closePath(); ctx.fillStyle = col; ctx.fill();
      };
      const far = mixC("#0b1624", "#3d6f7a", dl);
      const midHill = mixC("#0a1420", "#356a6e", dl);
      const near = mixC("#08121c", "#2a565a", dl);
      const fore = mixC("#060e16", "#1f4448", dl);
      hill(h * 0.64, h * 0.2, 0.055, far, 2.1);
      hill(h * 0.7, h * 0.16, 0.12, midHill, 4.2);
      hill(h * 0.77, h * 0.11, 0.23, near, 5.4);
      hill(h * 0.84, h * 0.075, 0.38, fore, 7.1);

      // distant tree line, one more layer of depth
      ctx.fillStyle = mixC("#050d12", "#183c3e", dl);
      for (let x = -30; x < w + 30; x += 26) {
        const wx = (x + camX * 0.32) * 0.01;
        const by = h * 0.84 + Math.sin(wx) * h * 0.015;
        const th = 14 + (Math.sin(wx * 2.7) * 0.5 + 0.5) * 24;
        ctx.beginPath(); ctx.moveTo(x, by + 3); ctx.lineTo(x + 7, by - th); ctx.lineTo(x + 14, by + 3); ctx.closePath(); ctx.fill();
      }

      // low haze
      const haze = ctx.createLinearGradient(0, h * 0.55, 0, h * 0.8);
      haze.addColorStop(0, "rgba(255,255,255,0)");
      haze.addColorStop(1, dl > 0.4 ? "rgba(220,240,245,.14)" : "rgba(120,160,190,.06)");
      ctx.fillStyle = haze; ctx.fillRect(0, h * 0.55, w, h * 0.3);
      drawBirds(ctx, w, h, time, dl);
      drawShootingStar(ctx, w, h, time, night);
    },

    crack(ctx, x, y, s, stage) {
      if (!stage) return;
      ctx.save();
      ctx.strokeStyle = "rgba(10,12,16,.55)";
      ctx.lineWidth = 1;
      const p = [[0.3, 0.2, 0.55, 0.45, 0.45, 0.7], [0.7, 0.3, 0.5, 0.55, 0.8, 0.8], [0.2, 0.7, 0.5, 0.6, 0.7, 0.9]];
      for (let i = 0; i < Math.min(3, stage); i++) {
        const a = p[i];
        ctx.beginPath();
        ctx.moveTo(x + a[0] * s, y + a[1] * s);
        ctx.lineTo(x + a[2] * s, y + a[3] * s);
        if (i > 0) ctx.lineTo(x + a[4] * s, y + a[5] * s);
        ctx.stroke();
      }
      ctx.restore();
    },

    player(ctx, p, t) { return drawPlayer2(ctx, p, t, icons); },

    _playerLegacy(ctx, p, t) {
      const x = p.x, y = p.y, face = p.face || 1;
      const moving = Math.abs(p.vx) > 6 && p.onGround;
      const ph = moving ? Math.sin(t * 13) : 0;
      const stack = p.inv ? p.inv[p.sel] : null;
      const item = stack ? ITEMS[stack.id] : null;
      ctx.save();
      ctx.translate(Math.round(x), Math.round(y));
      ctx.scale(face, 1);
      if (p.invuln > 0 && Math.floor(p.invuln * 18) % 2 === 0) ctx.globalAlpha = 0.55;

      ctx.fillStyle = "rgba(0,0,0,.28)";
      ctx.beginPath(); ctx.ellipse(0, 14.5, 7.5, 2.6, 0, 0, 7); ctx.fill();

      // scarf and pack give the walker a silhouette
      const speed = Math.abs(p.vx);
      const flap = Math.sin(t * 9) * 2 + Math.min(7, speed * 0.035);
      ctx.strokeStyle = "#c9753f"; ctx.lineWidth = 2.4; ctx.lineCap = "round";
      ctx.beginPath(); ctx.moveTo(-4, -4.6); ctx.quadraticCurveTo(-10 - flap, -6 + Math.sin(t * 7) * 2, -15 - flap, -1 + Math.sin(t * 8) * 3); ctx.stroke();
      ctx.strokeStyle = "#f0a76a"; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(-4.4, -4.8); ctx.quadraticCurveTo(-9 - flap, -6.2 + Math.sin(t * 7) * 2, -13 - flap, -2 + Math.sin(t * 8) * 3); ctx.stroke();
      ctx.fillStyle = "#4a3320"; rr(ctx, -7.6, -4, 3.4, 7.5, 1.6); ctx.fill();
      ctx.fillStyle = "#6b4a2c"; rr(ctx, -7.2, -3, 1.2, 6, 0.6); ctx.fill();

      const lift = moving ? Math.abs(ph) * 2 : 0;
      ctx.fillStyle = "#243f47";
      rr(ctx, -4.6, 4.4, 3.6, 9.6 - lift, 1.5); ctx.fill();
      rr(ctx, 1.0, 4.4, 3.6, 9.6 - (moving ? 2 - lift : 0), 1.5); ctx.fill();
      ctx.fillStyle = "#3d2a1c";
      rr(ctx, -4.8, 12.6 - lift, 4.2, 2.2, 1); ctx.fill();
      rr(ctx, 0.8, 12.6 - (moving ? 2 - lift : 0), 4.2, 2.2, 1); ctx.fill();

      const body = ctx.createLinearGradient(0, -6, 0, 6);
      body.addColorStop(0, "#3d8f7c"); body.addColorStop(1, "#276257");
      ctx.fillStyle = body;
      rr(ctx, -5.6, -5.2, 11.2, 11.4, 3.2); ctx.fill();
      ctx.fillStyle = "rgba(255,255,255,.14)";
      rr(ctx, -4.4, -4.4, 2.4, 8.6, 1.2); ctx.fill();
      ctx.fillStyle = "#5a3a22"; ctx.fillRect(-5.4, 1.2, 10.8, 1.6);
      ctx.fillStyle = "#d9a94e"; ctx.fillRect(-0.8, 1.1, 1.8, 1.8);

      ctx.fillStyle = "#d9814e";
      rr(ctx, -3, -5.6, 7.4, 2.2, 1); ctx.fill();

      // head
      ctx.fillStyle = "#e8b98a";
      ctx.beginPath(); ctx.arc(0.8, -9.4, 4.7, 0, 7); ctx.fill();
      ctx.fillStyle = "#f5cfa8";
      ctx.beginPath(); ctx.arc(-0.4, -9.8, 3.9, 0, 7); ctx.fill();
      // hood
      ctx.fillStyle = "#2f6b60";
      ctx.beginPath(); ctx.arc(0.4, -10.2, 5.1, Math.PI * 0.92, Math.PI * 2.05); ctx.fill();
      ctx.fillRect(-4.7, -10.4, 2.6, 5.4);
      ctx.strokeStyle = "rgba(180,240,220,.35)"; ctx.lineWidth = 0.8;
      ctx.beginPath(); ctx.arc(0.4, -10.2, 5.1, Math.PI * 0.92, Math.PI * 2.05); ctx.stroke();
      // eye
      ctx.fillStyle = "#1a2329";
      ctx.beginPath(); ctx.arc(2.7, -9.2, 0.9, 0, 7); ctx.fill();
      ctx.fillStyle = "#cfeeff";
      ctx.beginPath(); ctx.arc(2.9, -9.4, 0.34, 0, 7); ctx.fill();

      // arm and tool
      const swing = p.swing > 0 ? p.swing : 0;
      let ang = -0.35;
      if (swing > 0) ang = -1.7 + (1 - swing) * 2.7;
      const hx = 3.2 + Math.cos(ang) * 6.5;
      const hy = -3.2 + Math.sin(ang) * 6.5;
      ctx.strokeStyle = "#2b6a5f"; ctx.lineWidth = 3; ctx.lineCap = "round";
      ctx.beginPath(); ctx.moveTo(3.0, -3.4); ctx.lineTo(hx, hy); ctx.stroke();
      ctx.fillStyle = "#e8b98a";
      ctx.beginPath(); ctx.arc(hx, hy, 1.7, 0, 7); ctx.fill();

      if (item && (item.kind === "pick" || item.kind === "axe" || item.kind === "sword" || item.kind === "bow" || item.kind === "block" || item.kind === "potion")) {
        const cv = icons[stack.id];
        if (cv && item.kind !== "block") {
          ctx.save();
          ctx.translate(hx, hy);
          ctx.rotate(ang + (swing > 0 ? 0.6 : 1.15));
          ctx.drawImage(cv, -5, -12, 13, 13);
          ctx.restore();
        }
      }
      if (stack && stack.id === "torch") {
        const g = ctx.createRadialGradient(hx, hy, 0, hx, hy, 16);
        g.addColorStop(0, "rgba(255,210,130,.45)");
        g.addColorStop(1, "rgba(255,140,40,0)");
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(hx, hy, 16, 0, 7); ctx.fill();
      }
      if (p.hurtT > 0) {
        ctx.globalAlpha = 0.45 * Math.min(1, p.hurtT * 5);
        ctx.fillStyle = "#ff6a5a";
        rr(ctx, -6, -14, 12, 29, 4); ctx.fill();
        ctx.globalAlpha = 1;
      }
      ctx.restore();
    },

    mob(ctx, m, t) { return drawMob2(ctx, m, t); },

    _mobLegacy(ctx, m, t) {
      const x = m.x, y = m.y, w = m.w, h = m.h;
      ctx.save();
      ctx.translate(Math.round(x), Math.round(y));
      const flash = m.hitT > 0 && Math.floor(m.hitT * 30) % 2 === 0;
      const face = m.face || 1;
      ctx.scale(face, 1);

      if (m.type === "slime") {
        ctx.fillStyle = "rgba(0,0,0,.25)";
        ctx.beginPath(); ctx.ellipse(0, h / 2 + 1, w / 2, 2.2, 0, 0, 7); ctx.fill();
        const sq = 1 + Math.sin(t * 7 + m.seed) * 0.08;
        const g = ctx.createLinearGradient(0, -h * sq, 0, h * sq);
        g.addColorStop(0, flash ? "#ffffff" : "#7ce8b8");
        g.addColorStop(1, flash ? "#ffffff" : "#2e9a78");
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.ellipse(0, h * 0.06, w * 0.52, h * 0.5 * sq, 0, 0, 7); ctx.fill();
        ctx.fillStyle = "rgba(255,255,255,.35)";
        ctx.beginPath(); ctx.ellipse(-w * 0.18, -h * 0.18, w * 0.16, h * 0.12, -0.4, 0, 7); ctx.fill();
        ctx.fillStyle = "#173a33";
        ctx.beginPath(); ctx.arc(2.5, -1, 1.5, 0, 7); ctx.fill();
        ctx.beginPath(); ctx.arc(7.5, -1, 1.5, 0, 7); ctx.fill();
        ctx.strokeStyle = "#173a33"; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.arc(5, 2, 2, 0.2, Math.PI - 0.2); ctx.stroke();
      } else if (m.type === "crawler") {
        ctx.fillStyle = "rgba(0,0,0,.25)";
        ctx.beginPath(); ctx.ellipse(0, h / 2, w / 2, 2, 0, 0, 7); ctx.fill();
        ctx.strokeStyle = flash ? "#fff" : "#3a2f52"; ctx.lineWidth = 1.4;
        for (let i = -2; i <= 2; i++) {
          const off = Math.sin(t * 10 + i) * 1.6;
          ctx.beginPath(); ctx.moveTo(i * 3, 0); ctx.lineTo(i * 3 - 2, h / 2 + 2 + off); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(i * 3, 0); ctx.lineTo(i * 3 + 2, h / 2 + 2 - off); ctx.stroke();
        }
        const g = ctx.createLinearGradient(0, -h / 2, 0, h / 2);
        g.addColorStop(0, flash ? "#fff" : "#8f7ac0"); g.addColorStop(1, flash ? "#fff" : "#5b4a80");
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.ellipse(0, 0, w * 0.48, h * 0.42, 0, 0, 7); ctx.fill();
        ctx.strokeStyle = "rgba(30,24,48,.6)";
        for (let i = -1; i <= 1; i++) { ctx.beginPath(); ctx.arc(0, 0, w * 0.2 * (i + 2), -0.4, 0.4); ctx.stroke(); }
        ctx.fillStyle = "#f0e0ff";
        ctx.beginPath(); ctx.arc(w * 0.26, -2, 1.5, 0, 7); ctx.fill();
      } else if (m.type === "bat") {
        const flap = Math.sin(t * 22 + m.seed) * 0.6;
        ctx.fillStyle = "rgba(0,0,0,.2)";
        ctx.beginPath(); ctx.ellipse(0, 14, 5, 1.6, 0, 0, 7); ctx.fill();
        ctx.fillStyle = flash ? "#fff" : "#5a3f66";
        for (const s of [-1, 1]) {
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.quadraticCurveTo(s * 8, -6 - flap * 8, s * 14, -2 - flap * 5);
          ctx.quadraticCurveTo(s * 10, 2, s * 12, 6);
          ctx.quadraticCurveTo(s * 6, 3, 0, 4);
          ctx.fill();
        }
        ctx.fillStyle = flash ? "#fff" : "#3b2a46";
        ctx.beginPath(); ctx.ellipse(0, 1, 4.2, 5.2, 0, 0, 7); ctx.fill();
        ctx.fillStyle = "#f0d8ff";
        ctx.beginPath(); ctx.arc(1.6, -1, 1.1, 0, 7); ctx.fill();
        ctx.beginPath(); ctx.arc(-1.6, -1, 1.1, 0, 7); ctx.fill();
        ctx.fillStyle = "#2a1c33";
        ctx.beginPath(); ctx.moveTo(-2, 4); ctx.lineTo(-1, 6); ctx.lineTo(0, 4); ctx.fill();
        ctx.beginPath(); ctx.moveTo(2, 4); ctx.lineTo(1, 6); ctx.lineTo(0, 4); ctx.fill();
      } else if (m.type === "shade") {
        const bob = Math.sin(t * 3 + m.seed) * 2;
        ctx.globalAlpha = 0.92;
        ctx.fillStyle = flash ? "#fff" : "#241d33";
        ctx.beginPath();
        ctx.moveTo(-7, 12 + bob);
        ctx.quadraticCurveTo(-9, -2 + bob, 0, -13 + bob);
        ctx.quadraticCurveTo(9, -2 + bob, 7, 12 + bob);
        ctx.lineTo(4, 9 + bob); ctx.lineTo(2, 13 + bob); ctx.lineTo(0, 9 + bob);
        ctx.lineTo(-2, 13 + bob); ctx.lineTo(-4, 9 + bob);
        ctx.closePath(); ctx.fill();
        ctx.strokeStyle = "rgba(120,90,170,.4)"; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(0, -12 + bob); ctx.lineTo(0, 6 + bob); ctx.stroke();
        ctx.fillStyle = "#b9f6ff";
        ctx.beginPath(); ctx.arc(2.6, -5 + bob, 1.3, 0, 7); ctx.fill();
        ctx.beginPath(); ctx.arc(-2.6, -5 + bob, 1.3, 0, 7); ctx.fill();
        ctx.globalAlpha = 1;
      } else if (m.type === "skeleton") {
        ctx.fillStyle = "rgba(0,0,0,.22)";
        ctx.beginPath(); ctx.ellipse(0, h / 2, 5, 1.8, 0, 0, 7); ctx.fill();
        ctx.strokeStyle = flash ? "#fff" : "#cdd5da"; ctx.lineWidth = 2; ctx.lineCap = "round";
        ctx.beginPath(); ctx.moveTo(0, -2); ctx.lineTo(0, 8); ctx.stroke();
        for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(-4, 0 + i * 3); ctx.lineTo(4, 0 + i * 3); ctx.stroke(); }
        ctx.beginPath(); ctx.moveTo(-1, 9); ctx.lineTo(-3, 14); ctx.moveTo(1, 9); ctx.lineTo(3, 14); ctx.stroke();
        ctx.fillStyle = flash ? "#fff" : "#dbe2e6";
        ctx.beginPath(); ctx.arc(0.5, -7, 5, 0, 7); ctx.fill();
        ctx.fillStyle = "#1c2430";
        ctx.beginPath(); ctx.arc(2.4, -7.6, 1.4, 0, 7); ctx.fill();
        ctx.beginPath(); ctx.arc(-1.6, -7.6, 1.4, 0, 7); ctx.fill();
        ctx.fillStyle = "#b7c0c7";
        ctx.beginPath(); ctx.arc(-2, -10, 1.4, 0, 7); ctx.fill();
        ctx.beginPath(); ctx.arc(2.8, -10, 1.4, 0, 7); ctx.fill();
        ctx.fillStyle = "#7a8894"; ctx.fillRect(-1, -3, 2, 2);
      } else if (m.type === "warden") {
        const bob = Math.sin(t * 2) * 1.5;
        ctx.fillStyle = "rgba(0,0,0,.32)";
        ctx.beginPath(); ctx.ellipse(0, h / 2 + 2, w / 2, 4, 0, 0, 7); ctx.fill();
        const phase = m.phase || 1;
        const stone = flash ? "#fff" : phase >= 3 ? "#5a444e" : phase === 2 ? "#4e4862" : "#4a4a5e";
        ctx.fillStyle = "#3a3a4c";
        rr(ctx, -w * 0.3, h * 0.18, w * 0.22, h * 0.34, 4); ctx.fill();
        rr(ctx, w * 0.08, h * 0.18, w * 0.22, h * 0.34, 4); ctx.fill();
        ctx.fillStyle = stone;
        rr(ctx, -w * 0.36, -h * 0.18 + bob, w * 0.72, h * 0.42, 8); ctx.fill();
        rr(ctx, -w * 0.2, -h * 0.48 + bob, w * 0.4, h * 0.32, 7); ctx.fill();
        ctx.fillStyle = "#565670";
        rr(ctx, -w * 0.44, -h * 0.1 + bob, w * 0.18, h * 0.36, 5); ctx.fill();
        rr(ctx, w * 0.26, -h * 0.1 + bob, w * 0.18, h * 0.36, 5); ctx.fill();
        ctx.strokeStyle = flash ? "#fff" : phase >= 3 ? "#ff6a8a" : phase === 2 ? "#b98cff" : "#8f5fd0"; ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-8, -6 + bob); ctx.lineTo(-2, 0 + bob); ctx.lineTo(-6, 6 + bob); ctx.lineTo(2, 12 + bob);
        ctx.moveTo(10, -8 + bob); ctx.lineTo(5, 0 + bob); ctx.lineTo(12, 4 + bob);
        ctx.stroke();
        if (phase >= 3) {
          blob(ctx, 0, -2 + bob, 11, "rgba(255,110,140,.8)", "rgba(180,40,80,0)");
          ctx.strokeStyle = "rgba(255,170,190,.5)"; ctx.lineWidth = 1.4;
          ctx.beginPath(); ctx.arc(0, -2 + bob, 12 + Math.sin(t * 6) * 1.6, 0, 7); ctx.stroke();
        } else if (phase === 2) {
          blob(ctx, 0, -2 + bob, 9.5, "rgba(200,130,255,.8)", "rgba(120,40,180,0)");
        } else {
          blob(ctx, 0, -2 + bob, 8, "rgba(190,110,255,.75)", "rgba(120,40,180,0)");
        }
        ctx.fillStyle = phase >= 3 ? "#ffe0e6" : "#e6c8ff";
        ctx.beginPath(); ctx.arc(0, -2 + bob, 3.4, 0, 7); ctx.fill();
        ctx.fillStyle = phase >= 3 ? "#ff5f7e" : phase === 2 ? "#c98cff" : "#b47cff";
        ctx.beginPath(); ctx.arc(0.5, -h * 0.36 + bob, 3.6, 0, 7); ctx.fill();
        ctx.fillStyle = "#1a1024";
        ctx.beginPath(); ctx.arc(0.5, -h * 0.36 + bob, 1.6, 0, 7); ctx.fill();
      }
      ctx.restore();

      if (m.hp < m.maxHp && !m.dead) {
        const bw = Math.min(38, m.w);
        const bx = Math.round(m.x - bw / 2);
        const by = Math.round(m.y - m.h / 2 - 7);
        ctx.fillStyle = "rgba(0,0,0,.55)";
        ctx.fillRect(bx - 1, by - 1, bw + 2, 5);
        ctx.fillStyle = m.hp / m.maxHp > 0.35 ? "#6ee6a8" : "#ff7a5a";
        ctx.fillRect(bx, by, Math.round(bw * m.hp / m.maxHp), 3);
      }
    },

    drop(ctx, d, t) {
      const cv = icons[d.id];
      if (!cv) return;
      const bob = Math.sin(t * 4 + d.seed) * 1.6;
      ctx.save();
      ctx.translate(Math.round(d.x), Math.round(d.y + bob));
      ctx.shadowColor = "rgba(160,255,220,.55)"; ctx.shadowBlur = 6;
      ctx.drawImage(cv, -8, -8, 16, 16);
      ctx.shadowBlur = 0;
      ctx.restore();
    },

    torchFlame(ctx, x, y, t, seed = 0) {
      const f = 0.75 + Math.sin(t * 11 + seed) * 0.25;
      const px = x + 8, py = y + 5;
      const g = ctx.createRadialGradient(px, py, 0, px, py, 13);
      g.addColorStop(0, `rgba(255,226,150,${(0.45 * f).toFixed(3)})`);
      g.addColorStop(0.45, `rgba(255,150,60,${(0.16 * f).toFixed(3)})`);
      g.addColorStop(1, "rgba(255,120,30,0)");
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(px, py, 13, 0, 7); ctx.fill();
      ctx.fillStyle = `rgba(255,155,60,${(0.85 * f).toFixed(3)})`;
      ctx.beginPath(); ctx.ellipse(px, py - 1, 2.4, 3.8 + f, 0, 0, 7); ctx.fill();
      ctx.fillStyle = `rgba(255,246,210,${(0.9 * f).toFixed(3)})`;
      ctx.beginPath(); ctx.ellipse(px, py, 1.1, 2.2 + f * 0.5, 0, 0, 7); ctx.fill();
    },

    crystalSpark(ctx, x, y, t, seed = 0) {
      const a = 0.35 + 0.65 * Math.max(0, Math.sin(t * 2.1 + seed));
      ctx.save(); ctx.translate(x + 8, y + 8);
      ctx.globalCompositeOperation = "lighter";
      ctx.strokeStyle = `rgba(150,245,255,${(0.55 * a).toFixed(3)})`; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(-6 * a, 0); ctx.lineTo(6 * a, 0); ctx.moveTo(0, -6 * a); ctx.lineTo(0, 6 * a); ctx.stroke();
      ctx.fillStyle = `rgba(220,255,255,${(0.8 * a).toFixed(3)})`;
      ctx.beginPath(); ctx.arc(0, 0, 1.5, 0, 7); ctx.fill();
      ctx.restore();
    },

    furnaceGlow(ctx, x, y, t, seed = 0) {
      const f = 0.7 + Math.sin(t * 9 + seed) * 0.3;
      const g = ctx.createRadialGradient(x + 8, y + 12, 0, x + 8, y + 12, 12);
      g.addColorStop(0, `rgba(255,170,80,${(0.4 * f).toFixed(3)})`);
      g.addColorStop(1, "rgba(255,100,30,0)");
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x + 8, y + 12, 12, 0, 7); ctx.fill();
      ctx.fillStyle = `rgba(255,190,90,${(0.8 * f).toFixed(3)})`;
      ctx.fillRect(x + 5, y + 11, 6, 4);
    },

    sealPulse(ctx, x, y, t) {
      const a = 0.45 + 0.35 * Math.sin(t * 2.4);
      ctx.save(); ctx.translate(x + 8, y + 8);
      ctx.strokeStyle = `rgba(200,130,255,${a.toFixed(3)})`; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.arc(0, 0, 7 + Math.sin(t * 2.4) * 1.2, 0, 7); ctx.stroke();
      ctx.strokeStyle = `rgba(255,240,255,${(a * 0.8).toFixed(3)})`;
      ctx.beginPath(); ctx.arc(0, 0, 3.5, 0, 7); ctx.stroke();
      ctx.restore();
    },

    caveBackdrop(ctx, w, h, time, camX, camY, depth) {
      drawCaveBackdrop(ctx, w, h, time, camX, camY, depth);
    },
    campfireFlame(ctx, x, y, t, seed) { drawCampfire(ctx, x, y, t, seed); },
    glowshroomGlow(ctx, x, y, t, seed) { drawGlowshroom(ctx, x, y, t, seed); },
    vine(ctx, x, y, t, seed) { drawVine(ctx, x, y, t, seed); },
    flower(ctx, x, y, t, seed) { drawFlower(ctx, x, y, t, seed); },
    stalactite(ctx, x, y, t, seed) { drawStalactite(ctx, x, y, t, seed); }
  };

  return art;
}
