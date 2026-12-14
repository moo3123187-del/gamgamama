/* Terrafall — HUD and menus. DOM for crisp text, canvas for icons and maps. */
import {
  ITEMS, RECIPES, QUESTS, questStep, questIndex, countItem, TILES, T, NPCS, WALLS,
} from "./content.js";
import { itemIcon, iconURLs, heartURL, titleMarkURL, drawNPC, mapColor, shade } from "./art.js";
import { escapeHTML, clamp, pad2, isTouchDevice } from "./util.js";

const $ = (id) => document.getElementById(id);

function iconTag(id, cls = "ico") {
  const u = iconURLs.get(id);
  return u ? `<img class="${cls}" src="${u}" alt="" draggable="false">` : "";
}

function rarityClass(id) {
  const it = ITEMS[id];
  if (!it) return "";
  return "r" + clamp(it.rarity || 0, 0, 4);
}

export class UI {
  constructor(game) {
    this.game = game;
    this.panelKind = null;
    this.panelData = null;
    this.cursor = null;
    this.mapCache = null;
    this.mapCacheSeed = null;
    this.mapCacheDirty = true;
    this.lastHud = 0;
    this.lastMini = 0;
    this.lastQuest = 0;
    this.chatLines = [];
    this.toastTimers = new Set();
    this.dragStack = null;
    this.hotbarKey = "";
    this.claimCode = "";
    this.claimExpires = 0;
    this.confirmReset = 0;

    for (const id of Object.keys(ITEMS)) itemIcon(id);

    this.dom = {
      hud: $("hud"), hearts: $("hearts"), mana: $("manaFill"), buffs: $("buffs"),
      minimap: $("minimap"), depth: $("depthLabel"), questChapter: $("questChapter"),
      questTitle: $("questTitle"), questStep: $("questStep"), bossBar: $("bossBar"),
      bossName: $("bossName"), bossFill: $("bossFill"), hotbar: $("hotbar"),
      coins: $("coinCount"), netBadge: $("netBadge"), chatLog: $("chatLog"),
      toast: $("toastStack"), hint: $("hintBar"), panelLayer: $("panelLayer"),
      panelBackdrop: $("panelBackdrop"),
      panelHost: $("panelHost"), tooltip: $("tooltip"), title: $("title"),
      loading: $("loading"), death: $("death"), ending: $("ending"),
      chatWrap: $("chatWrap"), chatInput: $("chatInput"), chatWho: $("chatWho"),
      drag: null,
    };

    this.dragStack = document.createElement("div");
    this.dragStack.id = "dragStack";
    this.dragStack.className = "hidden";
    document.body.appendChild(this.dragStack);

    this.buildHotbar();
    this.wireTitle();
    this.wirePanel();
    this.wireGlobal();
    this.syncSoundBtn();
  }

  /* ---------------- title and screens ---------------- */
  wireTitle() {
    const btnNew = $("btnNew"), btnContinue = $("btnContinue"), btnMulti = $("btnMulti"), btnHow = $("btnHow");
    if (btnNew) btnNew.addEventListener("click", () => {
      this.game.audio.ensure();
      this.game.audio.sfx("click");
      const raw = ($("seedInput") && $("seedInput").value || "").trim();
      this.game.newWorld(raw);
    });
    if (btnContinue) btnContinue.addEventListener("click", () => {
      this.game.audio.ensure();
      this.game.continueWorld();
    });
    if (btnMulti) btnMulti.addEventListener("click", () => { this.game.audio.sfx("click"); this.openServer(); });
    if (btnHow) btnHow.addEventListener("click", () => this.openHelp());
    const sound = $("soundBtn");
    if (sound) sound.addEventListener("click", () => {
      this.game.audio.ensure();
      this.game.audio.toggleMute();
      this.syncSoundBtn();
    });
    $("btnEndingClose").addEventListener("click", () => this.game.closeEnding());
    $("btnRespawn").addEventListener("click", () => this.game.respawn());
  }

  syncSoundBtn() {
    const b = $("soundBtn");
    if (b) {
      b.textContent = this.game.audio.muted ? "🔇" : "🔊";
      b.setAttribute("aria-label", this.game.audio.muted ? "Sound is off" : "Sound is on");
    }
  }

  showTitle(hasSave) {
    this.hideScreens();
    const mark = $("titleMark");
    if (mark && !mark.src) mark.src = titleMarkURL();
    this.dom.title.classList.remove("hidden");
    this.dom.hud.classList.add("hidden");
    const touch = $("touch");
    if (touch) touch.classList.add("hidden");
    const btn = $("btnContinue");
    if (btn) btn.classList.toggle("hidden", !hasSave);
    const st = $("titleStatus");
    if (st) {
      st.textContent = hasSave ? "A saved world is ready to continue." : "Start with a camp, a guide and a very large hole.";
    }
    this.setTitleButtons(false);
  }

  setTitleButtons(busy) {
    for (const id of ["btnNew", "btnContinue", "btnMulti"]) {
      const b = $(id);
      if (b) b.disabled = !!busy;
    }
  }

  hideScreens() {
    this.dom.title.classList.add("hidden");
    this.dom.loading.classList.add("hidden");
    this.dom.death.classList.add("hidden");
    this.dom.ending.classList.add("hidden");
  }

  showLoading(title, text) {
    this.hideScreens();
    this.dom.hud.classList.add("hidden");
    this.dom.loading.classList.remove("hidden");
    $("loadingTitle").textContent = title || "Shaping the land…";
    $("loadingText").textContent = text || "";
    this.setTitleButtons(true);
  }
  hideLoading() { this.dom.loading.classList.add("hidden"); }
  showHUD() {
    this.dom.hud.classList.remove("hidden");
    this.dom.loading.classList.add("hidden");
    const t = $("touch");
    if (t) t.classList.toggle("hidden", !isTouchDevice());
  }
  showDeath(text) {
    this.dom.death.classList.remove("hidden");
    $("deathText").textContent = text || "The world is quiet for a moment.";
    this.dom.hud.classList.add("hidden");
  }
  showEnding() {
    this.dom.ending.classList.remove("hidden");
  }
  hideEnding() { this.dom.ending.classList.add("hidden"); }

  /* ---------------- hotbar ---------------- */
  buildHotbar() {
    this.dom.hotbar.innerHTML = "";
    for (let i = 0; i < 10; i++) {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "hot-slot";
      b.dataset.index = i;
      b.innerHTML = `<span class="key">${i === 9 ? 0 : i + 1}</span><span class="slot-body"></span>`;
      b.addEventListener("click", () => {
        this.game.local.selected = i;
        this.game.local.updateHeld();
        this.markHotbar();
        this.game.audio.sfx("click");
      });
      this.dom.hotbar.appendChild(b);
    }
  }

  markHotbar() { this.hotbarKey = ""; this.syncActBtn(); }

  /* the touch action button says what it will do next */
  syncActBtn() {
    const b = $("btnAct");
    if (!b) return;
    const p = this.game.local;
    const s = p && p.selectedItem;
    const it = s ? ITEMS[s.id] : null;
    const hook = !!(it && it.kind === "hook");
    b.textContent = hook ? "🪝" : "✋";
    b.setAttribute("aria-label", hook ? "Throw the hook" : "Use, talk or open");
  }

  refreshHotbar() {
    const p = this.game.local;
    if (!p) return;
    const key = p.inv.slice(0, 10).map((s) => (s ? s.id + ":" + s.n : "-")).join("|") + ":" + p.selected;
    if (key === this.hotbarKey) return;
    this.hotbarKey = key;
    [...this.dom.hotbar.children].forEach((el, i) => {
      const s = p.inv[i];
      const body = el.querySelector(".slot-body");
      body.innerHTML = s ? iconTag(s.id) + (s.n > 1 ? `<b class="cnt">${s.n}</b>` : "") : "";
      el.classList.toggle("on", i === p.selected);
      el.title = s ? ITEMS[s.id].name + (s.n > 1 ? " ×" + s.n : "") : "Empty";
    });
  }

  /* ---------------- HUD ---------------- */
  tick(dt, now) {
    if (!this.game.local || this.game.screen === "title") return;
    if (now - this.lastHud > 90) {
      this.lastHud = now;
      this.updateHUD();
    }
    if (now - this.lastMini > 240) {
      this.lastMini = now;
      this.drawMinimap();
    }
    if (this.panelKind === "map" && now - this.lastQuest > 500) {
      this.lastQuest = now;
      this.drawBigMap();
    }
    this.positionDrag();
  }

  updateHUD() {
    const p = this.game.local;
    if (!p) return;
    this.refreshHotbar();
    const hearts = Math.ceil(p.maxHp / 20);
    const hpKey = p.hp + "/" + p.maxHp;
    if (this._hpKey !== hpKey) {
      this._hpKey = hpKey;
      let h = "";
      for (let i = 0; i < hearts; i++) {
        const v = p.hp - i * 20;
        const cls = v >= 20 ? "full" : v > 0 ? "half" : "empty";
        h += `<i class="heart ${cls}" style="background-image:url(${heartURL(cls)})"></i>`;
      }
      h += `<span class="hpnum">${Math.max(0, Math.ceil(p.hp))} / ${p.maxHp}</span>`;
      this.dom.hearts.innerHTML = h;
    }
    this.dom.mana.style.width = Math.max(0, Math.min(100, (p.mana / p.maxMana) * 100)) + "%";
    this.dom.coins.textContent = String(p.coins);
    const cd = this.game.coinLabel;
    if (cd) cd.title = "Coins. Shopkeepers like them.";

    /* buffs */
    const buffNames = { swift: "Swift", iron: "Iron Skin", night: "Owl Sight" };
    const buffs = Object.entries(p.buffs).map(([k, t]) =>
      `<span class="buff" title="${buffNames[k] || k}">${(buffNames[k] || k).slice(0, 1)}<b>${Math.ceil(t)}</b></span>`).join("");
    if (this._buffKey !== buffs) { this._buffKey = buffs; this.dom.buffs.innerHTML = buffs; }

    /* quest */
    const q = questStep(p);
    if (q) {
      this.dom.questChapter.textContent = q.quest.chapter;
      this.dom.questTitle.textContent = q.quest.title;
      this.dom.questStep.textContent = q.step.text;
    } else {
      this.dom.questChapter.textContent = "Epilogue";
      this.dom.questTitle.textContent = "Dawn returns";
      this.dom.questStep.textContent = "The world is yours. Keep building.";
    }

    /* depth */
    const tx = clamp(Math.floor((p.x + p.w / 2) / 16), 0, this.game.world.w - 1);
    const depth = Math.max(0, Math.round((p.y / 16) - this.game.world.surface[tx]));
    const biome = this.game.world.biome[tx];
    let place = "Heartwood";
    if (biome === 1) place = "Ashlands";
    if (biome === 2) place = "Sunken Glade";
    if (p.y / 16 > 262) place = "Underworld";
    else if (depth > 8) place = "Underground";
    this.dom.depth.textContent = place + " · " + depth + "m";

    /* boss */
    const b = this.game.activeBoss;
    this.dom.hud.classList.toggle("bossing", !!(b && !b.dead));
    if (b && !b.dead) {
      this.dom.bossBar.classList.remove("hidden");
      this.dom.bossName.textContent = b.name + (b.burrowed ? " · burrowed" : "");
      this.dom.bossFill.style.width = clamp((b.hp / b.maxHp) * 100, 0, 100) + "%";
    } else {
      this.dom.bossBar.classList.add("hidden");
    }

    /* hint */
    let hint = "";
    if (p.near) {
      hint = p.near.label;
    } else {
      const s = p.selectedItem;
      if (s) {
        const it = ITEMS[s.id];
        if (it.kind === "hook") hint = (this.game.isTouch ? "Tap 🪝 to throw the hook" : "Right click to throw the hook") + " · " + it.name;
        else if (it.kind === "pick" || it.kind === "axe") hint = "Hold left click to mine · " + it.name;
        else if (it.kind === "sword" || it.kind === "bow" || it.kind === "staff" || it.kind === "throw") hint = "Left click to attack · " + it.name;
        else if (it.kind === "block" || it.kind === "furniture" || it.kind === "wall") hint = "Left click to place · " + it.name;
        else hint = it.name;
      } else hint = "Your hands are empty.";
    }
    if (this.dom.hint.textContent !== hint) this.dom.hint.textContent = hint;
    this.updateNetBadge();
  }

  drawMinimap() {
    const p = this.game.local;
    if (!p) return;
    const c = this.dom.minimap;
    const g = c.getContext("2d");
    const w = c.width, h = c.height;
    g.imageSmoothingEnabled = false;
    g.fillStyle = "#0a0e16";
    g.fillRect(0, 0, w, h);
    const world = this.game.world;
    const cx = Math.floor((p.x + p.w / 2) / 16), cy = Math.floor((p.y + p.h / 2) / 16);
    const spanX = Math.floor(w / 4), spanY = Math.floor(h / 4);
    const x0 = cx - Math.floor(spanX / 2), y0 = cy - Math.floor(spanY / 2);
    for (let y = 0; y < h; y += 4) {
      for (let x = 0; x < w; x += 4) {
        const wx = x0 + Math.floor(x / 4), wy = y0 + Math.floor(y / 4);
        if (wx < 0 || wy < 0 || wx >= world.w || wy >= world.h) continue;
        const t = world.get(wx, wy);
        if (!t) {
          const wl = world.getWall(wx, wy);
          if (wl) {
            g.fillStyle = wl === 5 ? "#26343c" : "#171a20";
            g.fillRect(x, y, 4, 4);
          }
          continue;
        }
        g.fillStyle = mapColor(t);
        g.fillRect(x, y, 4, 4);
        if (t === T.TORCH || t === T.LANTERN) {
          g.fillStyle = "#ffe08a";
          g.fillRect(x, y, 2, 2);
        }
      }
    }
    const mx = w / 2 + (p.x + p.w / 2 - (cx + 0.5) * 16) / 16 * 4;
    const my = h / 2 + (p.y + p.h / 2 - (cy + 0.5) * 16) / 16 * 4;
    g.fillStyle = "#fff";
    g.beginPath(); g.arc(clamp(mx, 2, w - 2), clamp(my, 2, h - 2), 3, 0, 7); g.fill();
    g.strokeStyle = "rgba(0,0,0,.6)"; g.stroke();
    for (const npc of this.game.npcs) {
      const nx = w / 2 + (npc.x - (cx + 0.5) * 16) / 16 * 4;
      const ny = h / 2 + (npc.y - (cy + 0.5) * 16) / 16 * 4;
      if (nx < 0 || ny < 0 || nx > w || ny > h) continue;
      g.fillStyle = "#ffd06a"; g.fillRect(nx - 2, ny - 2, 4, 4);
    }
    if (this.game.net && this.game.net.remote) {
      for (const rp of this.game.net.remote.values()) {
        const nx = w / 2 + (rp.x - (cx + 0.5) * 16) / 16 * 4;
        const ny = h / 2 + (rp.y - (cy + 0.5) * 16) / 16 * 4;
        g.fillStyle = "#7fc8ff"; g.fillRect(nx - 2, ny - 2, 4, 4);
      }
    }
    if (this.game.activeBoss && !this.game.activeBoss.dead) {
      const bx = w / 2 + (this.game.activeBoss.x - (cx + 0.5) * 16) / 16 * 4;
      const by = h / 2 + (this.game.activeBoss.y - (cy + 0.5) * 16) / 16 * 4;
      if (bx > 0 && by > 0 && bx < w && by < h) {
        g.fillStyle = "#ff5a6a"; g.beginPath(); g.arc(bx, by, 3, 0, 7); g.fill();
      }
    }
    g.strokeStyle = "rgba(200,210,230,.18)";
    g.strokeRect(0.5, 0.5, w - 1, h - 1);
  }

  updateNetBadge() {
    const n = this.game.net;
    const el = this.dom.netBadge;
    if (!el) return;
    if (n && n.connected) {
      el.classList.remove("hidden");
      el.textContent = (n.mode === "local" ? "Co-op " : n.mode === "direct" ? "Direct " : "Online ") + n.code + (n.owner ? " ★" : "");
      el.title = "Click to open the server panel";
    } else {
      el.classList.add("hidden");
    }
  }

  /* ---------------- chat ---------------- */
  openChat() {
    if (!this.game.net || !this.game.net.connected) return;
    this.dom.chatWrap.classList.remove("hidden");
    this.dom.chatInput.value = "";
    this.dom.chatInput.focus();
    this.game.chatting = true;
  }
  closeChat() {
    this.dom.chatWrap.classList.add("hidden");
    this.dom.chatInput.blur();
    this.game.chatting = false;
  }
  addChat(who, text, system = false) {
    const line = document.createElement("div");
    line.className = "chat-line" + (system ? " sys" : "");
    line.innerHTML = system ? `<span>${escapeHTML(text)}</span>` : `<b>${escapeHTML(who)}</b> <span>${escapeHTML(text)}</span>`;
    this.dom.chatLog.appendChild(line);
    this.chatLines.push(line);
    while (this.chatLines.length > 6) {
      const old = this.chatLines.shift();
      if (old && old.parentNode) old.parentNode.removeChild(old);
    }
    clearTimeout(line._t);
    line._t = setTimeout(() => {
      line.style.opacity = "0";
      setTimeout(() => { if (line.parentNode) line.parentNode.removeChild(line); }, 700);
      const i = this.chatLines.indexOf(line);
      if (i > -1) this.chatLines.splice(i, 1);
    }, 9000);
  }

  toast(msg, kind = "info") {
    const d = document.createElement("div");
    d.className = "toast " + kind;
    d.textContent = msg;
    this.dom.toast.appendChild(d);
    while (this.dom.toast.children.length > 4) this.dom.toast.removeChild(this.dom.toast.firstChild);
    const t = setTimeout(() => { d.classList.add("out"); setTimeout(() => d.remove(), 500); }, 3600);
    this.toastTimers.add(t);
  }

  /* ---------------- panels ---------------- */
  openPanel(kind, data = null) {
    this.panelKind = kind;
    this.panelData = data;
    this.dom.panelLayer.classList.remove("hidden");
    this.game.paused = true;
    this.game.audio.sfx("open");
    this.renderPanel();
    const focus = this.dom.panelHost.querySelector("button, input");
    if (focus && !isTouchDevice()) setTimeout(() => { try { focus.focus(); } catch (e) {} }, 40);
  }

  closePanel() {
    this.returnCursor();
    this.panelKind = null;
    this.panelData = null;
    this.dom.panelLayer.classList.add("hidden");
    this.dom.panelHost.innerHTML = "";
    this.game.paused = this.game.screen !== "play";
    this.game.audio.sfx("click");
  }

  refreshPanel() {
    if (this.panelKind && !this.dom.panelLayer.classList.contains("hidden")) this.renderPanel();
  }

  renderPanel() {
    const kind = this.panelKind;
    if (!kind) return;
    const scroll = this.dom.panelHost.scrollTop;
    let html = "";
    if (kind === "inventory") html = this.panelInventory();
    else if (kind === "craft") html = this.panelCraft();
    else if (kind === "chest") html = this.panelChest();
    else if (kind === "shop") html = this.panelShop();
    else if (kind === "dialogue") html = this.panelDialogue();
    else if (kind === "map") html = this.panelMap();
    else if (kind === "server") html = this.panelServer();
    else if (kind === "help") html = this.panelHelp();
    else if (kind === "pause") html = this.panelPause();
    this.dom.panelHost.innerHTML = html;
    this.dom.panelHost.scrollTop = scroll;
    /* keep the panel's own class out of the way: .dialogue and .map are
       layout classes for the inner content, not for the scroll container */
    this.dom.panelHost.className = "panel-host panel-" + kind;
  }

  panelShell(title, sub, body, extraClass = "") {
    return `<div class="sheet ${extraClass}">
      <header><div><h2>${escapeHTML(title)}</h2>${sub ? `<p>${sub}</p>` : ""}</div>
      <button class="x" type="button" data-act="close" aria-label="Close">✕</button></header>
      <div class="sheet-body">${body}</div></div>`;
  }

  slot(item, kind, index, opts = {}) {
    const it = item ? ITEMS[item.id] : null;
    const label = it ? it.name + (item.n > 1 ? " ×" + item.n : "") : "Empty";
    return `<button type="button" class="slot ${rarityClass(item && item.id)} ${opts.cls || ""}" data-slot="${kind}" data-index="${index}" ${item ? `data-item="${item.id}"` : ""} title="${escapeHTML(label)}">
      ${item ? iconTag(item.id) : ""}${item && item.n > 1 ? `<b class="cnt">${item.n}</b>` : ""}
      ${opts.key ? `<span class="key">${opts.key}</span>` : ""}
    </button>`;
  }

  /* ---------- inventory ---------- */
  panelInventory() {
    const p = this.game.local;
    if (!p) return "";
    const bag = p.inv.slice(10, 30).map((s, i) => this.slot(s, "inv", i + 10)).join("");
    const hot = p.inv.slice(0, 10).map((s, i) => this.slot(s, "inv", i, { key: i === 9 ? 0 : i + 1 })).join("");
    const eq = ["head", "chest", "legs", "acc1", "acc2"].map((k) =>
      this.slot(p.equipment[k], "equip", k, { cls: "equip-slot", key: k === "acc1" || k === "acc2" ? "◇" : "" })).join("");
    const sel = p.selectedItem ? ITEMS[p.selectedItem.id] : null;
    const stats = `<div class="stat-line"><span>Health</span><b>${Math.ceil(p.hp)} / ${p.maxHp}</b></div>
      <div class="stat-line"><span>Mana</span><b>${Math.floor(p.mana)} / ${p.maxMana}</b></div>
      <div class="stat-line"><span>Defence</span><b>${p.defense}</b></div>
      <div class="stat-line"><span>Coins</span><b>${p.coins}¢</b></div>
      <div class="stat-line"><span>In hand</span><b>${sel ? escapeHTML(sel.name) : "—"}</b></div>`;
    const tip = this.cursor ? `<div class="held-note">Holding ${escapeHTML(ITEMS[this.cursor.id].name)} ×${this.cursor.n}. Click a slot to put it down.</div>` : "";
    return this.panelShell("Pack", "Click an item to pick it up. Click armour to wear it.", `
      <div class="inv-layout">
        <aside class="equipment">
          <h3>Worn</h3>
          <div class="equip-grid">${eq}</div>
          <h3>Stats</h3>
          <div class="stats">${stats}</div>
        </aside>
        <div class="pack">
          <h3>Pack <small>20 slots</small></h3>
          <div class="bag-grid">${bag}</div>
          <h3>Hotbar</h3>
          <div class="bag-grid hot-grid">${hot}</div>
          <div class="sheet-actions">
            <button class="btn small" type="button" data-act="trash">Delete held</button>
            <button class="btn small" type="button" data-act="sort">Sort pack</button>
            <button class="btn gold small" type="button" data-act="close">Done</button>
          </div>
          ${tip}
        </div>
      </div>`);
  }

  clickSlot(kind, index) {
    const p = this.game.local;
    if (!p) return;
    if (kind === "equip") {
      if (this.cursor) {
        const it = ITEMS[this.cursor.id];
        const rightSlot = it.kind === "armor" && it.slot === index || it.kind === "accessory" && (index === "acc1" || index === "acc2");
        if (rightSlot) {
          const old = p.equipment[index];
          p.equipment[index] = { id: this.cursor.id, n: 1 };
          this.cursor.n -= 1;
          if (this.cursor.n <= 0) this.cursor = null;
          if (old) {
            if (this.cursor) p.addItem(old.id, old.n);
            else this.cursor = old;
          }
          p.recalc(); p.updateHeld(); this.renderPanel(); this.markHotbar();
          this.game.audio.sfx("click");
        } else this.game.toast("That item does not go there.");
      } else if (p.equipment[index]) {
        if (p.unequip(index)) { p.recalc(); this.renderPanel(); this.markHotbar(); this.game.audio.sfx("click"); }
        else this.game.toast("Your pack is full.");
      }
      return;
    }
    const s = p.inv[index];
    if (!this.cursor && s) {
      const it = ITEMS[s.id];
      if ((it.kind === "armor" || it.kind === "accessory") && this.game.equipmentSlotFor(it)) {
        const slot = this.game.equipmentSlotFor(it);
        const old = p.equipment[slot];
        p.equipment[slot] = { id: s.id, n: 1 };
        p.inv[index] = old || null;
        p.recalc(); p.updateHeld(); this.renderPanel(); this.markHotbar();
        this.game.audio.sfx("click");
        return;
      }
      this.cursor = s;
      p.inv[index] = null;
      this.renderPanel();
      this.updateDragStack();
      this.game.audio.sfx("click");
    } else if (this.cursor) {
      if (s && s.id === this.cursor.id) {
        const def = ITEMS[s.id];
        const room = def.stack > 1 ? def.stack - s.n : 0;
        const take = Math.min(room, this.cursor.n);
        s.n += take;
        this.cursor.n -= take;
        if (this.cursor.n <= 0) this.cursor = null;
      } else {
        p.inv[index] = { id: this.cursor.id, n: this.cursor.n };
        this.cursor = s ? { id: s.id, n: s.n } : null;
      }
      p.updateHeld();
      this.renderPanel();
      this.updateDragStack();
      this.markHotbar();
      this.game.audio.sfx("click");
    }
  }

  sortPack() {
    const p = this.game.local;
    if (!p) return;
    const all = [];
    for (let i = 0; i < p.inv.length; i++) {
      if (i >= 30 && i < 35) continue;
      if (p.inv[i]) all.push(p.inv[i]);
      p.inv[i] = null;
    }
    all.sort((a, b) => (ITEMS[a.id].kind + a.id).localeCompare(ITEMS[b.id].kind + b.id));
    for (const s of all) p.addItem(s.id, s.n);
    if (this.cursor) { p.addItem(this.cursor.id, this.cursor.n); this.cursor = null; }
    p.updateHeld(); this.renderPanel(); this.markHotbar();
  }

  returnCursor() {
    if (this.cursor && this.game.local) {
      this.game.local.addItem(this.cursor.id, this.cursor.n);
      this.game.local.updateHeld();
      this.markHotbar();
      this.cursor = null;
    }
    if (this.dragStack) this.dragStack.classList.add("hidden");
  }

  /* ---------- crafting ---------- */
  stationsNear() {
    const p = this.game.local;
    const set = new Set();
    if (!p) return set;
    const cx = Math.floor((p.x + p.w / 2) / 16), cy = Math.floor((p.y + p.h / 2) / 16);
    for (let y = cy - 6; y <= cy + 6; y++) {
      for (let x = cx - 8; x <= cx + 8; x++) {
        const t = this.game.world.get(x, y);
        if (t === T.WORKBENCH) set.add("workbench");
        else if (t === T.ANVIL) set.add("anvil");
        else if (t === T.FURNACE) set.add("furnace");
      }
    }
    return set;
  }

  canCraft(r) {
    const p = this.game.local;
    const stations = this.stationsNear();
    if (r.at && !stations.has(r.at) && !(r.at === "workbench" && stations.has("anvil"))) return false;
    for (const [id, n] of Object.entries(r.need)) if (p.countItem(id) < n) return false;
    return true;
  }

  panelCraft() {
    const p = this.game.local;
    if (!p) return "";
    const stations = this.stationsNear();
    const stNames = [...stations].map((s) => s === "workbench" ? "Workbench" : s === "anvil" ? "Anvil" : "Furnace");
    const list = RECIPES.map((r, i) => ({ r, i }))
      .sort((a, b) => {
        const ca = this.canCraft(a.r), cb = this.canCraft(b.r);
        if (ca !== cb) return ca ? -1 : 1;
        return a.r.out.localeCompare(b.r.out);
      });
    const html = list.map(({ r, i }) => {
      const it = ITEMS[r.out];
      if (!it) return "";
      const at = r.at ? (r.at === "workbench" ? "Workbench" : r.at === "anvil" ? "Anvil" : "Furnace") : "Anywhere";
      const stationOk = !r.at || stations.has(r.at) || (r.at === "workbench" && stations.has("anvil"));
      const needs = Object.entries(r.need).map(([id, n]) => {
        const have = p.countItem(id);
        const ok = have >= n;
        return `<span class="need ${ok ? "ok" : "no"}">${iconTag(id, "miniico")}${escapeHTML(ITEMS[id] ? ITEMS[id].name : id)} ${Math.min(have, n)}/${n}</span>`;
      }).join("");
      const can = stationOk && Object.entries(r.need).every(([id, n]) => p.countItem(id) >= n);
      return `<div class="recipe ${can ? "can" : ""}">
        <div class="r-icon">${iconTag(r.out)}<b>${r.n}</b></div>
        <div class="r-main">
          <div class="r-name">${escapeHTML(it.name)} <small>${at}</small></div>
          <div class="needs">${needs}</div>
        </div>
        <button class="btn small ${can ? "gold" : ""}" type="button" data-act="craft" data-index="${i}" ${can ? "" : "disabled"}>Make</button>
      </div>`;
    }).join("");
    return this.panelShell("Craft", stations.size ? "Stations nearby: " + stNames.join(", ") : "No station nearby. Place a workbench to unlock more recipes.", `
      <div class="craft-note">Every recipe is shown. Greyed recipes need materials or a station.</div>
      <div class="recipe-list">${html}</div>`);
  }

  /* ---------- chest ---------- */
  panelChest() {
    const p = this.game.local;
    const key = this.panelData && this.panelData.key;
    if (!p || !key) return "";
    const items = this.game.world.chests.get(key) || [];
    const chestSlots = [];
    for (let i = 0; i < 24; i++) chestSlots.push(this.slot(items[i] || null, "chest", i));
    const bag = p.inv.slice(10, 30).map((s, i) => this.slot(s, "inv", i + 10)).join("");
    return this.panelShell("Chest", "Click an item to move it. Close the chest when you are done.", `
      <h3 class="chest-head">Chest</h3>
      <div class="bag-grid chest-grid">${chestSlots.join("")}</div>
      <div class="sheet-actions"><button class="btn small gold" type="button" data-act="lootall">Take all</button></div>
      <h3 class="chest-head">Your pack</h3>
      <div class="bag-grid">${bag}</div>
      <p class="small muted">Anything left in the chest stays here. Chests are saved with the world.</p>`);
  }

  moveChestToBag(index) {
    const p = this.game.local;
    const key = this.panelData.key;
    const items = this.game.world.chests.get(key);
    if (!p || !items || !items[index]) return;
    const s = items[index];
    const left = p.addItem(s.id, s.n);
    if (left === 0) items[index] = null;
    else s.n = left;
    p.updateHeld();
    this.markHotbar();
    this.game.net.sendChest(key, items);
    this.renderPanel();
    this.game.audio.sfx("pickup");
  }
  moveBagToChest(index) {
    const p = this.game.local;
    const key = this.panelData.key;
    const items = this.game.world.chests.get(key);
    const s = p.inv[index];
    if (!p || !items || !s) return;
    if (items.length < 24) {
      items.push({ id: s.id, n: s.n });
      p.inv[index] = null;
      p.updateHeld();
      this.markHotbar();
      this.game.net.sendChest(key, items);
      this.renderPanel();
      this.game.audio.sfx("place");
    }
  }
  lootAll() {
    const items = this.game.world.chests.get(this.panelData.key);
    if (!items) return;
    for (let i = 0; i < items.length; i++) {
      if (!items[i]) continue;
      const left = this.game.local.addItem(items[i].id, items[i].n);
      if (left === 0) items[i] = null;
      else items[i].n = left;
    }
    this.game.local.updateHeld();
    this.markHotbar();
    this.game.net.sendChest(this.panelData.key, items);
    this.renderPanel();
    this.game.audio.sfx("pickup");
  }

  /* ---------- shop ---------- */
  panelShop() {
    const p = this.game.local;
    const npc = this.panelData && this.panelData.npc;
    if (!p || !npc) return "";
    const stock = npc.data.shop || [];
    const lines = stock.map((s, i) => {
      const it = ITEMS[s.id];
      if (!it) return "";
      const full = p.countItem(s.id) >= (it.stack || 1) && it.stack === 1;
      return `<div class="shop-row">
        <div class="shop-icon">${iconTag(s.id)}</div>
        <div class="shop-main"><b>${escapeHTML(it.name)}</b><span>${escapeHTML(it.desc || "")}</span></div>
        <div class="shop-buy"><b>${s.price}¢</b><button class="btn small ${p.coins >= s.price ? "gold" : ""}" type="button" data-act="buy" data-index="${i}" ${p.coins < s.price ? "disabled" : ""}>Buy${s.n > 1 ? " ×" + s.n : ""}</button></div>
      </div>`;
    }).join("");
    return this.panelShell(npc.name, escapeHTML(npc.role) + " · you have " + p.coins + "¢", `
      <div class="shop-list">${lines || '<p class="muted">Nothing in stock today.</p>'}</div>
      <div class="sheet-actions"><button class="btn small" type="button" data-act="talk">Back to talk</button></div>`);
  }

  /* ---------- dialogue ---------- */
  npcPortrait(npc, size = 92) {
    const c = document.createElement("canvas");
    c.width = size; c.height = size;
    const g = c.getContext("2d");
    g.imageSmoothingEnabled = false;
    g.save();
    g.translate(size / 2, size - 14);
    g.scale(2.2, 2.2);
    drawNPC(g, { ...npc, x: -8, y: -30 }, 0.4);
    g.restore();
    return c.toDataURL();
  }

  panelDialogue() {
    const npc = this.panelData && this.panelData.npc;
    if (!npc) return "";
    const q = questStep(this.game.local);
    const lineIndex = Math.floor((Date.now() / 7000) % Math.max(1, npc.data.lines.length));
    const line = npc.id === "wren" && q ? q.quest.hint : npc.data.lines[lineIndex];
    const heal = npc.data.heal;
    const portrait = this.npcPortrait(npc);
    return this.panelShell(npc.name, escapeHTML(npc.role), `
      <div class="dialogue">
        <div class="portrait"><img src="${portrait}" alt=""></div>
        <div class="dtext"><p>${escapeHTML(line)}</p>
          <div class="dialogue-actions">
            ${npc.data.shop ? '<button class="btn small gold" type="button" data-act="shop">Shop</button>' : ""}
            ${heal ? `<button class="btn small" type="button" data-act="heal">Mend me — ${heal}¢</button>` : ""}
            <button class="btn small" type="button" data-act="hint">Ask about the road</button>
            <button class="btn small ghost" type="button" data-act="close">Goodbye</button>
          </div>
        </div>
      </div>
      <div class="npc-hint">${q ? "Current task: " + escapeHTML(q.quest.title) + " — " + escapeHTML(q.step.text) : "The road is open."}</div>`);
  }

  /* ---------- map ---------- */
  panelMap() {
    const p = this.game.local;
    if (!p) return "";
    const w = this.game.world.w, h = this.game.world.h;
    return this.panelShell("Map", "Only places you have visited are shown.", `
      <div class="map-frame"><canvas id="bigmap" width="${w}" height="${h}"></canvas></div>
      <div class="map-legend"><span><i class="dot you"></i>You</span><span><i class="dot npc"></i>NPC</span><span><i class="dot boss"></i>Boss</span><span><i class="dot camp"></i>Camp</span></div>`);
  }

  mapChunkKey(x, y) { return Math.floor(x / 24) + "," + Math.floor(y / 24); }

  buildMapBase() {
    if (this.mapCache && this.mapCacheSeed === this.game.world.seed && !this.mapCacheDirty) return this.mapCache;
    const world = this.game.world;
    const c = document.createElement("canvas");
    c.width = world.w; c.height = world.h;
    const g = c.getContext("2d");
    const img = g.createImageData(world.w, world.h);
    const d = img.data;
    for (let y = 0; y < world.h; y++) {
      for (let x = 0; x < world.w; x++) {
        const i = (y * world.w + x) * 4;
        const t = world.get(x, y);
        let col;
        if (!t) {
          const wl = world.getWall(x, y);
          col = wl === 5 ? [47, 60, 68] : wl === 6 ? [54, 44, 48] : wl ? [34, 38, 44] : y < world.surface[x] ? [18, 26, 40] : [10, 12, 17];
        } else {
          col = hexToRgb(mapColor(t));
        }
        d[i] = col[0]; d[i + 1] = col[1]; d[i + 2] = col[2]; d[i + 3] = 255;
      }
    }
    g.putImageData(img, 0, 0);
    this.mapCache = c;
    this.mapCacheSeed = world.seed;
    this.mapCacheDirty = false;
    return c;
  }

  drawBigMap() {
    const c = $("bigmap");
    if (!c) return;
    const p = this.game.local;
    const g = c.getContext("2d");
    const base = this.buildMapBase();
    g.imageSmoothingEnabled = false;
    g.drawImage(base, 0, 0);
    /* fog over unexplored chunks */
    g.fillStyle = "rgba(4,6,10,.93)";
    const cols = Math.ceil(c.width / 24), rows = Math.ceil(c.height / 24);
    for (let cy = 0; cy < rows; cy++) {
      for (let cx = 0; cx < cols; cx++) {
        if (!this.game.explored.has(cx + "," + cy)) g.fillRect(cx * 24, cy * 24, 24, 24);
      }
    }
    const ex = Math.floor((p.x + p.w / 2) / 16), ey = Math.floor((p.y + p.h / 2) / 16);
    g.strokeStyle = "rgba(255,255,255,.16)";
    g.lineWidth = 1;
    g.strokeRect(Math.floor(ex / 24) * 24, Math.floor(ey / 24) * 24, 24, 24);
    g.fillStyle = "#ffffff";
    g.beginPath(); g.arc(ex, ey, 3, 0, 7); g.fill();
    g.strokeStyle = "#0b0f16"; g.stroke();
    for (const npc of this.game.npcs) {
      g.fillStyle = "#ffd06a";
      g.beginPath(); g.arc(npc.x / 16, npc.y / 16, 2.5, 0, 7); g.fill();
    }
    for (const rp of this.game.net.remote.values()) {
      g.fillStyle = "#7fc8ff";
      g.beginPath(); g.arc(rp.x / 16, rp.y / 16, 2.5, 0, 7); g.fill();
    }
    if (this.game.activeBoss && !this.game.activeBoss.dead) {
      const b = this.game.activeBoss;
      g.fillStyle = "#ff5a6a";
      g.beginPath(); g.arc(b.x / 16, b.y / 16, 3.5, 0, 7); g.fill();
    }
    g.fillStyle = "#7ae08a";
    g.beginPath(); g.arc(this.game.world.spawn.x / 16, this.game.world.spawn.y / 16, 2.5, 0, 7); g.fill();
  }

  /* ---------- server ---------- */
  panelServer() {
    const n = this.game.net;
    const connected = n && n.connected;
    let body = "";
    if (connected) {
      const owners = (n.owners.length ? n.owners : ["you"]).map((o, i) => `<span class="owner-chip">${i === 0 ? "★" : "☆"} ${escapeHTML(o)}</span>`).join("");
      const players = [...n.players.values()].map((pl) =>
        `<div class="player-row"><span>${escapeHTML(pl.name)}${pl.owner ? " ★" : ""}${pl.id === n.id ? " (you)" : ""}</span>
        ${n.owner && pl.id !== n.id ? `<button class="btn tiny" data-act="kick" data-id="${pl.id}">Remove</button>` : ""}</div>`).join("");
      body = `
        <div class="mp-status"><span class="live"></span>${n.mode === "local" ? "Same-device co-op" : n.mode === "direct" ? "Direct play" : "Online server"} · room <b>${escapeHTML(n.code)}</b></div>
        <div class="mp-code"><b>${escapeHTML(n.code)}</b><button class="btn small" type="button" data-act="copycode">Copy room code</button></div>
        ${n.mode === "direct" ? `<div class="field-row"><input id="inviteLink" readonly value="${escapeHTML(n.inviteLink())}"><button class="btn small gold" type="button" data-act="copylink">Copy link</button></div>
        <p class="small muted">Send the code or the link to your friends. The link opens a window that joins for them.</p>` : ""}
        <h3>Owners</h3><div class="owners">${owners}</div>
        <p class="small muted">${n.mode === "direct" ? "The host keeps the world and can reset it." : "Two owners can run this room. Both can invite the other, remove players and reset the world."}</p>
        <h3>Players (${n.players.size})</h3><div class="players">${players}</div>
        <div class="mp-actions">
          ${n.mode === "direct" ? "" : `<button class="btn small gold" type="button" data-act="invite">Co-owner invite code</button>`}
          ${n.owner ? '<button class="btn small danger" type="button" data-act="reset">Reset world</button>' : ""}
          <button class="btn small" type="button" data-act="leave">Leave room</button>
        </div>
        ${!n.owner && n.mode !== "direct" ? `<h3>Become a co-owner</h3><p class="small">Ask the owner for an invite code. You will reconnect with your new key.</p>
          <div class="field-row"><input id="claimInput" maxlength="6" placeholder="INVITE"><button class="btn small" type="button" data-act="claim">Claim</button></div>` : ""}
        ${this.claimCode ? `<div class="invite-box">Share this code with your second owner:<b>${escapeHTML(this.claimCode)}</b><span>It works once, for 15 minutes. Their account name should be their player name.</span></div>` : ""}
        <div class="mp-links"><button class="btn small ghost" type="button" data-act="refresh">Refresh</button><span class="panel-error">${escapeHTML(this.panelError || "")}</span></div>`;
      return this.panelShell("Shared world", "You are " + (n.owner ? "an owner" : "a guest") + " in room " + escapeHTML(n.code), body);
    }
    const server = this.game.settings.server || this.defaultServer();
    const name = this.game.playerName || "Wanderer";
    body = `
      <p class="lead">Host one world, then give your friends the code. They join from any phone or computer. No server and no setup.</p>
      <div class="mp-block">
        <h3>1. Your name</h3>
        <div class="field-row"><label for="playerName">Name</label><input id="playerName" maxlength="16" value="${escapeHTML(name)}" autocomplete="off"></div>
      </div>
      <div class="mp-block">
        <h3>2. Host a world</h3>
        <p class="small">The world you have open is shared as it is. From the title screen, the host starts a new world.</p>
        <div class="sheet-actions"><button class="btn gold" type="button" data-act="hostdirect">Host a world</button></div>
        <p class="small muted">Keep this page open. The room closes when the host leaves.</p>
      </div>
      <div class="mp-block">
        <h3>3. Join a friend</h3>
        <div class="field-row"><input id="joinCode" maxlength="5" placeholder="5-LETTER CODE" autocomplete="off"><button class="btn gold" type="button" data-act="joindirect">Join</button></div>
        <p class="small muted">A friend's invite link fills in the code for you.</p>
      </div>
      <div class="panel-error">${escapeHTML(this.panelError || "")}</div>
      <details class="mp-more">
        <summary>Play in two tabs on this device</summary>
        <p class="small">No internet needed. Open this page in a second tab.</p>
        <div class="field-row"><input id="localJoinCode" maxlength="5" placeholder="ROOM (optional)"><button class="btn small" type="button" data-act="localjoin">Host / join</button></div>
      </details>
      <details class="mp-more">
        <summary>Own room server (advanced)</summary>
        <p class="small">Run the small Node server that comes with Terrafall, then connect here.</p>
        <div class="field-row"><label>Server</label><input id="serverUrl" value="${escapeHTML(server)}" placeholder="https://your-server"></div>
        <div class="field-row"><label>Room name</label><input id="roomName" maxlength="24" placeholder="The quiet valley"></div>
        <div class="field-row"><label>World seed</label><input id="mpSeed" inputmode="numeric" maxlength="9" placeholder="random"></div>
        <div class="sheet-actions">
          <button class="btn" type="button" data-act="create">Create room</button>
          <button class="btn" type="button" data-act="join">Join with code</button>
        </div>
        <div class="field-row"><input id="claimCode" maxlength="6" placeholder="CO-OWNER INVITE"><button class="btn small" type="button" data-act="claimpre">Become co-owner</button></div>
      </details>`;
    return this.panelShell("Play with a friend", "No server and no setup. The host keeps the world.", body);
  }

  defaultServer() {
    try {
      if (location.port === "8787") return location.origin;
      if (location.hostname === "localhost" || location.hostname === "127.0.0.1") return "http://localhost:8787";
    } catch (e) {}
    return "http://localhost:8787";
  }

  async onlineAction(kind) {
    const n = this.game.net;
    const $v = (id, fallback = "") => { const e = $(id); return e ? e.value.trim() : fallback; };
    const server = $v("serverUrl", this.game.settings.server || this.defaultServer());
    const name = $v("playerName", this.game.playerName) || "Wanderer";
    this.game.playerName = name;
    this.game.settings.server = server;
    this.game.settings.name = name;
    this.game.saveSettings();
    try {
      this.panelError = "";
      if (kind === "hostdirect") {
        this.setPanelBusy("Opening your room…");
        await n.hostDirect(name);
        this.closePanel();
        return;
      }
      if (kind === "joindirect") {
        const code = ($v("joinCode") || "").toUpperCase().trim();
        if (code.length < 4) { this.panelError = "Type the room code."; this.renderPanel(); return; }
        this.setPanelBusy("Knocking on the room…");
        await n.joinDirect(code, name);
        this.closePanel();
        return;
      }
      if (kind === "localjoin") {
        let code = ($v("localJoinCode") || "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 5);
        n.startLocal(code, name);
        if (!n.connected) { this.panelError = "Could not open local co-op in this browser."; this.renderPanel(); return; }
        this.closePanel();
        return;
      }
      if (kind === "create") {
        const seedRaw = $v("mpSeed");
        const seed = seedRaw ? Number(seedRaw) || Math.abs(hashString(seedRaw)) : Math.floor(Math.random() * 1e9);
        this.setPanelBusy("Creating room…");
        await n.createRoom(server, $v("roomName") || "Terrafall world", name, seed);
        this.closePanel();
        return;
      }
      if (kind === "join") {
        const code = ($v("joinCode") || "").toUpperCase().trim();
        if (code.length < 4) { this.panelError = "Type a room code."; this.renderPanel(); return; }
        this.setPanelBusy("Joining room…");
        await n.joinRoom(server, code, name);
        this.closePanel();
        return;
      }
      if (kind === "claimpre" || kind === "claim") {
        const code = ($v("claimCode") || $v("claimInput") || "").trim();
        const room = (n.connected ? n.code : $v("joinCode")) || "";
        const useServer = n.connected ? n.server : server;
        if (!room || !code) { this.panelError = "You need the room code and the invite code."; this.renderPanel(); return; }
        this.setPanelBusy("Claiming co-owner…");
        await n.claimOwner(useServer, room, code, name);
        this.closePanel();
      }
    } catch (e) {
      this.panelError = e.message || "Could not connect.";
      this.renderPanel();
    }
  }

  hashString(s) {
    let h = 0;
    for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
    return h;
  }

  setPanelBusy(text) {
    this.panelError = text;
    const err = this.dom.panelHost.querySelector(".panel-error");
    if (err) err.textContent = text;
  }

  onClaimCode(code, expires) {
    this.claimCode = code;
    this.claimExpires = expires || Date.now() + 900000;
    if (this.panelKind === "server") this.renderPanel();
    this.toast("Invite code " + code + " — share it with your second owner.");
  }

  async copyText(text, label) {
    try {
      await navigator.clipboard.writeText(text);
      this.toast(label || "Copied.");
    } catch (e) {
      this.toast(text);
    }
  }

  /* ---------- help / pause ---------- */
  panelHelp() {
    return this.panelShell("How to play", "Terrafall is a small sandbox with a story. Take your time.", `
      <div class="help-grid">
        <div><h3>Move</h3><p><kbd>A</kbd> <kbd>D</kbd> or arrows. <kbd>Space</kbd> to jump. <kbd>S</kbd> drops through wooden platforms.</p></div>
        <div><h3>Hands</h3><p>Left click uses the item in your hand: mine, chop, swing, shoot or place. <kbd>E</kbd> opens doors, chests and talks.</p></div>
        <div><h3>Pack</h3><p><kbd>I</kbd> pack · <kbd>C</kbd> craft · <kbd>M</kbd> map · <kbd>1</kbd>–<kbd>0</kbd> hotbar. <kbd>Q</kbd> drops one item.</p></div>
        <div><h3>Home</h3><p>Place a bed to set your respawn point. Keep torches in dark caves.</p></div>
        <div><h3>Station</h3><p>A workbench unlocks small recipes. A furnace smelts ore. An anvil forges weapons and armour.</p></div>
        <div><h3>Story</h3><p>Wren at the camp gives you the next step. Six old guardians stand between the world and the dawn.</p></div>
      </div>
      <h3>Tips</h3>
      <ul class="help-list">
        <li>A boss summon only works in the right place: night sky for the first two, the Ashlands for Bonecoil, the Underworld for the Warden, the Ember Altar for the Ember King and the Dawn Altar for the First Root.</li>
        <li>The Ember Fortress waits below the camp. The Dawn Altar is in the lowest room of the Sunken Archive.</li>
        <li>Iron picks cut silver and gold. Aether picks cut sunsteel.</li>
        <li>Life crystals raise health. Find them in caves.</li>
        <li>Friends: open <b>Play with a friend</b>, host a world, then share the 5-letter code or the invite link. No server is needed.</li>
      </ul>
      <p class="small muted">All art and sound are made in your browser. No third-party game files are used.</p>
      <div class="sheet-actions"><button class="btn" type="button" data-act="close">Back</button></div>`);
  }

  panelPause() {
    return this.panelShell("Paused", "The world waits.", `
      <div class="pause-buttons">
        <button class="btn gold" type="button" data-act="resume">Keep playing</button>
        <button class="btn" type="button" data-act="save">Save world</button>
        <button class="btn" type="button" data-act="help">How to play</button>
        <button class="btn" type="button" data-act="quit">Save and go to title</button>
      </div>
      <p class="small muted">${this.game.net.connected ? "This is a shared room. Your building is saved on the room server." : "Saved worlds stay in this browser."}</p>`);
  }

  /* ---------------- panel events ---------------- */
  wirePanel() {
    this.dom.panelBackdrop.addEventListener("click", () => {
      if (this.panelKind !== "pause" && this.panelKind !== "dialogue") this.closePanel();
    });
    this.dom.netBadge.addEventListener("click", () => this.openServer());
    this.dom.panelHost.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-act]");
      if (btn) {
        this.onPanelAction(btn.dataset.act, btn);
        return;
      }
      const slot = e.target.closest("[data-slot]");
      if (!slot) return;
      const kind = slot.dataset.slot;
      const index = slot.dataset.index;
      if (kind === "inv") {
        if (this.panelKind === "chest") this.moveBagToChest(+index);
        else this.clickSlot("inv", +index);
      } else if (kind === "chest") {
        this.moveChestToBag(+index);
      } else if (kind === "equip") {
        this.clickSlot("equip", index);
      }
    });
    const panel = this.dom.panelHost;
    panel.addEventListener("mousemove", (e) => {
      const slot = e.target.closest("[data-item]");
      if (!slot) { this.dom.tooltip.classList.add("hidden"); return; }
      this.showTooltip(slot.dataset.item, e.clientX, e.clientY);
    });
    panel.addEventListener("mouseleave", () => this.dom.tooltip.classList.add("hidden"));
  }

  onPanelAction(act, btn) {
    const p = this.game.local;
    if (act === "close") { this.closePanel(); return; }
    if (act === "resume") { this.closePanel(); return; }
    if (act === "save") { this.game.saveGame(); this.toast("World saved."); return; }
    if (act === "help") { this.openHelp(); return; }
    if (act === "quit") { this.game.saveAndTitle(); return; }
    if (act === "craft") {
      const r = RECIPES[+btn.dataset.index];
      if (r && this.game.craftRecipe(r)) this.renderPanel();
      return;
    }
    if (act === "trash") {
      if (this.cursor && confirm("Delete " + ITEMS[this.cursor.id].name + " ×" + this.cursor.n + "?")) {
        this.cursor = null; this.renderPanel();
      }
      return;
    }
    if (act === "sort") { this.sortPack(); return; }
    if (act === "lootall") { this.lootAll(); return; }
    if (act === "buy") {
      const npc = this.panelData.npc;
      const s = npc.data.shop[+btn.dataset.index];
      if (s && this.game.buyItem(s)) this.renderPanel();
      return;
    }
    if (act === "shop") { this.openShop(this.panelData.npc); return; }
    if (act === "heal") {
      const npc = this.panelData.npc;
      if (npc.data.heal) {
        if (p.coins < npc.data.heal) this.toast("Not enough coins.");
        else if (p.hp >= p.maxHp) this.toast("You are already whole.");
        else {
          p.coins -= npc.data.heal;
          p.hp = p.maxHp;
          this.game.audio.sfx("heal");
          this.toast("Mended.");
          this.renderPanel();
        }
      }
      return;
    }
    if (act === "hint") {
      const q = questStep(p);
      this.toast(q ? q.quest.hint : "The road is open. The world is yours.", "info");
      return;
    }
    if (act === "copycode") { this.copyText(this.game.net.code, "Room code copied."); return; }
    if (act === "invite") { this.game.net.claimCode(); this.toast("Asking the server for an invite code…"); return; }
    if (act === "kick") {
      if (confirm("Remove this player from the room?")) this.game.net.kick(btn.dataset.id);
      return;
    }
    if (act === "reset") {
      if (Date.now() - this.confirmReset < 4000) {
        this.game.net.resetWorld();
        this.confirmReset = 0;
        this.toast("World reset.");
      } else {
        this.confirmReset = Date.now();
        this.toast("Click reset again within 4 seconds to erase every edit.");
      }
      return;
    }
    if (act === "leave") {
      this.game.leaveMultiplayer();
      return;
    }
    if (act === "refresh") { this.renderPanel(); return; }
    if (act === "copylink") { this.copyText(this.game.net.inviteLink(), "Invite link copied. Send it to your friend."); return; }
    if (act === "localjoin") { this.onlineAction("localjoin"); return; }
    if (act === "hostdirect" || act === "joindirect") { this.onlineAction(act); return; }
    if (act === "create" || act === "join" || act === "claimpre" || act === "claim") {
      this.onlineAction(act);
      return;
    }
  }

  openInventory() { this.openPanel("inventory"); }
  openCraft() { this.openPanel("craft"); }
  openChest(key) { this.openPanel("chest", { key }); }
  openShop(npc) { this.openPanel("shop", { npc }); }
  openDialogue(npc) { this.openPanel("dialogue", { npc }); }
  openMap() { this.openPanel("map"); this.drawBigMap(); }
  openServer() {
    if (!this.game.net.connected) this.panelError = "";
    this.openPanel("server");
    try {
      const q = new URLSearchParams(location.search);
      const server = q.get("server") || q.get("s") || "";
      const code = q.get("join") || q.get("room") || "";
      const si = $("serverUrl");
      if (si && server) si.value = server;
      const ji = $("joinCode");
      if (ji && code) ji.value = code.toUpperCase();
    } catch (e) {}
  }
  /* an invite link opens this page with ?join=CODE&mode=direct */
  maybeInvite() {
    let code = "";
    let direct = false;
    try {
      const q = new URLSearchParams(location.search);
      code = (q.get("join") || q.get("room") || "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 5);
      direct = q.get("mode") === "direct";
    } catch (e) { return; }
    if (!direct || code.length < 4) return;
    this.toast("Joining room " + code + "…");
    this.game.net.joinDirect(code, this.game.playerName || "Wanderer").then(() => {
      this.closePanel();
    }).catch((err) => {
      this.game.net.stop();
      this.game.ui.showTitle(!!this.game.savedGame());
      this.openServer();
      this.panelError = (err && err.message) || "Could not join the room.";
      this.renderPanel();
      const j = $("joinCode");
      if (j) j.value = code;
    });
  }

  openHelp() { this.openPanel("help"); }
  openPause() { this.openPanel("pause"); }

  /* ---------------- tooltip ---------------- */
  showTooltip(id, x, y) {
    const it = ITEMS[id];
    if (!it) return;
    let stats = "";
    if (it.dmg) stats += `<span>Damage <b>${it.dmg}</b></span>`;
    if (it.defense) stats += `<span>Defence <b>${it.defense}</b></span>`;
    if (it.power) stats += `<span>Power <b>${it.power}</b></span>`;
    if (it.heal) stats += `<span>Heals <b>${it.heal}</b></span>`;
    if (it.mana) stats += `<span>Mana <b>${it.mana}</b></span>`;
    if (it.slot) stats += `<span>Slot <b>${it.slot}</b></span>`;
    this.dom.tooltip.innerHTML = `<b class="tt-name">${escapeHTML(it.name)}</b><span class="tt-kind">${it.kind}</span>${stats}<p>${escapeHTML(it.desc || "")}</p>`;
    this.dom.tooltip.classList.remove("hidden");
    const tw = this.dom.tooltip.offsetWidth, th = this.dom.tooltip.offsetHeight;
    let left = x + 16, top = y + 16;
    if (left + tw > innerWidth - 10) left = x - tw - 12;
    if (top + th > innerHeight - 10) top = y - th - 12;
    this.dom.tooltip.style.left = Math.max(8, left) + "px";
    this.dom.tooltip.style.top = Math.max(8, top) + "px";
  }

  /* ---------------- drag icon ---------------- */
  positionDrag() {
    if (!this.cursor) {
      this.dragStack.classList.add("hidden");
      return;
    }
    const x = this.game.mouse.sx || 0, y = this.game.mouse.sy || 0;
    if (!this.dragStack.classList.contains("hidden")) {
      this.dragStack.style.left = x - 16 + "px";
      this.dragStack.style.top = y - 16 + "px";
    }
  }

  updateDragStack() {
    if (!this.cursor) { this.dragStack.classList.add("hidden"); return; }
    this.dragStack.className = "drag-stack";
    this.dragStack.innerHTML = iconTag(this.cursor.id) + (this.cursor.n > 1 ? `<b>${this.cursor.n}</b>` : "");
    this.positionDrag();
  }

  /* ---------------- global events ---------------- */
  wireGlobal() {
    window.addEventListener("keydown", (e) => {
      if (document.activeElement === this.dom.chatInput) {
        if (e.key === "Enter") {
          e.preventDefault();
          const text = this.dom.chatInput.value.trim();
          if (text) {
            const name = this.game.playerName || "Wanderer";
            this.game.net.sendChat(text);
            if (this.game.net.mode === "local") this.addChat(name, text);
          }
          this.closeChat();
        } else if (e.key === "Escape") {
          this.closeChat();
        }
        return;
      }
      if (e.key === "Escape" && this.panelKind) {
        if (this.panelKind !== "dialogue" && this.panelKind !== "pause") this.closePanel();
        else if (this.panelKind === "pause") this.closePanel();
        return;
      }
      if (this.game.screen === "play" && !this.panelKind) {
        if (e.key === "i" || e.key === "I") { e.preventDefault(); this.openInventory(); }
        else if (e.key === "c" || e.key === "C") { e.preventDefault(); this.openCraft(); }
        else if (e.key === "m" || e.key === "M") { e.preventDefault(); this.openMap(); }
        else if (e.key === "Escape") { e.preventDefault(); this.openPause(); }
        else if (e.key === "Enter" && this.game.net.connected) { e.preventDefault(); this.openChat(); }
      }
    });
    window.addEventListener("mousemove", (e) => { this.positionDrag(); });
    this.dom.chatInput.addEventListener("keydown", (e) => {
      if (e.key === "Escape") this.closeChat();
    });
  }

  setPanelError(text) {
    this.panelError = text;
    const el = this.dom.panelHost.querySelector(".panel-error");
    if (el) el.textContent = text;
  }
}

function hexToRgb(hex) {
  if (!hex) return [20, 20, 24];
  if (hex.startsWith("#")) {
    const n = parseInt(hex.slice(1), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  const m = hex.match(/(\d+)[^\d]+(\d+)[^\d]+(\d+)/);
  return m ? [+m[1], +m[2], +m[3]] : [20, 20, 24];
}
