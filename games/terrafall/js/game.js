/* Terrafall — game loop and glue.
   Original sandbox game for the Unblocked Arcade. */
import {
  T, W, TILES, WALLS, ITEMS, BOSSES, NPCS, QUESTS, LOOT, questIndex,
} from "./content.js";
import { BIOME as BIOME_ID, World } from "./world.js";
import {
  Player, Enemy, Boss, Projectile, Drop, NpcActor, REACH, moveX, moveY,
} from "./entities.js";
import {
  drawPlayer, drawNPC, drawEnemy, drawBoss, drawProjectile, drawTile, glow, TS,
  itemIcon, iconURLs, tileset, mapColor, makeBackdrop, drawCloud, shade,
} from "./art.js";
import { UI } from "./ui.js";
import { Net, makeCode, roomFromCode, cleanServer } from "./net.js";
import {
  audio, clamp, lerp, readJSON, writeJSON, removeKey, SAVE_KEY, SETTINGS_KEY,
  mulberry32, hash2, isTouchDevice, randInt, pick, aabb,
} from "./util.js";

const $ = (id) => document.getElementById(id);
const DAY_SECONDS = 480;
const QUEST_CHECK = 0.4;

function seedFrom(value) {
  if (typeof value === "number" && Number.isFinite(value)) return Math.abs(value) >>> 0;
  const s = String(value || "").trim();
  if (/^\d+$/.test(s)) return Math.floor(Number(s)) >>> 0;
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return (h >>> 0) || (Math.floor(Math.random() * 1e9) >>> 0);
}

function pickName() {
  return pick(Math.random, ["Wanderer", "Moth", "Juniper", "Bramble", "Onyx", "Pip", "Rook", "Sable", "Tansy"]);
}

class Game {
  constructor() {
    this.canvas = $("game");
    this.ctx = this.canvas.getContext("2d", { alpha: false });
    this.settings = readJSON(SETTINGS_KEY, {}) || {};
    this.playerName = (this.settings.name || pickName()).slice(0, 16);
    this.audio = audio;
    this.mouse = { sx: innerWidth / 2, sy: innerHeight / 2, x: 0, y: 0 };
    this.keys = new Set();
    this.pressed = new Set();
    this.jumpQueued = false;
    this.useHeld = false;
    this.touchUse = false;
    this.touchJump = false;
    this.touchAim = false;
    this.touchX = 0;
    this.touchY = 0;
    this.tapUse = 0;
    this.screen = "title";
    this.paused = true;
    this.chatting = false;
    this.aim = { x: 0, y: 0 };
    this.time = 0;
    this.dayTime = 0.38;
    this.world = null;
    this.local = null;
    this.npcs = [];
    this.enemies = [];
    this.projectiles = [];
    this.drops = [];
    this.particles = [];
    this.floats = [];
    this.activeBoss = null;
    this.explored = new Set();
    this.screenShake = 0;
    this.cam = { x: 0, y: 0 };
    this.zoom = 2;
    this.worldSeed = 0;
    this.multiplayer = false;
    this.net = new Net(this);
    this.ui = new UI(this);
    this.backdrop = makeBackdrop(4242);
    this.questSeen = 0;
    this.spawnTimer = 4.5;
    this.mineFx = null;
    this.saveTimer = 0;
    this.lightTimer = 0;
    this.exploreTimer = 0;
    this.questTimer = 0;
    this.hudTimer = 0;
    this.musicTimer = 0;
    this.weatherTimer = 60 + Math.random() * 120;
    this.weatherTarget = 0;
    this.endingTimer = 0;
    this.endingShown = false;
    this.home = null;
    this.last = performance.now();
    this.isTouch = isTouchDevice();
    this.biomeId = 0;
    this.mining = null;
    this.hook = { active: false, attached: false, x: 0, y: 0, tx: 0, ty: 0 };
    this.debugNoSpawn = false;

    this.resize();
    this.bindInput();
    this.bindTouch();
    window.addEventListener("resize", () => this.resize());
    window.addEventListener("blur", () => { this.keys.clear(); this.useHeld = false; });
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) this.saveGame();
    });
    this.ui.showTitle(!!this.savedGame());
    $("touch").classList.add("hidden");
    this.audio.music("menu");
    window.__terrafall = this;
    this.ui.maybeInvite();
    requestAnimationFrame((t) => this.loop(t));
  }

  savedGame() {
    const s = readJSON(SAVE_KEY, null);
    return s && s.seed !== undefined && s.player ? s : null;
  }

  /* ================= setup ================= */
  resize() {
    const w = Math.max(320, window.innerWidth);
    const h = Math.max(300, window.innerHeight);
    this.canvas.width = w;
    this.canvas.height = h;
    this.canvas.style.width = w + "px";
    this.canvas.style.height = h + "px";
    this.zoom = this.isTouch ? 1.55 : clamp(w / 900, 1.55, 2.1);
    if (this.world && this.local) this.updateCamera(1);
  }

  saveSettings() { writeJSON(SETTINGS_KEY, this.settings); }

  newWorld(rawSeed) {
    this.audio.ensure();
    if (this.savedGame() && !rawSeed && !confirm("Start a new world? Your saved world will be replaced when the new one saves.")) return;
    if (!rawSeed) rawSeed = Math.floor(Math.random() * 900000000) + 1000;
    const seed = seedFrom(rawSeed);
    this.ui.showLoading("Shaping the land…", "Carving caves, planting trees and hiding six old guardians.");
    this.ui.setTitleButtons(true);
    setTimeout(() => {
      try {
        const t0 = performance.now();
        const world = new World(seed).generate();
        this.enterWorld(world, null);
        this.ui.toast("World " + seed + " is ready. Talk to Wren.", "good");
        console.log("Terrafall world generated in", Math.round(performance.now() - t0), "ms");
      } catch (e) {
        console.error(e);
        this.ui.showTitle(false);
        this.ui.toast("The world could not grow: " + e.message, "bad");
      }
    }, 60);
  }

  continueWorld() {
    const save = this.savedGame();
    if (!save) { this.ui.toast("No saved world in this browser."); return; }
    this.ui.showLoading("Loading your world…", "Putting every block back where you left it.");
    setTimeout(() => {
      try {
        const world = new World(save.seed).generate();
        world.applyEdits(save.edits || []);
        world.loadChests(save.chests || []);
        world.ensureEndgameShrines();
        const p = this.restorePlayer(save.player, world);
        this.dayTime = typeof save.time === "number" ? save.time : 0.38;
        this.home = save.home || { x: world.spawn.x, y: world.spawn.y };
        this.npcs = [];
        if (save.npcs && save.npcs.length) {
          for (const n of save.npcs) if (NPCS[n.id]) this.npcs.push(new NpcActor(n.id, n.x, n.y));
        }
        if (!this.npcs.some((n) => n.id === "wren")) {
          const s = world.guideSpot || { x: world.spawn.x + 40, y: world.spawn.y };
          this.npcs.push(new NpcActor("wren", s.x, s.y));
        }
        this.explored = new Set(save.explored || []);
        this.markExplored(true);
        this.enterWorld(world, p, true);
        this.ui.toast("Welcome back.", "good");
      } catch (e) {
        console.error(e);
        this.ui.showTitle(!!this.savedGame());
        this.ui.toast("That save could not load. Try a new world.", "bad");
      }
    }, 60);
  }

  restorePlayer(s, world) {
    const p = new Player(s.x, s.y, s.name || this.playerName, s.seedNum || 7);
    p.hp = s.hp ?? 100;
    p.mana = s.mana ?? 40;
    p.bonusHp = s.bonusHp || 0;
    p.bonusMana = s.bonusMana || 0;
    p.coins = s.coins || 0;
    p.selected = clamp(s.selected || 0, 0, 9);
    p.inv = Array.isArray(s.inv) && s.inv.length === 40 ? s.inv : new Array(40).fill(null);
    p.equipment = { head: null, chest: null, legs: null, acc1: null, acc2: null };
    if (s.equipment) for (const k of Object.keys(p.equipment)) p.equipment[k] = s.equipment[k] || null;
    p.flags = s.flags || {};
    p.potions = s.potions || {};
    p.recalc();
    p.updateHeld();
    p.hp = clamp(s.hp ?? p.maxHp, 1, p.maxHp);
    /* never wake up inside rock */
    let guard = 0;
    while (guard++ < 400 && world.solidRaw(Math.floor((p.x + p.w / 2) / 16), Math.floor((p.y + p.h / 2) / 16))) p.y -= 16;
    return p;
  }

  enterWorld(world, player, fromSave = false, shared = false) {
    this.world = world;
    this.worldSeed = world.seed;
    this.hook.active = false;
    this.hook.attached = false;
    this.local = player || Player.starter(world.spawn.x, world.spawn.y, this.playerName, world.seed);
    this.local.isLocal = true;
    if (!fromSave && !shared) {
      this.explored = new Set();
      this.npcs = [];
      this.home = { x: world.spawn.x, y: world.spawn.y };
      this.dayTime = 0.38;
    }
    this.explored = this.explored || new Set();
    this.markExplored(true);
    if (!this.npcs.length) {
      const g = world.guideSpot || { x: world.spawn.x + 40, y: world.spawn.y };
      this.npcs.push(new NpcActor("wren", g.x, g.y));
    }
    this.enemies = [];
    this.projectiles = [];
    this.drops = [];
    this.particles = [];
    this.floats = [];
    this.activeBoss = null;
    this.home = this.home || { x: world.spawn.x, y: world.spawn.y };
    this.cam.x = clamp(this.local.x - this.canvas.width / this.zoom / 2, 0, world.w * 16 - this.canvas.width / this.zoom);
    this.cam.y = clamp(this.local.y - this.canvas.height / this.zoom / 2, 0, world.h * 16 - this.canvas.height / this.zoom);
    this.ui.hideScreens();
    this.ui.showHUD();
    this.ui.markHotbar();
    this.ui.syncSoundBtn();
    this.ui.mapCacheDirty = true;
    this.screen = "play";
    this.paused = false;
    this.multiplayer = shared;
    this.endingShown = false;
    this.endingTimer = 0;
    this.questSeen = this.currentQuestIndex();
    this.aim = { x: this.local.x + this.local.w / 2, y: this.local.y + this.local.h / 2 };
    $("touch").classList.toggle("hidden", !this.isTouch);
    this.saveTimer = 20;
    this.audio.ensure();
    this.audio.music(this.musicMode());
    if (!fromSave) {
      this.ui.toast("A, D or arrows to move · Space to jump · left click to mine", "info");
    }
    if (!this.multiplayer) this.saveGame();
  }

  currentQuestIndex() {
    if (!this.local) return 0;
    return questIndex(this.local);
  }

  questIndexSafe() {
    return this.local ? questIndex(this.local) : 0;
  }

  startMultiplayerWorld(seed, diffs, time, code, online = false) {
    try {
      this.ui.showLoading("Opening the shared world…", "Fetching every block from the room server.");
      const world = new World(seed).generate();
      if (diffs && diffs.length) world.applyEdits(diffs);
      const p = Player.starter(world.spawn.x, world.spawn.y, this.playerName, seed);
      this.npcs = [];
      const g = world.guideSpot || { x: world.spawn.x + 40, y: world.spawn.y };
      this.npcs.push(new NpcActor("wren", g.x, g.y));
      this.explored = new Set();
      this.markExplored(true);
      this.multiplayer = true;
      this.sharedHostSave = false;
      this.enterWorld(world, p, false, true);
      this.multiplayer = true;
      this.home = { x: world.spawn.x, y: world.spawn.y };
      this.dayTime = typeof time === "number" ? time : 0.38;
      this.questSeen = this.currentQuestIndex();
      this.ui.closePanel();
      this.ui.hideLoading();
      this.ui.showHUD();
      this.screen = "play";
      this.paused = false;
      this.ui.mapCacheDirty = true;
      this.ui.toast("Shared world ready. Room " + code + ".", "good");
      this.audio.music(this.musicMode());
      this.last = performance.now();
    } catch (e) {
      console.error(e);
      this.ui.toast("Could not build the shared world.", "bad");
      this.ui.closePanel();
      this.ui.showTitle(!!this.savedGame());
      this.screen = "title";
      this.paused = true;
    }
  }

  setNetTime(v) {
    if (typeof v !== "number" || !Number.isFinite(v)) return;
    this.dayTime = ((v % 1) + 1) % 1;
  }

  applyNetTile(x, y, tile, wall) {
    if (!this.world) return;
    this.world.set(x, y, tile, typeof wall === "number" ? wall : null, false);
    this.ui.mapCacheDirty = true;
    this.lightTimer = 0;
  }

  /* another player changed a chest: keep the same contents here */
  setNetChest(key, items) {
    if (!this.world || typeof key !== "string" || !Array.isArray(items)) return;
    const clean = [];
    for (const s of items) if (s && typeof s.id === "string" && s.n > 0) clean.push({ id: s.id, n: Math.floor(s.n) });
    this.world.chests.set(key, clean);
    if (this.ui.panelKind === "chest" && this.ui.panelData && this.ui.panelData.key === key) this.ui.renderPanel();
  }

  onNetReset() {
    if (!this.world) return;
    this.releaseHook();
    const seed = this.world.seed;
    this.world = new World(seed).generate();
    if (this.local) {
      this.local.x = this.world.spawn.x;
      this.local.y = this.world.spawn.y;
      this.local.hp = this.local.maxHp;
      this.local.dead = false;
    }
    this.npcs = [new NpcActor("wren", this.world.guideSpot.x, this.world.guideSpot.y)];
    this.enemies = [];
    this.projectiles = [];
    this.drops = [];
    this.activeBoss = null;
    this.explored = new Set();
    this.markExplored(true);
    this.ui.mapCacheDirty = true;
    this.lightTimer = 0;
  }

  /* ================= input ================= */
  bindInput() {
    this.canvas.addEventListener("mousedown", (e) => {
      if (this.screen !== "play" || this.paused || this.chatting) return;
      this.mouse.sx = e.clientX;
      this.mouse.sy = e.clientY;
      this.updateAim();
      this.useHeld = true;
      if (e.button === 2) {
        const held = this.local && this.local.selectedItem ? ITEMS[this.local.selectedItem.id] : null;
        if (held && held.kind === "hook") this.fireHook();
        else this.interact();
        this.useHeld = false;
      }
      this.canvas.focus && this.canvas.focus();
    });
    window.addEventListener("mouseup", () => { this.useHeld = false; });
    this.canvas.addEventListener("mousemove", (e) => {
      this.mouse.sx = e.clientX;
      this.mouse.sy = e.clientY;
    });
    this.canvas.addEventListener("contextmenu", (e) => e.preventDefault());
    this.canvas.addEventListener("wheel", (e) => {
      if (this.screen !== "play" || this.paused) return;
      e.preventDefault();
      const p = this.local;
      p.selected = (p.selected + (e.deltaY > 0 ? 1 : 9)) % 10;
      p.updateHeld();
      this.ui.markHotbar();
    }, { passive: false });

    window.addEventListener("keydown", (e) => {
      const tag = (e.target && e.target.tagName) || "";
      if (tag === "INPUT" || tag === "TEXTAREA" || e.target && e.target.isContentEditable) return;
      if (["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Tab"].includes(e.code)) e.preventDefault();
      if (!this.keys.has(e.code)) this.pressed.add(e.code);
      this.keys.add(e.code);
      if (e.code === "Space" || e.code === "KeyW" || e.code === "ArrowUp") this.jumpQueued = true;
      if (this.screen !== "play" || this.paused || this.chatting) return;
      if (e.code === "KeyE") this.interact();
      if (e.code === "KeyQ") this.dropSelected();
      if (e.code.startsWith("Digit")) {
        const d = Number(e.code.slice(5));
        this.local.selected = d === 0 ? 9 : d - 1;
        this.local.updateHeld();
        this.ui.markHotbar();
      }
      if (e.code === "KeyF") this.useHeld = !this.useHeld;
    });
    window.addEventListener("keyup", (e) => {
      this.keys.delete(e.code);
      if (e.code === "Space" || e.code === "KeyW" || e.code === "ArrowUp") this.touchJump = false;
    });
  }

  bindTouch() {
    if (!this.isTouch) return;
    $("touch").classList.remove("hidden");
    const stick = $("stick"), knob = $("knob");
    let stickId = null;
    const start = (e) => {
      stickId = e.pointerId;
      stick.setPointerCapture(e.pointerId);
      this.updateStick(e);
    };
    const move = (e) => { if (e.pointerId === stickId) this.updateStick(e); };
    const end = (e) => {
      if (e.pointerId !== stickId) return;
      stickId = null;
      this.touchX = 0; this.touchY = 0;
      knob.style.transform = "translate(0px,0px)";
    };
    this.updateStick = (e) => {
      const r = stick.getBoundingClientRect();
      let dx = e.clientX - (r.left + r.width / 2);
      let dy = e.clientY - (r.top + r.height / 2);
      const max = r.width * 0.38;
      const len = Math.hypot(dx, dy) || 1;
      if (len > max) { dx = dx / len * max; dy = dy / len * max; }
      knob.style.transform = `translate(${dx}px,${dy}px)`;
      this.touchX = dx / max;
      this.touchY = dy / max;
      if (this.touchY < -0.45) this.jumpQueued = true;
    };
    stick.addEventListener("pointerdown", start);
    stick.addEventListener("pointermove", move);
    stick.addEventListener("pointerup", end);
    stick.addEventListener("pointercancel", end);
    $("btnJump").addEventListener("pointerdown", (e) => { e.preventDefault(); this.touchJump = true; this.jumpQueued = true; });
    $("btnJump").addEventListener("pointerup", () => { this.touchJump = false; });
    $("btnUse").addEventListener("pointerdown", (e) => {
      e.preventDefault();
      this.touchAim = true;
      const held = this.heldItem();
      if (held && held.kind === "hook") { this.updateAim(); this.fireHook(); return; }
      this.touchUse = true;
    });
    $("btnUse").addEventListener("pointerup", () => { this.touchUse = false; });
    const act = $("btnAct");
    if (act) act.addEventListener("pointerdown", (e) => { e.preventDefault(); this.actButton(); });
    $("btnInv").addEventListener("click", () => this.ui.openInventory());
    $("btnCraft").addEventListener("click", () => this.ui.openCraft());
    $("btnMap").addEventListener("click", () => this.ui.openMap());
    this.canvas.addEventListener("pointerdown", (e) => {
      if (e.pointerType === "mouse" || this.screen !== "play" || this.paused) return;
      this.mouse.sx = e.clientX;
      this.mouse.sy = e.clientY;
      this.touchAim = true;
      this.tapUse = 0.22;
      this.updateAim();
    });
  }

  readInput() {
    const blocked = this.screen !== "play" || this.paused || this.chatting || this.ui.panelKind;
    const k = this.keys;
    const input = {
      left: !blocked && (k.has("KeyA") || k.has("ArrowLeft") || this.touchX < -0.3),
      right: !blocked && (k.has("KeyD") || k.has("ArrowRight") || this.touchX > 0.3),
      down: !blocked && (k.has("KeyS") || k.has("ArrowDown") || this.touchY > 0.55),
      jumpHeld: !blocked && (k.has("Space") || k.has("KeyW") || k.has("ArrowUp") || this.touchJump || this.touchY < -0.4),
      jumpPressed: !blocked && this.jumpQueued,
      useHeld: !blocked && (this.useHeld || this.touchUse || this.tapUse > 0),
    };
    this.jumpQueued = false;
    return input;
  }

  heldItem() {
    const s = this.local && this.local.selectedItem;
    return s ? ITEMS[s.id] : null;
  }

  /* one touch button for the hook and for doors, chests and people */
  actButton() {
    if (this.screen !== "play" || this.paused || this.chatting || this.ui.panelKind) return;
    const held = this.heldItem();
    if (held && held.kind === "hook") {
      this.touchAim = true;
      this.updateAim();
      this.fireHook();
      return;
    }
    this.interact();
  }

  updateAim() {
    if (!this.local) return;
    if (this.isTouch && this.touchAim) {
      const p = this.local;
      const held = this.heldItem();
      if (held && held.kind === "hook") {
        /* the hook goes where the stick points, or straight ahead */
        const tilt = Math.hypot(this.touchX, this.touchY);
        let dx = tilt > 0.3 ? this.touchX : p.facing;
        let dy = tilt > 0.3 ? this.touchY : -0.35;
        const len = Math.hypot(dx, dy) || 1;
        dx /= len; dy /= len;
        const far = (held.reach || 26) * 0.7 * 16;
        this.aim = { x: p.x + p.w / 2 + dx * far, y: p.y + p.h / 2 + dy * far };
        this.mouse.x = this.aim.x;
        this.mouse.y = this.aim.y;
        return;
      }
      const e = this.nearestEnemy(p.x + p.w / 2, p.y + p.h / 2, 300);
      if (e) {
        this.aim = { x: e.x + e.w / 2, y: e.y + e.h / 2 };
      } else {
        const s = p.selectedItem;
        const it = s ? ITEMS[s.id] : null;
        const reach = it && (it.kind === "block" || it.kind === "wall" || it.kind === "furniture") ? 3 : 4;
        this.aim = { x: p.x + p.w / 2 + p.facing * reach * 16, y: p.y + p.h / 2 + 16 };
      }
    } else {
      this.aim = { x: this.cam.x + this.mouse.sx / this.zoom, y: this.cam.y + this.mouse.sy / this.zoom };
    }
    this.mouse.x = this.aim.x;
    this.mouse.y = this.aim.y;
  }

  /* ================= loop ================= */
  loop(now) {
    const dtRaw = Math.min(0.05, (now - this.last) / 1000 || 0.016);
    this.last = now;
    this.time += dtRaw;
    if (this.tapUse > 0) this.tapUse = Math.max(0, this.tapUse - dtRaw);
    this.update(dtRaw);
    this.render();
    this.ui.tick(dtRaw, now);
    requestAnimationFrame((t) => this.loop(t));
  }

  dayFactor() {
    const sun = Math.sin((this.dayTime - 0.25) * Math.PI * 2);
    return clamp((sun + 0.22) / 1.22, 0, 1);
  }
  isNight() { return this.dayFactor() < 0.28; }

  update(dt) {
    if (this.screen === "title") {
      this.updateCamera(dt, true);
      return;
    }
    if (!this.world || !this.local) return;
    if (this.paused || this.chatting) {
      this.net.tick(dt);
      return;
    }
    this.tapUse = Math.max(0, this.tapUse - dt);
    this.updateAim();
    const input = this.readInput();
    this.net.tick(dt);
    this.local.update(this, dt, input);
    this.updateHook(dt);
    for (const e of this.enemies) e.update(this, dt);
    this.enemies = this.enemies.filter((e) => !e.dead);
    if (this.activeBoss && this.activeBoss.dead) this.activeBoss = null;
    for (const pr of this.projectiles) pr.update(this, dt);
    this.projectiles = this.projectiles.filter((p) => !p.dead);
    for (const d of this.drops) d.update(this, dt);
    this.drops = this.drops.filter((d) => !d.dead);
    for (const n of this.npcs) n.update(this, dt);
    this.updateParticles(dt);
    this.updateSpawns(dt);
    this.updateStory(dt);
    this.updateWeather(dt);
    this.updateCamera(dt);
    this.updateMusic(dt);
    this.dayTime = (this.dayTime + (this.multiplayer && !this.net.isHost && this.net.connected ? 0 : dt / DAY_SECONDS)) % 1;
    if (this.net.connected) {
      this.net.sendPlayer(this.local, performance.now());
      if (this.net.isHost) this.net.sendTime(this.dayTime, performance.now());
    }
    this.mine = this.local.mine;
    this.saveTimer -= dt;
    if (this.saveTimer <= 0) { this.saveTimer = 25; this.saveGame(); }
    this.lightTimer -= dt;
    this.exploreTimer -= dt;
    if (this.exploreTimer <= 0) { this.exploreTimer = 0.35; this.markExplored(); }
  }

  updateCamera(dt, title = false) {
    if (title) {
      this.cam.x = this.time * 12;
      return;
    }
    if (!this.local || !this.world) return;
    const vw = this.canvas.width / this.zoom, vh = this.canvas.height / this.zoom;
    const p = this.local;
    const aimDX = clamp((this.aim ? this.aim.x : p.x) - (p.x + p.w / 2), -120, 120);
    const aimDY = clamp((this.aim ? this.aim.y : p.y) - (p.y + p.h / 2), -80, 80);
    const tx = p.x + p.w / 2 + aimDX * 0.35 - vw / 2;
    const ty = p.y + p.h / 2 + aimDY * 0.25 - vh / 2;
    const k = 1 - Math.pow(0.001, dt);
    this.cam.x = lerp(this.cam.x, clamp(tx, 0, this.world.w * 16 - vw), k);
    this.cam.y = lerp(this.cam.y, clamp(ty, 0, this.world.h * 16 - vh), k);
    if (!Number.isFinite(this.cam.x)) this.cam.x = 0;
    if (!Number.isFinite(this.cam.y)) this.cam.y = 0;
    if (this.screenShake > 0) this.screenShake = Math.max(0, this.screenShake - dt * 22);
  }

  /* ================= mining and building ================= */
  tileTarget(mx, my) {
    return { tx: Math.floor(mx / 16), ty: Math.floor(my / 16) };
  }
  inReach(p, tx, ty) {
    const cx = p.x + p.w / 2, cy = p.y + p.h / 2;
    return Math.hypot(tx * 16 + 8 - cx, ty * 16 + 8 - cy) <= REACH;
  }

  mineAt(p, mx, my, dt) {
    if (!this.world) return;
    const item = p.selectedItem ? ITEMS[p.selectedItem.id] : null;
    if (!item || !["pick", "axe", "hammer"].includes(item.kind)) return;
    const { tx, ty } = this.tileTarget(mx, my);
    if (!this.inReach(p, tx, ty)) return;
    if (item.kind === "hammer") {
      const wl = this.world.getWall(tx, ty);
      if (!wl) { this.mining = null; return; }
      const t = this.world.get(tx, ty);
      if (t) { this.mining = null; return; }
      if (!this.mining || this.mining.wall || this.mining.x !== tx || this.mining.y !== ty) {
        this.mining = { x: tx, y: ty, p: 0, wall: true };
      }
      this.mining.p += (item.power || 20) * dt;
      if (this.mining.p >= 30) {
        const drop = WALLS[wl] ? WALLS[wl].drop : null;
        this.world.setWall(tx, ty, 0, true);
        this.world.edits.set(tx + "," + ty, [this.world.get(tx, ty), 0]);
        this.net.sendTile(tx, ty, this.world.get(tx, ty), 0);
        if (drop) this.spawnDrop(drop, 1, tx * 16 + 8, ty * 16 + 8);
        this.audio.sfx("break");
        this.burst(tx * 16 + 8, ty * 16 + 8, "#8a7a68", 5, 40, 0.4);
        this.mining = null;
        this.ui.mapCacheDirty = true;
      }
      return;
    }
    const t = this.world.get(tx, ty);
    const def = TILES[t];
    if (!def || t === T.AIR || def.liquid || t === T.BEDROCK) { this.mining = null; return; }
    const tree = [T.WOOD, T.GLADE_WOOD, T.LEAVES].includes(t);
    const rock = !tree;
    let power = item.power || 20;
    if (item.kind === "axe" && tree) power *= 2.2;
    else if (item.kind === "pick" && rock) power *= 1.25;
    else power *= 0.55;
    if (!this.mining || this.mining.wall || this.mining.x !== tx || this.mining.y !== ty) {
      this.mining = { x: tx, y: ty, p: 0, wall: false };
    }
    this.mining.p += power * dt;
    this.local.mine = this.mining;
    if (Math.random() < dt * 18) this.burst(tx * 16 + 8, ty * 16 + 8, def.c3, 1, 35, 0.3, true);
    if (this.mining.p >= (def.hp || 20)) {
      this.breakTile(tx, ty, p);
      this.mining = null;
      this.local.mine = null;
    }
  }

  breakTile(x, y, who) {
    const t = this.world.get(x, y);
    if (!t || t === T.AIR || t === T.BEDROCK) return;
    const def = TILES[t];
    if (!def) return;
    if (t === T.CHEST) {
      const items = this.world.chests.get(x + "," + y) || [];
      for (const s of items) if (s) this.spawnDrop(s.id, s.n, x * 16 + 8, y * 16 + 4, 0.4);
    }
    if (t === T.DOOR) {
      const other = this.world.get(x, y - 1) === T.DOOR ? y - 1 : y + 1;
      this.world.set(x, other, T.AIR, this.world.getWall(x, other), true);
      this.net.sendTile(x, other, T.AIR, this.world.getWall(x, other));
    }
    if (t === T.HELLSTONE) this.setFlag("hellstoneMined");
    if (t === T.EMBER_ORE) this.setFlag("emberOreMined");
    const drop = def.drop;
    this.world.set(x, y, T.AIR, this.world.getWall(x, y), true);
    this.net.sendTile(x, y, T.AIR, this.world.getWall(x, y));
    if (drop) this.spawnDrop(drop, 1, x * 16 + 8, y * 16 + 8, 0.25);
    this.burst(x * 16 + 8, y * 16 + 8, def.c1, 8, 70, 0.5);
    this.burst(x * 16 + 8, y * 16 + 8, def.c3, 4, 40, 0.35);
    this.audio.sfx("break");
    this.ui.mapCacheDirty = true;
    this.lightTimer = 0;
    if (who) who.mined = (who.mined || 0) + 1;
  }

  canPlaceAt(p, tx, ty, item, preview = false) {
    const world = this.world;
    if (!this.inReach(p, tx, ty)) return false;
    if (tx < 1 || ty < 1 || tx >= world.w - 1 || ty >= world.h - 2) return false;
    if (item.kind === "wall") {
      const wl = world.getWall(tx, ty);
      if (wl) return false;
      const t = world.get(tx, ty);
      if (t && !TILES[t].liquid) return false;
      return true;
    }
    const t = world.get(tx, ty);
    if (t && !TILES[t].liquid) return false;
    if (tx > 0 && ty > 0) {
      for (const pl of this.allPlayers()) {
        if (aabb(tx * 16, ty * 16, 16, 16, pl.x, pl.y, pl.w, pl.h)) return false;
      }
      for (const n of this.npcs) if (aabb(tx * 16, ty * 16, 16, 16, n.x, n.y, n.w, n.h)) return false;
    }
    if (item.place === T.DOOR) {
      const gy = world.surface[tx];
      if (ty > gy + 1) return false;
      if (world.get(tx, ty - 1) && !TILES[world.get(tx, ty - 1)].liquid) return false;
      return true;
    }
    /* something to hold on to */
    const support = world.solidRaw(tx, ty + 1) || world.solidRaw(tx - 1, ty) || world.solidRaw(tx + 1, ty) || world.solidRaw(tx, ty - 1)
      || world.getWall(tx, ty) || TILES[world.get(tx, ty - 1)]?.platform;
    if (item.place === T.TORCH || item.place === T.LANTERN) return !!support;
    if (!support) return false;
    return true;
  }

  placeAt(p, mx, my) {
    const s = p.selectedItem;
    if (!s) return;
    const it = ITEMS[s.id];
    if (!it) return;
    const { tx, ty } = this.tileTarget(mx, my);
    if (!this.canPlaceAt(p, tx, ty, it)) {
      if (!this.inReach(p, tx, ty)) this.ui.toast("Too far away.");
      return;
    }
    if (it.kind === "wall") {
      this.world.setWall(tx, ty, it.wall, true);
      this.net.sendTile(tx, ty, this.world.get(tx, ty), it.wall);
      this.audio.sfx("place");
    } else {
      const tile = it.place;
      if (!tile) return;
      if (tile === T.DOOR) {
        this.world.set(tx, ty, T.DOOR, this.world.getWall(tx, ty), true);
        this.world.set(tx, ty - 1, T.DOOR, this.world.getWall(tx, ty - 1), true);
        this.net.sendTile(tx, ty, T.DOOR, this.world.getWall(tx, ty));
        this.net.sendTile(tx, ty - 1, T.DOOR, this.world.getWall(tx, ty - 1));
      } else {
        this.world.set(tx, ty, tile, this.world.getWall(tx, ty), true);
        this.net.sendTile(tx, ty, tile, this.world.getWall(tx, ty));
      }
      if (tile === T.ANVIL) this.setFlag("hasAnvil");
      this.audio.sfx("place");
    }
    p.removeItem(s.id, 1);
    p.updateHeld();
    this.ui.markHotbar();
    this.burst(tx * 16 + 8, ty * 16 + 8, it.c3, 4, 30, 0.3);
    this.ui.mapCacheDirty = true;
    this.lightTimer = 0;
  }

  /* ================= interactions ================= */
  allPlayers() {
    const arr = this.local ? [this.local] : [];
    for (const p of this.net.remote.values()) arr.push(p);
    return arr;
  }

  findInteractable(p) {
    if (!this.world) return null;
    const cx = p.x + p.w / 2, cy = p.y + p.h / 2;
    let best = null, bestD = 100;
    for (const n of this.npcs) {
      const d = Math.hypot(n.x + 7 - cx, n.y + 15 - cy);
      if (d < 86 && d < bestD) { bestD = d; best = { kind: "npc", npc: n, label: "E — Talk to " + n.name.split(" ")[0] }; }
    }
    const tx = Math.floor(cx / 16), ty = Math.floor(cy / 16);
    for (let y = ty - 3; y <= ty + 3; y++) {
      for (let x = tx - 3; x <= tx + 3; x++) {
        const d = Math.hypot(x * 16 + 8 - cx, y * 16 + 8 - cy);
        if (d > 84) continue;
        const t = this.world.get(x, y);
        if (t === T.DOOR) {
          const ty2 = this.world.get(x, y + 1) === T.DOOR ? y + 1 : y;
          if (d < bestD) { bestD = d; best = { kind: "door", x, y: ty2, label: "E — Open / close the door" }; }
        } else if (t === T.CHEST) {
          if (d < bestD) { bestD = d; best = { kind: "chest", x, y, key: x + "," + y, label: "E — Open the chest" }; }
        } else if (t === T.BED) {
          if (d < bestD) { bestD = d; best = { kind: "bed", x, y, label: "E — Set your home point" }; }
        } else if (t === T.WORKBENCH || t === T.ANVIL || t === T.FURNACE) {
          if (d < bestD) {
            bestD = d;
            const nm = t === T.WORKBENCH ? "workbench" : t === T.ANVIL ? "anvil" : "furnace";
            best = { kind: "station", x, y, station: nm, label: "C — Craft at the " + nm };
          }
        }
      }
    }
    return best;
  }

  interact() {
    const p = this.local;
    if (!p || p.dead) return;
    const near = this.findInteractable(p);
    if (!near) {
      this.ui.toast("Nothing to use here. Build a door, a chest or a bed.", "info");
      return;
    }
    this.audio.sfx("click");
    if (near.kind === "npc") {
      if (near.npc.id === "wren") this.setFlag("talkedWren");
      if (near.npc.id === "cinder") this.setFlag("talkedCinder");
      this.ui.openDialogue(near.npc);
    } else if (near.kind === "door") {
      this.world.toggleDoor(near.x, near.y);
      this.net.sendTile(near.x, near.y, T.DOOR, this.world.getWall(near.x, near.y));
      this.audio.sfx("place");
    } else if (near.kind === "chest") {
      if (this.world.getWall(near.x, near.y) === W.DUNGEON || Math.abs(near.x - this.world.archiveX) < 50 && this.world.getWall(near.x, near.y) === W.DUNGEON) {
        this.setFlag("archiveChest");
      }
      if (!this.world.chests.has(near.key)) this.world.chests.set(near.key, []);
      this.ui.openChest(near.key);
    } else if (near.kind === "bed") {
      this.home = { x: near.x * 16 + 2, y: near.y * 16 - p.h };
      this.setFlag("bedSet");
      p.hp = p.maxHp;
      this.audio.sfx("heal");
      this.ui.toast("Your home point is set.");
      this.burst(near.x * 16 + 8, near.y * 16, "#ffd06a", 10, 40, 0.6);
    } else if (near.kind === "station") {
      this.ui.openCraft();
    }
  }

  dropSelected() {
    const p = this.local;
    const s = p.selectedItem;
    if (!s) return;
    const taken = p.takeSlot(p.selected, 1);
    if (!taken) return;
    const d = this.spawnDrop(taken.id, taken.n, p.x + p.w / 2 + p.facing * 18, p.y + 4, 0);
    if (d) { d.pickupDelay = 2.2; d.vx = p.facing * 160; d.vy = -140; }
    p.updateHeld();
    this.ui.markHotbar();
    this.audio.sfx("place");
  }

  /* ================= combat and effects ================= */
  nearestEnemy(x, y, range) {
    let best = null, bd = range * range;
    for (const e of this.enemies) {
      if (e.dead) continue;
      const dx = e.x + e.w / 2 - x, dy = e.y + e.h / 2 - y;
      const d = dx * dx + dy * dy;
      if (d < bd) { bd = d; best = e; }
    }
    return best;
  }

  playersNear(entity, range) {
    const p = this.local;
    if (!p || p.dead) return [];
    const d = Math.hypot(p.x - entity.x, p.y - entity.y);
    return d < range ? [p] : [];
  }

  slash(p, it, ang) {
    const cx = p.x + p.w / 2, cy = p.y + p.h / 2;
    let hit = 0;
    for (const e of this.enemies) {
      if (e.dead) continue;
      const ex = e.x + e.w / 2, ey = e.y + e.h / 2;
      const d = Math.hypot(ex - cx, ey - cy);
      if (d > (it.reach || 2.6) * 16 + e.w * 0.5) continue;
      let da = Math.atan2(ey - cy, ex - cx) - ang;
      while (da > Math.PI) da -= Math.PI * 2;
      while (da < -Math.PI) da += Math.PI * 2;
      if (Math.abs(da) > 1.35 && d > 20) continue;
      e.hurt(it.dmg, cx, this, p);
      if (it.fire) this.burst(ex, ey, "#ff9a4a", 6, 60, 0.4);
      hit++;
    }
    for (let i = 0; i < 7; i++) {
      const a = ang - 0.9 + (i / 6) * 1.8;
      this.particles.push({
        x: cx + Math.cos(a) * (it.reach || 2.4) * 12,
        y: cy + Math.sin(a) * (it.reach || 2.4) * 12,
        vx: Math.cos(a) * 40, vy: Math.sin(a) * 40 - 10,
        life: 0.24, max: 0.24, color: it.c3, size: 2, grav: 0,
      });
    }
    if (hit) this.screenShake = Math.max(this.screenShake, 3);
  }

  burst(x, y, color, n = 6, speed = 60, life = 0.4, small = false) {
    if (this.particles.length > 700) return;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = speed * (0.3 + Math.random() * 0.9);
      this.particles.push({
        x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - (small ? 0 : 30),
        life: life * (0.6 + Math.random() * 0.7), max: life,
        color, size: small ? 1 : Math.random() < 0.25 ? 3 : 2,
        grav: small ? 30 : 220, glow: !small,
      });
    }
  }

  addFloat(x, y, text, color) {
    this.floats.push({ x, y, text, color, life: 0.9, vy: -34 });
    if (this.floats.length > 50) this.floats.shift();
  }

  updateParticles(dt) {
    for (const p of this.particles) {
      p.life -= dt;
      p.vy += (p.grav || 0) * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.985;
    }
    this.particles = this.particles.filter((p) => p.life > 0);
    for (const f of this.floats) { f.life -= dt; f.y += f.vy * dt; f.vy *= 0.94; }
    this.floats = this.floats.filter((f) => f.life > 0);
        }

  explode(x, y, radius, dmg, friendly, owner) {
    this.screenShake = 12;
    this.audio.sfx("explode");
    this.burst(x, y, "#ffb03a", 30, 240, 0.7);
    this.burst(x, y, "#ffe08a", 16, 160, 0.5);
    for (const e of this.enemies) {
      if (e.dead) continue;
      const d = Math.hypot(e.x + e.w / 2 - x, e.y + e.h / 2 - y);
      if (d < radius) e.hurt(dmg * (1 - d / radius * 0.55), x, this, owner);
    }
    if (!friendly) {
      const p = this.local;
      if (p && Math.hypot(p.x + p.w / 2 - x, p.y + p.h / 2 - y) < radius) p.damage(dmg * 0.7, x, this);
    }
    if (owner !== this.local) return;
    const tx = Math.floor(x / 16), ty = Math.floor(y / 16);
    const r = Math.ceil(radius / 16);
    for (let yy = ty - r; yy <= ty + r; yy++) {
      for (let xx = tx - r; xx <= tx + r; xx++) {
        if (Math.hypot(xx * 16 - x, yy * 16 - y) > radius) continue;
        const t = this.world.get(xx, yy);
        if (!t || t === T.BEDROCK || t === T.CHEST || t === T.LAVA || t === T.WATER) continue;
        const def = TILES[t];
        if (!def || (def.hp || 20) > 70) continue;
        if (Math.random() < 0.55) this.breakTile(xx, yy, this.local);
        else this.burst(xx * 16 + 8, yy * 16 + 8, def.c1, 3, 50, 0.4);
      }
    }
  }

  spawnDrop(id, n, x, y, pickupDelay = 0.25) {
    if (!ITEMS[id]) return null;
    const d = new Drop("item", x, y, { id, n });
    d.pickupDelay = pickupDelay;
    this.drops.push(d);
    return d;
  }

  /* ================= story ================= */
  setFlag(name, value = true) {
    if (!this.local) return;
    if (this.local.flags[name] === value) return;
    this.local.flags[name] = value;
    this.saveTimer = Math.min(this.saveTimer, 2);
  }

  updateStory(dt) {
    this.questTimer -= dt;
    if (this.questTimer > 0) return;
    this.questTimer = QUEST_CHECK;
    const p = this.local;
    /* discover the endgame places */
    if (this.world) {
      const cx = p.x + p.w / 2, cy = p.y + p.h / 2;
      if (!p.flags.foundFortress) {
        const altar = this.world.nearTile(cx, cy, T.EMBER_ALTAR, 9);
        const brick = p.y / 16 > 255 && this.world.nearTile(cx, cy, T.EMBER_BRICK, 5);
        if (altar || brick) {
          this.setFlag("foundFortress");
          this.ui.toast("You found the Ember Fortress.", "good");
          this.audio.sfx("quest");
        }
      }
      if (!p.flags.foundShrine && this.world.nearTile(cx, cy, T.DAWN_ALTAR, 9)) {
        this.setFlag("foundShrine");
        this.ui.toast("You found the Dawn Altar.", "good");
        this.audio.sfx("quest");
      }
    }
    /* NPC arrivals */
    for (const def of Object.values(NPCS)) {
      if (this.npcs.some((n) => n.id === def.id)) continue;
      if (def.always) continue;
      if (!def.arrive || !def.arrive(p)) continue;
      const base = this.world.spawn;
      const idx = this.npcs.length;
      let x = base.x + 90 + idx * 42;
      x = clamp(x, 10, this.world.w * 16 - 20);
      const tx = Math.floor(x / 16);
      let y = this.findGround(tx, this.world.surface[tx] - 4, 60);
      if (y === null) y = base.y;
      this.npcs.push(new NpcActor(def.id, x, y));
      this.ui.toast(def.name + " has arrived at camp.", "good");
      this.audio.sfx("quest");
    }
    /* quest advance */
    const qi = this.questIndexSafe();
    if (qi > this.questSeen) {
      this.questSeen = qi;
      if (qi < QUESTS.length) {
        this.ui.toast("New chapter: " + QUESTS[qi].chapter + " — " + QUESTS[qi].title, "good");
        this.audio.sfx("quest");
        this.saveGame();
      } else if (p.flags.firstrootKilled && !this.endingShown && this.endingTimer <= 0) {
        this.endingTimer = 3.4;
      }
    }
    if (this.endingTimer > 0) {
      this.endingTimer -= QUEST_CHECK;
      if (this.endingTimer <= 0 && !this.endingShown) this.showEnding();
    }
  }

  showEnding() {
    this.endingShown = true;
    this.screen = "ending";
    this.paused = true;
    this.audio.music("ending");
    this.ui.showEnding();
    this.saveGame();
    this.burst(this.local.x + 20, this.local.y, "#ffe27a", 40, 200, 1.2);
  }

  closeEnding() {
    this.ui.hideEnding();
    this.screen = "play";
    this.paused = false;
    this.audio.music(this.musicMode());
  }

  /* ================= boss ================= */
  summonBoss(item, player) {
    if (this.activeBoss && !this.activeBoss.dead) {
      this.ui.toast("Something is already awake.");
      return;
    }
    const bossDef = BOSSES[item.boss];
    if (!bossDef) return;
    const tx = Math.floor(player.x / 16);
    const depth = player.y / 16;
    const biome = this.world.biomeAt(tx);
    if (item.where === "night") {
      if (!this.isNight()) { this.ui.toast("The summon needs the open night sky. Wait for the sun to set.", "bad"); return; }
      if (!this.world.openSky(player.x, player.y - 24)) { this.ui.toast("You need open sky above you — step outside.", "bad"); return; }
    } else if (item.where === "ash") {
      if (biome !== BIOME_ID.ASH) { this.ui.toast("This summon only works in the Ashlands, west of the camp.", "bad"); return; }
    } else if (item.where === "under") {
      if (depth < 255) { this.ui.toast("This summon only works deep in the Underworld.", "bad"); return; }
    } else if (item.where === "ember") {
      const nearAltar = this.world.nearTile(player.x + player.w / 2, player.y + player.h / 2, T.EMBER_ALTAR, 8);
      if (depth < 255 || !nearAltar) {
        this.ui.toast("Use this at the Ember Altar in the fortress below the camp.", "bad");
        return;
      }
    } else if (item.where === "dawn") {
      const nearAltar = this.world.nearTile(player.x + player.w / 2, player.y + player.h / 2, T.DAWN_ALTAR, 8);
      if (!nearAltar) {
        this.ui.toast("Use this at the Dawn Altar in the lowest room of the Sunken Archive.", "bad");
        return;
      }
    }
    player.removeItem(item.id, 1);
    player.updateHeld();
    this.ui.markHotbar();
    const spawnX = clamp(player.x + 110, 30, this.world.w * 16 - 100);
    let y = this.findGround(Math.floor(spawnX / 16), player.y / 16 - 8, 90);
    if (y === null) y = player.y;
    const boss = new Boss(item.boss, spawnX, y - 150);
    if (item.boss === "gaze") { boss.y = player.y - 160; }
    boss.intro = 2.4;
    this.enemies.push(boss);
    this.activeBoss = boss;
    this.screenShake = 14;
    this.audio.sfx("boss");
    this.audio.music("boss");
    for (const line of bossDef.lines) this.ui.toast(line, "boss");
    this.burst(spawnX + boss.w / 2, y - 40, bossDef.colors[2], 24, 180, 0.9);
  }

  onEnemyKilled(enemy, player) {
    if (enemy.isBoss) {
      this.defeatBoss(enemy, player);
      return;
    }
    this.audio.sfx("die");
    this.burst(enemy.x + enemy.w / 2, enemy.y + enemy.h / 2, enemy.colors[2], 12, 100, 0.6);
    const [cmin, cmax] = enemy.coins;
    const coins = randInt(Math.random, cmin, cmax);
    if (coins > 0) {
      const d = new Drop("coin", enemy.x, enemy.y, { coins });
      this.drops.push(d);
    }
    for (const drop of enemy.drops) {
      if (Math.random() > (drop.chance ?? 1)) continue;
      const n = randInt(Math.random, drop.min || 1, drop.max || 1);
      const d = new Drop("item", enemy.x, enemy.y, { id: drop.id, n });
      this.drops.push(d);
    }
    if (Math.random() < 0.1) this.drops.push(new Drop("heart", enemy.x, enemy.y, { heal: 15 }));
    if (Math.random() < 0.09) this.drops.push(new Drop("mana", enemy.x, enemy.y, {}));
    if (player) player.dealt = (player.dealt || 0) + 1;
  }

  defeatBoss(boss, player) {
    const def = BOSSES[boss.bossId];
    const flags = {
      gloop: "gloopKilled", gaze: "gazeKilled", coil: "coilKilled", warden: "wardenKilled",
      emberking: "emberkingKilled", firstroot: "firstrootKilled",
    };
    this.setFlag(flags[boss.bossId]);
    this.activeBoss = null;
    this.screenShake = 18;
    this.audio.sfx("explode");
    this.audio.sfx("quest");
    this.audio.music(this.musicMode());
    this.burst(boss.x + boss.w / 2, boss.y + boss.h / 2, def.colors[2], 40, 260, 1.1);
    const drops = def.drops || [];
    const counts = { gel: 25, lens: 5, bone: 12, sunsteel_bar: 5, ember_bar: 6, dawnstone: 8 };
    drops.forEach((id, i) => {
      if (!ITEMS[id]) return;
      const n = counts[id] || 1;
      const d = new Drop("item", boss.x + boss.w / 2 + (i - 1) * 18, boss.y, { id, n });
      d.pickupDelay = 0.4;
      d.vx = (i - 1) * 70;
      this.drops.push(d);
    });
    const bounty = def.id === "firstroot" ? 800 : def.id === "emberking" ? 500 : def.id === "warden" ? 300 : 120;
    this.drops.push(new Drop("coin", boss.x + boss.w / 2, boss.y, { coins: bounty }));
    this.ui.toast(def.name + " is defeated.", "boss");
    this.saveGame();
    if (boss.bossId === "firstroot" && !this.endingShown) this.endingTimer = 4;
  }

  /* ================= death and save ================= */
  onPlayerDeath() {
    this.screen = "dead";
    this.paused = true;
    const p = this.local;
    const lost = Math.floor(p.coins * 0.1);
    p.coins -= lost;
    if (lost > 0) this.drops.push(new Drop("coin", p.x, p.y, { coins: lost }));
    this.ui.showDeath(lost > 0 ? "You dropped " + lost + " coins. Your home point still waits." : "The world is quiet for a moment.");
    this.saveGame();
  }

  respawn() {
    if (!this.local) return;
    const p = this.local;
    p.dead = false;
    p.hp = p.maxHp;
    p.mana = p.maxMana;
    p.invuln = 3;
    p.x = (this.home || this.world.spawn).x;
    p.y = (this.home || this.world.spawn).y;
    let guard = 0;
    while (guard++ < 100 && this.world.solidRaw(Math.floor((p.x + p.w / 2) / 16), Math.floor((p.y + p.h / 2) / 16))) p.y -= 16;
    this.ui.hideScreens();
    this.ui.showHUD();
    this.screen = "play";
    this.paused = false;
    this.audio.music(this.musicMode());
    this.saveGame();
  }

  saveGame() {
    if (!this.local || !this.world) return false;
    /* a guest never owns the world; a host who shares their own world keeps saving it */
    if (this.multiplayer && !this.sharedHostSave) return false;
    const p = this.local;
    const data = {
      v: 1, seed: this.world.seed, time: this.dayTime,
      player: {
        x: p.x, y: p.y, name: p.name, hp: p.hp, mana: p.mana,
        bonusHp: p.bonusHp, bonusMana: p.bonusMana, coins: p.coins,
        selected: p.selected, inv: p.inv, equipment: p.equipment, flags: p.flags,
        potions: p.potions, seedNum: this.world.seed,
      },
      world: { edits: this.world.editList(), chests: this.world.saveChests() },
      edits: this.world.editList(),
      chests: this.world.saveChests(),
      npcs: this.npcs.map((n) => ({ id: n.id, x: n.x, y: n.y })),
      explored: [...this.explored],
      home: this.home || this.world.spawn,
    };
    writeJSON(SAVE_KEY, data);
    return true;
  }

  saveAndTitle() {
    this.saveGame();
    this.audio.stopMusic();
    this.audio.music("menu");
    this.screen = "title";
    this.paused = true;
    this.ui.closePanel();
    this.ui.showTitle(!!this.savedGame());
    $("touch").classList.add("hidden");
  }

  leaveMultiplayer() {
    const hostKeepsWorld = !!this.sharedHostSave && this.net.mode === "direct";
    this.net.stop();
    this.multiplayer = false;
    this.sharedHostSave = false;
    if (hostKeepsWorld && this.world && this.local) {
      this.ui.closePanel();
      this.ui.updateNetBadge();
      this.toast("Room closed. You are on your own again.", "info");
      this.saveGame();
      return;
    }
    this.world = null;
    this.local = null;
    this.npcs = [];
    this.enemies = [];
    this.activeBoss = null;
    this.screen = "title";
    this.paused = true;
    this.ui.closePanel();
    this.ui.showTitle(!!this.savedGame());
    $("touch").classList.add("hidden");
    this.audio.music("menu");
  }

  /* ================= crafting, buying ================= */
  stationSet() {
    const set = new Set();
    const p = this.local;
    if (!p) return set;
    const cx = Math.floor((p.x + p.w / 2) / 16), cy = Math.floor((p.y + p.h / 2) / 16);
    for (let y = cy - 6; y <= cy + 6; y++) {
      for (let x = cx - 8; x <= cx + 8; x++) {
        const t = this.world.get(x, y);
        if (t === T.WORKBENCH) set.add("workbench");
        else if (t === T.ANVIL) set.add("anvil");
        else if (t === T.FURNACE) set.add("furnace");
      }
    }
    return set;
  }

  craftRecipe(r) {
    const p = this.local;
    const stations = this.stationSet();
    if (r.at && !stations.has(r.at) && !(r.at === "workbench" && stations.has("anvil"))) {
      this.ui.toast("You need a " + r.at + " nearby.");
      return false;
    }
    for (const [id, n] of Object.entries(r.need)) if (p.countItem(id) < n) { this.ui.toast("Not enough " + (ITEMS[id] ? ITEMS[id].name : id) + "."); return false; }
    for (const [id, n] of Object.entries(r.need)) p.removeItem(id, n);
    const left = p.addItem(r.out, r.n);
    if (left > 0) {
      for (let i = 0; i < left; i++) this.spawnDrop(r.out, 1, p.x, p.y - 10, 0.6);
    }
    if (r.out === "workbench") this.setFlag("craftedWorkbench");
    if (r.out === "iron_bar") this.setFlag("ironBar");
    if (r.out === "anvil") this.setFlag("hasAnvil");
    if (r.out === "gel_crown") this.setFlag("craftedCrown");
    if (r.out === "iron_broadsword") this.setFlag("craftedIronSword");
    if (r.out === "sightless_lens") this.setFlag("craftedLens");
    if (r.out === "worm_bait") this.setFlag("craftedBait");
    if (r.out === "ashen_sigil") this.setFlag("craftedSigil");
    if (r.out === "ember_crown") this.setFlag("craftedEmberCrown");
    if (r.out === "dawn_sigil") this.setFlag("craftedDawnSigil");
    this.audio.sfx("craft");
    this.ui.markHotbar();
    this.ui.mapCacheDirty = true;
    return true;
  }

  buyItem(shopEntry) {
    const p = this.local;
    if (p.coins < shopEntry.price) { this.ui.toast("Not enough coins."); return false; }
    const n = shopEntry.n || 1;
    p.coins -= shopEntry.price;
    const left = p.addItem(shopEntry.id, n);
    if (left > 0) this.spawnDrop(shopEntry.id, left, p.x, p.y, 0.6);
    p.updateHeld();
    this.audio.sfx("coin");
    this.ui.markHotbar();
    return true;
  }

  equipmentSlotFor(it) {
    if (!it) return null;
    if (it.kind === "armor") return it.slot;
    if (it.kind === "accessory") {
      if (!this.local.equipment.acc1) return "acc1";
      if (!this.local.equipment.acc2) return "acc2";
      return "acc1";
    }
    return null;
  }

  /* ================= spawns ================= */
  findGround(tx, tyStart, range) {
    const start = Math.max(1, Math.floor(tyStart));
    for (let y = start; y < Math.min(this.world.h - 2, start + range); y++) {
      if (this.world.solidRaw(tx, y) && !this.world.solidRaw(tx, y - 1) && !this.world.solidRaw(tx, y - 2)) {
        return y * 16 - 30;
      }
    }
    for (let y = start; y > Math.max(1, start - range); y--) {
      if (this.world.solidRaw(tx, y) && !this.world.solidRaw(tx, y - 1) && !this.world.solidRaw(tx, y - 2)) {
        return y * 16 - 30;
      }
    }
    return null;
  }

  updateSpawns(dt) {
    if (this.debugNoSpawn || !this.local || this.local.dead) return;
    this.spawnTimer -= dt;
    if (this.spawnTimer > 0) return;
    this.spawnTimer = 1.9;
    if (this.enemies.length >= 20) return;
    const p = this.local;
    const depth = p.y / 16;
    const tx = Math.floor(p.x / 16);
    const biome = this.world.biome[tx];
    const night = this.isNight();
    let pool;
    const dungeon = this.world.getWall(tx, Math.floor(p.y / 16)) === W.DUNGEON || Math.abs(tx - this.world.archiveX) < 55 && depth > this.world.surface[tx] + 20;
    if (depth > 262) pool = ["imp", "serpent", "imp", "bat"];
    else if (dungeon) pool = ["skeleton", "archer", "skeleton", "bat"];
    else if (depth > 120) pool = ["skeleton", "bat", "blueslime", "bat"];
    else if (biome === BIOME_ID.ASH) pool = night ? ["wraith", "crawler", "ashslime"] : ["crawler", "ashslime", "crawler"];
    else if (biome === BIOME_ID.GLADE) pool = ["thornling", "wasp", "thornling"];
    else if (night) pool = ["zombie", "eye", "gloom_bat", "zombie"];
    else pool = ["slime", "slime", "blueslime"];
    const type = pick(Math.random, pool);
    const side = Math.random() < 0.5 ? -1 : 1;
    const sx = clamp(p.x + side * (400 + Math.random() * 260), 30, this.world.w * 16 - 60);
    let sy;
    if (depth < 110) {
      const stx = Math.floor(sx / 16);
      sy = this.findGround(stx, this.world.surface[stx] - 3, 6);
    } else {
      sy = null;
      for (let i = 0; i < 24 && sy === null; i++) {
        const yy = Math.floor(p.y / 16 + (Math.random() - 0.5) * 24);
        const xx = Math.floor(sx / 16) + randInt(Math.random, -3, 3);
        if (xx < 4 || xx > this.world.w - 4) continue;
        if (!this.world.solidRaw(xx, yy) && !this.world.solidRaw(xx, yy - 1) && this.world.solidRaw(xx, yy + 1)) sy = yy * 16 - 30;
      }
    }
    if (sy === null) return;
    if (Math.hypot(sx - p.x, sy - p.y) < 230) return;
    if (Math.hypot(sx - this.world.spawn.x, sy - this.world.spawn.y) < 360) return;
    const e = new Enemy(type, sx, sy);
    this.enemies.push(e);
  }

  /* ================= weather and music ================= */
  updateWeather(dt) {
    this.weatherTimer -= dt;
    if (this.weatherTarget > 0) {
      if (this.weatherTimer <= 0) { this.weatherTarget = 0; this.weatherTimer = 150 + Math.random() * 260; }
    } else if (this.weatherTimer <= 0) {
      this.weatherTarget = 1;
      this.weatherTimer = 36 + Math.random() * 26;
      this.ui.toast("A soft rain begins.", "info");
    }
    this.world.weather = lerp(this.world.weather || 0, this.weatherTarget, dt * 0.25);
  }

  musicMode() {
    if (!this.local) return "menu";
    const depth = this.local.y / 16;
    if (this.activeBoss && !this.activeBoss.dead) return "boss";
    if (depth > 250) return "ash";
    if (depth > 120) return "deep";
    if (this.isNight()) return "night";
    return "day";
  }

  updateMusic(dt) {
    this.musicTimer -= dt;
    if (this.musicTimer > 0) return;
    this.musicTimer = 1.4;
    this.audio.music(this.musicMode());
  }

  /* ================= explore and UI glue ================= */
  markExplored(force = false) {
    if (!this.local || !this.world) return;
    const cx = Math.floor(this.local.x / 16 / 24);
    const cy = Math.floor(this.local.y / 16 / 24);
    for (let y = cy - 2; y <= cy + 2; y++) {
      for (let x = cx - 2; x <= cx + 2; x++) if (x >= 0 && y >= 0) this.explored.add(x + "," + y);
    }
  }

  toast(msg, kind) { this.ui.toast(msg, kind); }

  /* ================= render ================= */
  /* ================= trail hook ================= */
  fireHook() {
    const p = this.local;
    if (!p || !this.world || p.dead) return;
    const stack = p.selectedItem;
    const it = stack ? ITEMS[stack.id] : null;
    if (!it || it.kind !== "hook") return;
    if (this.hook.active) { this.releaseHook(); return; }
    const cx = p.x + p.w / 2, cy = p.y + p.h / 2;
    let dx = this.aim.x - cx, dy = this.aim.y - cy;
    const d = Math.hypot(dx, dy) || 1;
    dx /= d;
    dy /= d;
    const max = (it.reach || 26) * TS;
    let hit = null;
    for (let s = 10; s <= max; s += 4) {
      const x = cx + dx * s, y = cy + dy * s;
      if (this.world.solidRaw(Math.floor(x / TS), Math.floor(y / TS))) { hit = { x, y }; break; }
    }
    if (!hit) { this.ui.toast("The hook finds nothing to hold."); return; }
    this.hook.active = true;
    this.hook.attached = false;
    this.hook.x = cx;
    this.hook.y = cy;
    this.hook.tx = hit.x;
    this.hook.ty = hit.y;
    this.audio.sfx("swing");
  }

  releaseHook() {
    if (this.hook.active) this.audio.sfx("click");
    this.hook.active = false;
    this.hook.attached = false;
    this.hook.x = 0;
    this.hook.y = 0;
  }

  updateHook(dt) {
    const h = this.hook, p = this.local;
    if (!h.active || !p || !this.world) return;
    if (p.dead) { this.releaseHook(); return; }
    if (!h.attached) {
      const dx = h.tx - h.x, dy = h.ty - h.y;
      const d = Math.hypot(dx, dy);
      const step = 950 * dt;
      if (d <= step) { h.x = h.tx; h.y = h.ty; h.attached = true; }
      else { h.x += (dx / d) * step; h.y += (dy / d) * step; }
      return;
    }
    const cx = p.x + p.w / 2, cy = p.y + p.h / 2;
    const dx = h.x - cx, dy = h.y - cy;
    const d = Math.hypot(dx, dy);
    if (d < 26) { this.releaseHook(); return; }
    const sp = 330;
    p.vx = (dx / d) * sp;
    p.vy = (dy / d) * sp;
    p.onGround = false;
    if (Math.random() < dt * 10) this.burst(h.x, h.y, "#c8b898", 1, 20, 0.25);
  }

  drawHook(g) {
    const p = this.local, h = this.hook;
    if (!h.active || !p) return;
    const cx = p.x + p.w / 2, cy = p.y + p.h * 0.35;
    const mx = (cx + h.x) / 2 + Math.sin(this.time * 7) * 1.4;
    const my = (cy + h.y) / 2 + Math.cos(this.time * 6) * 1.4;
    g.save();
    g.strokeStyle = "#d8c9a0";
    g.lineWidth = 1.5;
    g.beginPath();
    g.moveTo(cx, cy);
    g.quadraticCurveTo(mx, my, h.x, h.y);
    g.stroke();
    g.fillStyle = "#cfc0a0";
    g.beginPath();
    g.arc(h.x, h.y, 3.2, 0, 7);
    g.fill();
    g.fillStyle = "#8a7a54";
    g.beginPath();
    g.arc(h.x, h.y, 1.6, 0, 7);
    g.fill();
    g.restore();
  }

  render() {
    const g = this.ctx;
    const cw = this.canvas.width, ch = this.canvas.height;
    g.imageSmoothingEnabled = false;
    if (this.screen === "title") {
      this.drawTitle(g, cw, ch);
      return;
    }
    if (!this.world || !this.local) {
      g.fillStyle = "#070b12";
      g.fillRect(0, 0, cw, ch);
      return;
    }
    const day = this.dayFactor();
    const biome = this.world.biome[clamp(Math.floor(this.local.x / 16), 0, this.world.w - 1)];
    this.biomeId = biome;
    const sun = Math.sin((this.dayTime - 0.25) * Math.PI * 2);
    if (this.local && !this.remoteAmbient) this.remoteAmbient = 0;

    /* light is computed a few times a second, not every frame */
    this.lightTimer -= 1 / 60;
    if (this.lightTimer <= 0) {
      this.lightTimer = 0.11;
      const vw = cw / this.zoom, vh = ch / this.zoom;
      const ambient = Math.round(3 + this.dayFactor() * 12);
      const extra = [];
      const p = this.local;
      if (p) extra.push({ x: p.x + p.w / 2, y: p.y + p.h / 2, light: 5 });
      const sel = p && p.selectedItem ? ITEMS[p.selectedItem.id] : null;
      if (sel && (sel.place === T.TORCH || sel.place === T.LANTERN) && this.aim) extra.push({ x: this.aim.x, y: this.aim.y, light: 11 });
      for (const pr of this.projectiles) if (pr.light) extra.push({ x: pr.x, y: pr.y, light: pr.light });
      if (this.activeBoss) extra.push({ x: this.activeBoss.x + 20, y: this.activeBoss.y + 20, light: 8 });
      for (const d of this.drops) if (d.kind === "coin" || d.kind === "mana") extra.push({ x: d.x, y: d.y, light: 4 });
      this.world.computeLight(this.cam.x, this.cam.y, vw, vh, ambient, extra);
      this.world.rebuildLightCanvas(biome === BIOME_ID.ASH ? 0.97 : 0.96);
    }

    const shake = this.screenShake > 0 && !this.paused ? this.screenShake : 0;
    g.save();
    if (shake) g.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
    this.world.drawBackground(g, cw, ch, this.cam, day, this.time, biome, this.dayTime);

    g.save();
    g.scale(this.zoom, this.zoom);
    g.translate(-this.cam.x, -this.cam.y);
    this.world.drawTerrain(g, this.cam, cw / this.zoom, ch / this.zoom, this.time, day);

    /* drops and world objects */
    for (const d of this.drops) d.draw(g, this.time);
    for (const n of this.npcs) n.draw(g, this.time);
    for (const e of this.enemies) e.draw(g, this.time);
    for (const pr of this.projectiles) pr.draw(g, this.time);
    for (const rp of this.net.remote.values()) {
      drawPlayer(g, rp, this.time);
    }
    this.local.draw(g, this.time);
    this.drawHook(g);
    if (this.mine) this.drawCracks(g);
    this.drawCursor(g);
    this.drawParticles(g, true);

    /* darkness and light */
    this.world.drawLight(g, this.cam, this.zoom, biome);
    this.drawHealthBars(g);
    this.drawParticles(g, false);
    this.drawNameTags(g);
    g.restore();

    this.world.drawGlows(g, this.cam, cw / this.zoom, ch / this.zoom, this.time, this.zoom);
    this.drawAmbient(g, cw, ch, biome, day);
    this.drawFloats(g);
    this.drawScreenFx(g, cw, ch);
    g.restore();
  }

  drawCracks(g) {
    const m = this.mining;
    if (!m) return;
    const pct = clamp(m.p / (TILES[this.world.get(m.x, m.y)]?.hp || 30), 0, 1);
    g.save();
    g.strokeStyle = `rgba(10,8,6,${0.25 + pct * 0.6})`;
    g.lineWidth = 1;
    const x = m.x * 16, y = m.y * 16;
    const rng = mulberry32(m.x * 33 + m.y);
    for (let i = 0; i < Math.ceil(pct * 5); i++) {
      g.beginPath();
      g.moveTo(x + 2 + rng() * 5, y + 2 + rng() * 5);
      g.lineTo(x + 8 + rng() * 6, y + 8 + rng() * 6);
      g.stroke();
    }
    g.restore();
  }

  drawCursor(g) {
    if (!this.local || this.screen !== "play") return;
    const { tx, ty } = this.tileTarget(this.aim.x, this.aim.y);
    if (!this.inReach(this.local, tx, ty)) return;
    const s = this.local.selectedItem;
    const it = s ? ITEMS[s.id] : null;
    g.save();
    g.lineWidth = 1;
    g.strokeStyle = "rgba(255,255,255,.45)";
    g.strokeRect(tx * 16 + 0.5, ty * 16 + 0.5, 15, 15);
    if (it && (it.kind === "block" || it.kind === "wall" || it.kind === "furniture")) {
      if (this.canPlaceAt(this.local, tx, ty, it)) {
        g.globalAlpha = 0.38;
        if (it.kind === "wall") {
          g.fillStyle = "#cfa87a";
          g.fillRect(tx * 16, ty * 16, 16, 16);
        } else if (it.place) {
          drawTile(g, tx * 16, ty * 16, it.place, 0, 16);
        }
        g.globalAlpha = 1;
      }
    }
    g.restore();
  }

  drawParticles(g, behind) {
    g.save();
    for (const p of this.particles) {
      if (!!p.glow === behind) continue;
      const a = clamp(p.life / p.max, 0, 1);
      g.globalAlpha = a;
      g.fillStyle = p.color;
      g.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    }
    g.restore();
  }

  drawAmbient(g, cw, ch, biome, day) {
    if (!this.world || !this.local) return;
    const z = this.zoom, t = this.time, seed = this.world.seed;
    const vw = cw / z, vh = ch / z;
    const depth = this.local.y / 16;
    const surface = this.world.surface[clamp(Math.floor(this.local.x / 16), 0, this.world.w - 1)] || 100;
    const sx = (wx) => (wx - this.cam.x) * z;
    const sy = (wy) => (wy - this.cam.y) * z;
    g.save();
    if (depth > 252) {
      g.globalCompositeOperation = "lighter";
      for (let i = 0; i < 34; i++) {
        const wx = this.cam.x + ((hash2(i, 71, seed) * vw + t * (5 + i % 7)) % vw);
        const wy = this.cam.y + ((hash2(i, 72, seed) * vh - t * (14 + i % 11)) % vh + vh) % vh;
        const a = 0.35 + Math.sin(t * 3 + i) * 0.2;
        g.fillStyle = `rgba(255,${120 + (i % 3) * 40},60,${a})`;
        g.fillRect(sx(wx), sy(wy), i % 4 === 0 ? 3 : 2, i % 4 === 0 ? 3 : 2);
      }
    } else if (depth < surface + 10 && day < 0.34) {
      g.globalCompositeOperation = "lighter";
      for (let i = 0; i < 24; i++) {
        const baseX = hash2(i, 31, seed) * vw;
        const baseY = hash2(i, 32, seed) * vh * 0.72 + 40;
        const wx = this.cam.x + (baseX + Math.sin(t * 0.5 + i * 1.7) * 26 + vw) % vw;
        const wy = this.cam.y + (baseY + Math.cos(t * 0.7 + i) * 16 + vh) % vh;
        const a = 0.25 + Math.abs(Math.sin(t * 1.4 + i * 2.1)) * 0.45;
        glow(g, sx(wx), sy(wy), 9 * z, "#c8ff88", a * 0.35);
        g.fillStyle = `rgba(226,255,170,${a})`;
        g.fillRect(sx(wx), sy(wy), 2, 2);
      }
    } else if (biome === BIOME_ID.GLADE) {
      for (let i = 0; i < 16; i++) {
        const wx = this.cam.x + ((hash2(i, 41, seed) * vw + Math.sin(t * 0.4 + i) * 30 + vw) % vw);
        const wy = this.cam.y + ((hash2(i, 42, seed) * vh + t * (10 + i % 5) * 2) % vh);
        g.fillStyle = i % 3 === 0 ? "rgba(190,230,140,.55)" : "rgba(100,170,90,.5)";
        g.fillRect(sx(wx), sy(wy), 3, 2);
      }
    } else if (biome === BIOME_ID.ASH) {
      for (let i = 0; i < 42; i++) {
        const wx = this.cam.x + ((hash2(i, 51, seed) * vw - t * (9 + i % 6) + vw * 4) % vw);
        const wy = this.cam.y + ((hash2(i, 52, seed) * vh + Math.sin(t * 0.5 + i) * 8 + vh) % vh);
        g.fillStyle = i % 5 === 0 ? "rgba(255,150,90,.4)" : "rgba(190,150,160,.38)";
        g.fillRect(sx(wx), sy(wy), 2, 1);
      }
    } else if (depth > surface + 24) {
      for (let i = 0; i < 18; i++) {
        const wx = this.cam.x + ((hash2(i, 61, seed) * vw + Math.sin(t * 0.3 + i) * 10 + vw) % vw);
        const wy = this.cam.y + ((hash2(i, 62, seed) * vh + Math.cos(t * 0.25 + i) * 12 + vh) % vh);
        g.fillStyle = "rgba(210,220,240,.16)";
        g.fillRect(sx(wx), sy(wy), 1, 1);
      }
    }
    if (this.world.weather > 0.05 && depth < surface + 2) {
      g.fillStyle = "rgba(160,200,230,.08)";
      g.fillRect(0, 0, cw, ch);
    }
    g.restore();
  }

  drawFloats(g) {
    if (!this.floats.length) return;
    g.save();
    g.font = "bold 9px monospace";
    g.textAlign = "center";
    for (const f of this.floats) {
      const sx = (f.x - this.cam.x) * this.zoom;
      const sy = (f.y - this.cam.y) * this.zoom;
      const a = clamp(f.life / 0.9, 0, 1);
      g.globalAlpha = a;
      g.lineWidth = 3;
      g.strokeStyle = "rgba(6,8,12,.8)";
      g.strokeText(f.text, sx, sy);
      g.fillStyle = f.color;
      g.fillText(f.text, sx, sy);
    }
    g.restore();
  }

  drawHealthBars(g) {
    for (const e of this.enemies) {
      if (e.dead) continue;
      if (e.isBoss) continue;
      if (e.hp >= e.maxHp) continue;
      const w = e.w + 4;
      const x = e.x - 2, y = e.y - 7;
      g.fillStyle = "rgba(8,10,14,.7)";
      g.fillRect(x, y, w, 3);
      g.fillStyle = "#d85a5a";
      g.fillRect(x, y, w * clamp(e.hp / e.maxHp, 0, 1), 3);
    }
  }

  drawNameTags(g) {
    const p = this.local;
    g.save();
    g.font = "6px monospace";
    g.textAlign = "center";
    for (const n of this.npcs) {
      if (p && Math.hypot(n.x - p.x, n.y - p.y) > 170) continue;
      g.fillStyle = "rgba(8,10,14,.65)";
      g.fillRect(n.x + 7 - 32, n.y - 24, 64, 9);
      g.fillStyle = "#ffd98a";
      g.fillText(n.name.split(" ")[0], n.x + 7, n.y - 17);
    }
    for (const rp of this.net.remote.values()) {
      g.fillStyle = "rgba(8,10,14,.65)";
      g.fillRect(rp.x + 6 - 34, rp.y - 15, 68, 9);
      g.fillStyle = "#8fd8ff";
      g.fillText(rp.name, rp.x + 6, rp.y - 8);
    }
    g.restore();
  }

  drawScreenFx(g, cw, ch) {
    if (this.world && this.world.weather > 0.05) {
      this.world.drawRain(g, this.cam, cw, ch, this.time, this.world.weather);
    }
    /* vignette */
    const grad = g.createRadialGradient(cw / 2, ch / 2, Math.min(cw, ch) * 0.35, cw / 2, ch / 2, Math.max(cw, ch) * 0.72);
    grad.addColorStop(0, "rgba(0,0,0,0)");
    grad.addColorStop(1, "rgba(4,6,10,.42)");
    g.fillStyle = grad;
    g.fillRect(0, 0, cw, ch);

    /* danger edge when hurt */
    if (this.local && this.local.hp < this.local.maxHp * 0.25 && !this.local.dead) {
      const a = 0.12 + Math.sin(this.time * 4) * 0.05;
      g.fillStyle = `rgba(140,20,30,${a})`;
      g.fillRect(0, 0, cw, ch);
    }
    /* underwater tint */
    if (this.local) {
      const lq = this.world.liquidAt(Math.floor((this.local.x + 6) / 16), Math.floor((this.local.y + 14) / 16));
      if (lq === "water") {
        g.fillStyle = "rgba(40,110,170,.18)";
        g.fillRect(0, 0, cw, ch);
      }
    }
  }

  /* ================= title scene ================= */
  drawTitle(g, cw, ch) {
    const t = this.time;
    const sky = g.createLinearGradient(0, 0, 0, ch);
    sky.addColorStop(0, "#0c1420");
    sky.addColorStop(0.45, "#22384c");
    sky.addColorStop(0.72, "#7a4e4a");
    sky.addColorStop(1, "#c98a5c");
    g.fillStyle = sky;
    g.fillRect(0, 0, cw, ch);
    /* stars */
    for (let i = 0; i < 70; i++) {
      const x = hash2(i, 1, 88) * cw;
      const y = hash2(i, 2, 88) * ch * 0.5;
      g.fillStyle = `rgba(230,240,255,${0.2 + Math.sin(t + i) * 0.16})`;
      g.fillRect(x, y, 1, 1);
    }
    /* sun */
    g.fillStyle = "rgba(255,190,120,.15)";
    g.beginPath(); g.arc(cw * 0.72, ch * 0.42, 110, 0, 7); g.fill();
    g.fillStyle = "#ffd9a0";
    g.beginPath(); g.arc(cw * 0.72, ch * 0.42, 38, 0, 7); g.fill();
    g.fillStyle = "#fff1cc";
    g.beginPath(); g.arc(cw * 0.72, ch * 0.42, 28, 0, 7); g.fill();
    /* clouds */
    const cl = { x: 0, y: 0, s: 1, a: 0.35 };
    for (let i = 0; i < 6; i++) {
      drawCloud(g, { ...cl, a: 0.12 + (i % 3) * 0.05 }, (i * 260 + t * 7) % (cw + 300) - 150, ch * 0.22 + (i % 2) * 40, 1.1, "#ffd8bc");
    }
    /* mountains */
    g.save();
    g.globalAlpha = 0.85;
    const mw = 1600 * (ch / 500);
    for (let x = -((t * 4) % 1600); x < cw + mw; x += mw) {
      g.drawImage(this.backdrop.mountains, x, ch * 0.30, mw, 420 * (ch / 500));
    }
    g.restore();
    for (let x = -((t * 9) % 1600); x < cw + 1600 * (ch / 500); x += 1600 * (ch / 500)) {
      g.drawImage(this.backdrop.hills, x, ch * 0.42, 1600 * (ch / 500), 300 * (ch / 500));
    }
    /* foreground ground */
    const gy = ch * 0.78;
    g.fillStyle = "#101a17";
    g.beginPath();
    g.moveTo(0, ch); g.lineTo(0, gy);
    for (let x = 0; x <= cw; x += 20) {
      g.lineTo(x, gy - Math.sin(x * 0.015 + 2) * 10 - Math.sin(x * 0.05) * 4);
    }
    g.lineTo(cw, ch); g.closePath(); g.fill();
    /* trees */
    const rng = mulberry32(404);
    for (let i = 0; i < 22; i++) {
      const x = rng() * cw;
      const h = 40 + rng() * 90;
      const by = gy - Math.sin(x * 0.015 + 2) * 8;
      g.fillStyle = "#0b1411";
      g.fillRect(x - 2, by - h, 4 + rng() * 3, h);
      for (let k = 0; k < 5; k++) {
        g.beginPath();
        g.arc(x + (rng() - 0.5) * 26, by - h + (rng() - 0.5) * 24, 10 + rng() * 16, 0, 7);
        g.fill();
      }
    }
    /* campfire */
    const fx = cw * 0.5, fy = gy + 8;
    g.fillStyle = "rgba(255,160,70,.16)";
    g.beginPath(); g.arc(fx, fy, 90, 0, 7); g.fill();
    g.fillStyle = "#ffb347";
    g.beginPath(); g.ellipse(fx, fy, 10 + Math.sin(t * 8) * 2, 16 + Math.cos(t * 5) * 3, 0, 0, 7); g.fill();
    g.fillStyle = "#fff0a6";
    g.beginPath(); g.ellipse(fx, fy + 2, 4, 9 + Math.sin(t * 9) * 2, 0, 0, 7); g.fill();
    /* fireflies */
    for (let i = 0; i < 26; i++) {
      const x = (hash2(i, 3, 5) * cw + Math.sin(t * 0.4 + i) * 30) % cw;
      const y = ch * 0.55 + hash2(i, 4, 5) * ch * 0.4 + Math.cos(t * 0.8 + i) * 12;
      g.fillStyle = `rgba(255,220,120,${0.25 + Math.sin(t * 3 + i) * 0.25})`;
      g.fillRect(x, y, 2, 2);
    }
    /* darken for the DOM title text */
    const v = g.createRadialGradient(cw / 2, ch * 0.46, 30, cw / 2, ch * 0.46, Math.max(cw, ch) * 0.62);
    v.addColorStop(0, "rgba(4,7,12,.55)");
    v.addColorStop(1, "rgba(4,7,12,.18)");
    g.fillStyle = v;
    g.fillRect(0, 0, cw, ch);
  }
}

const game = new Game();
