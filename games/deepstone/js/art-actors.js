/* Deepstone — animated characters, creatures, props and cave backdrop. */
import { ITEMS } from "./data.js?v=7";

const TAU = Math.PI * 2;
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
function blob(ctx, x, y, rad, inner, outer) {
  const g = ctx.createRadialGradient(x - rad * 0.3, y - rad * 0.3, rad * 0.1, x, y, rad);
  g.addColorStop(0, inner); g.addColorStop(1, outer);
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(x, y, rad, 0, TAU); ctx.fill();
}
function mulberry(a) {
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* ====================================================================== */
/*  PLAYER                                                                */
/* ====================================================================== */
export function drawPlayer2(ctx, p, t, icons) {
  const face = p.face || 1;
  const moving = Math.abs(p.vx) > 6 && p.onGround;
  const air = !p.onGround;
  const rise = p.vy < -30;
  const ph = moving ? (p.walkT || 0) * 0.13 : 0;
  const br = Math.sin(t * 2.2) * 0.55;
  const stack = p.inv ? p.inv[p.sel] : null;
  const item = stack ? ITEMS[stack.id] : null;

  ctx.save();
  ctx.translate(Math.round(p.x), Math.round(p.y));
  ctx.scale(face, 1);
  if (p.invuln > 0 && Math.floor(p.invuln * 18) % 2 === 0) ctx.globalAlpha = 0.55;

  // ground shadow
  ctx.fillStyle = "rgba(0,0,0,.3)";
  ctx.beginPath(); ctx.ellipse(0, 14.5, air ? 6 : 8, 2.5, 0, 0, TAU); ctx.fill();

  /* ---- scarf: three trailing segments that flutter with speed ---- */
  const spd = Math.min(1, Math.abs(p.vx) / 150);
  const wave = Math.sin(t * 7.5) * 1.6;
  const lift = air ? (rise ? 3 : -2) : 0;
  ctx.lineCap = "round";
  for (let i = 0; i < 3; i++) {
    const len = 5 + spd * 4 + i * 2.4;
    const sx0 = -3.6 - i * len * 0.55;
    const sy0 = -5.6 + i * 0.5 + Math.sin(t * 8 + i * 1.3) * (1.2 + spd) + lift * (i * 0.5);
    ctx.strokeStyle = i === 0 ? "#d98a4e" : i === 1 ? "#c9753f" : "#a85c30";
    ctx.lineWidth = 2.6 - i * 0.5;
    ctx.beginPath();
    ctx.moveTo(sx0, sy0);
    ctx.quadraticCurveTo(sx0 - len * 0.5, sy0 - 2 + wave * 0.5, sx0 - len, sy0 + wave * (0.5 + i * 0.3));
    ctx.stroke();
  }
  ctx.strokeStyle = "rgba(255,200,150,.5)"; ctx.lineWidth = 0.8;
  ctx.beginPath(); ctx.moveTo(-3.6, -5.8); ctx.quadraticCurveTo(-8, -7 + wave * 0.4, -11 - spd * 3, -5 + wave * 0.6 + lift); ctx.stroke();

  /* ---- backpack + bedroll ---- */
  ctx.fillStyle = "#4a3320"; rr(ctx, -8.4, -4.6 + br * 0.4, 4.2, 8.4, 1.8); ctx.fill();
  ctx.fillStyle = "#6b4a2c"; rr(ctx, -8.0, -3.6 + br * 0.4, 1.6, 6.4, 0.8); ctx.fill();
  ctx.fillStyle = "#8a6a3c"; rr(ctx, -9.0, -6.6 + br * 0.4, 5.4, 2.4, 1.2); ctx.fill();
  ctx.fillStyle = "#c9a45c"; ctx.fillRect(-8.6, -6.2 + br * 0.4, 4.6, 0.7);
  // little lantern on the pack
  ctx.fillStyle = "#3a3a44"; ctx.fillRect(-9.6, -1.2 + br * 0.4, 1.6, 2.4);
  ctx.fillStyle = "#ffd27a"; ctx.fillRect(-9.4, -0.8 + br * 0.4, 1.2, 1.6);
  ctx.fillStyle = "rgba(255,200,110,.25)"; ctx.beginPath(); ctx.arc(-8.8, 0 + br * 0.4, 3.4, 0, TAU); ctx.fill();

  /* ---- legs ---- */
  const legSwing = moving ? Math.sin(ph) * 0.85 : 0;
  const legLift = moving ? Math.max(0, Math.cos(ph)) * 1.6 : 0;
  const drawLeg = (side, ang, lift) => {
    const hx = side * 2.4, hy = 4.2;
    const kx = hx + Math.sin(ang) * 4.6, ky = hy + Math.cos(ang) * 4.6;
    const fx = kx + Math.sin(ang * 0.55) * 4.4, fy = ky + Math.cos(ang * 0.55) * 4.4 - lift;
    ctx.strokeStyle = "#223c44"; ctx.lineWidth = 3.6; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(kx, ky); ctx.stroke();
    ctx.strokeStyle = "#2f5560"; ctx.lineWidth = 3.2;
    ctx.beginPath(); ctx.moveTo(kx, ky); ctx.lineTo(fx, fy); ctx.stroke();
    // knee pad
    ctx.fillStyle = "#3d6f78"; ctx.beginPath(); ctx.arc(kx, ky, 1.5, 0, TAU); ctx.fill();
    // boot
    ctx.fillStyle = "#3d2a1c"; rr(ctx, fx - 2.2, fy - 0.6, 4.6, 2.6, 1.1); ctx.fill();
    ctx.fillStyle = "#5a3f2a"; ctx.fillRect(fx - 1.8, fy - 0.4, 2.6, 0.8);
  };
  if (air) {
    drawLeg(-1, rise ? 0.55 : -0.35, rise ? 2.4 : 0.6);
    drawLeg(1, rise ? -0.5 : 0.45, rise ? 1.2 : 0.2);
  } else {
    drawLeg(-1, -legSwing, legLift);
    drawLeg(1, legSwing, moving ? Math.max(0, -Math.cos(ph)) * 1.6 : 0);
  }

  /* ---- torso ---- */
  const lean = moving ? 0.06 : 0;
  ctx.save();
  ctx.rotate(lean);
  const body = ctx.createLinearGradient(0, -6 + br, 0, 6 + br);
  body.addColorStop(0, "#49a08a"); body.addColorStop(0.55, "#35806f"); body.addColorStop(1, "#235a51");
  ctx.fillStyle = body;
  rr(ctx, -5.8, -5.4 + br, 11.6, 11.6, 3.4); ctx.fill();
  // tunic hem
  ctx.fillStyle = "#235a51"; rr(ctx, -5.8, 3.4 + br, 11.6, 2.8, 1.6); ctx.fill();
  // highlight
  ctx.fillStyle = "rgba(255,255,255,.16)"; rr(ctx, -4.6, -4.6 + br, 2.2, 8.2, 1.1); ctx.fill();
  // strap
  ctx.strokeStyle = "#5a3a22"; ctx.lineWidth = 1.8;
  ctx.beginPath(); ctx.moveTo(-4.6, -5 + br); ctx.lineTo(4.2, 3.6 + br); ctx.stroke();
  ctx.strokeStyle = "#8a623c"; ctx.lineWidth = 0.7;
  ctx.beginPath(); ctx.moveTo(-4.2, -5 + br); ctx.lineTo(4.4, 3.4 + br); ctx.stroke();
  // belt + buckle + pouch
  ctx.fillStyle = "#4a2f18"; ctx.fillRect(-5.6, 1.4 + br, 11.2, 1.8);
  ctx.fillStyle = "#e8b24a"; ctx.fillRect(-0.9, 1.3 + br, 2, 2);
  ctx.fillStyle = "#7a5230"; rr(ctx, 2.6, 2.2 + br, 3, 3.2, 1); ctx.fill();
  ctx.fillStyle = "#a87c48"; ctx.fillRect(3.1, 2.6 + br, 2, 0.8);
  // collar
  ctx.fillStyle = "#d9814e"; rr(ctx, -3.4, -5.8 + br, 7.4, 2.2, 1.1); ctx.fill();
  ctx.fillStyle = "#f0a76a"; ctx.fillRect(-2.8, -5.6 + br, 5.6, 0.7);
  ctx.restore();

  /* ---- back arm (swings with the run) ---- */
  const armSwing = moving ? -Math.sin(ph) * 0.9 : Math.sin(t * 2.2) * 0.08;
  ctx.strokeStyle = "#2b6a5f"; ctx.lineWidth = 3; ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(-3.6, -3.2 + br);
  ctx.lineTo(-3.6 - Math.sin(armSwing) * 5.4, -3.2 + br + Math.cos(armSwing) * 5.4);
  ctx.stroke();
  ctx.fillStyle = "#e8b98a";
  ctx.beginPath(); ctx.arc(-3.6 - Math.sin(armSwing) * 5.8, -3.2 + br + Math.cos(armSwing) * 5.8, 1.6, 0, TAU); ctx.fill();

  /* ---- head ---- */
  const hy = -9.6 + br * 0.7;
  ctx.fillStyle = "#e8b98a";
  ctx.beginPath(); ctx.arc(0.8, hy, 4.8, 0, TAU); ctx.fill();
  ctx.fillStyle = "#f6d2ac";
  ctx.beginPath(); ctx.arc(-0.2, hy - 0.4, 4.0, 0, TAU); ctx.fill();
  // hair tuft
  ctx.fillStyle = "#3a2a1c";
  ctx.beginPath(); ctx.moveTo(2.4, hy - 4.4); ctx.quadraticCurveTo(5.4, hy - 5.2, 5.2, hy - 2.6); ctx.quadraticCurveTo(4.2, hy - 3.6, 2.8, hy - 3.4); ctx.fill();
  // hood
  const hood = ctx.createLinearGradient(0, hy - 6, 0, hy + 3);
  hood.addColorStop(0, "#3d8f7c"); hood.addColorStop(1, "#255c53");
  ctx.fillStyle = hood;
  ctx.beginPath();
  ctx.arc(0.2, hy - 0.8, 5.4, Math.PI * 0.86, Math.PI * 2.08);
  ctx.quadraticCurveTo(-4.6, hy + 2.2, -5.2, hy + 5.4);
  ctx.lineTo(-2.2, hy + 4.2);
  ctx.quadraticCurveTo(-2.4, hy + 0.6, 0.2, hy - 0.4);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = "rgba(190,245,225,.4)"; ctx.lineWidth = 0.9;
  ctx.beginPath(); ctx.arc(0.2, hy - 0.8, 5.4, Math.PI * 0.9, Math.PI * 2.02); ctx.stroke();
  // face details
  ctx.fillStyle = "#1a2329";
  ctx.beginPath(); ctx.arc(2.9, hy - 0.2, 0.95, 0, TAU); ctx.fill();
  ctx.fillStyle = "#d8f4ff";
  ctx.beginPath(); ctx.arc(3.15, hy - 0.45, 0.36, 0, TAU); ctx.fill();
  ctx.strokeStyle = "#7a4a2c"; ctx.lineWidth = 0.7;
  ctx.beginPath(); ctx.moveTo(2.0, hy - 1.8); ctx.lineTo(3.9, hy - 1.5); ctx.stroke();
  ctx.strokeStyle = "rgba(120,70,40,.65)"; ctx.lineWidth = 0.7;
  ctx.beginPath(); ctx.moveTo(2.6, hy + 2.1); ctx.quadraticCurveTo(3.4, hy + 2.5, 4.1, hy + 2.0); ctx.stroke();
  // cheek blush
  ctx.fillStyle = "rgba(230,120,100,.28)";
  ctx.beginPath(); ctx.arc(1.4, hy + 1.2, 1.2, 0, TAU); ctx.fill();

  /* ---- front arm + held item ---- */
  const swing = p.swing > 0 ? p.swing : 0;
  let ang = -0.42 + Math.sin(t * 2.2) * 0.05;
  if (air) ang = rise ? -1.15 : -0.15;
  if (swing > 0) ang = -2.0 + (1 - swing) * 3.0;
  const hx = 3.2 + Math.cos(ang) * 6.8;
  const hy2 = -3.0 + br + Math.sin(ang) * 6.8;
  ctx.strokeStyle = "#35806f"; ctx.lineWidth = 3.2; ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(3.0, -3.2 + br); ctx.lineTo(hx, hy2); ctx.stroke();
  ctx.strokeStyle = "rgba(255,255,255,.14)"; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(3.0, -3.8 + br); ctx.lineTo(hx, hy2 - 0.6); ctx.stroke();
  // glove
  ctx.fillStyle = "#c9753f";
  ctx.beginPath(); ctx.arc(hx, hy2, 1.9, 0, TAU); ctx.fill();
  ctx.fillStyle = "#f0a76a";
  ctx.beginPath(); ctx.arc(hx - 0.4, hy2 - 0.4, 0.9, 0, TAU); ctx.fill();

  if (item && stack) {
    const cv = icons[stack.id];
    if (item.kind === "pick" || item.kind === "axe" || item.kind === "sword" || item.kind === "bow") {
      if (cv) {
        ctx.save();
        ctx.translate(hx, hy2);
        ctx.rotate(ang + (swing > 0 ? 0.5 : 1.2));
        ctx.drawImage(cv, -4.5, -11.5, 11.5, 11.5);
        ctx.restore();
      }
      if (swing > 0.15) {
        // swing arc
        ctx.save();
        ctx.globalAlpha = Math.min(1, swing * 1.2) * 0.7;
        ctx.strokeStyle = item.kind === "sword" ? "#fff2c8" : "#bfe8dc";
        ctx.lineWidth = 2.4; ctx.lineCap = "round";
        ctx.beginPath(); ctx.arc(3.2, -3, 12.5, ang - 0.9, ang + 0.35); ctx.stroke();
        ctx.restore();
      }
    } else if (item.kind === "block" && cv) {
      ctx.save();
      ctx.translate(hx + 1.4, hy2 + 1.2);
      ctx.rotate(-0.12);
      ctx.drawImage(cv, -4.8, -4.8, 9.6, 9.6);
      ctx.restore();
    } else if (stack.id === "torch") {
      ctx.save();
      ctx.translate(hx + 1.2, hy2 - 1);
      ctx.rotate(0.25);
      ctx.fillStyle = "#6b4527"; ctx.fillRect(-1, -2, 2, 8);
      ctx.fillStyle = "#8c5f35"; ctx.fillRect(-1, -2, 1, 8);
      const f = 0.8 + Math.sin(t * 12) * 0.2;
      blob(ctx, 0, -4, 7 * f, "rgba(255,220,140,.75)", "rgba(255,120,30,0)");
      ctx.fillStyle = "#ff9a3c"; ctx.beginPath(); ctx.ellipse(0, -4, 2.2, 3.4 * f, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = "#ffe9a8"; ctx.beginPath(); ctx.ellipse(0, -3.6, 1.1, 2 * f, 0, 0, TAU); ctx.fill();
      ctx.restore();
    } else if ((item.kind === "potion" || item.kind === "food") && cv) {
      ctx.save();
      ctx.translate(hx + 1.2, hy2 + 0.6);
      ctx.rotate(0.2);
      ctx.drawImage(cv, -5, -6, 12, 12);
      ctx.restore();
    }
  }

  if (p.hurtT > 0) {
    ctx.globalAlpha = 0.5 * Math.min(1, p.hurtT * 5);
    ctx.fillStyle = "#ff6a5a";
    rr(ctx, -6.4, -14.6, 12.8, 29.6, 4); ctx.fill();
    ctx.globalAlpha = 1;
  }
  ctx.restore();
}

/* ====================================================================== */
/*  CREATURES                                                             */
/* ====================================================================== */
export function drawMob2(ctx, m, t) {
  const x = m.x, y = m.y, w = m.w, h = m.h;
  const flash = m.hitT > 0 && Math.floor(m.hitT * 30) % 2 === 0;
  const face = m.face || 1;
  ctx.save();
  ctx.translate(Math.round(x), Math.round(y));
  ctx.scale(face, 1);

  if (m.type === "slime") {
    ctx.fillStyle = "rgba(0,0,0,.25)";
    ctx.beginPath(); ctx.ellipse(0, h / 2 + 1.5, w / 2, 2.4, 0, 0, TAU); ctx.fill();
    const sq = 1 + Math.sin(t * 7 + m.seed) * 0.08 + Math.max(-0.18, Math.min(0.18, (m.vy || 0) * 0.0004));
    const g = ctx.createLinearGradient(0, -h * sq, 0, h * sq);
    g.addColorStop(0, flash ? "#ffffff" : "#8ff0c4");
    g.addColorStop(0.55, flash ? "#ffffff" : "#4cc296");
    g.addColorStop(1, flash ? "#ffffff" : "#237a60");
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.ellipse(0, h * 0.08, w * 0.52, h * 0.5 * sq, 0, 0, TAU); ctx.fill();
    // inner core
    ctx.fillStyle = "rgba(20,80,64,.45)";
    ctx.beginPath(); ctx.ellipse(1.5, h * 0.16, w * 0.24, h * 0.2, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,.4)";
    ctx.beginPath(); ctx.ellipse(-w * 0.2, -h * 0.2, w * 0.15, h * 0.1, -0.4, 0, TAU); ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,.75)";
    ctx.beginPath(); ctx.arc(-w * 0.24, -h * 0.26, 1.1, 0, TAU); ctx.fill();
    // face
    const blink = Math.sin(t * 1.3 + m.seed) > 0.96 ? 0.25 : 1;
    ctx.fillStyle = "#123a32";
    ctx.beginPath(); ctx.ellipse(2.6, -1.4, 1.5, 1.9 * blink, 0, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.ellipse(7.6, -1.4, 1.5, 1.9 * blink, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = "#e8fff6";
    ctx.beginPath(); ctx.arc(3.0, -2.0, 0.55, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(8.0, -2.0, 0.55, 0, TAU); ctx.fill();
    ctx.strokeStyle = "#123a32"; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(5.1, 2.2, 2.2, 0.15, Math.PI - 0.15); ctx.stroke();
    // drip
    ctx.fillStyle = "rgba(140,240,200,.6)";
    ctx.beginPath(); ctx.ellipse(-w * 0.34, h * 0.34 + Math.sin(t * 5 + m.seed) * 0.6, 1.2, 1.8, 0, 0, TAU); ctx.fill();
  } else if (m.type === "crawler") {
    ctx.fillStyle = "rgba(0,0,0,.25)";
    ctx.beginPath(); ctx.ellipse(0, h / 2 + 1.5, w / 2, 2.2, 0, 0, TAU); ctx.fill();
    const walk = (m.x || 0) * 0.16;
    // legs
    ctx.strokeStyle = flash ? "#fff" : "#2e2544"; ctx.lineWidth = 1.5; ctx.lineCap = "round";
    for (let i = -2; i <= 2; i++) {
      const off = Math.sin(walk + i * 1.4) * 2.2;
      const bx = i * 3.2;
      ctx.beginPath(); ctx.moveTo(bx, 0); ctx.lineTo(bx - 2.4, h / 2 + 1 + off); ctx.lineTo(bx - 3.6, h / 2 + 3.4 + off * 0.4); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(bx, 0); ctx.lineTo(bx + 2.4, h / 2 + 1 - off); ctx.lineTo(bx + 3.6, h / 2 + 3.4 - off * 0.4); ctx.stroke();
    }
    // abdomen segments
    for (let i = 2; i >= 0; i--) {
      const sx = -i * 3.6 - 1.4;
      const g = ctx.createLinearGradient(0, -h / 2, 0, h / 2);
      g.addColorStop(0, flash ? "#fff" : i === 0 ? "#a48ad8" : "#8a72bc");
      g.addColorStop(1, flash ? "#fff" : i === 0 ? "#6a5698" : "#56447e");
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.ellipse(sx, -0.6, 3.6, h * 0.42 - i * 0.6, 0, 0, TAU); ctx.fill();
      ctx.strokeStyle = "rgba(30,22,52,.55)"; ctx.lineWidth = 0.8;
      ctx.beginPath(); ctx.arc(sx, -0.6, 2.2, -0.9, 0.9); ctx.stroke();
      ctx.fillStyle = "rgba(255,255,255,.2)";
      ctx.beginPath(); ctx.ellipse(sx - 0.8, -h * 0.24, 1.6, 0.8, -0.3, 0, TAU); ctx.fill();
    }
    // head
    ctx.fillStyle = flash ? "#fff" : "#4a3a70";
    ctx.beginPath(); ctx.ellipse(w * 0.3, 0, 4.2, 3.6, 0, 0, TAU); ctx.fill();
    // mandibles
    ctx.strokeStyle = flash ? "#fff" : "#d8c8f0"; ctx.lineWidth = 1.3;
    const mj = Math.sin(t * 9 + m.seed) * 0.8;
    ctx.beginPath(); ctx.moveTo(w * 0.44, 1); ctx.quadraticCurveTo(w * 0.56, 2 + mj, w * 0.5, 4 + mj); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(w * 0.44, -1); ctx.quadraticCurveTo(w * 0.56, -2 - mj, w * 0.5, -4 - mj); ctx.stroke();
    // eyes
    ctx.fillStyle = "#ffe9a8";
    ctx.beginPath(); ctx.arc(w * 0.36, -1.6, 1.3, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(w * 0.36, 1.4, 1.1, 0, TAU); ctx.fill();
    ctx.fillStyle = "#2a1c3a";
    ctx.beginPath(); ctx.arc(w * 0.4, -1.6, 0.6, 0, TAU); ctx.fill();
  } else if (m.type === "bat") {
    const flap = Math.sin(t * 22 + m.seed);
    ctx.fillStyle = "rgba(0,0,0,.18)";
    ctx.beginPath(); ctx.ellipse(0, 14, 5, 1.6, 0, 0, TAU); ctx.fill();
    // wings with finger ribs
    for (const s of [-1, 1]) {
      const tipY = -3 - flap * 7;
      ctx.fillStyle = flash ? "#fff" : "#5a3f66";
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(s * 7, -5 + tipY * 0.5, s * 15, tipY);
      ctx.quadraticCurveTo(s * 12, 1 + flap * 2, s * 12.5, 5 + flap * 1.5);
      ctx.quadraticCurveTo(s * 8, 2.4, s * 6.5, 5.5 + flap);
      ctx.quadraticCurveTo(s * 4, 2.4, 0, 4);
      ctx.fill();
      ctx.strokeStyle = flash ? "#fff" : "#3b2a46"; ctx.lineWidth = 0.8;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(s * 15, tipY); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, 1); ctx.lineTo(s * 12.5, 5 + flap * 1.5); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, 1.6); ctx.lineTo(s * 6.5, 5.5 + flap); ctx.stroke();
    }
    // body
    ctx.fillStyle = flash ? "#fff" : "#3b2a46";
    ctx.beginPath(); ctx.ellipse(0, 1, 4.4, 5.4, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,.12)";
    ctx.beginPath(); ctx.ellipse(-1.2, -0.6, 1.8, 2.6, 0.2, 0, TAU); ctx.fill();
    // ears
    ctx.fillStyle = flash ? "#fff" : "#3b2a46";
    ctx.beginPath(); ctx.moveTo(-3.4, -3.6); ctx.lineTo(-4.6, -8.4); ctx.lineTo(-1.4, -4.8); ctx.fill();
    ctx.beginPath(); ctx.moveTo(3.4, -3.6); ctx.lineTo(4.6, -8.4); ctx.lineTo(1.4, -4.8); ctx.fill();
    ctx.fillStyle = "#c98cb8";
    ctx.beginPath(); ctx.moveTo(-3.2, -4.4); ctx.lineTo(-4.0, -7.2); ctx.lineTo(-2.0, -5.0); ctx.fill();
    ctx.beginPath(); ctx.moveTo(3.2, -4.4); ctx.lineTo(4.0, -7.2); ctx.lineTo(2.0, -5.0); ctx.fill();
    // eyes + fangs
    ctx.fillStyle = "#ffe08a";
    ctx.beginPath(); ctx.arc(1.8, -1.2, 1.15, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(-1.8, -1.2, 1.15, 0, TAU); ctx.fill();
    ctx.fillStyle = "#2a1c33";
    ctx.beginPath(); ctx.arc(2.0, -1.2, 0.5, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(-1.6, -1.2, 0.5, 0, TAU); ctx.fill();
    ctx.fillStyle = "#f4f0e8";
    ctx.beginPath(); ctx.moveTo(-1.4, 4); ctx.lineTo(-0.8, 6.4); ctx.lineTo(-0.2, 4); ctx.fill();
    ctx.beginPath(); ctx.moveTo(1.4, 4); ctx.lineTo(0.8, 6.4); ctx.lineTo(0.2, 4); ctx.fill();
  } else if (m.type === "shade") {
    const bob = Math.sin(t * 3 + m.seed) * 2;
    ctx.fillStyle = "rgba(0,0,0,.22)";
    ctx.beginPath(); ctx.ellipse(0, 14, 6, 2, 0, 0, TAU); ctx.fill();
    // aura
    blob(ctx, 0, -2 + bob, 14, "rgba(120,80,190,.28)", "rgba(60,30,110,0)");
    ctx.globalAlpha = 0.95;
    const g = ctx.createLinearGradient(0, -14 + bob, 0, 14 + bob);
    g.addColorStop(0, flash ? "#fff" : "#3a2d58");
    g.addColorStop(0.6, flash ? "#fff" : "#241d33");
    g.addColorStop(1, flash ? "#fff" : "#161022");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(-7.5, 12 + bob);
    ctx.quadraticCurveTo(-10, -2 + bob, -4, -10 + bob);
    ctx.quadraticCurveTo(0, -15 + bob, 4, -10 + bob);
    ctx.quadraticCurveTo(10, -2 + bob, 7.5, 12 + bob);
    ctx.lineTo(5, 8 + bob); ctx.lineTo(3.4, 13 + bob); ctx.lineTo(1.4, 8.6 + bob);
    ctx.lineTo(0, 13.6 + bob); ctx.lineTo(-1.6, 8.6 + bob); ctx.lineTo(-3.6, 13 + bob); ctx.lineTo(-5, 8 + bob);
    ctx.closePath(); ctx.fill();
    // hood opening
    ctx.fillStyle = "#0d0a16";
    ctx.beginPath(); ctx.ellipse(0.6, -6.4 + bob, 4.4, 5.2, 0, 0, TAU); ctx.fill();
    // eyes
    ctx.fillStyle = "#b9f6ff";
    ctx.shadowColor = "#7fe8ff"; ctx.shadowBlur = 6;
    ctx.beginPath(); ctx.ellipse(2.6, -6.4 + bob, 1.5, 1.1, 0.2, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.ellipse(-1.8, -6.4 + bob, 1.5, 1.1, -0.2, 0, TAU); ctx.fill();
    ctx.shadowBlur = 0;
    // wispy arms
    ctx.strokeStyle = "rgba(60,45,90,.85)"; ctx.lineWidth = 2.4; ctx.lineCap = "round";
    const sw = Math.sin(t * 4 + m.seed) * 2;
    ctx.beginPath(); ctx.moveTo(-6, -2 + bob); ctx.quadraticCurveTo(-11, 2 + sw + bob, -9, 8 + bob); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(6, -2 + bob); ctx.quadraticCurveTo(11, 2 - sw + bob, 9, 8 + bob); ctx.stroke();
    ctx.globalAlpha = 1;
  } else if (m.type === "skeleton") {
    const walk = (m.x || 0) * 0.14;
    const sw = Math.sin(walk) * 2.4;
    ctx.fillStyle = "rgba(0,0,0,.22)";
    ctx.beginPath(); ctx.ellipse(0, h / 2 + 0.5, 5.5, 1.8, 0, 0, TAU); ctx.fill();
    const bone = flash ? "#fff" : "#d6dde2", boneDk = flash ? "#fff" : "#9aa6b0";
    // legs
    ctx.strokeStyle = bone; ctx.lineWidth = 2.2; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(-1.6, 6); ctx.lineTo(-2.4 + sw, 10); ctx.lineTo(-2.8 + sw, 14); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(1.6, 6); ctx.lineTo(2.4 - sw, 10); ctx.lineTo(2.8 - sw, 14); ctx.stroke();
    ctx.fillStyle = boneDk;
    ctx.fillRect(-4.2 + sw, 13.4, 3.2, 1.4); ctx.fillRect(1.2 - sw, 13.4, 3.2, 1.4);
    // pelvis + spine + ribs
    ctx.fillStyle = boneDk; rr(ctx, -2.6, 4.6, 5.2, 2.4, 1); ctx.fill();
    ctx.strokeStyle = bone; ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.moveTo(0, 4.6); ctx.lineTo(0, -2); ctx.stroke();
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 3; i++) {
      const ry = -1.4 + i * 2.2;
      ctx.beginPath(); ctx.moveTo(-4.2, ry); ctx.quadraticCurveTo(0, ry + 1.6, 4.2, ry); ctx.stroke();
    }
    // tattered wrap
    ctx.fillStyle = "#5a3a4a";
    ctx.beginPath(); ctx.moveTo(-3.4, 4.4); ctx.lineTo(3.4, 4.4); ctx.lineTo(2.6, 8.4); ctx.lineTo(1.2, 6.6); ctx.lineTo(0, 9); ctx.lineTo(-1.4, 6.6); ctx.lineTo(-2.8, 8.4); ctx.closePath(); ctx.fill();
    // arms + bone club
    ctx.strokeStyle = bone; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(-3.6, -1.6); ctx.lineTo(-6.4, 2.4 + Math.sin(walk) * 1.2); ctx.stroke();
    const ax = 5.6, ay = 1.2 + Math.sin(walk + 1) * 1.4;
    ctx.beginPath(); ctx.moveTo(3.6, -1.6); ctx.lineTo(ax, ay); ctx.stroke();
    ctx.strokeStyle = boneDk; ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(ax + 5, ay - 4.4); ctx.stroke();
    ctx.fillStyle = bone; ctx.beginPath(); ctx.arc(ax + 5.4, ay - 4.8, 2.2, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(ax + 3.4, ay - 5.6, 1.4, 0, TAU); ctx.fill();
    // skull
    ctx.fillStyle = bone;
    ctx.beginPath(); ctx.ellipse(0.6, -7.4, 5, 4.8, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = boneDk; rr(ctx, -2.2, -4.4, 5.6, 2.4, 1); ctx.fill();
    ctx.fillStyle = "#1c2430";
    ctx.beginPath(); ctx.ellipse(2.6, -7.6, 1.5, 1.7, 0, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.ellipse(-1.4, -7.6, 1.5, 1.7, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = "#ff9a5a";
    ctx.beginPath(); ctx.arc(2.8, -7.4, 0.65, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(-1.2, -7.4, 0.65, 0, TAU); ctx.fill();
    ctx.fillStyle = "#1c2430";
    ctx.beginPath(); ctx.moveTo(0.6, -6); ctx.lineTo(1.4, -4.8); ctx.lineTo(-0.2, -4.8); ctx.fill();
    ctx.fillStyle = boneDk;
    for (let i = 0; i < 3; i++) ctx.fillRect(-1.2 + i * 1.5, -3.6, 0.8, 1.2);
  } else if (m.type === "golem") {
    const walk = (m.x || 0) * 0.1;
    const sw = Math.sin(walk) * 2;
    ctx.fillStyle = "rgba(0,0,0,.3)";
    ctx.beginPath(); ctx.ellipse(0, h / 2 + 1, w / 2, 3, 0, 0, TAU); ctx.fill();
    const stone = flash ? "#fff" : "#6a6f7e", stoneDk = flash ? "#fff" : "#4a4f5e", stoneHi = flash ? "#fff" : "#8f95a4";
    // legs
    ctx.fillStyle = stoneDk;
    rr(ctx, -9, 6 + sw * 0.4, 7, 10 - sw * 0.4, 2); ctx.fill();
    rr(ctx, 2, 6 - sw * 0.4, 7, 10 + sw * 0.4, 2); ctx.fill();
    ctx.fillStyle = stone; rr(ctx, -9, 6 + sw * 0.4, 7, 3, 1.5); ctx.fill(); rr(ctx, 2, 6 - sw * 0.4, 7, 3, 1.5); ctx.fill();
    // torso
    const tg = ctx.createLinearGradient(0, -8, 0, 8);
    tg.addColorStop(0, stoneHi); tg.addColorStop(0.5, stone); tg.addColorStop(1, stoneDk);
    ctx.fillStyle = tg; rr(ctx, -10, -8, 20, 16, 4); ctx.fill();
    // moss
    ctx.fillStyle = "rgba(86,150,84,.75)";
    ctx.beginPath(); ctx.ellipse(-6, -6, 4, 2, -0.2, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.ellipse(7, 4, 3, 1.6, 0.3, 0, TAU); ctx.fill();
    // rune core
    const pulse = 0.6 + Math.sin(t * 4 + m.seed) * 0.4;
    blob(ctx, 0, -1, 7, `rgba(255,170,90,${(0.5 * pulse).toFixed(3)})`, "rgba(255,120,40,0)");
    ctx.fillStyle = "#ffb054"; ctx.beginPath(); ctx.moveTo(0, -5); ctx.lineTo(3.4, -1); ctx.lineTo(0, 3); ctx.lineTo(-3.4, -1); ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#ffe9b8"; ctx.beginPath(); ctx.moveTo(0, -3.4); ctx.lineTo(1.6, -1); ctx.lineTo(0, 1.4); ctx.lineTo(-1.6, -1); ctx.closePath(); ctx.fill();
    // cracks
    ctx.strokeStyle = "rgba(255,150,70,.55)"; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(-8, 2); ctx.lineTo(-4, 0); ctx.lineTo(-6, -4); ctx.moveTo(8, -3); ctx.lineTo(5, -1); ctx.stroke();
    // arms
    ctx.fillStyle = stoneDk;
    rr(ctx, -16, -6 + sw * 0.5, 6, 14, 2.5); ctx.fill();
    rr(ctx, 10, -6 - sw * 0.5, 6, 14, 2.5); ctx.fill();
    ctx.fillStyle = stone; rr(ctx, -16, -6 + sw * 0.5, 6, 4, 2); ctx.fill(); rr(ctx, 10, -6 - sw * 0.5, 6, 4, 2); ctx.fill();
    ctx.fillStyle = stoneHi; rr(ctx, -17, 6 + sw * 0.5, 8, 5, 2); ctx.fill(); rr(ctx, 9, 6 - sw * 0.5, 8, 5, 2); ctx.fill();
    // head
    ctx.fillStyle = stone; rr(ctx, -6, -17, 12, 10, 3); ctx.fill();
    ctx.fillStyle = stoneHi; rr(ctx, -6, -17, 12, 3, 1.5); ctx.fill();
    ctx.fillStyle = "#1c1f26"; rr(ctx, -4, -13, 8, 2.6, 1); ctx.fill();
    ctx.fillStyle = "#ffd27a";
    ctx.fillRect(-2.6, -12.4, 2, 1.4); ctx.fillRect(0.8, -12.4, 2, 1.4);
    ctx.fillStyle = "rgba(86,150,84,.7)"; ctx.beginPath(); ctx.ellipse(4, -16, 2.4, 1.2, 0.2, 0, TAU); ctx.fill();
  } else if (m.type === "warden") {
    drawWarden(ctx, m, t, flash);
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
}

function drawWarden(ctx, m, t, flash) {
  const w = m.w, h = m.h;
  const phase = m.phase || 1;
  const bob = Math.sin(t * 2) * 1.5;
  const walk = (m.x || 0) * 0.08;
  const sw = Math.sin(walk) * 2.2;
  const glow = phase >= 3 ? "#ff5f7e" : phase === 2 ? "#c98cff" : "#b47cff";
  const glowRgb = phase >= 3 ? "255,95,126" : phase === 2 ? "201,140,255" : "180,124,255";
  const stone = flash ? "#fff" : phase >= 3 ? "#5c444e" : phase === 2 ? "#4e4862" : "#4a4a5e";
  const stoneDk = flash ? "#fff" : phase >= 3 ? "#3c2a34" : phase === 2 ? "#332e44" : "#30303f";
  const stoneHi = flash ? "#fff" : phase >= 3 ? "#7a5a64" : phase === 2 ? "#6a6282" : "#66667e";
  const air = !m.onGround;
  const rise = m.vy < -60;

  // shadow
  ctx.fillStyle = "rgba(0,0,0,.34)";
  ctx.beginPath(); ctx.ellipse(0, h / 2 + 2, w / 2, 4.4, 0, 0, TAU); ctx.fill();
  // ground telegraph before a slam
  if (m.onGround && m.jumpT !== undefined && m.jumpT < 0.6) {
    const k = 1 - m.jumpT / 0.6;
    ctx.strokeStyle = `rgba(${glowRgb},${(0.35 + k * 0.5).toFixed(3)})`;
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(0, h / 2 + 2, 20 + k * 22, 6 + k * 6, 0, 0, TAU); ctx.stroke();
  }
  // phase aura
  if (phase >= 2) {
    blob(ctx, 0, -2 + bob, 34, `rgba(${glowRgb},${phase >= 3 ? 0.3 : 0.18})`, "rgba(0,0,0,0)");
  }
  if (phase >= 3) {
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    for (let i = 0; i < 5; i++) {
      const fx = -20 + i * 10 + Math.sin(t * 6 + i) * 2;
      const fh = 10 + Math.sin(t * 9 + i * 1.7) * 5;
      const g = ctx.createLinearGradient(0, -h / 2, 0, -h / 2 - fh);
      g.addColorStop(0, "rgba(255,110,130,.5)"); g.addColorStop(1, "rgba(255,60,90,0)");
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.moveTo(fx - 4, -h / 2 + 6 + bob); ctx.quadraticCurveTo(fx, -h / 2 - fh, fx + 4, -h / 2 + 6 + bob); ctx.fill();
    }
    ctx.restore();
  }

  // legs
  const legOff = air ? 0 : sw;
  ctx.fillStyle = stoneDk;
  rr(ctx, -19, 6 + legOff * 0.4, 14, 20 - legOff * 0.4, 4); ctx.fill();
  rr(ctx, 5, 6 - legOff * 0.4, 14, 20 + legOff * 0.4, 4); ctx.fill();
  ctx.fillStyle = stone;
  rr(ctx, -19, 6 + legOff * 0.4, 14, 8, 3); ctx.fill();
  rr(ctx, 5, 6 - legOff * 0.4, 14, 8, 3); ctx.fill();
  ctx.fillStyle = stoneHi;
  rr(ctx, -19, 6 + legOff * 0.4, 14, 2.4, 1.2); ctx.fill();
  rr(ctx, 5, 6 - legOff * 0.4, 14, 2.4, 1.2); ctx.fill();
  // knee plates
  ctx.fillStyle = stoneHi; rr(ctx, -17, 14 + legOff * 0.4, 10, 5, 2); ctx.fill(); rr(ctx, 7, 14 - legOff * 0.4, 10, 5, 2); ctx.fill();
  // feet
  ctx.fillStyle = stoneDk; rr(ctx, -21, 23 + legOff * 0.2, 17, 5, 2); ctx.fill(); rr(ctx, 4, 23 - legOff * 0.2, 17, 5, 2); ctx.fill();

  // waist
  ctx.fillStyle = stoneDk; rr(ctx, -17, 0 + bob * 0.5, 34, 10, 4); ctx.fill();
  ctx.fillStyle = stone; rr(ctx, -17, 0 + bob * 0.5, 34, 4, 2); ctx.fill();
  // hanging rune cloth
  ctx.fillStyle = phase >= 3 ? "#6a2438" : "#3a2a5a";
  ctx.beginPath(); ctx.moveTo(-8, 8 + bob * 0.5); ctx.lineTo(8, 8 + bob * 0.5); ctx.lineTo(6, 18 + bob * 0.5); ctx.lineTo(2, 15 + bob * 0.5); ctx.lineTo(0, 20 + bob * 0.5); ctx.lineTo(-2, 15 + bob * 0.5); ctx.lineTo(-6, 18 + bob * 0.5); ctx.closePath(); ctx.fill();
  ctx.fillStyle = glow; ctx.fillRect(-1.2, 11 + bob * 0.5, 2.4, 2.4);

  // torso
  const tg = ctx.createLinearGradient(0, -18 + bob, 0, 4 + bob);
  tg.addColorStop(0, stoneHi); tg.addColorStop(0.45, stone); tg.addColorStop(1, stoneDk);
  ctx.fillStyle = tg;
  rr(ctx, -22, -18 + bob, 44, 22, 7); ctx.fill();
  // chest plates
  ctx.fillStyle = "rgba(255,255,255,.08)";
  rr(ctx, -18, -16 + bob, 16, 8, 3); ctx.fill();
  rr(ctx, 2, -16 + bob, 16, 8, 3); ctx.fill();
  // carved runes
  ctx.strokeStyle = glow; ctx.lineWidth = 1.6; ctx.lineCap = "round";
  ctx.globalAlpha = 0.75 + Math.sin(t * 4) * 0.2;
  ctx.beginPath();
  ctx.moveTo(-16, -10 + bob); ctx.lineTo(-12, -6 + bob); ctx.lineTo(-15, -2 + bob);
  ctx.moveTo(16, -11 + bob); ctx.lineTo(12, -7 + bob); ctx.lineTo(15, -3 + bob);
  ctx.stroke();
  ctx.globalAlpha = 1;
  // cracks glowing
  ctx.strokeStyle = `rgba(${glowRgb},.7)`; ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(-9, -14 + bob); ctx.lineTo(-5, -9 + bob); ctx.lineTo(-8, -5 + bob);
  ctx.moveTo(10, -13 + bob); ctx.lineTo(6, -8 + bob); ctx.lineTo(9, -4 + bob);
  ctx.stroke();
  // core
  const pulse = 0.65 + Math.sin(t * (phase >= 3 ? 9 : 5)) * 0.35;
  blob(ctx, 0, -7 + bob, 15, `rgba(${glowRgb},${(0.55 * pulse).toFixed(3)})`, "rgba(0,0,0,0)");
  ctx.fillStyle = "#1a1024"; ctx.beginPath(); ctx.arc(0, -7 + bob, 6.4, 0, TAU); ctx.fill();
  ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(0, -7 + bob, 4.6 + pulse * 0.8, 0, TAU); ctx.fill();
  ctx.fillStyle = "#fff0ff"; ctx.beginPath(); ctx.arc(-1.2, -8.2 + bob, 1.8, 0, TAU); ctx.fill();
  // core cage bars
  ctx.strokeStyle = stoneDk; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.moveTo(-5, -12 + bob); ctx.lineTo(-5, -2 + bob); ctx.moveTo(5, -12 + bob); ctx.lineTo(5, -2 + bob); ctx.stroke();

  // shoulders + arms
  const armUp = air && rise && m.slam;
  const armY = armUp ? -22 : -8;
  for (const s of [-1, 1]) {
    const ax = s * 27;
    // pauldron
    ctx.fillStyle = stoneDk;
    rr(ctx, ax - 9, -20 + bob, 18, 13, 5); ctx.fill();
    ctx.fillStyle = stone;
    rr(ctx, ax - 9, -20 + bob, 18, 6, 3); ctx.fill();
    ctx.fillStyle = stoneHi; rr(ctx, ax - 8, -20 + bob, 16, 2.2, 1.1); ctx.fill();
    // spikes
    ctx.fillStyle = stoneHi;
    ctx.beginPath(); ctx.moveTo(ax - 7, -20 + bob); ctx.lineTo(ax - 10, -27 + bob); ctx.lineTo(ax - 3, -20 + bob); ctx.fill();
    ctx.beginPath(); ctx.moveTo(ax + 7, -20 + bob); ctx.lineTo(ax + 10, -27 + bob); ctx.lineTo(ax + 3, -20 + bob); ctx.fill();
    // arm
    const swingArm = armUp ? 0 : Math.sin(walk + (s > 0 ? Math.PI : 0)) * 2;
    ctx.fillStyle = stoneDk;
    rr(ctx, ax - 7, armY + 10 + bob + swingArm, 14, 16, 4); ctx.fill();
    ctx.fillStyle = stone;
    rr(ctx, ax - 7, armY + 10 + bob + swingArm, 14, 6, 3); ctx.fill();
    // fist
    ctx.fillStyle = stoneHi;
    rr(ctx, ax - 9, armY + 24 + bob + swingArm, 18, 12, 4); ctx.fill();
    ctx.fillStyle = stone;
    rr(ctx, ax - 9, armY + 30 + bob + swingArm, 18, 6, 3); ctx.fill();
    ctx.strokeStyle = "rgba(20,18,28,.5)"; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(ax - 4, armY + 27 + bob + swingArm); ctx.lineTo(ax - 4, armY + 34 + bob + swingArm); ctx.moveTo(ax + 2, armY + 27 + bob + swingArm); ctx.lineTo(ax + 2, armY + 34 + bob + swingArm); ctx.stroke();
    if (armUp) {
      ctx.strokeStyle = `rgba(${glowRgb},.5)`; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(ax, armY + 24 + bob); ctx.lineTo(ax, armY + 12 + bob); ctx.stroke();
    }
  }

  // head
  const hy = -27 + bob;
  ctx.fillStyle = stoneDk; rr(ctx, -11, hy - 8, 22, 15, 5); ctx.fill();
  ctx.fillStyle = stone; rr(ctx, -11, hy - 8, 22, 7, 3); ctx.fill();
  ctx.fillStyle = stoneHi; rr(ctx, -10, hy - 8, 20, 2.2, 1.1); ctx.fill();
  // horns / crown
  ctx.fillStyle = stoneHi;
  ctx.beginPath(); ctx.moveTo(-10, hy - 7); ctx.quadraticCurveTo(-17, hy - 13, -14, hy - 20); ctx.quadraticCurveTo(-11, hy - 14, -6, hy - 8); ctx.fill();
  ctx.beginPath(); ctx.moveTo(10, hy - 7); ctx.quadraticCurveTo(17, hy - 13, 14, hy - 20); ctx.quadraticCurveTo(11, hy - 14, 6, hy - 8); ctx.fill();
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.moveTo(0, hy - 12); ctx.lineTo(3, hy - 7); ctx.lineTo(0, hy - 4); ctx.lineTo(-3, hy - 7); ctx.closePath(); ctx.fill();
  // brow + eyes
  ctx.fillStyle = "#14101c"; rr(ctx, -8, hy - 2, 16, 4.4, 2); ctx.fill();
  const eyeGlow = m.tele > 0 ? 1 : 0.75 + Math.sin(t * 5) * 0.25;
  ctx.save();
  ctx.shadowColor = glow; ctx.shadowBlur = 8 * eyeGlow;
  ctx.fillStyle = phase >= 3 ? "#ffd0d8" : "#f0e0ff";
  rr(ctx, -6, hy - 1, 4.6, 2.6, 1.2); ctx.fill();
  rr(ctx, 1.4, hy - 1, 4.6, 2.6, 1.2); ctx.fill();
  ctx.restore();
  // jaw
  ctx.fillStyle = stoneDk; rr(ctx, -7, hy + 4, 14, 4, 2); ctx.fill();
  ctx.fillStyle = "#14101c";
  for (let i = 0; i < 4; i++) ctx.fillRect(-5 + i * 3, hy + 4, 1.4, 2.4);

  // attack wind-up: charging orb in front of the mouth
  if (m.tele > 0) {
    const k = 1 - Math.min(1, m.tele / 0.5);
    const ox = 14, oy = hy + 6;
    blob(ctx, ox, oy, 6 + k * 8, `rgba(${glowRgb},${(0.5 + k * 0.4).toFixed(3)})`, "rgba(0,0,0,0)");
    ctx.fillStyle = "#fff0ff"; ctx.beginPath(); ctx.arc(ox, oy, 1.6 + k * 3, 0, TAU); ctx.fill();
  }
}

/* ====================================================================== */
/*  PROPS                                                                 */
/* ====================================================================== */
export function drawCampfire(ctx, x, y, t, seed = 0) {
  const f = 0.82 + Math.sin(t * 11 + seed) * 0.18;
  const px = x + 8, py = y + 8;
  const g = ctx.createRadialGradient(px, py, 0, px, py, 26);
  g.addColorStop(0, `rgba(255,214,130,${(0.42 * f).toFixed(3)})`);
  g.addColorStop(0.45, `rgba(255,140,50,${(0.16 * f).toFixed(3)})`);
  g.addColorStop(1, "rgba(255,110,30,0)");
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(px, py, 26, 0, TAU); ctx.fill();
  // layered flame
  const sway = Math.sin(t * 7 + seed) * 1.4;
  ctx.fillStyle = `rgba(255,120,36,${(0.9 * f).toFixed(3)})`;
  ctx.beginPath();
  ctx.moveTo(px - 4, py + 1);
  ctx.quadraticCurveTo(px - 5 + sway, py - 5, px + sway * 0.6, py - 10 - f * 2);
  ctx.quadraticCurveTo(px + 5 + sway, py - 4, px + 4, py + 1);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = `rgba(255,180,70,${(0.95 * f).toFixed(3)})`;
  ctx.beginPath();
  ctx.moveTo(px - 2.6, py + 1);
  ctx.quadraticCurveTo(px - 3 + sway * 0.6, py - 4, px + sway * 0.3, py - 7 - f * 1.4);
  ctx.quadraticCurveTo(px + 3 + sway * 0.6, py - 3, px + 2.6, py + 1);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = `rgba(255,244,200,${(0.95 * f).toFixed(3)})`;
  ctx.beginPath(); ctx.ellipse(px + sway * 0.2, py - 1.4, 1.4, 2.6 * f, 0, 0, TAU); ctx.fill();
  // sparks
  for (let i = 0; i < 3; i++) {
    const k = (t * 0.9 + i * 0.37 + seed) % 1;
    ctx.fillStyle = `rgba(255,200,110,${(1 - k).toFixed(3)})`;
    ctx.fillRect(px + Math.sin(t * 3 + i * 2) * 5, py - 6 - k * 16, 1.2, 1.2);
  }
}

export function drawGlowshroom(ctx, x, y, t, seed = 0) {
  const a = 0.45 + 0.4 * Math.max(0, Math.sin(t * 1.8 + seed));
  const px = x + 8, py = y + 8;
  const g = ctx.createRadialGradient(px, py, 0, px, py, 16);
  g.addColorStop(0, `rgba(110,240,215,${(0.4 * a).toFixed(3)})`);
  g.addColorStop(1, "rgba(60,180,160,0)");
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(px, py, 16, 0, TAU); ctx.fill();
  ctx.fillStyle = `rgba(220,255,248,${(0.8 * a).toFixed(3)})`;
  ctx.beginPath(); ctx.arc(x + 5.5, y + 6, 1.1, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.arc(x + 10.5, y + 8, 0.9, 0, TAU); ctx.fill();
}

export function drawVine(ctx, x, y, t, seed = 0) {
  const sway = Math.sin(t * 1.6 + seed) * 1.2;
  ctx.strokeStyle = "#4a924a"; ctx.lineWidth = 1.4; ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(x + 4, y); ctx.quadraticCurveTo(x + 4 + sway, y + 8, x + 3 + sway, y + 16); ctx.stroke();
  ctx.fillStyle = "#6fb85e";
  ctx.beginPath(); ctx.ellipse(x + 6 + sway * 0.5, y + 6, 2.2, 1.1, 0.5, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.ellipse(x + 2 + sway * 0.8, y + 11, 2.2, 1.1, -0.5, 0, TAU); ctx.fill();
}

export function drawFlower(ctx, x, y, t, seed = 0) {
  const sway = Math.sin(t * 2 + seed) * 0.8;
  ctx.save();
  ctx.translate(x + 8, y + 15);
  ctx.rotate(sway * 0.06);
  ctx.translate(-(x + 8), -(y + 15));
  ctx.strokeStyle = "#3f8a3e"; ctx.lineWidth = 1.2; ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(x + 8, y + 15); ctx.quadraticCurveTo(x + 7 + sway, y + 10, x + 8 + sway, y + 7); ctx.stroke();
  ctx.fillStyle = "#4a924a";
  ctx.beginPath(); ctx.ellipse(x + 5.4 + sway * 0.4, y + 11, 2.2, 1, -0.5, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.ellipse(x + 10.6 + sway * 0.4, y + 12, 2.2, 1, 0.5, 0, TAU); ctx.fill();
  const col = ["#ff8fb0", "#ffd166", "#8fc8ff", "#c99cff"][seed & 3];
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * TAU - Math.PI / 2;
    ctx.fillStyle = col;
    ctx.beginPath(); ctx.ellipse(x + 8 + sway + Math.cos(a) * 2.4, y + 6 + Math.sin(a) * 2.4, 1.7, 1.3, a, 0, TAU); ctx.fill();
  }
  ctx.fillStyle = "#fff0b8"; ctx.beginPath(); ctx.arc(x + 8 + sway, y + 6, 1.2, 0, TAU); ctx.fill();
  ctx.restore();
}

export function drawStalactite(ctx, x, y, t, seed = 0) {
  const drip = (t * 0.35 + seed * 0.21) % 1;
  if (drip < 0.12) {
    ctx.fillStyle = `rgba(160,220,255,${(0.7 * (1 - drip / 0.12)).toFixed(3)})`;
    ctx.beginPath(); ctx.arc(x + 8, y + 13 + drip * 20, 1.1, 0, TAU); ctx.fill();
  }
}

/* ====================================================================== */
/*  SKY + CAVE BACKDROP                                                   */
/* ====================================================================== */
export function drawBirds(ctx, w, h, time, dl) {
  if (dl < 0.35) return;
  ctx.save();
  ctx.strokeStyle = `rgba(30,44,58,${(0.55 * dl).toFixed(3)})`;
  ctx.lineWidth = 1.4; ctx.lineCap = "round";
  for (let i = 0; i < 5; i++) {
    const bx = ((time * (14 + i * 3) + i * 190) % (w + 160)) - 80;
    const by = h * (0.16 + (i % 3) * 0.07) + Math.sin(time * 0.8 + i * 1.7) * 10;
    const flap = Math.sin(time * 7 + i * 1.3) * 3;
    const s = 5 + (i % 2) * 2;
    ctx.beginPath();
    ctx.moveTo(bx - s, by - flap);
    ctx.quadraticCurveTo(bx - s * 0.4, by - 1, bx, by + 1);
    ctx.quadraticCurveTo(bx + s * 0.4, by - 1, bx + s, by - flap);
    ctx.stroke();
  }
  ctx.restore();
}

export function drawShootingStar(ctx, w, h, time, night) {
  if (night < 0.4) return;
  const period = 7;
  const k = (time % period) / period;
  if (k > 0.12) return;
  const p = k / 0.12;
  const sx = w * (0.2 + ((Math.floor(time / period) * 0.37) % 0.6));
  const sy = h * (0.08 + ((Math.floor(time / period) * 0.23) % 0.22));
  const x = sx + p * 150, y = sy + p * 70;
  const a = Math.sin(p * Math.PI) * night;
  const g = ctx.createLinearGradient(x, y, x - 46, y - 21);
  g.addColorStop(0, `rgba(230,244,255,${(0.9 * a).toFixed(3)})`);
  g.addColorStop(1, "rgba(230,244,255,0)");
  ctx.strokeStyle = g; ctx.lineWidth = 1.8; ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 46, y - 21); ctx.stroke();
  ctx.fillStyle = `rgba(255,255,255,${a.toFixed(3)})`;
  ctx.beginPath(); ctx.arc(x, y, 1.6, 0, TAU); ctx.fill();
}

export function drawCaveBackdrop(ctx, w, h, time, camX, camY, depth) {
  // deep gradient
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, "#0a0f1c");
  g.addColorStop(0.55, "#0d1626");
  g.addColorStop(1, "#070b14");
  ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  // faint glowing fog bands
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  for (let i = 0; i < 3; i++) {
    const y = h * (0.35 + i * 0.2) + Math.sin(time * 0.2 + i * 1.7) * 12;
    const fg = ctx.createLinearGradient(0, y - 60, 0, y + 60);
    const col = i === 1 ? "90,70,160" : "40,110,130";
    fg.addColorStop(0, `rgba(${col},0)`);
    fg.addColorStop(0.5, `rgba(${col},0.07)`);
    fg.addColorStop(1, `rgba(${col},0)`);
    ctx.fillStyle = fg; ctx.fillRect(0, y - 60, w, 120);
  }
  ctx.restore();
  // far rock silhouettes (parallax)
  const layer = (base, amp, speed, col, seed) => {
    ctx.fillStyle = col;
    ctx.beginPath(); ctx.moveTo(0, h);
    for (let x = 0; x <= w; x += 22) {
      const wx = (x + camX * speed) * 0.005 + seed;
      const y = base - (Math.sin(wx) * 0.5 + Math.sin(wx * 2.7 + 1.3) * 0.3 + 0.5) * amp;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(w, h); ctx.closePath(); ctx.fill();
  };
  layer(h * 0.62, h * 0.22, 0.06, "#0b1322", 1.7);
  layer(h * 0.74, h * 0.16, 0.14, "#0a101c", 3.9);
  // hanging stalactite silhouettes
  ctx.fillStyle = "#080d17";
  for (let x = -20; x < w + 20; x += 34) {
    const wx = (x + camX * 0.2) * 0.01;
    const len = 18 + (Math.sin(wx * 1.9) * 0.5 + 0.5) * 46;
    const wd = 7 + (Math.sin(wx * 3.1) * 0.5 + 0.5) * 8;
    ctx.beginPath(); ctx.moveTo(x - wd, 0); ctx.lineTo(x + wd, 0); ctx.lineTo(x, len); ctx.closePath(); ctx.fill();
  }
  // distant crystal glints
  const r = mulberry(991);
  for (let i = 0; i < 14; i++) {
    const gx = ((r() * w * 1.4 - camX * 0.25) % (w + 80) + w + 80) % (w + 80) - 40;
    const gy = h * (0.3 + r() * 0.5);
    const a = 0.25 + 0.35 * Math.max(0, Math.sin(time * 1.3 + i * 1.9));
    ctx.fillStyle = `rgba(110,230,255,${a.toFixed(3)})`;
    ctx.beginPath(); ctx.arc(gx, gy, 1.6 + (i % 3) * 0.6, 0, TAU); ctx.fill();
  }
}
