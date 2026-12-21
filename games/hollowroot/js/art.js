/* Hollowroot — painted-in-code characters, creatures, boss and sky. */
(function () {
  "use strict";
  const HW = window.HW, T = HW.T;
  const clamp = HW.clamp, lerp = HW.lerp, mtof = null;
  const TAU = Math.PI * 2;

  const SKY_KEYS = [
    { t: 0.00, top: [7, 12, 27], bot: [17, 29, 50], sky: [0.24, 0.30, 0.50], night: 1 },
    { t: 0.20, top: [28, 30, 60], bot: [150, 92, 96], sky: [0.45, 0.40, 0.52], night: 0.62 },
    { t: 0.25, top: [86, 114, 150], bot: [252, 170, 110], sky: [0.82, 0.72, 0.66], night: 0.12 },
    { t: 0.32, top: [96, 164, 214], bot: [255, 224, 176], sky: [1.0, 0.94, 0.86], night: 0 },
    { t: 0.50, top: [70, 158, 226], bot: [168, 222, 246], sky: [1.0, 0.995, 0.97], night: 0 },
    { t: 0.68, top: [92, 154, 206], bot: [252, 212, 160], sky: [1.0, 0.94, 0.86], night: 0 },
    { t: 0.75, top: [64, 86, 144], bot: [250, 140, 96], sky: [0.90, 0.68, 0.55], night: 0.12 },
    { t: 0.82, top: [24, 28, 62], bot: [106, 70, 112], sky: [0.42, 0.37, 0.52], night: 0.66 },
    { t: 0.90, top: [8, 13, 28], bot: [17, 28, 48], sky: [0.24, 0.30, 0.50], night: 1 },
    { t: 1.00, top: [7, 12, 27], bot: [17, 29, 50], sky: [0.24, 0.30, 0.50], night: 1 }
  ];
  function palette(tod) {
    tod = ((tod % 1) + 1) % 1;
    let a = SKY_KEYS[0], b = SKY_KEYS[SKY_KEYS.length - 1];
    for (let i = 0; i < SKY_KEYS.length - 1; i++) {
      if (tod >= SKY_KEYS[i].t && tod <= SKY_KEYS[i + 1].t) { a = SKY_KEYS[i]; b = SKY_KEYS[i + 1]; break; }
    }
    const k = b.t === a.t ? 0 : (tod - a.t) / (b.t - a.t);
    const mix = (x, y) => [lerp(x[0], y[0], k), lerp(x[1], y[1], k), lerp(x[2], y[2], k)];
    const rgb = (c) => "rgb(" + Math.round(c[0]) + "," + Math.round(c[1]) + "," + Math.round(c[2]) + ")";
    const top = mix(a.top, b.top), bot = mix(a.bot, b.bot);
    return { top, bot, sky: mix(a.sky, b.sky), night: lerp(a.night, b.night, k), topCss: rgb(top), botCss: rgb(bot) };
  }

  /* ---------------- parallax sky layers (built once per title/new world) ---------------- */
  function buildLayers(seed) {
    const LW = 1024, LH = 220;
    function mk(draw) {
      const cv = document.createElement("canvas"); cv.width = LW; cv.height = LH;
      const c = cv.getContext("2d"); draw(c); return cv;
    }
    const far = mk((c) => {
      // back ridge
      c.beginPath(); c.moveTo(0, LH);
      for (let x = 0; x <= LW; x += 8) {
        const u = x / LW;
        const y = 142 - 40 * (0.5 + 0.5 * Math.sin(u * TAU + 0.6)) - 24 * (0.5 + 0.5 * Math.sin(u * TAU * 3 + 1.9)) - 10 * (0.5 + 0.5 * Math.sin(u * TAU * 7 + 0.3));
        c.lineTo(x, y);
      }
      c.lineTo(LW, LH); c.closePath();
      const g = c.createLinearGradient(0, 80, 0, LH); g.addColorStop(0, "#7fa5bd"); g.addColorStop(1, "#b6ced8"); c.fillStyle = g; c.fill();
      // lighter snow haze on peaks
      c.fillStyle = "rgba(232,244,248,.5)";
      for (let x = 0; x < LW; x += 8) {
        const u = x / LW;
        const y = 142 - 40 * (0.5 + 0.5 * Math.sin(u * TAU + 0.6)) - 24 * (0.5 + 0.5 * Math.sin(u * TAU * 3 + 1.9)) - 10 * (0.5 + 0.5 * Math.sin(u * TAU * 7 + 0.3));
        if (y < 96) c.fillRect(x, y, 8, Math.max(2, (100 - y) * 0.35));
      }
      // closer ridge
      c.beginPath(); c.moveTo(0, LH);
      for (let x = 0; x <= LW; x += 8) {
        const u = x / LW;
        const y = 166 - 26 * (0.5 + 0.5 * Math.sin(u * TAU + 2.7)) - 16 * (0.5 + 0.5 * Math.sin(u * TAU * 2 + 0.4)) - 8 * (0.5 + 0.5 * Math.sin(u * TAU * 5 + 2.2));
        c.lineTo(x, y);
      }
      c.lineTo(LW, LH); c.closePath();
      const g2 = c.createLinearGradient(0, 110, 0, LH); g2.addColorStop(0, "#5e8aa0"); g2.addColorStop(1, "#9dbdc9"); c.fillStyle = g2; c.fill();
    });
    const mid = mk((c) => {
      c.beginPath(); c.moveTo(0, LH);
      for (let x = 0; x <= LW; x += 8) {
        const u = x / LW;
        const y = 172 - 30 * (0.5 + 0.5 * Math.sin(u * TAU + 0.2)) - 14 * (0.5 + 0.5 * Math.sin(u * TAU * 3 + 1.2)) - 7 * (0.5 + 0.5 * Math.sin(u * TAU * 6 + 2.8));
        c.lineTo(x, y);
      }
      c.lineTo(LW, LH); c.closePath();
      const g = c.createLinearGradient(0, 110, 0, LH); g.addColorStop(0, "#34626d"); g.addColorStop(1, "#47808a"); c.fillStyle = g; c.fill();
      // pines along ridge
      c.fillStyle = "#2c5863";
      for (let i = 0; i < 46; i++) {
        const x = ((i * 47 + seed * 13) % 1024 + 1024) % 1024;
        const u = x / LW;
        const y = 172 - 30 * (0.5 + 0.5 * Math.sin(u * TAU + 0.2)) - 14 * (0.5 + 0.5 * Math.sin(u * TAU * 3 + 1.2)) - 7 * (0.5 + 0.5 * Math.sin(u * TAU * 6 + 2.8));
        const h = 14 + ((i * 7 + seed) % 13);
        for (let k = 0; k < 3; k++) {
          const w = 7 - k * 1.8, yy = y - k * h * 0.28;
          c.beginPath(); c.moveTo(x - w, yy + 2); c.lineTo(x, yy - h * 0.6); c.lineTo(x + w, yy + 2); c.closePath(); c.fill();
        }
        c.fillRect(x - 1, y - 2, 2, 8);
      }
    });
    const near = mk((c) => {
      c.beginPath(); c.moveTo(0, LH);
      for (let x = 0; x <= LW; x += 8) {
        const u = x / LW;
        const y = 182 - 20 * (0.5 + 0.5 * Math.sin(u * TAU + 1.4)) - 11 * (0.5 + 0.5 * Math.sin(u * TAU * 2 + 2.1)) - 6 * (0.5 + 0.5 * Math.sin(u * TAU * 5 + 0.7));
        c.lineTo(x, y);
      }
      c.lineTo(LW, LH); c.closePath();
      const g = c.createLinearGradient(0, 140, 0, LH); g.addColorStop(0, "#173b2e"); g.addColorStop(1, "#1e4a36"); c.fillStyle = g; c.fill();
      const trees = [[70, 1.0], [128, 0.7], [300, 1.2], [352, 0.8], [530, 0.9], [690, 1.15], [745, 0.7], [905, 1.0], [960, 0.75]];
      c.fillStyle = "#123327";
      for (const tr of trees) {
        const x = (tr[0] + (seed % 37));
        const u = x / LW;
        const y = 182 - 20 * (0.5 + 0.5 * Math.sin(u * TAU + 1.4)) - 11 * (0.5 + 0.5 * Math.sin(u * TAU * 2 + 2.1)) - 6 * (0.5 + 0.5 * Math.sin(u * TAU * 5 + 0.7)) + 8;
        const s = tr[1];
        c.fillRect(x - 2 * s, y - 24 * s, 4 * s, 30 * s);
        for (let k = 0; k < 4; k++) {
          const w = (26 - k * 5) * s, yy = y - k * 15 * s - 12 * s;
          c.beginPath(); c.moveTo(x - w, yy + 8 * s); c.lineTo(x, yy - 22 * s); c.lineTo(x + w, yy + 8 * s); c.closePath(); c.fill();
        }
      }
    });
    const rng = HW.mulberry32((seed || 1) ^ 0x51f15e);
    const stars = [];
    for (let i = 0; i < 120; i++) stars.push({ x: rng(), y: rng() * 0.68, s: 0.4 + rng() * 1.2, ph: rng() * TAU, tw: 0.6 + rng() * 2.2 });
    const clouds = [];
    for (let i = 0; i < 8; i++) clouds.push({ x: rng(), y: rng() * 0.7, s: 0.55 + rng() * 0.85, v: 0.4 + rng() * 0.8, a: 0.35 + rng() * 0.35 });
    /* Pre-scale the parallax layers once so the frame loop only blits them 1:1. */
    function scaled(src, s) {
      const cv = document.createElement("canvas");
      cv.width = Math.round(src.width * s); cv.height = Math.round(src.height * s);
      const c = cv.getContext("2d"); c.imageSmoothingEnabled = true; c.drawImage(src, 0, 0, cv.width, cv.height);
      return cv;
    }
    return { far: scaled(far, 1.65), mid: scaled(mid, 1.45), near: scaled(near, 1.28), LW, LH, stars, clouds };
  }

  /* Cached soft glow sprites for the sun and moon. */
  const glowCache = {};
  function glowSprite(rgb) {
    let cv = glowCache[rgb];
    if (!cv) {
      cv = document.createElement("canvas"); cv.width = cv.height = 128;
      const c = cv.getContext("2d");
      const g = c.createRadialGradient(64, 64, 2, 64, 64, 64);
      g.addColorStop(0, "rgba(" + rgb + ",1)"); g.addColorStop(0.42, "rgba(" + rgb + ",0.42)"); g.addColorStop(1, "rgba(" + rgb + ",0)");
      c.fillStyle = g; c.fillRect(0, 0, 128, 128);
      glowCache[rgb] = cv;
    }
    return cv;
  }

  /* Cached sky gradients: the palette only changes slowly through the day. */
  const skyCache = {};
  function skyCanvas(topCss, botCss, VW, VH) {
    const key = topCss + "|" + botCss + "|" + VW + "x" + VH;
    let cv = skyCache[key];
    if (!cv) {
      cv = document.createElement("canvas"); cv.width = VW; cv.height = VH;
      const c = cv.getContext("2d");
      const g = c.createLinearGradient(0, 0, 0, VH);
      g.addColorStop(0, topCss); g.addColorStop(0.62, botCss); g.addColorStop(1, botCss);
      c.fillStyle = g; c.fillRect(0, 0, VW, VH);
      const keys = Object.keys(skyCache); if (keys.length > 20) delete skyCache[keys[0]];
      skyCache[key] = cv;
    }
    return cv;
  }

  function drawLayer(ctx, img, VW, horizonY, camX, factor, scale, bottomPad) {
    const dw = img.width * scale, dh = img.height * scale;
    const off = -(((camX * factor) % dw) + dw) % dw;
    const dy = horizonY - dh + bottomPad;
    for (let x = off - dw; x < VW; x += dw) {
      if (x + dw > 0) ctx.drawImage(img, x, dy, dw + 1, dh);
    }
  }

  /* ---------------- background: sky, sun, moon, clouds, mountains, cave ---------------- */
  function drawBackground(ctx, VW, VH, bg, tod, animT, camX, horizonY, caveAmt) {
    const pal = palette(tod);
    ctx.drawImage(skyCanvas(pal.topCss, pal.botCss, VW, VH), 0, 0);
    const night = pal.night;
    const skyVis = 1 - caveAmt;
    if (skyVis > 0.01) {
      // stars
      if (night > 0.08) {
        for (const s of bg.stars) {
          const sx = ((s.x * VW + camX * 0.012) % VW + VW) % VW;
          const sy = s.y * Math.max(80, Math.min(horizonY - 20, VH * 0.72));
          const a = night * skyVis * (0.45 + 0.55 * Math.sin(animT * s.tw + s.ph));
          if (a <= 0.02) continue;
          ctx.fillStyle = "rgba(231,240,255," + a.toFixed(3) + ")";
          const sz = s.s > 1.15 ? 3 : 2;
          ctx.fillRect(Math.round(sx), Math.round(sy), sz, sz);
          if (s.s > 1.32) { ctx.fillStyle = "rgba(231,240,255," + (a * 0.35).toFixed(3) + ")"; ctx.fillRect(Math.round(sx) - 2, Math.round(sy) + 0.5, 7, 1); ctx.fillRect(Math.round(sx) + 0.5, Math.round(sy) - 2, 1, 7); }
        }
      }
      // sun / moon
      const sunF = (tod - 0.25) / 0.5;
      if (sunF > -0.04 && sunF < 1.04) {
        const u = clamp(sunF, 0, 1);
        const sx = VW * (0.07 + 0.86 * u);
        const sy = horizonY - 26 - Math.sin(u * Math.PI) * Math.min(VH * 0.46, 250);
        const low = 1 - Math.sin(u * Math.PI);
        ctx.save(); ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = 0.42 * (1 - low * 0.25);
        ctx.drawImage(glowSprite("255,226,176"), sx - 160, sy - 160, 320, 320);
        ctx.restore();
        ctx.fillStyle = "rgb(255," + Math.round(243 - low * 55) + "," + Math.round(196 - low * 80) + ")";
        ctx.beginPath(); ctx.arc(sx, sy, 34, 0, TAU); ctx.fill();
        ctx.fillStyle = "rgba(255,255,238,.7)"; ctx.beginPath(); ctx.arc(sx - 8, sy - 8, 20, 0, TAU); ctx.fill();
        // soft god rays fanning down from the sun
        ctx.save(); ctx.globalCompositeOperation = "lighter";
        for (let i = 0; i < 5; i++) {
          const a = 0.55 + i * 0.28 + Math.sin(animT * 0.22 + i * 1.3) * 0.05;
          const len = Math.min(VH * 0.85, 520);
          const rg = ctx.createLinearGradient(sx, sy, sx + Math.cos(a) * len, sy + Math.sin(a) * len);
          const ra = (0.085 * (1 - low * 0.45) * skyVis).toFixed(3);
          rg.addColorStop(0, "rgba(255,236,180," + ra + ")"); rg.addColorStop(1, "rgba(255,236,180,0)");
          ctx.fillStyle = rg;
          ctx.beginPath(); ctx.moveTo(sx, sy);
          ctx.lineTo(sx + Math.cos(a - 0.07) * len, sy + Math.sin(a - 0.07) * len);
          ctx.lineTo(sx + Math.cos(a + 0.07) * len, sy + Math.sin(a + 0.07) * len);
          ctx.closePath(); ctx.fill();
        }
        ctx.restore();
      }
      if (night > 0.05) {
        const mf = tod > 0.75 ? (tod - 0.75) / 0.5 : (tod + 0.25) / 0.5;
        const u = clamp(mf, 0, 1);
        const mx = VW * (0.1 + 0.8 * u), my = horizonY - 36 - Math.sin(u * Math.PI) * Math.min(VH * 0.4, 210);
        ctx.save(); ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = 0.34 * night;
        ctx.drawImage(glowSprite("206,225,255"), mx - 94, my - 94, 188, 188);
        ctx.restore();
        ctx.fillStyle = "rgba(235,240,250," + (0.3 + 0.7 * night).toFixed(3) + ")";
        ctx.beginPath(); ctx.arc(mx, my, 24, 0, TAU); ctx.fill();
        ctx.fillStyle = "rgba(180,194,220,.55)"; ctx.beginPath(); ctx.arc(mx - 8, my - 6, 5, 0, TAU); ctx.arc(mx + 9, my + 7, 3.5, 0, TAU); ctx.arc(mx + 3, my - 11, 2.5, 0, TAU); ctx.fill();
        // soft cut crescent
        ctx.fillStyle = "rgba(18,24,48," + (0.5 * night).toFixed(3) + ")";
        ctx.beginPath(); ctx.arc(mx + 11, my - 6, 20, 0, TAU); ctx.fill();
      }
      // clouds
      const cloudA = (0.32 + 0.36 * (1 - night)) * skyVis;
      for (const c of bg.clouds) {
        const sway = (c.x * (VW + 320) + animT * 6 * c.v + pal.night * 0 - camX * 0.035 * c.s) % (VW + 340);
        const cx = ((sway + VW + 340) % (VW + 340)) - 170;
        const cy = 34 + c.y * Math.max(100, horizonY * 0.52);
        const s = c.s * 46;
        ctx.fillStyle = "rgba(255,244,230," + (cloudA * c.a).toFixed(3) + ")";
        ctx.beginPath();
        ctx.ellipse(cx, cy, s * 1.35, s * 0.38, 0, 0, TAU);
        ctx.ellipse(cx - s * 0.55, cy - s * 0.24, s * 0.58, s * 0.42, 0, 0, TAU);
        ctx.ellipse(cx + s * 0.15, cy - s * 0.38, s * 0.7, s * 0.5, 0, 0, TAU);
        ctx.ellipse(cx + s * 0.78, cy - s * 0.16, s * 0.48, s * 0.34, 0, 0, TAU);
        ctx.fill();
      }
      // birds gliding across the daytime sky
      if (night < 0.45) {
        const birdA = (1 - night / 0.45) * skyVis;
        ctx.lineCap = "round";
        for (let i = 0; i < 5; i++) {
          const bx = ((i * 233 + animT * (13 + i * 3) + camX * 0.04) % (VW + 140)) - 70;
          const by = 54 + i * 29 + Math.sin(animT * 0.7 + i * 1.7) * 11;
          const flap = Math.sin(animT * 6.2 + i * 1.3) * 4.5;
          ctx.strokeStyle = "rgba(28,40,52," + (0.5 * birdA).toFixed(3) + ")"; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.moveTo(bx - 10, by - flap); ctx.quadraticCurveTo(bx - 4, by - 3, bx, by); ctx.quadraticCurveTo(bx + 4, by - 3, bx + 10, by - flap); ctx.stroke();
        }
      }
      // layered mountains & forest
      ctx.save();
      ctx.globalAlpha = skyVis;
      drawLayer(ctx, bg.far, VW, horizonY, camX, 0.07, 1, 30);
      ctx.fillStyle = "rgba(220,228,232,.2)"; ctx.fillRect(0, horizonY - 42, VW, 70);
      drawLayer(ctx, bg.mid, VW, horizonY, camX, 0.16, 1, 40);
      drawLayer(ctx, bg.near, VW, horizonY, camX, 0.3, 1, 50);
      // forest haze below the horizon so valleys and low gaps never show raw sky
      const gy = horizonY + 38;
      if (gy < VH) {
        const hz = ctx.createLinearGradient(0, gy, 0, VH + 20);
        hz.addColorStop(0, "#1a3f30"); hz.addColorStop(0.5, "#132e24"); hz.addColorStop(1, "#0d211a");
        ctx.fillStyle = hz; ctx.fillRect(0, gy, VW, VH - gy + 2);
      }
      ctx.restore();
      // night & sunset washes over layers
      if (night > 0.01) { ctx.fillStyle = "rgba(7,12,30," + (night * 0.46).toFixed(3) + ")"; ctx.fillRect(0, 0, VW, VH); }
      if (caveAmt > 0) { ctx.fillStyle = "rgba(4,9,12," + (caveAmt * 0.96).toFixed(3) + ")"; ctx.fillRect(0, 0, VW, VH); }
    } else {
      ctx.fillStyle = "#050b0d"; ctx.fillRect(0, 0, VW, VH);
    }
    // cave backdrop: deep cool darkness with rock silhouettes and faint mist
    if (caveAmt > 0.03) {
      const cg = ctx.createLinearGradient(0, 0, 0, VH);
      cg.addColorStop(0, "rgba(4,10,12,.5)"); cg.addColorStop(0.55, "rgba(8,17,19,.22)"); cg.addColorStop(1, "rgba(3,7,9,.55)");
      ctx.fillStyle = cg; ctx.fillRect(0, 0, VW, VH);
      // hanging stalactites
      ctx.fillStyle = "rgba(5,10,11," + (0.55 * caveAmt).toFixed(3) + ")";
      for (let i = 0; i < 16; i++) {
        const bx = ((i * 173.3 + (camX * 0.22) % 300) % (VW + 160)) - 80;
        const w = 26 + ((i * 37) % 34), h = 50 + ((i * 53) % 95);
        ctx.beginPath(); ctx.moveTo(bx - w / 2, -6); ctx.lineTo(bx + w / 2, -6); ctx.lineTo(bx + (i % 3 - 1) * 8, h * caveAmt); ctx.closePath(); ctx.fill();
      }
      // rock pillars in back
      ctx.fillStyle = "rgba(6,12,13," + (0.42 * caveAmt).toFixed(3) + ")";
      for (let i = 0; i < 7; i++) {
        const bx = ((i * 331 + (camX * 0.38) % 500 + 800) % (VW + 240)) - 120;
        const w = 70 + ((i * 29) % 60);
        ctx.beginPath(); ctx.moveTo(bx - w / 2, VH + 10); ctx.quadraticCurveTo(bx - w * 0.38, VH * 0.55, bx - 8, VH * 0.28); ctx.quadraticCurveTo(bx + 6, VH * 0.25, bx + w * 0.42, VH * 0.6); ctx.quadraticCurveTo(bx + w * 0.52, VH * 0.8, bx + w / 2, VH + 10); ctx.closePath(); ctx.fill();
      }
    }
  }

  /* ---------------- shared shape helpers ---------------- */
  function rr(ctx, x, y, w, h, r, fill, stroke) {
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y); ctx.lineTo(x + w - r, y); ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r); ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h); ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r); ctx.quadraticCurveTo(x, y, x + r, y); ctx.closePath();
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.stroke(); }
  }
  function oval(ctx, x, y, rx, ry, fill, stroke, lw) {
    ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, TAU);
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw || 1.4; ctx.stroke(); }
  }
  function poly(ctx, pts, fill, stroke, lw) {
    ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
    ctx.closePath();
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw || 1.4; ctx.stroke(); }
  }
  function shadow(ctx, rx, ry, a) { ctx.fillStyle = "rgba(0,0,0," + (a == null ? 0.3 : a) + ")"; ctx.beginPath(); ctx.ellipse(0, 0.5, rx, ry, 0, 0, TAU); ctx.fill(); }

  /* ---------------- held items ---------------- */
  const BLOCK_COLS = { dirt: ["#6f4c31", "#916846", "#4f3521"], stone: ["#6c747c", "#929aa1", "#4b525a"], sand: ["#d8bc7a", "#efdba0", "#b0914f"], planks: ["#b4854c", "#d7a96b", "#7b552d"], brick: ["#a85c48", "#c7795f", "#6a3a30"], wood: ["#6b4628", "#8c5d36", "#472c17"], workbench: ["#d3a267", "#f1c58b", "#8d6037"] };
  function drawHeldItem(ctx, itemId, animT) {
    const it = HW.ITEMS[itemId];
    if (!it) return;
    if (it.tool) {
      ctx.fillStyle = "#7c5431"; rr(ctx, -4, -1.7, 23, 3.4, 1.4);
      ctx.fillStyle = "#b07c4c"; ctx.fillRect(-3, -1.7, 21, 1.1);
      ctx.fillStyle = "#4f341c"; ctx.fillRect(-4, 0.8, 23, 0.9);
      poly(ctx, [[14, -7.6], [19, -7], [23.5, -4], [26, 0], [23.5, 4], [19, 7], [14, 7.6], [17.2, 3.6], [17.2, -3.6]], it.c1, "rgba(22,16,10,.45)", 0.9);
      ctx.strokeStyle = it.c2; ctx.lineWidth = 1.3; ctx.beginPath(); ctx.moveTo(16.5, -5.2); ctx.lineTo(21, -4); ctx.lineTo(24.4, -0.4); ctx.stroke();
    } else if (it.weapon) {
      poly(ctx, [[1, -2.3], [24, -2], [30, 0], [24, 2], [1, 2.3]], it.c1, "rgba(22,16,10,.4)", 0.9);
      ctx.strokeStyle = it.c2; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(2, -1.2); ctx.lineTo(24, -0.9); ctx.lineTo(28.8, 0); ctx.stroke();
      ctx.strokeStyle = "rgba(30,20,10,.22)"; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.moveTo(4, 0.4); ctx.lineTo(21, 0.4); ctx.stroke();
      ctx.fillStyle = "#d7aa54"; rr(ctx, -0.5, -4.8, 2.8, 9.6, 1.1);
      ctx.fillStyle = "#ffe19a"; ctx.fillRect(0.1, -4.2, 1.1, 8.4);
      ctx.fillStyle = "#6f4827"; rr(ctx, -5.5, -1.6, 5, 3.2, 1.2);
      ctx.fillStyle = "#e2b455"; ctx.beginPath(); ctx.arc(-6.2, 0, 2, 0, TAU); ctx.fill();
    } else if (itemId === "torch" || itemId === "lantern") {
      const fl = Math.sin(animT * 13) * 1.1;
      ctx.fillStyle = "#8a5b35"; rr(ctx, -3, -1.6, 14, 3.2, 1.3); ctx.fillStyle = "#b88452"; ctx.fillRect(-2, -1.6, 11, 1);
      oval(ctx, 14, -4, 4.2, 5.6 + fl * 0.4, "#e97b24");
      oval(ctx, 13.4, -4.6, 2.6, 3.8, "#ffcb50");
      oval(ctx, 13, -5, 1.2, 2.1, "#fff6cf");
      if (itemId === "lantern") { ctx.strokeStyle = "#e9c46a"; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(14, 3, 4, 0.2, Math.PI - 0.2); ctx.stroke(); }
    } else if (it.place != null) {
      const pal = BLOCK_COLS[itemId] || ["#8a7c69", "#ab9d86", "#5e5245"];
      ctx.fillStyle = pal[0]; rr(ctx, 2, -6, 10, 10, 1.6);
      ctx.fillStyle = pal[1]; ctx.fillRect(3, -6, 8, 2); ctx.fillRect(2.6, -5, 1.6, 7);
      ctx.fillStyle = pal[2]; ctx.fillRect(10.4, -5.4, 1.6, 8.2); ctx.fillRect(3, 2.4, 8.4, 1.6);
    } else if (it.heal) {
      if (itemId === "apple") {
        oval(ctx, 6, -2.5, 4.6, 4.4, "#d8524a"); oval(ctx, 4.8, -4, 2, 1.6, "#ffae9b");
        ctx.fillStyle = "#6b4528"; ctx.fillRect(5.5, -8, 1.4, 3); ctx.fillStyle = "#6cc267"; oval(ctx, 8.4, -7.2, 2.2, 1.2, "#6cc267");
      } else {
        ctx.fillStyle = "#b8813d"; ctx.fillRect(3, -8, 6, 2); ctx.fillStyle = "#cf9f68"; rr(ctx, 2, -6, 8, 8, 2.5);
        ctx.fillStyle = "#7bd07e"; ctx.fillRect(3.5, -4, 5, 4); ctx.fillStyle = "#e9f5d8"; ctx.fillRect(5.2, -3.6, 1, 3); ctx.fillRect(4.3, -2.6, 3, 1);
      }
    }
  }

  /* ---------------- the Rootling (player) ---------------- */
  /* Drawn with feet at 0,0, facing right. Caller scales and flips. */
  function drawPlayer(ctx, P, itemId, animT) {
    const moving = Math.abs(P.vx) > 14 && P.onGround;
    const air = !P.onGround && !P.inWater;
    const bob = P.onGround ? (moving ? -Math.abs(Math.sin(P.walkT)) * 1.15 : Math.sin(animT * 2.2) * 0.5) : 0;
    const t = P.walkT;
    const sq = P.squash || 0;
    shadow(ctx, 7.5 * (1 + sq * 0.22), 2.1, 0.32);
    ctx.save();
    ctx.scale(1 + sq * 0.16, 1 - sq * 0.2);
    // back arm
    ctx.save();
    ctx.translate(-4.8, -14 + bob); ctx.rotate(0.45 - Math.sin(t) * 0.35 * (moving ? 1 : 0));
    ctx.fillStyle = "#205238"; rr(ctx, -1.2, -1.8, 6.2, 3.8, 1.8);
    ctx.restore();
    // scarf / cape streaming behind
    const wave = Math.sin(animT * 6.5 + t * 0.6);
    const trail = moving ? 3.2 + Math.abs(wave) * 1.6 : (air ? 2 : 0.4);
    poly(ctx, [[-3.5, -17 + bob], [-9 - trail, -15.5 + bob + wave * 0.8], [-12.5 - trail, -10.5 + bob + wave * 1.5], [-7.2, -11.5 + bob], [-3, -12.5 + bob]], "#a95a2c");
    poly(ctx, [[-4, -16.5 + bob], [-8.4 - trail * 0.8, -15.4 + bob + wave * 0.7], [-10.6 - trail * 0.9, -12 + bob + wave * 1.2], [-6.2, -13 + bob], [-3.5, -13.5 + bob]], "#e2a24c");
    // legs
    let bx = -4.2, fx = 1.2, bl = 0, fl = 0;
    if (air) { bx = -4.8; fx = 1.4; bl = 3.2; fl = 5.2; }
    else if (P.inWater) { const k = Math.sin(animT * 6.5); bx = -4.4 - k * 1.5; fx = 1.2 + k * 1.5; bl = 1.2; fl = 1.6; }
    else if (moving) { const s = Math.sin(t); bx = -4.2 - s * 2.2; fx = 1.2 + s * 2.2; bl = Math.max(0, s) * 2.1; fl = Math.max(0, -s) * 2.1; }
    // back leg
    ctx.fillStyle = "#38281c"; rr(ctx, bx, -8 + bob, 3.2, 8 - bl + bob * 0, 1.2);
    ctx.fillStyle = "#5a402b"; ctx.fillRect(bx + 0.5, -7 + bob, 1, 4);
    ctx.fillStyle = "#241910"; rr(ctx, bx - 0.3, -1.8 - bl, 4.4, 2.2, 1);
    // front leg
    ctx.fillStyle = "#483324"; rr(ctx, fx, -8 + bob, 3.2, 8 - fl, 1.2);
    ctx.fillStyle = "#6f5137"; ctx.fillRect(fx + 0.5, -7 + bob, 1, 4);
    ctx.fillStyle = "#2b1e15"; rr(ctx, fx - 0.2, -1.8 - fl, 4.6, 2.2, 1);
    // satchel on back
    rr(ctx, -8.4, -14.2 + bob, 4.4, 6, 1.8, "#76502f", "#3d2917");
    ctx.fillStyle = "#9a6c43"; ctx.fillRect(-8, -13.6 + bob, 3.6, 1.8); ctx.fillStyle = "#e9c46a"; ctx.fillRect(-7.2, -11.8 + bob, 1.6, 1.6);
    // torso / vest
    rr(ctx, -5.8, -17.2 + bob, 11.8, 10.2, 3.2, "#2e6b47", "#163623", 1);
    ctx.fillStyle = "#468d60"; rr(ctx, -4.8, -16.6 + bob, 3.4, 8, 1.4);
    ctx.fillStyle = "#1e4a33"; ctx.fillRect(3.4, -15.4 + bob, 2, 7.6);
    // diagonal strap
    ctx.strokeStyle = "#6c4729"; ctx.lineWidth = 1.9; ctx.beginPath(); ctx.moveTo(-4.6, -16 + bob); ctx.lineTo(3.8, -9.2 + bob); ctx.stroke();
    // belt
    ctx.fillStyle = "#55371f"; ctx.fillRect(-5.7, -9.2 + bob, 11.4, 2.1);
    ctx.fillStyle = "#e9c46a"; rr(ctx, 1.2, -9.8 + bob, 2.6, 3.2, 0.8);
    // head / hood
    ctx.fillStyle = "#183c2b"; poly(ctx, [[-6.4, -22.8 + bob], [-9.2, -20.6 + bob], [-6.2, -19.4 + bob]], "#183c2b");
    rr(ctx, -6.8, -26.2 + bob, 13.6, 11.4, 4.6, "#245b3d", "#122e20", 1);
    poly(ctx, [[-5.8, -24.4 + bob], [5.4, -25 + bob], [6.2, -22 + bob], [4.4, -17.2 + bob], [-4.4, -17 + bob], [-6.2, -20.6 + bob]], "#347650");
    // hood highlight & sprout
    ctx.fillStyle = "#5da96d"; rr(ctx, -4.2, -25.2 + bob, 6.6, 1.8, 0.9);
    ctx.fillStyle = "#3f8759"; ctx.fillRect(-5.6, -22.8 + bob, 1.8, 4.4);
    ctx.fillStyle = "#6ac16f"; ctx.fillRect(-2.4, -28.4 + bob, 1.6, 3); oval(ctx, -3.8, -28.6 + bob, 2.1, 1.2, "#7fd079"); oval(ctx, -0.6, -29.4 + bob, 2.1, 1.2, "#96e089");
    // hood trim
    ctx.fillStyle = "#8bd07a"; rr(ctx, 4.1, -24.2 + bob, 1.7, 6.6, 0.8);
    // face opening
    rr(ctx, 0.1, -23.6 + bob, 4.7, 6.4, 2.4, "#f2cfa2");
    ctx.fillStyle = "#d9ab7d"; ctx.fillRect(3.5, -22.8 + bob, 1.1, 5);
    // eye (blinks now and then; squeezed shut when hurt)
    const blink = Math.sin(animT * 1.7 + 0.4) > 0.975;
    if (P.hurtT > 0.04) {
      ctx.strokeStyle = "#1b1410"; ctx.lineWidth = 1.1; ctx.beginPath(); ctx.moveTo(2.5, -21.4 + bob); ctx.lineTo(4.2, -20.2 + bob); ctx.moveTo(4.2, -21.4 + bob); ctx.lineTo(2.5, -20.2 + bob); ctx.stroke();
    } else if (blink) {
      ctx.fillStyle = "#1b1410"; ctx.fillRect(2.6, -20.6 + bob, 1.8, 0.8);
    } else {
      ctx.fillStyle = "#1b1410"; rr(ctx, 2.7, -21.7 + bob, 1.5, 2.4, 0.6);
      ctx.fillStyle = "#fff6dc"; ctx.fillRect(3.35, -21.5 + bob, 0.6, 0.7);
    }
    ctx.fillStyle = "#e59b7b"; ctx.fillRect(1.2, -18.8 + bob, 1.5, 1);
    // arm holding item (drawn in front)
    let armAngle;
    if (P.attackT > 0) {
      const p = 1 - clamp(P.attackT / 0.26, 0, 1);
      if (p < 0.24) armAngle = lerp(-1.3, -2.6, p / 0.24);
      else { const e = 1 - Math.pow(1 - Math.min(1, (p - 0.24) / 0.52), 3); armAngle = lerp(-2.6, 1.0, e); }
    } else if (P.mining) {
      armAngle = -0.45 + Math.sin(animT * 15) * 0.72;
    } else if (air) armAngle = -0.95;
    else if (P.inWater) armAngle = -0.3 + Math.sin(animT * 5) * 0.2;
    else {
      const it = HW.ITEMS[itemId];
      if (it && it.tool) armAngle = -1.18 + Math.sin(animT * 2.2) * 0.05;
      else if (it && it.weapon) armAngle = -2.05 + Math.sin(animT * 2.2) * 0.05;
      else armAngle = 0.62 + (moving ? Math.sin(t) * 0.2 : Math.sin(animT * 2.2) * 0.05);
    }
    ctx.save();
    ctx.translate(2.4, -14.2 + bob); ctx.rotate(armAngle);
    rr(ctx, -1.8, -2.3, 7.6, 4.6, 2, "#3b8056", "#173b29", 0.8);
    ctx.fillStyle = "#e9c46a"; ctx.fillRect(-1.2, -2.1, 1.3, 4.2);
    rr(ctx, 5, -2.1, 3.6, 4.2, 1.7, "#f2cfa2");
    ctx.translate(7.4, 0);
    drawHeldItem(ctx, itemId, animT);
    ctx.restore();
    ctx.restore();
  }

  /* ---------------- creatures ---------------- */
  function drawBramble(ctx, e, animT) {
    const sq = e.squash || 0, hop = e.onGround ? 0 : 1;
    shadow(ctx, 9 * (1 - hop * 0.35), 2.4, 0.28 - hop * 0.1);
    ctx.save();
    ctx.scale(1 + sq * 0.18, 1 - sq * 0.24);
    // back leaves
    oval(ctx, -4.5, -15, 3.4, 2.2, "#3d8a4d"); ctx.save(); ctx.translate(-4.5, -15); ctx.rotate(-0.5); oval(ctx, 0, 0, 4, 2, "#59ae5e"); ctx.restore();
    // body blob
    oval(ctx, 0, -8.2, 10.2, 8.2, "#1e3d2c");
    oval(ctx, 0, -8.2, 8.8, 6.9, "#4b8f54");
    oval(ctx, 1.2, -7.4, 6.2, 4.4, "#6fb866");
    oval(ctx, 2.4, -5.6, 4.4, 2.7, "#95d27d");
    oval(ctx, -3.4, -12, 3.2, 1.7, "#a9e08c");
    // leaves on top
    ctx.save(); ctx.translate(2, -15.4); ctx.rotate(0.5); oval(ctx, 0, 0, 4.2, 2.1, "#4c9d55"); oval(ctx, -0.6, -0.5, 2.4, 0.9, "#86d478"); ctx.restore();
    oval(ctx, -2.4, -15.2, 3.4, 1.8, "#63b65f");
    // thorn nubs
    poly(ctx, [[-7.4, -10.5], [-10.6, -11.8], [-8, -8.4]], "#3f7f4a");
    poly(ctx, [[7.4, -9], [10.6, -10.4], [8.2, -6.8]], "#3f7f4a");
    // eyes (facing right, blink now and then)
    const blink = Math.sin(animT * 2.1 + (e.phase || 0)) > 0.95;
    ctx.fillStyle = "#152a1d";
    if (blink) { ctx.fillRect(1.1, -9.6, 2.3, 0.9); ctx.fillRect(5.9, -9.6, 2.3, 0.9); }
    else { rr(ctx, 1.1, -11, 2.3, 3.5, 1.1); rr(ctx, 5.9, -11, 2.3, 3.5, 1.1); ctx.fillStyle = "#fff2cf"; ctx.fillRect(2.2, -10.6, 0.9, 1.1); ctx.fillRect(7, -10.6, 0.9, 1.1); }
    ctx.strokeStyle = "#21472e"; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(0.6, -12.5); ctx.lineTo(3.7, -11.8); ctx.moveTo(9.4, -12.5); ctx.lineTo(6.4, -11.9); ctx.stroke();
    // little mouth
    ctx.strokeStyle = "#234a30"; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(5.2, -6.1, 1.8, 0.15, Math.PI - 0.4); ctx.stroke();
    if (e.flash > 0) { ctx.fillStyle = "rgba(255,255,255,.55)"; oval(ctx, 0, -8.2, 10, 8, "rgba(255,255,255,.5)"); }
    ctx.restore();
  }

  function drawMossback(ctx, e, animT) {
    const hop = e.onGround ? 0 : 1;
    shadow(ctx, 8.5, 2.2, 0.26 * (1 - hop * 0.4));
    const sq = e.squash || 0;
    ctx.save(); ctx.scale(1 + sq * 0.14, 1 - sq * 0.2);
    // tiny legs
    ctx.fillStyle = "#3a2c1d"; ctx.fillRect(-5.5, -4.5, 2.4, 4.5 - (hop ? 1.5 : 0)); ctx.fillRect(3.2, -4.5, 2.4, 4.5 - (hop ? 1.2 : 0));
    // body
    oval(ctx, 0, -8.6, 9, 6.2, "#3c4c2e");
    oval(ctx, 0, -8.8, 8, 5.1, "#648052");
    oval(ctx, 1.6, -7.6, 5, 3.2, "#a7b689");
    // moss cap
    oval(ctx, -1.2, -12.6, 6.8, 3, "#4c8d4f"); oval(ctx, -2.6, -13.4, 4.2, 1.8, "#7cc46c");
    oval(ctx, -5, -12, 2.2, 1.4, "#3d7b47"); oval(ctx, 3.4, -12.6, 2.8, 1.3, "#5fae5c");
    ctx.save(); ctx.translate(-1.5, -15.6); ctx.rotate(-0.35); oval(ctx, 0, 0, 3, 1.5, "#7acc72"); ctx.restore();
    // face (blinks, ears twitch)
    const blink = Math.sin(animT * 1.6 + (e.phase || 0) * 2) > 0.94;
    if (blink) { ctx.fillStyle = "#1d1a12"; ctx.fillRect(4.6, -8.8, 1.8, 0.7); }
    else { ctx.fillStyle = "#1d1a12"; oval(ctx, 5.4, -9, 1.2, 1.5, "#1d1a12"); ctx.fillStyle = "#fff3d4"; ctx.fillRect(5.8, -9.5, 0.7, 0.7); }
    const twitch = Math.sin(animT * 3.1 + (e.phase || 0)) * 0.5;
    oval(ctx, 2.2, -13.6 + twitch, 1.6, 2.2, "#4c8d4f"); oval(ctx, 2.4, -13.8 + twitch, 0.9, 1.2, "#7cc46c");
    oval(ctx, 8.8, -7.8, 1.8, 1.5, "#3d3024"); // nose
    ctx.fillStyle = "#e4a681"; oval(ctx, 3, -6.6, 1.6, 1, "rgba(228,166,129,.75)");
    // tail nub
    ctx.fillStyle = "#5c7a4d"; oval(ctx, -8.8, -8.4, 2.2, 1.8, "#5c7a4d");
    ctx.restore();
  }

  function drawDuskwing(ctx, e, animT) {
    const flap = Math.sin(animT * 17 + (e.phase || 0));
    const tilt = clamp((e.vx || 0) * 0.006, -0.35, 0.35);
    ctx.save(); ctx.rotate(tilt);
    // wings
    for (const side of [-1, 1]) {
      ctx.save(); ctx.scale(side, 1); ctx.rotate(-flap * 0.45);
      poly(ctx, [[1.5, -2], [8, -10 - flap * 3.5], [15.5, -9 - flap * 4], [12.5, -4.5 - flap * 1.5], [16, -2.5 - flap * 2], [10, -0.5], [12, 3 - flap], [6, 2.4], [1.5, 1.5]], "#34265a", "#1c1333", 1);
      poly(ctx, [[3, -1], [8, -7 - flap * 2.6], [12.5, -6.4 - flap * 2.8], [9.6, -2.4 - flap], [5, 0.8]], "#6550a2");
      ctx.strokeStyle = "#291d48"; ctx.lineWidth = 0.9; ctx.beginPath(); ctx.moveTo(7, -6 - flap * 2.4); ctx.lineTo(4.4, 0.4); ctx.moveTo(10.6, -5 - flap * 2.3); ctx.lineTo(8.6, 1.1); ctx.stroke();
      ctx.restore();
    }
    // body
    oval(ctx, 0, 0, 5.3, 6.2, "#241938");
    oval(ctx, 0, -0.4, 4.2, 5, "#3e2c68");
    oval(ctx, 0.8, 1.6, 2.4, 3, "#6b52a4");
    // ears
    poly(ctx, [[-3.6, -4.8], [-4.6, -10.4], [-0.6, -5.7]], "#2a1d46");
    poly(ctx, [[3.6, -4.8], [4.8, -10.2], [0.9, -5.7]], "#2a1d46");
    // eyes (face right, glow pulses)
    const eyeP = 0.65 + 0.35 * Math.sin(animT * 6 + (e.phase || 0));
    ctx.save(); ctx.shadowColor = "#ff6fd8"; ctx.shadowBlur = 6 * eyeP;
    ctx.fillStyle = "#ff6fd8"; oval(ctx, 1.1, -1.8, 1.35, 2, "#ff6fd8"); oval(ctx, 4, -2, 1.15, 1.8, "#ff6fd8");
    ctx.restore();
    ctx.fillStyle = "#fff0ff"; ctx.fillRect(1.3, -2.6, 0.7, 0.9); ctx.fillRect(4.1, -2.8, 0.6, 0.8);
    // fangs
    ctx.fillStyle = "#f4eedc"; poly(ctx, [[1.4, 2.6], [2.5, 4.7], [3.2, 2.8]], "#f4eedc"); poly(ctx, [[3.8, 2.8], [4.8, 4.4], [5.2, 2.4]], "#f4eedc");
    if (e.flash > 0) oval(ctx, 0, -0.5, 10, 8, "rgba(255,255,255,.45)");
    ctx.restore();
  }

  function drawHusk(ctx, e, animT) {
    const tele = e.state === "tele", lunge = e.state === "lunge";
    const moving = Math.abs(e.vx) > 6;
    const step = moving ? Math.sin(e.walkT || 0) : Math.sin(animT * 1.4 + (e.phase || 0)) * 0.15;
    const bob = moving ? -Math.abs(step) * 1.2 : 0;
    shadow(ctx, 11.5, 2.8, 0.34);
    // back arm (club)
    ctx.save(); ctx.translate(-8, -23 + bob); ctx.rotate(tele ? -2.2 : (lunge ? 1.0 : 0.65 + step * 0.25));
    rr(ctx, -2, -2.2, 13, 4.6, 2, "#4f5557", "#282c2d", 1);
    rr(ctx, 8, -5, 7.5, 10, 2.4, "#60686a", "#282c2d", 1); ctx.fillStyle = "#7e8789"; ctx.fillRect(9, -4, 4, 2); ctx.fillStyle = "#3d4446"; ctx.fillRect(11.5, 1, 3, 1.5);
    ctx.restore();
    // legs
    const l1 = moving ? -step * 2.4 : 0, l2 = moving ? step * 2.4 : 0;
    ctx.fillStyle = "#393f41"; rr(ctx, -7 + l1, -13, 5.4, 13 - Math.max(0, -step) * 1.5, 1.6, "#3c4245", "#1d2122", 1);
    rr(ctx, 1.6 + l2, -13, 5.4, 13 - Math.max(0, step) * 1.5, 1.6, "#474e51", "#1d2122", 1);
    ctx.fillStyle = "#5d6669"; ctx.fillRect(-6.6 + l1, -11.5, 2, 6); ctx.fillRect(2 + l2, -11.5, 2, 6);
    // torso stone slab
    rr(ctx, -10, -29 + bob, 20, 17, 4.5, "#4a5153", "#202425", 1.2);
    rr(ctx, -8.6, -27.6 + bob, 17, 6.5, 2.6, "#626b6d");
    ctx.fillStyle = "#737d7f"; ctx.fillRect(-7, -27 + bob, 4, 11); ctx.fillRect(1, -25 + bob, 3, 4);
    ctx.fillStyle = "#343a3c"; ctx.fillRect(5.4, -25 + bob, 2.6, 10); ctx.fillRect(-4, -17 + bob, 7, 2);
    // cracks & moss
    ctx.strokeStyle = "#262b2c"; ctx.lineWidth = 1.1; ctx.beginPath(); ctx.moveTo(-3, -24 + bob); ctx.lineTo(-1, -20 + bob); ctx.lineTo(-3, -17 + bob); ctx.moveTo(7, -26 + bob); ctx.lineTo(6, -21 + bob); ctx.stroke();
    oval(ctx, -6.6, -28.4 + bob, 4, 1.8, "#568c58"); oval(ctx, -8.8, -27 + bob, 2, 2.4, "#3f734c");
    // head
    rr(ctx, -6, -38.5 + bob, 13.5, 10.6, 3.6, "#464d50", "#1e2223", 1.2);
    rr(ctx, -4.6, -37 + bob, 11, 3.2, 1.4, "#687174");
    // horns
    poly(ctx, [[-4.6, -37.8 + bob], [-8.6, -44.8 + bob], [-1.6, -38.8 + bob]], "#303638", "#1a1d1e", 0.9);
    poly(ctx, [[4.2, -37.8 + bob], [9.2, -43.4 + bob], [7.2, -37 + bob]], "#303638", "#1a1d1e", 0.9);
    // face plate + eyes
    ctx.fillStyle = "#2d3335"; rr(ctx, -2.4, -35 + bob, 9.2, 4.6, 1.6);
    const glow = tele || lunge ? "#ffd06a" : "#ff9a3c";
    ctx.save(); ctx.shadowColor = "#ff8c32"; ctx.shadowBlur = tele ? 10 : 5; ctx.fillStyle = glow; rr(ctx, 0.2, -34 + bob, 2.4, 2.2, 0.8); rr(ctx, 4.4, -34 + bob, 2.2, 2.2, 0.8); ctx.restore();
    ctx.strokeStyle = "#22282a"; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(-0.6, -34.6 + bob); ctx.lineTo(3, -33.6 + bob); ctx.moveTo(7.2, -34.6 + bob); ctx.lineTo(4.2, -33.6 + bob); ctx.stroke();
    if (tele) {
      ctx.fillStyle = "rgba(255,170,80,.85)";
      for (let i = 0; i < 3; i++) { const a = animT * 6 + i * 2.1; ctx.fillRect(Math.cos(a) * 13, -36 + Math.sin(a) * 5, 2, 2); }
    }
    if (e.flash > 0) { rr(ctx, -10, -38 + bob, 20, 38, 5, "rgba(255,255,255,.45)"); }
  }

  /* ---------------- The Rootbound Warden (boss) ---------------- */
  /* Feet at 0,0, facing right. About 66 wide and 104 tall. */
  function drawBoss(ctx, B, animT) {
    const st = B.state, dead = B.dead || st === "dead", enr = !!B.enraged;
    const slamTele = st === "slamTele", slamHit = st === "slamHit", charging = st === "charge", chargeTele = st === "chargeTele", stunned = st === "stunned";
    const spit = st === "spitTele" || st === "spit", intro = st === "intro";
    const bob = dead ? 0 : Math.sin(animT * 2.0) * 1.1 + (stunned ? 2.5 : 0);
    const coreCol = dead ? ["#f0c95b", "#ffe9a0", "#fffbe8"] : enr ? ["#ff5a36", "#ff9a56", "#ffe0b8"] : ["#ff9c38", "#ffc95c", "#fff3c4"];
    shadow(ctx, 36, 5.5, 0.4);
    if (slamHit) {
      ctx.strokeStyle = "rgba(20,12,8,.75)"; ctx.lineWidth = 2.2; ctx.lineCap = "round";
      for (let i = 0; i < 7; i++) {
        const a = -0.2 + i * 0.42, len = 26 + (i % 3) * 9;
        ctx.beginPath(); ctx.moveTo(Math.cos(a) * 18, 2); ctx.lineTo(Math.cos(a) * (18 + len), 2 + Math.sin(a) * 3 + (i % 2 ? 2 : -1)); ctx.stroke();
      }
    }
    ctx.save();
    if (dead) ctx.rotate(-0.11);
    else if (charging) ctx.rotate(-0.07);
    else if (chargeTele) ctx.translate(Math.sin(animT * 48) * 0.9, 0);
    else if (intro) ctx.translate(Math.sin(animT * 52) * 1.1, Math.cos(animT * 44) * 0.7);
    // ---- back root legs ----
    const legL = poly(ctx, [[-22, -26], [-34, -10], [-36, -1], [-25, 0], [-17, -4], [-15, -18]], "#3a2619", "#170e09", 1.6);
    const legR = poly(ctx, [[13, -20], [20, -5], [35, -2], [37, 4], [24, 6], [9, 2], [7, -14]], "#493021", "#170e09", 1.6);
    ctx.fillStyle = "#5d3f2a"; ctx.fillRect(-28, -7, 8, 2.4); ctx.fillRect(18, 0, 10, 2.2);
    // ---- crown branches & leaves (behind trunk) ----
    const leafA = dead ? "#8f8a3f" : enr ? "#a64a32" : "#3f824e";
    const leafB = dead ? "#f0c95b" : enr ? "#df7a3b" : "#6bbb5d";
    const leafC = dead ? "#ffe9a0" : enr ? "#f1a94d" : "#9ade7c";
    function branch(pts, w) {
      ctx.strokeStyle = "#1b100b"; ctx.lineWidth = w + 2.6; ctx.lineCap = "round"; ctx.lineJoin = "round";
      ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]); ctx.stroke();
      ctx.strokeStyle = "#4d3322"; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]); ctx.stroke();
    }
    ctx.save(); ctx.translate(0, bob * 0.4);
    branch([[-17, -74], [-31, -88], [-36, -104], [-28, -112]], 6.5);
    branch([[-31, -88], [-44, -92], [-49, -99]], 4.2);
    branch([[-34, -98], [-24, -103], [-20, -108]], 3.6);
    branch([[17, -74], [32, -88], [38, -102], [50, -108]], 6.5);
    branch([[32, -88], [44, -84], [51, -89]], 4.2);
    branch([[36, -97], [29, -104], [26, -110]], 3.6);
    // leaf clusters green -> autumn
    const cl = [[-36, -110, 9, 5.5], [-47, -96, 8, 4.6], [-24, -106, 7, 4.5], [51, -107, 10, 6], [49, -88, 8, 4.8], [29, -110, 7, 4.4], [-17, -84, 8, 4.2], [22, -86, 8, 4.2]];
    for (let i = 0; i < cl.length; i++) {
      const c = cl[i], sw = Math.sin(animT * 1.7 + i * 0.9) * 1.3;
      oval(ctx, c[0] + sw, c[1], c[2], c[3], i % 2 ? leafA : leafB);
      oval(ctx, c[0] + sw - c[2] * 0.25, c[1] - c[3] * 0.35, c[2] * 0.55, c[3] * 0.45, leafC);
    }
    if (dead || B.bloom) {
      for (let i = 0; i < 5; i++) { const a = animT * 0.8 + i * 1.3; ctx.fillStyle = i % 2 ? "#ffe9a0" : "#ffd06a"; ctx.fillRect(Math.cos(a) * (44 + i * 3), -96 + Math.sin(a * 1.7) * 12, 3, 3); }
    }
    ctx.restore();
    // ---- back arm ----
    ctx.save(); ctx.translate(-23, -62 + bob * 0.5); ctx.rotate(0.45 + Math.sin(animT * 1.5) * 0.08);
    rr(ctx, -3, -6.5, 27, 13, 6.2, "#4b3221", "#1a100a", 1.5); rr(ctx, -1, -4.4, 22, 2.4, 1.2, "#6b4b33");
    ctx.save(); ctx.translate(23, 0); ctx.rotate(0.5); rr(ctx, -1, -6, 24, 12, 5.8, "#553a26", "#1a100a", 1.5);
    poly(ctx, [[21, -6], [31, -9], [28, -2], [34, 0], [27, 3], [29, 8], [20, 5]], "#4b3221", "#1a100a", 1.2);
    ctx.restore(); ctx.restore();
    // ---- trunk body ----
    ctx.save(); ctx.translate(0, bob);
    ctx.beginPath();
    ctx.moveTo(-23, -20); ctx.quadraticCurveTo(-27, -36, -27, -50); ctx.quadraticCurveTo(-27, -68, -18, -78); ctx.quadraticCurveTo(-10, -86, 0, -85); ctx.quadraticCurveTo(11, -86, 18, -78); ctx.quadraticCurveTo(27, -68, 27, -50); ctx.quadraticCurveTo(27, -36, 23, -20);
    ctx.quadraticCurveTo(16, -13, 9, -17); ctx.quadraticCurveTo(0, -11, -9, -17); ctx.quadraticCurveTo(-17, -13, -23, -20); ctx.closePath();
    ctx.fillStyle = "#4d3322"; ctx.fill(); ctx.strokeStyle = "#1a100a"; ctx.lineWidth = 2.6; ctx.lineJoin = "round"; ctx.stroke();
    // bark panels / highlights
    ctx.fillStyle = "#644631"; rr(ctx, -20, -72, 9, 47, 4); ctx.fillStyle = "#5c3f2b"; rr(ctx, 10, -68, 10, 42, 4);
    ctx.fillStyle = "#75543a"; ctx.fillRect(-10, -80, 16, 3); ctx.fillRect(-22, -44, 3, 16); ctx.fillRect(18, -46, 3, 15);
    ctx.strokeStyle = "#322015"; ctx.lineWidth = 1.6;
    for (const bx of [-17, -11, 13, 18]) {
      ctx.beginPath(); ctx.moveTo(bx, -74 + ((bx + 20) % 7)); ctx.bezierCurveTo(bx + 2, -62, bx - 2, -50, bx + 1, -38); ctx.stroke();
    }
    ctx.beginPath(); ctx.moveTo(-7, -78); ctx.lineTo(-5, -69); ctx.moveTo(4, -80); ctx.lineTo(2, -71); ctx.stroke();
    // moss on shoulders
    oval(ctx, -19, -74, 7, 3.4, "#4f8b58"); oval(ctx, -22, -66, 3, 5, "#3e7350"); oval(ctx, 18, -72, 6.5, 3.2, "#588f52");
    oval(ctx, -19.5, -75.6, 4, 1.4, "#7cc16d"); oval(ctx, 17.4, -73.6, 3.4, 1.2, "#86ca76");
    // hollow chest & core
    oval(ctx, 0, -47, 16.5, 19.5, "#1b100b", "#120a06", 2);
    oval(ctx, 0, -47, 12.5, 15, enr ? "#3c1610" : "#2c1c12");
    const pulse = 1 + Math.sin(animT * (enr ? 7 : 3.6)) * 0.07 + (spit ? Math.sin(animT * 24) * 0.06 : 0);
    if (!dead) {
      ctx.strokeStyle = coreCol[0]; ctx.lineWidth = 2.2; ctx.globalAlpha = 0.7;
      for (let i = 0; i < 4; i++) { const a = 0.6 + i * 1.55; ctx.beginPath(); ctx.moveTo(Math.cos(a) * 9, -47 + Math.sin(a) * 10); ctx.lineTo(Math.cos(a + 0.15) * 14, -47 + Math.sin(a + 0.15) * 16); ctx.stroke(); }
      ctx.globalAlpha = 1;
    }
    oval(ctx, 0, -47, 11.2 * pulse, 13.4 * pulse, dead ? "#6d5c2e" : coreCol[0]);
    oval(ctx, -1.2, -48.2, 8 * pulse, 9.8 * pulse, dead ? "#a39250" : coreCol[1]);
    oval(ctx, -2.2, -49.8, 4.6 * pulse, 5.6 * pulse, dead ? "#e7d28a" : coreCol[2]);
    if (!dead) {
      ctx.fillStyle = "rgba(255,255,255,.85)"; oval(ctx, -4, -52, 2.2, 2.8, "rgba(255,255,255,.85)");
      if (spit) { for (let i = 0; i < 6; i++) { const a = animT * 9 + i * 1.05; ctx.fillStyle = i % 2 ? coreCol[1] : coreCol[2]; ctx.fillRect(Math.cos(a) * (15 + i % 2 * 3), -47 + Math.sin(a) * (17 + i % 2 * 3), 2.4, 2.4); } }
    }
    // eye sockets & face
    ctx.fillStyle = "#1d120c"; rr(ctx, -15, -74, 11, 8, 3); rr(ctx, 4, -74, 11, 8, 3);
    if (!dead) {
      const eye = enr ? "#ff6e4d" : "#ffc65c";
      ctx.save(); ctx.shadowColor = eye; ctx.shadowBlur = 8; ctx.fillStyle = eye;
      rr(ctx, -12.5, -71.6, 5.8, 3.2, 1.4); rr(ctx, 6.7, -71.6, 5.8, 3.2, 1.4);
      ctx.restore();
      ctx.fillStyle = "#2a180e"; rr(ctx, -9.8, -71.6, 1.8, 3.2, 0.8); rr(ctx, 9.6, -71.6, 1.8, 3.2, 0.8);
    } else {
      ctx.strokeStyle = "#7d6840"; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.moveTo(-12, -70); ctx.lineTo(-7, -70); ctx.moveTo(7, -70); ctx.lineTo(12, -70); ctx.stroke();
    }
    // angry brow bark
    ctx.strokeStyle = "#2a1a11"; ctx.lineWidth = 2.6; ctx.beginPath(); ctx.moveTo(-17, -77); ctx.lineTo(-4, -73); ctx.moveTo(17, -77); ctx.lineTo(4, -73); ctx.stroke();
    // maw
    if (!dead) {
      const open = spit || enr || intro ? 3.2 : 1.4;
      ctx.fillStyle = "#150c08"; rr(ctx, -8, -62, 16, 4 + open, 1.8);
      ctx.fillStyle = "#d9b77c";
      for (let i = 0; i < 4; i++) { poly(ctx, [[-7 + i * 4, -62], [-5 + i * 4, -59.4], [-3 + i * 4, -62]], "#d9b77c"); poly(ctx, [[-6 + i * 4, -58 + open], [-4 + i * 4, -61 + open * 0.6], [-2 + i * 4, -58 + open]], "#d9b77c"); }
    }
    // enraged glowing cracks
    if (enr && !dead) {
      const a = 0.55 + 0.35 * Math.sin(animT * 6);
      ctx.strokeStyle = "rgba(255,120,65," + a.toFixed(3) + ")"; ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.moveTo(-21, -58); ctx.lineTo(-16, -52); ctx.lineTo(-19, -45); ctx.lineTo(-14, -37); ctx.moveTo(21, -60); ctx.lineTo(16, -53); ctx.lineTo(20, -46); ctx.lineTo(15, -39); ctx.stroke();
    }
    ctx.restore();
    // ---- front arm (animated by state) ----
    let armA = 0.62 + Math.sin(animT * 1.6) * 0.07;
    if (intro) armA = -0.65 + Math.sin(animT * 20) * 0.05;
    else if (slamTele) { const p = clamp((B.t || 0) / 0.45, 0, 1); armA = lerp(0.3, -2.15, 1 - Math.pow(1 - p, 2)); }
    else if (slamHit) armA = 0.78;
    else if (spit) armA = 0.9;
    else if (chargeTele) armA = 1.05;
    else if (charging) armA = 1.28;
    else if (stunned) armA = 1.3;
    ctx.save(); ctx.translate(22, -63 + bob); ctx.rotate(armA);
    rr(ctx, -4, -7.5, 30, 15, 7, "#563a26", "#1a100a", 1.8);
    rr(ctx, 1, -5.2, 22, 3, 1.5, "#77563a"); oval(ctx, 1, -1, 5, 4, "#4f8b58"); oval(ctx, 3, -2.5, 3, 1.5, "#7cc16d");
    ctx.save(); ctx.translate(25, 0); ctx.rotate(0.38 - (slamTele ? 0.4 : 0));
    rr(ctx, -2, -7, 26, 13.5, 6.5, "#60422c", "#1a100a", 1.8);
    rr(ctx, 1, -4.8, 19, 2.6, 1.2, "#82603f");
    // claw hand
    for (let f = 0; f < 3; f++) {
      ctx.save(); ctx.translate(22, -4.4 + f * 4.4); ctx.rotate(f === 1 ? 0.05 : (f === 0 ? -0.26 : 0.28));
      poly(ctx, [[0, -2.8], [12, -2.2], [17, 0], [11, 2.8], [0, 2.8]], "#4a3020", "#1a100a", 1.2);
      poly(ctx, [[11, -1.8], [17, 0], [11, 1.8]], "#d8b168");
      ctx.restore();
    }
    ctx.restore(); ctx.restore();
    if (stunned) {
      ctx.fillStyle = "#ffe39a";
      for (let i = 0; i < 3; i++) { const a = animT * 5 + i * 2.1; oval(ctx, Math.cos(a) * 15, -102 + Math.sin(a) * 4, 2.2, 2.2, "#ffe39a"); }
    }
    if (B.flash > 0) { ctx.fillStyle = "rgba(255,255,255,.38)"; oval(ctx, 0, -48 + bob, 27, 38, "rgba(255,255,255,.36)"); }
    ctx.restore();
  }

  /* ---------------- shrine heart, pedestal, camp props, projectiles ---------------- */
  function drawPedestal(ctx, animT, restored) {
    // origin: floor top centre
    poly(ctx, [[-22, 0], [-18, -7], [18, -7], [22, 0]], "#3f4b4f", "#1b2325", 1.6);
    rr(ctx, -16, -9, 32, 5, 1.6, "#657378", "#1b2325", 1.3);
    rr(ctx, -5, -8, 10, 5, 1.4, "#4b585c");
    // shaft
    rr(ctx, -10, -27, 20, 20, 3, "#566368", "#1b2325", 1.6);
    ctx.fillStyle = "#73828a"; rr(ctx, -8, -25, 5, 16, 1.4);
    ctx.fillStyle = "#384347"; ctx.fillRect(4, -25, 4, 16);
    // carved glowing runes
    const c = restored ? "#ffe19a" : "#7fe6ff";
    ctx.save(); ctx.shadowColor = c; ctx.shadowBlur = 7; ctx.fillStyle = c;
    ctx.fillRect(-1.5, -23, 3, 3); ctx.fillRect(-1.5, -17, 3, 5); ctx.fillRect(-4.5, -14.5, 9, 2); ctx.fillRect(2.5, -21, 2, 3);
    ctx.restore();
    // moss on base
    oval(ctx, -15, -8.4, 5, 1.8, "#4f8b58"); oval(ctx, 14, -8.8, 4.2, 1.5, "#5a9862");
    // bowl
    poly(ctx, [[-16, -29], [-12, -34], [12, -34], [16, -29], [10, -25], [-10, -25]], "#74838a", "#1b2325", 1.6);
    rr(ctx, -12, -36, 24, 4, 1.6, "#93a2a8", "#1b2325", 1.2);
    ctx.fillStyle = "rgba(10,16,18,.65)"; oval(ctx, 0, -35.4, 9.5, 2.2, "rgba(10,16,18,.65)");
    if (restored) {
      for (let i = 0; i < 5; i++) { const a = animT * 0.9 + i * 1.26; oval(ctx, Math.cos(a) * 12, -42 - (i % 2) * 5 + Math.sin(a) * 2, 2.4, 2.4, i % 2 ? "#ffe39a" : "#ffd06a"); }
    }
  }

  function drawRootheart(ctx, animT, taken) {
    // origin: heart centre; caller applies float. Cute root-shaped crimson heart.
    if (taken) return;
    const beat = 1 + Math.sin(animT * 3.4) * 0.045;
    ctx.save(); ctx.scale(beat, beat);
    // glow backing
    const g = ctx.createRadialGradient(0, 0, 2, 0, 0, 30);
    g.addColorStop(0, "rgba(255,120,96,.42)"); g.addColorStop(0.6, "rgba(255,180,96,.16)"); g.addColorStop(1, "rgba(255,170,90,0)");
    ctx.fillStyle = g; ctx.fillRect(-32, -32, 64, 64);
    // little root arms
    ctx.strokeStyle = "#5a2a22"; ctx.lineWidth = 2.4; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(-8, 8); ctx.quadraticCurveTo(-15, 13, -16, 20); ctx.moveTo(8, 8); ctx.quadraticCurveTo(15, 13, 17, 19); ctx.moveTo(0, 12); ctx.quadraticCurveTo(2, 19, -2, 24); ctx.stroke();
    // heart/root body
    ctx.beginPath();
    ctx.moveTo(0, 14); ctx.bezierCurveTo(-6, 9, -15, 2, -14, -7); ctx.bezierCurveTo(-13, -15, -4, -17, 0, -10);
    ctx.bezierCurveTo(4, -17, 13, -15, 14, -7); ctx.bezierCurveTo(15, 2, 6, 9, 0, 14); ctx.closePath();
    ctx.fillStyle = "#b93d42"; ctx.fill(); ctx.strokeStyle = "#4e1b21"; ctx.lineWidth = 2.2; ctx.stroke();
    // root tail
    poly(ctx, [[-4, 11], [0, 22], [5, 11]], "#a8343b", "#4e1b21", 1.8);
    // highlights & veins
    oval(ctx, -6.4, -7.5, 4.2, 3.4, "#ef7d66"); oval(ctx, -7.4, -8.4, 2.2, 1.4, "#ffd2ae");
    ctx.strokeStyle = "#f4b55c"; ctx.lineWidth = 1.5; ctx.globalAlpha = 0.85;
    ctx.beginPath(); ctx.moveTo(0, -7); ctx.lineTo(-2, -1); ctx.lineTo(2, 2); ctx.lineTo(0, 8); ctx.moveTo(-2, -1); ctx.lineTo(-7, 1); ctx.moveTo(2, 2); ctx.lineTo(7, 0); ctx.stroke();
    ctx.globalAlpha = 1;
    // sprout
    ctx.fillStyle = "#6cc267"; oval(ctx, -3.4, -17.4, 3.6, 2, "#6cc267"); oval(ctx, 3.2, -17.8, 3.6, 2, "#8fdb7f"); ctx.fillStyle = "#4d9c52"; ctx.fillRect(-0.8, -18, 1.6, 5);
    ctx.restore();
  }

  function drawTent(ctx, animT) {
    // origin: ground centre under tent
    poly(ctx, [[-32, 0], [0, -44], [32, 0]], "#2d5a45", "#12271c", 2.4);
    poly(ctx, [[0, -44], [32, 0], [18, 0], [2, -34]], "#254c3b");
    poly(ctx, [[-32, 0], [0, -44], [2, -34], [-18, 0]], "#356b50");
    ctx.strokeStyle = "#7fb58a"; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(-29, -4); ctx.lineTo(0, -42); ctx.lineTo(29, -4); ctx.stroke();
    // opening
    ctx.beginPath(); ctx.moveTo(0, -31); ctx.lineTo(10, 0); ctx.lineTo(-10, 0); ctx.closePath(); ctx.fillStyle = "#0d1712"; ctx.fill();
    ctx.beginPath(); ctx.moveTo(0, -31); ctx.lineTo(5, 0); ctx.lineTo(-3, 0); ctx.closePath(); ctx.fillStyle = "#3a2a1a"; ctx.fill();
    ctx.fillStyle = "rgba(255,190,95,.55)"; oval(ctx, 0, -7, 4, 8, "rgba(255,190,95,.5)");
    // ridge pole & pennant
    ctx.fillStyle = "#6f4c2c"; ctx.fillRect(-1.6, -52, 3.2, 12);
    poly(ctx, [[1, -52], [15, -47], [1, -42]], "#e0a74c", "#6e4a21", 1.4);
    // patches & grass edge
    ctx.fillStyle = "#3f7b5c"; ctx.fillRect(-24, -13, 7, 5); ctx.fillStyle = "#214538"; ctx.fillRect(16, -13, 6, 6);
    ctx.strokeStyle = "#143126"; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(-25, -2); ctx.lineTo(-38, 2); ctx.moveTo(26, -2); ctx.lineTo(38, 2); ctx.stroke();
    // little vines
    oval(ctx, -27, -5, 4.5, 2, "#4d8c58"); oval(ctx, 28, -3, 4, 1.8, "#5a9b5f");
  }

  function drawSignpost(ctx, animT) {
    // origin: ground; points toward the cave (east)
    ctx.fillStyle = "#4f341f"; ctx.fillRect(-3.4, -48, 6.8, 48); ctx.fillStyle = "#845b37"; ctx.fillRect(-2.4, -46, 3.2, 44); ctx.fillStyle = "#3b2617"; ctx.fillRect(1, -46, 1.6, 44);
    // board with arrow tip
    ctx.beginPath(); ctx.moveTo(-30, -45); ctx.lineTo(22, -45); ctx.lineTo(36, -35); ctx.lineTo(22, -25); ctx.lineTo(-30, -25); ctx.closePath();
    ctx.fillStyle = "#b98b56"; ctx.fill(); ctx.strokeStyle = "#3f2917"; ctx.lineWidth = 2; ctx.lineJoin = "round"; ctx.stroke();
    ctx.fillStyle = "#d9b078"; ctx.fillRect(-27, -43, 46, 3);
    ctx.fillStyle = "#6f4c2b"; ctx.fillRect(-22, -37, 24, 2.6); ctx.fillRect(-22, -32, 16, 2.2);
    // arrow + leaf emblem
    ctx.fillStyle = "#3f2917"; poly(ctx, [[6, -36], [16, -35], [12, -38]], "#4e331e"); poly(ctx, [[6, -34], [16, -35], [12, -32]], "#4e331e");
    ctx.fillStyle = "#e9c46a"; ctx.fillRect(23, -37.5, 3, 3);
    // nails and moss
    ctx.fillStyle = "#2e2015"; ctx.fillRect(-2, -42, 2, 2); ctx.fillRect(-2, -29, 2, 2);
    oval(ctx, -1, -10, 4, 2.2, "#4e8d58"); oval(ctx, 2, -3, 4, 2, "#5b9e60");
    // chalk marks
    ctx.fillStyle = "rgba(255,240,200,.5)"; ctx.fillRect(-19, -21, 5, 1.6); ctx.fillRect(-16, -22.8, 1.6, 5);
  }

  function drawCampfire(ctx, animT, lit) {
    // origin: ground
    for (let i = 0; i < 5; i++) { const a = Math.PI + i * (Math.PI / 4); oval(ctx, Math.cos(a) * 9, -2 + Math.sin(a) * 2.2, 3.2, 2.2, i % 2 ? "#707a7d" : "#5b6467"); }
    ctx.strokeStyle = "#4a301d"; ctx.lineWidth = 3.2; ctx.lineCap = "round"; ctx.beginPath(); ctx.moveTo(-7, -1); ctx.lineTo(6, -6); ctx.moveTo(7, -1); ctx.lineTo(-6, -6); ctx.stroke();
    if (lit) {
      const fl = Math.sin(animT * 11) * 1.6, fl2 = Math.sin(animT * 15 + 1) * 1.2;
      oval(ctx, 0, -13 - fl * 0.3, 6.4, 10 + fl * 0.4, "#e87524"); oval(ctx, -2, -12 + fl * 0.2, 3.6, 6.5, "#ffc24e"); oval(ctx, 1.6, -18 - fl2 * 0.4, 2.6, 4.8, "#ff9d38"); oval(ctx, -0.4, -11, 1.9, 3.2, "#fff5c6");
      ctx.fillStyle = "#ffd36b"; ctx.fillRect(-8 - fl, -24, 1.8, 1.8); ctx.fillRect(7, -28 + fl2, 1.5, 1.5); ctx.fillRect(3 + fl, -34, 1.4, 1.4);
    }
  }

  function drawShock(ctx, P, animT) {
    // rolling ground shockwave, origin near its centre
    const dir = P.vx >= 0 ? 1 : -1;
    ctx.save(); ctx.scale(dir, 1);
    ctx.fillStyle = "rgba(255,160,60,.28)"; oval(ctx, 0, 2, 22, 8, "rgba(255,160,60,.25)");
    for (let i = 0; i < 5; i++) {
      const ph = animT * 16 + i * 1.3;
      const x = -15 + i * 7.4, h = 10 + Math.abs(Math.sin(ph)) * 11;
      poly(ctx, [[x - 4.6, 4], [x + (i % 2 ? 1.5 : -1), 4 - h], [x + 4.8, 4]], i % 2 ? "#ffb544" : "#ff8a2e", "#6e2f12", 1.2);
      poly(ctx, [[x - 1.4, 3], [x + (i % 2 ? 0.4 : -0.4), -1 - h * 0.36], [x + 1.8, 3]], "#fff0b2");
    }
    ctx.restore();
  }

  function drawSeed(ctx, P, animT) {
    ctx.save();
    const wob = Math.sin(animT * 10 + (P.phase || 0)) * 1.2;
    oval(ctx, 0, 0, 11, 11, "rgba(255,170,70,.22)");
    ctx.rotate(animT * 5);
    oval(ctx, 0, 0, 6.4, 5.6, "#5b2c14");
    oval(ctx, 0, 0, 5.4, 4.7, "#e28b36");
    oval(ctx, -1.3, -1.4, 2.6, 2.1, "#ffda7c");
    ctx.strokeStyle = "#7e431c"; ctx.lineWidth = 1.3; ctx.beginPath(); ctx.moveTo(-3.4, 0); ctx.quadraticCurveTo(0, 1.8 + wob * 0.2, 3.4, 0); ctx.stroke();
    ctx.restore();
  }

  /* ---------------- NPCs ---------------- */
  function drawNpc(ctx, n, animT) {
    const id = n.id, t = (n.walkT || 0), moving = Math.abs(n.vx) > 6;
    const bob = moving ? -Math.abs(Math.sin(t)) * 1.1 : Math.sin(animT * 2 + (n.phase || 0)) * 0.45;
    shadow(ctx, 8, 2.2, 0.3);
    ctx.save();
    const legSw = moving ? Math.sin(t) * 2.2 : 0;
    // legs
    ctx.fillStyle = id === "wizard" ? "#3a2c6a" : id === "healer" ? "#d8d0c0" : id === "merchant" ? "#5a3a22" : "#3a4a2c";
    rr(ctx, -4 + legSw, -9 + bob, 3.4, 9 - Math.max(0, legSw), 1.2); rr(ctx, 1 - legSw, -9 + bob, 3.4, 9 - Math.max(0, -legSw), 1.2);
    ctx.fillStyle = "#22160e"; rr(ctx, -4.4 + legSw, -2 + bob, 4.2, 2.2, 1); rr(ctx, 0.8 - legSw, -2 + bob, 4.2, 2.2, 1);
    // body
    const body = id === "wayfarer" ? "#2e6b47" : id === "merchant" ? "#a35a2c" : id === "healer" ? "#e8e2d2" : id === "tinkerer" ? "#b5662c" : "#5a3a9a";
    const trim = id === "wayfarer" ? "#8bd07a" : id === "merchant" ? "#e9c46a" : id === "healer" ? "#5aa27a" : id === "tinkerer" ? "#3a3f45" : "#ffd06a";
    rr(ctx, -6.4, -20 + bob, 12.8, 12, 3.4, body, "rgba(12,10,8,.55)", 1.1);
    ctx.fillStyle = "rgba(255,255,255,.12)"; rr(ctx, -5, -19 + bob, 3.6, 9, 1.4);
    ctx.fillStyle = trim; ctx.fillRect(-6.2, -11.4 + bob, 12.4, 2);
    if (id === "merchant") { rr(ctx, -11, -19 + bob, 5.6, 11, 2, "#7c5630", "#3d2917", 1); ctx.fillStyle = "#e9c46a"; ctx.fillRect(-10, -16 + bob, 3.6, 4); }
    if (id === "tinkerer") { ctx.fillStyle = "#3a3f45"; rr(ctx, -7, -14 + bob, 14, 5, 1.4); ctx.fillStyle = "#ffd06a"; ctx.fillRect(-2, -12.6 + bob, 4, 2); }
    // head
    const skin = id === "wizard" ? "#d8c0a0" : "#f0c898";
    rr(ctx, -5.6, -30 + bob, 11.2, 10.4, 4.2, skin, "rgba(12,10,8,.5)", 1);
    ctx.fillStyle = "#1a1410"; rr(ctx, 0.6, -26 + bob, 1.8, 2.4, 0.8); rr(ctx, 3.8, -26 + bob, 1.6, 2.4, 0.8);
    ctx.fillStyle = "rgba(210,120,90,.35)"; ctx.fillRect(4.6, -22 + bob, 2.4, 1.4);
    if (id === "wayfarer") { poly(ctx, [[-7, -28 + bob], [-10.6, -25 + bob], [-6.6, -23 + bob]], body); rr(ctx, -7, -35 + bob, 14, 8, 4, "#28603f", "rgba(12,10,8,.5)", 1); ctx.fillStyle = trim; ctx.fillRect(-4, -33.4 + bob, 8, 1.6); ctx.fillStyle = "#6ac16f"; ctx.fillRect(-1.2, -37.6 + bob, 1.6, 3); oval(ctx, -2.8, -38 + bob, 2.2, 1.2, "#7fd079"); oval(ctx, 0.8, -38.6 + bob, 2.2, 1.2, "#96e089"); }
    else if (id === "merchant") { rr(ctx, -8, -34 + bob, 16, 5.6, 2.2, "#7a4a24", "rgba(12,10,8,.5)", 1); ctx.fillStyle = "#c98a4a"; rr(ctx, -3.6, -39 + bob, 7.2, 6, 2.6); ctx.fillStyle = "#f0c860"; ctx.fillRect(-1, -34, 2, 2); }
    else if (id === "healer") { rr(ctx, -7.4, -32 + bob, 14.8, 5, 2.4, "#f4f0e6", "rgba(12,10,8,.4)", 1); ctx.fillStyle = "#d85a6a"; ctx.fillRect(2.6, -31 + bob, 2, 5); } // nurse-ish ribbon
    else if (id === "tinkerer") { rr(ctx, -6.6, -33 + bob, 13.2, 4.6, 2, "#5a4632", "rgba(12,10,8,.5)", 1); ctx.fillStyle = "#9ad8ff"; oval(ctx, 1.6, -27.4 + bob, 2.6, 2.2, "#bfe8ff"); oval(ctx, 1.6, -27.4 + bob, 1.2, 1, "#3a3f45"); }
    else if (id === "wizard") { poly(ctx, [[-8, -30 + bob], [-1, -46 + bob], [7, -30 + bob]], "#4a2f88", "rgba(12,10,8,.5)", 1); poly(ctx, [[-9.4, -29 + bob], [8.4, -29 + bob], [7.4, -26.4 + bob], [-8.4, -26.4 + bob]], "#5f3ea8"); ctx.fillStyle = "#e6e0d0"; poly(ctx, [[0, -24 + bob], [5.4, -20 + bob], [4.2, -13 + bob], [0.6, -11 + bob], [-2, -18 + bob]], "#ece6d6"); ctx.fillStyle = "#ffd06a"; ctx.fillRect(-0.6, -38 + bob, 2.4, 2.4); }
    // tool
    if (id === "wayfarer") { ctx.strokeStyle = "#7a5a2c"; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.moveTo(7, -22 + bob); ctx.lineTo(11, 0 + bob * 0.2); ctx.stroke(); oval(ctx, 7, -24 + bob, 2.8, 3.4, "#ffe39a"); }
    if (id === "wizard") { ctx.strokeStyle = "#6a4a2c"; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(7, -22 + bob); ctx.lineTo(11, 0); ctx.stroke(); oval(ctx, 8.6, -26 + bob + Math.sin(animT * 3) * 1, 3.4, 3.4, "#b48cff"); oval(ctx, 8.2, -27 + bob, 1.3, 1.3, "#f0e0ff"); }
    if (id === "mirel") { rr(ctx, -9, -34 + bob, 18, 4, 2, "#3f7a5a", "rgba(12,10,8,.5)", 1); rr(ctx, -5, -40 + bob, 10, 7, 3, "#6aa87a", "rgba(12,10,8,.4)", 1); ctx.fillStyle = "#c8e8a0"; ctx.fillRect(-6, -34.4 + bob, 12, 1.6); poly(ctx, [[5, -37 + bob], [13, -41 + bob], [6, -33 + bob]], "#6aa87a", "rgba(12,10,8,.4)", 0.9); ctx.strokeStyle = "#7a5a2c"; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(8, -22 + bob); ctx.lineTo(12, 0); ctx.stroke(); }
    if (id === "ashwright") { rr(ctx, -9, -32 + bob, 18, 4, 2, "#4a3a32", "rgba(12,10,8,.5)", 1); rr(ctx, -6.6, -37 + bob, 13.2, 5, 2, "#2a2522"); ctx.fillStyle = "#ffb04a"; ctx.fillRect(-1, -36 + bob, 2, 4); ctx.save(); ctx.translate(10, -18 + bob); ctx.rotate(-0.5); ctx.fillStyle = "#5c646c"; ctx.fillRect(-4, -3, 9, 6); ctx.fillStyle = "#b8c0c8"; ctx.fillRect(-6, -4, 4, 8); ctx.fillStyle = "#7a5a32"; ctx.fillRect(4, -1.4, 9, 2.8); ctx.restore(); }
    if (id === "stargazer") { poly(ctx, [[-9, -30 + bob], [-1, -45 + bob], [8, -30 + bob]], "#243a78", "rgba(12,10,8,.5)", 1); poly(ctx, [[-10, -29 + bob], [9, -29 + bob], [8, -26 + bob], [-9, -26 + bob]], "#2f4a8a"); ctx.save(); ctx.shadowColor = "#bfe0ff"; ctx.shadowBlur = 6; ctx.fillStyle = "#ffe27a"; ctx.fillRect(-3.4, -38 + bob, 2.4, 2.4); ctx.fillRect(1.6, -40 + bob, 2, 2); ctx.restore(); ctx.strokeStyle = "#8a6a3a"; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.moveTo(8, -8 + bob); ctx.lineTo(14, -36 + bob); ctx.stroke(); ctx.strokeStyle = "#c8d8ff"; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(13, -36 + bob); ctx.lineTo(17, -40 + bob); ctx.stroke(); }
    ctx.restore();
  }

  /* ---------------- extra enemies (all drawn facing right, feet at 0,0 unless flying) ---------------- */
  function drawWalker(ctx, e, animT) {
    const step = Math.sin(e.walkT || animT * 3), bob = -Math.abs(step) * 1.2;
    shadow(ctx, 9, 2.4, 0.32);
    ctx.fillStyle = "#3a4a34"; rr(ctx, -4 + step * 2, -12, 4.6, 12, 1.4); rr(ctx, 0.4 - step * 2, -12, 4.6, 12, 1.4);
    rr(ctx, -7, -27 + bob, 14, 16, 4, "#4d6a46", "#1c2a1a", 1.2);
    ctx.fillStyle = "#6a8a5a"; ctx.fillRect(-5, -25 + bob, 4, 8); ctx.fillStyle = "#33482f"; ctx.fillRect(2, -22 + bob, 3, 7);
    rr(ctx, -5.6, -36 + bob, 12, 10, 3.8, "#7a9a6a", "#1c2a1a", 1.1);
    ctx.fillStyle = "#1c2a1a"; rr(ctx, 0, -33 + bob, 2.6, 3, 0.8); rr(ctx, 4, -33 + bob, 2.4, 3, 0.8);
    ctx.save(); ctx.shadowColor = "#ffd06a"; ctx.shadowBlur = 6; ctx.fillStyle = e.hard ? "#ff5a4a" : "#ffe28a"; ctx.fillRect(0.8, -32.4 + bob, 1.4, 1.6); ctx.fillRect(4.6, -32.4 + bob, 1.4, 1.6); ctx.restore();
    ctx.fillStyle = "#2a3a26"; ctx.fillRect(-6, -27 + bob, 4, 9);
    if (e.flash > 0) rr(ctx, -8, -37 + bob, 16, 37, 5, "rgba(255,255,255,.4)");
  }
  function drawSkeleton(ctx, e, animT) {
    const step = Math.sin(e.walkT || animT * 3) * 1.8, bob = -Math.abs(step) * 0.8;
    shadow(ctx, 8, 2.2, 0.3);
    const bone = e.prime ? "#aab6c4" : "#e4dcc4", dark = e.prime ? "#4a5666" : "#9a9078", glow = e.prime ? "#ffb544" : (e.hard ? "#ff6a4a" : "#7fe6ff");
    ctx.fillStyle = dark; rr(ctx, -3.6 + step, -12, 3.2, 12, 1); rr(ctx, 0.6 - step, -12, 3.2, 12, 1);
    ctx.fillStyle = bone; rr(ctx, -4.6, -25 + bob, 9.2, 3, 1); rr(ctx, -4, -20 + bob, 8, 2.4, 1); rr(ctx, -3.4, -15 + bob, 6.8, 2.4, 1);
    ctx.fillStyle = dark; ctx.fillRect(-0.8, -23 + bob, 1.8, 9);
    rr(ctx, -5, -35 + bob, 11, 9.6, 3.6, bone, "#4e4638", 1);
    ctx.fillStyle = "#1a1410"; rr(ctx, 0, -32 + bob, 2.6, 3, 0.8); rr(ctx, 4, -32 + bob, 2.2, 3, 0.8);
    ctx.save(); ctx.shadowColor = glow; ctx.shadowBlur = e.prime ? 9 : 5; ctx.fillStyle = glow; ctx.fillRect(0.8, -31.4 + bob, 1.2, 1.4); ctx.fillRect(4.4, -31.4 + bob, 1.2, 1.4); ctx.restore();
    ctx.fillStyle = "#2a241c"; ctx.fillRect(1.4, -27.4 + bob, 4.4, 1.2);
    if (e.prime) { ctx.fillStyle = "#3a4658"; rr(ctx, -6, -38 + bob, 13, 4, 1.6); ctx.fillStyle = "#ffb544"; ctx.fillRect(-1, -37 + bob, 3, 2); ctx.fillRect(5, -37 + bob, 3, 2); }
    // bow arm
    ctx.strokeStyle = e.prime ? "#8a96a6" : "#b08a56"; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.arc(9, -20 + bob, 8, -1.1, 1.1); ctx.stroke();
    ctx.strokeStyle = "#e8e0c8"; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(12.6, -26.6 + bob); ctx.lineTo(12.6, -13.4 + bob); ctx.stroke();
    if (e.flash > 0) rr(ctx, -7, -38 + bob, 17, 38, 4, "rgba(255,255,255,.4)");
  }
  function drawHornet(ctx, e, animT) {
    const flap = Math.sin(animT * 42 + (e.phase || 0));
    ctx.save(); ctx.translate(0, Math.sin(animT * 5 + (e.phase || 0)) * 1.8);
    oval(ctx, -10, -4, 8, 4.6, "rgba(210,240,255,.55)"); oval(ctx, -8, -8, 6, 3.4, "rgba(230,248,255,.4)");
    oval(ctx, 0, 0, 11, 7.6, e.hard ? "#c8622a" : "#e8b23a", "#4a3210", 1.2);
    ctx.fillStyle = "#3a2a12"; for (let i = -1; i <= 1; i++) ctx.fillRect(i * 4 - 0.8, -6.6, 1.8, 13.2);
    ctx.fillStyle = "#ffe28a"; oval(ctx, 9, -1, 5.2, 5, "#4a3a1c", "#241a0c", 1);
    ctx.fillStyle = "#ff5a4a"; rr(ctx, 9, -3.4, 2.4, 2.6, 0.8); rr(ctx, 11.6, -0.4, 2, 2.2, 0.8);
    poly(ctx, [[-10, 0], [-19, 3.4], [-10, 4]], "#4a3a1c"); ctx.save(); ctx.shadowColor = "#ffb544"; ctx.shadowBlur = 5; ctx.fillStyle = "#ffe28a"; poly(ctx, [[-10, 2], [-17, 8], [-8, 5]], "#ffe28a"); ctx.restore();
    ctx.fillStyle = "rgba(230,248,255,.5)"; oval(ctx, -3, -9 - flap * 1.2, 5.4, 2.2 + Math.abs(flap)); oval(ctx, 2, -8 - flap, 5, 2 + Math.abs(flap));
    if (e.flash > 0) oval(ctx, 0, 0, 13, 9, "rgba(255,255,255,.45)");
    ctx.restore();
  }
  function drawEater(ctx, e, animT) {
    const wob = Math.sin(animT * 7 + (e.phase || 0)) * 1.6, step = Math.sin(e.walkT || animT * 4);
    shadow(ctx, 12, 2.6, 0.3);
    oval(ctx, -2, -7 + wob * 0.3, 12, 7.4, e.hard ? "#7a3a9a" : "#4c3470", "#1a1028", 1.3);
    ctx.fillStyle = "#6a4a98"; oval(ctx, -5, -10, 7, 3.4, "#6a4a98");
    for (let i = 0; i < 4; i++) { const sx = -11 + i * 6; poly(ctx, [[sx, -12], [sx + 3, -19 - (i % 2) * 2], [sx + 5, -11]], "#2a1a40"); }
    oval(ctx, 9, -8 + wob * 0.4, 7.4, 6, e.hard ? "#8a48ac" : "#5c4088", "#1a1028", 1.2);
    ctx.save(); ctx.shadowColor = "#ff7ad8"; ctx.shadowBlur = 6; ctx.fillStyle = "#ff9ae6"; rr(ctx, 11, -11 + wob * 0.4, 2.4, 2.6, 0.8); rr(ctx, 14.4, -8 + wob * 0.4, 2, 2.2, 0.8); ctx.restore();
    ctx.fillStyle = "#e6d8ff"; for (let i = 0; i < 3; i++) ctx.fillRect(10 + i * 2.4, -4 + wob * 0.4 + step * 0.4, 1.4, 1.8);
    if (e.flash > 0) oval(ctx, 0, -8, 16, 10, "rgba(255,255,255,.4)");
  }
  function drawAntlion(ctx, e, animT) {
    const wob = Math.sin(animT * 4 + (e.phase || 0)) * 1.2;
    shadow(ctx, 12, 2.6, 0.32);
    oval(ctx, -2, -8, 12, 6.6, "#c8a25a", "#4a3518", 1.2);
    ctx.fillStyle = "#a07a3a"; for (let i = -1; i <= 1; i++) ctx.fillRect(i * 5 - 1, -13, 2.4, 11);
    oval(ctx, 9, -10 + wob * 0.4, 6.6, 6, "#d8b46a", "#4a3518", 1.2);
    poly(ctx, [[13, -12], [21, -9 + wob], [13, -6]], "#5a3e1c"); poly(ctx, [[12, -7], [19, -2], [11, -4]], "#8a6a36");
    ctx.save(); ctx.shadowColor = "#ffd06a"; ctx.shadowBlur = 5; ctx.fillStyle = "#ffe28a"; rr(ctx, 10, -12 + wob * 0.4, 2.2, 2.2, 0.8); ctx.restore();
    for (let i = 0; i < 3; i++) { ctx.strokeStyle = "#6a4a20"; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(-9 + i * 5, -3); ctx.lineTo(-11 + i * 5, 0); ctx.stroke(); }
    if (e.flash > 0) oval(ctx, 0, -8, 16, 9, "rgba(255,255,255,.4)");
  }
  function drawImp(ctx, e, animT) {
    const flap = Math.sin(animT * 24 + (e.phase || 0));
    ctx.save(); ctx.translate(0, Math.sin(animT * 4 + (e.phase || 0)) * 2);
    poly(ctx, [[-5, -3], [-15, -11 - flap * 3], [-10, 0], [-15, 5 - flap * 2]], "#7a2c1c", "#2c100a", 1);
    oval(ctx, 0, -3, 8.6, 8, "#b5442a", "#2c100a", 1.2);
    oval(ctx, 1, -12, 6.6, 6, "#c8522e", "#2c100a", 1.2);
    poly(ctx, [[-3, -16], [-6, -24], [-1, -18]], "#3a1c14"); poly(ctx, [[4, -16], [8, -23], [6, -16]], "#3a1c14");
    ctx.save(); ctx.shadowColor = "#ffd06a"; ctx.shadowBlur = 7; ctx.fillStyle = "#ffe28a"; rr(ctx, 0, -13.4, 2.2, 2.2, 0.8); rr(ctx, 4.2, -13.4, 2.2, 2.2, 0.8); ctx.restore();
    oval(ctx, 6, -4, 3.4, 3, "#ffb544"); oval(ctx, 7, -5, 1.6, 1.6, "#fff3c4");
    if (e.flash > 0) oval(ctx, 0, -8, 12, 12, "rgba(255,255,255,.4)");
    ctx.restore();
  }
  function drawBurner(ctx, e, animT) {
    const step = Math.sin(e.walkT || animT * 3), bob = -Math.abs(step) * 1.2;
    shadow(ctx, 11, 2.8, 0.34);
    ctx.fillStyle = "#3a2018"; rr(ctx, -6 + step * 2, -14, 5.4, 14, 1.6); rr(ctx, 0.8 - step * 2, -14, 5.4, 14, 1.6);
    rr(ctx, -9, -31 + bob, 18, 18, 5, "#4a2620", "#1a0c0a", 1.3);
    ctx.fillStyle = "#6e3a2a"; ctx.fillRect(-7, -29 + bob, 5, 11); ctx.fillStyle = "#ff7a2a"; ctx.fillRect(-2, -25 + bob, 4, 6); ctx.fillStyle = "#ffd05a"; ctx.fillRect(-1, -23 + bob, 2, 3);
    for (let i = 0; i < 3; i++) { ctx.fillStyle = "rgba(255,122,42," + (0.5 + 0.3 * Math.sin(animT * 8 + i)) + ")"; poly(ctx, [[-6 + i * 5, -31 + bob], [-4 + i * 5, -39 + bob - (i % 2) * 3], [-2 + i * 5, -31 + bob]], "#ff7a2a"); }
    rr(ctx, -6.4, -42 + bob, 13, 11, 4, "#542a22", "#1a0c0a", 1.2);
    ctx.save(); ctx.shadowColor = "#ff7a2a"; ctx.shadowBlur = 8; ctx.fillStyle = "#ffb544"; rr(ctx, -1, -38 + bob, 3, 2.6, 0.8); rr(ctx, 3.6, -38 + bob, 3, 2.6, 0.8); ctx.restore();
    ctx.fillStyle = "#ffd05a"; for (let i = 0; i < 4; i++) ctx.fillRect(-4 + i * 2.6, -34 + bob, 1.6, 1.8);
    if (e.flash > 0) rr(ctx, -9, -42 + bob, 18, 42, 5, "rgba(255,255,255,.4)");
  }
  function drawWraith(ctx, e, animT) {
    const bob = Math.sin(animT * 3 + (e.phase || 0)) * 2.4;
    ctx.save(); ctx.translate(0, bob); ctx.globalAlpha = 0.86;
    poly(ctx, [[-11, -8], [-15, 6], [-6, 2], [-2, 9], [3, 2], [11, 7], [10, -9], [4, -20], [-4, -20]], "#1c3a4a", "#8fe6ff", 1);
    oval(ctx, 0, -16, 7.4, 7, "#2c5a70", "#8fe6ff", 1);
    ctx.save(); ctx.shadowColor = "#8fe6ff"; ctx.shadowBlur = 8; ctx.fillStyle = "#b6f6ff"; rr(ctx, -4, -18, 2.4, 2.8, 0.8); rr(ctx, 1.4, -18, 2.4, 2.8, 0.8); ctx.restore();
    oval(ctx, -9, -14, 4.6, 2.4, "#7a5aa8"); oval(ctx, 9, -13, 4.6, 2.4, "#7a5aa8");
    if (e.flash > 0) oval(ctx, 0, -10, 15, 14, "rgba(255,255,255,.4)");
    ctx.restore();
  }

  /* ---------------- Expansion II foes: marsh and cinder creatures ---------------- */
  function drawBogling(ctx, e, animT) {
    const hop = e.onGround ? 0 : -1.8, squash = e.squash || 0, step = Math.sin(animT * 5 + (e.phase || 0));
    shadow(ctx, 9, 2.3, 0.3);
    oval(ctx, 0, -8 + hop, 9 + squash * 1.6, 8 - squash * 2.2, "#5f8a4e", "#20301c", 1.2);
    oval(ctx, 0, -14 + hop, 6.4, 4.2, "#7caa62");
    ctx.fillStyle = "#3e5e36"; rr(ctx, -8, -5 + hop, 4.4, 5, 1.6); rr(ctx, 3.6, -5 + hop, 4.4, 5, 1.6);
    ctx.save(); ctx.shadowColor = "#e8ff9a"; ctx.shadowBlur = 5; ctx.fillStyle = e.hard ? "#ff7a5a" : "#f6ff9a";
    rr(ctx, 1, -17 + hop, 2.6, 2.8, 0.9); rr(ctx, 5, -16 + hop, 2.2, 2.6, 0.9); ctx.restore();
    ctx.fillStyle = "#28381f"; ctx.fillRect(-3, -12 + hop, 6, 1.2);
    if (e.flash > 0) oval(ctx, 0, -9 + hop, 12, 11, "rgba(255,255,255,.4)");
  }
  function drawReedspitter(ctx, e, animT) {
    const step = Math.sin(e.walkT || animT * 3) * 1.6, bob = -Math.abs(step) * 0.9;
    shadow(ctx, 8.6, 2.2, 0.3);
    ctx.fillStyle = "#3f6a44"; rr(ctx, -4 + step, -12, 3.4, 12, 1.2); rr(ctx, 1 - step, -12, 3.4, 12, 1.2);
    rr(ctx, -7, -27 + bob, 14, 16, 4, "#4f8a5a", "#1c2e1e", 1.2);
    ctx.fillStyle = "#8ab86a"; ctx.fillRect(-5, -25 + bob, 4, 9); ctx.fillStyle = "#2f5236"; ctx.fillRect(2, -22 + bob, 3, 8);
    ctx.strokeStyle = "#6f9a4a"; ctx.lineWidth = 1.6; for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(-2 + i * 2.4, -27 + bob); ctx.lineTo(-4 + i * 3.2, -34 + bob + Math.sin(animT * 4 + i) * 1.4); ctx.stroke(); }
    rr(ctx, -5.6, -36 + bob, 12.4, 10, 3.8, "#6faa6a", "#1c2e1e", 1.1);
    poly(ctx, [[6, -32 + bob], [13, -30 + bob], [6, -27 + bob]], "#b8e08a", "#3f6a3a", 0.9);
    ctx.save(); ctx.shadowColor = "#d8ff9a"; ctx.shadowBlur = 5; ctx.fillStyle = "#f0ff9a"; rr(ctx, 0.6, -33.4 + bob, 2.6, 2.8, 0.8); rr(ctx, 4.4, -33.4 + bob, 2.2, 2.6, 0.8); ctx.restore();
    if (e.flash > 0) rr(ctx, -8, -37 + bob, 17, 37, 5, "rgba(255,255,255,.4)");
  }
  function drawGlowmoth(ctx, e, animT) {
    const flap = Math.sin(animT * 18 + (e.phase || 0)) * 1.6, bob = Math.sin(animT * 3 + (e.phase || 0)) * 2;
    ctx.save(); ctx.translate(0, bob);
    ctx.save(); ctx.globalAlpha = 0.82;
    ctx.fillStyle = "rgba(216,180,255,.75)";
    ctx.beginPath(); ctx.ellipse(-7, -6 - flap, 8, 4.6, -0.5, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.ellipse(7, -6 - flap, 8, 4.6, 0.5, 0, TAU); ctx.fill();
    ctx.fillStyle = "rgba(255,240,190,.65)"; ctx.beginPath(); ctx.ellipse(-5, -3, 4.4, 2.6, -0.4, 0, TAU); ctx.fill(); ctx.beginPath(); ctx.ellipse(5, -3, 4.4, 2.6, 0.4, 0, TAU); ctx.fill();
    ctx.restore();
    ctx.save(); ctx.shadowColor = "#e8c8ff"; ctx.shadowBlur = 10;
    oval(ctx, 0, -6, 4.2, 6.4, "#8a6ab8", "#3a2a5a", 1);
    oval(ctx, 0, -12, 3.4, 3.2, "#d8c0ff"); ctx.restore();
    ctx.fillStyle = "#fff6d0"; ctx.fillRect(-2.4, -13, 1.8, 1.8); ctx.fillRect(0.8, -13, 1.8, 1.8);
    if (e.flash > 0) oval(ctx, 0, -7, 14, 10, "rgba(255,255,255,.45)");
    ctx.restore();
  }
  function drawCinderling(ctx, e, animT) {
    const step = Math.sin(e.walkT || animT * 6) * 2.2, bob = -Math.abs(step) * 0.7;
    shadow(ctx, 8.4, 2.2, 0.3);
    rr(ctx, -4.4 + step, -10, 3.4, 10, 1.2, "#8a3c1c", "#2a1208", 0.9); rr(ctx, 1 - step, -10, 3.4, 10, 1.2, "#8a3c1c", "#2a1208", 0.9);
    rr(ctx, -7, -22 + bob, 14, 13, 4, "#b84a22", "#3a1608", 1.2);
    ctx.fillStyle = "#ff8a3c"; ctx.fillRect(-4, -20 + bob, 3, 7); ctx.fillStyle = "#6a2a12"; ctx.fillRect(2, -18 + bob, 3, 6);
    poly(ctx, [[-6, -21 + bob], [-10, -28 + bob], [-3, -22 + bob]], "#ffb544", "#5a2a10", 0.9);
    ctx.save(); ctx.shadowColor = "#ffd05a"; ctx.shadowBlur = 7; ctx.fillStyle = "#fff3c0"; rr(ctx, 0.8, -27 + bob, 2.6, 2.6, 0.8); rr(ctx, 4.4, -26 + bob, 2, 2.2, 0.8); ctx.restore();
    rr(ctx, -6, -29 + bob, 12, 5, 2.2, "#8a3c1c", "#3a1608", 1);
    if (Math.sin(animT * 9 + (e.phase || 0)) > 0) { ctx.fillStyle = "#ffd05a"; ctx.fillRect(-3, -32 + bob, 2, 2); }
    if (e.flash > 0) rr(ctx, -8, -30 + bob, 16, 30, 5, "rgba(255,255,255,.42)");
  }
  function drawAshwing(ctx, e, animT) {
    const flap = Math.sin(animT * 16 + (e.phase || 0)) * 4.2, bob = Math.sin(animT * 2.6 + (e.phase || 0)) * 2.2;
    ctx.save(); ctx.translate(0, bob);
    poly(ctx, [[-4, -10], [-17, -15 - flap], [-13, -6 - flap * 0.5], [-4, -5]], "#6a4a42", "#2a1c18", 1);
    poly(ctx, [[4, -10], [17, -15 - flap], [13, -6 - flap * 0.5], [4, -5]], "#7a5448", "#2a1c18", 1);
    poly(ctx, [[-12, -12 - flap * 0.6], [-18, -18 - flap], [-15, -11 - flap * 0.4]], "#ff8a3c", "#5a2a10", 0.8);
    ctx.save(); ctx.shadowColor = "#ff9a4a"; ctx.shadowBlur = 8; oval(ctx, 0, -8, 5.6, 6, "#3a2a2c", "#140e10", 1); oval(ctx, 0, -14, 3.6, 3.4, "#ff8a3c"); ctx.restore();
    ctx.fillStyle = "#fff3c0"; ctx.fillRect(-1.8, -15, 1.6, 1.8); ctx.fillRect(0.6, -15, 1.6, 1.8);
    if (e.flash > 0) oval(ctx, 0, -9, 15, 12, "rgba(255,255,255,.42)");
    ctx.restore();
  }
  function drawSlagbeast(ctx, e, animT) {
    const step = Math.sin(e.walkT || animT * 3.4) * 1.8, bob = -Math.abs(step) * 1.1, ch = e.state === "charge";
    shadow(ctx, 14, 3, 0.36);
    ctx.fillStyle = "#3a2a2a"; rr(ctx, -10 + step, -12, 5.4, 12, 1.6); rr(ctx, -2 - step, -12, 5.4, 12, 1.6); rr(ctx, 6 + step, -12, 5.4, 12, 1.6);
    rr(ctx, -13, -32 + bob, 27, 21, 7, "#5a3c38", "#221614", 1.4);
    ctx.fillStyle = "#7a5248"; rr(ctx, -10, -30 + bob, 9, 12, 3.4); ctx.fillStyle = "#3e2a28"; rr(ctx, 2, -28 + bob, 9, 13, 3.4);
    for (let i = 0; i < 4; i++) { const gx = -8 + i * 6; ctx.save(); ctx.shadowColor = "#ff9a4a"; ctx.shadowBlur = 6; ctx.fillStyle = ch ? "#fff0a0" : "#ff8a3c"; ctx.fillRect(gx, -26 + bob + (i % 2) * 3, 2.4, 2.4); ctx.restore(); }
    rr(ctx, 9, -40 + bob, 13, 12, 4.4, "#6a463e", "#221614", 1.2);
    ctx.fillStyle = "#2a1a18"; rr(ctx, 17, -36 + bob, 3.4, 3, 1); ctx.save(); ctx.shadowColor = "#ffd05a"; ctx.shadowBlur = 6; ctx.fillStyle = "#ffd05a"; ctx.fillRect(18, -35.4 + bob, 1.8, 1.6); ctx.restore();
    poly(ctx, [[16, -40 + bob], [24, -50 + bob], [20, -39 + bob]], "#e8dcc0", "#4a3a30", 1); poly(ctx, [[20, -39 + bob], [28, -44 + bob], [21, -36 + bob]], "#e8dcc0", "#4a3a30", 1);
    if (ch) { poly(ctx, [[-20, -24], [-34, -20], [-20, -12]], "rgba(255,160,80,.28)"); }
    if (e.flash > 0) rr(ctx, -14, -33 + bob, 28, 33, 7, "rgba(255,255,255,.4)");
  }

  /* ---------------- Thornraider, minions and sentries ---------------- */
  function drawRaider(ctx, e, animT) {
    const step = Math.sin(e.walkT || animT * 3), bob = -Math.abs(step) * 1.2;
    shadow(ctx, 11.5, 2.8, 0.34);
    rr(ctx, -7 + step * 2, -13, 5.6, 13 - Math.max(0, -step) * 1.4, 1.6, "#5a4a2c", "#241c10", 1);
    rr(ctx, 1.4 - step * 2, -13, 5.6, 13 - Math.max(0, step) * 1.4, 1.6, "#6a5632", "#241c10", 1);
    ctx.save(); ctx.translate(9, -22 + bob); ctx.rotate(0.42 + step * 0.16);
    rr(ctx, -1.4, -15, 3, 25, 1, "#6b4a2a", "#2a1c10", 0.9);
    poly(ctx, [[1, -17], [11, -14], [10, -5], [2, -7]], "#b8c0c8", "#3a4048", 1); ctx.fillStyle = "#e8eef2"; ctx.fillRect(3, -15, 6, 1.6);
    ctx.restore();
    rr(ctx, -8.5, -28 + bob, 17, 16, 4, "#6a2c2c", "#2a1010", 1.2);
    rr(ctx, -6.5, -27 + bob, 13, 5, 2, "#8a3c34");
    ctx.fillStyle = "#c8a23c"; ctx.fillRect(-1.5, -26 + bob, 3, 13); ctx.fillStyle = "#f0d070"; ctx.fillRect(-0.5, -25 + bob, 1, 6);
    rr(ctx, -5.6, -37 + bob, 12.5, 10, 3.4, "#4f7a42", "#1c2c16", 1.2);
    poly(ctx, [[1, -37 + bob], [10, -34 + bob], [2, -31 + bob]], "#8a8f96", "#2a2e33", 0.9);
    poly(ctx, [[-2, -37 + bob], [-7, -44 + bob], [1, -38 + bob]], "#8a2c2c");
    ctx.save(); ctx.shadowColor = "#ff5a3a"; ctx.shadowBlur = 6; ctx.fillStyle = "#ffd06a"; rr(ctx, 1.6, -35.4 + bob, 2.6, 2.2, 0.8); ctx.restore();
    if (e.flash > 0) rr(ctx, -9, -37 + bob, 19, 37, 5, "rgba(255,255,255,.45)");
  }
  function drawMinion(ctx, m, animT) {
    const bob = Math.sin(animT * 3.4 + (m.phase || 0)) * 1.8;
    if (m.kind === "moth") {
      ctx.save(); ctx.translate(0, bob);
      ctx.save(); ctx.fillStyle = "rgba(216,180,255,.8)";
      ctx.beginPath(); ctx.ellipse(-8, -14, 9, 5.4, -0.5 + Math.sin(animT * 14) * 0.2, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.ellipse(8, -14, 9, 5.4, 0.5 - Math.sin(animT * 14) * 0.2, 0, TAU); ctx.fill();
      ctx.restore();
      ctx.save(); ctx.shadowColor = "#e8c8ff"; ctx.shadowBlur = 9;
      oval(ctx, 0, -13, 5.2, 8, "#7a5ab8", "#2e2050", 1.2); oval(ctx, 0, -22, 4, 3.6, "#e8d4ff"); ctx.restore();
      ctx.fillStyle = "#fff6d0"; ctx.fillRect(-2.6, -23.4, 2, 2); ctx.fillRect(0.8, -23.4, 2, 2);
      poly(ctx, [[0, -28], [4, -36], [0, -33], [-4, -36]], "#ffe27a", "#5a3a20", 0.9);
      ctx.restore(); return;
    }
    if (m.kind === "wisp") {
      ctx.save(); ctx.translate(0, bob);
      ctx.save(); ctx.shadowColor = "#ffb544"; ctx.shadowBlur = 10;
      oval(ctx, 0, -12, 6.2, 6.8, "#ff9a3c", "#5a2410", 1);
      oval(ctx, 0, -12, 3.6, 4.2, "#ffe08a"); oval(ctx, -1, -13, 1.6, 1.8, "#ffffff");
      poly(ctx, [[-4, -6], [-1, 1 + Math.sin(animT * 12) * 2], [2, -6]], "#ff7a2a"); poly(ctx, [[2, -6], [5, Math.sin(animT * 10) * 2], [5, -8]], "#ffb544");
      ctx.restore();
      ctx.fillStyle = "#ffd76a"; ctx.fillRect(-4, -13, 2, 2); ctx.fillRect(2, -13, 2, 2);
      ctx.restore(); return;
    }
    ctx.save(); ctx.translate(0, bob);
    shadow(ctx, 8, 2.2, 0.28);
    const big = m.kind === "sentinel";
    const c1 = big ? "#c8a23c" : "#4f9a52", c2 = big ? "#fff3b0" : "#a9e98e", c3 = big ? "#7c5a20" : "#2f6b3a";
    oval(ctx, 0, -9, big ? 8.6 : 7, big ? 9 : 7.6, c1, c3, 1.2);
    ctx.fillStyle = c2; ctx.fillRect(-2, -16, 4, 12);
    poly(ctx, [[-6, -13], [-12, -20], [-3, -15]], c1, c3, 0.9); poly(ctx, [[6, -13], [12, -20], [3, -15]], c1, c3, 0.9);
    poly(ctx, [[0, -21], [3, -27], [-3, -27]], c2, c3, 0.9);
    ctx.save(); ctx.shadowColor = c2; ctx.shadowBlur = 6; ctx.fillStyle = "#fff8d0"; ctx.fillRect(-3.4, -10, 2.6, 2.6); ctx.fillRect(1, -10, 2.6, 2.6); ctx.restore();
    if (big) { ctx.strokeStyle = c2; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(0, -11, 10.5, -0.4, 0.9); ctx.stroke(); }
    ctx.restore();
  }
  function drawSentry(ctx, s, animT) {
    const d = s.kind === "lumen";
    const bob = Math.sin(animT * 2.6 + s.phase) * 1.2;
    ctx.save(); ctx.translate(0, bob);
    shadow(ctx, 9, 2.4, 0.3);
    ctx.strokeStyle = d ? "#8a6a2a" : "#2f5a3a"; ctx.lineWidth = 2.2; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(-6, 0); ctx.quadraticCurveTo(-8, -6, -4, -12); ctx.moveTo(6, 0); ctx.quadraticCurveTo(8, -6, 4, -12); ctx.stroke();
    oval(ctx, 0, -15, 8.6, 8, d ? "#e9c46a" : "#5aa86a", d ? "#5a3a10" : "#1c3a22", 1.3);
    oval(ctx, 0, -16, 5.4, 4.6, d ? "#fff6c0" : "#c8ffb0");
    ctx.fillStyle = d ? "#7a5a20" : "#2f5a3a"; rr(ctx, s.face * 5, -19, 10, 6, 2);
    ctx.fillStyle = d ? "#ffe27a" : "#8cdc78"; ctx.fillRect(s.face > 0 ? 13 : -15, -18.4, 3, 4.8);
    ctx.save(); ctx.shadowColor = d ? "#fff0a8" : "#9fe08a"; ctx.shadowBlur = 8; ctx.fillStyle = "#ffffff";
    for (let i = 0; i < 3; i++) { const a = animT * 2 + i * 2.1 + s.phase; ctx.fillRect(Math.cos(a) * 6, -24 + Math.sin(a) * 3, 1.8, 1.8); }
    ctx.restore();
    ctx.restore();
  }

  /* ---------------- extra bosses ---------------- */
  function eyeBall(ctx, x, y, rx, ry, B, animT, tintA, tintB) {
    const tele = B.state === "dashTele", dash = B.state === "dash";
    oval(ctx, x, y, rx, ry, tintA, "#2a1630", 2);
    ctx.fillStyle = "rgba(255,255,255,.2)"; oval(ctx, x - rx * 0.3, y - ry * 0.36, rx * 0.4, ry * 0.3, "rgba(255,255,255,.28)");
    // veins
    ctx.strokeStyle = "rgba(150,40,110,.5)"; ctx.lineWidth = 1.2;
    for (let i = 0; i < 5; i++) { const a = i * 1.26 + 0.4; ctx.beginPath(); ctx.moveTo(x + Math.cos(a) * rx * 0.95, y + Math.sin(a) * ry * 0.9); ctx.lineTo(x + Math.cos(a + 0.3) * rx * 0.55, y + Math.sin(a + 0.3) * ry * 0.5); ctx.stroke(); }
    const lx = (B.lookX || 0), ly = (B.lookY || 0);
    const ix = x + lx * rx * 0.3, iy = y + ly * ry * 0.3;
    ctx.save(); ctx.shadowColor = "#ff6fd8"; ctx.shadowBlur = 12;
    oval(ctx, ix, iy, rx * 0.46, ry * 0.5, tintB, "#3a1640", 1.6);
    ctx.restore();
    oval(ctx, ix, iy, rx * 0.2, ry * 0.3, "#1a0c1e"); oval(ctx, ix - rx * 0.08, iy - ry * 0.1, rx * 0.07, ry * 0.09, "#ffffff");
    if (tele || dash) { ctx.strokeStyle = "rgba(255,120,220,.75)"; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y, rx + 3 + Math.sin(animT * 20) * 1.5, 0, TAU); ctx.stroke(); }
  }
  function drawEyeBoss(ctx, B, animT) {
    const enr = B.enraged, twin = !!B.twin;
    const flap = Math.sin(animT * 5);
    ctx.save();
    // trailing tendrils
    const n = twin ? 3 : 6;
    for (let i = 0; i < n; i++) {
      const a = Math.PI + (i - (n - 1) / 2) * 0.32 + Math.sin(animT * 3 + i) * 0.12;
      const len = (twin ? 15 : 24) + (i % 2) * 7;
      ctx.strokeStyle = enr ? "#7a2c52" : "#3e2c68"; ctx.lineWidth = 4.2;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(Math.cos(a) * len * 0.6, Math.sin(a) * len * 0.6 + flap * 3, Math.cos(a) * len, Math.sin(a) * len + Math.sin(animT * 4 + i) * 4); ctx.stroke();
    }
    if (twin) {
      eyeBall(ctx, -26, -6 + Math.sin(animT * 3.2) * 4, 19, 18, B, animT, enr ? "#f0d8e8" : "#f4ecff", enr ? "#ff3a5a" : "#ff5ad0");
      eyeBall(ctx, 26, 8 + Math.sin(animT * 3.2 + 1.6) * 4, 19, 18, B, animT, enr ? "#f0d8e8" : "#f4ecff", enr ? "#ff7a2a" : "#b06cff");
    } else {
      eyeBall(ctx, 0, 0, 34, 33, B, animT, enr ? "#ffe0e8" : "#f6eeff", enr ? "#ff3a5a" : "#ff5ad0");
    }
    if (B.flash > 0) { ctx.fillStyle = "rgba(255,255,255,.4)"; ctx.beginPath(); ctx.arc(0, 0, twin ? 44 : 34, 0, TAU); ctx.fill(); }
    ctx.restore();
  }
  function drawWormSeg(ctx, seg, i, B, animT) {
    const iron = !!B.iron, r = seg.r || 14;
    const base = iron ? "#5a6270" : "#4c3470", lite = iron ? "#a8b4c4" : "#7a56b0", dark = iron ? "#2c3440" : "#22143a";
    ctx.save(); ctx.translate(seg.x - (B.x || 0), seg.y - (B.y || 0));
    oval(ctx, 0, 0, r, r, base, dark, 2);
    oval(ctx, -r * 0.25, -r * 0.3, r * 0.42, r * 0.32, lite);
    if (iron) { for (let k = 0; k < 5; k++) { const a = k * 1.26; oval(ctx, Math.cos(a) * r * 0.72, Math.sin(a) * r * 0.72, 2.2, 2.2, k % 2 ? "#ffb544" : "#3a424c"); } }
    else if (i % 2 === 0) { ctx.save(); ctx.shadowColor = "#c08cff"; ctx.shadowBlur = 5; oval(ctx, r * 0.2, -r * 0.1, 2.4, 2.4, "#d8a8ff"); ctx.restore(); }
    if (i === 0) {
      // head: mandibles and eyes
      const f = B.facing || 1;
      poly(ctx, [[r * 0.7 * f, -r * 0.5], [r * 1.5 * f, -r * 0.9], [r * 1.1 * f, -r * 0.1]], dark);
      poly(ctx, [[r * 0.7 * f, r * 0.5], [r * 1.5 * f, r * 0.9], [r * 1.1 * f, r * 0.1]], dark);
      ctx.save(); ctx.shadowColor = iron ? "#ffb544" : "#ff7ad8"; ctx.shadowBlur = 8; oval(ctx, r * 0.35 * f, -r * 0.3, 3, 3.4, iron ? "#ffb544" : "#ff9ae6"); oval(ctx, r * 0.35 * f, r * 0.3, 3, 3.4, iron ? "#ffb544" : "#ff9ae6"); ctx.restore();
    }
    if (seg.flash > 0) oval(ctx, 0, 0, r, r, "rgba(255,255,255,.4)");
    ctx.restore();
  }
  function drawSkullBoss(ctx, B, animT) {
    const enr = B.enraged, prime = !!B.prime;
    const bone = prime ? "#8c98aa" : "#e4dcc4", dark = prime ? "#3c4858" : "#8c8268", glow = prime ? "#ffb544" : (enr ? "#ff5a4a" : "#7fe6ff");
    const bob = Math.sin(animT * 2.2) * 3;
    ctx.save(); ctx.translate(0, bob);
    // horns
    poly(ctx, [[-22, -20], [-44, -42], [-30, -14]], prime ? "#56647a" : dark, "#1a1610", 1.6);
    poly(ctx, [[22, -20], [44, -42], [30, -14]], prime ? "#56647a" : dark, "#1a1610", 1.6);
    // cranium
    rr(ctx, -30, -32, 60, 44, 22, bone, "#1e1a14", 2.4);
    ctx.fillStyle = "rgba(255,255,255,.25)"; rr(ctx, -22, -28, 20, 9, 4.5, "rgba(255,255,255,.25)");
    if (prime) { ctx.fillStyle = "#4a5666"; rr(ctx, -32, -12, 64, 8, 4, "#4a5666"); ctx.fillStyle = "#ffb544"; for (let i = -2; i <= 2; i++) oval(ctx, i * 12, -8, 2.6, 2.6, "#ffb544"); }
    // eye sockets
    oval(ctx, -13, -10, 11, 12, "#140f0c"); oval(ctx, 13, -10, 11, 12, "#140f0c");
    ctx.save(); ctx.shadowColor = glow; ctx.shadowBlur = 14; ctx.fillStyle = glow;
    oval(ctx, -11, -9, 5.4, 6, glow); oval(ctx, 13, -9, 5.4, 6, glow);
    ctx.restore();
    oval(ctx, -12, -10, 2.2, 3, "#1a1410"); oval(ctx, 12, -10, 2.2, 3, "#1a1410");
    // nose & jaw teeth
    poly(ctx, [[0, -2], [-6, 8], [6, 8]], "#14100c");
    rr(ctx, -22, 12, 44, 12, 5, bone, "#1e1a14", 2);
    ctx.fillStyle = "#2a231c"; ctx.fillRect(-17, 14, 34, 2);
    for (let i = 0; i < 7; i++) { ctx.fillStyle = bone; rr(ctx, -19 + i * 5.6, 16, 4, 8 - (i % 2) * 2, 1.4); }
    // cracks
    ctx.strokeStyle = "rgba(40,30,20,.6)"; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(20, -26); ctx.lineTo(14, -18); ctx.lineTo(19, -12); ctx.moveTo(-24, -18); ctx.lineTo(-18, -14); ctx.stroke();
    if (enr || B.state === "tele") { ctx.fillStyle = "rgba(255,140,90,.7)"; for (let i = 0; i < 4; i++) { const a = animT * 5 + i * 1.57; ctx.fillRect(Math.cos(a) * 36, Math.sin(a) * 24 + 6, 2.4, 2.4); } }
    if (B.flash > 0) rr(ctx, -30, -32, 60, 58, 22, "rgba(255,255,255,.35)");
    ctx.restore();
  }
  function drawMawBoss(ctx, B, animT) {
    const enr = B.enraged, t = animT;
    const wob = Math.sin(t * 3.4) * 3;
    ctx.save();
    // back mass: a wall of flesh
    for (let i = 0; i < 7; i++) {
      const oy = -86 + i * 28 + Math.sin(t * 2 + i) * 3;
      const ox = (i % 2 ? 1 : -1) * (8 + Math.sin(t * 1.7 + i * 1.3) * 5);
      oval(ctx, ox, oy, 30, 24, i % 2 ? "#5a1c24" : "#6e2228", "#220a0e", 2.4);
      oval(ctx, ox - 6, oy - 6, 12, 7, "rgba(255,120,110,.18)");
    }
    // eyes scattered
    const eyes = [[-12, -62], [14, -34], [-16, -8], [12, 20], [-8, 46], [18, 64]];
    for (let i = 0; i < eyes.length; i++) {
      const ex = eyes[i][0], ey = eyes[i][1] + Math.sin(t * 3 + i) * 2;
      oval(ctx, ex, ey, 8.5, 8, "#f4e0c8", "#3a1414", 1.6);
      ctx.save(); ctx.shadowColor = enr ? "#ff5a3a" : "#ffd06a"; ctx.shadowBlur = 8; oval(ctx, ex + (B.lookX || 0) * 2.6, ey + (B.lookY || 0) * 2.6, 4, 4.6, enr ? "#ff3a2a" : "#d8a02a"); ctx.restore();
      oval(ctx, ex + (B.lookX || 0) * 2.6, ey + (B.lookY || 0) * 2.6, 1.7, 2.2, "#1a0c0c");
    }
    // gaping jaw in the middle
    const jaw = 10 + Math.sin(t * 4) * 4 + (B.state === "roar" ? 10 : 0);
    oval(ctx, 0, 8, 20, 16 + jaw, "#1c0608", "#3a1014", 2);
    ctx.fillStyle = "#f0e2c0";
    for (let i = 0; i < 6; i++) { poly(ctx, [[-16 + i * 6, 8 - 14 - jaw * 0.3], [-13 + i * 6, 4 - jaw * 0.6], [-10 + i * 6, 8 - 14 - jaw * 0.3]], "#f0e2c0"); poly(ctx, [[-16 + i * 6, 8 + 14 + jaw * 0.3], [-13 + i * 6, 8 + 10 + jaw * 0.6], [-10 + i * 6, 8 + 14 + jaw * 0.3]], "#e0d0aa"); }
    // grasping hands
    for (let s = -1; s <= 1; s += 2) {
      const hy = -20 + (s > 0 ? 30 : 0) + Math.sin(t * 3 + s) * 4;
      oval(ctx, s * 34, hy, 12, 9, "#5a1c24", "#220a0e", 2);
      for (let k = 0; k < 3; k++) poly(ctx, [[s * 40, hy - 4 + k * 4], [s * 52, hy - 8 + k * 7 + Math.sin(t * 5 + k) * 2], [s * 42, hy + k * 2]], "#7a2a30", "#220a0e", 1.2);
    }
    if (B.flash > 0) { ctx.fillStyle = "rgba(255,255,255,.3)"; for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.arc(Math.sin(i * 2) * 12, -70 + i * 34, 28, 0, TAU); ctx.fill(); } }
    ctx.restore();
  }
  function drawGolemBoss(ctx, B, animT) {
    const enr = B.enraged, t = animT, bob = Math.sin(t * 1.8) * 1.6;
    const stone = "#6a6a58", stoneD = "#3c3c32", stoneL = "#8e8e76", moss = "#5c8a4a", mossL = "#86c46a", core = enr ? "#ff6a3a" : "#ffc44a";
    shadow(ctx, 42, 6.5, 0.4);
    ctx.save(); ctx.translate(0, bob * 0.3);
    // legs
    rr(ctx, -26, -34, 20, 34, 7, stoneD, "#1c1c16", 2); rr(ctx, 6, -34, 20, 34, 7, stoneD, "#1c1c16", 2);
    ctx.fillStyle = stone; rr(ctx, -23, -28, 8, 18, 3); rr(ctx, 9, -28, 8, 18, 3);
    rr(ctx, -30, -6, 28, 8, 4, "#2c2c24"); rr(ctx, 2, -6, 28, 8, 4, "#2c2c24");
    // body
    rr(ctx, -36, -88 + bob, 72, 58, 16, stone, "#1c1c16", 2.6);
    ctx.fillStyle = stoneL; rr(ctx, -30, -84 + bob, 22, 40, 8, stoneL);
    ctx.fillStyle = stoneD; rr(ctx, 14, -80 + bob, 18, 44, 8, stoneD);
    // moss drape
    oval(ctx, -22, -84 + bob, 18, 7, moss); oval(ctx, 16, -80 + bob, 14, 5, moss); oval(ctx, -34, -74 + bob, 5, 12, moss); oval(ctx, -28, -86 + bob, 10, 3.6, mossL);
    // carved face on torso
    oval(ctx, 2, -62 + bob, 22, 20, "#2a2a22", "#14140e", 2.4);
    ctx.save(); ctx.shadowColor = core; ctx.shadowBlur = 16; oval(ctx, 2, -62 + bob, 11, 11, core); oval(ctx, 0, -64 + bob, 4, 4.4, "#fff3c4"); ctx.restore();
    ctx.strokeStyle = core; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.moveTo(2, -52 + bob); ctx.lineTo(2, -46 + bob); ctx.moveTo(-14, -68 + bob); ctx.lineTo(-22, -72 + bob); ctx.moveTo(18, -68 + bob); ctx.lineTo(26, -72 + bob); ctx.stroke();
    // head
    rr(ctx, -18, -110 + bob, 36, 26, 10, stone, "#1c1c16", 2.4);
    ctx.fillStyle = stoneL; rr(ctx, -13, -107 + bob, 12, 7, 3, stoneL);
    ctx.save(); ctx.shadowColor = core; ctx.shadowBlur = 10; ctx.fillStyle = core; rr(ctx, -8, -100 + bob, 7, 4.6, 2); rr(ctx, 3, -100 + bob, 7, 4.6, 2); ctx.restore();
    ctx.fillStyle = "#22221c"; rr(ctx, -7, -91 + bob, 14, 3.4, 1.4);
    oval(ctx, 0, -113 + bob, 14, 4.6, moss); oval(ctx, -6, -115 + bob, 6, 2.4, mossL);
    // arms (raise when slamming)
    const raise = B.state === "slamTele" ? -1.6 : B.state === "slamHit" ? 0.4 : Math.sin(t * 1.5) * 0.12;
    for (let s = -1; s <= 1; s += 2) {
      ctx.save(); ctx.translate(s * 36, -78 + bob); ctx.rotate(raise * (s > 0 ? -1 : -1) * -1 * -0.6 + Math.sin(t * 1.4 + s) * 0.1);
      rr(ctx, s > 0 ? 0 : -20, -10, 22, 42, 9, stone, "#1c1c16", 2.2);
      ctx.fillStyle = stoneL; ctx.fillRect(s > 0 ? 3 : -16, -6, 8, 22);
      rr(ctx, s > 0 ? -2 : -34, 28, 36, 30, 11, stoneD, "#1c1c16", 2.4);
      ctx.fillStyle = stone; rr(ctx, s > 0 ? 2 : -30, 32, 20, 12, 5);
      ctx.fillStyle = core; rr(ctx, s > 0 ? 12 : -22, 44, 12, 5, 2);
      oval(ctx, s > 0 ? 6 : -26, 54, 14, 4.6, moss);
      ctx.restore();
    }
    if (B.flash > 0) { ctx.fillStyle = "rgba(255,255,255,.22)"; rr(ctx, -36, -110 + bob, 72, 82, 16, "rgba(255,255,255,.22)"); }
    ctx.restore();
  }
  /* ---------------- Expansion II bosses ---------------- */
  function drawWidowBoss(ctx, B, animT) {
    const enr = B.enraged, t = animT, web = enr ? "#ff9ae8" : "#d8c8ff", bodyC = B.flash > 0 ? "#ffffff" : (enr ? "#5a3a6a" : "#4a3a78"), dark = "#1c1430";
    const leap = B.state === "leap" || B.state === "leapTele", dead = B.dead;
    shadow(ctx, 36, 6, 0.4);
    ctx.save();
    if ((B.facing || 1) < 0) ctx.scale(-1, 1);
    const legY = leap ? -14 : 0, bob = leap ? 0 : Math.sin(t * 3) * 1.4;
    ctx.strokeStyle = dark; ctx.lineWidth = 4.2; ctx.lineCap = "round";
    for (let i = 0; i < 4; i++) { const k = i < 2 ? -1 : 1, bx = -14 + i * 9; ctx.beginPath(); ctx.moveTo(bx, -24 + bob); ctx.quadraticCurveTo(bx + k * 14, -46 - (i % 2) * 4, bx + k * 26, legY); ctx.stroke(); }
    ctx.strokeStyle = enr ? "#a05a9a" : "#7a6aa8"; ctx.lineWidth = 2;
    for (let i = 0; i < 4; i++) { const k = i < 2 ? -1 : 1, bx = -14 + i * 9; ctx.beginPath(); ctx.moveTo(bx, -24 + bob); ctx.quadraticCurveTo(bx + k * 14, -46 - (i % 2) * 4, bx + k * 26, legY); ctx.stroke(); }
    oval(ctx, -12, -36 + bob, 24, 20, bodyC, dark, 2.2);
    oval(ctx, -12, -40 + bob, 14, 9, enr ? "#8a5a9a" : "#5e4e94");
    ctx.save(); ctx.shadowColor = web; ctx.shadowBlur = 9; ctx.fillStyle = web; oval(ctx, -16, -38 + bob, 6, 4, web); oval(ctx, -4, -33 + bob, 4, 3, web); ctx.restore();
    oval(ctx, 16, -28 + bob, 13, 11, bodyC, dark, 2);
    for (let i = 0; i < 4; i++) { const ex = 12 + (i % 2) * 7, ey = -32 + bob + ((i / 2) | 0) * 5; ctx.save(); ctx.shadowColor = enr ? "#ff6a4a" : "#ffe27a"; ctx.shadowBlur = 6; ctx.fillStyle = enr ? "#ff8a5a" : "#ffe27a"; ctx.fillRect(ex, ey, 2.8, 2.8); ctx.restore(); }
    poly(ctx, [[22, -25 + bob], [30, -22 + bob], [28, -18 + bob], [22, -20 + bob]], enr ? "#ff9ae8" : "#c8b0ff", "#2a1a40", 1);
    if (dead) oval(ctx, -12, -36 + bob, 20, 15, "#1a1226");
    if (enr && !dead) { ctx.strokeStyle = "rgba(255,120,220,.55)"; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(-10, -34 + bob, 30 + Math.sin(t * 9) * 2.4, 0, TAU); ctx.stroke(); }
    ctx.restore();
  }
  function drawCinderhornBoss(ctx, B, animT) {
    const enr = B.enraged, t = animT, ch = B.state === "charge" || B.state === "chargeTele", dead = B.dead;
    const hide = B.flash > 0 ? "#ffffff" : (enr ? "#7a2e1e" : "#5a3a34"), dark = "#1a1010", horn = "#e8dcc0", glow = enr ? "#ff6a2a" : "#ffb04a";
    shadow(ctx, 44, 7, 0.42);
    ctx.save();
    if ((B.facing || 1) < 0) ctx.scale(-1, 1);
    if (ch) ctx.translate(Math.sin(t * 46) * 1.2, 0);
    const bob = Math.sin(t * 2.6) * 1.6, lunge = ch ? 6 : 0;
    ctx.fillStyle = dark; rr(ctx, -30, -26, 14, 26, 5); rr(ctx, -8, -26, 14, 26, 5); rr(ctx, 14, -26, 14, 26, 5);
    ctx.fillStyle = hide; rr(ctx, -27, -22, 8, 16, 3); rr(ctx, -5, -22, 8, 16, 3); rr(ctx, 17, -22, 8, 16, 3);
    rr(ctx, -38 + lunge, -74 + bob, 72, 52, 20, hide, dark, 3);
    ctx.fillStyle = enr ? "#9a3c24" : "#6e4a40"; rr(ctx, -30 + lunge, -68 + bob, 24, 30, 10);
    ctx.fillStyle = "#3a2420"; rr(ctx, 8 + lunge, -62 + bob, 20, 32, 9);
    for (let i = 0; i < 4; i++) { ctx.save(); ctx.shadowColor = glow; ctx.shadowBlur = 8; ctx.fillStyle = glow; ctx.fillRect(-22 + i * 11 + lunge, -50 + bob + (i % 2) * 6 + Math.sin(t * 5 + i) * 1.6, 4, 4); ctx.restore(); }
    poly(ctx, [[-26 + lunge, -70 + bob], [-44 + lunge, -92 + bob], [-18 + lunge, -74 + bob]], horn, "#3a3028", 1.6);
    poly(ctx, [[14 + lunge, -72 + bob], [34 + lunge, -90 + bob], [22 + lunge, -68 + bob]], horn, "#3a3028", 1.6);
    rr(ctx, 16 + lunge, -86 + bob, 32, 28, 10, hide, dark, 2.4);
    ctx.fillStyle = dark; rr(ctx, 40 + lunge, -76 + bob, 8, 6, 2); ctx.save(); ctx.shadowColor = glow; ctx.shadowBlur = 9; ctx.fillStyle = enr ? "#ff5a2a" : "#ffd05a"; ctx.fillRect(42 + lunge, -74 + bob, 4, 3.2); ctx.restore();
    poly(ctx, [[42 + lunge, -84 + bob], [58 + lunge, -104 + bob], [46 + lunge, -80 + bob]], horn, "#3a3028", 1.6);
    poly(ctx, [[38 + lunge, -80 + bob], [52 + lunge, -78 + bob], [40 + lunge, -70 + bob]], "#3a2420", dark, 1.6);
    if (Math.sin(t * 7 + 1) > 0.2 && !dead) oval(ctx, 52 + lunge, -100 + bob, 8 + Math.sin(t * 5) * 2, 6, "rgba(255,150,70,.35)");
    if (enr && !dead) { ctx.strokeStyle = "rgba(255,110,52,.55)"; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.arc(-2, -50 + bob, 46 + Math.sin(t * 6) * 2.6, 0, TAU); ctx.stroke(); }
    ctx.restore();
  }
  function drawSeraphBoss(ctx, B, animT) {
    const enr = B.enraged, t = animT, dead = B.dead, glass = B.flash > 0 ? "#ffffff" : (enr ? "#ffe0a0" : "#bfeaff"), core = enr ? "#ffb04a" : "#e8fbff", dark = "#1a3248";
    const bob = Math.sin(t * 2.1) * 4, dive = B.state === "dive" || B.state === "diveTele";
    ctx.save();
    if ((B.facing || 1) < 0) ctx.scale(-1, 1);
    ctx.rotate(dive ? 0.4 : Math.sin(t * 1.3) * 0.06);
    ctx.save(); ctx.shadowColor = core; ctx.shadowBlur = 12; ctx.strokeStyle = glass; ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.ellipse(0, -58 + bob, 22, 7, 0, 0, TAU); ctx.stroke(); ctx.restore();
    const flap = Math.sin(t * 3) * 6;
    for (const k of [-1, 1]) {
      poly(ctx, [[k * 8, -24 + bob], [k * 44, -54 - flap + bob], [k * 52, -26 + bob], [k * 40, -12 + bob], [k * 30, -30 + bob], [k * 22, -10 + bob]], glass, dark, 1.8);
      ctx.strokeStyle = "rgba(255,255,255,.6)"; ctx.lineWidth = 1.2;
      for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(k * 10, -24 + bob); ctx.lineTo(k * (38 + i * 4), -40 + i * 9 - flap * 0.5 + bob); ctx.stroke(); }
    }
    poly(ctx, [[0, -44 + bob], [16, -22 + bob], [10, 12 + bob], [-10, 12 + bob], [-16, -22 + bob]], glass, dark, 2);
    poly(ctx, [[0, -36 + bob], [8, -20 + bob], [0, 4 + bob], [-8, -20 + bob]], core, dark, 1);
    ctx.save(); ctx.shadowColor = core; ctx.shadowBlur = 10; oval(ctx, 0, -28 + bob, 5.4, 6, "#ffffff"); ctx.restore();
    ctx.fillStyle = dark; oval(ctx, 2, -28 + bob, 2.2, 3, dark);
    oval(ctx, 0, -50 + bob, 11, 12, glass, dark, 1.8);
    ctx.save(); ctx.shadowColor = core; ctx.shadowBlur = 8; ctx.fillStyle = enr ? "#ff6a4a" : "#ffd05a"; ctx.fillRect(-5, -52 + bob, 3.4, 2.8); ctx.fillRect(2, -52 + bob, 3.4, 2.8); ctx.restore();
    for (let i = 0; i < 5; i++) { const a = t * 1.8 + i * 1.26; const sx = Math.cos(a) * 34, sy = Math.sin(a) * 10 - 26 + bob; ctx.save(); ctx.shadowColor = core; ctx.shadowBlur = 6; ctx.fillStyle = glass; poly(ctx, [[sx, sy - 5], [sx + 3, sy], [sx, sy + 5], [sx - 3, sy]], glass); ctx.restore(); }
    if (dead) oval(ctx, 0, -26 + bob, 30, 40, "rgba(20,40,60,.6)");
    ctx.restore();
  }

  /* ---------------- region mood layers (Expansion II) ---------------- */
  function drawRegionFx(ctx, VW, VH, region, t, tod, camX, horizonY, caveAmt, mist, ember) {
    if (caveAmt > 0.6) return;
    const k = 1 - caveAmt;
    if (region === "moor") {
      ctx.save(); ctx.globalAlpha = 0.22 * k;
      const g = ctx.createLinearGradient(0, horizonY - 90, 0, horizonY + 150);
      g.addColorStop(0, "rgba(120,180,150,0)"); g.addColorStop(0.6, "rgba(120,180,150,.8)"); g.addColorStop(1, "rgba(40,80,70,0)");
      ctx.fillStyle = g; ctx.fillRect(0, horizonY - 90, VW, 240);
      ctx.globalAlpha = 0.3 * k; ctx.fillStyle = "rgba(210,240,230,.6)";
      for (let i = 0; i < 5; i++) {
        const yy = horizonY - 20 + i * 22; const off = ((i * 173 + t * (8 + i * 3) - camX * 0.06 * (i + 1)) % (VW + 240) + VW + 240) % (VW + 240) - 120;
        ctx.beginPath(); ctx.ellipse(off, yy, 150 + i * 24, 15 + i * 2, 0, 0, TAU); ctx.fill();
        ctx.beginPath(); ctx.ellipse(off - VW * 0.7, yy + 6, 130, 13, 0, 0, TAU); ctx.fill();
      }
      ctx.restore();
    } else if (region === "cinderwaste") {
      ctx.save(); ctx.globalAlpha = 0.26 * k;
      const g = ctx.createLinearGradient(0, horizonY - 130, 0, horizonY + 170);
      g.addColorStop(0, "rgba(120,50,24,0)"); g.addColorStop(0.55, "rgba(170,72,30,.85)"); g.addColorStop(1, "rgba(40,24,22,0)");
      ctx.fillStyle = g; ctx.fillRect(0, horizonY - 130, VW, 300);
      ctx.globalAlpha = 0.65 * k;
      for (let i = 0; i < 26; i++) {
        const px2 = ((i * 97 + t * (18 + (i % 5) * 6) - camX * 0.1) % (VW + 40) + VW + 40) % (VW + 40) - 20;
        const py2 = horizonY + 60 - ((t * (26 + (i % 7) * 8) + i * 53) % 240);
        ctx.fillStyle = i % 3 ? "rgba(255,150,70,.8)" : "rgba(255,220,140,.85)";
        ctx.fillRect(px2, py2, 2.4, 2.4);
      }
      ctx.restore();
    }
    if (mist) {
      const a = Math.min(1, (mist.t || 0) / 4) * 0.5 * k;
      ctx.save(); ctx.fillStyle = "rgba(206,226,224," + a.toFixed(3) + ")"; ctx.fillRect(0, 0, VW, VH);
      ctx.globalAlpha = Math.min(1, a * 1.4); ctx.fillStyle = "rgba(240,250,248,.8)";
      for (let i = 0; i < 6; i++) { const yy = VH * (0.2 + i * 0.14); const off = ((i * 211 + t * (14 + i * 5)) % (VW + 360) + VW + 360) % (VW + 360) - 180; ctx.beginPath(); ctx.ellipse(off, yy, 220, 30, 0, 0, TAU); ctx.fill(); }
      ctx.restore();
    }
    if (ember) {
      ctx.save(); const g = ctx.createLinearGradient(0, 0, 0, VH); g.addColorStop(0, "rgba(255,110,40,.2)"); g.addColorStop(1, "rgba(120,30,10,0)");
      ctx.fillStyle = g; ctx.fillRect(0, 0, VW, VH); ctx.restore();
    }
  }
  function drawProjectile(ctx, p, animT) {
    const x = p.x, y = p.y;
    ctx.save(); ctx.translate(x, y);
    if (p.type === "arrow") {
      const a = Math.atan2(p.vy, p.vx); ctx.rotate(a);
      ctx.fillStyle = p.trail || "#d8b46a"; ctx.fillRect(-10, -1, 16, 2); poly(ctx, [[6, -2.6], [12, 0], [6, 2.6]], p.tip || "#f4ecd8");
      ctx.fillStyle = "#f4ecd8"; poly(ctx, [[-10, 0], [-14, -3], [-9, -1]], "#f4ecd8"); poly(ctx, [[-10, 0], [-14, 3], [-9, 1]], "#f4ecd8");
    } else if (p.type === "bolt") {
      const col = p.col || "#ffb544"; ctx.save(); ctx.shadowColor = col; ctx.shadowBlur = 10; oval(ctx, 0, 0, 5.4, 4.2, col); oval(ctx, 0, 0, 2.4, 2, "#ffffff"); ctx.restore();
      ctx.strokeStyle = col; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-p.vx * 0.035, -p.vy * 0.035); ctx.lineTo(0, 0); ctx.stroke();
    } else if (p.type === "shot") {
      ctx.save(); ctx.shadowColor = p.col || "#ff9a4a"; ctx.shadowBlur = 6;
      oval(ctx, 0, 0, p.r || 4, p.r || 4, p.col || "#e8d8b0", "#2a2018", 1); ctx.restore();
    } else if (p.type === "eye") {
      oval(ctx, 0, 0, 5.4, 5, "#f0e0d0", "#3a1414", 1.2); oval(ctx, 0, 0, 2.6, 2.8, p.col || "#ff5a3a"); oval(ctx, 0, 0, 1, 1.4, "#1a0c0c");
    } else if (p.type === "rock") {
      oval(ctx, 0, 0, p.r || 8, (p.r || 8) * 0.86, "#6a6a58", "#2a2a20", 1.6); oval(ctx, -2, -2, 3, 2, "#8e8e76");
    } else if (p.type === "star") {
      ctx.save(); ctx.shadowColor = "#7ab6ff"; ctx.shadowBlur = 8; oval(ctx, 0, 0, 4, 4, "#bfe0ff"); ctx.restore();
    }
    ctx.restore();
  }

  window.HArt = { palette, buildLayers, drawBackground, drawPlayer, drawBramble, drawMossback, drawDuskwing, drawHusk, drawBoss, drawPedestal, drawRootheart, drawTent, drawSignpost, drawCampfire, drawShock, drawSeed, drawNpc, drawWalker, drawSkeleton, drawHornet, drawEater, drawAntlion, drawImp, drawBurner, drawWraith, drawEyeBoss, drawWormSeg, drawSkullBoss, drawMawBoss, drawGolemBoss, drawProjectile, drawRaider, drawMinion, drawSentry, drawBogling, drawReedspitter, drawGlowmoth, drawCinderling, drawAshwing, drawSlagbeast, drawWidowBoss, drawCinderhornBoss, drawSeraphBoss, drawRegionFx };
})();
