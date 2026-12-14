/* Deepstone — main game: loop, player, creatures, world actions, HUD and UI. */
import { TS, WORLD_W, WORLD_H, T, TILES, ITEMS, RECIPES, LOOT, START_ITEMS, SAVE_KEY, DAY_LEN } from "./data.js";
import { World } from "./world.js";
import { buildArt } from "./art.js";

const W = WORLD_W, H = WORLD_H;
const GRAV = 1150, MOVE = 152, JUMP = 432, REACH = 6 * TS;
const $ = (id) => document.getElementById(id);
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const sign = (v) => (v < 0 ? -1 : 1);
const txOf = (px) => Math.floor(px / TS);
const tyOf = (py) => Math.floor(py / TS);

const canvas = $("game");
const ctx = canvas.getContext("2d");

const S = {
  mode: "title", panel: null, chestKey: null,
  time: DAY_LEN * 0.18, world: null, art: null, player: null,
  mobs: [], drops: [], parts: [], nums: [], shots: [],
  cam: { x: 0, y: 0 }, zoom: 2, shake: 0, shakeX: 0, shakeY: 0,
  keys: {}, mouse: { x: 0, y: 0, down: false },
  joy: { x: 0, y: 0, active: false }, touch: false, touchUse: false,
  aim: { x: 0, y: 0 }, mine: null, placeCd: 0,
  spawnT: 3, boss: null, bossDead: false,
  lastSave: 0, hudT: 0, mapT: 0, hintT: 0, hint: "",
  jumpQueued: 0, held: null, seed: "", norm: 0
};

/* ---------------- boot ---------------- */
let booted = false;
function boot() {
  if (booted) return;
  booted = true;
  S.art = buildArt();
  resize();
  detectTouch();
  bindInput();
  buildHotbar();
  S.world = new World(randomSeed());
  S.seed = S.world.seedStr;
  centerTitleCamera();
  $("titleStatus").textContent = "Ready. Pick a seed and dig in.";
  if (localStorage.getItem(SAVE_KEY)) $("btnContinue").classList.remove("hidden");
  requestAnimationFrame(loop);
}

function randomSeed() {
  const abc = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let s = "";
  for (let i = 0; i < 6; i++) s += abc[(Math.random() * abc.length) | 0];
  return s;
}

function resize() {
  const dpr = 1;
  canvas.width = Math.floor(innerWidth * dpr);
  canvas.height = Math.floor(innerHeight * dpr);
  S.zoom = clamp(Math.min(canvas.width / 560, canvas.height / 320), 1, 2.2);
  ctx.imageSmoothingEnabled = false;
}
addEventListener("resize", resize);

function detectTouch() {
  S.touch = ("ontouchstart" in window) || matchMedia("(pointer: coarse)").matches;
  $("touch").classList.toggle("hidden", !S.touch);
  $("hintBar").textContent = S.touch
    ? "Drag the left stick to move. Tap ⚒ to use or dig. 🎒 bag, 🔨 craft."
    : "A / D move · Space jump · Left click dig or swing · Right click place · E bag · C craft";
}

/* ---------------- audio ---------------- */
let actx = null, noiseBuf = null;
function audio() {
  if (actx) return actx;
  try {
    actx = new (window.AudioContext || window.webkitAudioContext)();
    const len = actx.sampleRate * 0.4;
    noiseBuf = actx.createBuffer(1, len, actx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  } catch (e) { actx = null; }
  return actx;
}
function muted() { return !!(window.__arcadeAudio && window.__arcadeAudio.muted); }
function sfx(name) {
  if (muted()) return;
  const a = audio(); if (!a) return;
  if (a.state === "suspended") a.resume().catch(() => {});
  const t = a.currentTime;
  const tone = (f, dur, type, vol, to) => {
    const o = a.createOscillator(), g = a.createGain();
    o.type = type || "square"; o.frequency.setValueAtTime(f, t);
    if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol || 0.05, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(a.destination); o.start(t); o.stop(t + dur + 0.03);
  };
  const noise = (dur, vol, freq) => {
    if (!noiseBuf) return;
    const src = a.createBufferSource(), g = a.createGain(), f = a.createBiquadFilter();
    src.buffer = noiseBuf; f.type = "lowpass"; f.frequency.value = freq || 800;
    g.gain.setValueAtTime(vol || 0.08, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f).connect(g).connect(a.destination); src.start(t); src.stop(t + dur);
  };
  if (name === "dig") { noise(0.07, 0.05, 620); }
  else if (name === "break") { noise(0.16, 0.09, 500); tone(140, 0.1, "triangle", 0.04, 90); }
  else if (name === "place") { tone(340, 0.07, "triangle", 0.05, 260); }
  else if (name === "pickup") { tone(620, 0.08, "sine", 0.05, 900); }
  else if (name === "jump") { tone(320, 0.09, "sine", 0.035, 500); }
  else if (name === "hit") { tone(180, 0.1, "square", 0.06, 90); noise(0.06, 0.05, 1400); }
  else if (name === "hurt") { tone(190, 0.22, "sawtooth", 0.07, 70); }
  else if (name === "craft") { tone(520, 0.08, "sine", 0.05, 700); setTimeout(() => tone(780, 0.12, "sine", 0.05, 980), 70); }
  else if (name === "boss") { tone(70, 0.9, "sawtooth", 0.08, 40); noise(0.7, 0.06, 200); }
  else if (name === "win") { tone(523, 0.16, "sine", 0.06, 660); setTimeout(() => tone(784, 0.22, "sine", 0.06, 990), 150); }
  else if (name === "deny") { tone(160, 0.12, "square", 0.04, 120); }
  else if (name === "chest") { tone(300, 0.1, "triangle", 0.05, 420); }
}

/* ---------------- player & state ---------------- */
function makePlayer() {
  const sx = S.world.spawn.x, sy = S.world.spawn.y;
  const p = {
    x: (sx + 0.5) * TS, y: sy * TS - 14, vx: 0, vy: 0, w: 12, h: 28,
    hp: 100, maxHp: 100, onGround: false, face: 1, sel: 0, inv: new Array(30).fill(null),
    swing: 0, atkCd: 0, hurtT: 0, invuln: 2, jumpBuf: 0, coyote: 0, regenT: 0, walkT: 0
  };
  for (const it of START_ITEMS) addItemTo(p.inv, it.id, it.n);
  return p;
}

function addItemTo(inv, id, n) {
  const max = ITEMS[id].stack || 999;
  for (let i = 0; i < inv.length && n > 0; i++) {
    const s = inv[i];
    if (s && s.id === id && s.n < max) {
      const take = Math.min(max - s.n, n); s.n += take; n -= take;
    }
  }
  for (let i = 0; i < inv.length && n > 0; i++) {
    if (!inv[i]) { const take = Math.min(max, n); inv[i] = { id, n: take }; n -= take; }
  }
  return n;
}
function addItem(id, n) {
  const left = addItemTo(S.player.inv, id, n);
  if (left > 0) spawnDrop(id, left, S.player.x, S.player.y - 8);
  refreshHotbar();
  return left === 0;
}
function countItem(id) {
  let n = 0;
  for (const s of S.player.inv) if (s && s.id === id) n += s.n;
  return n;
}
function consumeItem(id, n) {
  for (let i = 0; i < S.player.inv.length && n > 0; i++) {
    const s = S.player.inv[i];
    if (s && s.id === id) { const take = Math.min(s.n, n); s.n -= take; n -= take; if (s.n <= 0) S.player.inv[i] = null; }
  }
  refreshHotbar();
}
function heldItem() {
  const s = S.player && S.player.inv[S.player.sel];
  return s ? ITEMS[s.id] : null;
}
function heldStack() {
  return S.player ? S.player.inv[S.player.sel] : null;
}

function startGame(seedArg, data) {
  let world;
  if (data) {
    world = new World(data.seed);
    world.applyDiffs(data.diffs);
    for (const k in data.chests || {}) world.chests.set(k, data.chests[k]);
  } else if (!seedArg && S.world && !S.player) {
    world = S.world;
  } else {
    world = new World(seedArg || randomSeed());
  }
  S.world = world;
  S.seed = world.seedStr;
  S.mobs = []; S.drops = []; S.parts = []; S.nums = []; S.shots = [];
  S.mine = null; S.boss = null; S.bossDead = !!(data && data.bossDead);
  S.panel = null; S.chestKey = null; S.held = null;
  S.player = makePlayer();
  S.time = data ? data.time || DAY_LEN * 0.18 : DAY_LEN * 0.18;
  if (data && data.player) {
    const d = data.player;
    const p = S.player;
    p.x = d.x; p.y = d.y; p.hp = clamp(d.hp, 1, d.maxHp); p.maxHp = d.maxHp;
    p.sel = clamp(d.sel | 0, 0, 9);
    p.inv = new Array(30).fill(null);
    (d.inv || []).forEach((s, i) => { if (s && ITEMS[s.id] && i < 30) p.inv[i] = { id: s.id, n: s.n }; });
    if (!p.inv.some(Boolean)) for (const it of START_ITEMS) addItemTo(p.inv, it.id, it.n);
    p.invuln = 2;
  }
  S.lastSave = S.time;
  S.mode = "play";
  $("titleScreen").classList.add("hidden");
  $("loadScreen").classList.add("hidden");
  $("deadScreen").classList.add("hidden");
  $("winScreen").classList.add("hidden");
  $("hud").classList.remove("hidden");
  $("bossBar").classList.add("hidden");
  S.cam.x = p().x - canvas.width / S.zoom / 2;
  S.cam.y = p().y - canvas.height / S.zoom * 0.55;
  refreshHotbar();
  refreshHud();
  if (!data) toast("You wake at camp. Dig down. Find the Warden.");
  saveGame();
}
const p = () => S.player;

/* ---------------- save / load ---------------- */
function saveGame() {
  if (!S.world || !S.player || S.mode === "title") return;
  try {
    const data = {
      v: 1, seed: S.world.seedStr, diffs: S.world.diffs, time: S.time,
      bossDead: S.bossDead, chests: {},
      player: {
        x: S.player.x, y: S.player.y, hp: S.player.hp, maxHp: S.player.maxHp,
        sel: S.player.sel, inv: S.player.inv
      }
    };
    for (const [k, v] of S.world.chests) if (Array.isArray(v)) data.chests[k] = v;
    localStorage.setItem(SAVE_KEY, JSON.stringify(data));
    S.lastSave = S.time;
  } catch (e) { /* storage full: keep playing */ }
}
function loadGame() {
  let data = null;
  try { data = JSON.parse(localStorage.getItem(SAVE_KEY) || "null"); } catch (e) { data = null; }
  if (!data || !data.seed) { toast("No saved world yet."); return; }
  const clean = { diffs: {}, chests: {}, time: DAY_LEN * 0.18, bossDead: false, ...data };
  startGame(clean.seed, clean);
  if (S.bossDead) $("bossBar").classList.add("hidden");
}
addEventListener("pagehide", () => saveGame());
document.addEventListener("visibilitychange", () => { if (document.hidden) saveGame(); });

/* ---------------- input ---------------- */
function bindInput() {
  $("btnNew").onclick = () => {
    const v = $("seedInput").value.trim().toUpperCase();
    newGameWith(v);
  };
  $("btnContinue").onclick = loadGame;
  $("btnHow").onclick = () => openPanel("help");
  $("btnKeep").onclick = () => { $("winScreen").classList.add("hidden"); S.mode = "play"; };
  $("btnRespawn").onclick = respawn;
  $("panelClose").onclick = closePanel;
  $("panelBackdrop").onclick = closePanel;
  $("btnMenu").onclick = () => { if (S.mode === "play") openPanel("menu"); };
  $("btnSound").onclick = toggleSound;

  addEventListener("keydown", (e) => {
    const tag = (e.target.tagName || "").toLowerCase();
    if (tag === "input" || tag === "textarea") return;
    const k = e.key.toLowerCase();
    if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(k)) e.preventDefault();
    S.keys[k] = true;
    if (k === " ") { S.jumpQueued = 0.14; ensureAudio(); }
    if (k >= "1" && k <= "9") selectSlot(+k - 1);
    if (k === "0") selectSlot(9);
    if (k === "e" || k === "i") {
      if (k === "e" && S.mode === "play" && !S.panel) {
        const c = nearestChest();
        if (c) { openChest(c.x, c.y); return; }
      }
      togglePanel("inv");
    }
    if (k === "c") togglePanel("craft");
    if (k === "f") useItem();
    if (k === "escape") { if (S.panel) closePanel(); else if (S.mode === "play") openPanel("menu"); }
    if (k === "r" && S.mode === "dead") respawn();
  });
  addEventListener("keyup", (e) => { S.keys[e.key.toLowerCase()] = false; });
  addEventListener("blur", () => { S.keys = {}; S.mouse.down = false; });

  canvas.addEventListener("contextmenu", (e) => e.preventDefault());
  canvas.addEventListener("pointerdown", (e) => {
    ensureAudio();
    if (S.mode !== "play") return;
    if (e.button === 0) S.mouse.down = true;
    if (e.button === 2) rightAction();
  });
  addEventListener("pointerup", (e) => { if (e.button === 0) S.mouse.down = false; });
  addEventListener("wheel", (e) => {
    if (S.mode !== "play" || S.panel) return;
    e.preventDefault();
    selectSlot((S.player.sel + (e.deltaY > 0 ? 1 : 9)) % 10);
  }, { passive: false });

  addEventListener("pointermove", (e) => { S.mouse.x = e.clientX; S.mouse.y = e.clientY; updateHeldPosition(e.clientX, e.clientY); });

  // touch stick
  const stick = $("stick"), knob = $("knob");
  let stickId = null;
  const stickStart = (e) => {
    stickId = e.pointerId; S.joy.active = true;
    stick.setPointerCapture(e.pointerId); stickMove(e);
    ensureAudio();
  };
  const stickMove = (e) => {
    if (e.pointerId !== stickId) return;
    const r = stick.getBoundingClientRect();
    const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    let dx = (e.clientX - cx) / (r.width / 2), dy = (e.clientY - cy) / (r.height / 2);
    const m = Math.hypot(dx, dy);
    if (m > 1) { dx /= m; dy /= m; }
    S.joy.x = Math.abs(dx) < 0.16 ? 0 : dx;
    S.joy.y = Math.abs(dy) < 0.16 ? 0 : dy;
    knob.style.transform = `translate(${dx * 30}px,${dy * 30}px)`;
  };
  const stickEnd = (e) => {
    if (e.pointerId !== stickId) return;
    stickId = null; S.joy = { x: 0, y: 0, active: false };
    knob.style.transform = "";
  };
  stick.addEventListener("pointerdown", stickStart);
  stick.addEventListener("pointermove", stickMove);
  stick.addEventListener("pointerup", stickEnd);
  stick.addEventListener("pointercancel", stickEnd);

  const hold = (id, on, off) => {
    const el = $(id);
    el.addEventListener("pointerdown", (e) => { e.preventDefault(); el.setPointerCapture(e.pointerId); on(); ensureAudio(); });
    el.addEventListener("pointerup", (e) => { e.preventDefault(); off(); });
    el.addEventListener("pointercancel", off);
    el.addEventListener("pointerleave", off);
  };
  hold("btnJump", () => { S.jumpQueued = 0.14; }, () => {});
  hold("btnUse", () => { S.touchUse = true; }, () => { S.touchUse = false; });
  $("btnInv").onclick = () => togglePanel("inv");
  $("btnCraft").onclick = () => togglePanel("craft");

  $("minimap").addEventListener("pointerdown", (e) => { e.stopPropagation(); });
}

function ensureAudio() { const a = audio(); if (a && a.state === "suspended") a.resume().catch(() => {}); }

function toggleSound() {
  const g = window.__arcadeAudio;
  if (!g) return;
  g.setMuted(!g.muted);
  $("btnSound").textContent = g.muted ? "🔇" : "🔊";
  if (!g.muted) sfx("pickup");
}

function selectSlot(i) {
  if (!S.player) return;
  if (S.player.sel === i) {
    const it = heldItem();
    if (it && (it.kind === "potion" || it.kind === "heart")) { useItem(); return; }
  }
  S.player.sel = i;
  refreshHotbar();
  S.hint = "";
}

function newGameWith(seed) {
  $("titleScreen").classList.add("hidden");
  $("loadScreen").classList.remove("hidden");
  setTimeout(() => {
    const useSeed = seed || (S.world ? S.world.seedStr : randomSeed());
    startGame(useSeed, null);
    $("loadScreen").classList.add("hidden");
  }, 30);
}

/* ---------------- hotbar ---------------- */
function buildHotbar() {
  const bar = $("hotbar");
  bar.innerHTML = "";
  for (let i = 0; i < 10; i++) {
    const b = document.createElement("button");
    b.type = "button"; b.className = "slot"; b.dataset.i = i;
    b.innerHTML = `<i>${i === 9 ? 0 : i + 1}</i><img alt=""><b></b>`;
    b.onclick = () => selectSlot(i);
    bar.appendChild(b);
  }
}
function refreshHotbar() {
  if (!S.player) return;
  const slots = $("hotbar").children;
  for (let i = 0; i < 10; i++) {
    const el = slots[i], s = S.player.inv[i];
    el.classList.toggle("sel", i === S.player.sel);
    const img = el.querySelector("img"), b = el.querySelector("b");
    if (s && ITEMS[s.id]) {
      img.src = S.art.urls[s.id] || "";
      img.style.visibility = "visible";
      b.textContent = s.n > 1 ? s.n : "";
      el.title = ITEMS[s.id].name;
    } else {
      img.removeAttribute("src"); img.style.visibility = "hidden"; b.textContent = ""; el.title = "Empty";
    }
  }
}

/* ---------------- update ---------------- */
function update(dt) {
  if (S.mode === "title") {
    S.time += dt;
    panTitleCamera(dt);
    return;
  }
  if (S.panel) { updateHeldPosition(S.mouse.x, S.mouse.y); return; }
  if (S.mode !== "play") { updateParts(dt); return; }
  if (document.hidden) return;

  S.time += dt;
  S.shake = Math.max(0, S.shake - dt * 26);
  updatePlayer(dt);
  updateMobs(dt);
  updateShots(dt);
  updateDrops(dt);
  updateParts(dt);
  spawnTick(dt);
  updateCamera(dt);

  S.hudT -= dt;
  if (S.hudT <= 0) { S.hudT = 0.25; refreshHud(); }
  S.mapT -= dt;
  if (S.mapT <= 0) { S.mapT = 0.5; drawMinimap(); }
  if (S.time - S.lastSave > 20) saveGame();
}

function updatePlayer(dt) {
  const p = S.player, w = S.world;
  if (!p) return;
  if (S.jumpQueued > 0) { p.jumpBuf = 0.14; S.jumpQueued = 0; }
  p.jumpBuf = Math.max(0, p.jumpBuf - dt);
  p.coyote = p.onGround ? 0.1 : Math.max(0, p.coyote - dt);
  p.hurtT = Math.max(0, p.hurtT - dt);
  p.invuln = Math.max(0, p.invuln - dt);
  p.swing = Math.max(0, p.swing - dt * 3.6);
  p.atkCd = Math.max(0, p.atkCd - dt);
  S.placeCd = Math.max(0, S.placeCd - dt);

  let mx = 0;
  if (S.keys.a || S.keys.arrowleft) mx--;
  if (S.keys.d || S.keys.arrowright) mx++;
  if (S.joy.active) mx += S.joy.x;
  mx = clamp(mx, -1, 1);
  if (Math.abs(mx) > 0.12) p.face = sign(mx);

  const targetV = mx * MOVE;
  const accel = p.onGround ? 1700 : 950;
  p.vx += clamp(targetV - p.vx, -accel * dt, accel * dt);
  if (Math.abs(mx) < 0.05) p.vx *= Math.pow(0.0004, dt);

  const cx = txOf(p.x), cy = tyOf(p.y + 4);
  const ladder = TILES[w.get(cx, cy)].climb || TILES[w.get(cx, cy - 1)].climb;
  const up = S.keys.w || S.keys.arrowup || (S.joy.active && S.joy.y < -0.35);
  const down = S.keys.s || S.keys.arrowdown || (S.joy.active && S.joy.y > 0.35);
  if (ladder) {
    p.vy = up ? -110 : down ? 120 : Math.min(p.vy, 20);
  } else {
    p.vy += GRAV * dt;
    if (p.jumpBuf > 0 && (p.onGround || p.coyote > 0)) {
      p.vy = -JUMP; p.onGround = false; p.coyote = 0; p.jumpBuf = 0; sfx("jump");
      burst(p.x, p.y + 12, "#cfe8dc", 5, 40, 0.3);
    }
  }
  if (!ladder && down && p.onGround) { /* drop through? no platforms */ }
  p.vy = Math.min(p.vy, 900);

  moveBodyX(p, p.vx * dt, true);
  p.onGround = false;
  moveBodyY(p, p.vy * dt);
  if (p.onGround) p.walkT += Math.abs(p.vx) * dt;

  if (p.x < 8) { p.x = 8; p.vx = 0; }
  if (p.x > W * TS - 8) { p.x = W * TS - 8; p.vx = 0; }
  if (p.y > H * TS + 40) { hurt(30); p.x = (w.spawn.x + 0.5) * TS; p.y = w.spawn.y * TS - 14; p.vy = 0; }

  // lava
  if (overlapsTile(p, T.LAVA)) { hurt(16); if (Math.random() < 0.4) burst(p.x, p.y, "#ff9a3c", 2, 60, 0.4); }

  // regen
  p.regenT += dt;
  if (p.hp < p.maxHp && p.regenT > 9) p.hp = Math.min(p.maxHp, p.hp + dt * 1.8);

  S.aim = getAimPoint();
  handleActions(dt);
}

function moveBodyX(b, dx, canStep) {
  if (!dx) return;
  const beforeY = b.y;
  b.x += dx;
  const L = txOf(b.x - b.w / 2), R = txOf(b.x + b.w / 2 - 0.01);
  const Tp = tyOf(b.y - b.h / 2 + 2), B = tyOf(b.y + b.h / 2 - 0.01);
  let hit = false, hitX = 0;
  for (let ty = Tp; ty <= B; ty++) for (let tx = L; tx <= R; tx++) {
    if (S.world.solid(tx, ty)) { hit = true; hitX = tx; break; }
  }
  if (!hit) return;
  if (canStep && b.onGround) {
    const nx = b.x, ny = b.y - TS;
    let free = true;
    const L2 = txOf(nx - b.w / 2), R2 = txOf(nx + b.w / 2 - 0.01);
    const T2 = tyOf(ny - b.h / 2 + 2), B2 = tyOf(ny + b.h / 2 - 0.01);
    for (let ty = T2; ty <= B2 && free; ty++) for (let tx = L2; tx <= R2; tx++) if (S.world.solid(tx, ty)) { free = false; break; }
    if (free) { b.y = ny; return; }
  }
  if (dx > 0) b.x = hitX * TS - b.w / 2 - 0.01;
  else b.x = (hitX + 1) * TS + b.w / 2 + 0.01;
  b.vx = 0;
  b.y = beforeY;
}
function moveBodyY(b, dy) {
  b.y += dy;
  const L = txOf(b.x - b.w / 2), R = txOf(b.x + b.w / 2 - 0.01);
  const Tp = tyOf(b.y - b.h / 2), B = tyOf(b.y + b.h / 2 - 0.01);
  for (let ty = Tp; ty <= B; ty++) for (let tx = L; tx <= R; tx++) {
    if (!S.world.solid(tx, ty)) continue;
    if (dy > 0) { b.y = ty * TS - b.h / 2 - 0.01; b.vy = 0; b.onGround = true; }
    else if (dy < 0) { b.y = (ty + 1) * TS + b.h / 2 + 0.01; b.vy = 0; }
    return;
  }
}
function overlapsTile(b, tile) {
  const L = txOf(b.x - b.w / 2), R = txOf(b.x + b.w / 2 - 0.01);
  const Tp = tyOf(b.y - b.h / 2), B = tyOf(b.y + b.h / 2 - 0.01);
  for (let ty = Tp; ty <= B; ty++) for (let tx = L; tx <= R; tx++) if (S.world.get(tx, ty) === tile) return true;
  return false;
}
function bodyBox(b) {
  return { l: b.x - b.w / 2, r: b.x + b.w / 2, t: b.y - b.h / 2, b: b.y + b.h / 2 };
}
function overlaps(a, b) {
  return a.l < b.r && a.r > b.l && a.t < b.b && a.b > b.t;
}

/* ---------------- aim & actions ---------------- */
function getAimPoint() {
  if (!S.touch) {
    return { x: S.cam.x + S.mouse.x / S.zoom, y: S.cam.y + S.mouse.y / S.zoom };
  }
  let dx = S.joy.x, dy = S.joy.y;
  if (Math.hypot(dx, dy) < 0.2) { dx = p().face; dy = -0.22; }
  const m = Math.hypot(dx, dy) || 1;
  return { x: p().x + (dx / m) * 46, y: p().y + (dy / m) * 46 - 2 };
}

function handleActions(dt) {
  const p = S.player;
  const item = heldItem();
  const use = S.touch ? S.touchUse : S.mouse.down;
  const ttx = txOf(S.aim.x), tty = tyOf(S.aim.y);
  const reach = Math.hypot(S.aim.x - p.x, S.aim.y - p.y) <= REACH;

  if (!use) { S.mine = null; return; }
  if (S.touch) {
    const c = nearestChest();
    if (c && Math.hypot((c.x + 0.5) * TS - p.x, (c.y + 0.5) * TS - p.y) < 58) {
      S.touchUse = false;
      openChest(c.x, c.y);
      return;
    }
  }
  if (item && item.kind === "sword") { S.mine = null; attackSword(item); return; }
  if (item && (item.kind === "potion" || item.kind === "heart")) { S.mine = null; return; }
  if (item && item.kind === "block") {
    if (S.touch && S.world.get(ttx, tty) === T.AIR) { S.mine = null; tryPlace(ttx, tty); return; }
    mineTile(ttx, tty, reach, item, dt); return;
  }
  mineTile(ttx, tty, reach, item, dt);
}

function mineTile(tx, ty, reach, item, dt) {
  const w = S.world;
  const id = w.get(tx, ty);
  const def = TILES[id];
  if (!def || id === T.AIR || !reach) { S.mine = null; return; }
  if (def.tier >= 99 || def.liquid) { S.mine = null; return; }
  const tier = item && (item.kind === "pick" || item.kind === "axe") ? item.tier : 0;
  if (def.tier > tier) {
    S.mine = null;
    if (S.mode === "play" && (!S.warnT || S.time - S.warnT > 1.4)) {
      S.warnT = S.time;
      toast("Your tool is too weak. Craft a better pick.");
      sfx("deny");
    }
    return;
  }
  let speed = 0.55;
  if (item && item.kind === "pick") speed = 1 + (item.tier - def.tier) * 0.35;
  if (item && item.kind === "axe") speed = def.tool === "axe" ? 1 + (item.tier - def.tier) * 0.35 : 0.5;
  if (!item) speed = 0.5;
  if (def.tool === "axe" && item && item.kind === "pick") speed *= 0.55;
  if (def.tool === "pick" && item && item.kind === "axe") speed *= 0.55;
  const need = Math.max(0.05, def.hard / Math.max(0.25, speed) * 1.05);

  if (!S.mine || S.mine.tx !== tx || S.mine.ty !== ty) S.mine = { tx, ty, prog: 0, snd: 0 };
  S.mine.prog += dt / need;
  S.mine.snd -= dt;
  if (S.mine.snd <= 0) { S.mine.snd = 0.16; sfx("dig"); }
  if (Math.random() < dt * 14) {
    burst(tx * TS + 8, ty * TS + 8, def.map, 1, 30, 0.3);
  }
  if (S.mine.prog >= 1) {
    breakTile(tx, ty);
    S.mine = null;
  }
}

function breakTile(tx, ty) {
  const w = S.world;
  const id = w.get(tx, ty);
  const def = TILES[id];
  if (!def || id === T.AIR) return;
  if (def.seal) {
    w.set(tx, ty, T.AIR);
    burst(tx * TS + 8, ty * TS + 8, "#c98cff", 26, 150, 0.8);
    S.shake = 10;
    toast("The seal breaks. Something wakes below.");
    sfx("boss");
    spawnBoss();
    return;
  }
  if (id === T.CHEST) {
    const key = tx + "," + ty;
    ensureChest(key, tx, ty);
    const inv = w.chests.get(key) || [];
    for (const s of inv) if (s) spawnDrop(s.id, s.n, tx * TS + 8, ty * TS + 8);
    w.chests.set(key, []);
    if (S.chestKey === key) closePanel();
  }
  w.set(tx, ty, T.AIR);
  if (def.drop) spawnDrop(def.drop, 1, tx * TS + 8, ty * TS + 8);
  burst(tx * TS + 8, ty * TS + 8, def.map, 10, 90, 0.55);
  S.shake = Math.max(S.shake, 2);
  sfx("break");
}

function tryPlace(tx, ty) {
  const stack = heldStack();
  if (!stack || S.placeCd > 0) return;
  const it = ITEMS[stack.id];
  if (!it || it.tile === undefined) return;
  if (S.world.get(tx, ty) !== T.AIR) return;
  if (!hasNeighbour(tx, ty)) return;
  const pb = bodyBox(S.player);
  if (!(pb.r < tx * TS || pb.l > (tx + 1) * TS || pb.b < ty * TS || pb.t > (ty + 1) * TS)) return;
  for (const m of S.mobs) {
    const mb = bodyBox(m);
    if (!(mb.r < tx * TS || mb.l > (tx + 1) * TS || mb.b < ty * TS || mb.t > (ty + 1) * TS)) return;
  }
  S.world.set(tx, ty, it.tile);
  stack.n--;
  if (stack.n <= 0) S.player.inv[S.player.sel] = null;
  S.placeCd = 0.2;
  sfx("place");
  burst(tx * TS + 8, (ty + 1) * TS - 2, "#cfe8dc", 4, 30, 0.25);
  refreshHotbar();
}
function hasNeighbour(tx, ty) {
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
    if (!dx && !dy) continue;
    const id = S.world.get(tx + dx, ty + dy);
    if (id !== T.AIR && id !== T.LAVA) return true;
  }
  return false;
}

function attackSword(item) {
  const p = S.player;
  if (p.atkCd > 0) return;
  p.atkCd = Math.max(0.22, 0.52 - (item.tier - 1) * 0.04);
  p.swing = 1;
  sfx("hit");
  let hitAny = false;
  for (const m of S.mobs) {
    if (m.dead) continue;
    const d = Math.hypot(m.x - S.aim.x, m.y - S.aim.y);
    if (d > 30 + m.w / 2) continue;
    if (Math.hypot(m.x - p.x, m.y - p.y) > REACH + 12) continue;
    const crit = Math.random() < 0.1;
    let dmg = Math.round(item.dmg * (0.85 + Math.random() * 0.3) * (crit ? 1.6 : 1));
    m.hp -= dmg; m.hitT = 0.18;
    m.vx += sign(m.x - p.x) * (crit ? 170 : 110);
    m.vy -= 55;
    addNum(m.x, m.y - m.h / 2 - 4, String(dmg), crit ? "#ffe08a" : "#ffffff");
    burst(m.x, m.y, "#ffd2a8", crit ? 8 : 4, 80, 0.35);
    S.shake = Math.max(S.shake, crit ? 5 : 2.5);
    hitAny = true;
    if (m.hp <= 0) killMob(m);
  }
  if (!hitAny) burst(S.aim.x, S.aim.y, "#a9c9d8", 2, 40, 0.2);
}

function useItem() {
  const p = S.player, st = heldStack();
  if (!st) return;
  const it = ITEMS[st.id];
  if (it.kind === "potion") {
    if (p.hp >= p.maxHp) { toast("Health is full."); return; }
    p.hp = Math.min(p.maxHp, p.hp + it.heal);
    st.n--; if (st.n <= 0) p.inv[p.sel] = null;
    burst(p.x, p.y, "#ff9aa8", 12, 70, 0.5);
    toast("You feel better.");
    sfx("pickup"); refreshHotbar(); refreshHud();
  } else if (it.kind === "heart") {
    if (p.maxHp >= 200) { toast("Your heart is as strong as it can be."); return; }
    p.maxHp = Math.min(200, p.maxHp + 20);
    p.hp = Math.min(p.maxHp, p.hp + 20);
    st.n--; if (st.n <= 0) p.inv[p.sel] = null;
    burst(p.x, p.y, "#ff7a9a", 20, 90, 0.7);
    toast("Max health up!");
    sfx("win"); refreshHotbar(); refreshHud();
  }
}

function rightAction() {
  if (S.mode !== "play" || !S.player) return;
  if (S.panel) return;
  S.aim = getAimPoint();
  const tx = txOf(S.aim.x), ty = tyOf(S.aim.y);
  const id = S.world.get(tx, ty);
  if (id === T.CHEST) { openChest(tx, ty); return; }
  const stack = heldStack();
  if (stack && ITEMS[stack.id].tile !== undefined && S.world.get(tx, ty) === T.AIR) { tryPlace(tx, ty); return; }
}

/* ---------------- mobs ---------------- */
function makeMob(type, x, y) {
  const base = {
    type, x, y, vx: 0, vy: 0, face: 1, onGround: false, hitT: 0, touchCd: 0,
    seed: Math.random() * 6, hitT2: 0, jumpT: 1 + Math.random(), shootT: 1.5, dead: false
  };
  if (type === "slime") Object.assign(base, { w: 18, h: 14, hp: 26, maxHp: 26, dmg: 7, speed: 26 });
  if (type === "crawler") Object.assign(base, { w: 18, h: 12, hp: 34, maxHp: 34, dmg: 9, speed: 58 });
  if (type === "bat") Object.assign(base, { w: 14, h: 12, hp: 18, maxHp: 18, dmg: 6, speed: 66 });
  if (type === "shade") Object.assign(base, { w: 15, h: 26, hp: 55, maxHp: 55, dmg: 10, speed: 64 });
  if (type === "skeleton") Object.assign(base, { w: 15, h: 26, hp: 48, maxHp: 48, dmg: 11, speed: 42 });
  if (type === "warden") Object.assign(base, { w: 54, h: 52, hp: 1500, maxHp: 1500, dmg: 18, speed: 44, boss: true });
  return base;
}

function updateMobs(dt) {
  const p = S.player;
  for (const m of S.mobs) {
    if (m.dead) continue;
    m.hitT = Math.max(0, m.hitT - dt);
    m.touchCd = Math.max(0, m.touchCd - dt);
    const dx = p.x - m.x, dy = p.y - m.y;
    const dist = Math.hypot(dx, dy);
    if (dist > 70 * TS) { m.dead = true; m.gone = true; continue; }

    if (m.type === "bat") {
      m.vx += clamp((dx / (dist || 1)) * 140 - m.vx, -300 * dt, 300 * dt);
      m.vy += clamp((dy / (dist || 1)) * 120 - m.vy, -300 * dt, 300 * dt);
      m.vy += Math.sin(S.time * 3 + m.seed) * 26 * dt;
      m.face = sign(dx);
      m.onGround = false;
      moveBodyX(m, m.vx * dt, false);
      moveBodyY(m, m.vy * dt);
      if (m.onGround) m.vy = -80;
    } else {
      m.vy += GRAV * dt;
      m.face = sign(dx);
      if (m.type === "slime") {
        m.jumpT -= dt;
        if (m.onGround) {
          m.vx *= Math.pow(0.001, dt);
          if (m.jumpT <= 0) {
            m.jumpT = 1 + Math.random() * 0.9;
            m.vy = -270; m.vx = sign(dx) * 90;
          }
        }
      } else if (m.type === "crawler") {
        m.vx = sign(dx) * m.speed;
        if (m.blockedX && m.onGround && Math.random() < dt * 3) m.vy = -230;
      } else if (m.type === "shade") {
        m.vx = sign(dx) * m.speed;
        if (m.blockedX && m.onGround && Math.random() < dt * 2) m.vy = -250;
      } else if (m.type === "skeleton") {
        m.vx = dist < 220 ? sign(dx) * m.speed : 0;
        m.shootT -= dt;
        if (m.shootT <= 0 && dist < 300) {
          m.shootT = 2.3;
          const a = Math.atan2(dy - 10, dx);
          shoot(m.x, m.y - 8, Math.cos(a) * 190, Math.sin(a) * 190, 8, "bone");
        }
      } else if (m.type === "warden") {
        m.vx = sign(dx) * m.speed;
        m.jumpT -= dt;
        if (m.jumpT <= 0 && m.onGround) {
          m.jumpT = 2.6;
          m.vy = -430; m.vx = sign(dx) * 110;
        }
        m.shootT -= dt;
        if (m.shootT <= 0) {
          m.shootT = 2.4;
          const a = Math.atan2(dy - 20, dx);
          for (const off of [-0.26, 0, 0.26]) shoot(m.x, m.y - 14, Math.cos(a + off) * 220, Math.sin(a + off) * 220, 12, "rock");
          sfx("hit");
        }
      }
      m.blockedX = false;
      const beforeX = m.x;
      moveBodyX(m, m.vx * dt, true);
      if (Math.abs(m.x - beforeX) < 0.1 && m.vx !== 0) m.blockedX = true;
      m.onGround = false;
      moveBodyY(m, m.vy * dt);
    }
    // contact
    if (!m.gone) {
      const mb = bodyBox(m), pb = bodyBox(p);
      if (overlaps(mb, pb) && m.touchCd <= 0) {
        m.touchCd = 0.9;
        hurt(m.dmg);
        if (p.x < m.x) p.vx = -160; else p.vx = 160;
        p.vy = -140;
      }
    }
  }
  S.mobs = S.mobs.filter((m) => !m.dead);
}

function killMob(m) {
  m.dead = true; m.hitT = 0.2;
  burst(m.x, m.y, "#ffd2a8", 14, 110, 0.55);
  sfx("break");
  if (m.type === "warden") {
    S.bossDead = true;
    S.boss = null;
    $("bossBar").classList.add("hidden");
    spawnDrop("wardenCore", 1, m.x, m.y);
    spawnDrop("heart", 2, m.x - 14, m.y);
    spawnDrop("crystal", 12, m.x + 12, m.y);
    spawnDrop("goldOre", 10, m.x, m.y + 8);
    setTimeout(() => {
      if (S.mode === "play" || S.mode === "win") {
        S.mode = "win";
        $("winScreen").classList.remove("hidden");
        sfx("win");
        saveGame();
      }
    }, 900);
    return;
  }
  const rolls = {
    slime: [["gel", 1, 1]],
    crawler: [["gel", 1, 0.7], ["copperOre", 1, 0.3]],
    bat: [["gel", 1, 0.5]],
    shade: [["potion", 1, 0.12], ["goldOre", 1, 0.08]],
    skeleton: [["ironOre", 1, 0.5], ["goldOre", 1, 0.1]]
  }[m.type] || [];
  for (const [id, n, c] of rolls) if (Math.random() < c) spawnDrop(id, n, m.x + (Math.random() - 0.5) * 10, m.y);
}

function spawnBoss() {
  const room = S.world.bossRoom;
  const m = makeMob("warden", (room.x + 0.5) * TS, (room.y + 5) * TS);
  S.mobs.push(m); S.boss = m;
  $("bossBar").classList.remove("hidden");
  $("bossFill").style.width = "100%";
  $("bossName").textContent = "The Stone Warden";
}

function shoot(x, y, vx, vy, dmg, type) {
  S.shots.push({ x, y, vx, vy, dmg, type, life: 4, r: type === "rock" ? 5 : 3 });
  sfx("place");
}
function updateShots(dt) {
  const p = S.player;
  for (const s of S.shots) {
    s.life -= dt;
    s.x += s.vx * dt; s.y += s.vy * dt;
    if (s.type === "rock") s.vy += 300 * dt;
    if (s.life <= 0) { s.dead = true; continue; }
    if (S.world.solid(txOf(s.x), tyOf(s.y))) {
      s.dead = true; burst(s.x, s.y, "#b9a08a", 6, 60, 0.3); continue;
    }
    const pb = bodyBox(p);
    if (s.x > pb.l && s.x < pb.r && s.y > pb.t && s.y < pb.b) {
      s.dead = true; hurt(s.dmg);
    }
  }
  S.shots = S.shots.filter((s) => !s.dead);
}

function spawnTick(dt) {
  S.spawnT -= dt;
  if (S.spawnT > 0) return;
  S.spawnT = 1.8;
  const p = S.player;
  const cap = isNight() ? 9 : 6;
  if (S.mobs.filter((m) => !m.dead).length >= cap) return;
  const px = txOf(p.x), py = tyOf(p.y);
  for (let tries = 0; tries < 14; tries++) {
    const side = Math.random() < 0.5 ? -1 : 1;
    const tx = px + side * (12 + Math.floor(Math.random() * 24));
    if (tx < 4 || tx > W - 5) continue;
    // find a floor near the player's own depth: air, air, solid
    let ty = -1;
    for (let off = -8; off <= 8; off++) {
      const y = py + off;
      if (y < 6 || y > H - 6) continue;
      if (S.world.get(tx, y) === T.AIR && S.world.get(tx, y - 1) === T.AIR && S.world.solid(tx, y + 1)) { ty = y; break; }
    }
    if (ty < 0) continue;
    const d = ty - S.world.surface[tx];
    let type;
    if (d <= 3) type = isNight() ? "shade" : "slime";
    else if (d <= 55) type = Math.random() < 0.5 ? "slime" : "crawler";
    else if (d <= 130) type = Math.random() < 0.45 ? "crawler" : Math.random() < 0.5 ? "bat" : "skeleton";
    else type = Math.random() < 0.5 ? "skeleton" : "bat";
    if (type === "bat") {
      const by = ty - 3;
      if (S.world.get(tx, by) !== T.AIR) continue;
      S.mobs.push(makeMob("bat", (tx + 0.5) * TS, (by + 0.5) * TS));
      return;
    }
    const proto = makeMob(type, 0, 0);
    S.mobs.push(makeMob(type, (tx + 0.5) * TS, (ty + 1) * TS - proto.h / 2));
    return;
  }
}

function isNight() { const t = (S.time % DAY_LEN) / DAY_LEN; return t > 0.6 || t < 0.03; }

/* ---------------- drops ---------------- */
function spawnDrop(id, n, x, y) {
  if (!ITEMS[id] || n <= 0) return;
  S.drops.push({ id, n, x: x + (Math.random() - 0.5) * 4, y, vx: (Math.random() - 0.5) * 70, vy: -80 - Math.random() * 50, life: 90, seed: Math.random() * 6, delay: 0.35 });
}
function updateDrops(dt) {
  const p = S.player, pb = bodyBox(p);
  for (const d of S.drops) {
    d.life -= dt; d.delay = Math.max(0, d.delay - dt);
    d.vy += GRAV * dt * 0.7;
    d.x += d.vx * dt; d.y += d.vy * dt;
    if (S.world.solid(txOf(d.x), tyOf(d.y + 4))) {
      const ty = tyOf(d.y + 4);
      d.y = ty * TS - 4;
      d.vy *= -0.25; d.vx *= 0.7;
      if (Math.abs(d.vy) < 30) d.vy = 0;
    }
    const dist = Math.hypot(p.x - d.x, p.y - d.y);
    if (d.delay <= 0 && dist < 64) {
      const s = 140 * dt / Math.max(1, dist);
      d.x += (p.x - d.x) * s * 3;
      d.y += (p.y - d.y) * s * 3;
    }
    if (d.delay <= 0 && dist < 14) {
      if (addItemTo(p.inv, d.id, d.n) === 0) {
        d.gone = true; sfx("pickup"); refreshHotbar();
        S.hint = "";
      }
    }
    if (d.life <= 0 || d.y > H * TS) d.gone = true;
  }
  S.drops = S.drops.filter((d) => !d.gone);
}

/* ---------------- particles & numbers ---------------- */
function burst(x, y, color, n, spd, life) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, s = Math.random() * spd;
    S.parts.push({
      x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - spd * 0.2,
      g: 260, life: life * (0.6 + Math.random() * 0.6), max: life,
      size: 1 + Math.random() * 2.4, color
    });
  }
}
function updateParts(dt) {
  for (const q of S.parts) {
    q.life -= dt;
    q.vy += q.g * dt;
    q.x += q.vx * dt; q.y += q.vy * dt;
    if (S.world && S.world.solid(txOf(q.x), tyOf(q.y))) { q.vy *= -0.3; q.vx *= 0.6; q.y -= 1; }
  }
  S.parts = S.parts.filter((q) => q.life > 0);
  for (const n of S.nums) { n.life -= dt; n.y -= 24 * dt; }
  S.nums = S.nums.filter((n) => n.life > 0);
}
function addNum(x, y, text, color) { S.nums.push({ x, y, text, color, life: 0.8 }); }

/* ---------------- camera ---------------- */
function viewW() { return canvas.width / S.zoom; }
function viewH() { return canvas.height / S.zoom; }

function updateCamera(dt) {
  const p = S.player;
  const tx = p.x - viewW() / 2;
  const ty = p.y - viewH() * 0.55;
  const k = 1 - Math.pow(0.0001, dt);
  S.cam.x += (tx - S.cam.x) * k;
  S.cam.y += (ty - S.cam.y) * k;
  S.cam.x = clamp(S.cam.x, 0, W * TS - viewW());
  S.cam.y = clamp(S.cam.y, 0, H * TS - viewH());
  if (S.shake > 0.1) {
    S.shakeX = (Math.random() - 0.5) * S.shake;
    S.shakeY = (Math.random() - 0.5) * S.shake;
  } else { S.shakeX = 0; S.shakeY = 0; }
}

function centerTitleCamera() {
  if (!S.world) return;
  const sx = (S.world.spawn.x + 0.5) * TS;
  const sy = S.world.spawn.y * TS;
  S.cam.x = clamp(sx - viewW() / 2, 0, W * TS - viewW());
  S.cam.y = clamp(sy - viewH() * 0.62, 0, H * TS - viewH());
}
function panTitleCamera() {
  if (!S.world) return;
  centerTitleCamera();
  S.cam.x += Math.sin(S.time * 0.09) * 70;
}

/* ---------------- damage ---------------- */
function hurt(dmg) {
  const p = S.player;
  if (!p || p.invuln > 0 || S.mode !== "play") return;
  p.hp -= dmg;
  p.hurtT = 0.4; p.invuln = 0.9; p.regenT = 0;
  S.shake = Math.max(S.shake, 6);
  sfx("hurt");
  const f = $("hurtFlash");
  f.classList.add("on");
  setTimeout(() => f.classList.remove("on"), 120);
  if (p.hp <= 0) {
    p.hp = 0;
    S.mode = "dead";
    dieText();
    $("deadScreen").classList.remove("hidden");
    $("bossBar").classList.add("hidden");
    saveGame();
  }
}

function respawn() {
  const p = S.player;
  p.hp = p.maxHp;
  p.x = (S.world.spawn.x + 0.5) * TS;
  p.y = S.world.spawn.y * TS - 14;
  p.vx = 0; p.vy = 0; p.invuln = 2.5;
  S.mobs = S.mobs.filter((m) => Math.hypot(m.x - p.x, m.y - p.y) > 20 * TS && !m.boss);
  S.mode = "play";
  $("deadScreen").classList.add("hidden");
  $("winScreen").classList.add("hidden");
  if (S.boss && !S.bossDead) $("bossBar").classList.remove("hidden");
  toast("You wake at camp.");
  saveGame();
}

function dieText() {
  const p = S.player;
  if (!p) return "";
  const depth = Math.max(0, tyOf(p.y) - S.world.surface[clamp(txOf(p.x), 0, W - 1)]);
  $("deadText").textContent = `You fell ${depth > 4 ? depth + " tiles below the surface." : "near camp."} The world keeps your things.`;
}

/* ---------------- render ---------------- */
function loop(ts) {
  S.last = S.last || ts;
  const dt = Math.min(0.05, (ts - S.last) / 1000);
  S.last = ts;
  update(dt);
  draw();
  requestAnimationFrame(loop);
}

function draw() {
  const cw = canvas.width, ch = canvas.height;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, cw, ch);
  if (!S.world || !S.art) { ctx.fillStyle = "#070b12"; ctx.fillRect(0, 0, cw, ch); return; }

  const zoom = S.zoom;
  const cx = Math.round((S.cam.x + S.shakeX) * zoom) / zoom;
  const cy = Math.round((S.cam.y + S.shakeY) * zoom) / zoom;
  const day = (S.time % DAY_LEN) / DAY_LEN;

  S.art.sky(ctx, cw, ch, day, S.time, cx);

  ctx.save();
  ctx.scale(zoom, zoom);
  ctx.translate(-cx, -cy);
  drawWorld(cx, cy);
  if (S.mode !== "title") {
    drawDrops();
    drawMobs();
    if (S.player) S.art.player(ctx, S.player, S.time);
    drawShots();
    drawParticles();
    drawNums();
    if (S.touch && S.mode === "play") drawReticle();
  }
  ctx.restore();

  if (S.mode !== "title") drawLighting(cw, ch, cx, cy, day);
  drawGlows(cw, ch, cx, cy);
}

function drawWorld(cx, cy) {
  const w = S.world, art = S.art;
  const x0 = Math.max(0, txOf(cx) - 1), x1 = Math.min(W - 1, txOf(cx + viewW()) + 2);
  const y0 = Math.max(0, tyOf(cy) - 1), y1 = Math.min(H - 1, tyOf(cy + viewH()) + 2);
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const id = w.get(x, y);
      const def = TILES[id];
      if (!def) continue;
      if (y > w.surface[x] && !def.solid) {
        ctx.drawImage(art.cave, x * TS, y * TS);
      } else if (y > w.surface[x] && id === T.AIR) {
        ctx.drawImage(art.cave, x * TS, y * TS);
      }
      if (id === T.AIR) continue;
      const tex = art.tiles[id];
      if (tex) {
        const v = (x * 13 + y * 7) & 3;
        ctx.drawImage(tex[v], x * TS, y * TS);
      }
      if (id === T.LAVA) {
        const a = 0.25 + Math.sin(S.time * 2 + x * 0.7) * 0.08;
        ctx.fillStyle = `rgba(255,190,90,${a.toFixed(3)})`;
        ctx.fillRect(x * TS, y * TS, TS, TS);
      }
    }
  }
  if (S.mine) {
    const st = Math.min(3, Math.ceil(S.mine.prog * 3));
    S.art.crack(ctx, S.mine.tx * TS, S.mine.ty * TS, TS, st);
  }
}

function drawDrops() { for (const d of S.drops) S.art.drop(ctx, d, S.time); }
function drawMobs() { for (const m of S.mobs) if (!m.gone) S.art.mob(ctx, m, S.time); }
function drawShots() {
  for (const s of S.shots) {
    ctx.save();
    ctx.translate(s.x, s.y);
    if (s.type === "rock") {
      ctx.fillStyle = "#8a7a70"; ctx.beginPath(); ctx.arc(0, 0, s.r, 0, 7); ctx.fill();
      ctx.fillStyle = "rgba(255,170,120,.35)"; ctx.beginPath(); ctx.arc(-1, -1, s.r * 0.6, 0, 7); ctx.fill();
    } else {
      ctx.fillStyle = "#efe6d2"; ctx.fillRect(-1, -1, 3, 6);
    }
    ctx.restore();
  }
}
function drawParticles() {
  for (const q of S.parts) {
    const a = clamp(q.life / q.max, 0, 1);
    ctx.globalAlpha = a;
    ctx.fillStyle = q.color;
    ctx.fillRect(q.x, q.y, q.size, q.size);
  }
  ctx.globalAlpha = 1;
}
function drawNums() {
  ctx.textAlign = "center";
  ctx.font = "bold 9px 'Trebuchet MS',sans-serif";
  for (const n of S.nums) {
    ctx.globalAlpha = clamp(n.life / 0.8, 0, 1);
    ctx.fillStyle = "rgba(0,0,0,.6)"; ctx.fillText(n.text, n.x + 0.7, n.y + 0.7);
    ctx.fillStyle = n.color; ctx.fillText(n.text, n.x, n.y);
  }
  ctx.globalAlpha = 1;
  ctx.textAlign = "left";
}

let lightCanvas = null, lightCtx = null;
function drawLighting(cw, ch, cx, cy, day) {
  const zoom = S.zoom, w = S.world;
  const areaW = Math.ceil(cw / zoom / TS) + 2;
  const areaH = Math.ceil(ch / zoom / TS) + 2;
  if (!lightCanvas || lightCanvas.width !== areaW || lightCanvas.height !== areaH) {
    lightCanvas = document.createElement("canvas");
    lightCanvas.width = areaW; lightCanvas.height = areaH;
    lightCtx = lightCanvas.getContext("2d");
  }
  const x0 = txOf(cx) - 1, y0 = tyOf(cy) - 1;
  const img = lightCtx.createImageData(areaW, areaH);
  const data = img.data;
  const dayL = day < 0.04 ? clamp(day / 0.04, 0, 1) : day < 0.56 ? 1 : day < 0.66 ? 1 - (day - 0.56) / 0.1 : 0;
  const ambient = 0.05 + dayL * 0.95;
  const lights = [];
  for (const l of w.lights.values()) {
    const d = Math.abs(l.x - (x0 + areaW / 2)) + Math.abs(l.y - (y0 + areaH / 2));
    if (d < areaW + areaH + 14) lights.push(l);
  }
  const p = S.player;

  for (let j = 0; j < areaH; j++) {
    for (let i = 0; i < areaW; i++) {
      const tx = x0 + i, ty = y0 + j;
      const idx = (j * areaW + i) * 4;
      let L;
      if (ty < 0 || ty >= H || tx < 0 || tx >= W) L = 0.02;
      else if (ty < w.surface[tx]) L = w.get(tx, ty) === T.AIR ? 1 : 0.05 + dayL * 0.95;
      else {
        L = 0.06;
        const dep = ty - w.surface[tx];
        if (dep < 16) L = Math.max(L, ambient * 0.95 * Math.max(0, 1 - dep / 16));
        for (const l of lights) {
          const dx = tx - l.x, dy = ty - l.y;
          const d2 = dx * dx + dy * dy;
          if (d2 > l.r * l.r) continue;
          const d = Math.sqrt(d2);
          const v = (1 - d / l.r) * 0.92 * (0.9 + 0.1 * Math.sin(S.time * 8 + l.x));
          if (v > L) L = v;
        }
        if (p) {
          const dx = tx - txOf(p.x), dy = ty - tyOf(p.y);
          const d2 = dx * dx + dy * dy;
          if (d2 < 9) L = Math.max(L, 0.42 * (1 - Math.sqrt(d2) / 3));
        }
        if (S.boss && !S.bossDead) {
          const dx = tx - txOf(S.boss.x), dy = ty - tyOf(S.boss.y);
          const d2 = dx * dx + dy * dy;
          if (d2 < 49) L = Math.max(L, 0.6 * (1 - Math.sqrt(d2) / 7));
        }
        const id = w.get(tx, ty);
        if (id === T.LAVA) L = Math.max(L, 0.9);
      }
      data[idx] = 3; data[idx + 1] = 6; data[idx + 2] = 12;
      data[idx + 3] = Math.round((1 - clamp(L, 0, 1)) * 242);
    }
  }
  lightCtx.putImageData(img, 0, 0);
  ctx.save();
  ctx.imageSmoothingEnabled = true;
  const px = (x0 * TS - cx) * zoom, py = (y0 * TS - cy) * zoom;
  ctx.drawImage(lightCanvas, 0, 0, areaW, areaH, px, py, areaW * TS * zoom, areaH * TS * zoom);
  // night tint over everything, so the player is not brighter than the land
  const night = 1 - dayL;
  if (night > 0) { ctx.fillStyle = `rgba(6,12,28,${(night * 0.28).toFixed(3)})`; ctx.fillRect(0, 0, cw, ch); }
  ctx.restore();
}

function drawGlows(cw, ch, cx, cy) {
  const w = S.world, zoom = S.zoom;
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  for (const l of w.lights.values()) {
    const sx = (l.x + 0.5) * TS * zoom - cx * zoom;
    const sy = (l.y + 0.5) * TS * zoom - cy * zoom;
    if (sx < -120 || sy < -120 || sx > cw + 120 || sy > ch + 120) continue;
    const r = l.r * TS * zoom * 1.15;
    const flick = 0.75 + 0.25 * Math.sin(S.time * 9 + l.x * 1.7);
    const hex = l.c.replace("#", "");
    const rv = parseInt(hex.slice(0, 2), 16), gv = parseInt(hex.slice(2, 4), 16), bv = parseInt(hex.slice(4, 6), 16);
    const g = ctx.createRadialGradient(sx, sy, 2, sx, sy, r);
    g.addColorStop(0, `rgba(${rv},${gv},${bv},${(0.32 * flick).toFixed(3)})`);
    g.addColorStop(0.4, `rgba(${rv},${gv},${bv},${(0.10 * flick).toFixed(3)})`);
    g.addColorStop(1, `rgba(${rv},${gv},${bv},0)`);
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(sx, sy, r, 0, 7); ctx.fill();
  }
  if (S.boss && !S.bossDead) {
    const sx = S.boss.x * zoom - cx * zoom, sy = S.boss.y * zoom - cy * zoom;
    const r = 110 * zoom;
    const g = ctx.createRadialGradient(sx, sy, 4, sx, sy, r);
    g.addColorStop(0, "rgba(190,110,255,.30)");
    g.addColorStop(0.5, "rgba(150,70,220,.10)");
    g.addColorStop(1, "rgba(120,40,180,0)");
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(sx, sy, r, 0, 7); ctx.fill();
  }
  ctx.restore();
}

function drawReticle() {
  const { x, y } = S.aim;
  ctx.save();
  ctx.strokeStyle = "rgba(240,235,215,.85)";
  ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.arc(x, y, 5, 0, 7); ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x - 8, y); ctx.lineTo(x - 3, y);
  ctx.moveTo(x + 3, y); ctx.lineTo(x + 8, y);
  ctx.moveTo(x, y - 8); ctx.lineTo(x, y - 3);
  ctx.moveTo(x, y + 3); ctx.lineTo(x, y + 8);
  ctx.stroke();
  ctx.restore();
}

/* ---------------- HUD ---------------- */
function heart(kind) {
  const dark = "#3a1720";
  const red = "#ff5f7a";
  const left = kind === "empty" ? dark : red;
  const right = kind === "full" ? red : dark;
  return `<span class="heart"><svg viewBox="0 0 20 18">` +
    `<path d="M10 17C2 11 2 4 8 4c1.5 0 2 1.6 2 2V17z" fill="${left}"/>` +
    `<path d="M10 17C18 11 18 4 12 4c-1.5 0-2 1.6-2 2V17z" fill="${right}"/>` +
    `<path d="M10 16C3.2 10.6 3.5 5 7.6 5c1.1 0 2.1 1 2.4 2" fill="none" stroke="rgba(255,255,255,.25)" stroke-width=".8"/>` +
    `</svg></span>`;
}
function refreshHud() {
  const p = S.player;
  if (!p) return;
  const total = Math.ceil(p.maxHp / 20);
  let html = "";
  for (let i = 0; i < total; i++) {
    const v = p.hp - i * 20;
    html += heart(v >= 20 ? "full" : v >= 10 ? "half" : "empty");
  }
  $("hearts").innerHTML = html;

  const tx = clamp(txOf(p.x), 0, W - 1), ty = tyOf(p.y);
  const depth = ty - S.world.surface[tx];
  $("depthLabel").textContent = depth <= 1 ? "Surface" : depth < 25 ? "Underground" : depth < 80 ? "Cavern" : depth < 170 ? "Depths" : "The Deep";

  const t = (S.time % DAY_LEN) / DAY_LEN;
  let hours;
  if (t < 0.62) hours = 6 + (t / 0.62) * 12; else hours = 18 + ((t - 0.62) / 0.38) * 12;
  hours %= 24;
  const hh = Math.floor(hours), mm = Math.floor((hours - hh) * 60);
  const dayNum = Math.floor(S.time / DAY_LEN) + 1;
  $("clockLabel").textContent = `Day ${dayNum} · ${String(hh).padStart(2, "0")}:${String(mm).padStart(2, "0")}`;

  if (S.boss && !S.bossDead) {
    $("bossFill").style.width = Math.max(0, (S.boss.hp / S.boss.maxHp) * 100) + "%";
    $("bossBar").classList.remove("hidden");
  } else if (S.bossDead) {
    $("bossBar").classList.add("hidden");
  }
  if (S.mode === "dead") dieText();
}

function drawMinimap() {
  if (!S.player) return;
  const c = $("minimap"), g = c.getContext("2d");
  const mw = c.width, mh = c.height;
  const px = txOf(S.player.x), py = tyOf(S.player.y);
  const tw = 60, th = 38;
  const sx = mw / tw, sy = mh / th;
  g.fillStyle = "#050a12"; g.fillRect(0, 0, mw, mh);
  for (let j = 0; j < th; j++) {
    for (let i = 0; i < tw; i++) {
      const tx = px - (tw >> 1) + i, ty = py - (th >> 1) + j;
      if (tx < 0 || tx >= W || ty < 0 || ty >= H) continue;
      const id = S.world.get(tx, ty);
      let col;
      if (id === T.AIR) col = ty > S.world.surface[tx] ? "#101724" : "#24384d";
      else if (id === T.LAVA) col = "#e85a2a";
      else col = TILES[id].map;
      g.fillStyle = col;
      g.fillRect(i * sx, j * sy, Math.ceil(sx), Math.ceil(sy));
    }
  }
  g.fillStyle = "#ffe9a8";
  g.fillRect((tw >> 1) * sx, (th >> 1) * sy, Math.max(2, sx), Math.max(2, sy));
  g.strokeStyle = "rgba(159,230,208,.35)"; g.strokeRect(0.5, 0.5, mw - 1, mh - 1);
}

/* ---------------- panels ---------------- */
function togglePanel(kind) {
  if (S.panel === kind) closePanel();
  else if (S.mode === "play" || kind === "help") openPanel(kind);
}

function openPanel(kind, key) {
  S.panel = kind;
  S.mouse.down = false;
  S.touchUse = false;
  if (key) S.chestKey = key;
  $("panelLayer").classList.remove("hidden");
  $("panelTitle").textContent = kind === "inv" ? "Pack" : kind === "craft" ? "Crafting" : kind === "chest" ? "Chest" : kind === "menu" ? "Menu" : "How to play";
  renderPanel();
}

function closePanel() {
  if (S.held) {
    const left = addItemTo(S.player.inv, S.held.id, S.held.n);
    if (left > 0 && S.player) spawnDrop(S.held.id, left, S.player.x, S.player.y);
    S.held = null;
    $("heldStack").classList.add("hidden");
  }
  S.panel = null;
  S.chestKey = null;
  $("panelLayer").classList.add("hidden");
  $("panelBody").innerHTML = "";
  refreshHotbar();
}

function slotHTML(stack, attr) {
  if (!stack || !ITEMS[stack.id]) return `<button class="slot2 empty" ${attr} aria-label="Empty"></button>`;
  const it = ITEMS[stack.id];
  return `<button class="slot2" ${attr} title="${it.name}">` +
    `<img src="${S.art.urls[stack.id] || ""}" alt="${it.name}">` +
    `<b>${stack.n > 1 ? stack.n : ""}</b></button>`;
}

function renderPanel() {
  const host = $("panelBody");
  if (S.panel === "help") { host.innerHTML = helpHTML(); bindPanelClicks(); return; }
  if (S.panel === "menu") {
    host.innerHTML = `<p class="panel-note">Paused. Your world saves itself as you play.</p>
      <div class="menu" style="justify-content:flex-start">
        <button class="btn gold" data-act="resume" type="button">Resume</button>
        <button class="btn" data-act="save" type="button">Save now</button>
        <button class="btn" data-act="help" type="button">How to play</button>
        <button class="btn" data-act="quit" type="button">Save and quit</button>
      </div>`;
    bindPanelClicks();
    return;
  }
  if (S.panel === "inv") {
    host.innerHTML = `<p class="panel-note">Click a stack to pick it up. Click again to put it down or merge. Tap a hotbar slot twice to drink or use.</p>
      <div class="grid">${S.player.inv.map((s, i) => slotHTML(s, `data-inv="${i}"`)).join("")}</div>`;
    bindPanelClicks();
    return;
  }
  if (S.panel === "craft") {
    const rows = RECIPES.map((r, i) => {
      const ok = canCraft(r);
      const need = Object.keys(r.need).map((id) => {
        const have = countItem(id);
        return `<span style="color:${have >= r.need[id] ? "#9fe6d0" : "#ff9a8a"}">${ITEMS[id].name} ${have}/${r.need[id]}</span>`;
      }).join(" · ");
      const station = r.station ? `<span>Needs ${r.station}</span>` : "";
      return `<div class="craftRow ${ok ? "ok" : "no"}">
        <img src="${S.art.urls[r.out]}" alt="">
        <div class="craftInfo"><b>${ITEMS[r.out].name}${r.n > 1 ? " ×" + r.n : ""}</b><span>${need}${station ? " · " + station : ""}</span></div>
        <button class="craftBtn" data-craft="${i}" ${ok ? "" : "disabled"}>Craft</button>
      </div>`;
    }).join("");
    host.innerHTML = `<p class="panel-note">Craft at a workbench, furnace or anvil when the recipe asks for one. Place the station near you.</p>
      <div class="craftList">${rows}</div>`;
    bindPanelClicks();
    return;
  }
  if (S.panel === "chest") {
    const key = S.chestKey;
    const arr = ensureChest(key);
    host.innerHTML = `<div class="chestWrap">
      <div class="col"><h3>Chest</h3><div class="grid small">${arr.map((s, i) => slotHTML(s, `data-chest="${i}"`)).join("")}</div></div>
      <div class="col"><h3>Your pack</h3><div class="grid small">${S.player.inv.map((s, i) => slotHTML(s, `data-inv="${i}"`)).join("")}</div></div>
    </div><p class="panel-note">Click items to move them. The chest keeps its contents when you leave.</p>`;
    bindPanelClicks();
  }
}

function bindPanelClicks() {
  const host = $("panelBody");
  host.querySelectorAll("[data-inv]").forEach((el) => {
    el.onclick = (e) => { clickSlot("inv", +el.dataset.inv); updateHeldPosition(e.clientX, e.clientY); };
  });
  host.querySelectorAll("[data-chest]").forEach((el) => {
    el.onclick = (e) => { clickSlot("chest", +el.dataset.chest); updateHeldPosition(e.clientX, e.clientY); };
  });
  host.querySelectorAll("[data-craft]").forEach((el) => {
    el.onclick = () => craftRecipe(+el.dataset.craft);
  });
  host.querySelectorAll("[data-act]").forEach((el) => {
    el.onclick = () => {
      const a = el.dataset.act;
      if (a === "resume") closePanel();
      if (a === "save") { saveGame(); toast("World saved."); }
      if (a === "help") openPanel("help");
      if (a === "quit") { saveGame(); location.reload(); }
    };
  });
}

function clickSlot(where, i) {
  if (!S.player) return;
  const arr = where === "inv" ? S.player.inv : ensureChest(S.chestKey);
  const cur = arr[i];
  if (!S.held) {
    if (cur) { S.held = cur; arr[i] = null; }
  } else {
    if (!cur) { arr[i] = S.held; S.held = null; }
    else if (cur.id === S.held.id) {
      const max = ITEMS[cur.id].stack || 999;
      const take = Math.min(max - cur.n, S.held.n);
      cur.n += take; S.held.n -= take;
      if (S.held.n <= 0) S.held = null;
    } else { arr[i] = S.held; S.held = cur; }
  }
  renderPanel();
  refreshHotbar();
  updateHeldUI();
  sfx("place");
}

function updateHeldPosition(x, y) {
  const el = $("heldStack");
  if (!S.held) { el.classList.add("hidden"); return; }
  el.classList.remove("hidden");
  el.style.left = x + "px"; el.style.top = y + "px";
}
function updateHeldUI() {
  const el = $("heldStack");
  if (!S.held) { el.classList.add("hidden"); return; }
  el.classList.remove("hidden");
  el.innerHTML = `<img src="${S.art.urls[S.held.id] || ""}" alt=""><b>${S.held.n > 1 ? S.held.n : ""}</b>`;
}

function ensureChest(key, tx, ty) {
  if (!key) return [];
  if (!tx) {
    const parts = key.split(","); tx = +parts[0]; ty = +parts[1];
  }
  let arr = S.world.chests.get(key);
  if (Array.isArray(arr)) return arr;
  arr = new Array(20).fill(null);
  if (S.world.campChest && key === S.world.campChest.x + "," + S.world.campChest.y) {
    const kit = [{ id: "torch", n: 12 }, { id: "potion", n: 2 }, { id: "copperOre", n: 8 }, { id: "planks", n: 24 }, { id: "ladder", n: 12 }];
    kit.forEach((s, i) => { arr[i] = s; });
  } else {
    const depth = (ty || 0) - S.world.surface[clamp(tx || 0, 0, W - 1)];
    const table = depth > 140 ? LOOT.deep : depth > 55 ? LOOT.mid : LOOT.shallow;
    const rng = () => Math.random();
    for (const entry of table) {
      if (rng() > entry.c) continue;
      const slot = Math.floor(rng() * 20);
      if (arr[slot]) {
        const free = arr.findIndex((v) => !v);
        if (free < 0) continue;
        arr[free] = { id: entry.id, n: entry.n + Math.floor(rng() * 3) };
      } else arr[slot] = { id: entry.id, n: entry.n + Math.floor(rng() * 3) };
    }
  }
  S.world.chests.set(key, arr);
  return arr;
}

function nearestChest() {
  const px = txOf(S.player.x), py = tyOf(S.player.y);
  let best = null, bestD = 99;
  for (let dy = -3; dy <= 3; dy++) for (let dx = -4; dx <= 4; dx++) {
    if (S.world.get(px + dx, py + dy) !== T.CHEST) continue;
    const d = Math.hypot(dx, dy);
    if (d < bestD) { bestD = d; best = { x: px + dx, y: py + dy }; }
  }
  return best;
}

function openChest(tx, ty) {
  const key = tx + "," + ty;
  ensureChest(key, tx, ty);
  S.chestKey = key;
  openPanel("chest", key);
  sfx("chest");
}

function hasStation(type) {
  const px = txOf(S.player.x), py = tyOf(S.player.y);
  for (let dy = -5; dy <= 5; dy++) for (let dx = -6; dx <= 6; dx++) {
    const def = TILES[S.world.get(px + dx, py + dy)];
    if (def && def.station === type) return true;
  }
  return false;
}
function canCraft(r) {
  if (r.station && !hasStation(r.station)) return false;
  for (const id in r.need) if (countItem(id) < r.need[id]) return false;
  return true;
}
function craftRecipe(i) {
  const r = RECIPES[i];
  if (!r || !canCraft(r)) { sfx("deny"); return; }
  for (const id in r.need) consumeItem(id, r.need[id]);
  addItem(r.out, r.n);
  toast(`Crafted ${ITEMS[r.out].name}${r.n > 1 ? " ×" + r.n : ""}`);
  sfx("craft");
  renderPanel();
  refreshHud();
}

function helpHTML() {
  return `<p class="panel-note">You wake at a camp in a living world. Dig down, build, craft and fight. The Stone Warden sleeps under the middle of the map, behind a purple seal.</p>
  <div class="craftList">
    <div class="craftRow ok"><div class="craftInfo"><b>Move and jump</b><span>A / D or arrow keys. Space jumps. On a phone, drag the left stick and tap ↑.</span></div></div>
    <div class="craftRow ok"><div class="craftInfo"><b>Dig and build</b><span>Left click digs or swings. Right click places a block. On a phone, hold ⚒ with a pick to dig, or with a block to place.</span></div></div>
    <div class="craftRow ok"><div class="craftInfo"><b>Bag and crafting</b><span>E opens the pack. C opens crafting. 1-0 pick a hotbar slot. Click a hotbar slot twice to use a potion.</span></div></div>
    <div class="craftRow ok"><div class="craftInfo"><b>Light and night</b><span>Night brings shades. Place torches so you can see. Ore needs a strong enough pick: stone, then copper, iron, gold, crystal.</span></div></div>
    <div class="craftRow ok"><div class="craftInfo"><b>Chests</b><span>Right click a chest or press E near one. Chests keep what you put in them, and they follow your saved world.</span></div></div>
    <div class="craftRow ok"><div class="craftInfo"><b>The deep</b><span>Break the Warden Seal at the bottom of the middle shaft. Take its core to an anvil for the best blade.</span></div></div>
  </div>`;
}

/* ---------------- toast ---------------- */
let toastEls = [];
function toast(text) {
  const stack = $("toastStack");
  const el = document.createElement("div");
  el.className = "toast"; el.textContent = text;
  stack.appendChild(el);
  toastEls.push(el);
  while (toastEls.length > 3) { const old = toastEls.shift(); old.remove(); }
  setTimeout(() => { el.style.opacity = "0"; el.style.transition = "opacity .3s"; }, 2300);
  setTimeout(() => el.remove(), 2700);
}

/* ---------------- start ---------------- */
window.__deepstone = { S, startGame, newGameWith, saveGame, loadGame, spawnBoss, makeMob, hurt, respawn, openChest };
addEventListener("DOMContentLoaded", () => setTimeout(boot, 40));
// boot as soon as the module runs if the DOM is already ready
if (document.readyState !== "loading") setTimeout(boot, 40);
