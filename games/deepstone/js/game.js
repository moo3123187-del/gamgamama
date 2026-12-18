/* Deepstone — main game: loop, player, creatures, world actions, HUD and UI. */
import { TS, WORLD_W, WORLD_H, T, TILES, ITEMS, RECIPES, LOOT, START_ITEMS, SAVE_KEY, DAY_LEN } from "./data.js?v=7";
import { World } from "./world.js?v=7";
import { buildArt } from "./art.js?v=7";

const W = WORLD_W, H = WORLD_H;
const GRAV = 1150, MOVE = 152, JUMP = 432, REACH = 6 * TS;
const $ = (id) => document.getElementById(id);
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const sign = (v) => (v < 0 ? -1 : 1);
const txOf = (px) => Math.floor(px / TS);
const tyOf = (py) => Math.floor(py / TS);

const canvas = $("game");
const ctx = canvas.getContext("2d");
/* ?fx=0 turns off the lighting and bloom overlays; ?res=0.75 sets a fixed render scale. */
const FX = !/[?&]fx=0/.test(location.search);
const FORCE_RES = (location.search.match(/[?&]res=([\d.]+)/) || [])[1];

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
  jumpQueued: 0, held: null, seed: "", norm: 0,
  ambient: [], rings: [], hitStop: 0, footT: 0, bubbleT: 0, ambT: 0, touchJump: false, craftFilter: false,
  baseZoom: 2, intro: null, cine: null, titleT: 0, flags: {}, objStep: 0, objDone: false, bossCardT: 0, nightHint: false, sparkT: 0,
  renderScale: FORCE_RES ? clamp(parseFloat(FORCE_RES) || 1, 0.5, 1) : 1, perf: { t: 0, n: 0 }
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
  S.time = DAY_LEN * 0.46;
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
  const dpr = S.renderScale || 1;
  canvas.width = Math.max(1, Math.floor(innerWidth * dpr));
  canvas.height = Math.max(1, Math.floor(innerHeight * dpr));
  const narrow = innerWidth < 520;
  S.baseZoom = clamp(Math.min(canvas.width / 560, canvas.height / 320), narrow ? 1.3 : 1, 2.2);
  S.zoom = S.baseZoom;
  ctx.imageSmoothingEnabled = false;
}
addEventListener("resize", resize);

function detectTouch() {
  S.touch = ("ontouchstart" in window) || matchMedia("(pointer: coarse)").matches;
  $("touch").classList.toggle("hidden", !S.touch || S.mode !== "play");
  document.body.classList.toggle("touch", S.touch);
  document.body.classList.toggle("desktop", !S.touch);
  $("hintBar").textContent = S.touch
    ? "Left stick moves. Hold ⚒ to dig, place or shoot. Tap a chest to open. 🎒 pack · 🔨 craft · ↑ jump."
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
  else if (name === "bow") { tone(300, 0.09, "triangle", 0.05, 520); noise(0.05, 0.035, 2200); }
  else if (name === "slam") { tone(85, 0.28, "sine", 0.09, 38); noise(0.24, 0.08, 260); }
}

/* ---------------- player & state ---------------- */
function makePlayer() {
  const sx = S.world.spawn.x, sy = S.world.spawn.y;
  const p = {
    x: (sx + 0.5) * TS, y: sy * TS - 14, vx: 0, vy: 0, w: 12, h: 28,
    hp: 100, maxHp: 100, hpChip: 100, onGround: false, face: 1, sel: 0, inv: new Array(30).fill(null),
    swing: 0, atkCd: 0, hurtT: 0, invuln: 2, jumpBuf: 0, coyote: 0, regenT: 0, walkT: 0,
    wasInWater: false, wasOnGround: true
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

function startGame(seedArg, data, withIntro) {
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
  S.ambient = []; S.rings = []; S.hitStop = 0; S.footT = 0; S.bubbleT = 0; S.ambT = 0; S.craftFilter = false;
  S.mine = null; S.boss = null; S.bossDead = !!(data && data.bossDead);
  S.intro = null; S.cine = null; S.flags = {}; S.objStep = 0; S.objDone = false; S.nightHint = false; S.sparkT = 0;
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
    p.hpChip = p.hp;
    p.wasInWater = false;
    p.wasOnGround = true;
  }
  S.lastSave = S.time;
  S.mode = "play";
  $("titleScreen").classList.add("hidden");
  $("loadScreen").classList.add("hidden");
  $("deadScreen").classList.add("hidden");
  $("winScreen").classList.add("hidden");
  $("hud").classList.remove("hidden");
  $("touch").classList.toggle("hidden", !S.touch);
  $("bossBar").classList.add("hidden");
  S.cam.x = p().x - canvas.width / S.zoom / 2;
  S.cam.y = p().y - canvas.height / S.zoom * 0.55;
  refreshHotbar();
  refreshHud();
  if (!data) toast("You wake at camp. Dig down. Find the Warden.");
  saveGame();
  if (withIntro) beginIntro(!!data);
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
function loadGame(withIntro) {
  let data = null;
  try { data = JSON.parse(localStorage.getItem(SAVE_KEY) || "null"); } catch (e) { data = null; }
  if (!data || !data.seed) { toast("No saved world yet."); return; }
  const clean = { diffs: {}, chests: {}, time: DAY_LEN * 0.18, bossDead: false, ...data };
  startGame(clean.seed, clean, withIntro);
  if (S.bossDead) $("bossBar").classList.add("hidden");
}
addEventListener("pagehide", () => saveGame());
document.addEventListener("visibilitychange", () => { if (document.hidden) saveGame(); });

/* ---------------- input ---------------- */
function bindInput() {
  $("btnNew").onclick = () => {
    const v = $("seedInput").value.trim().toUpperCase();
    newGameWith(v, true);
  };
  $("btnContinue").onclick = () => loadGame(true);
  $("btnHow").onclick = () => openPanel("help");
  $("btnKeep").onclick = () => { $("winScreen").classList.add("hidden"); S.mode = "play"; $("touch").classList.toggle("hidden", !S.touch); };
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
    if (S.mode === "intro") { if (k === " " || k === "enter" || k === "escape") { e.preventDefault(); skipIntro(); } return; }
    if (S.cine) { if (k === " " || k === "enter" || k === "escape") { e.preventDefault(); endCine(); } return; }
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
    if (S.mode === "intro") { skipIntro(); return; }
    if (S.cine) { endCine(); return; }
    if (S.mode !== "play") return;
    if (S.touch && e.button === 0 && !S.panel && S.player) {
      // On a touch screen, tap a nearby chest to open it.
      const wx = S.cam.x + e.clientX / S.zoom, wy = S.cam.y + e.clientY / S.zoom;
      const tx = txOf(wx), ty = tyOf(wy);
      if (S.world.get(tx, ty) === T.CHEST && Math.hypot((tx + 0.5) * TS - S.player.x, (ty + 0.5) * TS - S.player.y) < REACH) {
        S.touchUse = false;
        openChest(tx, ty);
        return;
      }
    }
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
  hold("btnJump", () => { S.jumpQueued = 0.14; S.touchJump = true; }, () => { S.touchJump = false; });
  hold("btnUse", () => { S.touchUse = true; }, () => { S.touchUse = false; });
  $("btnInv").onclick = () => togglePanel("inv");
  $("btnCraft").onclick = () => togglePanel("craft");

  $("minimap").addEventListener("pointerdown", (e) => { e.stopPropagation(); });
}

/* ---------------- intro & boss cinematic ---------------- */
function beginIntro(isContinue) {
  const p = S.player;
  if (!p) return;
  S.mode = "intro";
  S.intro = { t: 0, dur: 2.5, continue: !!isContinue, seed: S.seed };
  S.zoom = S.baseZoom;
  $("hud").classList.add("hidden");
  $("touch").classList.add("hidden");
  $("bossBar").classList.add("hidden");
  const card = $("introCard");
  if (card) {
    $("introKicker").textContent = isContinue ? "WELCOME BACK" : "DAY 1 · SEED " + S.seed;
    $("introTitle").textContent = isContinue ? "THE CAMP" : "DEEPSTONE";
    $("introSub").textContent = isContinue ? "Your world is waiting." : "Dig down. Build up. Survive the night.";
    card.classList.remove("hidden", "out");
  }
  const fade = $("fade");
  if (fade) {
    fade.style.transition = "none"; fade.style.opacity = "1";
    requestAnimationFrame(() => { fade.style.transition = "opacity .8s ease"; fade.style.opacity = "0"; });
  }
  S.cam.x = clamp(p.x - viewW() / 2, 0, W * TS - viewW());
  S.cam.y = clamp(p.y - viewH() * 1.9, 0, H * TS - viewH());
}
function endIntro() {
  if (S.mode !== "intro") return;
  S.intro = null;
  S.mode = "play";
  const card = $("introCard");
  if (card) { card.classList.add("out"); setTimeout(() => card.classList.add("hidden"), 340); }
  $("hud").classList.remove("hidden");
  $("touch").classList.toggle("hidden", !S.touch);
  S.jumpQueued = 0;
  S.last = 0;
  updateObjective(true);
  saveGame();
}
function skipIntro() { if (S.mode === "intro") endIntro(); }
function introActive() { return S.mode === "intro"; }

function showBossCard(kicker, title, sub, cls, dur) {
  const card = $("bossCard");
  if (!card) return;
  $("bossKicker").textContent = kicker;
  $("bossTitle").textContent = title;
  $("bossSub").textContent = sub;
  card.className = "boss-card" + (cls ? " " + cls : "");
  card.classList.remove("hidden");
  S.bossCardT = dur || 0;
}
function hideBossCard() { const card = $("bossCard"); if (card) card.classList.add("hidden"); S.bossCardT = 0; }

function startBossIntro() {
  if (S.boss || S.bossDead || S.cine) return;
  S.cine = { kind: "boss", t: 0, dur: 2.4 };
  S.mine = null; S.mouse.down = false; S.touchUse = false;
  S.shake = 6;
  $("hud").classList.add("hidden");
  $("touch").classList.add("hidden");
  showBossCard("THE DEEP STIRS", "THE STONE WARDEN", "Keeper of the seal", "boss", 0);
  sfx("boss");
  const room = S.world.bossRoom;
  S.cine.cx = (room.x + 0.5) * TS - viewW() / 2;
  S.cine.cy = (room.y + 2) * TS - viewH() / 2;
}
function endCine() {
  if (!S.cine) return;
  const c = S.cine;
  S.cine = null;
  if (c.kind === "boss") {
    hideBossCard();
    $("hud").classList.remove("hidden");
    $("touch").classList.toggle("hidden", !S.touch);
    spawnBoss();
    S.shake = 12;
    const room = S.world.bossRoom;
    burst((room.x + 0.5) * TS, (room.y + 4) * TS, "#c98cff", 34, 190, 0.9, "spark");
    S.rings.push({ x: (room.x + 0.5) * TS, y: (room.y + 5) * TS, r: 10, max: 120, life: 0.4, color: "#c98cff" });
    toast("The Stone Warden wakes!");
  }
  S.last = 0;
}
function updateCine(dt) {
  const c = S.cine;
  c.t += dt;
  S.time += dt * 0.25;
  S.shake = Math.max(0, S.shake - dt * 10);
  S.cam.x += (clamp(c.cx, 0, W * TS - viewW()) - S.cam.x) * Math.min(1, dt * 3.4);
  S.cam.y += (clamp(c.cy, 0, H * TS - viewH()) - S.cam.y) * Math.min(1, dt * 3.4);
  S.shakeX = (Math.random() - 0.5) * S.shake;
  S.shakeY = (Math.random() - 0.5) * S.shake;
  updateParts(dt);
  updateAmbient(dt, false);
  updateRings(dt);
  if (c.t >= c.dur) endCine();
}

/* ---------------- objectives ---------------- */
const OBJECTIVES = [
  { text: "Chop a tree: gather 3 wood", test: () => countItem("wood") >= 3 },
  { text: "Craft a workbench (press C)", test: () => countItem("bench") >= 1 || S.flags.bench },
  { text: "Place a torch to light the dark", test: () => S.flags.torch },
  { text: "Craft a stone pick at the workbench", test: () => countItem("pickStone") >= 1 || countItem("pickCopper") >= 1 || countItem("pickIron") >= 1 || countItem("pickGold") >= 1 || countItem("pickCrystal") >= 1 },
  { text: "Cook a Roasted Skewer at a campfire", test: () => S.flags.cooked || countItem("skewer") >= 1 },
  { text: "Find the Warden Seal deep below", test: () => !!(S.boss || S.bossDead) }
];
function updateObjective(silent) {
  const el = $("objText"), box = $("objective");
  if (!el || !box) return;
  if (!S.player) return;
  let guard = 0;
  while (S.objStep < OBJECTIVES.length && OBJECTIVES[S.objStep].test() && guard++ < 8) {
    if (!silent) { toast("Done: " + OBJECTIVES[S.objStep].text); sfx("craft"); }
    S.objStep++;
  }
  if (S.objStep >= OBJECTIVES.length) {
    S.objDone = true;
    el.textContent = "Explore the deep. The Warden is gone.";
    box.classList.add("done");
  } else {
    el.textContent = OBJECTIVES[S.objStep].text;
    box.classList.remove("done");
  }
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

function newGameWith(seed, withIntro) {
  $("titleScreen").classList.add("hidden");
  $("loadScreen").classList.remove("hidden");
  setTimeout(() => {
    const useSeed = seed || (S.world ? S.world.seedStr : randomSeed());
    startGame(useSeed, null, withIntro);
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
  const nameEl = $("itemName");
  if (nameEl) {
    const h = S.player.inv[S.player.sel];
    nameEl.textContent = h && ITEMS[h.id] ? ITEMS[h.id].name : "";
  }
}

/* ---------------- update ---------------- */
function update(dt) {
  if (S.mode === "title") {
    S.time += dt;
    S.titleT += dt;
    updateAmbient(dt, true);
    updateParts(dt);
    panTitleCamera(dt);
    return;
  }
  if (S.mode === "intro") {
    const I = S.intro, p = S.player;
    I.t += dt;
    S.time += dt * 0.5;
    const k = clamp(I.t / I.dur, 0, 1), e = k * k * (3 - 2 * k);
    const tx = clamp(p.x - viewW() / 2, 0, W * TS - viewW());
    const ty = clamp(p.y - viewH() * 0.55, 0, H * TS - viewH());
    const sy = clamp(p.y - viewH() * 1.9, 0, H * TS - viewH());
    S.cam.x = tx;
    S.cam.y = sy + (ty - sy) * e;
    updateAmbient(dt, false);
    updateParts(dt);
    updateRings(dt);
    if (I.t >= I.dur) endIntro();
    return;
  }
  if (S.cine) { updateCine(dt); return; }
  if (S.panel) { updateHeldPosition(S.mouse.x, S.mouse.y); return; }
  if (S.mode !== "play") { updateParts(dt); updateAmbient(dt, false); updateRings(dt); return; }
  if (document.hidden) return;

  if (S.hitStop > 0) { S.hitStop -= dt; dt *= 0.2; }
  S.time += dt;
  if (S.bossCardT > 0) { S.bossCardT -= dt; if (S.bossCardT <= 0) hideBossCard(); }
  if (!S.nightHint && isNight()) { S.nightHint = true; toast("Night falls. Shades walk the surface. Place torches."); }
  S.shake = Math.max(0, S.shake - dt * 26);
  updatePlayer(dt);
  updateMobs(dt);
  updateShots(dt);
  updateDrops(dt);
  updateParts(dt);
  updateAmbient(dt, false);
  updateRings(dt);
  spawnTick(dt);
  updateCamera(dt);

  if (S.player) {
    const p = S.player;
    if (p.hp > p.hpChip) p.hpChip = p.hp;
    else p.hpChip = Math.max(p.hp, p.hpChip - dt * 28);
    document.body.classList.toggle("lowhp", p.hp / p.maxHp < 0.3 && S.mode === "play");
  }

  S.hudT -= dt;
  if (S.hudT <= 0) { S.hudT = 0.2; refreshHud(); }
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

  const inWater = overlapsTile(p, T.WATER);
  const inLava = overlapsTile(p, T.LAVA);

  let mx = 0;
  if (S.keys.a || S.keys.arrowleft) mx--;
  if (S.keys.d || S.keys.arrowright) mx++;
  if (S.joy.active) mx += S.joy.x;
  mx = clamp(mx, -1, 1);
  if (Math.abs(mx) > 0.12) p.face = sign(mx);

  const targetV = mx * MOVE * (inWater ? 0.62 : 1);
  const accel = p.onGround ? 1700 : 950;
  p.vx += clamp(targetV - p.vx, -accel * dt, accel * dt);
  if (Math.abs(mx) < 0.05) p.vx *= Math.pow(inWater ? 0.02 : 0.0004, dt);

  const cx = txOf(p.x), cy = tyOf(p.y + 4);
  const ladder = TILES[w.get(cx, cy)].climb || TILES[w.get(cx, cy - 1)].climb;
  const up = S.keys.w || S.keys.arrowup || (S.joy.active && S.joy.y < -0.35) || S.touchJump || S.keys[" "];
  const down = S.keys.s || S.keys.arrowdown || (S.joy.active && S.joy.y > 0.35);
  if (ladder) {
    p.vy = up ? -110 : down ? 120 : Math.min(p.vy, 20);
  } else if (inWater) {
    p.vy += GRAV * 0.16 * dt;
    p.vy = Math.min(p.vy, 64);
    if (up) { p.vy = Math.max(p.vy - 900 * dt, -150); p.jumpBuf = 0; }
    p.vy *= Math.pow(0.22, dt);
  } else {
    p.vy += GRAV * dt;
    if (p.jumpBuf > 0 && (p.onGround || p.coyote > 0)) {
      p.vy = -JUMP; p.onGround = false; p.coyote = 0; p.jumpBuf = 0; sfx("jump");
      burst(p.x, p.y + 12, "#cfe8dc", 5, 40, 0.3);
    }
  }
  if (!ladder && down && p.onGround) { /* drop through? no platforms */ }
  p.vy = Math.min(p.vy, 900);

  const fallV = p.vy;
  moveBodyX(p, p.vx * dt, true);
  p.onGround = false;
  moveBodyY(p, p.vy * dt);
  if (p.onGround) p.walkT += Math.abs(p.vx) * dt;

  if (inWater && !p.wasInWater) {
    burst(p.x, p.y + 10, "#8fd8ff", 12, 90, 0.55, "splash");
    sfx("jump"); S.shake = Math.max(S.shake, 1.6);
  }
  if (p.onGround && !p.wasOnGround && fallV > 320) {
    burst(p.x, p.y + 13, "#b8a27a", 8, 46, 0.5, "dust");
    S.shake = Math.max(S.shake, 2);
  }
  p.wasInWater = inWater;
  p.wasOnGround = p.onGround;

  if (p.onGround && Math.abs(p.vx) > 45 && !inWater) {
    S.footT -= dt;
    if (S.footT <= 0) { S.footT = 0.17; burst(p.x, p.y + 13, "#b8a27a", 2, 18, 0.35, "dust"); }
  }
  if (inWater) {
    S.bubbleT -= dt;
    if (S.bubbleT <= 0) {
      S.bubbleT = 0.2;
      S.ambient.push({ kind: "bubble", x: p.x + (Math.random() - 0.5) * 10, y: p.y + 8, vx: (Math.random() - 0.5) * 8, vy: -24, life: 1.1, max: 1.1, size: 1 + Math.random() * 1.6, seed: Math.random() * 6 });
    }
  }
  if (inLava) { if (Math.random() < dt * 8) S.ambient.push({ kind: "ember", x: p.x + (Math.random() - 0.5) * 10, y: p.y + 8, vx: (Math.random() - 0.5) * 10, vy: -30, life: 0.6, max: 0.6, size: 1.5, seed: Math.random() * 6 }); }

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
  if (item && item.kind === "sword") { S.mine = null; attackSword(item); return; }
  if (item && item.kind === "bow") { S.mine = null; fireBow(item); return; }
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
  if (S.mine.snd <= 0) { S.mine.snd = 0.16; sfx("dig"); S.player.swing = Math.max(S.player.swing, 0.7); }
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
    startBossIntro();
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
  if (it.tile === T.TORCH) S.flags.torch = true;
  if (it.tile === T.BENCH) S.flags.bench = true;
  stack.n--;
  if (stack.n <= 0) S.player.inv[S.player.sel] = null;
  S.placeCd = 0.2;
  sfx("place");
  burst(tx * TS + 8, (ty + 1) * TS - 2, "#cfe8dc", 4, 30, 0.25);
  refreshHotbar();
  updateObjective(false);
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
    burst(m.x, m.y, "#ffd2a8", crit ? 9 : 5, 90, 0.35, "spark");
    S.rings.push({ x: m.x, y: m.y, r: 4, max: crit ? 30 : 22, life: 0.28, color: crit ? "#ffe08a" : "#ffd2a8" });
    S.hitStop = Math.max(S.hitStop, crit ? 0.06 : 0.04);
    S.shake = Math.max(S.shake, crit ? 5 : 2.5);
    hitAny = true;
    if (m.hp <= 0) killMob(m);
  }
  if (!hitAny) burst(S.aim.x, S.aim.y, "#a9c9d8", 2, 40, 0.2);
}

function fireBow(item) {
  const p = S.player;
  if (p.atkCd > 0) return;
  if (countItem("arrow") <= 0) {
    if (!S.warnT || S.time - S.warnT > 1.4) {
      S.warnT = S.time;
      toast("No arrows. Craft some from wood and stone.");
      sfx("deny");
    }
    return;
  }
  const cd = item.tier >= 4 ? 0.42 : item.tier >= 3 ? 0.52 : 0.62;
  p.atkCd = cd; p.swing = 1;
  consumeItem("arrow", 1);
  const a = Math.atan2(S.aim.y - (p.y - 4), S.aim.x - p.x);
  const speed = item.tier >= 4 ? 500 : 440;
  shoot(p.x + Math.cos(a) * 10, p.y - 4 + Math.sin(a) * 10, Math.cos(a) * speed, Math.sin(a) * speed, item.dmg, "arrow", "player");
  S.rings.push({ x: p.x + Math.cos(a) * 16, y: p.y - 4 + Math.sin(a) * 16, r: 3, max: 14, life: 0.2, color: "#ffe2a8" });
}

function hitMobByShot(m, s) {
  const crit = Math.random() < 0.08;
  const dmg = Math.max(1, Math.round(s.dmg * (0.9 + Math.random() * 0.2) * (crit ? 1.6 : 1)));
  m.hp -= dmg; m.hitT = 0.18;
  const dir = sign(s.vx || 1);
  m.vx += dir * (crit ? 140 : 90); m.vy -= 45;
  addNum(m.x, m.y - m.h / 2 - 4, String(dmg), crit ? "#ffe08a" : "#ffffff");
  burst(m.x, m.y, "#ffd2a8", crit ? 9 : 5, 90, 0.35, "spark");
  S.rings.push({ x: m.x, y: m.y, r: 4, max: crit ? 28 : 20, life: 0.28, color: crit ? "#ffe08a" : "#ffd2a8" });
  S.hitStop = Math.max(S.hitStop, crit ? 0.05 : 0.03);
  S.shake = Math.max(S.shake, crit ? 4 : 2);
  sfx("hit");
  if (m.hp <= 0) killMob(m);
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
  if (type === "golem") Object.assign(base, { w: 26, h: 30, hp: 130, maxHp: 130, dmg: 16, speed: 30, slamT: 2.4 });
  if (type === "warden") Object.assign(base, { w: 54, h: 52, hp: 1500, maxHp: 1500, dmg: 18, speed: 44, boss: true, phase: 1, volley: 0, tele: 0 });
  return base;
}

function updateMobs(dt) {
  const p = S.player;
  for (const m of S.mobs) {
    if (m.dead) continue;
    m.hitT = Math.max(0, m.hitT - dt);
    m.touchCd = Math.max(0, m.touchCd - dt);
    if (m.tele > 0) m.tele = Math.max(0, m.tele - dt);
    if (m.type === "warden") checkWardenPhase(m);
    const dx = p.x - m.x, dy = p.y - m.y;
    const dist = Math.hypot(dx, dy);
    if (dist > 70 * TS) {
      // The Warden waits in its chamber. Weak mobs are culled when far away.
      if (m.boss) { m.vx = 0; continue; }
      m.dead = true; m.gone = true; continue;
    }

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
      } else if (m.type === "golem") {
        m.vx = dist < 260 ? sign(dx) * m.speed : 0;
        m.slamT -= dt;
        if (m.slamT <= 0 && m.onGround && dist < 110) {
          m.slamT = 3.2;
          m.vy = -250; m.vx = sign(dx) * 70; m.slam = true;
        }
      } else if (m.type === "warden") {
        m.vx = sign(dx) * m.speed;
        m.jumpT -= dt;
        if (m.jumpT <= 0 && m.onGround) {
          m.jumpT = m.phase === 3 ? 2.0 : m.phase === 2 ? 2.6 : 3.2;
          m.vy = m.phase === 3 ? -480 : -430;
          m.vx = sign(dx) * (m.phase === 3 ? 160 : m.phase === 2 ? 140 : 110);
          m.slam = m.phase >= 2;
        }
        m.shootT -= dt;
        if (m.shootT <= 0.5 && m.tele <= 0) m.tele = 0.5;
        if (m.shootT <= 0) {
          m.tele = 0;
          const ox = m.x, oy = m.y - 14;
          const a = Math.atan2(dy - 20, dx);
          if (m.phase === 1) {
            m.shootT = 2.5;
            for (const off of [-0.26, 0, 0.26]) shoot(ox, oy, Math.cos(a + off) * 220, Math.sin(a + off) * 220, 12, "rock");
          } else if (m.phase === 2) {
            m.shootT = 2.2;
            for (const off of [-0.42, -0.21, 0, 0.21, 0.42]) shoot(ox, oy, Math.cos(a + off) * 230, Math.sin(a + off) * 230, 12, "rock");
          } else {
            m.shootT = 1.7;
            m.volley = (m.volley || 0) + 1;
            if (m.volley % 2 === 0) {
              for (let i = 0; i < 9; i++) {
                const ang = (i / 9) * Math.PI * 2 + S.time;
                shoot(ox, oy, Math.cos(ang) * 190, Math.sin(ang) * 190, 11, "rock");
              }
            } else {
              for (const off of [-0.36, -0.18, 0, 0.18, 0.36]) shoot(ox, oy, Math.cos(a + off) * 250, Math.sin(a + off) * 250, 12, "rock");
            }
          }
          sfx("hit");
        }
      }
      m.blockedX = false;
      const beforeX = m.x;
      moveBodyX(m, m.vx * dt, true);
      if (Math.abs(m.x - beforeX) < 0.1 && m.vx !== 0) m.blockedX = true;
      const falling = m.vy;
      m.onGround = false;
      moveBodyY(m, m.vy * dt);
      if (m.type === "warden" && m.slam && m.onGround && falling > 120) { m.slam = false; wardenSlam(m); }
      if (m.type === "golem" && m.slam && m.onGround && falling > 100) { m.slam = false; golemSlam(m); }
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

function checkWardenPhase(m) {
  const ratio = m.hp / m.maxHp;
  const want = ratio <= 0.33 ? 3 : ratio <= 0.66 ? 2 : 1;
  if (want <= (m.phase || 1)) return;
  m.phase = want;
  m.speed = want === 3 ? 68 : 56;
  m.shootT = Math.min(m.shootT, 0.9);
  S.shake = Math.max(S.shake, want === 3 ? 10 : 8);
  S.rings.push({ x: m.x, y: m.y, r: 10, max: 90, life: 0.28, color: "#c98cff" });
  burst(m.x, m.y, want === 3 ? "#ff7a9a" : "#c98cff", 26, 150, 0.7, "spark");
  sfx("boss");
  const bar = $("bossBar");
  bar.classList.remove("p2", "p3");
  bar.classList.add(want === 3 ? "p3" : "p2");
  $("bossName").textContent = want === 3 ? "The Stone Warden Rages" : "The Stone Warden Wakes";
  if (want === 2) {
    toast("The Warden wakes. It calls the dark.");
    showBossCard("PHASE II", "THE WARDEN WAKES", "It calls the dark", "phase", 1.5);
    spawnAdds(m, "shade", 2);
  } else {
    toast("The Warden rages. End it!");
    showBossCard("PHASE III", "THE WARDEN RAGES", "End it now", "rage", 1.5);
    spawnAdds(m, "bat", 2);
  }
}

function spawnAdds(m, type, n) {
  for (let i = 0; i < n; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const x = m.x + side * (44 + i * 12);
    const y = m.y - (type === "bat" ? 34 : 24);
    S.mobs.push(makeMob(type, x, y));
    burst(x, y, "#b47cff", 10, 80, 0.5, "spark");
  }
}

function wardenSlam(m) {
  const y = m.y + m.h / 2 - 8;
  S.shake = Math.max(S.shake, 8);
  S.rings.push({ x: m.x, y: m.y + m.h / 2 - 2, r: 8, max: 54, life: 0.28, color: "#d8a8ff" });
  burst(m.x, m.y + m.h / 2 - 2, "#c9b8a8", 16, 120, 0.5, "dust");
  sfx("slam");
  const speed = m.phase === 3 ? 250 : 220;
  const dmg = m.phase === 3 ? 15 : 13;
  for (const dir of [-1, 1]) {
    S.shots.push({ x: m.x + dir * 20, y, vx: dir * speed, vy: 0, dmg, type: "shock", life: 1.6, r: 7, owner: "enemy" });
  }
}

function golemSlam(m) {
  const y = m.y + m.h / 2 - 6;
  S.shake = Math.max(S.shake, 7);
  S.rings.push({ x: m.x, y: m.y + m.h / 2 - 2, r: 8, max: 46, life: 0.28, color: "#ffb054" });
  burst(m.x, m.y + m.h / 2 - 2, "#c9b8a8", 14, 110, 0.5, "dust");
  sfx("slam");
  for (const dir of [-1, 1]) {
    S.shots.push({ x: m.x + dir * 12, y, vx: dir * 190, vy: 0, dmg: 12, type: "shock", life: 1.1, r: 6, owner: "enemy" });
  }
}

function killMob(m) {
  m.dead = true; m.hitT = 0.2;
  burst(m.x, m.y, "#ffd2a8", 14, 110, 0.55);
  burst(m.x, m.y, "#8a8f9c", 8, 60, 0.6, "smoke");
  sfx("break");
  if (m.type === "warden") {
    S.bossDead = true;
    S.boss = null;
    $("bossBar").classList.remove("p2", "p3");
    $("bossBar").classList.add("hidden");
    spawnDrop("wardenCore", 1, m.x, m.y);
    spawnDrop("heart", 2, m.x - 14, m.y);
    spawnDrop("crystal", 12, m.x + 12, m.y);
    spawnDrop("goldOre", 10, m.x, m.y + 8);
    setTimeout(() => {
      if (S.mode === "play" || S.mode === "win") {
        S.mode = "win";
        $("winScreen").classList.remove("hidden");
        $("touch").classList.add("hidden");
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
    skeleton: [["ironOre", 1, 0.5], ["goldOre", 1, 0.1], ["arrow", 4, 0.45]],
    golem: [["stone", 4, 1], ["ironOre", 2, 0.7], ["goldOre", 1, 0.25], ["potion", 1, 0.2]]
  }[m.type] || [];
  for (const [id, n, c] of rolls) if (Math.random() < c) spawnDrop(id, n, m.x + (Math.random() - 0.5) * 10, m.y);
}

function spawnBoss() {
  const room = S.world.bossRoom;
  const m = makeMob("warden", (room.x + 0.5) * TS, (room.y + 5) * TS);
  S.mobs.push(m); S.boss = m;
  const bar = $("bossBar");
  bar.classList.remove("p2", "p3", "hidden");
  $("bossFill").style.width = "100%";
  $("bossName").textContent = "The Stone Warden";
}

function shoot(x, y, vx, vy, dmg, type, owner = "enemy") {
  S.shots.push({
    x, y, vx, vy, dmg, type, owner,
    life: type === "arrow" ? 1.3 : 4,
    r: type === "rock" ? 5 : type === "shock" ? 7 : 3
  });
  if (type === "arrow") sfx("bow"); else sfx("place");
}
function updateShots(dt) {
  const p = S.player;
  for (const s of S.shots) {
    s.life -= dt;
    const grav = s.type === "rock" ? 300 : s.type === "arrow" ? 220 : 0;
    const steps = s.owner === "player" ? 3 : 1;
    for (let k = 0; k < steps && !s.dead; k++) {
      const h = dt / steps;
      s.vy += grav * h;
      s.x += s.vx * h; s.y += s.vy * h;
      if (S.world.solid(txOf(s.x), tyOf(s.y))) {
        s.dead = true;
        if (s.type === "arrow" && Math.random() < 0.35) spawnDrop("arrow", 1, s.x - s.vx * 0.02, s.y);
        burst(s.x, s.y, s.type === "shock" ? "#c98cff" : "#b9a08a", s.type === "arrow" ? 2 : 6, 60, 0.3);
        break;
      }
      if (s.owner === "player") {
        for (const m of S.mobs) {
          if (m.dead) continue;
          const mb = bodyBox(m);
          if (s.x > mb.l && s.x < mb.r && s.y > mb.t && s.y < mb.b) {
            hitMobByShot(m, s); s.dead = true; break;
          }
        }
        continue;
      }
      const pb = bodyBox(p);
      if (s.x > pb.l && s.x < pb.r && s.y > pb.t && s.y < pb.b) {
        s.dead = true; hurt(s.dmg);
      }
    }
    if (s.life <= 0) s.dead = true;
  }
  S.shots = S.shots.filter((s) => !s.dead);
}

function spawnTick(dt) {
  if (S.boss && !S.bossDead) return;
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
    else { const r = Math.random(); type = r < 0.3 ? "golem" : r < 0.65 ? "skeleton" : "bat"; }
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
function burst(x, y, color, n, spd, life, kind) {
  const k = kind || "chip";
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, s = Math.random() * spd;
    S.parts.push({
      kind: k, x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - spd * 0.2,
      g: k === "smoke" ? -30 : k === "splash" ? 340 : k === "dust" ? 40 : 260,
      life: life * (0.6 + Math.random() * 0.6), max: life,
      size: (k === "dust" ? 2 : 1) + Math.random() * (k === "dust" ? 3 : 2.4), color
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

/* ---------------- ambient life ---------------- */
function pushAmbient(a) {
  const cap = S.mode === "title" ? 70 : 170;
  if (S.ambient.length >= cap) return;
  a.max = a.max || a.life;
  a.seed = a.seed === undefined ? Math.random() * 6.28 : a.seed;
  a.front = a.front !== undefined ? a.front : Math.random() < 0.5;
  S.ambient.push(a);
}
function isUnderground() {
  if (!S.world) return false;
  const px = S.player ? txOf(S.player.x) : S.world.spawn.x;
  const py = S.player ? tyOf(S.player.y) : S.world.spawn.y;
  return py > S.world.surface[clamp(px, 0, W - 1)] + 4;
}
function visibleBox() {
  return { l: S.cam.x, r: S.cam.x + viewW(), t: S.cam.y, b: S.cam.y + viewH() };
}
function spawnLeaf() {
  if (!S.world) return;
  const v = visibleBox();
  for (let tries = 0; tries < 7; tries++) {
    const tx = txOf(v.l + Math.random() * (v.r - v.l));
    if (tx < 2 || tx >= W - 2) continue;
    const s = S.world.surface[tx];
    for (let dy = 1; dy < 9; dy++) {
      const ty = s - dy;
      if (S.world.get(tx, ty) === T.LEAVES) {
        pushAmbient({ kind: "leaf", x: (tx + Math.random()) * TS, y: (ty + Math.random()) * TS, vx: (Math.random() - 0.5) * 14, vy: 10 + Math.random() * 12, rot: Math.random() * 6.28, spin: (Math.random() - 0.5) * 4, size: 1.6 + Math.random() * 1.6, color: Math.random() < 0.5 ? "#6db45a" : Math.random() < 0.5 ? "#c9a94e" : "#4f9448", life: 5 + Math.random() * 4, front: Math.random() < 0.35 });
        return;
      }
    }
  }
}
function spawnDust() {
  if (!S.world) return;
  const v = visibleBox();
  for (let tries = 0; tries < 5; tries++) {
    const x = v.l + Math.random() * (v.r - v.l), y = v.t + Math.random() * (v.b - v.t);
    const tx = txOf(x), ty = tyOf(y);
    if (tx < 0 || tx >= W || ty < 0 || ty >= H) continue;
    if (ty <= S.world.surface[tx] + 1) continue;
    if (S.world.get(tx, ty) !== T.AIR) continue;
    pushAmbient({ kind: "dust", x, y, vx: (Math.random() - 0.5) * 5, vy: -2 - Math.random() * 4, size: 0.7 + Math.random() * 1.2, color: Math.random() < 0.5 ? "#9fb6c8" : "#d8c8a8", life: 3 + Math.random() * 4, front: false });
    return;
  }
}
function spawnSmoke() {
  if (!S.world) return;
  const v = visibleBox();
  const lights = [];
  for (const l of S.world.lights.values()) {
    const id = S.world.get(l.x, l.y);
    if (id !== T.TORCH && id !== T.FURNACE && id !== T.CAMPFIRE) continue;
    const x = (l.x + 0.5) * TS, y = (l.y + 0.5) * TS;
    if (x > v.l - 60 && x < v.r + 60 && y > v.t - 60 && y < v.b + 60) lights.push({ x, y, id });
  }
  if (!lights.length) return;
  const l = lights[(Math.random() * lights.length) | 0];
  pushAmbient({ kind: "smoke", x: l.x + (Math.random() - 0.5) * 5, y: l.y - 4, vx: 0, vy: 10 + Math.random() * 8, size: 1.6 + Math.random() * 2, color: l.id === T.FURNACE ? "#b8a898" : l.id === T.CAMPFIRE ? "#c8b8a8" : "#a8b8c4", life: 1.6 + Math.random() * 1.4, front: true });
}
function spawnSpore() {
  if (!S.world) return;
  const v = visibleBox();
  const caps = [];
  for (const l of S.world.lights.values()) {
    if (S.world.get(l.x, l.y) !== T.GLOWSHROOM) continue;
    const x = (l.x + 0.5) * TS, y = (l.y + 0.5) * TS;
    if (x > v.l - 50 && x < v.r + 50 && y > v.t - 50 && y < v.b + 50) caps.push({ x, y });
  }
  if (!caps.length) return;
  const c = caps[(Math.random() * caps.length) | 0];
  pushAmbient({ kind: "spore", x: c.x + (Math.random() - 0.5) * 8, y: c.y - 4, vx: (Math.random() - 0.5) * 6, vy: -6 - Math.random() * 8, size: 0.9 + Math.random() * 1.1, color: "#8ff0dc", life: 2 + Math.random() * 2, front: true });
}
function spawnCrystalSparkle() {
  if (!S.world) return;
  const v = visibleBox();
  const cr = [];
  for (const l of S.world.lights.values()) {
    if (S.world.get(l.x, l.y) !== T.CRYSTAL) continue;
    const x = (l.x + 0.5) * TS, y = (l.y + 0.5) * TS;
    if (x > v.l - 50 && x < v.r + 50 && y > v.t - 50 && y < v.b + 50) cr.push({ x, y });
  }
  if (!cr.length) return;
  const c = cr[(Math.random() * cr.length) | 0];
  pushAmbient({ kind: "spark", x: c.x + (Math.random() - 0.5) * 12, y: c.y + (Math.random() - 0.5) * 12, vx: (Math.random() - 0.5) * 8, vy: -4 - Math.random() * 6, size: 1 + Math.random() * 1.2, color: "#b8f6ff", life: 0.8 + Math.random() * 0.8, front: true });
}
function spawnEmber() {
  if (!S.world) return;
  const v = visibleBox();
  const lava = [];
  for (const l of S.world.lights.values()) {
    if (S.world.get(l.x, l.y) !== T.LAVA) continue;
    const x = (l.x + 0.5) * TS, y = (l.y + 0.5) * TS;
    if (x > v.l - 40 && x < v.r + 40 && y > v.t - 40 && y < v.b + 40) lava.push({ x, y });
  }
  if (!lava.length) return;
  const l = lava[(Math.random() * lava.length) | 0];
  pushAmbient({ kind: "ember", x: l.x + (Math.random() - 0.5) * 14, y: l.y, vx: (Math.random() - 0.5) * 10, vy: 24 + Math.random() * 26, size: 1 + Math.random() * 1.6, color: Math.random() < 0.5 ? "#ffb054" : "#ff6a2a", life: 1.2 + Math.random() * 1.2, front: true });
}
function spawnFirefly() {
  if (!S.world) return;
  const base = S.player ? txOf(S.player.x) : S.world.spawn.x;
  const tx = clamp(base + Math.round((Math.random() - 0.5) * 36), 2, W - 3);
  const s = S.world.surface[tx];
  if (S.world.get(tx, s) !== T.GRASS) return;
  pushAmbient({ kind: "firefly", x: (tx + Math.random()) * TS, y: (s - 1 - Math.random() * 3) * TS, vx: (Math.random() - 0.5) * 6, vy: (Math.random() - 0.5) * 4, size: 1.1 + Math.random() * 1.1, color: "#d8ff9a", life: 4 + Math.random() * 4, front: true });
}
function spawnBubble() {
  if (!S.world) return;
  const v = visibleBox();
  for (let tries = 0; tries < 6; tries++) {
    const tx = txOf(v.l + Math.random() * (v.r - v.l)), ty = tyOf(v.t + Math.random() * (v.b - v.t));
    if (tx < 0 || tx >= W || ty < 0 || ty >= H) continue;
    if (S.world.get(tx, ty) !== T.WATER) continue;
    pushAmbient({ kind: "bubble", x: (tx + Math.random()) * TS, y: (ty + Math.random()) * TS, vx: (Math.random() - 0.5) * 6, vy: 12 + Math.random() * 14, size: 0.8 + Math.random() * 1.6, color: "#9fe6ff", life: 1 + Math.random() * 1.4, front: true });
    return;
  }
}
function updateAmbient(dt, title) {
  if (!S.world) return;
  S.ambT -= dt;
  if (S.ambT <= 0) {
    S.ambT = title ? 0.08 : 0.11;
    const r = Math.random();
    if (r < 0.26) spawnLeaf();
    else if (r < 0.42 && (title || isUnderground())) spawnDust();
    else if (r < 0.58) spawnSmoke();
    else if (r < 0.68) spawnEmber();
    else if (r < 0.78 && isNight()) spawnFirefly();
    else if (r < 0.88) spawnSpore();
    else if (r < 0.94) spawnCrystalSparkle();
    else spawnBubble();
  }
  for (const a of S.ambient) {
    a.life -= dt;
    if (a.kind === "leaf") {
      a.x += (a.vx + Math.sin(S.time * 1.7 + a.seed) * 12) * dt;
      a.y += a.vy * dt; a.vy = Math.min(a.vy + 7 * dt, 28); a.rot += a.spin * dt;
    } else if (a.kind === "dust") {
      a.x += a.vx * dt + Math.sin(S.time * 0.7 + a.seed) * 3 * dt;
      a.y += a.vy * dt;
    } else if (a.kind === "smoke") {
      a.y -= a.vy * dt; a.x += Math.sin(S.time * 1.2 + a.seed) * 5 * dt; a.size += dt * 4;
    } else if (a.kind === "ember") {
      a.y -= a.vy * dt; a.x += Math.sin(S.time * 3 + a.seed) * 8 * dt;
    } else if (a.kind === "firefly") {
      a.x += Math.sin(S.time * 0.9 + a.seed) * 9 * dt;
      a.y += Math.cos(S.time * 0.7 + a.seed) * 6 * dt;
    } else if (a.kind === "bubble") {
      a.y -= a.vy * dt; a.x += Math.sin(S.time * 2 + a.seed) * 3 * dt;
    } else if (a.kind === "spore" || a.kind === "spark") {
      a.x += a.vx * dt + Math.sin(S.time * 1.6 + a.seed) * 4 * dt;
      a.y += a.vy * dt;
    } else if (a.kind === "splash") {
      a.x += a.vx * dt; a.y += a.vy * dt; a.vy += 320 * dt;
    }
  }
  const v = visibleBox();
  S.ambient = S.ambient.filter((a) => a.life > 0 && a.x > v.l - 160 && a.x < v.r + 160 && a.y > v.t - 160 && a.y < v.b + 220);
}
function updateRings(dt) {
  for (const r of S.rings) { r.life -= dt; r.r += (r.max - r.r) * Math.min(1, dt * 9); }
  S.rings = S.rings.filter((r) => r.life > 0);
}
function drawAmbient(front) {
  for (const a of S.ambient) {
    if (!!a.front !== !!front) continue;
    const alpha = clamp(a.life / a.max, 0, 1);
    ctx.save();
    ctx.globalAlpha = alpha * (a.kind === "dust" ? 0.5 : a.kind === "smoke" ? 0.22 : 1);
    if (a.kind === "leaf") {
      ctx.translate(a.x, a.y); ctx.rotate(a.rot);
      ctx.fillStyle = a.color; ctx.beginPath(); ctx.ellipse(0, 0, a.size * 1.6, a.size * 0.7, 0, 0, 7); ctx.fill();
      ctx.strokeStyle = "rgba(20,40,20,.35)"; ctx.lineWidth = 0.5; ctx.stroke();
    } else if (a.kind === "dust") {
      ctx.fillStyle = a.color; ctx.fillRect(a.x, a.y, a.size, a.size);
    } else if (a.kind === "smoke") {
      const g = ctx.createRadialGradient(a.x, a.y, 1, a.x, a.y, a.size * 3);
      g.addColorStop(0, a.color); g.addColorStop(1, "rgba(120,130,140,0)");
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(a.x, a.y, a.size * 3, 0, 7); ctx.fill();
    } else if (a.kind === "ember" || a.kind === "firefly" || a.kind === "spore" || a.kind === "spark") {
      ctx.shadowColor = a.color; ctx.shadowBlur = a.kind === "firefly" || a.kind === "spore" ? 8 : 5;
      ctx.fillStyle = a.color; ctx.beginPath(); ctx.arc(a.x, a.y, a.size, 0, 7); ctx.fill();
      ctx.shadowBlur = 0;
    } else if (a.kind === "bubble") {
      ctx.strokeStyle = a.color; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.arc(a.x, a.y, a.size, 0, 7); ctx.stroke();
    } else if (a.kind === "splash") {
      ctx.fillStyle = a.color; ctx.beginPath(); ctx.arc(a.x, a.y, a.size, 0, 7); ctx.fill();
    }
    ctx.restore();
  }
}
function drawRings() {
  for (const r of S.rings) {
    ctx.save(); ctx.globalAlpha = clamp(r.life / 0.28, 0, 1);
    ctx.strokeStyle = r.color; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(r.x, r.y, r.r, 0, 7); ctx.stroke();
    ctx.restore();
  }
}

/* ---------------- camera ---------------- */
function viewW() { return canvas.width / S.zoom; }
function viewH() { return canvas.height / S.zoom; }

function updateCamera(dt) {
  const p = S.player;
  const leadX = clamp(p.vx * 0.33, -74, 74) + clamp((S.aim.x - p.x) * 0.1, -46, 46);
  const leadY = clamp(p.vy * 0.1, -34, 34);
  const tx = p.x + leadX - viewW() / 2;
  const ty = p.y + leadY - viewH() * 0.55;
  const k = 1 - Math.pow(0.0016, dt);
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
  const w = S.world;
  const campX = (w.spawn.x + 0.5) * TS, campY = w.spawn.y * TS;
  const narrow = innerWidth < 760;
  const t = S.titleT;
  const tx = campX - viewW() * (narrow ? 0.5 : 0.6) + Math.sin(t * 0.07) * (narrow ? 22 : 78);
  const ty = campY - viewH() * (narrow ? 0.36 : 0.56) + Math.sin(t * 0.05) * 8;
  S.cam.x = clamp(tx, 0, W * TS - viewW());
  S.cam.y = clamp(ty, 0, H * TS - viewH());
}

/* ---------------- damage ---------------- */
function hurt(dmg) {
  const p = S.player;
  if (!p || p.invuln > 0 || S.mode !== "play") return;
  p.hp -= dmg;
  p.hpChip = Math.max(p.hpChip, p.hp + dmg);
  p.hurtT = 0.4; p.invuln = 0.9; p.regenT = 0;
  S.shake = Math.max(S.shake, 6);
  S.hitStop = Math.max(S.hitStop, 0.03);
  S.rings.push({ x: p.x, y: p.y, r: 5, max: 28, life: 0.3, color: "#ff6a5a" });
  burst(p.x, p.y, "#ff6a5a", 9, 70, 0.45, "spark");
  sfx("hurt");
  const f = $("hurtFlash");
  f.classList.add("on");
  setTimeout(() => f.classList.remove("on"), 120);
  if (p.hp <= 0) {
    p.hp = 0;
    S.mode = "dead";
    dieText();
    $("deadScreen").classList.remove("hidden");
    $("touch").classList.add("hidden");
    $("bossBar").classList.add("hidden");
    saveGame();
  }
}

function respawn() {
  const p = S.player;
  p.hp = p.maxHp; p.hpChip = p.maxHp;
  p.x = (S.world.spawn.x + 0.5) * TS;
  p.y = S.world.spawn.y * TS - 14;
  p.vx = 0; p.vy = 0; p.invuln = 2.5; p.wasInWater = false; p.wasOnGround = true;
  S.mobs = S.mobs.filter((m) => Math.hypot(m.x - p.x, m.y - p.y) > 20 * TS && !m.boss);
  S.mode = "play";
  $("deadScreen").classList.add("hidden");
  $("winScreen").classList.add("hidden");
  $("touch").classList.toggle("hidden", !S.touch);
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
  const rawDt = (ts - S.last) / 1000;
  const dt = Math.min(0.05, rawDt);
  S.last = ts;
  update(dt);
  draw();
  // Adaptive render scale: software canvas compositing is fill-bound at 1280x720,
  // so drop the internal resolution a step when frames run slow. Real GPUs stay at 1.
  if (!FORCE_RES && !document.hidden && rawDt > 0 && rawDt < 0.25) {
    S.perf.t += rawDt; S.perf.n++;
    if (S.perf.n >= 80) {
      const fps = S.perf.n / S.perf.t;
      S.perf.t = 0; S.perf.n = 0;
      if (fps < 52 && S.renderScale > 0.72) {
        S.renderScale = Math.max(0.7, S.renderScale - 0.25);
        resize();
      }
    }
  }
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

  // backdrop: sky above ground, cave parallax when the player is underground
  const focusX = S.player ? S.player.x : (S.world.spawn.x + 0.5) * TS;
  const focusY = S.player ? S.player.y : S.world.spawn.y * TS;
  const focusTx = clamp(txOf(focusX), 0, W - 1);
  const under = tyOf(focusY) > S.world.surface[focusTx] + 3;
  if (under) S.art.caveBackdrop(ctx, cw, ch, S.time, cx, cy, tyOf(focusY) - S.world.surface[focusTx]);
  else S.art.sky(ctx, cw, ch, day, S.time, cx);

  ctx.save();
  ctx.scale(zoom, zoom);
  ctx.translate(-cx, -cy);
  drawWorld(cx, cy);
  if (S.mode === "play" && S.player && !S.cine) drawPlaceGhost();
  drawAmbient(false);
  if (S.mode !== "title") {
    drawDrops();
    drawMobs();
    if (S.player) {
      S.art.player(ctx, S.player, S.time);
      const hi = heldItem();
      if (S.player.swing > 0 && hi && hi.kind === "sword") drawSlash();
    }
    drawShots();
    drawAmbient(true);
    drawParticles();
    drawRings();
    drawNums();
    if (S.touch && S.mode === "play" && !S.cine) drawReticle();
  } else {
    drawTitleActors();
    drawAmbient(true);
  }
  ctx.restore();

  if (FX) {
    drawLighting(cw, ch, cx, cy, day);
    drawGlows(cw, ch, cx, cy);
  }
}

function drawTitleActors() {
  const w = S.world, t = S.titleT;
  const campX = (w.spawn.x + 0.5) * TS;
  const groundAt = (px) => w.surface[clamp(txOf(px), 0, W - 1)] * TS;
  // explorer idling by the fire
  const px = campX + 15;
  const fakeP = { x: px, y: groundAt(px) - 14, face: -1, vx: 0, vy: 0, onGround: true, swing: 0, invuln: 0, hurtT: 0, walkT: 0, sel: 0, inv: [{ id: "pickStone", n: 1 }] };
  S.art.player(ctx, fakeP, t);
  // a slime hopping past
  const sx = campX + 44 + Math.sin(t * 0.42) * 10;
  const hop = Math.abs(Math.sin(t * 1.9));
  const sl = { type: "slime", x: sx, y: groundAt(sx) - 7 - hop * 15, w: 18, h: 14, seed: 1.3, hitT: 0, hp: 1, maxHp: 1, dead: false, vy: hop > 0.5 ? -120 : 120 };
  S.art.mob(ctx, sl, t);
  // a crawler wandering on the other side
  const cx2 = campX - 66 + Math.sin(t * 0.3) * 8;
  const cr = { type: "crawler", x: cx2, y: groundAt(cx2) - 6, w: 18, h: 12, seed: 2.1, hitT: 0, hp: 1, maxHp: 1, dead: false, face: Math.cos(t * 0.3) > 0 ? 1 : -1 };
  S.art.mob(ctx, cr, t);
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
      const below = y > w.surface[x];
      if (below && (id === T.AIR || !def.solid)) ctx.drawImage(art.cave, x * TS, y * TS);
      if (id === T.AIR) continue;
      if (id === T.WATER) { drawWaterTile(x, y); continue; }
      const tex = art.tiles[id];
      if (tex && id !== T.VINE && id !== T.FLOWER) {
        const v = (x * 13 + y * 7) & 3;
        let ox = 0;
        if (id === T.TUFT) ox = Math.sin(S.time * 2.2 + x * 0.7) * 0.8;
        else if (id === T.LEAVES) ox = Math.sin(S.time * 1.5 + y * 0.6 + x * 0.3) * 0.5;
        ctx.drawImage(tex[v], x * TS + ox, y * TS);
      }
      if (id === T.LAVA) {
        const t = S.time;
        const a = 0.22 + Math.sin(t * 2 + x * 0.7) * 0.08;
        ctx.fillStyle = `rgba(255,190,90,${a.toFixed(3)})`;
        ctx.fillRect(x * TS, y * TS, TS, TS);
        ctx.strokeStyle = `rgba(255,240,170,${(0.24 + Math.sin(t * 3 + x + y) * 0.1).toFixed(3)})`;
        ctx.lineWidth = 1;
        ctx.beginPath();
        const wy = y * TS + 4 + Math.sin(t * 2.4 + x * 0.8) * 3;
        ctx.moveTo(x * TS + 1, wy); ctx.quadraticCurveTo(x * TS + 8, wy - 3, x * TS + 15, wy + 1);
        ctx.stroke();
        if (Math.sin(t * 1.7 + x * 2.1 + y) > 0.72) {
          ctx.fillStyle = "rgba(255,230,150,.65)";
          ctx.beginPath(); ctx.arc(x * TS + 4 + (x * 7 + y * 3) % 9, y * TS + 5 + (x + y) % 7, 1.3, 0, 7); ctx.fill();
        }
      }
      if (id === T.TORCH) art.torchFlame(ctx, x * TS, y * TS, S.time, x + y);
      if (id === T.CRYSTAL) art.crystalSpark(ctx, x * TS, y * TS, S.time, x * 3 + y);
      if (id === T.FURNACE) art.furnaceGlow(ctx, x * TS, y * TS, S.time, x);
      if (id === T.SEAL) art.sealPulse(ctx, x * TS, y * TS, S.time);
      if (id === T.CAMPFIRE) art.campfireFlame(ctx, x * TS, y * TS, S.time, x + y);
      if (id === T.GLOWSHROOM) art.glowshroomGlow(ctx, x * TS, y * TS, S.time, x * 2 + y);
      if (id === T.VINE) art.vine(ctx, x * TS, y * TS, S.time, x + y);
      if (id === T.FLOWER) art.flower(ctx, x * TS, y * TS, S.time, x + y);
      if (id === T.STALACTITE) art.stalactite(ctx, x * TS, y * TS, S.time, x + y);
    }
  }
  if (S.mine) {
    const st = Math.min(3, Math.ceil(S.mine.prog * 3));
    const px = S.mine.tx * TS, py = S.mine.ty * TS;
    S.art.crack(ctx, px, py, TS, st);
    const cx = px + 8, cy = py + 8;
    ctx.save();
    ctx.strokeStyle = "rgba(255,244,200,.9)"; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(cx, cy, 10, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * clamp(S.mine.prog, 0, 1)); ctx.stroke();
    ctx.strokeStyle = "rgba(20,30,40,.35)"; ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.arc(cx, cy, 10, 0, 7); ctx.stroke();
    ctx.restore();
  }
}

function drawWaterTile(x, y) {
  const w = S.world, t = S.time;
  const px = x * TS, py = y * TS;
  const top = w.get(x, y - 1) !== T.WATER;
  const g = ctx.createLinearGradient(0, py, 0, py + TS);
  g.addColorStop(0, top ? "rgba(108,206,226,.86)" : "rgba(46,126,166,.74)");
  g.addColorStop(1, "rgba(9,44,78,.88)");
  ctx.fillStyle = g; ctx.fillRect(px, py, TS, TS);
  ctx.strokeStyle = "rgba(180,240,255,.32)"; ctx.lineWidth = 1;
  for (let i = 0; i < 2; i++) {
    const yy = py + 4 + i * 6 + Math.sin(t * 1.8 + x * 0.8 + i) * 1.5;
    ctx.beginPath(); ctx.moveTo(px + 1, yy);
    ctx.quadraticCurveTo(px + 5, yy - 2, px + 9, yy);
    ctx.quadraticCurveTo(px + 13, yy + 2, px + 15, yy);
    ctx.stroke();
  }
  if (top) {
    ctx.strokeStyle = "rgba(232,255,255,.78)"; ctx.lineWidth = 1.4;
    ctx.beginPath();
    for (let i = 0; i <= TS; i += 2) {
      const yy = py + 2 + Math.sin((px + i) * 0.22 + t * 2.4) * 1.2;
      if (i === 0) ctx.moveTo(px + i, yy); else ctx.lineTo(px + i, yy);
    }
    ctx.stroke();
    ctx.fillStyle = "rgba(255,255,255,.5)";
    for (let i = 0; i < 3; i++) ctx.fillRect(px + 2 + ((x * 7 + i * 5) % 12), py + 1 + Math.sin(t * 2 + x + i) * 1, 2, 1);
  } else {
    ctx.fillStyle = "rgba(6,28,56,.16)"; ctx.fillRect(px, py, TS, TS);
  }
}

function drawSlash() {
  const p = S.player;
  if (!p || p.swing <= 0) return;
  const k = clamp(p.swing, 0, 1);
  ctx.save();
  ctx.translate(p.x, p.y - 3);
  ctx.scale(p.face, 1);
  ctx.rotate(-0.5 + (1 - k) * 1.6);
  ctx.strokeStyle = `rgba(255,246,214,${(0.75 * k).toFixed(3)})`;
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(0, 0, 23, -0.95, 0.95); ctx.stroke();
  ctx.strokeStyle = `rgba(159,230,208,${(0.4 * k).toFixed(3)})`;
  ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.arc(0, 0, 27, -0.8, 0.8); ctx.stroke();
  ctx.restore();
}

function drawPlaceGhost() {
  const stack = heldStack();
  if (!stack) return;
  const it = ITEMS[stack.id];
  if (!it || it.tile === undefined) return;
  if (Math.hypot(S.aim.x - S.player.x, S.aim.y - S.player.y) > REACH) return;
  const tx = txOf(S.aim.x), ty = tyOf(S.aim.y);
  if (S.world.get(tx, ty) !== T.AIR || !hasNeighbour(tx, ty)) return;
  const pb = bodyBox(S.player);
  if (!(pb.r < tx * TS || pb.l > (tx + 1) * TS || pb.b < ty * TS || pb.t > (ty + 1) * TS)) return;
  const tex = S.art.tiles[it.tile];
  ctx.save();
  ctx.globalAlpha = 0.32;
  if (tex) ctx.drawImage(tex[0], tx * TS, ty * TS);
  ctx.globalAlpha = 0.85;
  ctx.strokeStyle = "#9fe6d0"; ctx.lineWidth = 1.4;
  ctx.strokeRect(tx * TS + 1.5, ty * TS + 1.5, TS - 3, TS - 3);
  ctx.restore();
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
    } else if (s.type === "arrow") {
      ctx.rotate(Math.atan2(s.vy, s.vx));
      ctx.strokeStyle = "rgba(255,226,168,.35)"; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(-22, 0); ctx.lineTo(-4, 0); ctx.stroke();
      ctx.strokeStyle = "#c9a66b"; ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.moveTo(-9, 0); ctx.lineTo(8, 0); ctx.stroke();
      ctx.fillStyle = "#eef3f6";
      ctx.beginPath(); ctx.moveTo(12, 0); ctx.lineTo(6, -2.6); ctx.lineTo(6, 2.6); ctx.closePath(); ctx.fill();
      ctx.fillStyle = "#8fd8c8";
      ctx.beginPath(); ctx.moveTo(-9, 0); ctx.lineTo(-13, -2.6); ctx.lineTo(-11, 0); ctx.lineTo(-13, 2.6); ctx.closePath(); ctx.fill();
    } else if (s.type === "shock") {
      const ph = Math.sin(S.time * 26) * 2;
      const g = ctx.createLinearGradient(-10, 0, 10, 0);
      g.addColorStop(0, "rgba(201,140,255,0)");
      g.addColorStop(0.5, "rgba(225,180,255,.85)");
      g.addColorStop(1, "rgba(201,140,255,0)");
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.ellipse(0, 0, 14, 9 + ph * 0.5, 0, 0, 7); ctx.fill();
      ctx.strokeStyle = "rgba(255,240,255,.9)"; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(0, 2, 8, Math.PI * 1.08, Math.PI * 1.92); ctx.stroke();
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

function hexToRgb(hex) {
  const v = parseInt(String(hex).slice(1), 16);
  return `${(v >> 16) & 255},${(v >> 8) & 255},${v & 255}`;
}

let lightCanvas = null, lightCtx = null, lightImg = null;
let tintCanvas = null, tintCtx = null, tintImg = null;
function drawLighting(cw, ch, cx, cy, day) {
  const zoom = S.zoom, w = S.world;
  const areaW = Math.ceil(cw / zoom / TS) * 2 + 4;
  const areaH = Math.ceil(ch / zoom / TS) * 2 + 4;
  if (!lightCanvas || lightCanvas.width !== areaW || lightCanvas.height !== areaH) {
    lightCanvas = document.createElement("canvas"); lightCanvas.width = areaW; lightCanvas.height = areaH;
    lightCtx = lightCanvas.getContext("2d");
    lightImg = lightCtx.createImageData(areaW, areaH);
    tintCanvas = document.createElement("canvas"); tintCanvas.width = areaW; tintCanvas.height = areaH;
    tintCtx = tintCanvas.getContext("2d");
    tintImg = tintCtx.createImageData(areaW, areaH);
  }
  const x0 = txOf(cx) - 1, y0 = tyOf(cy) - 1;
  const data = lightImg.data, tdata = tintImg.data;
  const dayL = day < 0.04 ? clamp(day / 0.04, 0, 1) : day < 0.56 ? 1 : day < 0.66 ? 1 - (day - 0.56) / 0.1 : 0;
  const night = 1 - dayL;
  const ambient = 0.22 + dayL * 0.78;
  const lights = [];
  for (const l of w.lights.values()) {
    const d = Math.abs(l.x - (x0 + areaW / 4)) + Math.abs(l.y - (y0 + areaH / 4));
    if (d < areaW / 2 + areaH / 2 + 18) lights.push(l);
  }
  const p = S.player;
  const ptx = p ? txOf(p.x) : -999, pty = p ? tyOf(p.y) : -999;
  const holdingTorch = p && p.inv[p.sel] && p.inv[p.sel].id === "torch";
  const sunCol = dayL > 0.5 ? [255, 238, 200] : [110, 140, 204];
  const dead = {};

  for (let j = 0; j < areaH; j++) {
    for (let i = 0; i < areaW; i++) {
      const tx = x0 + i * 0.5, ty = y0 + j * 0.5;
      const itx = Math.floor(tx), ity = Math.floor(ty);
      const idx = (j * areaW + i) * 4;
      let L = 0.02, cr = sunCol[0], cg = sunCol[1], cb = sunCol[2];
      if (ity < 0 || ity >= H || itx < 0 || itx >= W) {
        L = 0.02;
      } else if (ity < w.surface[itx]) {
        L = w.get(itx, ity) === T.AIR ? 1 : 0.34 + dayL * 0.66;
      } else {
        L = 0.055;
        cr = 20; cg = 34; cb = 58;
        const dep = ity - w.surface[itx];
        if (dep < 18) {
          const a = ambient * 0.95 * Math.max(0, 1 - dep / 18);
          if (a > L) { L = a; cr = sunCol[0]; cg = sunCol[1]; cb = sunCol[2]; }
        }
        for (const l of lights) {
          const dx = tx - l.x, dy = ty - l.y;
          const d2 = dx * dx + dy * dy;
          if (d2 > l.r * l.r) continue;
          const d = Math.sqrt(d2);
          const v = Math.pow(Math.max(0, 1 - d / l.r), 1.35) * 0.95 * (0.9 + 0.1 * Math.sin(S.time * 8 + l.x));
          if (v > L) {
            L = v;
            const rgb = l._rgb || (l._rgb = hexToRgb(l.c).split(",").map(Number));
            cr = rgb[0]; cg = rgb[1]; cb = rgb[2];
          }
        }
        if (p) {
          const dx = tx - ptx, dy = ty - pty;
          const d2 = dx * dx + dy * dy;
          const rr = holdingTorch ? 4.6 : 3.1;
          if (d2 < rr * rr) {
            const v = 0.4 * (1 - Math.sqrt(d2) / rr);
            if (v > L) { L = v; cr = holdingTorch ? 255 : 190; cg = holdingTorch ? 190 : 225; cb = holdingTorch ? 110 : 255; }
          }
        }
        if (S.boss && !S.bossDead) {
          const dx = tx - txOf(S.boss.x), dy = ty - tyOf(S.boss.y);
          const d2 = dx * dx + dy * dy;
          if (d2 < 64) {
            const v = 0.62 * (1 - Math.sqrt(d2) / 8);
            if (v > L) { L = v; cr = 196; cg = 120; cb = 255; }
          }
        }
        const id = w.get(itx, ity);
        if (id === T.LAVA) { L = Math.max(L, 0.92); cr = 255; cg = 120; cb = 46; }
        if (id === T.WATER) { L = Math.max(L, 0.16); cr = 70; cg = 150; cb = 190; }
      }
      const dk = 1 - clamp(L, 0, 1);
      data[idx] = 4; data[idx + 1] = 8; data[idx + 2] = 16;
      data[idx + 3] = Math.round(dk * 240);
      tdata[idx] = cr; tdata[idx + 1] = cg; tdata[idx + 2] = cb;
      tdata[idx + 3] = Math.round(clamp(L, 0, 1) * 18);
    }
  }
  lightCtx.putImageData(lightImg, 0, 0);
  tintCtx.putImageData(tintImg, 0, 0);
  ctx.save();
  ctx.imageSmoothingEnabled = true;
  const px = (x0 * TS - cx) * zoom, py = (y0 * TS - cy) * zoom;
  const dw = areaW * (TS / 2) * zoom, dh = areaH * (TS / 2) * zoom;
  ctx.drawImage(lightCanvas, 0, 0, areaW, areaH, px, py, dw, dh);
  ctx.globalCompositeOperation = "lighter";
  ctx.globalAlpha = 0.32;
  ctx.drawImage(tintCanvas, 0, 0, areaW, areaH, px, py, dw, dh);
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = "source-over";
  if (night > 0) { ctx.fillStyle = `rgba(6,12,28,${(night * 0.2).toFixed(3)})`; ctx.fillRect(0, 0, cw, ch); }
  ctx.restore();
}

let bloomCanvas = null, bloomCtx = null;
function drawGlows(cw, ch, cx, cy) {
  const w = S.world, zoom = S.zoom;
  const bw = Math.max(1, Math.floor(cw / 2)), bh = Math.max(1, Math.floor(ch / 2));
  if (!bloomCanvas || bloomCanvas.width !== bw || bloomCanvas.height !== bh) {
    bloomCanvas = document.createElement("canvas");
    bloomCanvas.width = bw; bloomCanvas.height = bh;
    bloomCtx = bloomCanvas.getContext("2d");
  }
  bloomCtx.setTransform(1, 0, 0, 1, 0, 0);
  bloomCtx.clearRect(0, 0, bw, bh);
  bloomCtx.save();
  bloomCtx.scale(0.5, 0.5);
  const glow = (sx, sy, rad, rgb, alpha) => {
    const g = bloomCtx.createRadialGradient(sx, sy, 0, sx, sy, rad);
    g.addColorStop(0, `rgba(${rgb},${alpha.toFixed(3)})`);
    g.addColorStop(0.45, `rgba(${rgb},${(alpha * 0.28).toFixed(3)})`);
    g.addColorStop(1, `rgba(${rgb},0)`);
    bloomCtx.fillStyle = g;
    bloomCtx.beginPath(); bloomCtx.arc(sx, sy, rad, 0, 7); bloomCtx.fill();
  };
  for (const l of w.lights.values()) {
    const sx = (l.x + 0.5) * TS * zoom - cx * zoom;
    const sy = (l.y + 0.5) * TS * zoom - cy * zoom;
    if (sx < -180 || sy < -180 || sx > cw + 180 || sy > ch + 180) continue;
    const flick = 0.75 + 0.25 * Math.sin(S.time * 9 + l.x * 1.7);
    const lava = l.r > 6;
    glow(sx, sy, l.r * TS * zoom * 1.35, l._rgb ? l._rgb.join(",") : hexToRgb(l.c), (lava ? 0.07 : 0.18) * flick);
  }
  const p = S.player;
  if (p) {
    const sx = p.x * zoom - cx * zoom, sy = (p.y - 4) * zoom - cy * zoom;
    const holdingTorch = p.inv[p.sel] && p.inv[p.sel].id === "torch";
    glow(sx, sy, (holdingTorch ? 84 : 54) * zoom, holdingTorch ? "255,190,110" : "170,220,255", holdingTorch ? 0.18 : 0.16);
  }
  if (S.boss && !S.bossDead) {
    const sx = S.boss.x * zoom - cx * zoom, sy = S.boss.y * zoom - cy * zoom;
    glow(sx, sy, 150 * zoom, "190,110,255", 0.25);
  }
  bloomCtx.restore();

  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  ctx.globalAlpha = 0.95;
  ctx.drawImage(bloomCanvas, 0, 0, bw, bh, 0, 0, cw, ch);
  ctx.globalAlpha = 1;
  // crisp cores keep the source of each light sharp
  for (const l of w.lights.values()) {
    const sx = (l.x + 0.5) * TS * zoom - cx * zoom;
    const sy = (l.y + 0.5) * TS * zoom - cy * zoom;
    if (sx < -40 || sy < -40 || sx > cw + 40 || sy > ch + 40) continue;
    if (l.r > 6) continue;
    const r = l.r * TS * zoom * 0.42;
    const rgb = l._rgb ? l._rgb.join(",") : hexToRgb(l.c);
    const g = ctx.createRadialGradient(sx, sy, 0, sx, sy, r);
    g.addColorStop(0, `rgba(${rgb},.22)`);
    g.addColorStop(1, `rgba(${rgb},0)`);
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

  const hpFill = $("hpFill"), hpChip = $("hpChip");
  if (hpFill) hpFill.style.width = Math.max(0, Math.min(100, (p.hp / p.maxHp) * 100)) + "%";
  if (hpChip) hpChip.style.width = Math.max(0, Math.min(100, ((p.hpChip || p.hp) / p.maxHp) * 100)) + "%";

  updateObjective(false);
  const bossUp = !!(S.boss && !S.bossDead);
  $("hintBar").classList.toggle("hidden", bossUp);
  if (bossUp) {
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
  const isTool = it.kind === "pick" || it.kind === "axe" || it.kind === "sword" || it.kind === "bow";
  const desc = it.desc || (it.kind === "block" ? "Placeable block." : isTool ? "Tool." : "Material.");
  return `<button class="slot2" ${attr} title="${it.name} — ${desc}" data-name="${it.name}" data-desc="${desc}">` +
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
      <div class="panelActions"><button class="filterBtn" data-act="craft" type="button">🔨 Craft</button><button class="filterBtn" data-act="sort" type="button">Sort pack</button></div>
      <div class="grid">${S.player.inv.map((s, i) => slotHTML(s, `data-inv="${i}"`)).join("")}</div>
      <div class="panel-tip" id="panelTip">Hover or tap an item to see it.</div>`;
    bindPanelClicks();
    return;
  }
  if (S.panel === "craft") {
    const ready = RECIPES.filter(canCraft).length;
    const list = RECIPES.map((r, i) => ({ r, i })).filter(({ r }) => !S.craftFilter || canCraft(r));
    const rows = list.map(({ r, i }) => {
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
    host.innerHTML = `<div class="craftTop">
        <p class="panel-note">${ready} of ${RECIPES.length} recipes ready. Stations must be near you.</p>
        <div class="panelActions"><button class="filterBtn" data-filter="1" type="button">${S.craftFilter ? "Show all" : "Craftable only"}</button><button class="filterBtn" data-act="inv" type="button">🎒 Pack</button></div>
      </div>
      <div class="craftList">${rows || `<p class="panel-note">Nothing craftable yet. Gather materials or place a station.</p>`}</div>
      <div class="panel-tip" id="panelTip">Craft at a workbench, furnace or anvil when the recipe asks for one.</div>`;
    bindPanelClicks();
    return;
  }
  if (S.panel === "chest") {
    const key = S.chestKey;
    const arr = ensureChest(key);
    host.innerHTML = `<div class="panelActions"><button class="filterBtn" data-act="store" type="button">Store pack</button><button class="filterBtn" data-act="take" type="button">Take all</button></div>
    <div class="chestWrap">
      <div class="col"><h3>Chest</h3><div class="grid small">${arr.map((s, i) => slotHTML(s, `data-chest="${i}"`)).join("")}</div></div>
      <div class="col"><h3>Your pack</h3><div class="grid small">${S.player.inv.map((s, i) => slotHTML(s, `data-inv="${i}"`)).join("")}</div></div>
    </div><p class="panel-note">Click items to move them. Shift-click moves a stack at once. Store pack fills the chest from pack slots 11-30. The chest keeps its contents when you leave.</p>
    <div class="panel-tip" id="panelTip">Hover or tap an item to see it.</div>`;
    bindPanelClicks();
  }
}

function bindPanelClicks() {
  const host = $("panelBody");
  host.querySelectorAll("[data-inv]").forEach((el) => {
    el.onclick = (e) => { clickSlot("inv", +el.dataset.inv, e.shiftKey); updateHeldPosition(e.clientX, e.clientY); };
  });
  host.querySelectorAll("[data-chest]").forEach((el) => {
    el.onclick = (e) => { clickSlot("chest", +el.dataset.chest, e.shiftKey); updateHeldPosition(e.clientX, e.clientY); };
  });
  host.querySelectorAll("[data-craft]").forEach((el) => {
    el.onclick = () => craftRecipe(+el.dataset.craft);
  });
  host.querySelectorAll("[data-filter]").forEach((el) => {
    el.onclick = () => { S.craftFilter = !S.craftFilter; renderPanel(); };
  });
  host.querySelectorAll("[data-inv],[data-chest]").forEach((el) => {
    const show = () => {
      const tip = $("panelTip"); if (!tip) return;
      const name = el.dataset.name;
      tip.textContent = name ? `${name} — ${el.dataset.desc || ""}` : "Empty slot";
    };
    el.addEventListener("mouseenter", show);
    el.addEventListener("focus", show);
  });
  host.querySelectorAll("[data-act]").forEach((el) => {
    el.onclick = () => {
      const a = el.dataset.act;
      if (a === "resume") closePanel();
      if (a === "save") { saveGame(); toast("World saved."); }
      if (a === "help") openPanel("help");
      if (a === "craft") openPanel("craft");
      if (a === "inv") openPanel("inv");
      if (a === "sort") { sortPack(); renderPanel(); refreshHotbar(); }
      if (a === "store") { storePackToChest(); renderPanel(); refreshHotbar(); }
      if (a === "take") { takeAllFromChest(); renderPanel(); refreshHotbar(); }
      if (a === "quit") { saveGame(); location.reload(); }
    };
  });
}

function clickSlot(where, i, shift) {
  if (!S.player) return;
  const arr = where === "inv" ? S.player.inv : ensureChest(S.chestKey);
  if (shift && S.panel === "chest" && S.chestKey && !S.held && arr[i]) {
    if (where === "inv") {
      const left = putInto(ensureChest(S.chestKey), arr[i].id, arr[i].n);
      if (left <= 0) arr[i] = null; else arr[i].n = left;
    } else {
      const left = addItemTo(S.player.inv, arr[i].id, arr[i].n);
      if (left <= 0) arr[i] = null; else arr[i].n = left;
    }
    renderPanel(); refreshHotbar(); sfx("place");
    return;
  }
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
    const kit = [{ id: "torch", n: 12 }, { id: "potion", n: 2 }, { id: "copperOre", n: 8 }, { id: "planks", n: 24 }, { id: "ladder", n: 12 }, { id: "arrow", n: 12 }];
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

function putInto(arr, id, n) {
  if (!ITEMS[id] || n <= 0) return n;
  const max = ITEMS[id].stack || 999;
  for (let i = 0; i < arr.length && n > 0; i++) {
    const s = arr[i];
    if (s && s.id === id && s.n < max) { const t = Math.min(max - s.n, n); s.n += t; n -= t; }
  }
  for (let i = 0; i < arr.length && n > 0; i++) {
    if (!arr[i]) { const t = Math.min(max, n); arr[i] = { id, n: t }; n -= t; }
  }
  return n;
}

function sortPack() {
  const p = S.player, inv = p.inv;
  const totals = new Map();
  for (const s of inv) if (s && ITEMS[s.id]) totals.set(s.id, (totals.get(s.id) || 0) + s.n);
  const toolTypes = { pick: 0, axe: 1, sword: 2, bow: 3 };
  const kinds = { potion: 10, heart: 11, block: 12, mat: 13 };
  const rank = (id) => {
    const it = ITEMS[id];
    if (toolTypes[it.kind] !== undefined) return toolTypes[it.kind] * 1000 + (it.tier || 0) * 10;
    const k = kinds[it.kind] === undefined ? 14 : kinds[it.kind];
    return 10000 + k * 1000;
  };
  const ids = [...totals.keys()].sort((a, b) => rank(a) - rank(b) || ITEMS[a].name.localeCompare(ITEMS[b].name));
  const out = new Array(30).fill(null);
  for (const id of ids) {
    const max = ITEMS[id].stack || 999;
    let n = totals.get(id);
    for (let i = 0; i < out.length && n > 0; i++) {
      if (out[i]) continue;
      const t = Math.min(max, n); out[i] = { id, n: t }; n -= t;
    }
  }
  p.inv = out;
}

function storePackToChest() {
  if (!S.chestKey) return;
  const arr = ensureChest(S.chestKey), inv = S.player.inv;
  let moved = 0;
  for (let i = 10; i < inv.length; i++) {
    const s = inv[i]; if (!s) continue;
    const left = putInto(arr, s.id, s.n);
    if (left < s.n) moved += s.n - left;
    if (left <= 0) inv[i] = null; else s.n = left;
  }
  toast(moved ? `Stored ${moved} items.` : "Nothing to store. Hotbar items stay with you.");
  sfx("place");
}

function takeAllFromChest() {
  if (!S.chestKey) return;
  const arr = ensureChest(S.chestKey), inv = S.player.inv;
  let moved = 0;
  for (let i = 0; i < arr.length; i++) {
    const s = arr[i]; if (!s) continue;
    const left = addItemTo(inv, s.id, s.n);
    if (left < s.n) moved += s.n - left;
    if (left <= 0) arr[i] = null; else s.n = left;
  }
  toast(moved ? `Took ${moved} items.` : "Your pack is full.");
  sfx("pickup");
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
  if (r.out === "skewer") S.flags.cooked = true;
  toast(`Crafted ${ITEMS[r.out].name}${r.n > 1 ? " ×" + r.n : ""}`);
  sfx("craft");
  renderPanel();
  refreshHud();
  updateObjective(false);
}

function helpHTML() {
  return `<p class="panel-note">You wake at a camp in a living world. Dig down, build, craft and fight. The Stone Warden sleeps under the middle of the map, behind a purple seal.</p>
  <div class="craftList">
    <div class="craftRow ok"><div class="craftInfo"><b>Move and jump</b><span>A / D or arrow keys. Space jumps. On a phone, drag the left stick and tap ↑.</span></div></div>
    <div class="craftRow ok"><div class="craftInfo"><b>Dig and build</b><span>Left click digs or swings. Right click places a block. On a phone, hold ⚒ with a pick to dig, or with a block to place.</span></div></div>
    <div class="craftRow ok"><div class="craftInfo"><b>Bag and crafting</b><span>E opens the pack. C opens crafting. 1-0 pick a hotbar slot. Click a hotbar slot twice to use a potion.</span></div></div>
    <div class="craftRow ok"><div class="craftInfo"><b>Light and night</b><span>Night brings shades. Place torches or a campfire so you can see. Ore needs a strong enough pick: stone, then copper, iron, gold, crystal.</span></div></div>
    <div class="craftRow ok"><div class="craftInfo"><b>Campfire cooking</b><span>Craft a campfire from wood and stone, then cook a Roasted Skewer from mushrooms and gel while you stand near a fire. It heals 35 health. The camp starts with one fire.</span></div></div>
    <div class="craftRow ok"><div class="craftInfo"><b>Chests</b><span>Right click a chest or press E near one. On a phone, tap a chest to open it. Store pack and Take all move many items at once. Chests keep what you put in them, and they follow your saved world.</span></div></div>
    <div class="craftRow ok"><div class="craftInfo"><b>Bows</b><span>Craft a Wood Bow from planks and gel, then arrows from wood and stone. Hold the bow and use it to shoot where you aim. Arrows stick in walls and often drop from skeletons.</span></div></div>
    <div class="craftRow ok"><div class="craftInfo"><b>The deep</b><span>Break the Warden Seal at the bottom of the middle shaft. Stone golems guard the deepest caves. The Warden has three phases: it wakes at two-thirds health, then rages at one-third with ground slams and help from the dark. Take its core to an anvil for the best blade.</span></div></div>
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
window.__deepstone = {
  S, startGame, newGameWith, saveGame, loadGame, spawnBoss, makeMob, hurt, respawn, openChest, openPanel, closePanel,
  skipIntro, introActive, endCine, startBossIntro, cineActive: () => !!S.cine,
  objectives: () => ({ step: S.objStep, done: S.objDone, text: $("objText") ? $("objText").textContent : "" }),
  give(id, n = 1) { return addItem(id, n); },
  teleport(tx, ty) {
    const p = S.player; if (!p) return;
    p.x = (tx + 0.5) * TS; p.y = ty * TS - 14; p.vx = 0; p.vy = 0; p.invuln = 1.5;
    S.cam.x = clamp(p.x - viewW() / 2, 0, W * TS - viewW());
    S.cam.y = clamp(p.y - viewH() * 0.55, 0, H * TS - viewH());
  },
  setTime(t) { S.time = t; },
  setHp(n) { const p = S.player; if (!p) return; p.hp = clamp(n, 0, p.maxHp); p.hpChip = p.hp; },
  setBossHp(n) { if (S.boss) S.boss.hp = clamp(n, 0, S.boss.maxHp); },
  craft(id) {
    const i = RECIPES.findIndex((r) => r.out === id);
    if (i < 0) return false;
    if (!canCraft(RECIPES[i])) return false;
    craftRecipe(i); return true;
  },
  tileAt(tx, ty) { return S.world ? S.world.get(tx, ty) : -1; }
};
addEventListener("DOMContentLoaded", () => setTimeout(boot, 40));
// boot as soon as the module runs if the DOM is already ready
if (document.readyState !== "loading") setTimeout(boot, 40);
