/* Terrafall — players, enemies, bosses, projectiles, drops and NPCs. */
import {
  ITEMS, TILES, T, W, SOLID, ENEMIES, BOSSES, NPCS, RECIPES,
} from "./content.js";
import { TS, drawPlayer, drawEnemy, drawBoss, drawBurrow, drawProjectile, drawNPC, itemIcon, glow, shade } from "./art.js";
import { clamp, randInt, pick, dist, dist2, aabb, sign, mulberry32, lerp } from "./util.js";

const GRAV = 900;
const MAX_FALL = 780;
export const REACH = 5.4 * TS;
const feet = (e) => e.y + e.h;

function solidAt(world, x, y) {
  return world.solidRaw(x, y);
}

/* Move a body along one axis and stop it at solid tiles. */
export function moveX(world, e, dx) {
  if (!dx) return false;
  e.x += dx;
  let hit = false;
  const x0 = Math.floor(e.x / TS), x1 = Math.floor((e.x + e.w - 1) / TS);
  const y0 = Math.floor(e.y / TS), y1 = Math.floor((e.y + e.h - 1) / TS);
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      if (solidAt(world, x, y)) {
        hit = true;
        if (dx > 0) e.x = x * TS - e.w - 0.01;
        else e.x = (x + 1) * TS + 0.01;
        e.vx = 0;
        return true;
      }
    }
  }
  return hit;
}

export function moveY(world, e, dy, downHeld = false) {
  if (!dy) return false;
  const prevBottom = e.y + e.h;
  e.y += dy;
  let hit = false;
  const x0 = Math.floor(e.x / TS), x1 = Math.floor((e.x + e.w - 1) / TS);
  const y0 = Math.floor(e.y / TS), y1 = Math.floor((e.y + e.h - 1) / TS);
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const t = world.get(x, y);
      const solid = world.solidRaw(x, y);
      const platform = TILES[t] && TILES[t].platform;
      if (solid) {
        hit = true;
        if (dy > 0) { e.y = y * TS - e.h - 0.01; e.vy = 0; e.onGround = true; }
        else { e.y = (y + 1) * TS + 0.01; e.vy = 0; }
        return true;
      }
      if (platform && dy > 0 && !downHeld) {
        const py = y * TS;
        if (prevBottom <= py + 4 && feet(e) >= py) {
          e.y = py - e.h - 0.01;
          e.vy = 0;
          e.onGround = true;
          return true;
        }
      }
      if (platform && e.onGround && dy >= 0) {
        const py = y * TS;
        if (Math.abs(feet(e) - py) < 2) { e.y = py - e.h - 0.01; e.vy = 0; e.onGround = true; return true; }
      }
    }
  }
  return hit;
}

/* ================= player ================= */
export class Player {
  constructor(x, y, name = "Wanderer", seed = 7) {
    this.x = x;
    this.y = y;
    this.w = 13;
    this.h = 28;
    this.vx = 0;
    this.vy = 0;
    this.name = name;
    this.isLocal = true;
    this.facing = 1;
    this.onGround = false;
    this.moving = false;
    this.walkTime = 0;
    this.coyote = 0;
    this.jumpBuffer = 0;
    this.doubleJumped = false;
    this.fallStart = y;
    this.hp = 100;
    this.maxHp = 100;
    this.baseMaxHp = 100;
    this.bonusHp = 0;
    this.mana = 40;
    this.maxMana = 40;
    this.baseMaxMana = 40;
    this.bonusMana = 0;
    this.defense = 0;
    this.coins = 0;
    this.buffs = {};
    this.potions = {};
    this.invuln = 0;
    this.hurtFlash = 0;
    this.lavaTick = 0;
    this.regenTick = 0;
    this.attackAnim = 0;
    this.attackAngle = 0;
    this.useCooldown = 0;
    this.selected = 0;
    this.mine = null;
    this.dead = false;
    this.inv = new Array(40).fill(null);
    this.equipment = { head: null, chest: null, legs: null, acc1: null, acc2: null };
    this.flags = {};
    this.walkTime = 0;
    this.skin = ["#d8a878", "#b9825a", "#ebc49a", "#9c6a48"][seed % 4];
    this.hair = ["#4a2e1a", "#8a5a2a", "#22252e", "#b08a4a"][(seed >> 2) % 4];
    this.shirt = "#4a7a8a";
    this.pants = "#3a4a5a";
    this.accessoryGlow = null;
    this.heldIcon = null;
    this.anim = "idle";
    this.maxMmDepth = 0;
    this.dealt = 0;
    this.mined = 0;
    this.recalc();
    this.hp = this.maxHp;
    this.mana = this.maxMana;
  }

  static starter(x, y, name, seed) {
    const p = new Player(x, y, name, seed);
    p.addItem("copper_pick", 1);
    p.addItem("copper_axe", 1);
    p.addItem("copper_shortsword", 1);
    p.addItem("torch", 8);
    p.addItem("lesser_heal", 3);
    return p;
  }

  /* ----- inventory ----- */
  get selectedItem() { return this.inv[this.selected]; }
  get hotbar() { return this.inv.slice(0, 10); }

  addItem(id, n = 1) {
    const def = ITEMS[id];
    if (!def) return n;
    let left = n;
    if (def.stack > 1) {
      for (let i = 0; i < this.inv.length && left > 0; i++) {
        const s = this.inv[i];
        if (s && s.id === id && s.n < def.stack) {
          const take = Math.min(def.stack - s.n, left);
          s.n += take;
          left -= take;
        }
      }
    }
    for (let i = 0; i < this.inv.length && left > 0; i++) {
      if (!this.inv[i] && !(i >= 30 && i < 35)) {
        const take = def.stack > 1 ? Math.min(def.stack, left) : 1;
        this.inv[i] = { id, n: take };
        left -= take;
      }
    }
    this.heldIcon = itemIcon(this.selectedItem ? this.selectedItem.id : "stone");
    return left;
  }

  countItem(id) {
    let n = 0;
    for (const s of this.inv) if (s && s.id === id) n += s.n;
    return n;
  }

  removeItem(id, n) {
    let need = n;
    for (let i = 0; i < this.inv.length && need > 0; i++) {
      const s = this.inv[i];
      if (s && s.id === id) {
        const take = Math.min(s.n, need);
        s.n -= take;
        need -= take;
        if (s.n <= 0) this.inv[i] = null;
      }
    }
    return n - need;
  }

  takeSlot(index, n = 1) {
    const s = this.inv[index];
    if (!s) return null;
    const take = Math.min(s.n, n);
    const out = { id: s.id, n: take };
    s.n -= take;
    if (s.n <= 0) this.inv[index] = null;
    return out;
  }

  ammoSlot(kind) {
    for (let i = 0; i < this.inv.length; i++) {
      const s = this.inv[i];
      if (s && ITEMS[s.id] && ITEMS[s.id].ammoKind === kind) return i;
    }
    return -1;
  }

  equip(index) {
    const s = this.inv[index];
    if (!s) return false;
    const it = ITEMS[s.id];
    if (!it) return false;
    if (it.kind === "armor") {
      const slot = it.slot;
      const old = this.equipment[slot];
      this.equipment[slot] = s;
      this.inv[index] = old;
      this.recalc();
      return true;
    }
    if (it.kind === "accessory") {
      const a1 = this.equipment.acc1, a2 = this.equipment.acc2;
      if (!a1) { this.equipment.acc1 = s; this.inv[index] = null; }
      else if (!a2) { this.equipment.acc2 = s; this.inv[index] = null; }
      else { this.equipment.acc1 = s; this.inv[index] = a1; }
      this.recalc();
      return true;
    }
    return false;
  }

  unequip(slot) {
    if (!slot) return false;
    const s = this.equipment[slot];
    if (!s) return false;
    for (let i = 10; i < 30; i++) {
      if (!this.inv[i]) {
        this.inv[i] = s;
        this.equipment[slot] = null;
        this.recalc();
        return true;
      }
    }
    return false;
  }

  recalc() {
    let def = 0, speed = 1, regen = 0, coins = 1, maxHp = 0, maxMana = 0, dbl = false, lava = false, glowMod = false;
    const all = [this.equipment.head, this.equipment.chest, this.equipment.legs, this.equipment.acc1, this.equipment.acc2].filter(Boolean);
    for (const s of all) {
      const it = ITEMS[s.id];
      if (!it) continue;
      def += it.defense || 0;
      if (it.mods) {
        speed += it.mods.speed || 0;
        regen += it.mods.regen || 0;
        coins += it.mods.coins || 0;
        maxHp += it.mods.maxHp || 0;
        maxMana += it.mods.maxMana || 0;
        dbl = dbl || !!it.mods.doubleJump;
        lava = lava || !!it.mods.lava;
        glowMod = glowMod || !!it.mods.glow;
      }
    }
    this.defense = def;
    this.speedMult = speed;
    this.regenBonus = regen;
    this.coinMult = coins;
    this.doubleJump = dbl;
    this.lavaSafe = lava;
    this.glowMod = glowMod;
    this.maxHp = this.baseMaxHp + this.bonusHp + maxHp;
    this.maxMana = this.baseMaxMana + this.bonusMana + maxMana;
    this.hp = Math.min(this.hp, this.maxHp);
    this.mana = Math.min(this.mana, this.maxMana);
    this.armorHead = this.equipment.head ? ITEMS[this.equipment.head.id].c1 : null;
    this.armorChest = this.equipment.chest ? ITEMS[this.equipment.chest.id].c1 : null;
    this.armorLegs = this.equipment.legs ? ITEMS[this.equipment.legs.id].c1 : null;
    this.accessoryGlow = this.glowMod ? "#a0b8ff" : null;
  }

  equippedList() {
    return [this.equipment.head, this.equipment.chest, this.equipment.legs, this.equipment.acc1, this.equipment.acc2].filter(Boolean);
  }

  updateHeld() {
    const s = this.selectedItem;
    this.heldIcon = s ? itemIcon(s.id) : null;
  }

  /* ----- movement and survival ----- */
  update(game, dt, input) {
    if (this.dead) return;
    this.invuln = Math.max(0, this.invuln - dt);
    this.hurtFlash = Math.max(0, this.hurtFlash - dt);
    this.attackAnim = Math.max(0, this.attackAnim - dt);
    this.useCooldown = Math.max(0, this.useCooldown - dt);
    for (const k of Object.keys(this.buffs)) {
      this.buffs[k] -= dt;
      if (this.buffs[k] <= 0) delete this.buffs[k];
    }
    for (const k of Object.keys(this.potions)) {
      this.potions[k] -= dt;
      if (this.potions[k] <= 0) delete this.potions[k];
    }
    const world = game.world;
    const inWater = world.liquidAt(Math.floor((this.x + this.w / 2) / TS), Math.floor((this.y + this.h * 0.6) / TS)) === "water";
    const inLava = world.liquidAt(Math.floor((this.x + this.w / 2) / TS), Math.floor((this.y + this.h * 0.7) / TS)) === "lava";
    const moveL = input.left ? 1 : 0, moveR = input.right ? 1 : 0;
    const dir = moveR - moveL;
    const base = 176 * (this.speedMult || 1) * (this.buffs.swift ? 1.3 : 1) * (inWater ? 0.55 : 1);
    if (dir) {
      this.vx += dir * (this.onGround ? 1800 : 1000) * dt;
      this.vx = clamp(this.vx, -base, base);
      this.facing = dir;
      this.moving = true;
      this.walkTime += dt * (Math.abs(this.vx) / base);
    } else {
      this.vx *= this.onGround ? 0.78 : 0.96;
      if (Math.abs(this.vx) < 3) this.vx = 0;
      this.moving = false;
    }
    this.jumpBuffer = Math.max(0, this.jumpBuffer - dt);
    if (input.jumpPressed) this.jumpBuffer = 0.14;
    if (input.jumpHeld && this.jumpBuffer > 0) {
      if (this.onGround || this.coyote > 0 || inWater) {
        this.vy = inWater ? -150 : -352;
        this.onGround = false;
        this.coyote = 0;
        this.jumpBuffer = 0;
        this.doubleJumped = false;
        game.audio.sfx("jump");
        game.burst(this.x + this.w / 2, this.y + this.h, "#c8b898", 5, 50, 0.35);
      } else if (this.doubleJump && !this.doubleJumped) {
        this.doubleJumped = true;
        this.vy = -310;
        this.jumpBuffer = 0;
        game.audio.sfx("jump");
        game.burst(this.x + this.w / 2, this.y + this.h, "#d8ecf4", 9, 80, 0.5);
      }
    }
    if (this.onGround) {
      this.coyote = 0.1;
      this.doubleJumped = false;
      this.fallStart = this.y;
    } else {
      this.coyote = Math.max(0, this.coyote - dt);
    }
    this.vy += (inWater ? GRAV * 0.24 : GRAV) * dt;
    if (inWater) this.vy = Math.min(this.vy, 160);
    this.vy = Math.min(this.vy, MAX_FALL);
    this.onGround = false;
    moveX(world, this, this.vx * dt);
    moveY(world, this, this.vy * dt, input.down);

    /* keep inside the map */
    this.x = clamp(this.x, 2, world.w * TS - this.w - 2);
    if (this.y > world.h * TS) { this.hp = 0; this.die(game); }

    /* liquids */
    if (inLava && !this.lavaSafe) {
      this.lavaTick -= dt;
      if (this.lavaTick <= 0) {
        this.lavaTick = 0.5;
        this.damage(14, this.x, game, true);
      }
    }
    if (inWater && Math.random() < dt * 4) game.burst(this.x + this.w / 2, this.y + 4, "#8fd0f0", 1, 20, 0.4);

    /* fall damage over 16 tiles */
    if (this.onGround && this.vy === 0) {
      const fall = (this.y - this.fallStart) / TS;
      if (fall > 16 && !inWater) {
        this.damage(Math.floor((fall - 16) * 6), this.x, game, true);
        game.audio.sfx("hurt");
      }
      this.fallStart = this.y;
    }

    /* health and mana */
    this.mana = Math.min(this.maxMana, this.mana + dt * (3.2 + (this.glowMod ? 1 : 0)));
    this.regenTick += dt;
    const regenRate = (this.regenBonus || 0) * 0.7;
    if (regenRate > 0 && this.regenTick > 3) {
      this.regenTick = 0;
      this.hp = Math.min(this.maxHp, this.hp + regenRate);
    }
    this.maxMmDepth = Math.max(this.maxMmDepth || 0, this.y / TS);
    if (this.y / TS > 262) game.setFlag("reachedUnder");

    /* item action */
    this.updateAction(game, dt, input);

    /* interaction prompt target */
    this.near = game.findInteractable(this);
  }

  updateAction(game, dt, input) {
    const item = this.selectedItem ? ITEMS[this.selectedItem.id] : null;
    if (!item) return;
    const aim = game.aim;
    if (input.useHeld) {
      if (item.kind === "pick" || item.kind === "axe" || item.kind === "hammer") {
        game.mineAt(this, aim.x, aim.y, dt);
      } else if (item.kind === "block" || item.kind === "wall" || (item.kind === "furniture" && !["bed"].includes(item.place))) {
        if (this.useCooldown <= 0) {
          game.placeAt(this, aim.x, aim.y);
          this.useCooldown = 0.16;
        }
      } else if (item.kind !== "armor" && item.kind !== "accessory") {
        if (this.useCooldown <= 0) this.tryUse(game, aim.x, aim.y, input);
      }
    } else {
      this.mine = null;
    }
  }

  tryUse(game, mx, my, input = {}) {
    const slot = this.selectedItem;
    if (!slot) return;
    const it = ITEMS[slot.id];
    if (!it) return;
    const cx = this.x + this.w / 2, cy = this.y + this.h * 0.45;
    const ang = Math.atan2(my - cy, mx - cx);
    this.facing = mx < cx ? -1 : 1;
    this.attackAngle = ang;

    if (it.kind === "sword") {
      this.attackAnim = 0.28;
      this.useCooldown = it.use || 0.32;
      game.audio.sfx("swing");
      game.slash(this, it, ang);
      return;
    }
    if (it.kind === "bow") {
      const ammoIndex = this.ammoSlot(it.ammoKind || "arrow");
      if (ammoIndex < 0) {
        game.toast("No arrows. Craft some from wood and stone.");
        game.audio.sfx("click");
        return;
      }
      const ammo = this.takeSlot(ammoIndex, 1);
      const def = ITEMS[ammo.id];
      const dmg = (it.dmg || 10) + (def.dmg || 0);
      const speed = it.speed || 12;
      game.projectiles.push(new Projectile({
        x: cx + Math.cos(ang) * 14, y: cy + Math.sin(ang) * 14,
        vx: Math.cos(ang) * speed * 42, vy: Math.sin(ang) * speed * 42,
        w: 6, h: 4, dmg, friendly: true, art: ammo.id === "fire_arrow" ? "fire_arrow" : ammo.id === "bone_arrow" ? "bone_arrow" : "arrow",
        life: 2.4, owner: this, knock: it.knock || 2, fire: !!def.fire,
      }));
      this.attackAnim = 0.25;
      this.useCooldown = it.use || 0.38;
      game.audio.sfx("bow");
      return;
    }
    if (it.kind === "staff") {
      if (this.mana < (it.mana || 4)) {
        game.toast("Not enough mana.");
        game.audio.sfx("click");
        return;
      }
      this.mana -= it.mana || 4;
      const speed = (it.speed || 9) * 38;
      game.projectiles.push(new Projectile({
        x: cx + Math.cos(ang) * 12, y: cy + Math.sin(ang) * 12,
        vx: Math.cos(ang) * speed, vy: Math.sin(ang) * speed,
        w: 10, h: 10, dmg: it.dmg, friendly: true,
        art: it.shot === "frost" ? "frost" : it.shot === "ember" ? "ember" : it.shot === "soul" ? "soul" : it.shot === "gaze" ? "gaze" : "spark",
        color: it.shot === "frost" ? "#9fe8ff" : it.shot === "ember" ? "#ff9a4a" : it.shot === "soul" ? "#c8b0ff" : it.shot === "gaze" ? "#b49aff" : "#8fe7ff",
        life: 2.6, owner: this, homing: !!it.homing, fire: !!it.fire, slow: !!it.slow, light: 6,
      }));
      this.attackAnim = 0.26;
      this.useCooldown = it.use || 0.4;
      game.audio.sfx("magic");
      return;
    }
    if (it.kind === "throw") {
      this.removeItem(slot.id, 1);
      const speed = (it.speed || 8) * 38;
      const art = it.shot || "bomb";
      game.projectiles.push(new Projectile({
        x: cx + Math.cos(ang) * 10, y: cy + Math.sin(ang) * 10,
        vx: Math.cos(ang) * speed, vy: Math.sin(ang) * speed - 40,
        w: 10, h: 10, dmg: it.dmg, friendly: true, art,
        life: art === "chakram" ? 3 : 2.2, gravity: true, owner: this,
        explosive: it.blast ? it.blast : 0, breakTiles: !!it.blast, pierce: !!it.pierce,
        returns: art === "chakram", knock: 2,
      }));
      this.attackAnim = 0.24;
      this.useCooldown = it.use || 0.4;
      game.audio.sfx(art === "chakram" || art === "star" ? "swing" : "bow");
      this.updateHeld();
      return;
    }
    if (it.kind === "potion") {
      if (this.potions[it.id] > 0) {
        game.toast("That potion is still working through you.");
        return;
      }
      if (it.heal) {
        if (this.hp >= this.maxHp) { game.toast("You are already at full health."); return; }
        this.hp = Math.min(this.maxHp, this.hp + it.heal);
        game.addFloat(this.x + this.w / 2, this.y, "+" + it.heal, "#7ae08a");
      }
      if (it.mana) this.mana = Math.min(this.maxMana, this.mana + it.mana);
      if (it.buff) this.buffs[it.buff] = it.buffTime || 30;
      this.removeItem(it.id, 1);
      this.potions[it.id] = it.cooldown || 5;
      this.useCooldown = it.use || 0.4;
      game.audio.sfx("heal");
      this.updateHeld();
      return;
    }
    if (it.kind === "permanent") {
      if (it.hp) { this.bonusHp += it.hp; this.recalc(); this.hp = Math.min(this.maxHp, this.hp + it.hp); }
      if (it.mana) { this.bonusMana += it.mana; this.recalc(); this.mana = Math.min(this.maxMana, this.mana + it.mana); }
      this.removeItem(it.id, 1);
      this.useCooldown = 0.5;
      game.audio.sfx("quest");
      game.addFloat(this.x + this.w / 2, this.y - 10, it.hp ? "MAX HEALTH +" + it.hp : "MAX MANA +" + it.mana, "#ffe27a");
      this.updateHeld();
      return;
    }
    if (it.kind === "summon") {
      game.summonBoss(it, this);
      return;
    }
    if (it.kind === "furniture" && it.place === T.BED) {
      game.placeAt(this, mx, my);
      return;
    }
    if (it.kind === "furniture") return;
  }

  damage(n, fromX, game, ignoreArmor = false) {
    if (this.dead || this.invuln > 0) return;
    const def = ignoreArmor ? 0 : this.defense;
    const real = Math.max(1, Math.round(n * (1 - Math.min(0.65, def * 0.018))));
    this.hp -= real;
    this.invuln = 0.62;
    this.hurtFlash = 0.22;
    const dir = fromX < this.x + this.w / 2 ? 1 : -1;
    this.vx = dir * 130;
    this.vy = Math.min(this.vy, -140);
    game.addFloat(this.x + this.w / 2, this.y, "-" + real, "#ff7a7a");
    game.audio.sfx("hurt");
    game.screenShake = Math.max(game.screenShake || 0, 5);
    if (this.hp <= 0) this.die(game);
  }

  die(game) {
    if (this.dead) return;
    this.dead = true;
    this.hp = 0;
    game.audio.sfx("die");
    game.burst(this.x + this.w / 2, this.y + this.h / 2, "#c84a4a", 22, 160, 0.8);
    game.onPlayerDeath();
  }

  draw(g, time) {
    drawPlayer(g, this, time);
  }

  netState() {
    return {
      x: Math.round(this.x), y: Math.round(this.y), dir: this.facing,
      hp: Math.round(this.hp), maxHp: this.maxHp,
      item: this.selectedItem ? this.selectedItem.id : "",
      name: this.name, anim: this.anim, moving: this.moving,
    };
  }
}

/* ================= enemies ================= */
let enemyId = 1;
export class Enemy {
  constructor(type, x, y) {
    const d = ENEMIES[type];
    if (!d) throw new Error("bad enemy " + type);
    this.id = enemyId++;
    this.type = type;
    this.name = d.name;
    this.x = x;
    this.y = y;
    this.w = d.w;
    this.h = d.h;
    this.vx = 0;
    this.vy = 0;
    this.hp = d.hp;
    this.maxHp = d.hp;
    this.dmg = d.dmg;
    this.defense = d.defense || 0;
    this.speed = d.speed;
    this.ai = d.ai;
    this.where = d.where;
    this.colors = [d.c1, d.c2, d.c3];
    this.coins = d.coins || [1, 3];
    this.drops = d.drops || [];
    this.onGround = false;
    this.facing = 1;
    this.timer = Math.random() * 2;
    this.hitFlash = 0;
    this.dead = false;
    this.seed = Math.random() * 10;
    this.alpha = 1;
    this.state = "idle";
    this.shootWind = 0;
    this.noGravity = d.ai === "flyer";
    this.damageCool = 0;
    this.life = 0;
  }

  get isBoss() { return false; }

  update(game, dt) {
    this.timer += dt;
    this.life += dt;
    this.hitFlash = Math.max(0, this.hitFlash - dt);
    this.damageCool = Math.max(0, this.damageCool - dt);
    this.shootWind = Math.max(0, this.shootWind - dt);
    const players = game.playersNear(this, 1800);
    if (!players.length) { this.dead = true; return; }
    let target = players[0];
    let bd = dist2(this.x, this.y, target.x, target.y);
    for (const p of players) {
      const d2 = dist2(this.x, this.y, p.x, p.y);
      if (d2 < bd) { bd = d2; target = p; }
    }
    const dx = target.x + target.w / 2 - (this.x + this.w / 2);
    const dy = target.y + target.h / 2 - (this.y + this.h / 2);
    const world = game.world;
    if (this.ai === "slime") {
      if (this.onGround) {
        this.vx *= 0.82;
        if (this.timer > 0.8 + Math.random() * 0.6) {
          this.timer = 0;
          this.vy = -300 - Math.random() * 80;
          this.vx = sign(dx) * (50 + Math.random() * 30);
          this.facing = sign(dx);
        }
      }
      this.onGround = false;
      this.vy += GRAV * dt;
      moveX(world, this, this.vx * dt);
      moveY(world, this, this.vy * dt);
      if (this.y > world.h * TS) this.dead = true;
    } else if (this.ai === "flyer") {
      const sp = this.speed;
      const wob = Math.sin(this.timer * 3 + this.seed) * 0.7;
      const ang = Math.atan2(dy, dx) + wob * 0.4;
      this.vx = lerp(this.vx, Math.cos(ang) * sp, dt * 3);
      this.vy = lerp(this.vy, Math.sin(ang) * sp + Math.sin(this.timer * 5) * 16, dt * 3);
      this.x += this.vx * dt;
      this.y += this.vy * dt;
      if (this.vx) this.facing = sign(this.vx);
    } else if (this.ai === "charger") {
      this.vy += GRAV * dt;
      if (this.state === "idle") {
        this.vx *= 0.85;
        if (this.timer > 1.4) { this.state = "charge"; this.timer = 0; this.facing = sign(dx); }
      } else {
        this.vx = this.facing * this.speed * 2.2;
        if (this.timer > 1.1) { this.state = "idle"; this.timer = 0; }
      }
      if (moveX(world, this, this.vx * dt)) { this.facing *= -1; this.state = "idle"; this.timer = 0; }
      this.onGround = false;
      moveY(world, this, this.vy * dt);
    } else if (this.ai === "shooter") {
      this.vy += GRAV * dt;
      this.vx = 0;
      if (Math.abs(dx) > 110) this.vx = sign(dx) * this.speed;
      else if (Math.abs(dx) < 55) this.vx = -sign(dx) * this.speed * 0.5;
      moveX(world, this, this.vx * dt);
      this.onGround = false;
      moveY(world, this, this.vy * dt);
      if (Math.abs(dy) < 130 && this.timer > 2.2) {
        this.shootWind = 0.35;
        if (!this.windStarted) { this.windStarted = true; }
      }
      if (this.shootWind > 0) {
        this.windStarted = false;
        const a = Math.atan2(dy, dx);
        game.projectiles.push(new Projectile({
          x: this.x + this.w / 2, y: this.y + this.h * 0.4,
          vx: Math.cos(a) * 220, vy: Math.sin(a) * 220, w: 7, h: 7,
          dmg: this.dmg, friendly: false, art: this.type === "archer" ? "enemy_bone" : "enemy_bolt",
          life: 3, light: 3,
        }));
        this.timer = 0;
        this.shootWind = 0;
        game.audio.sfx("bow");
      }
      if (this.timer > 2.4 && Math.abs(dy) > 130) this.timer = 1.5;
    } else if (this.ai === "worm") {
      const a = Math.atan2(dy, dx) + Math.sin(this.timer * 2) * 0.3;
      this.x += Math.cos(a) * this.speed * dt;
      this.y += Math.sin(a) * this.speed * dt;
      this.facing = sign(dx);
    } else {
      /* walker */
      this.vy += GRAV * dt;
      const away = Math.abs(dx) > 4 ? sign(dx) : 0;
      this.vx = away * this.speed;
      if (away) this.facing = away;
      const blocked = moveX(world, this, this.vx * dt);
      if (blocked && this.onGround && Math.random() < dt * 8) this.vy = -240;
      this.onGround = false;
      moveY(world, this, this.vy * dt);
      if (this.y > world.h * TS) this.dead = true;
    }

    /* contact damage */
    for (const p of players) {
      if (!p || p.dead) continue;
      if (aabb(this.x, this.y, this.w, this.h, p.x, p.y, p.w, p.h)) {
        if (this.damageCool <= 0) {
          p.damage(this.dmg, this.x, game);
          this.damageCool = 0.7;
        }
      }
    }
  }

  hurt(dmg, fromX, game, player) {
    if (this.dead) return;
    const real = Math.max(1, Math.round(dmg * (1 - Math.min(0.6, this.defense * 0.02))));
    this.hp -= real;
    this.hitFlash = 0.12;
    game.addFloat(this.x + this.w / 2 + (Math.random() * 10 - 5), this.y + 4, String(real), "#ffe08a");
    game.audio.sfx("hit");
    const kb = fromX < this.x + this.w / 2 ? 1 : -1;
    if (this.ai !== "worm") { this.vx += kb * 90; if (this.ai === "flyer") this.vy += 40; else this.vy = Math.min(this.vy, -70); }
    if (this.hp <= 0) { this.dead = true; game.onEnemyKilled(this, player); }
  }

  draw(g, time) {
    if (this.ai === "worm") {
      g.save();
      g.globalAlpha = 0.95;
      drawEnemy(g, this, time);
      g.restore();
    } else drawEnemy(g, this, time);
  }
}

/* ================= bosses ================= */
export class Boss extends Enemy {
  constructor(id, x, y) {
    const d = BOSSES[id];
    super("slime", x, y);
    this.bossId = id;
    this.name = d.name;
    this.w = d.w;
    this.h = d.h;
    this.hp = d.hp;
    this.maxHp = d.hp;
    this.dmg = d.dmg;
    this.defense = d.defense;
    this.colors = d.colors;
    this.coins = [80, 140];
    this.drops = [];
    this.boss = d;
    this.ai = "boss";
    this.phase = 1;
    this.stateTimer = 0;
    this.action = "idle";
    this.burrowed = false;
    this.special = 3;
    this.target = null;
    this.damageCool = 0;
    this.hitFlash = 0;
    this.onGround = false;
    this.intro = 2.2;
  }
  get isBoss() { return true; }

  update(game, dt) {
    this.hitFlash = Math.max(0, this.hitFlash - dt);
    this.damageCool = Math.max(0, this.damageCool - dt);
    this.intro = Math.max(0, this.intro - dt);
    this.stateTimer += dt;
    this.special += dt;
    const players = game.playersNear(this, 3000);
    if (!players.length) { this.dead = true; return; }
    let target = players[0];
    for (const p of players) if (dist2(this.x, this.y, p.x, p.y) < dist2(this.x, this.y, target.x, target.y)) target = p;
    this.target = target;
    const world = game.world;
    const dx = target.x + target.w / 2 - (this.x + this.w / 2);
    const dy = target.y + target.h / 2 - (this.y + this.h / 2);
    this.facing = sign(dx);
    if (this.intro > 0) return;

    if (this.bossId === "gloop") {
      this.vy += GRAV * dt;
      if (this.onGround) {
        this.vx *= 0.8;
        if (this.stateTimer > (this.phase > 1 ? 0.5 : 0.8)) {
          this.stateTimer = 0;
          this.vy = -420;
          this.vx = sign(dx) * (120 + (this.phase > 1 ? 60 : 0));
          this.onGround = false;
        }
      }
      moveX(world, this, this.vx * dt);
      const wasGround = this.onGround;
      const vyBefore = this.vy;
      this.onGround = false;
      const landed = moveY(world, this, this.vy * dt);
      if (landed && !wasGround && vyBefore > 220) {
        game.screenShake = 8;
        game.audio.sfx("explode");
        for (const dir of [-1, 1]) {
          game.projectiles.push(new Projectile({
            x: this.x + this.w / 2, y: this.y + this.h - 6,
            vx: dir * 230, vy: 0, w: 14, h: 14, dmg: this.dmg * 0.75, friendly: false,
            art: "enemy_bolt", life: 2.2, light: 3,
          }));
        }
        game.burst(this.x + this.w / 2, this.y + this.h, "#8ae8b0", 14, 150, 0.6);
      }
      if (this.hp < this.maxHp * 0.5) this.phase = 2;
      if (this.phase === 2 && this.special > 7) {
        this.special = 0;
        for (let i = 0; i < 2; i++) {
          const e = new Enemy("slime", this.x + (i ? 40 : -40), this.y);
          e.hp = e.maxHp = 30;
          game.enemies.push(e);
        }
        game.audio.sfx("roar");
      }
    } else if (this.bossId === "gaze") {
      if (this.hp < this.maxHp * 0.55) this.phase = 2;
      if (this.action === "hover") {
        const wantX = target.x + target.w / 2 - (this.phase === 2 ? Math.sin(this.stateTimer * 2) * 160 : 0);
        const wantY = target.y - 120 + Math.sin(this.stateTimer * 2.2) * 30;
        this.x = lerp(this.x, wantX - this.w / 2, dt * 1.8);
        this.y = lerp(this.y, wantY, dt * 1.6);
        if (this.stateTimer > 3.2) {
          this.action = "shoot"; this.stateTimer = 0;
          game.audio.sfx("magic");
        }
      } else {
        if (this.stateTimer < 0.9) {
          if (Math.floor(this.stateTimer * 30) % 4 === 0) {
            const n = this.phase === 2 ? 12 : 8;
            for (let i = 0; i < n; i++) {
              const a = (i / n) * Math.PI * 2 + this.stateTimer;
              game.projectiles.push(new Projectile({
                x: this.x + this.w / 2, y: this.y + this.h / 2,
                vx: Math.cos(a) * 170, vy: Math.sin(a) * 170, w: 9, h: 9,
                dmg: this.dmg * 0.8, friendly: false, art: "gaze", life: 4, light: 4,
              }));
            }
          }
        } else { this.action = "hover"; this.stateTimer = 0; }
      }
    } else if (this.bossId === "coil") {
      if (this.hp < this.maxHp * 0.6) this.phase = 2;
      if (this.action === "under") {
        this.burrowed = true;
        this.x = lerp(this.x, target.x - this.w / 2, dt * 1.4);
        this.y = lerp(this.y, target.y + 70, dt * 1.4);
        if (this.stateTimer > 1.9) {
          this.action = "rise"; this.stateTimer = 0; this.burrowed = false;
        }
      } else if (this.action === "rise") {
        this.y -= 500 * dt;
        if (this.stateTimer > 0.8) {
          this.action = "spit"; this.stateTimer = 0;
          const n = this.phase === 2 ? 9 : 6;
          for (let i = 0; i < n; i++) {
            const a = Math.PI + (i / (n - 1)) * Math.PI;
            game.projectiles.push(new Projectile({
              x: this.x + this.w / 2, y: this.y + 10,
              vx: Math.cos(a) * 150, vy: Math.sin(a) * 150 - 50, w: 8, h: 8,
              dmg: this.dmg * 0.8, friendly: false, art: "enemy_bone", life: 3, gravity: false,
            }));
          }
          game.audio.sfx("roar");
        }
      } else {
        if (this.stateTimer > 2 + (this.phase === 2 ? 0.8 : 0)) { this.action = "under"; this.stateTimer = 0; }
      }
      if (!this.burrowed) {
        this.y += dy * dt * 0.7;
        this.x += dx * dt * 0.6;
        if (this.stateTimer > 0.2) {
          const p2 = new Projectile({
            x: this.x + this.w / 2, y: this.y + this.h / 2,
            vx: sign(dx) * 170, vy: 0, w: 10, h: 10, dmg: this.dmg * 0.7,
            friendly: false, art: "enemy_bone", life: 2.5,
          });
          if (Math.floor(this.stateTimer * 2) % 3 === 0) game.projectiles.push(p2);
        }
      }
    } else if (this.bossId === "emberking") {
      /* Ember King: heavy ground walker. Charges, fans fire and rains slag. */
      if (this.hp < this.maxHp * 0.5) this.phase = 2;
      this.vy += GRAV * dt;
      this.summonTimer = (this.summonTimer || 0) + dt;

      if (this.action === "charge") {
        this.vx = this.facing * (this.phase > 1 ? 430 : 360);
        if (this.stateTimer > 0.7) {
          this.action = "walk";
          this.stateTimer = 0;
          game.screenShake = 10;
          game.audio.sfx("explode");
          game.burst(this.x + this.w / 2, this.y + this.h, "#ff8a3c", 16, 150, 0.6);
        }
      } else if (this.action === "rain") {
        this.vx *= 0.82;
        if (this.stateTimer < 0.75) {
          const tick = Math.floor(this.stateTimer * 12);
          if (tick !== this.lastRainTick) {
            this.lastRainTick = tick;
            const n = this.phase > 1 ? 3 : 2;
            for (let i = 0; i < n; i++) {
              const px = target.x + (Math.random() - 0.5) * 300;
              game.projectiles.push(new Projectile({
                x: px, y: this.y - 150, vx: 0, vy: 250, w: 10, h: 14,
                dmg: this.dmg * 0.6, friendly: false, art: "enemy_bolt", life: 3.2, light: 6,
              }));
            }
          }
        }
        if (this.stateTimer > 1.0) { this.action = "walk"; this.stateTimer = 0; }
      } else if (this.action === "fan") {
        this.vx *= 0.7;
        if (!this.didFan && this.stateTimer > 0.16) {
          this.didFan = true;
          const base = Math.atan2(dy, dx);
          const n = this.phase > 1 ? 7 : 5;
          for (let i = 0; i < n; i++) {
            const a = base + (i - (n - 1) / 2) * 0.16;
            game.projectiles.push(new Projectile({
              x: this.x + this.w / 2, y: this.y + this.h * 0.45,
              vx: Math.cos(a) * 250, vy: Math.sin(a) * 250, w: 12, h: 12,
              dmg: this.dmg * 0.65, friendly: false, art: "enemy_bolt", life: 2.8, light: 5,
            }));
          }
          game.audio.sfx("roar");
        }
        if (this.stateTimer > 0.62) { this.action = "walk"; this.stateTimer = 0; }
      } else {
        this.vx = sign(dx) * (this.phase > 1 ? 85 : 55);
        if (this.special > (this.phase > 1 ? 2.4 : 3.4)) {
          this.special = 0;
          const roll = Math.random();
          this.action = roll < 0.38 ? "charge" : roll < 0.72 ? "rain" : "fan";
          this.stateTimer = 0;
          this.didFan = false;
          this.lastRainTick = -1;
          game.audio.sfx("roar");
          game.screenShake = 6;
        }
      }

      moveX(world, this, this.vx * dt);
      this.onGround = false;
      this.onGround = moveY(world, this, this.vy * dt);
      if (this.onGround) this.vy = 0;

      if (this.phase > 1 && this.summonTimer > 9) {
        this.summonTimer = 0;
        if (ENEMIES.magma_slime) {
          for (let i = 0; i < 2; i++) {
            const e = new Enemy("magma_slime", this.x + (i ? this.w + 24 : -34), this.y + this.h - 24);
            e.hp = e.maxHp = Math.round(e.maxHp * 0.8);
            game.enemies.push(e);
          }
        }
        game.burst(this.x + this.w / 2, this.y + this.h, "#ff8a3c", 18, 140, 0.6);
        game.audio.sfx("roar");
      }
      if (this.y > world.h * TS) {
        this.x = target.x + (this.x < target.x ? -120 : 120);
        this.y = target.y - 140;
        this.vy = 0;
        game.burst(this.x + this.w / 2, this.y + this.h / 2, "#ff8a3c", 18, 130, 0.7);
      }
    } else if (this.bossId === "firstroot") {
      /* First Root: hovering root-heart. Spiral bone seeds and rootlings. */
      if (this.hp < this.maxHp * 0.55) this.phase = 2;
      this.summonTimer = (this.summonTimer || 0) + dt;
      const hoverX = target.x + target.w / 2 - this.w / 2 + Math.sin(this.stateTimer * 1.3) * (this.phase > 1 ? 140 : 90);
      const hoverY = target.y - this.h - 40 + Math.sin(this.stateTimer * 1.9) * 24;
      this.x = lerp(this.x, hoverX, dt * 1.5);
      this.y = lerp(this.y, hoverY, dt * 1.7);

      if (this.action === "spiral") {
        if (this.stateTimer < 1.5) {
          const tick = Math.floor(this.stateTimer * 20);
          if (tick !== this.lastSpiral) {
            this.lastSpiral = tick;
            const arms = this.phase > 1 ? 3 : 2;
            for (let i = 0; i < arms; i++) {
              const a = this.stateTimer * 5 + (i / arms) * Math.PI * 2;
              game.projectiles.push(new Projectile({
                x: this.x + this.w / 2, y: this.y + this.h / 2,
                vx: Math.cos(a) * 160, vy: Math.sin(a) * 160, w: 12, h: 12,
                dmg: this.dmg * 0.7, friendly: false, art: "enemy_bone", life: 3.4, light: 2,
              }));
            }
          }
        }
        if (this.stateTimer > 1.9) { this.action = "hover"; this.stateTimer = 0; }
      } else if (this.stateTimer > (this.phase > 1 ? 2.0 : 2.8)) {
        this.action = "spiral";
        this.stateTimer = 0;
        this.lastSpiral = -1;
        game.audio.sfx("magic");
      }

      if (this.summonTimer > (this.phase > 1 ? 7 : 10)) {
        this.summonTimer = 0;
        if (ENEMIES.rootling) {
          const n = this.phase > 1 ? 2 : 1;
          for (let i = 0; i < n; i++) {
            const e = new Enemy("rootling", this.x + (i ? this.w + 18 : -34), this.y + this.h - 30);
            e.hp = e.maxHp = Math.round(e.maxHp * 0.85);
            game.enemies.push(e);
          }
        }
        game.burst(this.x + this.w / 2, this.y + this.h, "#c8a04a", 16, 130, 0.6);
        game.audio.sfx("roar");
      }
    } else {
      /* warden */
      if (this.hp < this.maxHp * 0.3) this.phase = 2;
      this.vy += GRAV * dt;
      this.vx = sign(dx) * (40 + (this.phase > 1 ? 25 : 0));
      moveX(world, this, this.vx * dt);
      this.onGround = false;
      moveY(world, this, this.vy * dt);
      if (this.special > (this.phase > 1 ? 2.8 : 4.2)) {
        this.special = 0;
        const kind = Math.floor(Math.random() * 2);
        if (kind === 0) {
          for (const dir of [-1, 1]) {
            game.projectiles.push(new Projectile({
              x: this.x + this.w / 2, y: this.y + this.h - 8,
              vx: dir * 240, vy: 0, w: 16, h: 16, dmg: this.dmg * 0.7, friendly: false,
              art: "enemy_bolt", life: 2.4, light: 6,
            }));
          }
          game.screenShake = 10;
          game.audio.sfx("explode");
        } else {
          for (let i = 0; i < (this.phase > 1 ? 7 : 5); i++) {
            const px = target.x + (Math.random() - 0.5) * 260;
            game.projectiles.push(new Projectile({
              x: px, y: this.y - 160, vx: 0, vy: 220, w: 11, h: 11,
              dmg: this.dmg * 0.65, friendly: false, art: "enemy_bolt", life: 3.2, light: 7,
            }));
          }
          game.audio.sfx("roar");
        }
        if (this.phase > 1 && Math.random() < 0.4) {
          this.x = target.x + (Math.random() < 0.5 ? -130 : 130);
          this.y = target.y - 40;
          game.burst(this.x + this.w / 2, this.y + this.h / 2, "#ff8a3c", 16, 120, 0.5);
        }
      }
      if (this.y > world.h * TS) {
        this.x = target.x + (this.x < target.x ? -120 : 120);
        this.y = target.y - 120;
        this.vy = 0;
        game.burst(this.x + this.w / 2, this.y + this.h / 2, "#ff8a3c", 18, 130, 0.7);
      }
    }

    /* contact */
    for (const p of players) {
      if (p.dead) continue;
      if (aabb(this.x, this.y, this.w, this.h, p.x, p.y, p.w, p.h) && this.damageCool <= 0 && !this.burrowed) {
        p.damage(this.dmg, this.x, game);
        this.damageCool = 0.8;
        game.screenShake = 6;
      }
    }
  }

  hurt(dmg, fromX, game, player) {
    if (this.dead || this.burrowed) {
      if (this.burrowed) game.addFloat(this.x + this.w / 2, this.y, "MISS", "#9aa0b0");
      return;
    }
    super.hurt(dmg, fromX, game, player);
  }

  draw(g, time) {
    if (this.burrowed) drawBurrow(g, this, time);
    else drawBoss(g, this, time);
  }
}

/* ================= projectiles ================= */
export class Projectile {
  constructor(o) {
    Object.assign(this, {
      x: 0, y: 0, vx: 0, vy: 0, w: 8, h: 8, dmg: 5, friendly: true,
      art: "spark", life: 2, gravity: false, pierce: false, explosive: 0,
      breakTiles: false, returns: false, homing: false, slow: false, fire: false,
      light: 0, knock: 2, owner: null, collides: true,
    }, o);
    this.age = 0;
    this.hit = new Set();
    this.dead = false;
    this.spin = 0;
    this.returning = false;
    this.color = this.color || "#8fe7ff";
  }

  update(game, dt) {
    this.age += dt;
    this.life -= dt;
    this.spin += dt * 12;
    if (this.life <= 0) { this.dead = true; return; }
    if (this.returns) {
      if (this.age > 0.55) {
        const o = this.owner;
        if (!o || o.dead) { this.dead = true; return; }
        const tx = o.x + o.w / 2, ty = o.y + o.h / 2;
        const a = Math.atan2(ty - this.y, tx - this.x);
        this.vx = Math.cos(a) * 500;
        this.vy = Math.sin(a) * 500;
        if (dist(this.x, this.y, tx, ty) < 20) { this.dead = true; return; }
      }
    }
    if (this.homing) {
      const target = game.nearestEnemy(this.x, this.y, 300);
      if (target) {
        const a = Math.atan2(target.y + target.h / 2 - this.y, target.x + target.w / 2 - this.x);
        this.vx += Math.cos(a) * 420 * dt;
        this.vy += Math.sin(a) * 420 * dt;
        const sp = Math.hypot(this.vx, this.vy);
        const max = 360;
        if (sp > max) { this.vx = this.vx / sp * max; this.vy = this.vy / sp * max; }
      }
    }
    if (this.gravity) this.vy += 620 * dt;
    this.x += this.vx * dt;
    this.y += this.vy * dt;

    /* tiles */
    if (this.collides) {
      const tx = Math.floor((this.x + this.w / 2) / TS);
      const ty = Math.floor((this.y + this.h / 2) / TS);
      if (this.x < 0 || this.x > game.world.w * TS || this.y > game.world.h * TS) { this.dead = true; return; }
      if (game.world.solidRaw(tx, ty)) {
        if (this.explosive) { this.boom(game); return; }
        if (this.returns && !this.returning) { this.returning = true; this.dead = true; }
        this.dead = true;
        game.burst(this.x, this.y, this.color || "#c8d0d8", 4, 40, 0.3);
        return;
      }
    }

    /* hit actors */
    if (this.friendly) {
      for (const e of game.enemies) {
        if (e.dead || this.hit.has(e)) continue;
        if (aabb(this.x, this.y, this.w, this.h, e.x, e.y, e.w, e.h)) {
          e.hurt(this.dmg, this.x, game, this.owner);
          if (this.slow) e.slowed = 1.5;
          this.hit.add(e);
          game.burst(this.x, this.y, this.color || "#ffe08a", 6, 60, 0.35);
          if (this.explosive) { this.boom(game); return; }
          if (!this.pierce) { this.dead = true; return; }
          if (this.hit.size > 4) { this.dead = true; return; }
        }
      }
    } else {
      for (const p of game.playersNear(this, 200)) {
        if (p.dead) continue;
        if (aabb(this.x, this.y, this.w, this.h, p.x, p.y, p.w, p.h)) {
          p.damage(this.dmg, this.x, game);
          this.dead = true;
          game.burst(this.x, this.y, "#ff8a6a", 6, 60, 0.4);
          return;
        }
      }
    }
  }

  boom(game) {
    this.dead = true;
    game.explode(this.x, this.y, (this.explosive || 2.4) * TS, this.dmg, this.friendly, this.owner);
  }

  draw(g, time) {
    drawProjectile(g, this, time);
  }
}

/* ================= drops ================= */
export class Drop {
  constructor(kind, x, y, data) {
    this.kind = kind;
    this.x = x;
    this.y = y;
    this.w = 14;
    this.h = 14;
    this.vx = (Math.random() - 0.5) * 90;
    this.vy = -120 - Math.random() * 80;
    this.data = data;
    this.age = 0;
    this.onGround = false;
    this.dead = false;
    this.bob = Math.random() * 6;
    this.icon = data && data.id ? itemIcon(data.id) : null;
    this.collected = false;
    this.pickupDelay = 0.35;
  }

  update(game, dt) {
    this.age += dt;
    this.bob += dt * 3;
    if (this.collected) return;
    this.vy += 700 * dt;
    this.onGround = false;
    moveX(game.world, this, this.vx * dt);
    moveY(game.world, this, this.vy * dt);
    if (this.onGround) this.vx *= 0.86;
    /* magnet */
    const p = game.local;
    if (!p || p.dead) return;
    const d = dist(this.x + 7, this.y + 7, p.x + p.w / 2, p.y + p.h / 2);
    if (this.age > this.pickupDelay && d < 70) {
      const a = Math.atan2(p.y + p.h / 2 - this.y, p.x + p.w / 2 - this.x);
      const sp = 420 * (1 - d / 90) + 70;
      this.x += Math.cos(a) * sp * dt;
      this.y += Math.sin(a) * sp * dt;
      this.vx = 0; this.vy = 0;
    }
    if (this.age > this.pickupDelay && aabb(this.x, this.y, this.w, this.h, p.x, p.y, p.w, p.h)) {
      this.collect(game, p);
    }
    if (this.age > 90) this.dead = true;
  }

  collect(game, p) {
    if (this.kind === "coin") {
      const n = this.data.coins || 1;
      p.coins += n;
      game.audio.sfx("coin");
      game.addFloat(this.x, this.y - 6, "+" + n + "¢", "#ffe27a");
    } else if (this.kind === "heart") {
      p.hp = Math.min(p.maxHp, p.hp + (this.data.heal || 15));
      game.audio.sfx("heal");
      game.addFloat(this.x, this.y - 6, "+" + (this.data.heal || 15), "#7ae08a");
    } else if (this.kind === "mana") {
      p.mana = Math.min(p.maxMana, p.mana + 20);
      game.audio.sfx("pickup");
      game.addFloat(this.x, this.y - 6, "+20 MP", "#8fc8ff");
    } else {
      const left = p.addItem(this.data.id, this.data.n || 1);
      if (left > 0) {
        this.collected = false;
        this.age = 0;
        return;
      }
      game.audio.sfx("pickup");
      game.addFloat(this.x, this.y - 8, "+" + (this.data.n || 1) + " " + (ITEMS[this.data.id] ? ITEMS[this.data.id].name : this.data.id), "#d8e0d0");
    }
    this.collected = true;
    this.dead = true;
    p.updateHeld();
  }

  draw(g, time) {
    if (this.collected) return;
    const yy = this.y + Math.sin(this.bob) * 2;
    g.save();
    if (this.kind === "coin") {
      glow(g, this.x + 7, yy + 7, 14, "#ffd06a", 0.25);
      g.fillStyle = "#eac45c";
      g.beginPath(); g.arc(this.x + 7, yy + 7, 5, 0, 7); g.fill();
      g.fillStyle = "#fff0a0";
      g.fillRect(this.x + 6, yy + 5, 2, 3);
    } else if (this.kind === "heart") {
      g.fillStyle = "#e45a6a";
      g.beginPath();
      g.moveTo(this.x + 7, yy + 12);
      g.bezierCurveTo(this.x - 3, yy + 3, this.x + 2, yy - 3, this.x + 7, yy + 2);
      g.bezierCurveTo(this.x + 12, yy - 3, this.x + 17, yy + 3, this.x + 7, yy + 12);
      g.fill();
    } else if (this.kind === "mana") {
      glow(g, this.x + 7, yy + 7, 14, "#6e8cff", 0.35);
      g.fillStyle = "#8fa8ff";
      g.beginPath();
      g.moveTo(this.x + 7, yy);
      g.lineTo(this.x + 12, yy + 7); g.lineTo(this.x + 7, yy + 14); g.lineTo(this.x + 2, yy + 7);
      g.closePath(); g.fill();
      g.fillStyle = "#e0e8ff"; g.fillRect(this.x + 6, yy + 4, 2, 5);
    } else if (this.icon) {
      g.imageSmoothingEnabled = false;
      g.drawImage(this.icon, this.x - 2, yy - 4, 18, 18);
    }
    /* stack count */
    if (this.data && this.data.n > 1) {
      g.font = "bold 8px monospace";
      g.fillStyle = "rgba(0,0,0,.65)";
      g.fillText(String(this.data.n), this.x + 10, yy + 16);
      g.fillStyle = "#fff";
      g.fillText(String(this.data.n), this.x + 9, yy + 15);
    }
    g.restore();
  }
}

/* ================= NPCs ================= */
export class NpcActor {
  constructor(id, x, y) {
    const d = NPCS[id];
    this.id = id;
    this.name = d.name;
    this.role = d.role;
    this.colors = d.colors;
    this.data = d;
    this.x = x;
    this.y = y;
    this.w = 14;
    this.h = 30;
    this.homeX = x;
    this.homeY = y;
    this.targetX = x;
    this.facing = 1;
    this.onGround = false;
    this.timer = Math.random() * 4;
    this.vy = 0;
    this.vx = 0;
  }
  update(game, dt) {
    this.timer += dt;
    if (this.timer > 4) {
      this.timer = 0;
      this.targetX = this.homeX + (Math.random() - 0.5) * 70;
    }
    const dx = this.targetX - this.x;
    if (Math.abs(dx) > 6) {
      this.vx = sign(dx) * 22;
      this.facing = sign(dx);
      moveX(game.world, this, this.vx * dt);
    } else this.vx = 0;
    this.vy += GRAV * dt;
    this.onGround = false;
    moveY(game.world, this, this.vy * dt);
    if (this.y > this.homeY + 80) this.y = this.homeY;
  }
  draw(g, time) {
    drawNPC(g, this, time);
  }
}
