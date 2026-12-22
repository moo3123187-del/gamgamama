/* Hollowroot — game loop, physics, combat, UI, saves and rendering. */
(function () {
  "use strict";
  const HW = window.HW, T = HW.T, TILE = HW.TILE, ITEMS = HW.ITEMS, TILES = HW.TILES, RECIPES = HW.RECIPES, QUESTS = HW.QUESTS, HArt = window.HArt, AU = window.HollowAudio;
  const HC = window.HContent, BOSSES = HC.BOSSES, NPCS = HC.NPCS, SETS = HW.SETS;
  const W = HW.W, H = HW.H, ZOOM = 2;
  const SAVE_KEY = "arcade.hollowroot.v1", BEST_KEY = "arcade.hollowroot.best.v1";
  const TITLE_SEED = 771933;
  const GRAV = 1080, MAXFALL = 640, MOVE = 110, JUMPV = 338, REACH = 6 * TILE + 4;
  const TAU = Math.PI * 2;
  const $ = (id) => document.getElementById(id);
  const clamp = HW.clamp, lerp = HW.lerp, rand = (a, b) => a + Math.random() * (b - a);
  const fmtTime = (s) => { s = Math.max(0, Math.floor(s)); return Math.floor(s / 60) + ":" + (s % 60 < 10 ? "0" : "") + (s % 60); };
  function angDiff(a, b) { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; }

  const canvas = $("game"), ctx = canvas.getContext("2d", { alpha: false });
  const sceneCv = document.createElement("canvas"), sctx = sceneCv.getContext("2d", { alpha: true });
  let VW = 1, VH = 1, DPR = 1, vignetteCv = null;

  const D = {
    hud: $("hud"), hearts: $("hearts"), clockIcon: $("clockIcon"), clockTxt: $("clockTxt"), depthChip: $("depthChip"), depthTxt: $("depthTxt"),
    muteBtn: $("muteBtn"), titleMute: $("titleMute"), bagBtn: $("bagBtn"), pauseBtn: $("pauseBtn"),
    quests: $("quests"), questList: $("questList"), questCount: $("questCount"),
    bossBar: $("bossBar"), bossFill: $("bossFill"), bossPhase: $("bossPhase"),
    prompt: $("prompt"), promptKey: $("promptKey"), promptTxt: $("promptTxt"), tileTip: $("tileTip"), toast: $("toast"),
    hotbarWrap: $("hotbarWrap"), hotbar: $("hotbar"), itemName: $("itemName"),
    title: $("title"), titlePanel: document.querySelector(".titlePanel"), startBtn: $("startBtn"), continueBtn: $("continueBtn"), howBtn: $("howBtn"), bestLine: $("bestLine"),
    how: $("how"), howClose: $("howClose"), howClose2: $("howClose2"),
    pause: $("pause"), resumeBtn: $("resumeBtn"), pauseHowBtn: $("pauseHowBtn"), pauseSaveBtn: $("pauseSaveBtn"), pauseQuitBtn: $("pauseQuitBtn"), pauseTitle: $("pauseTitle"), pauseTag: $("pauseTag"), pauseStats: $("pauseStats"),
    inv: $("inventory"), invClose: $("invClose"), invGrid: $("invGrid"), invEmpty: $("invEmpty"), invSelNote: $("invSelNote"), craftList: $("craftList"), craftHint: $("craftHint"), wbStatus: $("wbStatus"), invCoins: $("invCoins"),
    dead: $("dead"), deadTag: $("deadTag"), respawnBtn: $("respawnBtn"),
    victory: $("victory"), vicStats: $("vicStats"), vicBest: $("vicBest"), vicContinue: $("vicContinue"), vicNew: $("vicNew"), vicTitle: $("vicTitle"),
    fade: $("fade"), boot: $("boot"), bootTxt: $("bootTxt"), hurtFlash: $("hurtFlash"), underwater: $("underwaterTint"),
    touch: $("touch"), stick: $("stick"), stickKnob: $("stickKnob"), tJump: $("tJump"), tSwing: $("tSwing"), tUse: $("tUse"), tPlace: $("tPlace"),
    intro: $("intro"), introKicker: $("introKicker"), introTitle: $("introTitle"), introSub: $("introSub"),
    bossCard: $("bossCard"), combo: $("combo"), comboN: $("comboN"),
    manaFill: $("manaFill"), manaTxt: $("manaTxt"), buffRow: $("buffRow"), mapBtn: $("mapBtn"),
    bossName: $("bossName"), bossCardKicker: $("bossCardKicker"), bossCardTitle: $("bossCardTitle"), bossCardSub: $("bossCardSub"),
    npcPanel: $("npcPanel"), npcClose: $("npcClose"), npcPortrait: $("npcPortrait"), npcRole: $("npcRole"), npcName: $("npcName"), npcLine: $("npcLine"), npcCoins: $("npcCoins"), npcActions: $("npcActions"), npcShop: $("npcShop"),
    mapPanel: $("mapPanel"), mapClose: $("mapClose"), mapCanvas: $("mapCanvas"), invEquip: $("invEquip"), equipSum: $("equipSum"), equipNote: $("equipNote"), bloodMoon: $("bloodMoon"),
    chestPanel: $("chestPanel"), chestItems: $("chestItems"), chestPack: $("chestPack"), chestCount: $("chestCount"), chestClose: $("chestClose")
  };
  const DEFAULT_FLAGS = { woodGathered: false, craftedBench: false, craftedCopperPick: false, npcMoved: false, eyeDead: false, wormDead: false, guardianDead: false, reachedUnderworld: false, hardmode: false, hardmodeGear: false, mechEye: false, mechSkull: false, mechWorm: false, golemDead: false, heartTaken: false, bossDead: false, invasionDone: false, bloodMoonDone: false, meteorLanded: false, moorSeen: false, widowDead: false, pearlGear: false, mirelMoved: false, cinderSeen: false, cinderhornDead: false, ashwrightMoved: false, aetherGear: false, mistDone: false, emberfallDone: false, seraphDead: false, stargazerMoved: false };

  /* ---------------------------------------------------------------- state */
  const S = {
    mode: "boot", ready: false, seed: 0, day: 1, tod: 0.335, playTime: 0, animT: 0, coins: 0,
    inv: {}, hotbar: new Array(10).fill(null), sel: 0, edits: new Map(), store: {}, chest: null,
    equip: { helm: null, mail: null, greaves: null, acc1: null, acc2: null, acc3: null },
    flags: Object.assign({}, DEFAULT_FLAGS),
    stats: { kills: 0, oreMined: 0, deaths: 0, blocksPlaced: 0, woodGathered: 0, chests: 0, bosses: 0, orbs: 0, fish: 0, meteors: 0 },
    minions: [], sentries: [], fish: null, levers: {}, devices: {}, anglerN: 0, invasion: null, invasionDay: 0, invasionAnnounced: false,
    bloodMoonDay: 0, nightSeenDay: 0, meteorT: 0, meteorSpots: [],
    npc: null, houseT: 2.0, npcTalkT: 0, victoryPending: false, lastUnderworldToastDay: 0,
    boss: null, hitstop: 0, victoryShown: false, victorySaved: false, howReturn: null,
    lastScene: "", lightDirty: true, autoSaveT: 0, spawnT: 2.2, toastFlushT: 0, lightT: 0, titleT: 0, hintT: 14,
    respawnFade: 0, tutorialShown: {},
    introT: 0, introDur: 2.7, introKind: "new", introFrom: null,
    combo: 0, comboT: 0, guideT: 0, guide: null, nightWarnedDay: 0, tutorial: {}, bossCardT: 0
  };
  const pendingToasts = {};
  let world = null, bg = null, P = null;
  const cam = { x: 0, y: 0, shake: 0, jx: 0, jy: 0 };
  let enemies = [], drops = [], particles = [], numbers = [], projectiles = [], fireflies = [], npcs = [];
  const keys = {};
  const mouse = { sx: 0, sy: 0, wx: 0, wy: 0, lmb: false, rmb: false, touch: false };
  const stick = { active: false, id: null, x: 0, y: 0 };
  let touchMode = "mine", touchJump = false, jumpPressed = false, jumpHeldPrev = false;
  const mining = { tx: -1, ty: -1, progress: 0, active: false, sparkT: 0, soundT: 0, denyT: 0 };
  let isTouch = false, lastT = 0, nameTimer = 0, hurtFlashV = 0, invMsgT = 0, savePending = false;

  /* ---------------------------------------------------------------- small utilities */
  function elText(el, v) { if (el && el.__t !== v) { el.__t = v; el.textContent = v; } }
  function showScreen(el, on) { if (el) el.classList.toggle("hidden", !on); }
  function isPlaying() { return S.mode === "playing"; }
  function tileHash(x, y, salt) { return HW.hash2(world.seed + (salt || 0), x, y); }
  function loadJSON(key) { try { const raw = localStorage.getItem(key); return raw ? JSON.parse(raw) : null; } catch (e) { return null; } }
  function saveJSON(key, val) { try { localStorage.setItem(key, JSON.stringify(val)); return true; } catch (e) { return false; } }
  function readBest() { const b = loadJSON(BEST_KEY); return b && typeof b.time === "number" && b.time > 0 ? b : null; }

  /* ---------------------------------------------------------------- audio + mute */
  function soundIcon(m) {
    return '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9v6h4l5 4V5L8 9H4z" fill="currentColor" stroke="none"/>' + (m ? '<path d="M16.5 9.5l5 5M21.5 9.5l-5 5"/>' : '<path d="M16 9c1.4 1.6 1.4 4.4 0 6M19 6.5c3 3.2 3 7.8 0 11"/>') + '</svg>';
  }
  function syncMuteUI() {
    const m = !!AU.muted;
    if (D.muteBtn) { D.muteBtn.innerHTML = soundIcon(m); D.muteBtn.setAttribute("aria-pressed", String(m)); D.muteBtn.title = m ? "Sound off" : "Sound on"; }
    if (D.titleMute) { D.titleMute.innerHTML = soundIcon(m); D.titleMute.setAttribute("aria-pressed", String(m)); D.titleMute.title = m ? "Sound off" : "Sound on"; }
  }
  function toggleMute() { AU.unlock(); AU.toggleMuted(); syncMuteUI(); if (!AU.muted) AU.sfx("click"); }
  window.addEventListener("message", (e) => {
    const d = e.data; if (!d || typeof d.arcadeMute !== "boolean") return;
    if (AU.muted !== d.arcadeMute) { AU.setMuted(d.arcadeMute); syncMuteUI(); }
  });
  window.addEventListener("storage", (e) => {
    if (e.key !== "ug.mute") return;
    const m = e.newValue === "true"; if (AU.muted !== m) { AU.setMuted(m); syncMuteUI(); }
  });
  function unlockAudio() { AU.unlock(); if (S.lastScene) AU.setScene(S.lastScene); }

  /* ---------------------------------------------------------------- toasts */
  function showToast(text, kind) {
    if (!D.toast || !text) return;
    const el = document.createElement("div");
    el.className = "toastItem" + (kind ? " " + kind : "");
    el.textContent = text;
    D.toast.appendChild(el);
    while (D.toast.children.length > 3) D.toast.removeChild(D.toast.firstChild);
    setTimeout(() => { el.classList.add("out"); setTimeout(() => { if (el.parentNode) el.parentNode.removeChild(el); }, 340); }, 2200);
  }
  function queuePickup(id, n) {
    if (!id || !n) return;
    if (S.mode === "title") return;
    pendingToasts[id] = (pendingToasts[id] || 0) + n;
  }
  function flushPickups() {
    const ks = Object.keys(pendingToasts);
    if (!ks.length) return;
    let count = 0;
    for (const id of ks) {
      const n = pendingToasts[id]; delete pendingToasts[id];
      if (count < 2 && ITEMS[id]) { showToast("+" + n + " " + ITEMS[id].name); count++; }
    }
  }

  /* ---------------------------------------------------------------- inventory data */
  function itemCount(id) { return S.inv[id] || 0; }
  function selId() { return S.hotbar[S.sel] || null; }
  function selItem() { return ITEMS[selId()] || null; }
  function toolTier() { const it = selItem(); return it && it.tool ? it.tier : 0; }
  function toolPower() { const it = selItem(); return it && it.tool ? it.speed : 0.56; }
  /* ---------------------------------------------------------------- equipment and derived stats */
  function equipList() { return ["helm", "mail", "greaves", "acc1", "acc2", "acc3"]; }
  function hasAcc(kind) { for (const s of ["acc1", "acc2", "acc3"]) { const it = ITEMS[S.equip[s]]; if (it && it.acc === kind) return true; } return false; }
  function setCount(setKey) { let n = 0; for (const s of ["helm", "mail", "greaves"]) { const it = ITEMS[S.equip[s]]; if (it && it.set === setKey) n++; } return n; }
  function activeSetBonus() { for (const k in SETS) if (setCount(k) === 3) return Object.assign({ key: k }, SETS[k]); return null; }
  function maxHpOf() { const sb = activeSetBonus(); return (P ? P.maxHp : 100) + (sb && sb.hp ? sb.hp : 0); }
  function npcHoused(id) { if (!npcs) return false; for (const n of npcs) if (n.id === id) return true; return false; }
  function maxManaOf() { const sb = activeSetBonus(); return (P ? P.maxMana : 20) + (sb && sb.mana ? sb.mana : 0) + (npcHoused("wizard") ? 10 : 0) + (npcHoused("stargazer") ? 20 : 0) + (hasAcc("well") ? 40 : 0); }
  function defenseOf() { let d = 0; for (const s of equipList()) { const it = ITEMS[S.equip[s]]; if (it && it.def) d += it.def; } const sb = activeSetBonus(); if (sb && sb.def) d += sb.def; if (P && P.buffs && P.buffs.iron > 0) d += 8; if (P && P.buffs && P.buffs.aegis > 0) d += 12; return d; }
  function hasHook2() { for (const s of ["acc1", "acc2", "acc3"]) { const it = ITEMS[S.equip[s]]; if (it && it.hook2) return true; } return false; }
  function speedMul() { let m = 1; if (hasAcc("boots")) m += 0.14; const sb = activeSetBonus(); if (sb && sb.speed) m += sb.speed; if (P && P.buffs && P.buffs.swift > 0) m += 0.25; return m; }
  function critChance() { let c = 0.13; if (hasAcc("charm")) c += 0.08; const sb = activeSetBonus(); if (sb && sb.crit) c += sb.crit; if (npcHoused("tinkerer")) c += 0.06; if (npcHoused("ashwright")) c += 0.08; return c; }
  function damageMul() { const sb = activeSetBonus(); return 1 + (sb && sb.dmg ? sb.dmg : 0) + (hasAcc("ember") ? 0.16 : 0) + (P && P.buffs && P.buffs.might > 0 ? 0.18 : 0); }
  function hasOwl() { return hasAcc("owl") || !!(P && P.buffs && P.buffs.owl > 0); }
  function equipItem(id) {
    const it = ITEMS[id]; if (!it || itemCount(id) <= 0) return false;
    let slot = null;
    if (it.armor) slot = it.slot;
    else if (it.acc) slot = !S.equip.acc1 ? "acc1" : !S.equip.acc2 ? "acc2" : !S.equip.acc3 ? "acc3" : "acc1";
    if (!slot) return false;
    if (S.equip[slot]) addItem(S.equip[slot], 1, true);
    consume(id, 1); S.equip[slot] = id;
    if (P) { P.hp = Math.min(P.hp, maxHpOf()); P.mana = Math.min(P.mana, maxManaOf()); }
    AU.sfx("equip"); savePending = true; renderHotbar();
    if (S.mode === "inventory") renderInventory();
    return true;
  }
  function unequipSlot(slot) {
    const id = S.equip[slot]; if (!id) return false;
    S.equip[slot] = null; addItem(id, 1, true);
    if (P) { P.hp = Math.min(P.hp, maxHpOf()); P.mana = Math.min(P.mana, maxManaOf()); }
    AU.sfx("equip"); savePending = true; renderHotbar();
    if (S.mode === "inventory") renderInventory();
    return true;
  }
  function stationName(k) { return k === "furnace" ? "Furnace" : k === "anvil" ? "Anvil" : k === "alchemy" ? "Alchemy Table" : k === "brew" ? "Brewing Stand" : k === "tinker" ? "Tinkerer's Bench" : k === "altar" ? "Blight Altar" : k; }
  function hasNearbyStation(kind) {
    if (!world || !P) return false;
    const px = Math.floor(P.x / TILE), py = Math.floor((P.y - 8) / TILE);
    for (let dy = -6; dy <= 6; dy++) for (let dx = -6; dx <= 6; dx++) {
      const id = HW.getTile(world, px + dx, py + dy), def = TILES[id]; if (!def) continue;
      if (kind === "workbench") { if (id === T.WORKBENCH) return true; }
      else if (kind === "alchemy" || kind === "brew") { if (def.station === "alchemy" || def.station === "brew") return true; }
      else if (def.station === kind) return true;
    }
    return false;
  }
  function stationsNearby() { const out = []; if (hasNearbyStation("workbench")) out.push("workbench"); for (const k of ["furnace", "anvil", "alchemy", "tinker", "altar"]) if (hasNearbyStation(k)) out.push(k); if (hasNearbyStation("brew") && out.indexOf("alchemy") < 0) out.push("brew"); if (hasNearbyFire()) out.push("fire"); return out; }
  function addToHotbar(id) {
    if (!id || ITEMS[id].currency) return;
    if (S.hotbar.indexOf(id) >= 0) return;
    let at = S.hotbar.indexOf(null);
    if (at < 0) { const it = ITEMS[id]; if (it.tool || it.weapon) at = S.sel; }
    if (at >= 0) S.hotbar[at] = id;
  }
  function addItem(id, n, quiet) {
    n = n || 1; if (!ITEMS[id] || n <= 0) return;
    if (ITEMS[id].currency) { S.coins += n; return; }
    const had = itemCount(id);
    S.inv[id] = had + n;
    if (had === 0) addToHotbar(id);
    if (id === "wood") { S.flags.woodGathered = true; S.stats.woodGathered += n; if (!quiet) setFlag("woodGathered"); }
    if (!quiet) queuePickup(id, n);
    if (isPlaying()) renderHotbar();
    if (S.mode === "inventory") { /* caller refreshes */ }
  }
  function consume(id, n) {
    n = n || 1; const have = itemCount(id); if (have < n) return false;
    if (have === n) { delete S.inv[id]; for (let i = 0; i < 10; i++) if (S.hotbar[i] === id) S.hotbar[i] = null; }
    else S.inv[id] = have - n;
    return true;
  }
  function totalLoaded() { let n = 0; for (const k in S.inv) if (!ITEMS[k].currency) n += S.inv[k]; return n; }

  /* ---------------------------------------------------------------- quests */
  function questsDone() { let n = 0; for (const q of QUESTS) if (q.done(S.flags)) n++; return n; }
  function setFlag(key) {
    if (S.flags[key]) return;
    S.flags[key] = true;
    renderQuests();
    const q = QUESTS.find((x) => x.key === key);
    if (q && S.mode === "playing") showToast("Goal complete · " + q.label, "gold");
  }
  function renderQuests() {
    if (!D.questList) return;
    const pending = QUESTS.filter(function (q) { return !q.done(S.flags); });
    let html = "";
    if (pending.length) {
      for (let i = 0; i < pending.length && i < 3; i++) {
        const q = pending[i];
        html += '<li class="' + (i === 0 ? "active" : "") + '"><span class="tick"></span><span><span class="qtxt">' + q.label + '</span><span class="qsub">' + q.sub + '</span></span></li>';
      }
      if (pending.length > 3) html += '<li class="more"><span class="tick">…</span><span><span class="qtxt">' + (pending.length - 3) + ' more goals ahead</span></span></li>';
    } else {
      html = '<li class="done"><span class="tick">✓</span><span><span class="qtxt">The grove is healed</span><span class="qsub">Keep exploring — hardmode is yours to tame.</span></span></li>';
    }
    D.questList.innerHTML = html;
    elText(D.questCount, questsDone() + "/" + QUESTS.length);
  }

  /* ---------------------------------------------------------------- hotbar */
  function renderHotbar() {
    if (!D.hotbar) return;
    let html = "";
    for (let i = 0; i < 10; i++) {
      const id = S.hotbar[i], cnt = id ? itemCount(id) : 0;
      const nm = id && ITEMS[id] ? ITEMS[id].name : "Empty";
      html += '<button class="slot' + (i === S.sel ? " sel" : "") + '" type="button" data-idx="' + i + '" title="' + nm + '" aria-label="Slot ' + (i + 1) + ': ' + nm + '">' +
        '<span class="key">' + ((i + 1) % 10) + '</span>' +
        (id && cnt > 0 ? '<img src="' + HW.iconURL(id) + '" alt="" draggable="false">' : "") +
        (id && cnt > 1 ? '<span class="cnt">' + cnt + '</span>' : "") + '</button>';
    }
    D.hotbar.innerHTML = html;
  }
  function selectSlot(i) {
    if (i < 0 || i > 9) return;
    S.sel = i; mining.active = false; mining.progress = 0;
    renderHotbar(); showItemName();
    if (S.mode === "inventory") renderInventory();
  }
  function showItemName() {
    const it = selItem();
    if (!D.itemName) return;
    D.itemName.textContent = it ? it.name + (it.short ? " · " + it.short : "") : "Empty hands";
    D.itemName.classList.add("show");
    clearTimeout(nameTimer); nameTimer = setTimeout(() => D.itemName.classList.remove("show"), 1700);
  }
  function cycleSlot(dir) {
    const filled = []; for (let i = 0; i < 10; i++) if (S.hotbar[i]) filled.push(i);
    if (!filled.length) return;
    let at = filled.indexOf(S.sel); if (at < 0) at = dir > 0 ? -1 : 0;
    selectSlot(filled[(at + dir + filled.length) % filled.length]);
  }

  /* ---------------------------------------------------------------- inventory / crafting panel */
  let invHintTimer = 0;
  function hasNearbyWorkbench() {
    if (!world || !P) return false;
    const px = Math.floor(P.x / TILE), py = Math.floor((P.y - 8) / TILE);
    for (let dy = -5; dy <= 5; dy++) for (let dx = -5; dx <= 5; dx++) if (HW.getTile(world, px + dx, py + dy) === T.WORKBENCH) return true;
    return false;
  }
  function recipeCan(r, wbOk, fireOk) {
    if (r.wb && !wbOk) return false;
    if (r.fire && !fireOk) return false;
    if (r.station && !hasNearbyStation(r.station)) return false;
    for (const k in r.req) if (itemCount(k) < r.req[k]) return false;
    return true;
  }
  function itemTag(it) {
    if (it.tool) return "Tool"; if (it.kind === "bow") return "Bow"; if (it.kind === "staff") return "Magic";
    if (it.kind === "whip") return "Whip"; if (it.rod) return "Fishing"; if (it.summonStaff || it.sentryRod) return "Summon";
    if (it.weapon) return "Weapon"; if (it.armor) return "Armour"; if (it.acc) return "Trinket";
    if (it.summon) return "Summon"; if (it.place != null) return "Block"; if (it.heal || it.manaRestore || it.buff || it.manaUp || it.lifeUp) return "Use"; return "Craft";
  }
  function renderInventory() {
    if (!D.invGrid) return;
    const wbOk = hasNearbyWorkbench();
    const fireOk = hasNearbyFire();
    const sts = stationsNearby();
    D.wbStatus.textContent = sts.length ? "Nearby: " + sts.map(function (k) { return k === "fire" ? "Campfire" : stationName(k); }).join(", ") : "No stations nearby";
    D.wbStatus.className = "pill" + (sts.length ? " on" : "");
    D.invCoins.textContent = "◎ " + S.coins;
    // item cards
    let html = "", shown = 0;
    const curSel = selId();
    for (const id in ITEMS) {
      if (ITEMS[id].currency) continue;
      const cnt = itemCount(id); if (cnt <= 0) continue;
      const it = ITEMS[id];
      const eq = !!(it.armor || it.acc);
      html += '<div class="invItem' + (curSel === id ? " sel" : "") + '" role="button" tabindex="0" data-id="' + id + '">' +
        '<img src="' + HW.iconURL(id) + '" alt="">' +
        '<span class="invTxt"><span class="invName">' + it.name + '</span><span class="invSub">' + it.short + '</span></span>' +
        '<span class="invCnt">×' + cnt + '</span><span class="tagTool">' + itemTag(it) + '</span>' +
        (eq ? '<button class="equipBtn" type="button" data-equip="' + id + '">Equip</button>' : '') + '</div>';
      shown++;
    }
    D.invGrid.innerHTML = html;
    showScreen(D.invEmpty, shown === 0);
    const curName = curSel && ITEMS[curSel] ? ITEMS[curSel].name : "empty";
    if (D.invSelNote) D.invSelNote.innerHTML = "Selected hotbar slot <b>" + (((S.sel + 1) % 10)) + "</b>: <b>" + curName + "</b>. Click an item to put it in that slot.";
    // equipment panel
    if (D.invEquip) {
      const labels = { helm: "Helmet", mail: "Breastplate", greaves: "Greaves", acc1: "Trinket I", acc2: "Trinket II", acc3: "Trinket III" };
      let eh = "";
      for (const slot of equipList()) {
        const id = S.equip[slot], it = id ? ITEMS[id] : null;
        eh += '<button class="eqSlot' + (it ? " filled" : "") + '" type="button" data-slot="' + slot + '" title="' + (it ? it.name + " — click to remove" : labels[slot]) + '">' +
          (it ? '<img src="' + HW.iconURL(id) + '" alt="">' : '') +
          '<span class="eqTxt"><span>' + labels[slot] + '</span><b>' + (it ? it.name : "Empty") + '</b></span></button>';
      }
      D.invEquip.innerHTML = eh;
      const sb = activeSetBonus();
      D.equipSum.textContent = "Defense " + defenseOf() + (sb ? " · " + sb.name + " ✓" : "");
      D.equipNote.innerHTML = sb ? "<b>" + sb.name + " active:</b> " + sb.bonus + "." : "Equip armour and trinkets. Wear all three pieces of a set for its bonus — " + Object.keys(SETS).map(function (k) { return SETS[k].name + ": " + SETS[k].bonus; }).join(" · ") + ".";
    }
    // recipes: craftable first
    let ch = "";
    const list = RECIPES.slice().sort(function (a, b) { const ca = recipeCan(a, wbOk, fireOk), cb = recipeCan(b, wbOk, fireOk); return (cb ? 1 : 0) - (ca ? 1 : 0); });
    for (const r of list) {
      const out = ITEMS[r.out]; if (!out) continue;
      let req = "";
      for (const k in r.req) {
        const have = itemCount(k), need = r.req[k];
        req += '<span class="' + (have >= need ? "ok" : "miss") + '">' + have + "/" + need + " " + ITEMS[k].name + '</span> ';
      }
      if (r.wb) req += wbOk ? '<span class="ok">· Workbench ✓</span>' : '<span class="wb">· Needs a workbench nearby</span>';
      if (r.fire) req += fireOk ? '<span class="ok">· Campfire ✓</span>' : '<span class="wb">· Needs the campfire nearby</span>';
      if (r.station) req += hasNearbyStation(r.station) ? '<span class="ok">· ' + stationName(r.station) + ' ✓</span>' : '<span class="wb">· Needs ' + stationName(r.station) + ' nearby</span>';
      const can = recipeCan(r, wbOk, fireOk);
      ch += '<div class="recipe' + (can ? " can" : "") + '">' +
        '<img src="' + HW.iconURL(r.out) + '" alt="">' +
        '<div class="rTxt"><div class="rName">' + out.name + (r.n > 1 ? " ×" + r.n : "") + ' <small>' + out.short + '</small></div><div class="rReq">' + req + '</div></div>' +
        '<button class="craftBtn" type="button" data-id="' + r.id + '"' + (can ? "" : " disabled") + '>Craft</button></div>';
    }
    D.craftList.innerHTML = ch;
    if (invHintTimer <= 0) D.craftHint.textContent = "Craft what you can. Stations must stand within 6 tiles. Craftable recipes are listed first.";
  }
  function setInvHint(msg) {
    D.craftHint.textContent = msg; invHintTimer = 2.4;
  }
  function craftItem(rid) {
    const r = RECIPES.find((x) => x.id === rid); if (!r) return false;
    const wbOk = hasNearbyWorkbench();
    const fireOk = hasNearbyFire();
    if (!recipeCan(r, wbOk, fireOk)) {
      AU.sfx("deny");
      if (r.wb && !wbOk) setInvHint("Place a Workbench nearby first (2 planks to craft one).");
      else if (r.fire && !fireOk) setInvHint("Stand beside your campfire to cook this.");
      else if (r.station && !hasNearbyStation(r.station)) setInvHint("Place a " + stationName(r.station) + " nearby and stand beside it.");
      else setInvHint("You do not have the materials yet.");
      return false;
    }
    for (const k in r.req) consume(k, r.req[k]);
    const out = ITEMS[r.out];
    addItem(r.out, r.n, true);
    if (rid === "workbench") setFlag("craftedBench");
    if (rid === "pick_copper") setFlag("craftedCopperPick");
    if (r.out === "azure_bar" || r.out === "amber_bar" || r.out === "lumen_bar" || /^(azure|amber|lumen)_/.test(r.out)) setFlag("hardmodeGear");
    if (r.out === "pearl_bar" || /^pearl_/.test(r.out)) setFlag("pearlGear");
    if (r.out === "aether_bar" || /^aether_/.test(r.out)) setFlag("aetherGear");
    AU.sfx("craft");
    setInvHint("Crafted " + out.name + (r.n > 1 ? " ×" + r.n : "") + "!");
    showToast("Crafted " + out.name + (r.n > 1 ? " ×" + r.n : ""), "gold");
    renderHotbar();
    if (S.mode === "inventory") renderInventory();
    if (isPlaying()) savePending = true;
    return true;
  }
  function openInventory() {
    if (S.mode !== "playing") return;
    S.mode = "inventory"; mining.active = false; mouse.lmb = false; mouse.touch = false;
    showScreen(D.inv, true); showScreen(D.touch, false);
    renderInventory(); showItemName();
    AU.sfx("click");
    invHintTimer = 0;
  }
  function closeInventory() {
    if (S.mode !== "inventory") return;
    S.mode = "playing"; showScreen(D.inv, false); showScreen(D.touch, isTouch);
    lastT = performance.now(); renderHotbar(); syncHudVisibility();
    AU.resume(); saveRun(false);
  }

  /* ---------------------------------------------------------------- title + saves */
  function getSaveSummary(sv) {
    if (!sv) return "";
    const done = QUESTS.reduce((n, q) => n + (q.done(sv.flags || {}) ? 1 : 0), 0);
    return "Day " + (sv.day || 1) + " · " + fmtTime(sv.playTime || 0) + " · " + done + "/" + QUESTS.length + " goals";
  }
  function refreshTitleUI() {
    const sv = loadSave();
    if (sv) { D.continueBtn.classList.remove("hidden"); elText(D.continueBtn, "Continue · " + getSaveSummary(sv)); }
    else D.continueBtn.classList.add("hidden");
    const b = readBest();
    elText(D.bestLine, b ? "Healed grove · " + fmtTime(b.time) + " · Day " + (b.day || 1) + " · " + (b.kills || 0) + " foes bested" : "No grove has been healed yet.");
  }
  function serializeSave() {
    const edits = [];
    S.edits.forEach((v, k) => { const p = k.split(","); edits.push([+p[0], +p[1], v]); });
    const boss = S.boss && !S.boss.dead && S.boss.variant === "warden" ? { kind: "warden", hp: Math.max(1, Math.round(S.boss.hp)) } : null;
    const pbuffs = {}; for (const bk in P.buffs) if (P.buffs[bk] > 0) pbuffs[bk] = Math.round(P.buffs[bk]);
    return {
      v: 2, seed: S.seed, tod: S.tod, day: S.day, playTime: S.playTime, savedAt: Date.now(),
      player: { x: Math.round(P.x * 10) / 10, y: Math.round(P.y * 10) / 10, hp: Math.max(1, Math.round(P.hp)), maxHp: P.maxHp || 100, mana: Math.round(P.mana || 0), maxMana: P.maxMana || 20, buffs: pbuffs },
      inv: Object.assign({}, S.inv), hotbar: S.hotbar.slice(), sel: S.sel, edits, coins: S.coins,
      equip: Object.assign({}, S.equip), flags: Object.assign({}, S.flags), stats: Object.assign({}, S.stats), boss,
      store: S.store, minions: S.minions.map(function (m) { return m.kind; }), levers: Object.assign({}, S.levers), devices: Object.assign({}, S.devices), timers: Object.assign({}, S.timers || {}), plates: Object.assign({}, S.plates || {}), anglerN: S.anglerN || 0, meteorSpots: (S.meteorSpots || []).slice(-6),
      npcs: npcs.map(function (n) { return { id: n.id, x: Math.round(n.x), y: Math.round(n.y), homeX: n.homeX, homeY: n.homeY }; })
    };
  }
  function loadSave() {
    const sv = loadJSON(SAVE_KEY);
    if (!sv || (sv.v !== 1 && sv.v !== 2) || typeof sv.seed !== "number" || !sv.player || !sv.inv || !Array.isArray(sv.hotbar) || !Array.isArray(sv.edits)) return null;
    return sv;
  }
  function saveRun(showFeedback) {
    if (!P || S.mode === "title" || S.mode === "dead" || S.mode === "boot" || S.mode === "intro") return false;
    try {
      const ok = saveJSON(SAVE_KEY, serializeSave());
      if (ok && showFeedback) { if (S.mode === "playing") showToast("Progress saved"); if (S.mode === "paused") elText(D.pauseTag, "Saved in this browser. The grove waits."); }
      S.autoSaveT = 0;
      return ok;
    } catch (e) { return false; }
  }
  function refreshBestOnVictory() {
    const best = readBest();
    const cand = { time: Math.round(S.playTime), day: S.day, kills: S.stats.kills, date: Date.now() };
    if (!best || cand.time < best.time) { saveJSON(BEST_KEY, cand); return { improved: true, best: cand }; }
    return { improved: false, best };
  }

  function syncHudVisibility() {
    const inWorld = S.mode === "playing" || S.mode === "paused" || S.mode === "inventory" || S.mode === "victory" || S.mode === "dead" || S.mode === "npc" || S.mode === "map";
    showScreen(D.hud, inWorld);
    showScreen(D.title, S.mode === "title");
    showScreen(D.touch, isTouch && S.mode === "playing");
    if (S.mode !== "playing") { mining.active = false; }
  }

  /* ---------------------------------------------------------------- how-to / pause */
  function openHow(from) {
    S.howReturn = from; AU.sfx("click");
    if (from === "pause") showScreen(D.pause, false);
    showScreen(D.how, true);
  }
  function closeHow() {
    showScreen(D.how, false); AU.sfx("click");
    const r = S.howReturn; S.howReturn = null;
    if (r === "pause") showScreen(D.pause, true);
  }
  function pauseGame() {
    if (S.mode !== "playing") return;
    S.mode = "paused"; mining.active = false; mouse.lmb = false; keysDownClear();
    elText(D.pauseTitle, "The grove waits");
    elText(D.pauseTag, "Everything is still. Your progress is safe.");
    let done = 0; for (const q of QUESTS) if (q.done(S.flags)) done++;
    D.pauseStats.innerHTML = "<span>Day " + S.day + "</span><span>" + fmtTime(S.playTime) + "</span><span>" + done + "/" + QUESTS.length + " goals</span><span>" + S.stats.kills + " foes</span>";
    saveRun(false);
    showScreen(D.pause, true); showScreen(D.touch, false); syncHudVisibility();
    AU.suspend();
  }
  function resumeGame() {
    if (S.mode !== "paused") return;
    S.mode = "playing"; showScreen(D.pause, false); showScreen(D.how, false); S.howReturn = null;
    lastT = performance.now(); syncHudVisibility(); AU.resume(); applyScene(true); AU.sfx("click");
  }
  function quitToTitle() {
    showScreen(D.pause, false); showScreen(D.inv, false); showScreen(D.how, false); showScreen(D.dead, false); showScreen(D.victory, false);
    if (D.intro) D.intro.classList.add("hidden");
    hideBossCard(); resetCombo();
    initTitle();
    AU.resume(); AU.setScene("title");
  }
  function keysDownClear() { for (const k in keys) keys[k] = false; mouse.lmb = false; mouse.rmb = false; stick.active = false; stick.x = 0; stick.y = 0; if (D.stickKnob) D.stickKnob.style.transform = ""; touchJump = false; }

  /* ---------------------------------------------------------------- entities and particles */
  function newPlayer(x, y) {
    return {
      x: x, y: y, w: 10, h: 22, vx: 0, vy: 0, facing: 1, onGround: false, coyote: 0, jumpBuf: 0, cutJump: false,
      hp: 100, maxHp: 100, mana: 20, maxMana: 20, buffs: {}, iframes: 0, hurtT: 0, attackT: 0, attackCd: 0, swingAim: 0, swingDir: 1, attackSeq: 0,
      walkT: 0, mining: false, stepT: 0, inWater: false, wasInWater: false, inLava: false, dead: false, airT: 0, squash: 0,
      airJumped: false, hookT: 0, hookX: 0, hookY: 0, regenT: 0, lavaT: 0
    };
  }
  function makeEnemy(type, x, y, opt) {
    opt = opt || {};
    const e = { type, x, y, vx: 0, vy: 0, w: 18, h: 14, facing: 1, hp: 28, maxHp: 28, onGround: false, state: "idle", t: rand(0.3, 1.4), walkT: 0, phase: rand(0, TAU), flash: 0, hitStun: 0, squash: 0, dir: Math.random() < 0.5 ? -1 : 1, attackCd: 0, dead: false, invuln: false };
    if (type === "bramble") { e.w = 18; e.h = 14; e.hp = 28; e.maxHp = 28; }
    else if (type === "duskwing") { e.w = 18; e.h = 12; e.hp = 22; e.maxHp = 22; e.onGround = false; }
    else if (type === "husk") { e.w = 18; e.h = 26; e.hp = 52; e.maxHp = 52; }
    else if (type === "walker") { e.w = 18; e.h = 26; e.hp = 58; e.maxHp = 58; }
    else if (type === "skeleton") { e.w = 18; e.h = 26; e.hp = 46; e.maxHp = 46; }
    else if (type === "hornet") { e.w = 18; e.h = 14; e.hp = 34; e.maxHp = 34; e.onGround = false; }
    else if (type === "eater") { e.w = 20; e.h = 16; e.hp = 62; e.maxHp = 62; e.onGround = false; }
    else if (type === "antlion") { e.w = 20; e.h = 18; e.hp = 60; e.maxHp = 60; }
    else if (type === "imp") { e.w = 18; e.h = 16; e.hp = 56; e.maxHp = 56; e.onGround = false; }
    else if (type === "burner") { e.w = 18; e.h = 20; e.hp = 72; e.maxHp = 72; e.onGround = false; }
    else if (type === "wraith") { e.w = 18; e.h = 20; e.hp = 86; e.maxHp = 86; e.onGround = false; e.hard = true; }
    else if (type === "mossback") { e.w = 16; e.h = 12; e.hp = 9999; e.maxHp = 9999; e.invuln = true; }
    else if (type === "raider") { e.w = 18; e.h = 26; e.hp = 64; e.maxHp = 64; e.raider = true; }
    else if (type === "bogling") { e.w = 18; e.h = 14; e.hp = 46; e.maxHp = 46; }
    else if (type === "reedspitter") { e.w = 18; e.h = 24; e.hp = 58; e.maxHp = 58; }
    else if (type === "glowmoth") { e.w = 16; e.h = 12; e.hp = 38; e.maxHp = 38; e.onGround = false; }
    else if (type === "cinderling") { e.w = 16; e.h = 14; e.hp = 64; e.maxHp = 64; }
    else if (type === "ashwing") { e.w = 18; e.h = 14; e.hp = 56; e.maxHp = 56; e.onGround = false; }
    else if (type === "slagbeast") { e.w = 26; e.h = 22; e.hp = 118; e.maxHp = 118; e.state = "walk"; }
    if (opt.hp) { e.hp = opt.hp; e.maxHp = opt.hp; }
    if (opt.dir) e.dir = opt.dir;
    if (opt.hard) { e.hard = true; e.hp = Math.round(e.hp * 1.6 + 10); e.maxHp = e.hp; }
    e.facing = e.dir;
    return e;
  }
  function findGroundSpot(tx, preferSurface) {
    if (tx < 6) tx = 6; if (tx > W - 7) tx = W - 7;
    if (preferSurface) {
      for (let off = 0; off < 6; off++) {
        for (const sx of off === 0 ? [tx] : [tx + off, tx - off]) {
          const sy = world.surface[sx];
          for (let y = sy - 1; y > 2; y--) {
            const id = HW.getTile(world, sx, y), below = HW.getTile(world, sx, y + 1), above = HW.getTile(world, sx, y - 1);
            if (id === T.AIR && above === T.AIR && TILES[below].solid && below !== T.THORN) return { x: sx * TILE + 8, y: (y + 1) * TILE, tx: sx, ty: y + 1 };
          }
        }
      }
    }
    // general cave floor search around the column
    for (let dy = -6; dy <= 6; dy++) for (let dx = 0; dx <= 5; dx++) for (const sx of dx === 0 ? [tx] : [tx + dx, tx - dx]) {
      const ty = preferSurface ? (world.surface[tx] + dy) : (Math.floor((P ? P.y : 600) / TILE) + dy);
      if (!HW.inb(sx, ty)) continue;
      const id = HW.getTile(world, sx, ty), below = HW.getTile(world, sx, ty + 1), above = HW.getTile(world, sx, ty - 1);
      if (id === T.AIR && above === T.AIR && TILES[below].solid && below !== T.THORN) return { x: sx * TILE + 8, y: (ty + 1) * TILE, tx: sx, ty: ty + 1 };
    }
    return null;
  }
  /* ---------------------------------------------------------------- NPCs, houses, chests, interaction */
  function npcDef(id) { return NPCS[id] || { id: id, name: id, role: "guide", color: "#8fd077" }; }
  function worldNpcSpot(id, allowWild) {
    if (!world) return { x: 0, y: 0 };
    const nearTx = clamp(Math.floor(world.spawn.x / TILE), 8, W - 9);
    if (id === "wayfarer") {
      for (const dx of [6, -6, 8, -8, 10, -10, 4, -4, 12, -12]) {
        const sp = findGroundSpot(nearTx + dx, true);
        if (sp) return sp;
      }
      return findGroundSpot(nearTx, true) || { x: world.spawn.x, y: world.spawn.y };
    }
    const taken = [];
    // the Wayfarer wanders camp and does not live in a house, so their spot must not block a house near the fire
    for (const n of npcs) if (n.id !== "wayfarer") taken.push({ x: Math.floor((n.homeX == null ? n.x : n.homeX) / TILE), y: Math.floor((n.homeY == null ? n.y : n.homeY) / TILE) });
    const house = HC.findHouseSpot(world, Math.floor((P ? P.x : world.spawn.x) / TILE), taken, 56);
    if (house) return house;
    if (!allowWild) return null;
    /* explicit arrivals (debug/QA helper) without a built house still need their own free spot */
    const baseTx = clamp(Math.floor((P ? P.x : world.spawn.x) / TILE), 8, W - 9);
    for (let r = 4; r <= 40; r++) for (const s of [1, -1]) {
      const tx = baseTx + s * r; if (tx < 7 || tx > W - 8) continue;
      const sp = findGroundSpot(tx, true); if (!sp) continue;
      if (npcs.some(function (n) { return Math.abs(n.x - sp.x) < 3 * TILE && Math.abs(n.y - sp.y) < 3 * TILE; })) continue;
      return sp;
    }
    return null;
  }
  function makeNpc(id, x, y, homeX, homeY) {
    const def = npcDef(id);
    return {
      id: id, def: def, x: x, y: y, homeX: homeX == null ? x : homeX, homeY: homeY == null ? y : homeY,
      vx: 0, vy: 0, w: 12, h: 28, facing: 1, onGround: false, dir: Math.random() < 0.5 ? -1 : 1,
      walkT: 0, phase: rand(0, TAU), t: rand(0.8, 2.2), targetX: null
    };
  }
  function npcLineFor(id) {
    if (id === "wayfarer") return HC.guideLine(S.flags);
    if (id === "merchant") return "Torches, arrows, planks — and a Gloom Lens for the night, if you're brave.";
    if (id === "healer") return "Sit a moment. I'll mend what the grove has bruised.";
    if (id === "tinkerer") return "Bars, bones and fiddly bits. Show me what you need.";
    if (id === "wizard") return "Hardmode has loosened old seals. I sell what wakes them.";
    if (id === "angler") return "The lake is generous today. Bring me three fish and I'll make it worth your while.";
    if (id === "mirel") return "Reeds, fresh fish and a good aegis brew — the marsh provides for those who ask.";
    if (id === "ashwright") return "Cinder glass, slag bricks and scales. If it came out of a hot place, I can shape it.";
    if (id === "stargazer") return "I chart the fallen stars. Bring a Glass Feather at night, once Cinderhorn is ash.";
    return "The grove is kind to those who dig in.";
  }
  function healCostNow() { const base = (NPCS.healer && NPCS.healer.healCost) || 15; return Math.max(5, base - (npcHoused("healer") ? 5 : 0)); }
  function shopPrice(s) { let p = s.price; if (S.npc && (S.npc.id === "merchant" || S.npc.id === "mirel") && npcHoused(S.npc.id)) p = Math.max(1, Math.round(p * 0.9)); return p; }
  function anglerTurnIn() {
    if (!S.npc || S.npc.id !== "angler") return false;
    const have = S.anglerN || 0; if (have < 3) { AU.sfx("deny"); showToast("Pike wants 3 fish — you have " + have + ".", "bad"); return false; }
    S.anglerN = have - 3;
    const reward = 40 + (npcHoused("angler") ? 10 : 0);
    S.coins += reward; addItem("crate_fish", 1, true); AU.sfx("buy");
    showToast("Pike pays " + reward + " coin and a Sunken Crate!", "gold");
    burst(P.x, P.y - 22, 12, ["#ffe27a", "#9ad8ff", "#fff3c4"], { speed: 80, up: 40, life: 0.6, size: 2.4, grav: -40, glow: true });
    renderNpcPanel(); renderHotbar(); savePending = true; return true;
  }
  function npcNear(rad) {
    if (!P) return null;
    let best = null, bd = rad || 46;
    for (const n of npcs) {
      const d = Math.hypot(n.x - P.x, n.y - 14 - (P.y - 12));
      if (d < bd) { bd = d; best = n; }
    }
    return best;
  }
  function updateNpcs(dt) {
    for (const n of npcs) {
      const pdx = P.x - n.x, pdy = (P.y - 12) - (n.y - 14), pd = Math.hypot(pdx, pdy);
      n.phase = (n.phase || 0) + dt;
      if (pd < 64 && !P.dead) {
        // stop and look at the player
        n.vx *= Math.exp(-9 * dt); n.facing = pdx >= 0 ? 1 : -1; n.targetX = null;
      } else {
        n.t -= dt;
        if (n.t <= 0 || n.targetX == null) {
          n.t = rand(1.6, 3.4);
          n.targetX = clamp((n.homeX || n.x) + rand(-52, 52), 5 * TILE, (W - 5) * TILE);
        }
        const dToT = n.targetX - n.x;
        if (Math.abs(dToT) > 6) { n.dir = dToT > 0 ? 1 : -1; n.vx = n.dir * 34; } else n.vx *= Math.exp(-8 * dt);
        n.facing = n.dir;
        // do not walk off ledges or into walls
        if (n.onGround && Math.abs(n.vx) > 6) {
          const ax = Math.floor((n.x + n.dir * 10) / TILE), feetTy = Math.floor((n.y + 3) / TILE), bodyTy = Math.floor((n.y - 10) / TILE);
          const below = HW.getTile(world, ax, feetTy + 1), ahead = HW.getTile(world, ax, bodyTy);
          const solidBelow = TILES[below] && TILES[below].solid;
          const solidAhead = TILES[ahead] && TILES[ahead].solid;
          if (!solidBelow || solidAhead || waterTileId(below) || below === T.LAVA) { n.vx = 0; n.targetX = n.x; n.t = rand(0.7, 1.6); }
        }
      }
      n.walkT = (n.walkT || 0) + dt * Math.abs(n.vx) * 0.16;
      n.vy += GRAV * dt; if (n.vy > MAXFALL) n.vy = MAXFALL;
      collideMove(n, dt, true);
      // keep inside a sane distance of home (so they never fall into caves)
      const away = n.x - n.homeX;
      if (Math.abs(away) > 90 && n.homeX != null) { n.x -= Math.sign(away) * 2; }
      if (n.y > H * TILE - 8) { n.x = n.homeX; n.y = n.homeY; n.vx = 0; n.vy = 0; }
    }
  }
  function checkNpcHousing(dt) {
    S.houseT = (S.houseT == null ? 1.6 : S.houseT) - dt;
    if (S.houseT > 0) return;
    S.houseT = 2.0;
    if (!isPlaying() || P.dead || (S.boss && !S.boss.dead)) return;
    for (const id in NPCS) {
      if (id === "wayfarer") continue;
      const def = NPCS[id];
      if (!def.arrive || !def.arrive(S.flags)) continue;
      if (npcs.some(function (n) { return n.id === id; })) continue;
      const house = worldNpcSpot(id);
      if (!house) continue;
      const np = makeNpc(id, house.x, house.y, house.x, house.y);
      npcs.push(np);
      setFlag("npcMoved");
      if (id === "mirel") setFlag("mirelMoved"); else if (id === "ashwright") setFlag("ashwrightMoved"); else if (id === "stargazer") setFlag("stargazerMoved");
      showToast(def.name + " moved into the grove!", "gold");
      AU.sfx("npc");
      burst(np.x, np.y - 16, 16, ["#ffe27a", "#9fe08a", "#fff3c4"], { speed: 80, up: 40, life: 0.7, size: 2.4, grav: -40, glow: true });
      savePending = true;
      break;
    }
  }
  function renderNpcPanel() {
    const n = S.npc; if (!n) return;
    const def = npcDef(n.id);
    const role = def.role === "healer" ? "HEALER" : def.role === "guide" ? "WAYFARER" : def.role === "angler" ? "ANGLER" : "TRADER";
    elText(D.npcRole, role); elText(D.npcName, def.name || n.id);
    elText(D.npcLine, npcLineFor(n.id) + (def.bonus ? " " + def.bonus : "") + (def.biome ? " Prefers the " + HC.regionLabel(def.biome) + "." : ""));
    elText(D.npcCoins, "◎ " + S.coins);
    if (D.npcPortrait) {
      D.npcPortrait.textContent = n.id === "wayfarer" ? "❧" : n.id === "merchant" ? "⚖" : n.id === "healer" ? "✚" : n.id === "tinkerer" ? "⚙" : n.id === "angler" ? "≈" : "✦";
      D.npcPortrait.style.color = def.color || "#ffe27a";
    }
    let act = "";
    if (n.id === "healer") {
      const cost = healCostNow(), full = P.hp >= maxHpOf(), manaLow = P.mana < maxManaOf() - 1;
      act = '<button class="btn" type="button" data-act="heal"' + (full && !manaLow || S.coins < cost ? " disabled" : "") + '>Heal to full' + (npcHoused("healer") ? " & mana" : "") + ' · ◎ ' + cost + '</button>';
    }
    if (n.id === "angler") {
      const have = S.anglerN || 0, reward = 40 + (npcHoused("angler") ? 10 : 0);
      act = '<button class="btn" type="button" data-act="angler"' + (have < 3 ? " disabled" : "") + '>Trade ' + Math.min(have, 3) + '/3 fish · ◎ ' + reward + ' + crate</button>';
    }
    if (n.id === "wayfarer") {
      const st = stationsNearby();
      act = '<span class="tag" style="align-self:center">' + (st.length ? "Nearby: " + st.map(function (k) { return k === "fire" ? "Campfire" : stationName(k); }).join(", ") : "No crafting stations nearby") + '</span>';
    }
    D.npcActions.innerHTML = act;
    const shop = (def.shop || []).filter(function (s) { return !s.when || s.when(S.flags); });
    D.npcShop.innerHTML = shop.map(function (s) {
      const it = ITEMS[s.id]; if (!it) return "";
      const price = shopPrice(s), can = S.coins >= price;
      return '<div class="shopItem' + (can ? "" : " poor") + '">' +
        '<img src="' + HW.iconURL(s.id) + '" alt="">' +
        '<span class="sTxt"><b>' + it.name + (s.n > 1 ? " ×" + s.n : "") + '</b><span>' + (it.short || "") + '</span></span>' +
        '<button class="buyBtn" type="button" data-buy="' + s.id + '" data-n="' + s.n + '" data-price="' + price + '"' + (can ? "" : " disabled") + '>◎ ' + price + '</button></div>';
    }).join("") || (n.id === "wayfarer" ? "" : '<p class="tag">Nothing for sale right now.</p>');
  }
  function openNpc(npc) {
    if (!isPlaying() || !P || P.dead || !npc) return false;
    S.npc = npc; S.mode = "npc";
    keysDownClear(); mining.active = false; mouse.lmb = false; mouse.rmb = false;
    AU.sfx("npc"); renderNpcPanel(); showScreen(D.npcPanel, true); showScreen(D.touch, false);
    return true;
  }
  function closeNpc() {
    if (S.mode !== "npc") return;
    S.mode = "playing"; S.npc = null; showScreen(D.npcPanel, false);
    lastT = performance.now(); syncHudVisibility(); saveRun(false);
  }
  function buyFromNpc(id, n, price) {
    if (!S.npc || !ITEMS[id]) return false;
    if (S.coins < price) { AU.sfx("deny"); showToast("Not enough coin", "bad"); return false; }
    S.coins -= price; addItem(id, n || 1, false); AU.sfx("buy");
    if (P) burst(P.x, P.y - 22, 10, ["#ffe27a", "#fff3c4", "#9fe08a"], { speed: 70, up: 40, life: 0.5, size: 2.2, grav: -40, glow: true });
    renderNpcPanel(); renderHotbar(); savePending = true;
    return true;
  }
  function npcHeal() {
    const n = S.npc; if (!n) return false;
    const cost = healCostNow(), manaFull = P.mana >= maxManaOf() - 1;
    if (P.hp >= maxHpOf() && (manaFull || !npcHoused("healer"))) { AU.sfx("deny"); showToast("You are already in good health"); return false; }
    if (S.coins < cost) { AU.sfx("deny"); showToast("Not enough coin", "bad"); return false; }
    S.coins -= cost; P.hp = maxHpOf(); if (npcHoused("healer")) P.mana = maxManaOf(); AU.sfx("heal");
    burst(P.x, P.y - 20, 16, ["#9fe38d", "#d6ffc2", "#ffe39a"], { speed: 80, up: 50, life: 0.7, size: 2.4, grav: -50, glow: true });
    addNumber(P.x, P.y - 32, "Healed", "#9fe38d");
    renderNpcPanel(); savePending = true;
    return true;
  }
  function chestAtCursor() {
    if (!P || !world) return null;
    const c = cursorTile();
    if (HW.getTile(world, c.tx, c.ty) === T.CHEST && inReach(c.tx, c.ty)) return { tx: c.tx, ty: c.ty };
    const ptx = Math.floor(P.x / TILE), pty = Math.floor((P.y - 12) / TILE);
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
      const tx = ptx + dx, ty = pty + dy;
      if (HW.getTile(world, tx, ty) === T.CHEST && Math.hypot(tx * TILE + 8 - P.x, ty * TILE + 8 - (P.y - 12)) < 44) return { tx: tx, ty: ty };
    }
    return null;
  }
  function openChest(tx, ty) {
    if (!isPlaying() || P.dead) return false;
    if (HW.getTile(world, tx, ty) !== T.CHEST) return false;
    const key = tx + "," + ty;
    // a chest placed by the player (no world loot entry) is real storage
    if (!(world.chests && world.chests[key])) return openStorage(tx, ty);
    const loot = (world.chests && world.chests[key]) || [];
    setWorldTile(tx, ty, T.CHEST_OPEN, true);
    if (world.chests) delete world.chests[key];
    S.stats.chests = (S.stats.chests || 0) + 1;
    AU.sfx("chest"); cam.shake = Math.max(cam.shake, 3);
    burst(tx * TILE + 8, ty * TILE + 8, 16, ["#ffe27a", "#ffd05a", "#fff3c4", "#c99a58"], { speed: 120, life: 0.65, size: 2.6, grav: 200, glow: true });
    const names = [];
    for (const l of loot) {
      if (!l || !ITEMS[l.id]) continue;
      const n = l.n || 1;
      if (ITEMS[l.id].currency) { S.coins += n; names.push(n + " coin"); }
      else { addItem(l.id, n, true); names.push(ITEMS[l.id].name + (n > 1 ? " ×" + n : "")); }
    }
    if (names.length) showToast("Chest: " + names.join(", "), "gold");
    else showToast("The chest is empty.");
    renderHotbar(); computeLightNow(); savePending = true;
    return true;
  }
  /* ---------------------------------------------------------------- player storage chests */
  function storageOf(key) { if (!S.store[key]) S.store[key] = {}; return S.store[key]; }
  function openStorage(tx, ty) {
    S.chest = { tx: tx, ty: ty, key: tx + "," + ty }; S.mode = "chest";
    keysDownClear(); mining.active = false; mouse.lmb = false; mouse.rmb = false;
    AU.sfx("chest"); renderChest(); showScreen(D.chestPanel, true); showScreen(D.touch, false);
    return true;
  }
  function closeStorage() {
    if (S.mode !== "chest") return;
    S.mode = "playing"; S.chest = null; showScreen(D.chestPanel, false);
    lastT = performance.now(); syncHudVisibility(); saveRun(false);
  }
  function chestRowHtml(id, cnt, attr, tip) {
    const it = ITEMS[id]; if (!it) return "";
    return '<button class="invItem chestItem" type="button" ' + attr + '="' + id + '" title="' + tip + '">' +
      '<img src="' + HW.iconURL(id) + '" alt=""><span class="invTxt"><span class="invName">' + it.name + '</span><span class="invSub">' + (it.short || "") + '</span></span>' +
      '<span class="invCnt">×' + cnt + '</span></button>';
  }
  function renderChest() {
    if (!S.chest || !D.chestItems) return;
    const st = storageOf(S.chest.key);
    let ch = "", total = 0;
    for (const id in st) { if (st[id] > 0 && ITEMS[id]) { total += st[id]; ch += chestRowHtml(id, st[id], "data-take", "Click to take " + ITEMS[id].name + " back"); } }
    D.chestItems.innerHTML = ch || '<div class="chestEmpty">This chest is empty. Click something in your pack to store it.</div>';
    elText(D.chestCount, total ? total + " item" + (total === 1 ? "" : "s") + " stored" : "nothing stored");
    let pk = "";
    for (const id in ITEMS) {
      if (ITEMS[id].currency) continue;
      const cnt = itemCount(id); if (cnt <= 0) continue;
      pk += chestRowHtml(id, cnt, "data-store", "Click to store all " + ITEMS[id].name + " (" + cnt + ")");
    }
    D.chestPack.innerHTML = pk || '<div class="chestEmpty">Your pack is empty.</div>';
  }
  function storeItem(id) {
    if (S.mode !== "chest" || !S.chest || !ITEMS[id] || ITEMS[id].currency) return false;
    const n = itemCount(id); if (n <= 0) return false;
    selectSlotCleanup(id);
    const st = storageOf(S.chest.key); st[id] = (st[id] || 0) + n; delete S.inv[id];
    AU.sfx("click"); renderChest(); renderHotbar(); savePending = true;
    return true;
  }
  function takeItem(id) {
    if (S.mode !== "chest" || !S.chest) return false;
    const st = S.store[S.chest.key]; const n = st && st[id]; if (!n) return false;
    delete st[id]; if (Object.keys(st).length === 0) delete S.store[S.chest.key];
    addItem(id, n, true); AU.sfx("click"); renderChest(); renderHotbar(); savePending = true;
    return true;
  }
  function selectSlotCleanup(id) {
    // stored stacks leave the hotbar: clear empty slots that pointed at them
    for (let i = 0; i < 10; i++) if (S.hotbar[i] === id) S.hotbar[i] = null;
  }
  function currentInteraction() {
    if (!isPlaying() || !P || P.dead) return null;
    const n = npcNear(48); if (n) return { kind: "npc", npc: n };
    const ch = chestAtCursor(); if (ch) return { kind: "chest", tx: ch.tx, ty: ch.ty };
    const lv = leverAtCursor(); if (lv) return { kind: "lever", tx: lv.tx, ty: lv.ty };
    if (nearHeart()) return { kind: (S.flags.hardmode || S.forceFinalBoss) ? "heart" : "heartDormant" };
    if (nearCampfire() && !(S.boss && !S.boss.dead)) return { kind: "rest" };
    const it = selItem(), id = selId();
    if (it && itemCount(id) > 0 && (it.summon || it.kind === "bow" || it.kind === "staff" || it.heal || it.manaRestore || it.buff || it.lifeUp || it.manaUp || it.rod || it.summonStaff || it.sentryRod || it.crate || it.fillBottle || it.eventItem === "invasion" || it.eventItem === "emberfall")) return { kind: "use" };
    return null;
  }

  /* ---------------------------------------------------------------- world map */
  function renderMap() {
    const cv = D.mapCanvas; if (!cv || !world) return;
    const c = cv.getContext("2d"); const MW = cv.width, MH = cv.height;
    c.imageSmoothingEnabled = false;
    c.fillStyle = "#0b1116"; c.fillRect(0, 0, MW, MH);
    const sxM = W / MW, syM = H / MH;
    const px = Math.max(1, Math.ceil(sxM)), py = Math.max(1, Math.ceil(syM));
    for (let my = 0; my < MH; my += py) {
      const ty = Math.floor(my * syM);
      for (let mx = 0; mx < MW; mx += px) {
        const tx = Math.floor(mx * sxM);
        const id = world.tiles[ty * W + tx];
        let col = null;
        if (id === T.AIR) { if (!world.skyOpen[ty * W + tx] && ty > 30) col = "#141d26"; else continue; }
        else if (id === T.WATER) col = "#2b6f9a";
        else if (id === T.BOG) col = "#35685c";
        else if (id === T.LAVA) col = "#e05818";
        else if (TILES[id] && TILES[id].solid) {
          if (id === T.GRASS) col = "#4f9a54";
          else if (id === T.JUNGLE_GRASS) col = "#3f8a48";
          else if (id === T.GLIMMER_GRASS) col = "#c87ab0";
          else if (id === T.BLIGHT) col = "#6a3e9c";
          else if (id === T.DUNGEON_BRICK) col = "#6fb6d6";
          else if (id === T.TEMPLE_BRICK) col = "#c8a23c";
          else if (id === T.SNOW || id === T.ICE) col = "#cfdde8";
          else if (id === T.SAND) col = "#c8ae72";
          else if (id === T.DIRT) col = "#6a4a30";
          else if (id === T.MUD) col = "#5a4030";
          else if (id === T.ASH) col = "#55505a";
          else if (id === T.HELLSTONE) col = "#ff7a2a";
          else if (id === T.OBSIDIAN) col = "#2a2040";
          else if (id === T.BLIGHTSTONE) col = "#4a3358";
          else if (id === T.LEAF) col = "#2e7a44";
          else if (id === T.EBON_LEAF) col = "#4a2f6a";
          else if (id === T.CHEST) col = "#ffd05a";
          else if (id === T.CHEST_OPEN) col = "#8a6a3a";
          else if (id === T.LIFE_CRYSTAL) col = "#ff5a7a";
          else if (id === T.BLIGHT_ORB) col = "#c07cff";
          else if (id === T.COPPER) col = "#de8846";
          else if (id === T.IRON) col = "#cbbaa5";
          else if (id === T.GOLD) col = "#efbc2d";
          else if (id === T.CRYSTAL) col = "#7ce0f7";
          else if (id === T.DUSK_ORE) col = "#9a6be8";
          else if (id === T.AZURE_ORE) col = "#4ab0e0";
          else if (id === T.AMBER_ORE) col = "#ffb84a";
          else if (id === T.LUMEN_ORE) col = "#fff08a";
          else if (id === T.METEOR) col = "#c9a6ff";
          else if (id === T.MIRE_GRASS) col = "#5a7a40";
          else if (id === T.MIRE_MUD) col = "#4a3f2c";
          else if (id === T.CINDER_ROCK) col = "#4a3c3a";
          else if (id === T.GLASS_SAND) col = "#c8b07a";
          else if (id === T.EMBER_VENT) col = "#ff7a2a";
          else if (id === T.PEARL_ORE) col = "#d8ecf4";
          else if (id === T.AETHER_ORE) col = "#6fd0f0";
          else col = "#3c3c44";
        }
        else if (id === T.CHEST) col = "#ffd05a";
        else if (id === T.HERB || id === T.SHROOM) col = "#3f8750";
        else continue;
        c.fillStyle = col; c.fillRect(mx, my, px, py);
      }
    }
    // markers
    for (const n of npcs) { c.fillStyle = "#8fd077"; c.fillRect(Math.round(n.x / TILE * sxM) - 1, Math.round(n.y / TILE * syM) - 2, 3, 3); }
    for (const k in (world.chests || {})) { const p = k.split(","); c.fillStyle = "#ffe27a"; c.fillRect(Math.round((+p[0]) * sxM), Math.round((+p[1]) * syM), 2, 2); }
    if (world.regions) {
      const mo = world.regions.moor, ci = world.regions.cinder;
      if (mo && mo.pools) for (const pl of mo.pools) { c.fillStyle = "#6fe0b0"; c.fillRect(Math.round(pl.x * sxM) - 1, Math.round(world.surface[pl.x] * syM) - 3, 3, 3); }
      if (ci && ci.vents) for (const v of ci.vents) { c.fillStyle = "#ff8a3c"; c.fillRect(Math.round(v.x * sxM) - 1, Math.round(v.y * syM) - 3, 3, 3); }
    }
    if (P) {
      const mx = P.x / TILE * sxM, my = P.y / TILE * syM;
      c.fillStyle = "#ffe27a"; c.fillRect(Math.round(mx) - 2, Math.round(my) - 3, 4, 4);
      c.strokeStyle = "#1a1208"; c.lineWidth = 1; c.strokeRect(Math.round(mx) - 2.5, Math.round(my) - 3.5, 5, 5);
    }
  }
  function openMap() {
    if (!isPlaying() || !P || P.dead) return false;
    S.mode = "map"; keysDownClear(); mining.active = false; mouse.lmb = false; mouse.rmb = false;
    AU.sfx("click"); renderMap(); showScreen(D.mapPanel, true); showScreen(D.touch, false);
    return true;
  }
  function closeMap() {
    if (S.mode !== "map") return;
    S.mode = "playing"; showScreen(D.mapPanel, false); lastT = performance.now(); syncHudVisibility(); AU.sfx("click");
  }

  function spawnDrop(id, n, x, y, vx, vy) {
    if (!ITEMS[id]) return;
    if (drops.length > 150) drops.splice(0, drops.length - 140);
    drops.push({ id: id, n: n || 1, x: x, y: y, w: 8, h: 8, vx: vx == null ? rand(-75, 75) : vx, vy: vy == null ? rand(-185, -90) : vy, age: 0, onGround: false, phase: rand(0, TAU), delay: 0.28 });
  }
  function burst(x, y, n, colors, opt) {
    opt = opt || {};
    for (let i = 0; i < n; i++) {
      if (particles.length > 290) particles.shift();
      const a = opt.angle != null ? opt.angle + rand(-(opt.spread == null ? 0.6 : opt.spread), (opt.spread == null ? 0.6 : opt.spread)) : rand(0, TAU);
      const sp = rand((opt.speed || 80) * 0.35, (opt.speed || 80));
      particles.push({
        x: x + rand(-(opt.jit || 2), (opt.jit || 2)), y: y + rand(-(opt.jit || 2), (opt.jit || 2)),
        vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - (opt.up || 0), life: rand((opt.life || 0.5) * 0.6, opt.life || 0.5), max: opt.life || 0.5,
        size: rand((opt.size || 2.2) * 0.6, opt.size || 2.2), color: colors[Math.floor(Math.random() * colors.length)], grav: opt.grav == null ? 420 : opt.grav, drag: opt.drag == null ? 0.6 : opt.drag,
        glow: !!opt.glow, smoke: !!opt.smoke
      });
    }
  }
  function addNumber(x, y, text, color, big) {
    if (numbers.length > 42) numbers.shift();
    numbers.push({ x: x + rand(-4, 4), y: y, text: String(text), color: color || "#fff3d4", life: big ? 1.0 : 0.8, max: big ? 1.0 : 0.8, vy: big ? -54 : -44, ph: rand(-1.5, 1.5), big: !!big });
  }
  function makeFireflies() {
    fireflies = [];
    for (let i = 0; i < 34; i++) fireflies.push({ ox: rand(-15, 15), oy: rand(-6, 2.5), ph: rand(0, TAU), sp: rand(0.35, 0.8), amp: rand(8, 26), r: rand(1.3, 2.6) });
  }

  /* ---------------------------------------------------------------- lighting inputs */
  function campfirePos() { return { x: world.spawn.x - 38, y: world.campY * TILE }; }
  function tentPos() { return { x: world.spawn.x - 84, y: world.campY * TILE }; }
  function signPos() { return { x: world.spawn.x + 46, y: world.campY * TILE }; }
  function nearCampfire() {
    if (!P || !world) return false;
    const cf = campfirePos();
    return Math.hypot(P.x - cf.x, P.y - 12 - (cf.y - 10)) < 36;
  }
  function hasNearbyFire() {
    if (!P || !world) return false;
    const cf = campfirePos();
    return Math.hypot(P.x - cf.x, P.y - 12 - (cf.y - 8)) < 5 * TILE;
  }
  function bumpCombo() {
    S.combo++; S.comboT = 3.2;
    if (S.combo >= 2 && D.combo) {
      elText(D.comboN, "x" + S.combo);
      D.combo.classList.remove("hidden");
      D.combo.classList.remove("pop"); void D.combo.offsetWidth; D.combo.classList.add("pop");
      if (S.combo % 5 === 0) AU.sfx("combo");
    }
  }
  function resetCombo() {
    S.combo = 0; S.comboT = 0;
    if (D.combo) D.combo.classList.add("hidden");
  }
  function nearestTileOf(ids, rad) {
    if (!P || !world) return null;
    const ptx = Math.floor(P.x / TILE), pty = Math.floor(P.y / TILE);
    let best = null, bd = 1e9;
    for (let dy = -rad; dy <= rad; dy++) for (let dx = -rad; dx <= rad; dx++) {
      const tx = ptx + dx, ty = pty + dy;
      if (!HW.inb(tx, ty)) continue;
      const id = world.tiles[ty * W + tx];
      if (ids.indexOf(id) < 0) continue;
      const d = dx * dx + dy * dy;
      if (d < bd) { bd = d; best = { x: tx * TILE + 8, y: ty * TILE + 8 }; }
    }
    return best;
  }
  function computeGuide() {
    if (!P || !world) return null;
    if (!S.flags.woodGathered) return nearestTileOf([T.LOG], 40);
    if (!S.flags.craftedBench) return null;
    if (!S.flags.craftedCopperPick) return nearestTileOf([T.COPPER], 40);
    if (!S.flags.heartTaken) return { x: world.caveX * TILE + 8, y: (world.caveMouthY + 1) * TILE };
    if (S.boss && !S.boss.dead) return { x: S.boss.x, y: S.boss.y - 40 };
    return null;
  }
  function showBossCard() {
    if (!D.bossCard) return;
    D.bossCard.classList.remove("hidden");
    D.bossCard.style.animation = "none"; void D.bossCard.offsetWidth; D.bossCard.style.animation = "";
    clearTimeout(S.bossCardT);
    S.bossCardT = setTimeout(function () { if (D.bossCard) D.bossCard.classList.add("hidden"); }, 2450);
  }
  function hideBossCard() {
    clearTimeout(S.bossCardT);
    if (D.bossCard) D.bossCard.classList.add("hidden");
  }
  function gatherExtraLights() {
    const ex = [];
    if (P) ex.push({ tx: Math.floor(P.x / TILE), ty: Math.floor((P.y - 12) / TILE), kind: "warm", val: 0.52 });
    if (!S.flags.heartTaken || S.mode === "title") ex.push({ tx: Math.floor(world.heart.x / TILE), ty: Math.floor(world.heart.y / TILE), kind: "warm", val: 1.05 });
    if (!S.flags.bossDead || S.mode === "title") { const cf = campfirePos(); ex.push({ tx: Math.floor(cf.x / TILE), ty: Math.floor((cf.y - 8) / TILE), kind: "warm", val: 0.82 }); }
    if (S.boss && !S.boss.dead) ex.push({ tx: Math.floor(S.boss.x / TILE), ty: Math.floor(((S.boss.kind === "golem" || S.boss.kind === "warden") ? S.boss.y - 48 : S.boss.y) / TILE), kind: "warm", val: 1.2 });
    return ex;
  }
  function computeLightNow() {
    const pal = HArt.palette(S.tod);
    HW.computeLight(world, pal.sky[0], pal.sky[1], pal.sky[2], gatherExtraLights());
    world.lightDirty = false; S.lightDirty = false; S.lightT = 0;
  }

  /* ---------------------------------------------------------------- title / new / continue */
  function hideAllOverlays() {
    for (const el of [D.how, D.pause, D.inv, D.dead, D.victory, D.npcPanel, D.mapPanel]) showScreen(el, false);
    S.howReturn = null; S.npc = null;
    if (D.hurtFlash) { hurtFlashV = 0; D.hurtFlash.style.opacity = "0"; }
  }
  function beginIntro(kind) {
    S.mode = "intro"; S.introT = 0; S.introKind = kind;
    S.introFrom = { x: P.x - 9.5 * TILE, y: (world.campY - 15) * TILE };
    cam.x = S.introFrom.x; cam.y = S.introFrom.y; cam.shake = 0; cam.jx = 0; cam.jy = 0;
    if (D.intro) {
      elText(D.introKicker, kind === "continue" ? "DAY " + S.day : "DAY 1");
      elText(D.introTitle, kind === "continue" ? "Back to the Grove" : "The Quiet Grove");
      elText(D.introSub, kind === "continue" ? "The forest remembers you. Pick up where you left off." : "The grove's song has gone quiet. Chop wood, build a home, gather allies — and face what wakes below.");
      D.intro.classList.remove("hidden");
    }
    showScreen(D.title, false); showScreen(D.boot, false); showScreen(D.hud, false); showScreen(D.touch, false);
    resetCombo(); hideBossCard();
    AU.sfx("intro");
  }
  function finishIntro() {
    if (S.mode !== "intro") return;
    if (D.intro) D.intro.classList.add("hidden");
    S.mode = "playing"; S.autoSaveT = 0; S.hintT = 14; S.lightT = 0;
    S.lastScene = "__"; applyScene(true);
    computeLightNow();
    renderQuests(); renderHotbar(); syncHudVisibility();
    mouse.sx = VW / 2 + 80; mouse.sy = VH / 2 - 30; updateMouseWorld();
    if (S.introKind === "continue") showToast("Welcome back to the grove. Day " + S.day + ".", "gold");
    else showToast("Find the old grove. Chop wood, craft a pick, follow the torches.", "gold");
    saveRun(false); lastT = performance.now();
    if (window.__hollowroot) window.__hollowroot.ready = true;
  }
  function skipIntro() { if (S.mode === "intro") finishIntro(); }
  function updateIntro(dt) {
    S.introT += dt;
    if (P) { P.vx = 0; P.vy = 0; P.onGround = true; P.inWater = false; P.attackT = 0; P.mining = false; P.walkT = 0; }
    updateParticles(dt); updateEnemies(dt);
    const k = clamp(S.introT / S.introDur, 0, 1);
    const e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
    const tx = P.x + 24, ty = P.y - 46;
    cam.x = lerp(S.introFrom.x, tx, e); cam.y = lerp(S.introFrom.y, ty, e);
    cam.jx = 0; cam.jy = 0; cam.shake = 0;
    if (k >= 1) finishIntro();
  }
  function initTitle() {
    hideAllOverlays(); keysDownClear();
    enemies = []; drops = []; particles = []; numbers = []; projectiles = []; pendingToastsClear();
    S.mode = "title"; S.titleT = 0; S.hitstop = 0; S.boss = null; S.victoryShown = false; S.victorySaved = false;
    resetCombo(); hideBossCard(); if (D.intro) D.intro.classList.add("hidden");
    S.guide = null; S.guideT = 0; S.tutorial = {}; S.nightWarnedDay = 0;
    S.edits.clear(); S.store = {}; S.chest = null; S.seed = TITLE_SEED; S.day = 1; S.tod = 0.335; S.playTime = 0; S.coins = 0; S.sel = 0;
    S.flags = Object.assign({}, DEFAULT_FLAGS);
    S.stats = { kills: 0, oreMined: 0, deaths: 0, blocksPlaced: 0, woodGathered: 0, chests: 0, bosses: 0, orbs: 0, fish: 0, meteors: 0 };
    resetSystems();
    S.equip = { helm: null, mail: null, greaves: null, acc1: null, acc2: null, acc3: null };
    S.inv = {}; S.hotbar = ["pick_worn", "torch", "apple", "salve", null, null, null, null, null, null];
    document.body.classList.remove("hardmode");
    world = HW.generate(TITLE_SEED); world.lightCanvas = null; world.lightUpdated = false; world.lightDirty = true;
    bg = HArt.buildLayers(world.seed);
    P = newPlayer(world.spawn.x, world.spawn.y); P.onGround = true; P.inWater = false;
    npcs = [];
    { const wf = worldNpcSpot("wayfarer"); const np = makeNpc("wayfarer", wf.x, wf.y, wf.x, wf.y); npcs.push(np); }
    resetMining(); makeFireflies();
    // scenic preview mossbacks near camp
    for (const dx of [30, 54, -30]) {
      const sp = findGroundSpot(Math.floor(world.spawn.x / TILE) + dx, true);
      if (sp) { const e = makeEnemy("mossback", sp.x, sp.y, { dir: dx < 0 ? 1 : -1 }); e.onGround = true; enemies.push(e); }
    }
    cam.x = P.x + 46; cam.y = (world.campY - 4.6) * TILE; cam.shake = 0; cam.jx = 0; cam.jy = 0;
    computeLightNow();
    syncMuteUI(); renderQuests(); renderHotbar(); refreshTitleUI(); syncHudVisibility();
    if (D.bossBar) D.bossBar.classList.add("hidden");
    showScreen(D.boot, false);
    S.lastScene = "title"; AU.setScene("title");
    S.ready = true; if (window.__hollowroot) window.__hollowroot.ready = true;
  }
  function pendingToastsClear() { for (const k in pendingToasts) delete pendingToasts[k]; }

  function startNewWorld(seed, skipIntro) {
    hideAllOverlays(); keysDownClear();
    enemies = []; drops = []; particles = []; numbers = []; projectiles = []; pendingToastsClear();
    S.boss = null; S.hitstop = 0; S.victoryShown = false; S.victorySaved = false;
    S.edits.clear();
    S.seed = (seed >>> 0) || (Math.floor(Math.random() * 0x7fffffff) + 1);
    S.day = 1; S.tod = 0.33; S.playTime = 0; S.coins = 6; S.sel = 0;
    S.flags = Object.assign({}, DEFAULT_FLAGS);
    S.stats = { kills: 0, oreMined: 0, deaths: 0, blocksPlaced: 0, woodGathered: 0, chests: 0, bosses: 0, orbs: 0, fish: 0, meteors: 0 };
    resetSystems();
    S.equip = { helm: null, mail: null, greaves: null, acc1: null, acc2: null, acc3: null };
    S.store = {};
    S.inv = { pick_worn: 1, torch: 3, apple: 2, salve: 1, planks: 6 };
    S.hotbar = ["pick_worn", "torch", "apple", "salve", null, null, null, null, null, null];
    document.body.classList.remove("hardmode");
    world = HW.generate(S.seed); world.lightCanvas = null; world.lightDirty = true; world.lightUpdated = false;
    bg = HArt.buildLayers(world.seed);
    P = newPlayer(world.spawn.x, world.spawn.y); P.onGround = true;
    npcs = [];
    { const wf = worldNpcSpot("wayfarer"); const np = makeNpc("wayfarer", wf.x, wf.y, wf.x, wf.y); npcs.push(np); }
    resetMining(); makeFireflies(); spawnInitialEntities();
    cam.x = P.x + 24; cam.y = P.y - 46; cam.shake = 0; cam.jx = 0; cam.jy = 0;
    S.autoSaveT = 0; S.spawnT = 2.4; S.hintT = 14; S.lightT = 0;
    computeLightNow(); resetCombo(); hideBossCard();
    S.guide = null; S.guideT = 0; S.tutorial = {}; S.nightWarnedDay = 0;
    if (skipIntro) {
      S.mode = "playing";
      S.lastScene = "__"; applyScene(true);
      renderQuests(); renderHotbar(); syncHudVisibility();
      showScreen(D.title, false); showScreen(D.boot, false);
      mouse.sx = VW / 2 + 80; mouse.sy = VH / 2 - 30; updateMouseWorld();
      showToast("Find the old grove. Chop wood, craft a pick, follow the torches.", "gold");
      saveRun(false); lastT = performance.now();
      window.__hollowroot.ready = true;
    } else {
      renderQuests(); renderHotbar();
      beginIntro("new");
    }
    return true;
  }

  function continueGame(skipIntro) {
    const sv = loadSave(); if (!sv) { AU.sfx("deny"); return false; }
    hideAllOverlays(); keysDownClear();
    enemies = []; drops = []; particles = []; numbers = []; projectiles = []; pendingToastsClear();
    S.boss = null; S.hitstop = 0; S.victoryShown = false; S.victorySaved = false;
    S.seed = sv.seed >>> 0; S.day = sv.day || 1; S.tod = sv.tod == null ? 0.33 : sv.tod; S.playTime = sv.playTime || 0; S.coins = sv.coins || 0;
    S.flags = Object.assign({}, DEFAULT_FLAGS, sv.flags || {});
    S.stats = Object.assign({ kills: 0, oreMined: 0, deaths: 0, blocksPlaced: 0, woodGathered: 0, chests: 0, bosses: 0, orbs: 0, fish: 0, meteors: 0 }, sv.stats || {});
    resetSystems();
    S.equip = { helm: null, mail: null, greaves: null, acc1: null, acc2: null, acc3: null };
    if (sv.equip) for (const k of equipList()) { const id = sv.equip[k], it = id && ITEMS[id]; if (it && ((it.armor && it.slot === k) || (it.acc && k.indexOf("acc") === 0))) S.equip[k] = id; }
    if (!S.flags.bossDead) S.flags.heartTaken = false;
    S.inv = {}; for (const k in sv.inv) if (ITEMS[k] && !ITEMS[k].currency && sv.inv[k] > 0) S.inv[k] = sv.inv[k] | 0;
    S.hotbar = new Array(10).fill(null); for (let i = 0; i < 10; i++) { const id = sv.hotbar[i]; if (id && ITEMS[id] && !ITEMS[id].currency) S.hotbar[i] = id; }
    S.sel = clamp(sv.sel | 0, 0, 9);
    world = HW.generate(S.seed); world.lightCanvas = null; world.lightDirty = true; world.lightUpdated = false;
    bg = HArt.buildLayers(world.seed);
    S.edits.clear();
    for (const ed of sv.edits) {
      if (!Array.isArray(ed) || ed.length < 3) continue;
      const x = ed[0] | 0, y = ed[1] | 0, id = ed[2] | 0;
      if (!HW.inb(x, y) || id < 0 || id >= HW.NUM_TILES) continue;
      if (TILES[id].solid && id === T.THORN) continue;
      world.tiles[y * W + x] = id; S.edits.set(x + "," + y, id);
    }
    // storage: only chests that still stand where they were placed keep their contents
    S.store = {};
    if (sv.store && typeof sv.store === "object") for (const sk in sv.store) {
      const sp = sk.split(","); if (HW.getTile(world, +sp[0], +sp[1]) !== T.CHEST) continue;
      const src = sv.store[sk] || {}, clean = {};
      for (const ik in src) if (ITEMS[ik] && !ITEMS[ik].currency && src[ik] > 0) clean[ik] = src[ik] | 0;
      if (Object.keys(clean).length) S.store[sk] = clean;
    }
    let px = sv.player.x, py = sv.player.y;
    if (!isFinite(px) || !isFinite(py) || Math.abs(px) > W * TILE || py < 0 || py > H * TILE) { px = world.spawn.x; py = world.spawn.y; }
    P = newPlayer(px, py);
    P.maxHp = clamp(sv.player.maxHp || 100, 100, 400); P.hp = clamp(sv.player.hp || 100, 1, maxHpOf());
    P.maxMana = clamp(sv.player.maxMana || 20, 20, 300); P.mana = clamp(sv.player.mana == null ? P.maxMana : sv.player.mana, 0, maxManaOf());
    P.onGround = false;
    document.body.classList.toggle("hardmode", !!S.flags.hardmode);
    npcs = [];
    const wfSp = worldNpcSpot("wayfarer");
    npcs.push(makeNpc("wayfarer", wfSp.x, wfSp.y, wfSp.x, wfSp.y));
    if (Array.isArray(sv.npcs)) for (const sn of sv.npcs) { if (!NPCS[sn.id] || sn.id === "wayfarer") continue; const np = makeNpc(sn.id, sn.x, sn.y, sn.homeX, sn.homeY); npcs.push(np); }
    if (sv.levers && typeof sv.levers === "object") for (const lk in sv.levers) { const p = lk.split(","); if (HW.getTile(world, +p[0], +p[1]) === T.LEVER) S.levers[lk] = !!sv.levers[lk]; }
    if (sv.devices && typeof sv.devices === "object") for (const dk in sv.devices) { const p = dk.split(","), id = HW.getTile(world, +p[0], +p[1]); if (id === T.LAMP_OFF || id === T.LAMP_ON || id === T.SPIKE_OFF || id === T.SPIKE_ON || id === T.DART_OFF || id === T.DART_ON) S.devices[dk] = true; }
    S.timers = {}; S.plates = {};
    if (sv.timers && typeof sv.timers === "object") for (const tk2 in sv.timers) { const p = tk2.split(","); if (HW.getTile(world, +p[0], +p[1]) === T.TIMER_RELAY) S.timers[tk2] = !!sv.timers[tk2]; }
    if (sv.plates && typeof sv.plates === "object") for (const pk2 in sv.plates) { const p = pk2.split(","); if (HW.getTile(world, +p[0], +p[1]) === T.PLATE) S.plates[pk2] = false; }
    S.anglerN = Math.max(0, sv.anglerN | 0);
    if (Array.isArray(sv.meteorSpots)) S.meteorSpots = sv.meteorSpots.filter(function (m) { return m && isFinite(m.tx) && isFinite(m.ty); }).slice(-6);
    if (sv.player && sv.player.buffs && typeof sv.player.buffs === "object") for (const bk in sv.player.buffs) if (sv.player.buffs[bk] > 0) P.buffs[bk] = Math.min(600, sv.player.buffs[bk]);
    if (Array.isArray(sv.minions)) for (const mk of sv.minions) if (MINION_DEFS[mk] && S.minions.length < 4) S.minions.push({ kind: mk, dmg: MINION_DEFS[mk].dmg, x: P.x - P.facing * 22, y: P.y - 26, facing: P.facing, phase: rand(0, TAU), atkCd: 0.4, lunge: 0 });
    resetMining(); makeFireflies(); spawnInitialEntities();
    cam.x = P.x; cam.y = P.y - 46; cam.shake = 0; cam.jx = 0; cam.jy = 0;
    S.autoSaveT = 0; S.spawnT = 2.2; S.lightT = 0;
    computeLightNow(); recomputeWiring(false); computeLightNow(); resetCombo(); hideBossCard();
    S.guide = null; S.guideT = 0; S.tutorial = {}; S.nightWarnedDay = 0;
    if (S.boss) showBossBar(); else showScreen(D.bossBar, false);
    if (skipIntro) {
      S.mode = "playing";
      S.lastScene = "__"; applyScene(true);
      renderQuests(); renderHotbar(); syncHudVisibility();
      showScreen(D.title, false); showScreen(D.boot, false);
      mouse.sx = VW / 2 + 80; mouse.sy = VH / 2 - 30; updateMouseWorld();
      saveRun(false); lastT = performance.now();
    } else {
      renderQuests(); renderHotbar();
      beginIntro("continue");
    }
    return true;
  }

  function spawnInitialEntities() {
    const sxTile = Math.floor(world.spawn.x / TILE);
    // a few brambles on the meadow (not on the player)
    for (const dx of [20, 28, -24]) {
      const sp = findGroundSpot(sxTile + dx, true);
      if (sp && Math.abs(sp.x - world.spawn.x) > 150) enemies.push(makeEnemy("bramble", sp.x, sp.y));
    }
    for (const dx of [8, -10, 34]) {
      const sp = findGroundSpot(sxTile + dx, true);
      if (sp) enemies.push(makeEnemy("mossback", sp.x, sp.y, { dir: dx < 0 ? 1 : -1 }));
    }
    // a lurking husk on the trail below, gives the cave a little danger
    const tx = world.sx - 10, ty = world.yShrine + 2;
    if (HW.getTile(world, tx, ty) === T.AIR) enemies.push(makeEnemy("husk", tx * TILE + 8, (ty + 2) * TILE, { dir: 1 }));
  }

  /* ---------------------------------------------------------------- world editing + physics */
  function resetMining() { mining.tx = -1; mining.ty = -1; mining.progress = 0; mining.active = false; mining.sparkT = 0; mining.soundT = 0; mining.denyT = 0; if (P) P.mining = false; }
  function setWorldTile(tx, ty, id, record) {
    if (!HW.inb(tx, ty)) return;
    world.tiles[ty * W + tx] = id;
    if (record) S.edits.set(tx + "," + ty, id);
    S.lightDirty = true; world.lightUpdated = false;
  }
  function updateMouseWorld() { mouse.wx = cam.x + (mouse.sx - VW / 2) / ZOOM; mouse.wy = cam.y + (mouse.sy - VH / 2) / ZOOM; }
  function boxSolid(x, y, bw, bh) {
    const x0 = Math.floor((x - bw / 2 + 0.001) / TILE), x1 = Math.floor((x + bw / 2 - 0.001) / TILE);
    const y0 = Math.floor((y - bh + 0.001) / TILE), y1 = Math.floor((y - 0.001) / TILE);
    for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) if (HW.isSolid(world, tx, ty)) return true;
    return false;
  }
  function collideMove(o, dt, canStep) {
    o.landV = 0;
    const half = o.w / 2;
    // horizontal
    let nx = o.x + o.vx * dt;
    if (boxSolid(nx, o.y, o.w, o.h)) {
      let stepped = false;
      if (canStep && o.onGround) {
        const sy = o.y - TILE - 0.02;
        if (!boxSolid(nx, sy, o.w, o.h) && Math.abs(o.vx) > 20) { o.y = sy; o.x = nx; stepped = true; }
      }
      if (!stepped) {
        if (o.vx > 0) { const tx = Math.floor((nx + half - 0.001) / TILE); o.x = tx * TILE - half - 0.02; }
        else if (o.vx < 0) { const tx = Math.floor((nx - half + 0.001) / TILE); o.x = (tx + 1) * TILE + half + 0.02; }
        o.vx = 0;
      }
    } else o.x = nx;
    // vertical
    o.y += o.vy * dt;
    if (boxSolid(o.x, o.y, o.w, o.h)) {
      if (o.vy > 0) {
        const ty = Math.floor((o.y - 0.001) / TILE);
        o.landV = o.vy; o.y = ty * TILE; o.vy = 0; o.onGround = true;
      } else if (o.vy < 0) {
        const ty = Math.floor((o.y - o.h + 0.001) / TILE);
        o.y = (ty + 1) * TILE + o.h + 0.02; o.vy = 0; o.onGround = false;
      }
    } else o.onGround = false;
    const minX = 4 * TILE + half + 2, maxX = (W - 4) * TILE - half - 2;
    if (o.x < minX) { o.x = minX; if (o.vx < 0) o.vx = 0; }
    if (o.x > maxX) { o.x = maxX; if (o.vx > 0) o.vx = 0; }
  }
  function waterTileId(id) { return id === T.WATER || id === T.BOG; }
  function inWaterAt(x, y) { return waterTileId(HW.getTile(world, Math.floor(x / TILE), Math.floor(y / TILE))); }
  function inLavaAt(x, y) { return HW.getTile(world, Math.floor(x / TILE), Math.floor(y / TILE)) === T.LAVA; }

  function updatePlayer(dt) {
    const left = !!(keys.KeyA || keys.ArrowLeft || (stick.active && stick.x < -0.3));
    const right = !!(keys.KeyD || keys.ArrowRight || (stick.active && stick.x > 0.3));
    const jumpHeld = !!(keys.Space || keys.KeyW || keys.ArrowUp || touchJump || (stick.active && stick.y < -0.62));
    const dir = (right ? 1 : 0) - (left ? 1 : 0);
    // timers
    if (P.iframes > 0) P.iframes -= dt; if (P.hurtT > 0) P.hurtT -= dt;
    if (P.squash) { P.squash *= Math.exp(-10 * dt); if (Math.abs(P.squash) < 0.012) P.squash = 0; }
    if (P.attackCd > 0) P.attackCd -= dt; if (P.attackT > 0) P.attackT -= dt;
    // buffs, mana regeneration and passive healing
    for (const bk in P.buffs) { if (P.buffs[bk] > 0) { P.buffs[bk] -= dt; if (P.buffs[bk] <= 0) delete P.buffs[bk]; } }
    const mmNow = maxManaOf(); if (P.mana < mmNow) P.mana = Math.min(mmNow, P.mana + dt * 2.6 * (P.buffs.mregen > 0 ? 3 : 1) * (hasAcc("well") ? 1.6 : 1));
    P.regenT = (P.regenT || 0) + dt;
    if (P.regenT >= 1) {
      P.regenT -= 1;
      if (P.hp > 0 && P.hp < maxHpOf() && (hasAcc("regen") || (activeSetBonus() && activeSetBonus().regen) || (P.buffs && P.buffs.regen > 0))) P.hp = Math.min(maxHpOf(), P.hp + 1);
    }
    if (jumpPressed) { P.jumpBuf = 0.13; jumpPressed = false; }
    if (P.onGround) P.coyote = 0.11; else if (P.coyote > 0) P.coyote -= dt;
    // liquid state
    const wasW = P.inWater;
    P.inWater = inWaterAt(P.x, P.y - 9) || inWaterAt(P.x, P.y - 2);
    P.inLava = !P.inWater && (inLavaAt(P.x, P.y - 9) || inLavaAt(P.x, P.y - 2));
    if (P.inWater && !wasW) {
      AU.sfx("splash"); burst(P.x, P.y - 6, 12, ["#bfefff", "#7ed6f2", "#e8fdff"], { speed: 130, up: 40, angle: -Math.PI / 2, spread: 1.1, life: 0.55, size: 2.4, grav: 260 });
      if (P.vy > 220) P.vy *= 0.5;
    }
    if (P.inLava) {
      if (P.iframes <= 0) hurtPlayer(14, P.x, 50);
      if (Math.random() < dt * 14) burst(P.x + rand(-5, 5), P.y - 12, 1, ["#ffb23e", "#ff6a1c", "#ffe98a"], { speed: 40, up: 40, life: 0.4, size: 2.2, grav: -60, glow: true });
      if (P.vy > 90) P.vy = 90;
    }
    // horizontal steering
    const speed = (P.inWater ? 80 + (hasAcc("fins") ? 34 : 0) : P.inLava ? 46 : MOVE) * speedMul();
    const accel = P.inWater ? 700 : (P.onGround ? 1500 : 980);
    if (dir !== 0) {
      if (Math.abs(P.vx) <= speed || Math.sign(P.vx) !== dir) P.vx = clamp(P.vx + dir * accel * dt, -speed, speed);
      else P.vx *= Math.exp(-4.5 * dt);
    } else {
      P.vx *= Math.exp(-(P.onGround ? 15 : P.inWater ? 5 : 3.2) * dt);
      if (Math.abs(P.vx) < 1.5) P.vx = 0;
    }
    // jumping / swimming
    if (P.jumpBuf > 0) {
      if (P.inWater) {
        P.vy = -132; P.jumpBuf = 0; P.cutJump = true; AU.sfx("swim");
        burst(P.x, P.y - 8, 4, ["#d5f6ff", "#9fe4f7"], { speed: 40, angle: -Math.PI / 2, spread: 0.8, life: 0.45, size: 1.8, grav: -40 });
      } else if (P.onGround || P.coyote > 0) {
        P.vy = -JUMPV; P.onGround = false; P.coyote = 0; P.jumpBuf = 0; P.cutJump = false; P.squash = -0.55; AU.sfx("jump");
        burst(P.x, P.y, 5, ["#d9c7a2", "#b49f7c"], { speed: 42, angle: -Math.PI / 2, spread: 1.0, up: 0, life: 0.32, size: 2.0, grav: 160 });
      } else if (hasAcc("cloud") && !P.airJumped) {
        P.vy = -JUMPV * 0.96; P.airJumped = true; P.jumpBuf = 0; P.cutJump = false; P.squash = -0.5; AU.sfx("jump");
        burst(P.x, P.y, 8, ["#cfefff", "#9ad8ff", "#ffffff"], { speed: 70, angle: Math.PI / 2, spread: 1.3, life: 0.42, size: 2.4, grav: 120, glow: true });
      } else P.jumpBuf -= dt;
    }
    if (P.inWater) {
      if (jumpHeld) { P.vy -= 560 * dt; const upCap = hasAcc("fins") ? -136 : -108; if (P.vy < upCap) P.vy = upCap; }
      else { P.vy += 275 * dt; if (P.vy > 98) P.vy = 98; }
      if (keys.KeyS || keys.ArrowDown || (stick.active && stick.y > 0.6)) { P.vy += 360 * dt; if (P.vy > 128) P.vy = 128; }
    } else {
      if (!jumpHeld && P.vy < -130 && !P.cutJump) { P.vy *= 0.56; P.cutJump = true; }
      P.vy += GRAV * dt; if (P.vy > MAXFALL) P.vy = MAXFALL;
      if ((P.buffs.feather > 0 || hasAcc("feather")) && P.vy > 150) P.vy = 150;
    }
    if (P.hookT > 0) {
      P.hookT -= dt;
      const hx = P.hookX - P.x, hy = P.hookY - (P.y - 12), hd = Math.hypot(hx, hy) || 1;
      if (hd > 20 && P.hookT > 0) { const hs = hasHook2() ? 400 : 340; P.vx = (hx / hd) * hs; P.vy = (hy / hd) * hs - 30; P.onGround = false; P.cutJump = true; }
      else P.hookT = 0;
    }
    const prevGround = P.onGround;
    collideMove(P, dt, true);
    if (P.onGround) P.cutJump = false;
    if (P.onGround || P.inWater) P.airJumped = false;
    if (P.onGround && !prevGround && P.landV > 260) {
      P.squash = Math.min(1, P.landV / 520);
      AU.sfx("land"); burst(P.x, P.y, 6, ["#cdbb98", "#a8946f"], { speed: 55, angle: -Math.PI / 2, spread: 1.2, up: 0, life: 0.32, size: 2.1, grav: 160 });
    }
    // facing
    if (dir !== 0) P.facing = dir;
    else if (P.attackT <= 0 && Math.hypot(mouse.wx - P.x, mouse.wy - (P.y - 12)) < 260) P.facing = mouse.wx >= P.x ? 1 : -1;
    // animation + footsteps
    if (P.onGround && Math.abs(P.vx) > 12) P.walkT += Math.abs(P.vx) * dt * 0.105;
    else if (P.inWater) P.walkT += dt * 2;
    P.stepT += Math.abs(P.vx) * dt;
    if (P.onGround && Math.abs(P.vx) > 45 && P.stepT > 28) {
      P.stepT = 0; AU.sfx("step", { vol: 0.045, f: 280 + Math.random() * 80 });
      if (Math.random() < 0.6) burst(P.x - P.facing * 3, P.y, 1, ["#d4c29d", "#ad9877"], { speed: 22, angle: -Math.PI / 2, spread: 1.0, up: 0, life: 0.28, size: 1.7, grav: 90 });
    }
    if (P.y > H * TILE + 40) { hurtPlayer(999, P.x, 0); }
  }

  /* ---------------------------------------------------------------- mining + placing + use */
  function tileName(id) { return TILES[id] ? TILES[id].name : ""; }
  function cursorTile() { return { tx: Math.floor(mouse.wx / TILE), ty: Math.floor(mouse.wy / TILE) }; }
  function inReach(tx, ty) {
    const cx = clamp(P.x, tx * TILE, tx * TILE + TILE), cy = clamp(P.y - 12, ty * TILE, ty * TILE + TILE);
    return Math.hypot(cx - P.x, cy - (P.y - 12)) <= REACH + 8;
  }
  function nearEnemyAt(wx, wy, rad) {
    for (const e of enemies) {
      if (e.dead || e.invuln || e.type === "mossback") continue;
      if (Math.hypot(wx - e.x, wy - (e.y - e.h / 2)) < rad + e.w * 0.6) return e;
    }
    if (S.boss && !S.boss.dead) { const gy = (S.boss.kind === "golem" || S.boss.kind === "warden") ? S.boss.y - 44 : S.boss.y; if (Math.hypot(wx - S.boss.x, wy - gy) < rad + 34) return S.boss; }
    return null;
  }
  function dropLootForTile(id, x, y, def) {
    for (const d of def.drops) {
      if (d.chance != null && Math.random() > d.chance) continue;
      const n = d.min + Math.floor(Math.random() * (d.max - d.min + 1));
      if (n > 0) spawnDrop(d.id, n, x, y);
    }
    if (def.herbChance && Math.random() < def.herbChance) spawnDrop("herb", 1, x, y);
  }
  function breakTile(tx, ty, byPlayer) {
    const id = HW.getTile(world, tx, ty), def = TILES[id];
    if (id === T.AIR || def.hardness === Infinity || def.tier >= 90) return;
    const wx = tx * TILE + 8, wy = ty * TILE + 8;
    const cols = tileBurstColors(id);
    if (id === T.CHEST) {
      const ckey = tx + "," + ty, hasLoot = !!(world.chests && world.chests[ckey]);
      if (!hasLoot && S.store && S.store[ckey]) {
        for (const sId in S.store[ckey]) if (S.store[ckey][sId] > 0) spawnDrop(sId, S.store[ckey][sId], wx, wy);
        delete S.store[ckey];
      } else if (isPlaying()) openChest(tx, ty);
      setWorldTile(tx, ty, T.AIR, true);
      spawnDrop("chest_item", 1, wx, wy); spawnDrop("planks", 2, wx, wy);
      burst(wx, wy, 12, cols, { speed: 115, life: 0.5, size: 2.6, grav: 360 });
      AU.sfx("break_wood"); cam.shake = Math.max(cam.shake, 2);
      return;
    }
    if (id === T.LOG || id === T.EBON_LOG || id === T.JUNGLE_LOG) {
      // fell the whole trunk above, pop the nearby leaves
      let topY = ty;
      for (let y = ty; y >= Math.max(1, ty - 11); y--) {
        const lid = HW.getTile(world, tx, y); if (lid === T.LOG || lid === T.EBON_LOG || lid === T.JUNGLE_LOG) { setWorldTile(tx, y, T.AIR, true); topY = y; spawnDrop("wood", 1, tx * TILE + 8, y * TILE + 8); }
      }
      // the whole canopy goes with the trunk (no floating leaves left behind)
      for (let y = topY - 7; y <= topY + 4; y++) for (let x = tx - 6; x <= tx + 6; x++) {
        const lfid = HW.getTile(world, x, y); if (lfid === T.LEAF || lfid === T.EBON_LEAF) {
          const dx = x - tx, dy = y - (topY - 1);
          if (dx * dx + dy * dy * 0.9 <= 34) {
            setWorldTile(x, y, T.AIR, true);
            if (Math.random() < 0.5) burst(x * TILE + 8, y * TILE + 8, 2, lfid === T.EBON_LEAF ? ["#5a3f8e", "#8a63c4", "#2d2248"] : ["#3d9551", "#8cdc78", "#2b7443"], { speed: 55, life: 0.5, size: 2.1, grav: 150 });
          }
        }
      }
      burst(wx, topY * TILE + 8, 12, cols, { speed: 130, life: 0.55, size: 2.6, grav: 360 });
      AU.sfx("break_wood"); cam.shake = Math.max(cam.shake, 3);
      return;
    }
    setWorldTile(tx, ty, T.AIR, true);
    if (id === T.WIRE || id === T.LEVER || id === T.LAMP_OFF || id === T.LAMP_ON || id === T.SPIKE_OFF || id === T.SPIKE_ON || id === T.DART_OFF || id === T.DART_ON || id === T.TIMER_RELAY || id === T.PLATE) { unregisterDevice(tx, ty, id); recomputeWiring(false); }
    if (id === T.BLIGHT_ORB) {
      S.stats.orbs = (S.stats.orbs || 0) + 1;
      AU.sfx("orb"); cam.shake = Math.max(cam.shake, 6);
      burst(wx, wy, 22, ["#c08cff", "#8c56d6", "#f0dcff"], { speed: 140, life: 0.7, size: 2.8, grav: -20, glow: true });
      computeLightNow();
      if (!S.flags.wormDead && !S.boss && S.stats.orbs >= 3) { showToast("The third Blight Orb shatters — Blightcoil rises!", "bad"); spawnBoss("blightcoil", {}); }
      else if (!S.flags.wormDead) showToast("Blight Orb broken (" + Math.min(3, S.stats.orbs) + "/3). Something stirs below.", "gold");
      savePending = true;
      return;
    }
    dropLootForTile(id, wx, wy, def);
    if (byPlayer && (id === T.COPPER || id === T.IRON || id === T.GOLD || id === T.CRYSTAL)) S.stats.oreMined++;
    S.stats.blocksMined = (S.stats.blocksMined || 0) + 1;
    burst(wx, wy, 10, cols, { speed: 115, life: 0.5, size: 2.6, grav: 360, jit: 4 });
    AU.sfx("break_" + (def.sound === "plant" ? "plant" : def.sound === "stone" ? "stone" : def.sound === "wood" ? "wood" : "dirt"));
    cam.shake = Math.max(cam.shake, 2);
  }
  function tileBurstColors(id) {
    if (id === T.GRASS) return ["#5faa56", "#744f33", "#8fd077"];
    if (id === T.DIRT || id === T.SAND) return id === T.SAND ? ["#e2c987", "#b99b5c", "#f0dda8"] : ["#6f4c31", "#8f6743", "#543821"];
    if (id === T.LOG || id === T.PLANK || id === T.WORKBENCH) return ["#b4854c", "#7b552d", "#d7a96b"];
    if (id === T.LEAF || id === T.HERB || id === T.SHROOM) return ["#3d9551", "#8cdc78", "#2b7443"];
    if (id === T.COPPER) return ["#de8846", "#ffc078", "#8a8f93"];
    if (id === T.IRON) return ["#cbbaa5", "#f3e6d2", "#878b8e"];
    if (id === T.GOLD) return ["#efbc2d", "#ffe785", "#8a8f93"];
    if (id === T.CRYSTAL) return ["#7ce0f7", "#d9fcff", "#48a8c9"];
    if (id === T.BRICK) return ["#b46750", "#d88f71", "#6a3a30"];
    if (id === T.TORCH || id === T.LANTERN) return ["#ffcf5c", "#ff9d38", "#8b5c34"];
    if (id === T.BOG) return ["#8fc0a8", "#4a7a6a"];
    if (id === T.WATER) return ["#8fdcf3", "#4aa7d8"];
    if (id === T.BLIGHT || id === T.BLIGHTSTONE) return ["#523c62", "#8a4fd0", "#2a2033"];
    if (id === T.CHEST || id === T.CHEST_OPEN) return ["#b9824a", "#e0b04a", "#5c3a1e"];
    if (id === T.SNOW || id === T.ICE) return ["#eef7ff", "#b6cfe2", "#8ec8e6"];
    if (id === T.ASH || id === T.HELLSTONE) return ["#625d5e", "#ff7a2a", "#353234"];
    if (id === T.JUNGLE_GRASS || id === T.MUD) return ["#4f3a26", "#3f8a48", "#634a30"];
    return ["#7c848c", "#a9b1b8", "#4f565e"];
  }
  function mineParticleColor(id) {
    const cols = tileBurstColors(id); return cols;
  }
  function updateMining(dt) {
    if (!P) return;
    P.mining = false;
    mining.denyT = Math.max(0, mining.denyT - dt);
    if (!isPlaying() || P.dead || !mouse.lmb) { mining.active = false; mining.progress = 0; if (!mouse.lmb) mining.tx = -1; return; }
    const c = cursorTile(), idAt = HW.getTile(world, c.tx, c.ty), def = TILES[idAt];
    const reach = inReach(c.tx, c.ty);
    const it = selItem();
    const isWeapon = !!(it && it.weapon);
    const isTool = !!(it && it.tool);
    const enemyNear = nearEnemyAt(mouse.wx, mouse.wy, 24);
    let wantMine = false, denied = false, needMsg = "";
    if (idAt !== T.AIR && def.hardness > 0 && def.hardness !== Infinity && reach && !isWeapon) {
      const tier = isTool ? it.tier : 0;
      if (enemyNear && !isTool) wantMine = false;
      else if (def.tier <= tier) wantMine = true;
      else { denied = true; needMsg = def.tier >= 3 ? "Need an Iron Pickaxe" : def.tier === 2 ? "Need a Copper Pickaxe" : "Need a pickaxe"; }
    }
    if (wantMine) {
      if (mining.tx !== c.tx || mining.ty !== c.ty) { mining.tx = c.tx; mining.ty = c.ty; mining.progress = 0; mining.soundT = 0; mining.sparkT = 0; }
      mining.active = true; P.mining = true;
      const power = isTool ? it.speed : 0.56;
      mining.progress += (dt * power) / def.hardness;
      mining.soundT -= dt; mining.sparkT -= dt;
      if (mining.soundT <= 0) {
        mining.soundT = 0.22; AU.sfx("mine_" + (def.sound || "dirt"), { vol: 0.8 });
      }
      if (mining.sparkT <= 0) {
        mining.sparkT = 0.085;
        burst(c.tx * TILE + 8, c.ty * TILE + 8, 1, mineParticleColor(idAt), { speed: 55, life: 0.34, size: 1.9, grav: 420, angle: -Math.PI / 2, spread: 1.4 });
      }
      if (mining.progress >= 1) {
        const bt = c.tx, by = c.ty;
        mining.progress = 0; mining.tx = -1; mining.ty = -1; mining.active = false; P.mining = false;
        breakTile(bt, by, true);
        P.attackCd = Math.min(P.attackCd, 0.12);
      }
    } else {
      mining.active = false; mining.progress = 0;
      if (denied) {
        if (mining.denyT <= 0 && needMsg) { showToast(needMsg, "bad"); mining.denyT = 1.4; AU.sfx("deny"); }
        S.deniedMsg = needMsg; S.denyTile = { tx: c.tx, ty: c.ty, t: 0.2 };
      } else if (P.attackCd <= 0) doPrimaryAction();
    }
  }
  function tileOverlapsPlayer(tx, ty) {
    const px0 = P.x - P.w / 2, px1 = P.x + P.w / 2, py0 = P.y - P.h, py1 = P.y;
    return px1 > tx * TILE + 1 && px0 < (tx + 1) * TILE - 1 && py1 > ty * TILE + 1 && py0 < (ty + 1) * TILE - 1;
  }
  function tileOverlapsEnemy(tx, ty) {
    const x0 = tx * TILE, x1 = x0 + TILE, y0 = ty * TILE, y1 = y0 + TILE;
    for (const e of enemies) { if (e.dead || e.type === "mossback") continue; if (e.x + e.w / 2 > x0 && e.x - e.w / 2 < x1 && e.y > y0 && e.y - e.h < y1) return true; }
    if (S.boss && !S.boss.dead) { const B = S.boss; if (B.x + B.w / 2 > x0 && B.x - B.w / 2 < x1 && B.y > y0 && B.y - B.h < y1) return true; }
    return false;
  }
  function attemptPlace(tx, ty) {
    if (!isPlaying() || P.dead) return false;
    const it = selItem(); if (!it || it.place == null) return false;
    const id = it.place, def = TILES[id];
    if (itemCount(selId()) <= 0) return false;
    if (tx === 0 || ty <= 0 || tx >= W - 1 || ty >= H - 1) return false;
    if (!inReach(tx, ty)) return false;
    const cur = HW.getTile(world, tx, ty);
    if (cur !== T.AIR && cur !== T.WATER) return false;
    if (tileOverlapsPlayer(tx, ty) || tileOverlapsEnemy(tx, ty)) { flashTileDeny(tx, ty, "Too close"); return false; }
    const up = HW.getTile(world, tx, ty - 1), dn = HW.getTile(world, tx, ty + 1), lf = HW.getTile(world, tx - 1, ty), rt = HW.getTile(world, tx + 1, ty);
    const solidAt = (tid) => TILES[tid] && TILES[tid].solid;
    if (def.needsSupport) {
      if (!(solidAt(up) || solidAt(dn) || solidAt(lf) || solidAt(rt))) { flashTileDeny(tx, ty, "Needs a wall or floor beside it"); return false; }
    } else if (def.needsGround) {
      if (!solidAt(dn)) { flashTileDeny(tx, ty, def.name + " needs firm ground below"); return false; }
    } else if (id === T.DOOR || id === T.CHAIR) {
      if (up === T.AIR && dn === T.AIR && lf === T.AIR && rt === T.AIR) { flashTileDeny(tx, ty, "Needs a neighbour"); return false; }
    } else {
      if (!(up || dn || lf || rt) || (!solidAt(dn) && !solidAt(lf) && !solidAt(rt) && !solidAt(up) && !(up || dn || lf || rt))) { flashTileDeny(tx, ty, "Needs a neighbour"); return false; }
      // at least one neighbour must be non-air; placing in mid-air far from blocks rejected
      if (up === T.AIR && dn === T.AIR && lf === T.AIR && rt === T.AIR) { flashTileDeny(tx, ty, "Needs a neighbour"); return false; }
    }
    setWorldTile(tx, ty, id, true);
    registerDevice(tx, ty, id);
    if (id === T.WIRE || id === T.LEVER || id === T.TIMER_RELAY || id === T.PLATE) recomputeWiring(false);
    consume(selId(), 1);
    S.stats.blocksPlaced = (S.stats.blocksPlaced || 0) + 1;
    burst(tx * TILE + 8, ty * TILE + 6, 6, tileBurstColors(id), { speed: 60, life: 0.32, size: 2.0, grav: 220, angle: -Math.PI / 2, spread: 1.4 });
    AU.sfx("place");
    mining.progress = 0; mining.tx = -1;
    if (isPlaying()) { renderHotbar(); showItemName(); }
    savePending = true;
    return true;
  }
  function flashTileDeny(tx, ty, msg) {
    S.deniedMsg = msg; S.denyTile = { tx: tx, ty: ty, t: 0.3 };
    if (mining.denyT <= 0) { mining.denyT = 1.0; AU.sfx("deny"); showToast(msg, "bad"); }
  }
  function denyMsg(msg) { if (mining.denyT <= 0) { showToast(msg, "bad"); mining.denyT = 1.1; AU.sfx("deny"); } return false; }
  function useSelected() {
    const id = selId(), it = selItem();
    if (!it || itemCount(id) <= 0) return false;
    if (it.rod) return fishUse(it);
    if (it.summonStaff) return castSummon(it);
    if (it.sentryRod) return castSentry(it);
    if (it.crate) return openCrate();
    if (it.fillBottle) return fillBottle();
    if (it.eventItem === "invasion") return useRaiderHorn();
    if (it.eventItem === "emberfall") return useEmberHorn();
    if (it.kind === "bow") return shootBow();
    if (it.kind === "staff") return castStaff();
    if (it.summon) return trySummon(it.summon);
    if (it.manaRestore) {
      const m = maxManaOf(); if (P.mana >= m) return denyMsg("Mana is already full");
      P.mana = Math.min(m, P.mana + it.manaRestore); consume(id, 1); AU.sfx("magic");
      burst(P.x, P.y - 14, 14, ["#7cc4ff", "#b6e0ff", "#ffffff"], { speed: 70, up: 55, life: 0.7, size: 2.4, grav: -70, glow: true });
      addNumber(P.x, P.y - 32, "+" + it.manaRestore + " mana", "#9cd2ff");
      if (isPlaying()) { renderHotbar(); showItemName(); }
      savePending = true; return true;
    }
    if (it.lifeUp) {
      consume(id, 1); P.maxHp = Math.min(400, P.maxHp + it.lifeUp); P.hp = Math.min(maxHpOf(), P.hp + it.lifeUp); AU.sfx("takeHeart");
      burst(P.x, P.y - 14, 20, ["#ff8a8a", "#ffd0c8", "#ffe39a"], { speed: 90, up: 60, life: 0.9, size: 2.6, grav: -60, glow: true });
      showToast("Maximum health raised to " + maxHpOf() + "!", "gold");
      if (isPlaying()) { renderHotbar(); showItemName(); }
      savePending = true; return true;
    }
    if (it.manaUp) {
      consume(id, 1); P.maxMana = Math.min(300, P.maxMana + it.manaUp); P.mana = Math.min(maxManaOf(), P.mana + it.manaUp); AU.sfx("takeHeart");
      burst(P.x, P.y - 14, 20, ["#7cc4ff", "#b6e0ff", "#ffffff"], { speed: 90, up: 60, life: 0.9, size: 2.6, grav: -60, glow: true });
      showToast("Maximum mana raised to " + maxManaOf() + "!", "gold");
      if (isPlaying()) { renderHotbar(); showItemName(); }
      savePending = true; return true;
    }
    if (it.buff) {
      consume(id, 1); P.buffs[it.buff.id] = Math.max(P.buffs[it.buff.id] || 0, it.buff.dur); AU.sfx("heal");
      burst(P.x, P.y - 14, 14, ["#ffd978", "#9fe38d", "#c8b0ff"], { speed: 70, up: 55, life: 0.7, size: 2.4, grav: -70, glow: true });
      showToast(it.name + " · " + it.short, "gold");
      if (isPlaying()) { renderHotbar(); showItemName(); }
      savePending = true; return true;
    }
    if (it.heal) {
      const mhp = maxHpOf();
      if (P.hp >= mhp) return denyMsg("Already at full health");
      const before = P.hp; P.hp = Math.min(mhp, P.hp + it.heal); if (it.manaRestore) P.mana = Math.min(maxManaOf(), P.mana + it.manaRestore); consume(id, 1);
      AU.sfx("heal"); burst(P.x, P.y - 14, 14, ["#9fe38d", "#d6ffc2", "#ffe39a"], { speed: 70, up: 55, life: 0.7, size: 2.4, grav: -70, glow: true });
      addNumber(P.x, P.y - 32, "+" + Math.round(P.hp - before), "#9fe38d");
      if (isPlaying()) { renderHotbar(); showItemName(); }
      savePending = true; return true;
    }
    return false;
  }
  function useHealSelected() { return useSelected(); }
  function doPrimaryAction() {
    const it = selItem();
    if (it && it.kind === "bow" && itemCount(selId()) > 0) { shootBow(); return; }
    if (it && it.kind === "staff" && itemCount(selId()) > 0) { castStaff(); return; }
    doSwing();
  }
  function aimAngle() {
    const cy = P.y - 12;
    let aim = Math.atan2(mouse.wy - cy, mouse.wx - P.x);
    if (!isFinite(aim) || Math.hypot(mouse.wx - P.x, mouse.wy - cy) < 12) aim = P.facing > 0 ? 0 : Math.PI;
    return aim;
  }
  function shootBow() {
    if (!isPlaying() || P.dead || P.attackCd > 0) return false;
    const id = selId(), it = selItem(); if (!it || it.kind !== "bow") return false;
    if (itemCount("arrow") <= 0) return denyMsg("Out of arrows — craft some at a Workbench");
    consume("arrow", 1);
    const aim = aimAngle(), cx = Math.cos(aim), cyy = Math.sin(aim);
    P.facing = cx >= 0 ? 1 : -1; P.attackT = 0.24; P.attackCd = 0.44 * (P.buffs.haste > 0 ? 0.8 : 1); P.swingAim = aim; P.swingDir = P.facing;
    const dmg = Math.max(1, Math.round(it.weapon * damageMul() * (hasAcc("quiver") ? 1.25 : 1)));
    projectiles.push({ type: "arrow", friendly: true, x: P.x + cx * 12, y: P.y - 13 + cyy * 8, vx: cx * 520, vy: cyy * 520 - 26, dmg: dmg, life: 1.7, grav: 380, tip: it.c2, trail: it.c1 });
    AU.sfx("bow"); S.hitstop = Math.max(S.hitstop, 0.012);
    if (isPlaying()) showItemName();
    return true;
  }
  function castStaff() {
    if (!isPlaying() || P.dead || P.attackCd > 0) return false;
    const id = selId(), it = selItem(); if (!it || it.kind !== "staff") return false;
    const cost = it.mana || 6;
    if (P.mana < cost) return denyMsg("Not enough mana — drink a Mana Tonic or wait");
    P.mana -= cost;
    const aim = aimAngle(), cx = Math.cos(aim), cyy = Math.sin(aim);
    P.facing = cx >= 0 ? 1 : -1; P.attackT = 0.24; P.attackCd = 0.46 * (P.buffs.haste > 0 ? 0.8 : 1); P.swingAim = aim; P.swingDir = P.facing;
    const elem = it.elem || "ember";
    const col = elem === "ember" ? "#ffb544" : elem === "frost" ? "#9ad8ff" : elem === "amber" ? "#ffd05a" : elem === "mire" ? "#b8e08a" : elem === "cinder" ? "#ff9a4a" : elem === "aether" ? "#8fe0ff" : "#fff6c0";
    const sp = elem === "amber" ? 380 : 520;
    const dmg = Math.max(1, Math.round(it.weapon * damageMul()));
    projectiles.push({ type: "bolt", friendly: true, x: P.x + cx * 14, y: P.y - 13 + cyy * 8, vx: cx * sp, vy: cyy * sp, dmg: dmg, life: 1.5, grav: 0, col: col, r: elem === "amber" ? 8 : 5.4, aoe: elem === "amber" ? 54 : elem === "cinder" ? 38 : 0, pierce: elem === "lumen" ? 2 : elem === "frost" ? 1 : 0, hitList: [] });
    AU.sfx("magic"); burst(P.x + cx * 16, P.y - 13 + cyy * 10, 6, [col, "#ffffff"], { speed: 90, life: 0.3, size: 2.2, glow: true, angle: aim, spread: 0.7 });
    if (isPlaying()) showItemName();
    return true;
  }
  function fireHook() {
    if (!isPlaying() || P.dead) return false;
    if (!hasAcc("hook")) return denyMsg("Equip a Root Hook trinket first");
    if (P.hookT > 0) return false;
    const cy = P.y - 12, aim = aimAngle(), cx = Math.cos(aim), sy = Math.sin(aim);
    const maxD = (hasHook2() ? 17 : 11) * TILE; let hitX = 0, hitY = 0, found = false;
    for (let d = 10; d <= maxD; d += 5) {
      const x = P.x + cx * d, y = cy + sy * d, id = HW.getTile(world, Math.floor(x / TILE), Math.floor(y / TILE));
      if (TILES[id] && TILES[id].solid && id !== T.THORN) { hitX = x - cx * 6; hitY = y - sy * 6; found = true; break; }
    }
    if (found) { P.hookX = hitX; P.hookY = hitY; P.hookT = hasHook2() ? 0.36 : 0.30; } else { P.hookX = P.x + cx * maxD; P.hookY = cy + sy * maxD; P.hookT = 0.18; }
    P.facing = cx >= 0 ? 1 : -1; AU.sfx("bow"); return found;
  }
  function nearLava() {
    if (!P || !world) return false;
    const px = Math.floor(P.x / TILE), py = Math.floor((P.y - 8) / TILE);
    for (let dy = -5; dy <= 5; dy++) for (let dx = -5; dx <= 5; dx++) if (HW.getTile(world, px + dx, py + dy) === T.LAVA) return true;
    return false;
  }
  function trySummon(kind) {
    if (!isPlaying() || P.dead) return false;
    if (S.boss && !S.boss.dead) return denyMsg("A boss is already awake");
    const bossKey = kind === "ironworm" ? "ironcoil" : kind;
    const def = BOSSES[bossKey]; if (!def) return false;
    const region = HC.regionAt(world, P.x, P.y - 8);
    const night = HArt.palette(S.tod).night > 0.3;
    const hard = !!S.flags.hardmode;
    if (kind === "matriarch") { if (!night) return denyMsg("The Gloom Lens is dormant by day — use it at night"); }
    else if (kind === "blightcoil") { if (region !== "blight") return denyMsg("Take the Blight Lure into the Blight"); }
    else if (kind === "maw") { if (!nearLava()) return denyMsg("Use the Guiding Effigy beside lava in the Underworld"); }
    else if (kind === "twin") { if (!hard) return denyMsg("Only hardmode wakes the Twin Watchers"); if (!night) return denyMsg("Use the Twin Lens at night"); }
    else if (kind === "prime") { if (!hard) return denyMsg("Only hardmode wakes the Prime Skull"); if (region !== "dungeon") return denyMsg("Use the Prime Idol inside the dungeon"); }
    else if (kind === "ironworm") { if (!hard) return denyMsg("Only hardmode wakes Ironcoil"); if (region !== "blight") return denyMsg("Use the Iron Lure inside the Blight"); }
    else if (kind === "golem") { if (!hard) return denyMsg("Only hardmode wakes the Colossus"); if (region !== "temple") return denyMsg("Use the Colossus Idol inside the jungle temple"); }
    const selNow = selId();
    if (selNow && ITEMS[selNow] && ITEMS[selNow].summon === kind && itemCount(selNow) > 0) consume(selNow, 1);
    else { const other = Object.keys(ITEMS).find(function (k) { return ITEMS[k].summon === kind && itemCount(k) > 0; }); if (other) consume(other, 1); }
    AU.sfx("summon"); cam.shake = Math.max(cam.shake, 8);
    burst(P.x, P.y - 20, 22, ["#c08cff", "#ffd06a", "#ffffff"], { speed: 130, life: 0.7, size: 2.8, grav: -20, glow: true });
    spawnBoss(bossKey, {});
    if (isPlaying()) { renderHotbar(); showItemName(); }
    return true;
  }
  function onPrimaryDown() {
    if (!isPlaying()) return;
    AU.unlock();
    mouse.lmb = true;
    const c = cursorTile(), idAt = HW.getTile(world, c.tx, c.ty), it = selItem();
    if (P.attackCd <= 0 && ((it && (it.weapon || it.kind)) || nearEnemyAt(mouse.wx, mouse.wy, 24))) {
      if (!(it && it.tool && inReach(c.tx, c.ty) && idAt !== T.AIR && !(it.weapon))) doPrimaryAction();
    }
  }
  function onSecondaryDown() {
    if (!isPlaying()) return;
    AU.unlock();
    const it = selItem();
    if (it) {
      if (it.place != null) { const c = cursorTile(); attemptPlace(c.tx, c.ty); return; }
      if (it.summon || it.kind === "bow" || it.kind === "staff" || it.heal || it.manaRestore || it.buff || it.lifeUp || it.manaUp || it.rod || it.summonStaff || it.sentryRod || it.crate || it.fillBottle || it.eventItem === "invasion" || it.eventItem === "emberfall") { useSelected(); return; }
    }
    const inter = currentInteraction();
    if (inter) { if (inter.kind === "npc") openNpc(inter.npc); else if (inter.kind === "chest") openChest(inter.tx, inter.ty); else if (inter.kind === "heart") takeHeart(); else if (inter.kind === "lever") toggleLever(inter.tx, inter.ty); }
  }
  function nearHeart() { return !S.flags.heartTaken && Math.hypot(P.x - world.heart.x, P.y - 12 - world.heart.y) < 46; }
  function takeHeart() {
    if (!isPlaying() || S.flags.heartTaken) return false;
    if (!S.flags.hardmode && !S.forceFinalBoss) return denyMsg("The Rootheart sleeps. The grove must fall into hardmode first.");
    if (S.boss && !S.boss.dead) return denyMsg("A boss is already awake");
    setFlag("heartTaken");
    AU.sfx("takeHeart"); cam.shake = Math.max(cam.shake, 9);
    burst(world.heart.x, world.heart.y, 26, ["#ffcb6b", "#ff8a6b", "#fff0b8", "#ff6f61"], { speed: 150, life: 0.9, size: 3.0, grav: -35, glow: true });
    showToast("The Sunken Rootheart wakes something below...", "bad");
    S.lightDirty = true;
    spawnBoss("warden", {});
    savePending = true;
    return true;
  }
  function interactOrUse() {
    if (!isPlaying()) return;
    const inter = currentInteraction();
    if (inter) {
      if (inter.kind === "npc") { openNpc(inter.npc); return; }
      if (inter.kind === "chest") { openChest(inter.tx, inter.ty); return; }
      if (inter.kind === "heart") { takeHeart(); return; }
      if (inter.kind === "heartDormant") { denyMsg("The Rootheart sleeps. The grove must fall into hardmode first."); return; }
      if (inter.kind === "rest") { restAtCamp(); return; }
      if (inter.kind === "lever") { toggleLever(inter.tx, inter.ty); return; }
      if (inter.kind === "use") { useSelected(); return; }
    }
    openInventory();
  }
  function restAtCamp() {
    if (!isPlaying() || P.dead) return false;
    if (S.boss && !S.boss.dead) { if (mining.denyT <= 0) { showToast("Not while the Warden wakes", "bad"); mining.denyT = 1.2; AU.sfx("deny"); } return false; }
    if (D.fade) D.fade.classList.add("on");
    AU.sfx("rest");
    S.resting = true;
    setTimeout(function () {
      S.resting = false;
      if (!P || !world) return;
      if (S.tod > 0.31) S.day++;
      S.tod = 0.30; S.playTime += 0;
      P.hp = P.maxHp; P.iframes = 1.2; P.hurtT = 0; P.vx = 0; P.vy = 0; P.x = world.spawn.x; P.y = world.spawn.y; P.onGround = true; P.inWater = false;
      enemies = []; projectiles = []; drops = [];
      spawnInitialEntities();
      cam.x = P.x + 24; cam.y = P.y - 46; cam.shake = 0; cam.jx = 0; cam.jy = 0;
      resetMining(); resetCombo(); computeLightNow(); S.lastScene = "__"; applyScene(true);
      if (D.fade) D.fade.classList.remove("on");
      showToast("You rest by the fire. Dawn breaks — Day " + S.day + ".", "gold");
      savePending = true;
    }, 360);
    return true;
  }

  /* ---------------------------------------------------------------- minions, sentries and whips */
  const MINION_DEFS = {
    thornling: { name: "Thornling", dmg: 11, range: 190, atkCd: 0.62, col: "#8cdc78" },
    wisp: { name: "Ember Wisp", dmg: 16, range: 250, atkCd: 1.05, col: "#ffb544", ranged: true },
    sentinel: { name: "Grove Sentinel", dmg: 30, range: 210, atkCd: 0.5, col: "#fff3b0" }
  };
  const SENTRY_DEFS = {
    spore: { name: "Spore Turret", dmg: 14, range: 250, cd: 0.85, life: 26, col: "#9fe08a", pierce: 0 },
    lumen: { name: "Lumen Turret", dmg: 26, range: 290, cd: 0.7, life: 30, col: "#fff0a8", pierce: 1 }
  };
  function minionCap() { return 1 + (hasAcc("summoner") ? 1 : 0) + (S.flags.hardmode ? 1 : 0); }
  function foeInRange(x, y, range) {
    let best = null, bd = range * range;
    for (const e of enemies) {
      if (e.dead || e.invuln || e.type === "mossback") continue;
      const ex = e.x, ey = e.y - e.h * 0.5, d = (ex - x) * (ex - x) + (ey - y) * (ey - y);
      if (d < bd) { bd = d; best = { e: e, x: ex, y: ey, lash: e.lash > 0 }; }
    }
    if (S.boss && !S.boss.dead) {
      const B = S.boss;
      const pts = B.kind === "worm" && B.segs ? B.segs : [{ x: B.x, y: B.y - (B.kind === "golem" || B.kind === "warden" || B.kind === "cinderhorn" ? 48 : B.kind === "widow" ? 24 : 0) }];
      for (const pt of pts) { const d = (pt.x - x) * (pt.x - x) + (pt.y - y) * (pt.y - y); if (d < bd) { bd = d; best = { boss: true, pt: pt, x: pt.x, y: pt.y, lash: B.lash > 0 }; } }
    }
    return best;
  }
  function damageFoe(foe, dmg, aim) {
    if (!foe) return;
    if (foe.boss) hitBoss(dmg, false, aim || 0, foe.pt);
    else { const idx = enemies.indexOf(foe.e); if (idx >= 0) hitEnemy(idx, foe.e, dmg, false, aim || 0); }
  }
  function summonMinion(kind, dmg) {
    const def = MINION_DEFS[kind]; if (!def) return false;
    while (S.minions.length >= minionCap()) {
      const old = S.minions.shift();
      burst(old.x, old.y - 10, 10, ["#c8f6c0", "#ffffff"], { speed: 70, life: 0.4, size: 2.2, grav: -30, glow: true });
    }
    const m = { kind: kind, dmg: dmg || def.dmg, x: P.x - P.facing * 22, y: P.y - 26, facing: P.facing, phase: rand(0, TAU), atkCd: 0.25, lunge: 0 };
    S.minions.push(m);
    burst(m.x, m.y - 8, 14, [def.col, "#ffffff", "#fff3c4"], { speed: 90, up: 40, life: 0.55, size: 2.4, grav: -40, glow: true });
    addNumber(m.x, m.y - 26, def.name, def.col);
    savePending = true;
    return true;
  }
  function castSummon(it) {
    if (!isPlaying() || P.dead || P.attackCd > 0) return false;
    const cost = it.mana || 10;
    if (P.mana < cost) return denyMsg("Not enough mana — drink a Mana Tonic or wait");
    P.mana -= cost; P.attackCd = 0.5 * (P.buffs.haste > 0 ? 0.8 : 1); P.attackT = 0.24; P.swingAim = aimAngle(); P.swingDir = P.facing;
    AU.sfx("summon");
    summonMinion(it.summonStaff, it.dmg || 10);
    if (isPlaying()) showItemName();
    return true;
  }
  function castSentry(it) {
    if (!isPlaying() || P.dead || P.attackCd > 0) return false;
    const def = SENTRY_DEFS[it.sentryRod]; if (!def) return false;
    const cost = it.mana || 12;
    if (P.mana < cost) return denyMsg("Not enough mana — drink a Mana Tonic or wait");
    let c = cursorTile();
    if (!inReach(c.tx, c.ty) || HW.getTile(world, c.tx, c.ty) !== T.AIR) {
      c = { tx: Math.floor(P.x / TILE) + P.facing * 2, ty: Math.floor((P.y - 6) / TILE) };
      if (HW.getTile(world, c.tx, c.ty) !== T.AIR) c = { tx: Math.floor(P.x / TILE), ty: Math.floor((P.y - 26) / TILE) };
      if (HW.getTile(world, c.tx, c.ty) !== T.AIR) return denyMsg("Stand where there is open space for a turret");
    }
    while (S.sentries.length >= 2) { const old = S.sentries.shift(); burst(old.x, old.y - 10, 10, [def.col, "#ffffff"], { speed: 70, life: 0.4, size: 2.2, grav: -30, glow: true }); }
    P.mana -= cost; P.attackCd = 0.55 * (P.buffs.haste > 0 ? 0.8 : 1); P.attackT = 0.24; P.swingAim = aimAngle(); P.swingDir = P.facing;
    const s = { kind: it.sentryRod, dmg: it.dmg || def.dmg, x: c.tx * TILE + 8, y: (c.ty + 1) * TILE, face: c.tx * TILE + 8 >= P.x ? 1 : -1, phase: rand(0, TAU), cd: 0.3, life: def.life, t: 0 };
    S.sentries.push(s);
    burst(s.x, s.y - 12, 14, [def.col, "#ffffff"], { speed: 90, up: 40, life: 0.55, size: 2.4, grav: -40, glow: true });
    addNumber(s.x, s.y - 34, def.name, def.col);
    AU.sfx("summon"); if (isPlaying()) showItemName(); savePending = true; return true;
  }
  function updateMinions(dt) {
    for (let i = S.minions.length - 1; i >= 0; i--) {
      const m = S.minions[i], def = MINION_DEFS[m.kind] || MINION_DEFS.thornling;
      if (m.atkCd > 0) m.atkCd -= dt; if (m.lunge > 0) m.lunge -= dt;
      if (!P) { S.minions.splice(i, 1); continue; }
      const near = foeInRange(P.x, P.y - 14, def.range);
      let tx, ty;
      if (near) {
        m.facing = near.x >= m.x ? 1 : -1;
        const side = near.x >= P.x ? 1 : -1;
        tx = near.x - side * (def.ranged ? 92 : 26);
        ty = near.y - (def.ranged ? 14 : 4) + Math.sin(S.animT * 3 + m.phase) * 6;
        const dx = near.x - m.x, dy = near.y - m.y, dist = Math.hypot(dx, dy);
        if (m.atkCd <= 0 && dist < def.range * 0.92) {
          if (def.ranged) {
            const a = Math.atan2(dy, dx);
            projectiles.push({ type: "bolt", friendly: true, x: m.x + Math.cos(a) * 10, y: m.y - 12 + Math.sin(a) * 8, vx: Math.cos(a) * 430, vy: Math.sin(a) * 430, dmg: Math.max(1, Math.round(m.dmg * damageMul() * (near.lash ? 1.25 : 1))), life: 1.6, grav: 0, col: def.col, r: 5, aoe: 0, pierce: 0, hitList: [] });
            m.atkCd = def.atkCd; m.lunge = 0.25; AU.sfx("magic");
          } else {
            m.lunge = 0.22; m.atkCd = def.atkCd;
            damageFoe(near, Math.max(1, Math.round(m.dmg * damageMul() * (near.lash ? 1.25 : 1))), Math.atan2(dy, dx));
            if (S.minions.indexOf(m) < 0) continue;
          }
        }
      } else {
        m.facing = P.facing;
        tx = P.x - P.facing * 34 + Math.sin(S.animT * 1.6 + m.phase) * 10;
        ty = P.y - 28 + Math.sin(S.animT * 3.1 + m.phase) * 5;
      }
      const k = Math.min(1, dt * 6.5);
      m.x += (tx - m.x) * k; m.y += (ty - m.y) * k;
      if (Math.hypot(m.x - P.x, m.y - P.y) > 620) { m.x = tx; m.y = ty; }
    }
  }
  function updateSentries(dt) {
    for (let i = S.sentries.length - 1; i >= 0; i--) {
      const s = S.sentries[i], def = SENTRY_DEFS[s.kind] || SENTRY_DEFS.spore;
      s.t += dt; s.life -= dt; if (s.cd > 0) s.cd -= dt;
      if (s.life <= 0) { burst(s.x, s.y - 14, 10, [def.col, "#ffffff"], { speed: 70, life: 0.4, size: 2.2, grav: -30, glow: true }); S.sentries.splice(i, 1); continue; }
      if (!P) continue;
      const near = foeInRange(s.x, s.y - 16, def.range);
      if (near) {
        s.face = near.x >= s.x ? 1 : -1;
        if (s.cd <= 0) {
          const a = Math.atan2(near.y - (s.y - 16), near.x - s.x);
          projectiles.push({ type: "bolt", friendly: true, x: s.x + Math.cos(a) * 12, y: s.y - 16 + Math.sin(a) * 8, vx: Math.cos(a) * 440, vy: Math.sin(a) * 440, dmg: Math.max(1, Math.round(def.dmg * damageMul() * (near.lash ? 1.25 : 1))), life: 1.4, grav: 0, col: def.col, r: 5.6, aoe: 0, pierce: def.pierce || 0, hitList: [] });
          s.cd = def.cd; AU.sfx("magic");
        }
      }
    }
  }

  /* ---------------------------------------------------------------- fishing */
  function nearWaterTile() {
    if (!P || !world) return false;
    const ptx = Math.floor(P.x / TILE), pty = Math.floor((P.y - 12) / TILE);
    for (let dy = -5; dy <= 5; dy++) for (let dx = -6; dx <= 6; dx++) if (waterTileId(HW.getTile(world, ptx + dx, pty + dy))) return true;
    return false;
  }
  function findFishSpot() {
    if (!P || !world) return null;
    const ptx = Math.floor(P.x / TILE), pty = Math.floor((P.y - 12) / TILE);
    const cx = mouse.wx / TILE, cy = mouse.wy / TILE;
    let best = null, bd = 1e9;
    for (let dy = -8; dy <= 8; dy++) for (let dx = -13; dx <= 13; dx++) {
      const tx = ptx + dx, ty = pty + dy;
      if (!HW.inb(tx, ty) || !waterTileId(HW.getTile(world, tx, ty))) continue;
      const above = HW.getTile(world, tx, ty - 1);
      if (above !== T.AIR && above !== T.TORCH && above !== T.WIRE) continue;
      const wx = tx * TILE + 8, wy = ty * TILE;
      if (Math.hypot(wx - P.x, wy - (P.y - 8)) > 12.5 * TILE) continue;
      const dd = Math.hypot(tx - cx, ty - cy);
      if (dd < bd) { bd = dd; best = { x: wx, y: wy + 2, tx: tx, ty: ty }; }
    }
    return best;
  }
  function fishUse(it) {
    if (!isPlaying() || P.dead) return false;
    if (S.fish) {
      if (S.fish.state === "bite") return catchFish();
      S.fish = null; AU.sfx("click"); showToast("Reeled in."); P.attackT = 0.2; return true;
    }
    if (P.attackCd > 0) return false;
    const spot = findFishSpot();
    if (!spot) return denyMsg("Cast toward water — stand beside a lake or pool");
    const angler = npcHoused("angler") || npcHoused("mirel");
    const wait = rand(1.7, 4.0) * (it.luck ? 0.66 : 1) * (angler ? 0.82 : 1);
    S.fish = { state: "wait", t: 0, wait: wait, biteT: 1.05, x: spot.x, y: spot.y, rod: it.luck ? "lumen" : "reed" };
    P.facing = spot.x >= P.x ? 1 : -1; P.attackT = 0.25; P.attackCd = 0.4; P.swingAim = Math.atan2(spot.y - (P.y - 12), spot.x - P.x); P.swingDir = P.facing;
    AU.sfx("cast");
    burst(spot.x, spot.y + 2, 6, ["#bfefff", "#7ed6f2", "#ffffff"], { speed: 60, life: 0.4, size: 2.0, grav: 80 });
    if (isPlaying()) showItemName();
    return true;
  }
  function updateFishing(dt) {
    const f = S.fish; if (!f) return;
    if (!isPlaying() || !P || P.dead) return;
    if (Math.hypot(f.x - P.x, f.y - (P.y - 8)) > 13.5 * TILE) { S.fish = null; showToast("The line slipped free."); return; }
    f.t += dt;
    const tile = HW.getTile(world, Math.floor(f.x / TILE), Math.floor(f.y / TILE));
    if (!waterTileId(tile)) { S.fish = null; showToast("The water is gone — line reeled in."); return; }
    if (f.state === "wait") {
      if (Math.random() < dt * 2.2) burst(f.x + rand(-4, 4), f.y + 1, 1, ["#cfefff", "#8fd8f5"], { speed: 16, life: 0.5, size: 1.6, grav: 40 });
      if (f.t >= f.wait) {
        f.state = "bite"; f.t = 0; AU.sfx("bite");
        burst(f.x, f.y + 2, 10, ["#bfefff", "#7ed6f2", "#ffffff"], { speed: 85, angle: -Math.PI / 2, spread: 1.2, life: 0.5, size: 2.2, grav: 200 });
        addNumber(f.x, f.y - 18, "!", "#ffe27a"); showToast("A bite! Use again to reel it in!");
      }
    } else if (f.state === "bite") {
      if (Math.random() < dt * 8) burst(f.x + rand(-5, 5), f.y + 1, 1, ["#bfefff", "#ffffff"], { speed: 30, life: 0.35, size: 1.8, grav: 80 });
      if (f.t >= f.biteT) { S.fish = null; showToast("It got away…"); }
    }
  }
  function rollCatch(luck, angler, region) {
    const table = [["junk_boot", 8], ["junk_weed", 10], ["fish_riverfin", 34], ["fish_duskpike", 19], ["fish_mudjaw", 10], ["fish_glowfin", 9], ["crate_fish", 7 + luck * 4], ["fish_star", 2 + luck * 2], ["scale_ancient", 1 + luck * 1.5]];
    if (region === "moor") table.push(["fish_moorfin", 28], ["fish_pearlscale", 8 + luck * 5]);
    else if (region === "cinderwaste") table.push(["fish_embercarp", 24], ["fish_cinderfin", 10 + luck * 5]);
    let total = 0; for (const t of table) total += t[1] * (angler && t[0] !== "junk_boot" ? 1.1 : 1);
    let r = Math.random() * total;
    for (const t of table) { r -= t[1] * (angler && t[0] !== "junk_boot" ? 1.1 : 1); if (r <= 0) return t[0]; }
    return "fish_riverfin";
  }
  function catchFish() {
    const f = S.fish; if (!f || f.state !== "bite") return false;
    const id = rollCatch(f.rod === "lumen" ? 1 : 0, npcHoused("angler") || npcHoused("mirel"), HC.regionAt(world, P.x, P.y - 8));
    S.fish = null; P.attackT = 0.26; P.attackCd = 0.3;
    addItem(id, 1, false);
    S.stats.fish = (S.stats.fish || 0) + 1; S.anglerN = (S.anglerN || 0) + 1;
    if (id === "junk_boot" || id === "junk_weed") showToast("Fished up " + ITEMS[id].name + ".", "");
    else showToast("Caught " + ITEMS[id].name + "!", "gold");
    addNumber(P.x, P.y - 34, ITEMS[id].name, "#9fe0ff");
    burst(P.x + P.facing * 16, P.y - 20, 10, ["#bfefff", "#7ed6f2", "#ffffff"], { speed: 80, up: 50, life: 0.55, size: 2.2, grav: -30, glow: true });
    AU.sfx("catch"); savePending = true;
    if (isPlaying()) { renderHotbar(); showItemName(); }
    return true;
  }
  function openCrate() {
    if (!isPlaying() || P.dead || itemCount("crate_fish") <= 0) return false;
    consume("crate_fish", 1);
    const coins = 6 + Math.floor(Math.random() * 10), r = Math.random();
    S.coins += coins;
    let extra = "";
    if (r < 0.3) { addItem("herb", 2, true); extra = ", Glowherb ×2"; }
    else if (r < 0.5) { addItem("arrow", 10, true); extra = ", Barbed Arrow ×10"; }
    else if (r < 0.68) { addItem("crystal", 1, true); extra = ", Glow Crystal ×1"; }
    else if (r < 0.84) { addItem("bottle", 2, true); extra = ", Glass Bottle ×2"; }
    else { addItem("potion_heal2", 1, true); extra = ", Greater Salve ×1"; }
    AU.sfx("chest"); showToast("Sunken Crate: " + coins + " coin" + extra, "gold");
    burst(P.x, P.y - 20, 14, ["#ffe27a", "#d0a860", "#fff3c4"], { speed: 90, up: 50, life: 0.6, size: 2.4, grav: -20, glow: true });
    savePending = true; if (isPlaying()) { renderHotbar(); showItemName(); }
    return true;
  }
  function fillBottle() {
    if (!nearWaterTile()) return denyMsg("Stand beside water to fill a bottle");
    if (itemCount("bottle") <= 0) return false;
    consume("bottle", 1); addItem("water_bottle", 1, false);
    AU.sfx("splash"); showToast("Filled a bottle with Spring Water.", "gold");
    burst(P.x, P.y - 16, 8, ["#bfefff", "#7ed6f2"], { speed: 60, up: 40, life: 0.45, size: 2.0, grav: 60 });
    savePending = true; if (isPlaying()) { renderHotbar(); showItemName(); }
    return true;
  }

  /* ---------------------------------------------------------------- mechanisms: wire, levers, lamps, spikes */
  function tileKey(tx, ty) { return tx + "," + ty; }
  function parseKey(k) { const p = k.split(","); return { tx: +p[0], ty: +p[1] }; }
  function leverAtCursor() {
    if (!P || !world) return null;
    const c = cursorTile();
    if (HW.getTile(world, c.tx, c.ty) === T.LEVER && inReach(c.tx, c.ty)) return c;
    const ptx = Math.floor(P.x / TILE), pty = Math.floor((P.y - 12) / TILE);
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
      const tx = ptx + dx, ty = pty + dy;
      if (HW.getTile(world, tx, ty) === T.LEVER && Math.hypot(tx * TILE + 8 - P.x, ty * TILE + 8 - (P.y - 12)) < 40) return { tx: tx, ty: ty };
    }
    return null;
  }
  function toggleLever(tx, ty) {
    if (!world || HW.getTile(world, tx, ty) !== T.LEVER) return false;
    const k = tileKey(tx, ty); S.levers[k] = !S.levers[k];
    AU.sfx("click"); burst(tx * TILE + 8, ty * TILE + 8, 4, ["#ffe27a", "#ffffff"], { speed: 50, life: 0.3, size: 1.8, grav: 40, glow: true });
    recomputeWiring(true); savePending = true;
    return true;
  }
  function recomputeWiring(announce) {
    if (!world) return;
    const powered = new Set(), q = [];
    const D8 = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
    S.timers = S.timers || {}; S.plates = S.plates || {};
    const srcs = [];
    for (const k in S.levers) if (S.levers[k]) { const p = parseKey(k); if (HW.getTile(world, p.tx, p.ty) === T.LEVER) srcs.push(p); }
    for (const k in S.timers) if (S.timers[k]) { const p = parseKey(k); if (HW.getTile(world, p.tx, p.ty) === T.TIMER_RELAY) srcs.push(p); }
    for (const k in S.plates) if (S.plates[k]) { const p = parseKey(k); if (HW.getTile(world, p.tx, p.ty) === T.PLATE) srcs.push(p); }
    for (const p of srcs) {
      for (const d of D8) {
        const nx = p.tx + d[0], ny = p.ty + d[1];
        if (HW.getTile(world, nx, ny) === T.WIRE) { const nk = tileKey(nx, ny); if (!powered.has(nk)) { powered.add(nk); q.push([nx, ny, 0]); } }
      }
    }
    let guard = 0;
    while (q.length && guard++ < 1200) {
      const cur = q.shift(); if (cur[2] >= 60) continue;
      for (const d of D8) {
        const nx = cur[0] + d[0], ny = cur[1] + d[1];
        if (HW.getTile(world, nx, ny) !== T.WIRE) continue;
        const nk = tileKey(nx, ny); if (powered.has(nk)) continue;
        powered.add(nk); q.push([nx, ny, cur[2] + 1]);
      }
    }
    let lamps = 0, spikes = 0, darts = 0;
    for (const k in S.devices) {
      const p = parseKey(k), id = HW.getTile(world, p.tx, p.ty);
      if (id !== T.LAMP_OFF && id !== T.LAMP_ON && id !== T.SPIKE_OFF && id !== T.SPIKE_ON && id !== T.DART_OFF && id !== T.DART_ON) { delete S.devices[k]; continue; }
      let on = powered.has(k);
      if (!on) for (const d of D8) { if (powered.has(tileKey(p.tx + d[0], p.ty + d[1]))) { on = true; break; } }
      if (id === T.LAMP_OFF && on) { setWorldTile(p.tx, p.ty, T.LAMP_ON, true); lamps++; }
      else if (id === T.LAMP_ON && !on) { setWorldTile(p.tx, p.ty, T.LAMP_OFF, true); lamps++; }
      else if (id === T.SPIKE_OFF && on) { setWorldTile(p.tx, p.ty, T.SPIKE_ON, true); spikes++; }
      else if (id === T.SPIKE_ON && !on) { setWorldTile(p.tx, p.ty, T.SPIKE_OFF, true); spikes++; }
      else if (id === T.DART_OFF && on) { setWorldTile(p.tx, p.ty, T.DART_ON, true); darts++; }
      else if (id === T.DART_ON && !on) { setWorldTile(p.tx, p.ty, T.DART_OFF, true); darts++; }
    }
    if (darts && announce && isPlaying()) showToast("Dart traps click and arm.", "bad");
    if (lamps) { computeLightNow(); if (isPlaying()) AU.sfx("equip"); if (announce && isPlaying()) showToast(lamps > 0 && !spikes ? "Wires hum — lamps flicker on." : "The mechanism clicks and shifts.", "gold"); }
    if (spikes && announce && isPlaying()) showToast("Spike traps arm with a sharp click.", "bad");
    if (spikes && !lamps && isPlaying()) AU.sfx("place");
  }
  function registerDevice(tx, ty, id) {
    const k = tileKey(tx, ty);
    if (id === T.LAMP_OFF || id === T.LAMP_ON || id === T.SPIKE_OFF || id === T.SPIKE_ON || id === T.DART_OFF || id === T.DART_ON) S.devices[k] = true;
    if (id === T.LEVER) { if (!(k in S.levers)) S.levers[k] = false; }
    if (id === T.TIMER_RELAY) { S.timers = S.timers || {}; if (!(k in S.timers)) S.timers[k] = false; }
    if (id === T.PLATE) { S.plates = S.plates || {}; if (!(k in S.plates)) S.plates[k] = false; }
  }
  function unregisterDevice(tx, ty, oldId) {
    const k = tileKey(tx, ty);
    if (oldId === T.LEVER) delete S.levers[k];
    if (oldId === T.LAMP_OFF || oldId === T.LAMP_ON || oldId === T.SPIKE_OFF || oldId === T.SPIKE_ON || oldId === T.DART_OFF || oldId === T.DART_ON) delete S.devices[k];
    if (oldId === T.TIMER_RELAY && S.timers) delete S.timers[k];
    if (oldId === T.PLATE && S.plates) delete S.plates[k];
  }
  function updateSpikes(dt) {
    if (!P || P.dead || !world) return;
    if (P.iframes <= 0) {
      const id = HW.getTile(world, Math.floor(P.x / TILE), Math.floor((P.y - 2) / TILE));
      if (id === T.SPIKE_ON) hurtPlayer(11, P.x + (P.facing > 0 ? -14 : 14), 120);
    }
    for (let i = enemies.length - 1; i >= 0; i--) {
      const e = enemies[i]; if (e.dead || e.type === "mossback") continue;
      if (e.spikeCd > 0) { e.spikeCd -= dt; continue; }
      const id = HW.getTile(world, Math.floor(e.x / TILE), Math.floor((e.y - 3) / TILE));
      if (id !== T.SPIKE_ON) continue;
      e.spikeCd = 0.42; e.flash = 0.12; e.hp -= 16;
      addNumber(e.x, e.y - e.h - 6, 16, "#ffd0c8"); burst(e.x, e.y - 6, 6, ["#ffb0a0", "#e8eef2"], { speed: 90, life: 0.3, size: 2.2, grav: 200 }); AU.sfx("hit");
      if (e.hp <= 0) killEnemy(i, e, 0);
    }
  }

  /* Expansion II mechanisms: timer relays, pressure plates, dart traps and ember vents. */
  function updateMechanisms(dt) {
    if (!P || !world) return;
    S.timers = S.timers || {}; S.plates = S.plates || {}; S.dartCds = S.dartCds || {};
    if (!S._timerT) S._timerT = 0;
    S._timerT += dt;
    if (S._timerT >= 1.5) {
      S._timerT = 0; let changed = false;
      for (const k in S.timers) {
        const p = parseKey(k);
        if (HW.getTile(world, p.tx, p.ty) !== T.TIMER_RELAY) { delete S.timers[k]; continue; }
        S.timers[k] = !S.timers[k]; changed = true;
      }
      if (changed) { recomputeWiring(false); if (isPlaying()) AU.sfx("click", { vol: 0.04, f: 520 }); }
    }
    /* pressure plates react to the player and to foes standing on them */
    {
      const active = {};
      const ptx = Math.floor(P.x / TILE), pty = Math.floor((P.y - 2) / TILE);
      if (HW.getTile(world, ptx, pty) === T.PLATE) active[ptx + "," + pty] = true;
      for (const e of enemies) {
        if (e.dead) continue;
        const ex = Math.floor(e.x / TILE), ey = Math.floor((e.y - 2) / TILE);
        if (HW.getTile(world, ex, ey) === T.PLATE) active[ex + "," + ey] = true;
      }
      let changed = false;
      for (const k in S.plates) if (!active[k]) { S.plates[k] = false; changed = true; }
      for (const k in active) if (!S.plates[k]) { S.plates[k] = true; changed = true; }
      if (changed) recomputeWiring(false);
    }
    /* powered dart traps shoot at nearby foes */
    for (const k in S.devices) {
      const p = parseKey(k);
      if (HW.getTile(world, p.tx, p.ty) !== T.DART_ON) continue;
      S.dartCds[k] = (S.dartCds[k] || 0) - dt;
      if (S.dartCds[k] > 0) continue;
      const x = p.tx * TILE + 8, y = p.ty * TILE + 8;
      const near = foeInRange(x, y, 320);
      if (!near) continue;
      const dx = near.x - x, dy = (near.y - 4) - y, d = Math.hypot(dx, dy) || 1;
      projectiles.push({ type: "shot", friendly: true, x: x, y: y, vx: (dx / d) * 520, vy: (dy / d) * 520, dmg: 24, life: 1.1, grav: 0, col: "#e8eef2", r: 3.6 });
      S.dartCds[k] = 1.05; AU.sfx("bow", { vol: 0.05 });
    }
    /* ember vents flare under anyone standing on them */
    S.ventT = (S.ventT || 0) + dt;
    if (S.ventT > 0.55) {
      S.ventT = 0;
      const pt = Math.floor(P.x / TILE), pty2 = Math.floor((P.y - 2) / TILE);
      if (HW.getTile(world, pt, pty2) === T.EMBER_VENT && P.iframes <= 0) {
        hurtPlayer(12, P.x, 130);
        burst(P.x, P.y - 4, 10, ["#ffb544", "#ff6a1c", "#fff3c4"], { speed: 110, up: 70, life: 0.4, size: 2.4, grav: 120, glow: true });
      }
      for (let i = enemies.length - 1; i >= 0; i--) {
        const e = enemies[i]; if (e.dead || e.type === "mossback") continue;
        const ex = Math.floor(e.x / TILE), ey = Math.floor((e.y - 2) / TILE);
        if (HW.getTile(world, ex, ey) !== T.EMBER_VENT) continue;
        e.hp -= 14; e.flash = 0.12; addNumber(e.x, e.y - e.h - 6, 14, "#ffd0a0");
        if (e.hp <= 0) killEnemy(i, e, 0);
      }
    }
  }

  /* ---------------------------------------------------------------- events: blood moon, Thornraid, starfall */
  const RAIDER_WAVES = [5, 6, 7];
  function bloodMoonScheduled(day) { return day >= 3 && (day % 6 === 0 || tileHash(day, 7, 313) < 0.24); }
  function isBloodMoon() { const p = S.bloodMoonDay; return !!p && (p === S.day || (p + 1 === S.day && S.tod < 0.32)); }
  function setBloodMoonUI(on) { document.body.classList.toggle("bloodmoon", !!on); if (D.bloodMoon) D.bloodMoon.classList.toggle("on", !!on); }
  function startInvasion(manual) {
    if (S.invasion || !isPlaying() || P.dead) return false;
    if (S.boss && !S.boss.dead) return false;
    const region = HC.regionAt(world, P.x, P.y - 8);
    if (region === "underworld" || region === "dungeon" || region === "temple" || region === "jungle") {
      if (manual) { denyMsg("The Thornraiders only answer the horn on the surface"); }
      return false;
    }
    S.invasion = { wave: 1, left: RAIDER_WAVES[0], total: RAIDER_WAVES[0] + RAIDER_WAVES[1] + RAIDER_WAVES[2], killed: 0, spawnT: 0.8, waveT: 0 };
    AU.sfx("bossCard"); cam.shake = Math.max(cam.shake, 8);
    showToast("Thornraiders are raiding the grove! Wave 1 of 3.", "bad");
    return true;
  }
  function useRaiderHorn() {
    if (!isPlaying() || P.dead) return false;
    if (S.invasion) return denyMsg("The raid is already under way");
    if (itemCount("raider_horn") <= 0) return false;
    if (!startInvasion(true)) return false;
    consume("raider_horn", 1); AU.sfx("bossSpit"); if (isPlaying()) { renderHotbar(); showItemName(); }
    return true;
  }
  function spawnRaider() {
    if (!P) return false;
    const side = Math.random() < 0.5 ? -1 : 1;
    const base = Math.floor(P.x / TILE);
    for (let tries = 0; tries < 18; tries++) {
      const tx = clamp(base + side * Math.floor(rand(13, 22)), 8, W - 9);
      const spot = findGroundSpot(tx, true);
      if (!spot) continue;
      const reg = HC.regionAt(world, spot.x, spot.y - 8);
      if (reg === "underworld" || reg === "dungeon" || reg === "temple" || reg === "jungle") continue;
      const e = makeEnemy("raider", spot.x, spot.y, { dir: side > 0 ? -1 : 1 });
      const wv = S.invasion ? S.invasion.wave : 1;
      const boost = 1 + (wv - 1) * 0.22 + (S.flags.hardmode ? 0.45 : 0);
      e.hp = Math.round(64 * boost); e.maxHp = e.hp; e.raider = true; e.t = rand(0.3, 0.9);
      enemies.push(e);
      return true;
    }
    return false;
  }
  function updateInvasion(dt) {
    const inv = S.invasion; if (!inv) return;
    if (S.boss && !S.boss.dead) return;
    inv.spawnT -= dt;
    if (inv.left > 0 && inv.spawnT <= 0) {
      inv.spawnT = 0.85;
      if (spawnRaider()) inv.left--; else inv.spawnT = 0.3;
    }
    if (inv.left <= 0) {
      inv.waveT += dt;
      if (inv.waveT > 1.4) {
        inv.waveT = 0;
        if (inv.wave < 3) {
          inv.wave++; inv.left = RAIDER_WAVES[inv.wave - 1] + (S.flags.hardmode ? 1 : 0);
          showToast("Thornraiders keep coming — Wave " + inv.wave + " of 3!", "bad"); AU.sfx("bossCard");
        } else {
          S.invasion = null;
          setFlag("invasionDone");
          const reward = 55 + (S.flags.hardmode ? 25 : 0);
          S.coins += reward;
          spawnDrop("raider_banner", 1, P.x + 18, P.y - 20); spawnDrop("meteor_bar", 2, P.x - 12, P.y - 20); spawnDrop("coin", 6, P.x, P.y - 26);
          showToast("The Thornraid is broken! Reward: " + reward + " coin.", "gold"); AU.sfx("victory");
          burst(P.x, P.y - 20, 26, ["#ffe27a", "#ff9a4a", "#ffffff"], { speed: 150, up: 60, life: 0.8, size: 2.8, grav: -20, glow: true });
          savePending = true;
        }
      }
    }
  }
  function spawnMeteor(quiet) {
    if (!world || !P) return false;
    let best = null;
    for (let t = 0; t < 80; t++) {
      const tx = 36 + Math.floor(Math.random() * 230);
      const sy = world.surface[tx]; if (sy == null || sy < 12 || sy > H - 30) continue;
      if (HW.getTile(world, tx, sy) === T.WATER || Math.abs(tx - Math.floor(world.spawn.x / TILE)) < 12) continue;
      if (world.regions && world.regions.blight && tx >= world.regions.blight.x1 - 2 && tx <= world.regions.blight.x2 + 2) continue;
      if (world.regions && world.regions.lake && Math.abs(tx - world.regions.lake.x) < world.regions.lake.r + 3) continue;
      best = { tx: tx, sy: sy }; break;
    }
    if (!best) return false;
    const tx = best.tx, sy = best.sy;
    for (let dx = -2; dx <= 2; dx++) for (let dy = -4; dy <= 0; dy++) { const x = tx + dx, y = sy + dy; if (HW.inb(x, y) && HW.getTile(world, x, y) !== T.WATER) setWorldTile(x, y, T.AIR, true); }
    for (let dx = -2; dx <= 2; dx++) for (let dy = 0; dy <= 2; dy++) {
      if (dx * dx + dy * dy * 1.6 > 7.2) continue;
      const x = tx + dx, y = sy + 1 + dy; if (!HW.inb(x, y) || y >= H - 4) continue;
      setWorldTile(x, y, T.METEOR, true);
    }
    S.stats.meteors = (S.stats.meteors || 0) + 1; S.meteorSpots = S.meteorSpots || []; S.meteorSpots.push({ tx: tx, ty: sy + 1 }); S.meteorSpots = S.meteorSpots.slice(-6);
    if (!quiet) { const reg = HC.regionAt(world, tx * TILE + 8, sy * TILE); showToast("A fallen star struck the " + HC.regionLabel(reg) + " to the " + (tx * TILE + 8 > P.x ? "east" : "west") + "! Starfall Ore glows there.", "gold"); AU.sfx("rock"); }
    setFlag("meteorLanded"); S.lightDirty = true; savePending = true;
    return true;
  }
  function useEmberHorn() {
    if (!isPlaying() || P.dead) return false;
    if (S.emberfall) return denyMsg("An Emberfall is already under way");
    const ptxE = clamp(Math.floor(P.x / TILE), 0, W - 1);
    if (Math.floor(P.y / TILE) > world.surface[ptxE] + 5) return denyMsg("Blow the Emberfall Horn under open sky");
    if (itemCount("storm_call") <= 0) return false;
    S.emberfall = { t: 16, next: 0.4, left: 8 };
    consume("storm_call", 1); AU.sfx("bossRoar"); cam.shake = Math.max(cam.shake, 8);
    showToast("The Emberfall Horn sounds — fire rocks fall from the sky!", "bad");
    if (isPlaying()) { renderHotbar(); showItemName(); }
    savePending = true;
    return true;
  }
  function updateEvents(dt) {
    if (!P || !world || !isPlaying()) return;
    const pal = HArt.palette(S.tod);
    /* Mistfall weather rolls in every fifth day */
    const ptxW = clamp(Math.floor(P.x / TILE), 0, W - 1);
    const aboveGround = Math.floor((P.y - 2) / TILE) <= world.surface[ptxW] + 3;
    if (!S.mistfall && S.day % 5 === 3 && S.tod > 0.34 && S.tod < 0.5 && S.mistDoneDay !== S.day) {
      S.mistDoneDay = S.day; S.mistfall = { t: 22, spawnT: 1.2 }; S.mistfallSeen = false;
      showToast("A pale Mistfall rolls over the grove.", "gold");
    }
    if (S.mistfall) {
      S.mistfall.t -= dt; S.mistfall.spawnT -= dt;
      if (aboveGround) S.mistfallSeen = true;
      if (S.mistfall.spawnT <= 0) {
        S.mistfall.spawnT = 1.6;
        if (aboveGround && enemies.length < 14) {
          const txm = clamp(ptxW + (Math.random() < 0.5 ? -1 : 1) * Math.floor(rand(9, 15)), 8, W - 9);
          spawnFoe("glowmoth", txm * TILE + 8, P.y - rand(60, 140), false, rand(0.5, 1.4));
        }
      }
      if (S.mistfall.t <= 0) { if (S.mistfallSeen) setFlag("mistDone"); S.mistfall = null; showToast("The mist thins. The grove smells of rain and reeds."); }
    }
    /* Emberfall: fire rocks and cinderlings rain down until the timer runs out */
    if (S.emberfall) {
      const E = S.emberfall; E.t -= dt; E.next -= dt;
      if (E.next <= 0 && E.left > 0) {
        E.next = 1.25; E.left--;
        const txe = clamp(ptxW + Math.floor(rand(-14, 14)), 8, W - 9);
        let gy = null;
        for (let y2 = Math.max(6, Math.floor(P.y / TILE) - 14); y2 < Math.min(H - 5, Math.floor(P.y / TILE) + 8); y2++) {
          if (TILES[HW.getTile(world, txe, y2)].solid && HW.getTile(world, txe, y2 - 1) === T.AIR) { gy = y2; break; }
        }
        if (gy != null) projectiles.push({ type: "rock", x: txe * TILE + 8, y: gy * TILE - 520, vx: 0, vy: 330, r: 8, dmg: 18, life: 6, grav: 260, col: "#ff9a4a" });
        spawnFoe("cinderling", txe * TILE + 8, (gy != null ? gy : Math.floor(P.y / TILE)) * TILE - 2, false, rand(0.4, 1.2));
        cam.shake = Math.max(cam.shake, 4);
      }
      if (E.t <= 0 && E.left <= 0) { S.emberfall = null; setFlag("emberfallDone"); showToast("The Emberfall passes. The grove is scorched but standing.", "gold"); }
    }
    if (S.tod >= 0.78 && S.tod < 0.99 && pal.night > 0.42 && S.nightSeenDay !== S.day) {
      S.nightSeenDay = S.day;
      if (bloodMoonScheduled(S.day)) {
        S.bloodMoonDay = S.day; setBloodMoonUI(true);
        AU.sfx("night"); AU.sfx("bossRoar"); cam.shake = Math.max(cam.shake, 8);
        showToast("A BLOOD MOON rises! Creatures of the dark grow fierce — stay alive until dawn.", "bad");
      }
    }
    if (S.bloodMoonDay && pal.night < 0.2) {
      if (S.day > S.bloodMoonDay) { setFlag("bloodMoonDone"); showToast("Dawn breaks. The blood moon fades and the grove settles.", "gold"); }
      S.bloodMoonDay = 0; setBloodMoonUI(false);
    }
    if (!S.invasion && !S.boss && S.flags.eyeDead && !S.flags.invasionDone && S.tod > 0.28 && S.tod < 0.46 && !S.invasionAnnounced) {
      if (!S.invasionDay) S.invasionDay = S.day + 1;
      if (S.day >= S.invasionDay) { S.invasionAnnounced = true; startInvasion(false); }
    }
    updateInvasion(dt);
    S.meteorT = (S.meteorT || 0) + dt;
    if (S.meteorT > 80 && !(S.boss && !S.boss.dead)) {
      const canMeteor = (S.flags.eyeDead || S.flags.bloodMoonDone) && (S.stats.meteors || 0) < 4;
      if (canMeteor && ((S.stats.meteors || 0) === 0 || Math.random() < 0.55)) { S.meteorT = 0; spawnMeteor(false); }
      else S.meteorT = 40;
    }
  }
  function updateWorldTriggers() {
    if (!P || !world || !isPlaying() || P.dead) return;
    const reg = HC.regionAt(world, P.x, P.y - 8);
    if (reg === "underworld" && !S.flags.reachedUnderworld) setFlag("reachedUnderworld");
    if (reg === "moor" && !S.flags.moorSeen) setFlag("moorSeen");
    if (reg === "cinderwaste" && !S.flags.cinderSeen) setFlag("cinderSeen");
    if (!S.boss && !S.flags.guardianDead && reg === "dungeon") {
      const dng = world.regions && world.regions.dungeon, v = dng && dng.vault;
      const tx = Math.floor(P.x / TILE), ty = Math.floor((P.y - 12) / TILE);
      if (v && tx >= v.x1 && tx <= v.x2 && ty >= v.y1 && ty <= v.y2) {
        showToast("The vault doors groan shut. The Hollow Guardian wakes!", "bad");
        savePending = true;
        spawnBoss("guardian", {});
      }
    }
  }
  function resetSystems() {
    S.minions = []; S.sentries = []; S.fish = null; S.levers = {}; S.devices = {}; S.anglerN = 0; S.chest = null;
    S.invasion = null; S.invasionDay = 0; S.invasionAnnounced = false; S.bloodMoonDay = 0; S.nightSeenDay = 0; S.meteorT = 0; S.meteorSpots = [];
    S.timers = {}; S.plates = {}; S.dartCds = {}; S._timerT = 0; S.ventT = 0; S.mistfall = null; S.emberfall = null; S.mistDoneDay = 0; S.mistfallSeen = false;
    setBloodMoonUI(false);
  }

  /* ---------------------------------------------------------------- combat */
  function doSwing() {
    if (!isPlaying() || P.dead || P.attackCd > 0) return;
    const it = selItem();
    let dmg = 5, reach = 37, arc = 1.32, heavy = false;
    if (it && it.kind === "bow") { dmg = it.weapon * 0.7; reach = 36; arc = 1.2; }
    else if (it && it.kind === "staff") { dmg = it.weapon * 0.4; reach = 36; arc = 1.2; }
    else if (it && it.kind === "whip") { dmg = it.weapon; reach = it.reach || 58; arc = 1.75; }
    else if (it && it.weapon) { dmg = it.weapon; reach = 40; arc = 1.34; }
    else if (it && it.tool) { dmg = Math.round(it.dmg * 0.9); reach = 35; arc = 1.2; }
    dmg *= damageMul();
    heavy = dmg >= 15 && !(it && it.kind === "whip");
    const cy = P.y - 12;
    let aim = Math.atan2(mouse.wy - cy, mouse.wx - P.x);
    if (!isFinite(aim) || Math.hypot(mouse.wx - P.x, mouse.wy - cy) < 12) aim = P.facing > 0 ? 0 : Math.PI;
    P.attackSeq++; P.attackT = 0.26; P.attackCd = (heavy ? 0.37 : 0.35) * (it && it.kind === "whip" ? 0.82 : 1) * (P.buffs.haste > 0 ? 0.8 : 1); P.swingAim = aim;
    P.swingDir = Math.cos(aim) >= 0 ? 1 : -1; P.facing = P.swingDir;
    AU.sfx(heavy ? "swingHeavy" : "swing");
    let hitAny = false;
    const comboMul = 1 + Math.min(0.4, Math.max(0, S.combo) * 0.04);
    for (let i = enemies.length - 1; i >= 0; i--) {
      const e = enemies[i];
      if (e.dead || e.invuln) continue;
      const ex = e.x, ey = e.y - e.h * 0.5, dx = ex - P.x, dy = ey - cy;
      const dist = Math.hypot(dx, dy), ang = Math.atan2(dy, dx);
      if (dist <= reach + e.w * 0.62 && Math.abs(angDiff(aim, ang)) <= arc / 2 + 0.28) {
        const crit = Math.random() < critChance();
        const d = Math.max(1, Math.round(dmg * comboMul * (crit ? 1.5 : 1)));
        hitEnemy(i, e, d, crit, aim);
        if (it && it.kind === "whip") e.lash = 3.0;
        hitAny = true;
      }
    }
    if (S.boss && !S.boss.dead) {
      const B = S.boss;
      let pts;
      if (B.kind === "worm") pts = B.segs || [];
      else pts = [{ x: B.x, y: B.y - (B.kind === "eye" || B.kind === "skull" || B.kind === "maw" ? 0 : 48), r: B.kind === "eye" ? 30 : B.kind === "skull" ? 28 : B.kind === "maw" ? 42 : B.kind === "golem" ? 42 : 36 }];
      let best = null, bd = 1e9;
      for (const pt of pts) {
        const dx = pt.x - P.x, dy = pt.y - cy, dist = Math.hypot(dx, dy), ang = Math.atan2(dy, dx);
        if (dist <= reach + (pt.r || 24) && Math.abs(angDiff(aim, ang)) <= arc / 2 + 0.72 && dist < bd) { bd = dist; best = pt; }
      }
      if (best) {
        const crit = Math.random() < critChance();
        hitBoss(Math.max(1, Math.round(dmg * comboMul * (crit ? 1.5 : 1))), crit, aim, best);
        if (it && it.kind === "whip") S.boss.lash = 3.0;
        hitAny = true;
      }
    }
    // swat flying seed pods out of the air
    for (let i = projectiles.length - 1; i >= 0; i--) {
      const pr = projectiles[i];
      if (pr.type !== "seed") continue;
      const dx = pr.x - P.x, dy = pr.y - cy, dist = Math.hypot(dx, dy), ang = Math.atan2(dy, dx);
      if (dist <= reach + 10 && Math.abs(angDiff(aim, ang)) <= arc / 2 + 0.4) {
        burst(pr.x, pr.y, 10, ["#ffda7c", "#e28b36", "#fff0b2"], { speed: 120, life: 0.4, size: 2.4, grav: 200 });
        projectiles.splice(i, 1); addNumber(pr.x, pr.y - 6, "SWAT", "#ffe6a0"); AU.sfx("hit"); hitAny = true;
      }
    }
    if (hitAny) cam.shake = Math.max(cam.shake, heavy ? 4 : 3);
  }
  function hitEnemy(index, e, dmg, crit, aim) {
    if (e.dead || e.invuln) return;
    e.hp -= dmg; e.flash = 0.14; e.hitStun = Math.max(e.hitStun, 0.2);
    const dir = Math.sign(e.x - P.x) || (Math.cos(aim) >= 0 ? 1 : -1);
    if (e.type === "duskwing" || e.type === "hornet" || e.type === "imp" || e.type === "wraith" || e.type === "glowmoth" || e.type === "ashwing") { e.vx = Math.cos(aim) * 170 + dir * 40; e.vy = Math.sin(aim) * 100 - 30; e.state = "hurt"; e.t = 0.25; }
    else { e.vx = dir * (crit ? 230 : 150); e.vy = -140; e.onGround = false; }
    addNumber(e.x, e.y - e.h - 6, dmg, crit ? "#ffe27a" : "#fff3d4", crit);
    burst(e.x, e.y - e.h * 0.55, crit ? 11 : 6, ["#fff3c4", "#ffd76a", "#a9e08c"], { speed: 130, life: 0.36, size: 2.4, grav: 220, angle: aim, spread: 1.2 });
    AU.sfx(crit ? "crit" : "hit"); S.hitstop = Math.max(S.hitstop, crit ? 0.06 : 0.045);
    bumpCombo();
    if (e.hp <= 0) killEnemy(index, e, aim);
  }
  function killEnemy(index, e, aim) {
    if (e.dead) return;
    e.dead = true; e.deadT = 0.42; S.stats.kills++;
    if (hasAcc("vamp") && P && P.hp > 0 && P.hp < maxHpOf()) P.hp = Math.min(maxHpOf(), P.hp + 2);
    const x = e.x, y = e.y - e.h * 0.5;
    if (e.raider) {
      if (S.invasion) S.invasion.killed = (S.invasion.killed || 0) + 1;
      spawnDrop("coin", 2 + Math.floor(Math.random() * 3) + (S.invasion ? S.invasion.wave : 1), x, y);
      if (Math.random() < 0.45) spawnDrop("bone", 1, x, y);
      if (Math.random() < 0.32) spawnDrop("blood_tear", 1, x, y);
      if (Math.random() < 0.3) spawnDrop("herb", 1, x, y);
      burst(x, y, 18, ["#8a3c34", "#c8a23c", "#4f7a42", "#e4dcc4"], { speed: 150, life: 0.6, size: 2.8, grav: 320 });
      AU.sfx("enemyDie"); return;
    }
    if (e.blood) {
      if (Math.random() < 0.42) spawnDrop("blood_tear", 1, x, y);
      if (Math.random() < 0.24) spawnDrop("herb_night", 1, x, y);
    }
    if (e.type === "bramble") {
      burst(x, y, 18, ["#4b8f54", "#8cdc78", "#2f6b46", "#fff3c4"], { speed: 150, life: 0.6, size: 2.8, grav: 340 });
      if (Math.random() < 0.86) spawnDrop("gel", rand(1, 2) | 0 || 1, x, y);
      if (Math.random() < 0.3) spawnDrop("herb", 1, x, y);
      if (Math.random() < 0.65) spawnDrop("coin", 1 + (Math.random() < 0.35 ? 1 : 0), x, y);
    } else if (e.type === "duskwing") {
      burst(x, y, 16, ["#3e2c68", "#ff6fd8", "#6550a2", "#2a1d46"], { speed: 150, life: 0.55, size: 2.6, grav: 160 });
      if (Math.random() < 0.4) spawnDrop("gel", 1, x, y);
      if (Math.random() < 0.7) spawnDrop("coin", 1 + (Math.random() < 0.4 ? 1 : 0), x, y);
      if (Math.random() < 0.14) spawnDrop("herb", 1, x, y);
      if (Math.random() < 0.12) spawnDrop("herb_night", 1, x, y);
    } else if (e.type === "husk") {
      burst(x, y, 26, ["#4a5153", "#737d7f", "#ff9a3c", "#d9e1e2"], { speed: 170, life: 0.7, size: 3.0, grav: 420 });
      if (Math.random() < 0.8) spawnDrop("iron", 1, x, y);
      if (Math.random() < 0.5) spawnDrop("gel", 1, x, y);
      spawnDrop("coin", 2 + Math.floor(Math.random() * 3), x, y);
      cam.shake = Math.max(cam.shake, 5); S.hitstop = Math.max(S.hitstop, 0.07);
    } else {
      burst(x, y, 16, ["#ffd76a", "#ff9c5c", "#f0e0c0", "#9a948a"], { speed: 140, life: 0.55, size: 2.6, grav: 300 });
      const pools = { walker: ["gel", "herb_frost", "apple"], skeleton: ["bone", "arrow", "coin"], hornet: ["honey", "herb", "coin"], eater: ["dusk_ore", "gel", "herb_night"], antlion: ["sand", "arrow", "coin"], imp: ["ash", "herb_ember", "hellstone"], burner: ["ash", "herb_ember", "iron"], wraith: ["crystal", "herb_night", "coin"], bogling: ["reed", "gel", "herb_mire"], reedspitter: ["reed", "arrow", "herb_mire"], glowmoth: ["moth_dust", "coin", "herb_mire"], cinderling: ["ash", "cinder_shard", "herb_cinder"], ashwing: ["herb_cinder", "moth_dust", "coin"], slagbeast: ["cinder_rock", "iron", "cinder_shard"] };
      const pool = pools[e.type] || ["apple", "herb", "gel"];
      if (e.type !== "mossback") {
        spawnDrop("coin", 1 + Math.floor(Math.random() * (e.hard ? 3 : 2)), x, y);
        for (let pi = 0; pi < pool.length; pi++) if (Math.random() < (pi === 0 ? 0.4 : 0.22)) spawnDrop(pool[pi], 1, x, y);
      }
    }
    addNumber(x, y - 22, "+", "#9fe08a");
    AU.sfx("enemyDie");
  }
  function isGroundBoss(B) { return B.kind === "golem" || B.kind === "warden" || B.kind === "widow" || B.kind === "cinderhorn"; }
  function bossNameOf(B) { return (BOSSES[B.variant] && BOSSES[B.variant].name) || B.name || "THE WARDEN"; }
  function hitBoss(dmg, crit, aim, pt) {
    const B = S.boss; if (!B || B.dead) return;
    if (B.state === "intro") dmg = Math.max(1, Math.round(dmg * 0.35));
    B.hp = Math.max(0, B.hp - dmg); B.flash = 0.16;
    if (pt) pt.flash = 0.16;
    const ground = isGroundBoss(B);
    const hx = pt ? pt.x : B.x, hy = pt ? pt.y : (B.y - (ground ? 60 : 0));
    addNumber(hx + rand(-10, 10), hy - 10, dmg, crit ? "#ffe27a" : "#fff3d4", true);
    burst(hx, hy, crit ? 12 : 7, ["#ffd76a", "#ff9c38", "#fff3c4", "#8a5a32"], { speed: 135, life: 0.45, size: 2.6, grav: 220, angle: aim || 0, spread: 1.3 });
    AU.sfx(crit ? "crit" : "hit"); cam.shake = Math.max(cam.shake, crit ? 5 : 3); S.hitstop = Math.max(S.hitstop, 0.045);
    bumpCombo();
    if (!B.enraged && B.hp <= B.maxHp * 0.4 && B.hp > 0) triggerEnrage();
    if (B.hp <= 0) killBoss();
  }
  function triggerEnrage() {
    const B = S.boss; if (!B || B.dead || B.enraged) return;
    B.enraged = true; D.bossBar.classList.add("enraged"); elText(D.bossPhase, "ENRAGED"); AU.enraged = true;
    AU.sfx("bossRoar"); cam.shake = Math.max(cam.shake, 12); S.hitstop = Math.max(S.hitstop, 0.09);
    const ground = isGroundBoss(B);
    burst(B.x, B.y - (ground ? 50 : 0), 26, ["#ff6a3c", "#ffb544", "#ffe39a"], { speed: 190, life: 0.7, size: 3.0, grav: -20, glow: true });
    const nm = bossNameOf(B); const short = nm.replace(/^THE\s+/i, "");
    showToast((short.charAt(0) + short.slice(1).toLowerCase()) + " is enraged!", "bad");
  }
  function killBoss() {
    const B = S.boss; if (!B || B.dead) return;
    B.hp = 0; B.dead = true; B.state = "dead"; B.vx = 0; B.t = 0;
    hideBossCard(); resetCombo();
    const def = BOSSES[B.variant] || BOSSES.warden;
    const wasHard = !!S.flags.hardmode;
    if (def.flag) setFlag(def.flag);
    projectiles = [];
    cam.shake = 18; S.hitstop = 0.2; AU.sfx("bossDie"); AU.enraged = false; AU.setScene("none");
    const ground = isGroundBoss(B);
    const ex = B.x, ey = B.y - (ground ? 50 : 0);
    for (let i = 0; i < 4; i++) burst(ex + rand(-24, 24), ey + rand(-20, 36), 18, ["#ffd76a", "#ff9c38", "#4f8b58", "#fff3c4"], { speed: 200, life: 0.9, size: 3.2, grav: 160, glow: i % 2 === 0 });
    const dropN = B.variant === "warden" ? 10 : 6 + Math.floor((def.hp || 400) / 300);
    for (let i = 0; i < dropN; i++) spawnDrop(i % 3 === 0 ? "crystal" : "coin", 1, ex + rand(-26, 26), ey + rand(0, 40));
    if (B.variant === "maw") {
      if (!wasHard) {
        setFlag("hardmode");
        HC.applyHardmode(world, function (tx, ty, id) { if (HW.inb(tx, ty)) setWorldTile(tx, ty, id, true); });
        document.body.classList.add("hardmode");
        AU.sfx("hardmode"); cam.shake = Math.max(cam.shake, 22);
        showToast("The Hollow Maw falls. Hardmode begins — the grove changes!", "gold");
        showToast("New ores wake in the deep: azure, amber and lumen.", "gold");
        for (let i = enemies.length - 1; i >= 0; i--) if (enemies[i].type === "bramble" || enemies[i].type === "duskwing") enemies.splice(i, 1);
        computeLightNow();
      }
      spawnDrop("hell_bar", 3, ex, ey); spawnDrop("acc_regen", 1, ex, ey);
    } else if (def.flag === "bossDead") {
      showToast("The Rootbound Warden falls. The grove wakes.", "gold");
      S.victoryT = 0; S.victoryShown = false;
      spawnDrop("lumen_bar", 4, ex, ey);
    } else {
      const nm = (def.name || "The boss").replace(/^THE\s+/i, "");
      showToast(nm.charAt(0) + nm.slice(1).toLowerCase() + " falls!", "gold");
      if (B.variant === "matriarch") { spawnDrop("dusk_ore", 3, ex, ey); S.invasionDay = S.day + 1; S.invasionAnnounced = false; S.meteorT = 60; }
      else if (B.variant === "blightcoil") spawnDrop("dusk_bar", 3, ex, ey);
      else if (B.variant === "guardian") { spawnDrop("bone", 4, ex, ey); spawnDrop("acc_hook", 1, ex, ey); }
      else if (B.variant === "twin") spawnDrop("azure_bar", 3, ex, ey);
      else if (B.variant === "prime") spawnDrop("amber_bar", 3, ex, ey);
      else if (B.variant === "ironworm") spawnDrop("amber_bar", 2, ex, ey);
      else if (B.variant === "golem") { spawnDrop("lumen_bar", 3, ex, ey); spawnDrop("acc_charm", 1, ex, ey); }
      else if (B.variant === "widow") { spawnDrop("sword_fen", 1, ex, ey); spawnDrop("widow_silk", 4, ex, ey); spawnDrop("pearl_bar", 2, ex, ey); spawnDrop("acc_magnet", 1, ex, ey); }
      else if (B.variant === "cinderhorn") { spawnDrop("sword_cinder", 1, ex, ey); spawnDrop("cinder_scale", 4, ex, ey); spawnDrop("aether_ore", 2, ex, ey); spawnDrop("acc_ember", 1, ex, ey); }
      else if (B.variant === "seraph") { spawnDrop("sword_seraph", 1, ex, ey); spawnDrop("seraph_plume", 3, ex, ey); spawnDrop("aether_bar", 3, ex, ey); spawnDrop("acc_well", 1, ex, ey); }
      S.boss = B;
    }
    D.bossBar.classList.add("hidden");
    S.lightDirty = true; savePending = true;
  }
  function hurtPlayer(dmg, sourceX, knock) {
    if (!isPlaying() || P.dead || P.iframes > 0 || S.god) return false;
    dmg = Math.max(1, Math.round(dmg * (1 - Math.min(0.66, defenseOf() * 0.021)) * (P.buffs && P.buffs.aegis > 0 ? 0.94 : 1)));
    P.hp -= dmg; P.iframes = 0.9; P.hurtT = 0.28; hurtFlashV = 0.9; resetCombo();
    let dir = sourceX == null ? -P.facing : Math.sign(P.x - sourceX); if (!dir) dir = P.facing > 0 ? -1 : 1;
    P.vx = dir * (knock == null ? 155 : knock); P.vy = P.inWater ? -90 : -178;
    if (P.onGround) P.onGround = false;
    addNumber(P.x, P.y - 30, "-" + dmg, "#ff9d8c");
    burst(P.x, P.y - 14, 8, ["#ff8d7c", "#ffd0b8", "#d84c4c"], { speed: 110, life: 0.4, size: 2.4, grav: 250 });
    cam.shake = Math.max(cam.shake, 7); AU.sfx("hurt"); S.hitstop = Math.max(S.hitstop, 0.035);
    const refl = (hasAcc("thorns") ? 8 : 0) + (P.buffs && P.buffs.thorns > 0 ? 14 : 0);
    if (refl > 0 && sourceX != null) { const foe = foeInRange(P.x, P.y - 14, 120); if (foe) { addNumber(foe.x, foe.y - 16, refl, "#ffd0a0"); damageFoe(foe, refl, 0); } }
    if (P.hp <= 0) { P.hp = 0; die(); }
    return true;
  }
  function die() {
    if (P.dead) return;
    P.dead = true; S.mode = "dead"; mining.active = false; mouse.lmb = false; keysDownClear();
    S.stats.deaths++;
    const lost = Math.floor(S.coins * 0.15); S.pendingCoinLoss = lost;
    elText(D.deadTag, lost > 0 ? "But roots remember. You wake at camp with your pack — and " + lost + " fewer coin." : "But roots remember. You wake at camp with your pack intact.");
    showScreen(D.dead, true); showScreen(D.touch, false); syncHudVisibility();
    AU.sfx("death"); AU.suspend();
    burst(P.x, P.y - 14, 18, ["#ffd76a", "#e9c46a", "#9fe08a"], { speed: 120, life: 0.9, size: 2.8, grav: -60, glow: true });
  }
  function respawn() {
    if (S.mode !== "dead") return;
    const lost = S.pendingCoinLoss || 0; S.coins = Math.max(0, S.coins - lost); S.pendingCoinLoss = 0;
    showScreen(D.dead, false);
    P.dead = false; P.hp = maxHpOf(); P.mana = maxManaOf(); P.iframes = 1.6; P.hurtT = 0; P.vx = 0; P.vy = 0; P.x = world.spawn.x; P.y = world.spawn.y; P.inWater = false; P.onGround = true; P.hookT = 0;
    projectiles = []; enemies = []; drops = [];
    spawnInitialEntities();
    S.boss = null; S.victoryPending = false; if (!S.flags.bossDead) S.flags.heartTaken = false;
    S.sentries = []; S.fish = null;
    if (S.invasion) { S.invasion = null; if (S.flags.eyeDead && !S.flags.invasionDone) { S.invasionAnnounced = false; S.invasionDay = S.day + 1; } }
    for (const mn of S.minions) { mn.x = P.x - P.facing * 22; mn.y = P.y - 26; mn.atkCd = 0.4; }
    showScreen(D.bossBar, false);
    cam.x = P.x + 24; cam.y = P.y - 46; cam.shake = 0;
    S.mode = "playing"; S.hitstop = 0; S.autoSaveT = 0; hurtFlashV = 0; if (D.hurtFlash) D.hurtFlash.style.opacity = "0";
    resetCombo(); hideBossCard();
    resetMining(); computeLightNow(); S.lastScene = "__"; applyScene(true);
    syncHudVisibility(); renderHotbar(); lastT = performance.now(); AU.resume();
    showToast("You wake at camp. The torches still burn down below.");
    saveRun(false);
  }

  /* ---------------------------------------------------------------- drops, particles, numbers */
  function collectDrop(d) {
    if (d.id === "coin") { S.coins += d.n; queuePickup("coin", d.n); }
    else { addItem(d.id, d.n, false); }
    AU.sfx("pickup"); burst(d.x, d.y, 4, d.id === "coin" ? ["#ffe27a", "#fff3c4"] : ["#fff3c4", "#a9e08a"], { speed: 46, life: 0.3, size: 1.8, grav: 40, glow: true });
  }
  function updateDrops(dt) {
    for (let i = drops.length - 1; i >= 0; i--) {
      const d = drops[i]; d.age += dt; d.delay -= dt;
      const px = P.x, py = P.y - 11, dx = px - d.x, dy = py - d.y, dist = Math.hypot(dx, dy) || 1;
      const reach = hasAcc("magnet") ? 142 : 82;
      if (d.delay <= 0 && dist < reach && isPlaying()) {
        const sp = 250 + (reach - dist) * 3.2;
        d.x += (dx / dist) * sp * dt; d.y += (dy / dist) * sp * dt; d.vx = 0; d.vy = 0; d.onGround = false;
      } else {
        let nx = d.x + d.vx * dt;
        if (HW.isSolid(world, Math.floor((nx + Math.sign(d.vx) * 4) / TILE), Math.floor(d.y / TILE))) d.vx *= -0.35; else d.x = nx;
        d.vy += 760 * dt; if (d.vy > 430) d.vy = 430;
        let ny = d.y + d.vy * dt;
        if (HW.isSolid(world, Math.floor(d.x / TILE), Math.floor((ny + 4) / TILE))) { const ty = Math.floor((ny + 4) / TILE); d.y = ty * TILE - 4.1; d.vy = 0; d.onGround = true; d.vx *= Math.exp(-8 * dt); if (Math.abs(d.vx) < 3) d.vx = 0; }
        else { d.y = ny; d.onGround = false; }
      }
      if (dist < 15 && d.delay <= 0 && isPlaying()) { collectDrop(d); drops.splice(i, 1); continue; }
      if (d.age > 95 || d.y > H * TILE + 60) drops.splice(i, 1);
    }
  }
  function updateParticles(dt) {
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i]; p.life -= dt;
      if (p.life <= 0) { particles.splice(i, 1); continue; }
      p.vy += p.grav * dt; p.vx *= Math.exp(-p.drag * dt); p.vy *= Math.exp(-p.drag * 0.25 * dt);
      p.x += p.vx * dt; p.y += p.vy * dt;
    }
    for (let i = numbers.length - 1; i >= 0; i--) {
      const n = numbers[i]; n.life -= dt; n.y += n.vy * dt; n.vy += 36 * dt;
      if (n.life <= 0) numbers.splice(i, 1);
    }
  }

  /* ---------------------------------------------------------------- enemy AI */
  function overlapsPlayer(e) {
    if (e.dead) return false;
    return P.x + P.w / 2 > e.x - e.w * 0.42 && P.x - P.w / 2 < e.x + e.w * 0.42 && P.y > e.y - e.h - 2 && P.y - P.h < e.y - 2;
  }
  const EXTRA_ENEMY_TYPES = ["walker", "skeleton", "hornet", "eater", "antlion", "imp", "burner", "wraith", "raider", "bogling", "reedspitter", "glowmoth", "cinderling", "ashwing", "slagbeast"];
  function enemyShoot(e, angle, speed, opt) {
    opt = opt || {};
    projectiles.push({
      type: opt.type || "shot", x: e.x + Math.cos(angle) * 12, y: (e.y - e.h * 0.6) + Math.sin(angle) * 8,
      vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, r: opt.r || 4.6, dmg: opt.dmg || 9,
      life: opt.life || 3.0, grav: opt.grav == null ? 0 : opt.grav, col: opt.col || "#e4dcc4"
    });
  }
  function updateExtraEnemy(e, i, dt, dx, dy, dist, aggro) {
    const flying = e.type === "hornet" || e.type === "eater" || e.type === "imp" || e.type === "burner" || e.type === "wraith" || e.type === "glowmoth" || e.type === "ashwing";
    if (flying) {
      e.phase += dt; e.facing = dx >= 0 ? 1 : -1;
      if (e.hitStun > 0) {
        const nx = e.x + e.vx * dt, ny = e.y + e.vy * dt;
        if (!tileAtPointSolid(nx, e.y)) e.x = nx; if (!tileAtPointSolid(e.x, ny)) e.y = ny;
        e.vx *= Math.exp(-4 * dt); e.vy *= Math.exp(-4 * dt);
        return;
      }
      e.attackCd = Math.max(0, e.attackCd - dt); e.t -= dt;
      const hx = P.x + Math.sin(S.animT * 0.8 + e.phase) * 70, hy = P.y - 46 + Math.sin(S.animT * 1.3 + e.phase) * 34;
      let wantX = hx, wantY = hy, sp = 74;
      if (e.type === "hornet") { sp = 96; wantY = P.y - 34 + Math.sin(S.animT * 4 + e.phase) * 18; }
      else if (e.type === "eater") { sp = 108; wantY = P.y - 30 + Math.sin(S.animT * 5 + e.phase) * 22; }
      else if (e.type === "imp") { sp = 68; wantX = P.x + (e.x < P.x ? -150 : 150); wantY = P.y - 70 + Math.sin(S.animT * 2 + e.phase) * 20; }
      else if (e.type === "burner") { sp = 56; wantX = P.x + (e.x < P.x ? -170 : 170); wantY = P.y - 84 + Math.sin(S.animT * 2 + e.phase) * 16; }
      else if (e.type === "wraith") { sp = 112; wantY = P.y - 28 + Math.sin(S.animT * 3 + e.phase) * 20; }
      else if (e.type === "glowmoth") { sp = 84; wantX = P.x + Math.sin(S.animT * 1.3 + e.phase) * 58; wantY = P.y - 44 + Math.sin(S.animT * 3.1 + e.phase) * 22; }
      else if (e.type === "ashwing") { sp = 98; wantX = P.x + (e.x < P.x ? -150 : 150); wantY = P.y - 64 + Math.sin(S.animT * 2.4 + e.phase) * 26; }
      if (aggro) {
        const ddx = wantX - e.x, ddy = wantY - e.y, dd = Math.hypot(ddx, ddy) || 1;
        e.vx += ((ddx / dd) * sp - e.vx) * Math.min(1, dt * 2.2);
        e.vy += ((ddy / dd) * sp - e.vy) * Math.min(1, dt * 2.2);
        if ((e.type === "imp" || e.type === "burner") && e.attackCd <= 0 && dist < 340) {
          const n = e.type === "burner" ? 3 : 1, base = Math.atan2((P.y - 12) - (e.y - e.h * 0.6), P.x - e.x);
          for (let k = 0; k < n; k++) enemyShoot(e, base + (k - (n - 1) / 2) * 0.2, e.type === "burner" ? 175 : 190, { dmg: e.type === "burner" ? 11 : 9, col: e.type === "burner" ? "#ffb544" : "#ff9a4a", grav: 0, type: "shot", r: 5 });
          e.attackCd = e.type === "burner" ? 1.9 : 2.2; if (dist < 300) AU.sfx("bossSpit");
        }
        if (e.type === "ashwing" && e.attackCd <= 0 && dist < 360) {
          const base = Math.atan2((P.y - 12) - (e.y - e.h * 0.6), P.x - e.x);
          enemyShoot(e, base, 205, { dmg: e.hard ? 13 : 11, col: "#ff9a4a", grav: 20, type: "shot", r: 4.4 });
          e.attackCd = e.hard ? 1.7 : 2.1; if (dist < 320) AU.sfx("bossSpit");
        }
      } else { e.vx = Math.cos(S.animT * 0.8 + e.phase) * 22; e.vy = Math.sin(S.animT * 1.3 + e.phase) * 16; }
      const nx = e.x + e.vx * dt, ny = e.y + e.vy * dt;
      if (tileAtPointSolid(nx, e.y)) e.vx *= -0.5; else e.x = nx;
      if (tileAtPointSolid(e.x, ny)) e.vy *= -0.5; else e.y = ny;
      if (isPlaying() && !P.dead && overlapsPlayer(e)) {
        if (hurtPlayer(e.type === "imp" || e.type === "burner" ? 10 : e.type === "glowmoth" ? 8 : 12, e.x, 150)) burst(e.x, e.y - 8, 6, ["#ffb544", "#fff3c4"], { speed: 90, life: 0.35, size: 2.2, grav: 140 });
        if (e.type === "wraith" && Math.random() < 0.5) e.x += (Math.random() < 0.5 ? -1 : 1) * 70;
      }
      if (isPlaying() && dist > 720) enemies.splice(i, 1);
      return;
    }
    // ground hunters: walker, skeleton and antlion
    e.walkT = (e.walkT || 0) + dt * (Math.abs(e.vx) * 0.14 + 0.4);
    e.attackCd = Math.max(0, e.attackCd - dt);
    e.vy += GRAV * dt; if (e.vy > MAXFALL) e.vy = MAXFALL;
    if (e.hitStun > 0) { collideMove(e, dt, true); return; }
    e.t -= dt;
    const spd = e.hard ? 1.3 : 1;
    if (aggro) {
      e.dir = dx >= 0 ? 1 : -1;
      if (e.type === "skeleton") {
        if (Math.abs(dx) < 120) e.vx = -e.dir * 52 * spd;
        else if (Math.abs(dx) > 230) e.vx = e.dir * 52 * spd;
        else e.vx *= Math.exp(-6 * dt);
        if (e.attackCd <= 0 && Math.abs(dy) < 110 && Math.abs(dx) < 360) {
          const base = Math.atan2((P.y - 12) - (e.y - 20), P.x - e.x);
          enemyShoot(e, base, 205, { dmg: e.hard ? 12 : 9, col: "#e4dcc4", grav: 90, type: "shot", r: 4.4 });
          e.attackCd = e.hard ? 1.5 : 1.9; if (dist < 320) AU.sfx("bow");
        }
      } else if (e.type === "antlion") {
        if (Math.abs(dx) < 150) e.vx = -e.dir * 40; else if (Math.abs(dx) > 260) e.vx = e.dir * 46; else e.vx = e.dir * 16;
        if (e.attackCd <= 0 && Math.abs(dy) < 130 && Math.abs(dx) < 380) {
          const base = Math.atan2((P.y - 8) - (e.y - 16), P.x - e.x);
          enemyShoot(e, base, 240, { dmg: 10, col: "#d8b46a", grav: 420, type: "rock", r: 6 });
          e.attackCd = 2.1; if (dist < 330) AU.sfx("rock");
        }
      } else if (e.type === "bogling") {
        if (e.onGround) {
          e.squash = Math.min(1, (e.squash || 0) + dt * 8); e.vx *= Math.exp(-8 * dt);
          if (e.attackCd <= 0 && Math.abs(dx) < 190) { e.vx = e.dir * 118 * spd; e.vy = -262; e.onGround = false; e.attackCd = rand(0.9, 1.35); if (dist < 240) AU.sfx("jumpEnemy"); }
        }
      } else if (e.type === "reedspitter") {
        if (Math.abs(dx) < 130) e.vx = -e.dir * 44; else if (Math.abs(dx) > 230) e.vx = e.dir * 50 * spd; else e.vx *= Math.exp(-6 * dt);
        if (e.attackCd <= 0 && Math.abs(dy) < 110 && Math.abs(dx) < 350) {
          const base = Math.atan2((P.y - 10) - (e.y - 18), P.x - e.x);
          enemyShoot(e, base, 215, { dmg: e.hard ? 12 : 10, col: "#b8e08a", grav: 70, type: "shot", r: 4.6 });
          e.attackCd = e.hard ? 1.6 : 2.0; if (dist < 300) AU.sfx("bow", { vol: 0.05 });
        }
      } else if (e.type === "cinderling") {
        if (Math.abs(dx) > 2) e.vx = e.dir * 92 * spd; else e.vx *= Math.exp(-8 * dt);
        if (e.onGround && Math.abs(dx) < 30 && Math.abs(dy) < 40) { e.vy = -205; e.vx += e.dir * 60; e.onGround = false; }
      } else if (e.type === "slagbeast") {
        if (e.state !== "charge" && Math.abs(dx) < 170 && Math.abs(dy) < 60) { e.state = "charge"; e.t = 0.7; e.dir = dx >= 0 ? 1 : -1; }
        if (e.state === "charge") { e.vx = e.dir * 128 * spd; if (e.t <= 0 || Math.abs(dx) < 14) e.state = "walk"; }
        else if (Math.abs(dx) > 6) e.vx = e.dir * 42;
      } else {
        if (Math.abs(dx) > 4) e.vx = e.dir * 62 * spd; else e.vx *= Math.exp(-8 * dt);
        if (e.onGround && Math.abs(dx) > 18) {
          const ax = Math.floor((e.x + e.dir * 14) / TILE), ay = Math.floor((e.y - 4) / TILE), below = Math.floor((e.y + 4) / TILE);
          if (HW.isSolid(world, ax, ay - 1) || !HW.isSolid(world, ax, below + 1)) { e.vy = -250; e.onGround = false; }
        }
      }
    } else {
      if (e.t <= 0) { if (Math.random() < 0.5) { e.dir = -e.dir; e.facing = e.dir; } e.vx = e.dir * 26; e.t = rand(1.6, 3.0); }
    }
    e.facing = e.dir;
    collideMove(e, dt, true);
    if (aggro && overlapsPlayer(e) && e.type !== "antlion") {
      if (hurtPlayer(e.type === "walker" || e.type === "cinderling" ? 11 : e.type === "raider" ? 12 : e.type === "bogling" ? 10 : e.type === "slagbeast" ? 14 : 8, e.x, 150)) burst(e.x, e.y - 16, 6, ["#a94a3a", "#e4dcc4"], { speed: 90, life: 0.35, size: 2.2, grav: 180 });
    }
    if (isPlaying() && dist > 900) enemies.splice(i, 1);
  }
  function updateEnemies(dt) {
    for (let i = enemies.length - 1; i >= 0; i--) {
      const e = enemies[i];
      if (e.dead) { e.deadT = (e.deadT == null ? 0.42 : e.deadT) - dt; if (e.deadT <= 0) enemies.splice(i, 1); continue; }
      if (e.flash > 0) e.flash -= dt;
      if (e.hitStun > 0) e.hitStun -= dt;
      if (e.lash > 0) e.lash -= dt;
      if (e.blood && Math.random() < dt * 5) burst(e.x + rand(-6, 6), e.y - rand(4, e.h + 4), 1, ["#ff6a5a", "#ffd0c0"], { speed: 30, up: 40, life: 0.5, size: 2.0, grav: -20, glow: true });
      const dx = P.x - e.x, dy = (P.y - 11) - (e.y - e.h * 0.5), dist = Math.hypot(dx, dy);
      if (e.type === "mossback") {
        e.t -= dt; e.walkT = (e.walkT || 0) + dt * 4;
        if (e.onGround) {
          e.squash = Math.min(1, e.squash + dt * 7); e.vx *= Math.exp(-7 * dt);
          if (e.t <= 0) { e.t = rand(1.1, 2.8); if (Math.random() < 0.45) e.dir = -e.dir; e.vx = e.dir * 42; e.vy = -168; e.onGround = false; e.squash = 0; }
        } else e.squash = Math.max(0, e.squash - dt * 5);
        e.vy += GRAV * dt; collideMove(e, dt, true); e.facing = e.dir;
        continue;
      }
      if (e.type === "duskwing") {
        e.t -= dt; e.facing = dx >= 0 ? 1 : -1;
        if (e.hitStun > 0) {
          // knocked back; no tile clip
          const nx = e.x + e.vx * dt, ny = e.y + e.vy * dt;
          if (!tileAtPointSolid(nx, e.y)) e.x = nx; if (!tileAtPointSolid(e.x, ny)) e.y = ny;
          e.vx *= Math.exp(-4 * dt); e.vy *= Math.exp(-4 * dt);
          continue;
        }
        e.phase += dt;
        const aggro = isPlaying() && dist < 300 && !P.dead;
        if (aggro) {
          if (e.state === "swoop") {
            const sp = 104 + (e.maxHp === 22 ? 0 : 20);
            e.vx += ((dx / (dist || 1)) * sp - e.vx) * Math.min(1, dt * 2.6);
            e.vy += ((dy / (dist || 1)) * sp - e.vy) * Math.min(1, dt * 2.6);
            if (e.t <= 0) { e.state = "idle"; e.t = rand(1.2, 2.1); e.hx = null; }
          } else {
            if (e.hx == null || e.t < -4) { e.hx = P.x + rand(-75, 75); e.hy = P.y - 42 + rand(-22, 18); }
            e.vx += ((e.hx - e.x) * 1.1 - e.vx) * Math.min(1, dt * 1.8);
            e.vy += ((e.hy - e.y) * 1.3 - e.vy) * Math.min(1, dt * 2.0);
            if (e.t <= 0) { e.state = "swoop"; e.t = 0.7; if (dist < 240) AU.sfx("bat"); }
          }
        } else {
          e.vx = Math.cos(S.animT * 0.8 + e.phase) * 26; e.vy = Math.sin(S.animT * 1.5 + e.phase) * 18;
          if (isPlaying() && dist > 560) { enemies.splice(i, 1); continue; }
        }
        const nx = e.x + e.vx * dt, ny = e.y + e.vy * dt;
        if (tileAtPointSolid(nx, e.y)) { e.vx *= -0.7; } else e.x = nx;
        if (tileAtPointSolid(e.x, ny)) { e.vy *= -0.6; if (e.state === "swoop") { e.state = "idle"; e.t = rand(0.8, 1.4); } } else e.y = ny;
        if (isPlaying() && !P.dead && overlapsPlayer(e)) { if (hurtPlayer(8, e.x, 120)) burst(e.x, e.y, 6, ["#ff6fd8", "#3e2c68"], { speed: 90, life: 0.35, size: 2.0, grav: 140 }); }
        continue;
      }
      if (EXTRA_ENEMY_TYPES.indexOf(e.type) >= 0) { updateExtraEnemy(e, i, dt, dx, dy, dist, isPlaying() && !P.dead && dist < 310 && Math.abs(dy) < 180); continue; }
      // ground enemies: bramble and husk
      e.walkT = (e.walkT || 0) + dt * Math.abs(e.vx) * 0.14;
      const aggro = isPlaying() && !P.dead && dist < 290 && Math.abs(dy) < 130;
      if (e.hitStun > 0) {
        // knocked back, just physics
      } else if (e.type === "bramble") {
        if (e.onGround) {
          e.squash = Math.min(1, e.squash + dt * 7); e.vx *= Math.exp(-9 * dt);
          e.t -= dt;
          if (e.t <= 0) {
            if (aggro) { e.dir = dx >= 0 ? 1 : -1; e.vx = e.dir * 78; e.t = rand(0.9, 1.35); }
            else { if (Math.random() < 0.5) e.dir = -e.dir; e.vx = e.dir * 44; e.t = rand(1.8, 3.4); }
            e.vy = -252; e.onGround = false; e.squash = 0; if (dist < 260) AU.sfx("jumpEnemy");
          }
        } else e.squash = Math.max(0, e.squash - dt * 5);
        e.facing = dx >= 0 ? 1 : -1;
        e.vy += GRAV * dt; if (e.vy > MAXFALL) e.vy = MAXFALL;
        collideMove(e, dt, true);
        if (e.onGround) e.facing = dx >= 0 ? 1 : -1;
        if (aggro && overlapsPlayer(e)) { if (hurtPlayer(9, e.x, 140)) { burst(e.x, e.y - 7, 5, ["#8cdc78", "#fff3c4"], { speed: 80, life: 0.3, size: 2.0, grav: 160 }); } }
      } else if (e.type === "husk") {
        e.attackCd = Math.max(0, e.attackCd - dt);
        if (e.state === "tele") {
          e.vx *= Math.exp(-10 * dt); e.facing = e.dir;
          e.t -= dt;
          if (e.t <= 0) { e.state = "lunge"; e.t = 0.52; e.vx = e.dir * 158; e.vy = -95; e.onGround = false; }
        } else if (e.state === "lunge") {
          e.t -= dt; e.facing = e.dir;
          if (e.t <= 0) { e.state = "recover"; e.t = 0.72; e.vx *= 0.3; }
        } else if (e.state === "recover") {
          e.t -= dt; e.vx *= Math.exp(-8 * dt); if (e.t <= 0) { e.state = "idle"; e.t = rand(0.35, 0.8); }
        } else {
          e.t -= dt; e.vx *= Math.exp(-7 * dt);
          if (e.t <= 0) {
            if (aggro) { e.dir = dx >= 0 ? 1 : -1; if (Math.abs(dx) < 150 && Math.abs(dy) < 70) { e.state = "tele"; e.t = 0.62; e.vx = 0; e.facing = e.dir; } else { e.vx = e.dir * 30; e.t = 0.5; } }
            else { if (Math.random() < 0.4) e.dir = -e.dir; e.vx = e.dir * 16; e.t = rand(1.4, 2.8); }
          }
          e.facing = e.dir;
        }
        e.vy += GRAV * dt; if (e.vy > MAXFALL) e.vy = MAXFALL;
        collideMove(e, dt, true);
        if (aggro && overlapsPlayer(e)) {
          const dmg = e.state === "lunge" ? 16 : 8;
          if (hurtPlayer(dmg, e.x, e.state === "lunge" ? 210 : 140)) burst(e.x, e.y - 16, 6, ["#ff9a3c", "#d9e1e2"], { speed: 95, life: 0.35, size: 2.2, grav: 180 });
        }
        if (isPlaying() && dist > 900) { enemies.splice(i, 1); continue; }
      }
    }
  }
  function tileAtPointSolid(x, y) { return HW.isSolid(world, Math.floor(x / TILE), Math.floor(y / TILE)); }

  /* ---------------------------------------------------------------- boss + projectiles */
  function showBossBar() {
    if (!S.boss) return; showScreen(D.bossBar, true);
    D.bossBar.classList.toggle("enraged", !!S.boss.enraged);
    elText(D.bossName, bossNameOf(S.boss));
    elText(D.bossPhase, S.boss.enraged ? "ENRAGED" : "AWAKENED");
    D.bossFill.style.width = Math.max(0, S.boss.hp / S.boss.maxHp * 100).toFixed(1) + "%";
  }
  function groundYAt(x, fromY) {
    const tx = clamp(Math.floor(x / TILE), 6, W - 7);
    let sy = fromY != null ? Math.floor(fromY / TILE) : Math.floor((P ? P.y : H * TILE - 200) / TILE) - 4;
    sy = clamp(sy, 10, H - 6);
    for (let dy = -10; dy <= 90; dy++) {
      const ty = sy + dy; if (ty < 8 || ty >= H - 4) continue;
      const id = HW.getTile(world, tx, ty), up = HW.getTile(world, tx, ty - 1);
      if (TILES[id] && TILES[id].solid && id !== T.THORN && id !== T.TEMPLE_BRICK && up !== T.WATER && !(TILES[up] && TILES[up].solid)) return ty * TILE;
    }
    return null;
  }
  function spawnBoss(key, opts) {
    if (S.boss && !S.boss.dead) return S.boss;
    if (typeof key === "number") { const hpv = key; const q = opts; opts = { hp: hpv, quiet: q === true }; key = "warden"; }
    if (typeof opts === "boolean") opts = { quiet: opts };
    opts = opts || {};
    const variant = BOSSES[key] ? key : "warden";
    const def = BOSSES[variant];
    const isFly = def.kind === "eye" || def.kind === "skull" || def.kind === "maw" || def.kind === "seraph";
    const px = P ? P.x : world.spawn.x, py = P ? P.y : world.spawn.y;
    const side = P && P.facing > 0 ? 1 : -1;
    let bx, by, floorY = null, arenaL, arenaR;
    if (variant === "warden") {
      floorY = world.floorY * TILE;
      arenaL = (world.sx - 12) * TILE; arenaR = (world.sx + 12) * TILE;
      bx = clamp((world.sx + 5) * TILE + 8, arenaL + 44, arenaR - 44);
      if (P && Math.abs(P.x - bx) < 62) bx = clamp((world.sx - 6) * TILE, arenaL + 44, arenaR - 44);
      by = floorY;
    } else if (def.kind === "golem" || def.kind === "widow" || def.kind === "cinderhorn") {
      bx = clamp(px + side * 230, 10 * TILE, (W - 10) * TILE);
      floorY = groundYAt(bx, py) || py;
      by = floorY;
      arenaL = Math.max(8 * TILE, px - 22 * TILE); arenaR = Math.min((W - 8) * TILE, px + 22 * TILE);
    } else if (def.kind === "worm") {
      bx = clamp(px + side * 190, 10 * TILE, (W - 10) * TILE);
      floorY = groundYAt(px, py) || py;
      by = (groundYAt(bx, py) || floorY) - 30;
      arenaL = Math.max(8 * TILE, px - 26 * TILE); arenaR = Math.min((W - 8) * TILE, px + 26 * TILE);
    } else {
      bx = clamp(px + side * (def.twin ? 120 : 190), 10 * TILE, (W - 10) * TILE);
      by = clamp(py - 150, 50, H * TILE - 140);
      floorY = groundYAt(bx, py) || py;
      arenaL = Math.max(8 * TILE, px - 30 * TILE); arenaR = Math.min((W - 8) * TILE, px + 30 * TILE);
    }
    const hp = opts.hp || def.hp;
    const B = {
      variant: variant, kind: def.kind, name: def.name, x: bx, y: by,
      w: def.kind === "maw" ? 74 : def.kind === "worm" ? 34 : def.kind === "eye" ? (def.twin ? 66 : 58) : def.kind === "skull" ? 58 : def.kind === "widow" ? 56 : def.kind === "cinderhorn" ? 70 : def.kind === "seraph" ? 64 : 72,
      h: def.kind === "maw" ? 128 : def.kind === "worm" ? 28 : def.kind === "eye" ? 56 : def.kind === "skull" ? 58 : def.kind === "widow" ? 48 : def.kind === "cinderhorn" ? 60 : def.kind === "seraph" ? 62 : 92,
      hp: hp, maxHp: hp, state: "intro", t: 0, facing: P && P.x < bx ? -1 : 1, flash: 0, enraged: false, attackIdx: 0, dead: false,
      arenaL: arenaL, arenaR: arenaR, floorY: floorY || py, vx: 0, vy: 0, twin: !!def.twin, prime: !!def.prime, iron: !!def.iron,
      lookX: 0, lookY: 0, cd: 0.6, dirX: 1, dirY: 1, phase: rand(0, TAU), segs: null, speed: def.speed || 1, dmg: def.dmg || 16, victory: false
    };
    B.victory = variant === "warden";
    if (def.kind === "worm") {
      B.segs = [];
      const n = def.iron ? 16 : 12;
      for (let i = 0; i < n; i++) B.segs.push({ x: bx, y: by + i * 22, r: i === 0 ? (def.iron ? 24 : 20) : 17 - Math.min(9, i * 0.5), flash: 0 });
      B.h = 26;
    }
    S.boss = B;
    elText(D.bossCardKicker, def.kicker || ""); elText(D.bossCardTitle, def.name || ""); elText(D.bossCardSub, def.sub || "");
    if (!opts.quiet) {
      AU.sfx("bossRoar"); AU.sfx("bossCard"); showBossCard(); cam.shake = Math.max(cam.shake, 13); S.hitstop = Math.max(S.hitstop, 0.14);
      burst(B.x, B.y - (isFly ? 0 : 50), 24, ["#ffcf5c", "#ff8a3c", "#6a4a2f", "#9fe08a"], { speed: 170, life: 0.8, size: 3.0, grav: isFly ? -10 : 120 });
    }
    D.bossBar.classList.remove("enraged"); AU.enraged = false;
    showBossBar(); AU.setScene("boss"); S.lastScene = "boss"; S.lightDirty = true; world.lightUpdated = false;
    return S.boss;
  }
  function chooseBossAttack(B) {
    const seq = B.kind === "golem" ? [0, 2, 1, 0, 3, 2, 1] : [0, 1, 0, 3, 1, 0, 3, 1, 3];
    let atk = seq[B.attackIdx % seq.length]; B.attackIdx++;
    if (atk === 3 && Math.abs(P.x - B.x) < 78) atk = 0;
    B.state = atk === 0 ? "slamTele" : atk === 1 ? "spitTele" : atk === 2 ? "rockTele" : "chargeTele";
    B.t = 0; if (atk === 3) B.facing = P.x < B.x ? -1 : 1;
  }
  function doBossSlam(B) {
    cam.shake = Math.max(cam.shake, 12); AU.sfx("bossSlam"); S.hitstop = Math.max(S.hitstop, 0.04);
    const fy = B.y;
    burst(B.x - 18, fy - 4, 10, ["#cbb896", "#8e7b60", "#ffe0a0"], { speed: 130, life: 0.55, size: 2.8, grav: 280, angle: -Math.PI / 2, spread: 1.3 });
    burst(B.x + 18, fy - 4, 10, ["#cbb896", "#8e7b60", "#ffe0a0"], { speed: 130, life: 0.55, size: 2.8, grav: 280, angle: -Math.PI / 2, spread: 1.3 });
    const sp = (B.enraged ? 236 : 192) * (B.speed || 1);
    const dmg = Math.round((B.dmg || 18) * 0.85);
    projectiles.push({ type: "shock", x: B.x - 24, y: fy - 8, vx: -sp, vy: 0, r: 12, dmg: dmg, life: 2.4, dir: -1 });
    projectiles.push({ type: "shock", x: B.x + 24, y: fy - 8, vx: sp, vy: 0, r: 12, dmg: dmg, life: 2.4, dir: 1 });
    if (B.enraged) {
      const d = P.x < B.x ? -1 : 1;
      projectiles.push({ type: "shock", x: B.x + d * 18, y: fy - 8, vx: d * sp * 0.8, vy: 0, r: 12, dmg: Math.round(dmg * 0.85), life: 2.0, dir: d });
    }
  }
  function doBossSpit(B) {
    AU.sfx("bossSpit"); cam.shake = Math.max(cam.shake, 5);
    const n = B.enraged ? 7 : 5, T = 0.96;
    const dx = (P.x - B.x) * 0.95, dy = (P.y - 12) - (B.y - 58);
    const baseVx = clamp(dx / T, -330, 330), baseVy = clamp(dy / T - 0.5 * 620 * T, -530, -200);
    const dmg = Math.round((B.dmg || 16) * 0.55);
    for (let i = 0; i < n; i++) {
      const k = i - (n - 1) / 2;
      projectiles.push({ type: "seed", x: B.x + B.facing * 8, y: B.y - 58, vx: baseVx + k * 27 + rand(-12, 12), vy: baseVy + (i % 2 ? -24 : 14), r: 6, dmg: dmg, life: 3.4, grav: 620, phase: rand(0, 6) });
    }
    burst(B.x + B.facing * 8, B.y - 58, 10, ["#ffda7c", "#e28b36", "#fff0b2"], { speed: 100, life: 0.4, size: 2.4, grav: 80, glow: true });
  }
  function doBossRocks(B) {
    AU.sfx("bossSpit"); cam.shake = Math.max(cam.shake, 4);
    const n = B.enraged ? 5 : 3;
    for (let i = 0; i < n; i++) {
      const tx = P.x + (i - (n - 1) / 2) * 58 + rand(-22, 22), ty = P.y - 8;
      const sx0 = B.x + rand(-20, 20), sy0 = B.y - 104;
      const Tf = clamp(0.95 + i * 0.07, 0.8, 1.4);
      projectiles.push({ type: "rock", x: sx0, y: sy0, vx: clamp((tx - sx0) / Tf, -360, 360), vy: (ty - sy0) / Tf - 0.5 * 560 * Tf, r: 10, dmg: Math.round((B.dmg || 24) * 0.65), life: 3.2, grav: 560 });
    }
    burst(B.x, B.y - 104, 12, ["#8e8e76", "#5c5c4c", "#c8c0a0"], { speed: 120, life: 0.5, size: 2.6, grav: 260 });
  }
  function fireEyeVolley(B, n) {
    AU.sfx("bossSpit"); cam.shake = Math.max(cam.shake, 5);
    const base = Math.atan2((P.y - 12) - B.y, P.x - B.x);
    const sm = (B.enraged ? 1.2 : 1) * (B.speed || 1);
    for (let i = 0; i < n; i++) {
      const a = base + (i - (n - 1) / 2) * (Math.PI * 2 / n) * 0.5 + rand(-0.06, 0.06);
      projectiles.push({ type: "eye", x: B.x + Math.cos(a) * 20, y: B.y + Math.sin(a) * 20, vx: Math.cos(a) * 178 * sm, vy: Math.sin(a) * 178 * sm, r: 5, dmg: Math.round((B.dmg || 16) * 0.55), life: 3.4, grav: 0, col: B.twin ? "#ff5a3a" : "#ff5ad0" });
    }
    burst(B.x, B.y, 12, ["#ff7ad8", "#c08cff", "#fff"], { speed: 110, life: 0.45, size: 2.4, grav: 0, glow: true });
  }
  function updateEyeBoss(B, dt, alive, lx, ly, ll) {
    const enr = B.enraged, sm = (enr ? 1.25 : 1) * (B.speed || 1);
    const hoverY = (P ? P.y - 150 : B.y) + Math.sin(S.animT * 1.6 + B.phase) * 16;
    switch (B.state) {
      case "idle": {
        const tx = clamp(P.x + Math.sin(S.animT * 0.9 + B.phase) * 120, B.arenaL, B.arenaR);
        B.x += clamp(tx - B.x, -160 * sm * dt, 160 * sm * dt);
        B.y += clamp(hoverY - B.y, -140 * sm * dt, 140 * sm * dt);
        B.facing = P.x < B.x ? -1 : 1;
        if (B.t > (enr ? 0.75 : 1.05) && alive) {
          if ((B.attackIdx % 3) === 2) { B.state = "spitTele"; B.t = 0; }
          else { B.state = "dashTele"; B.t = 0; B.aimX = lx / (ll || 1); B.aimY = ly / (ll || 1); AU.sfx("bossLunge"); }
          B.attackIdx++;
        }
        break; }
      case "spitTele": if (B.t > 0.45 / sm) { B.state = "recover"; B.t = 0; fireEyeVolley(B, enr ? 8 : 6); } break;
      case "dashTele":
        if (Math.random() < dt * 24) burst(B.x + rand(-20, 20), B.y + rand(-18, 18), 1, ["#ff7ad8", "#c08cff", "#fff"], { speed: 70, life: 0.4, size: 2.2, grav: 0, glow: true });
        if (B.t > 0.5 / sm) { B.state = "dash"; B.t = 0; B.dvx = B.aimX * 380 * sm; B.dvy = B.aimY * 380 * sm; AU.sfx("swingHeavy"); }
        break;
      case "dash": {
        B.x += B.dvx * dt; B.y += B.dvy * dt;
        if (Math.random() < dt * 30) burst(B.x, B.y, 1, ["#ff7ad8", "#c08cff"], { speed: 40, life: 0.4, size: 2.4, grav: 0, glow: true });
        const hitR = B.twin ? 48 : 34;
        if (alive && Math.hypot(P.x - B.x, (P.y - 12) - B.y) < hitR) hurtPlayer(B.dmg, B.x, 230);
        if (B.t > 0.62 || B.y < 20 || B.y > B.floorY - 24 || B.x < B.arenaL || B.x > B.arenaR) { B.state = "recover"; B.t = 0; }
        break; }
      case "recover": if (B.t > (enr ? 0.4 : 0.62)) { B.state = "idle"; B.t = 0; } break;
      default: B.state = "idle"; B.t = 0;
    }
    B.x = clamp(B.x, B.arenaL, B.arenaR); B.y = clamp(B.y, 24, Math.max(70, B.floorY - 44));
  }
  function updateSkullBoss(B, dt, alive, lx, ly, ll) {
    const enr = B.enraged, sm = (enr ? 1.25 : 1) * (B.speed || 1);
    const shotCol = B.prime ? "#ffb544" : "#e4dcc4";
    switch (B.state) {
      case "idle": {
        const tx = clamp(P.x + (P.x > B.x ? -1 : 1) * 150, B.arenaL, B.arenaR);
        const ty = clamp(P.y - 120 + Math.sin(S.animT * 1.4 + B.phase) * 26, 40, Math.max(90, B.floorY - 70));
        B.x += clamp(tx - B.x, -130 * sm * dt, 130 * sm * dt);
        B.y += clamp(ty - B.y, -110 * sm * dt, 110 * sm * dt);
        B.facing = P.x < B.x ? -1 : 1;
        if (B.t > (enr ? 0.8 : 1.15) && alive) {
          const roll = B.prime ? (B.attackIdx % 3) : (B.attackIdx % 2);
          if (roll === 0) { B.state = "blink"; B.t = 0; AU.sfx("summon"); }
          else if (roll === 1) { B.state = "volleyTele"; B.t = 0; }
          else { B.state = "dashTele"; B.t = 0; B.aimX = lx / (ll || 1); B.aimY = ly / (ll || 1); AU.sfx("bossLunge"); }
          B.attackIdx++;
        }
        break; }
      case "blink": if (B.t > 0.34) {
          B.x = clamp(P.x + (Math.random() < 0.5 ? -1 : 1) * rand(130, 190), B.arenaL, B.arenaR);
          B.y = clamp(P.y - rand(95, 150), 40, Math.max(100, B.floorY - 60));
          burst(B.x, B.y, 16, B.prime ? ["#aab6c4", "#ffb544", "#fff"] : ["#e4dcc4", "#7fe6ff", "#fff"], { speed: 120, life: 0.5, size: 2.4, grav: 0, glow: true });
          B.state = "volley"; B.t = 0; AU.sfx("summon"); }
        break;
      case "volleyTele": if (B.t > 0.42 / sm) { B.state = "volley"; B.t = 0; B.cd = 0; } break;
      case "volley": {
        B.cd -= dt;
        if (B.cd <= 0) {
          const n = enr ? 5 : 3, base = Math.atan2(ly, lx);
          for (let i = 0; i < n; i++) { const a = base + (i - (n - 1) / 2) * 0.22; projectiles.push({ type: "shot", x: B.x + Math.cos(a) * 20, y: B.y + 14 + Math.sin(a) * 14, vx: Math.cos(a) * 210 * sm, vy: Math.sin(a) * 210 * sm, r: 5, dmg: Math.round((B.dmg || 20) * 0.55), life: 3.2, grav: 0, col: shotCol }); }
          AU.sfx("bossSpit"); B.cd = 0.26;
        }
        if (B.t > 0.75) { B.state = "recover"; B.t = 0; }
        break; }
      case "dashTele": if (B.t > 0.5 / sm) { B.state = "dash"; B.t = 0; B.dvx = B.aimX * 400 * sm; B.dvy = B.aimY * 400 * sm; AU.sfx("swingHeavy"); } break;
      case "dash":
        B.x += B.dvx * dt; B.y += B.dvy * dt;
        if (alive && Math.hypot(P.x - B.x, (P.y - 12) - (B.y + 4)) < 40) hurtPlayer(B.dmg, B.x, 240);
        if (Math.random() < dt * 22) burst(B.x, B.y + 4, 1, ["#c8ccd4", "#fff"], { speed: 40, life: 0.35, size: 2.2, grav: 0 });
        if (B.t > 0.62 || B.x <= B.arenaL || B.x >= B.arenaR || B.y < 30 || B.y > B.floorY - 44) { B.state = "recover"; B.t = 0; cam.shake = Math.max(cam.shake, 6); }
        break;
      case "recover": if (B.t > (enr ? 0.42 : 0.66)) { B.state = "idle"; B.t = 0; } break;
      default: B.state = "idle"; B.t = 0;
    }
    B.x = clamp(B.x, B.arenaL, B.arenaR); B.y = clamp(B.y, 30, Math.max(90, B.floorY - 40));
  }
  /* Expansion II bosses: the Reed Widow (marsh), Cinderhorn (waste) and the Glass Seraph (night sky). */
  function updateWidowBoss(B, dt, alive, lx, ly, ll) {
    const enr = B.enraged, sm = (enr ? 1.22 : 1) * (B.speed || 1);
    const webCol = "#d8c8ff";
    switch (B.state) {
      case "idle": {
        const tx = clamp(P.x + (P.x < B.x ? 1 : -1) * 150 + Math.sin(S.animT * 1.4 + B.phase) * 40, B.arenaL + 40, B.arenaR - 40);
        B.x += clamp(tx - B.x, -120 * sm * dt, 120 * sm * dt);
        B.vx = 0; B.facing = P.x < B.x ? -1 : 1;
        if (B.t > (enr ? 0.6 : 0.95) && alive) {
          const roll = B.attackIdx % 4; B.attackIdx++;
          if (roll === 0 || roll === 2) { B.state = "leapTele"; B.t = 0; B.aimX = lx; AU.sfx("bossLunge"); }
          else if (roll === 1) { B.state = "webTele"; B.t = 0; }
          else { B.state = "brood"; B.t = 0; }
        }
        break; }
      case "leapTele":
        B.vx = 0;
        if (Math.random() < dt * 22) burst(B.x + rand(-24, 24), B.y - 6, 1, [webCol, "#8a6ad8"], { speed: 60, up: 40, life: 0.4, size: 2.2, grav: 120, glow: true });
        if (B.t > 0.48 / sm) {
          B.state = "leap"; B.t = 0; B.onGround = false;
          B.vx = clamp((P.x - B.x) / 0.72, -360, 360) * sm; B.vy = -330; AU.sfx("swingHeavy");
        }
        break;
      case "leap": {
        B.vy += 900 * dt; B.x += B.vx * dt; B.y += B.vy * dt;
        if (B.y >= B.floorY) {
          B.y = B.floorY; B.vy = 0; B.vx = 0; B.state = "recover"; B.t = 0;
          cam.shake = Math.max(cam.shake, 9); AU.sfx("bossSlam");
          const n = enr ? 8 : 6, sp = 170 * sm;
          for (let i = 0; i < n; i++) { const a = Math.PI + (i / (n - 1)) * Math.PI; projectiles.push({ type: "shot", x: B.x + Math.cos(a) * 20, y: B.y - 10, vx: Math.cos(a) * sp, vy: -Math.abs(Math.sin(a)) * sp * 0.85, r: 5, dmg: Math.round((B.dmg || 20) * 0.55), life: 2.4, grav: 420, col: webCol }); }
          burst(B.x, B.y - 6, 14, ["#c8b896", webCol, "#8a6ad8"], { speed: 130, life: 0.55, size: 2.6, grav: 240, angle: -Math.PI / 2, spread: 1.3 });
        }
        break; }
      case "webTele": B.vx = 0; if (B.t > 0.42 / sm) { B.state = "web"; B.t = 0; B.cd = 0; } break;
      case "web": {
        B.cd -= dt;
        if (B.cd <= 0) {
          const n = enr ? 5 : 3, base = Math.atan2(ly, lx);
          for (let i = 0; i < n; i++) { const a = base + (i - (n - 1) / 2) * 0.2; projectiles.push({ type: "shot", x: B.x + Math.cos(a) * 22, y: B.y - 30 + Math.sin(a) * 12, vx: Math.cos(a) * 235 * sm, vy: Math.sin(a) * 235 * sm, r: 5, dmg: Math.round((B.dmg || 20) * 0.5), life: 2.6, grav: 0, col: webCol }); }
          AU.sfx("bossSpit"); B.cd = 0.24;
        }
        if (B.t > 0.72) { B.state = "recover"; B.t = 0; }
        break; }
      case "brood": {
        B.vx = 0;
        if (B.t > 0.5) {
          const n = enr ? 3 : 2;
          for (let i = 0; i < n; i++) { const e = makeEnemy("bogling", B.x + rand(-70, 70), B.y - 6); if (S.flags.hardmode) { e.hard = true; e.hp = Math.round(e.hp * 1.4); e.maxHp = e.hp; } enemies.push(e); }
          burst(B.x, B.y - 20, 16, [webCol, "#8a6ad8", "#ffffff"], { speed: 110, life: 0.5, size: 2.4, grav: 120, glow: true });
          B.state = "recover"; B.t = 0;
        }
        break; }
      case "recover": B.vx = 0; if (B.t > (enr ? 0.32 : 0.48)) { B.state = "idle"; B.t = 0; } break;
      default: B.state = "idle"; B.t = 0;
    }
    B.x = clamp(B.x, B.arenaL, B.arenaR);
    if (B.state !== "leap") B.y = B.floorY || B.y;
    if (alive && B.state !== "leap" && Math.abs(P.x - B.x) < 30 && Math.abs(P.y - B.y) < 70) hurtPlayer(Math.round((B.dmg || 20) * 0.5), B.x, 160);
  }
  function updateCinderhornBoss(B, dt, alive, lx, ly, ll) {
    const enr = B.enraged, sm = (enr ? 1.18 : 1) * (B.speed || 1);
    const fire = "#ffb04a";
    switch (B.state) {
      case "idle": {
        B.vx = 0;
        const tx = clamp(P.x + (P.x > B.x ? -1 : 1) * 190, B.arenaL + 46, B.arenaR - 46);
        B.x += clamp(tx - B.x, -70 * sm * dt, 70 * sm * dt);
        B.facing = P.x < B.x ? -1 : 1;
        if (B.t > (enr ? 0.62 : 0.95) && alive) {
          const roll = B.attackIdx % 4; B.attackIdx++;
          if (roll === 0 || roll === 3) { B.state = "chargeTele"; B.t = 0; B.facing = P.x < B.x ? -1 : 1; AU.sfx("bossRoar"); }
          else if (roll === 1) { B.state = "rainTele"; B.t = 0; }
          else { B.state = "slamTele"; B.t = 0; }
        }
        break; }
      case "chargeTele":
        B.vx = 0;
        if (Math.random() < dt * 26) burst(B.x + rand(-26, 26), B.y - 6, 1, [fire, "#ff6a1c", "#6a5048"], { speed: 70, up: 40, life: 0.4, size: 2.4, grav: 140, glow: true });
        if (B.t > 0.52 / sm) { B.state = "charge"; B.t = 0; B.dvx = B.facing * 470 * sm; AU.sfx("bossLunge"); }
        break;
      case "charge": {
        B.x += B.dvx * dt;
        if (Math.random() < dt * 40) burst(B.x, B.y - 10, 2, [fire, "#6a5048", "#ff6a1c"], { speed: 80, up: 50, life: 0.45, size: 2.6, grav: 200, glow: true });
        if (alive && Math.abs(P.x - B.x) < 46 && Math.abs(P.y - B.y) < 70) hurtPlayer(B.dmg, B.x, 260);
        const hitWall = B.x <= B.arenaL + 30 || B.x >= B.arenaR - 30;
        if (hitWall || B.t > 1.15) {
          B.x = clamp(B.x, B.arenaL + 30, B.arenaR - 30);
          B.state = hitWall ? "stunned" : "recover"; B.t = 0; B.vx = 0;
          if (hitWall) { cam.shake = Math.max(cam.shake, 12); AU.sfx("bossSlam"); burst(B.x, B.y - 18, 16, [fire, "#6a5048", "#ffe0a0"], { speed: 160, life: 0.6, size: 2.8, grav: 260, angle: -Math.PI / 2, spread: 1.4 }); }
        }
        break; }
      case "stunned": B.vx = 0; if (B.t > (enr ? 0.7 : 1.0)) { B.state = "idle"; B.t = 0; } break;
      case "slamTele": B.vx = 0; if (B.t > 0.55 / sm) { B.t = 0; doBossSlam(B); B.state = "recover"; } break;
      case "rainTele": B.vx = 0; if (B.t > 0.62 / sm) {
          B.state = "recover"; B.t = 0;
          const n = enr ? 9 : 7;
          for (let i = 0; i < n; i++) {
            const tx = clamp(P.x + rand(-260, 260), B.arenaL - 60, B.arenaR + 60);
            projectiles.push({ type: "rock", x: tx, y: Math.min(B.y - 360, P.y - 330) - rand(0, 80), vx: rand(-18, 18), vy: 250, r: 8, dmg: Math.round((B.dmg || 28) * 0.6), life: 5, grav: 300, col: fire });
          }
          AU.sfx("bossRoar"); showToast("Cinderhorn calls fire from the sky!", "bad");
        } break;
      case "recover": B.vx = 0; if (B.t > (enr ? 0.36 : 0.55)) { B.state = "idle"; B.t = 0; } break;
      default: B.state = "idle"; B.t = 0;
    }
    B.x = clamp(B.x, B.arenaL + 30, B.arenaR - 30);
    B.y = B.floorY || B.y;
    if (alive && B.state !== "charge" && Math.abs(P.x - B.x) < 38 && Math.abs(P.y - B.y) < 70) hurtPlayer(Math.round((B.dmg || 28) * 0.4), B.x, 190);
  }
  function updateSeraphBoss(B, dt, alive, lx, ly, ll) {
    const enr = B.enraged, sm = (enr ? 1.22 : 1) * (B.speed || 1);
    switch (B.state) {
      case "idle": {
        const tx = clamp(P.x + (P.x > B.x ? 1 : -1) * 170, B.arenaL, B.arenaR);
        const ty = clamp(P.y - 130 + Math.sin(S.animT * 1.5 + B.phase) * 24, 40, Math.max(100, B.floorY - 80));
        B.x += clamp(tx - B.x, -150 * sm * dt, 150 * sm * dt);
        B.y += clamp(ty - B.y, -120 * sm * dt, 120 * sm * dt);
        B.facing = P.x < B.x ? -1 : 1;
        if (B.t > (enr ? 0.62 : 0.92) && alive) {
          const roll = B.attackIdx % 4; B.attackIdx++;
          if (roll === 0) { B.state = "ringTele"; B.t = 0; }
          else if (roll === 1) { B.state = "diveTele"; B.t = 0; B.aimX = lx / (ll || 1); B.aimY = ly / (ll || 1); AU.sfx("bossLunge"); }
          else if (roll === 2) { B.state = "lanceTele"; B.t = 0; }
          else { B.state = "blink"; B.t = 0; AU.sfx("summon"); }
        }
        break; }
      case "blink": if (B.t > 0.3) {
          B.x = clamp(P.x + (Math.random() < 0.5 ? -1 : 1) * rand(140, 200), B.arenaL, B.arenaR);
          B.y = clamp(P.y - rand(100, 170), 40, Math.max(110, B.floorY - 70));
          burst(B.x, B.y, 16, ["#9ad8ff", "#ffffff", "#4a9ab8"], { speed: 130, life: 0.5, size: 2.4, grav: 0, glow: true });
          B.state = "ring"; B.t = 0; B.cd = 0;
        } break;
      case "ringTele": if (B.t > 0.45 / sm) { B.state = "ring"; B.t = 0; B.cd = 0; } break;
      case "ring": {
        B.cd -= dt;
        if (B.cd <= 0) {
          const n = enr ? 14 : 10, off = S.animT * 1.7;
          for (let i = 0; i < n; i++) { const a = off + (i / n) * Math.PI * 2; projectiles.push({ type: "shot", x: B.x + Math.cos(a) * 18, y: B.y + Math.sin(a) * 18, vx: Math.cos(a) * 175 * sm, vy: Math.sin(a) * 175 * sm, r: 4.6, dmg: Math.round((B.dmg || 30) * 0.42), life: 2.8, grav: 0, col: "#bfe6ff" }); }
          AU.sfx("bossSpit"); B.cd = 0.42;
        }
        if (B.t > 1.05) { B.state = "recover"; B.t = 0; }
        break; }
      case "lanceTele": if (B.t > 0.45 / sm) {
          B.state = "recover"; B.t = 0;
          const base = Math.atan2(ly, lx), n = enr ? 5 : 3;
          for (let i = 0; i < n; i++) { const a = base + (i - (n - 1) / 2) * 0.16; projectiles.push({ type: "shot", x: B.x + Math.cos(a) * 20, y: B.y + Math.sin(a) * 20, vx: Math.cos(a) * 330 * sm, vy: Math.sin(a) * 330 * sm, r: 6, dmg: Math.round((B.dmg || 30) * 0.6), life: 2.4, grav: 0, col: "#ffffff" }); }
          AU.sfx("bossSpit");
        } break;
      case "diveTele":
        if (Math.random() < dt * 24) burst(B.x + rand(-22, 22), B.y + rand(-18, 18), 1, ["#9ad8ff", "#ffffff"], { speed: 60, life: 0.4, size: 2.2, grav: 0, glow: true });
        if (B.t > 0.46 / sm) { B.state = "dive"; B.t = 0; B.dvx = B.aimX * 440 * sm; B.dvy = B.aimY * 440 * sm; AU.sfx("swingHeavy"); }
        break;
      case "dive": {
        B.x += B.dvx * dt; B.y += B.dvy * dt;
        if (Math.random() < dt * 36) burst(B.x, B.y, 1, ["#9ad8ff", "#ffffff"], { speed: 40, life: 0.4, size: 2.4, grav: 0, glow: true });
        if (alive && Math.hypot(P.x - B.x, (P.y - 12) - B.y) < 36) hurtPlayer(B.dmg, B.x, 220);
        if (B.t > 0.6 || B.y < 20 || B.y > B.floorY - 30 || B.x < B.arenaL || B.x > B.arenaR) { B.state = "recover"; B.t = 0; }
        break; }
      case "recover": if (B.t > (enr ? 0.36 : 0.6)) { B.state = "idle"; B.t = 0; } break;
      default: B.state = "idle"; B.t = 0;
    }
    B.x = clamp(B.x, B.arenaL, B.arenaR); B.y = clamp(B.y, 24, Math.max(90, B.floorY - 44));
  }
  function updateWormBoss(B, dt, alive, lx, ly, ll) {
    const enr = B.enraged, sm = (enr ? 1.25 : 1) * (B.speed || 1);
    const head = B.segs[0];
    if (B.state === "spitTele") {
      if (B.t > 0.45 / sm) {
        B.state = "idle"; B.t = 0;
        const base = Math.atan2(ly, lx), n = B.iron ? 5 : 3;
        for (let i = 0; i < n; i++) { const a = base + (i - (n - 1) / 2) * 0.26; projectiles.push({ type: "shot", x: head.x + Math.cos(a) * 22, y: head.y + Math.sin(a) * 22, vx: Math.cos(a) * 190 * sm, vy: Math.sin(a) * 190 * sm - 40, r: B.iron ? 5.4 : 4.6, dmg: Math.round((B.dmg || 18) * 0.5), life: 2.8, grav: 160, col: B.iron ? "#ffb544" : "#c08cff" }); }
        AU.sfx("bossSpit");
      }
    } else {
      if (B.state === "intro") { B.state = "idle"; B.t = 0; }
      const sp = (enr ? 190 : 160) * sm;
      const tx = clamp(P.x + Math.sin(S.animT * 1.1 + B.phase) * 90, B.arenaL + 40, B.arenaR - 40);
      const gy = (groundYAt(tx, P.y) || B.floorY) - 26;
      const dxh = tx - head.x, dyh = gy - head.y, dd = Math.hypot(dxh, dyh) || 1;
      head.x += (dxh / dd) * Math.min(dd, sp * dt);
      head.y += (dyh / dd) * Math.min(dd, sp * dt);
      B.facing = lx >= 0 ? 1 : -1;
      if (alive && Math.hypot(P.x - head.x, (P.y - 12) - head.y) < 30) hurtPlayer(B.dmg, head.x, 220);
      if (B.t > (enr ? 0.9 : 1.2) && alive) { B.state = "spitTele"; B.t = 0; B.attackIdx++; }
    }
    for (let i = 1; i < B.segs.length; i++) {
      const a = B.segs[i - 1], b = B.segs[i];
      if (b.flash > 0) b.flash -= dt;
      const dx = a.x - b.x, dy = a.y - b.y, d = Math.hypot(dx, dy) || 1;
      const want = (a.r + b.r) * 1.12;
      const k = clamp((d - want) / d, 0, 1);
      const f = Math.min(1, dt * 14);
      b.x += dx * k * f; b.y += dy * k * f;
      if (alive && Math.hypot(P.x - b.x, (P.y - 12) - b.y) < b.r + 6) hurtPlayer(Math.round(B.dmg * 0.6), b.x, 200);
    }
    B.x = head.x; B.y = head.y;
  }
  function updateMawBoss(B, dt, alive, lx, ly, ll) {
    const enr = B.enraged, sm = (enr ? 1.22 : 1) * (B.speed || 1);
    const gy = B.floorY || (groundYAt(P.x, P.y) || P.y);
    switch (B.state) {
      case "idle": {
        const tx = clamp(P.x + (P.x > B.x ? -1 : 1) * 170, B.arenaL + 60, B.arenaR - 60);
        B.x += clamp(tx - B.x, -70 * sm * dt, 70 * sm * dt);
        B.y += ((gy - 150) - B.y) * Math.min(1, dt * 2);
        B.facing = P.x < B.x ? -1 : 1;
        if (B.t > (enr ? 0.8 : 1.1) && alive) {
          const roll = B.attackIdx % 3; B.attackIdx++;
          if (roll === 0) { B.state = "spitTele"; B.t = 0; }
          else if (roll === 1) { B.state = "roar"; B.t = 0; }
          else { B.state = "dashTele"; B.t = 0; B.aimX = lx / (ll || 1); B.aimY = ly / (ll || 1); AU.sfx("bossLunge"); }
        }
        break; }
      case "spitTele": if (B.t > 0.42 / sm) {
          B.state = "recover"; B.t = 0;
          const base = Math.atan2(ly, lx), n = enr ? 9 : 7;
          for (let i = 0; i < n; i++) { const a = base + (i - (n - 1) / 2) * 0.2; projectiles.push({ type: "shot", x: B.x + Math.cos(a) * 24, y: B.y + 8 + Math.sin(a) * 24, vx: Math.cos(a) * 200 * sm, vy: Math.sin(a) * 200 * sm, r: 5, dmg: Math.round((B.dmg || 24) * 0.5), life: 3.0, grav: 0, col: "#ff8a5a" }); }
          AU.sfx("bossSpit");
        } break;
      case "roar": if (B.t > 0.55) {
          B.state = "recover"; B.t = 0; cam.shake = Math.max(cam.shake, 12); AU.sfx("bossSlam");
          const sp = enr ? 250 : 205;
          projectiles.push({ type: "shock", x: B.x - 40, y: gy - 8, vx: -sp, vy: 0, r: 12, dmg: Math.round(B.dmg * 0.7), life: 2.8, dir: -1 });
          projectiles.push({ type: "shock", x: B.x + 40, y: gy - 8, vx: sp, vy: 0, r: 12, dmg: Math.round(B.dmg * 0.7), life: 2.8, dir: 1 });
          if (enr) for (let k = 0; k < 5; k++) { const a = -Math.PI / 2 + (k - 2) * 0.34; projectiles.push({ type: "eye", x: B.x, y: B.y - 20, vx: Math.cos(a) * 180, vy: Math.sin(a) * 180 - 40, r: 5, dmg: Math.round(B.dmg * 0.45), life: 3.2, grav: 140, col: "#ff5a3a" }); }
        } break;
      case "dashTele": if (B.t > 0.55 / sm) { B.state = "dash"; B.t = 0; B.dvx = B.aimX * 340 * sm; B.dvy = B.aimY * 340 * sm; AU.sfx("bossLunge"); } break;
      case "dash":
        B.x += B.dvx * dt; B.y += B.dvy * dt;
        if (alive && Math.hypot(P.x - B.x, (P.y - 12) - B.y) < 56) hurtPlayer(B.dmg, B.x, 260);
        if (B.t > 0.6 || B.x < B.arenaL + 40 || B.x > B.arenaR - 40) { B.state = "recover"; B.t = 0; }
        break;
      case "recover": if (B.t > (enr ? 0.5 : 0.75)) { B.state = "idle"; B.t = 0; } break;
      default: B.state = "idle"; B.t = 0;
    }
    B.x = clamp(B.x, B.arenaL + 40, B.arenaR - 40);
    B.y = clamp(B.y, 60, Math.max(140, gy - 70));
  }
  function updateGroundBoss(B, dt, alive) {
    B.facing = P.x < B.x ? -1 : 1;
    const enr = B.enraged, sm = (enr ? 1.22 : 1) * (B.speed || 1);
    switch (B.state) {
      case "idle": B.vx = 0; if (B.t > (enr ? 0.54 : 0.86) / (B.speed || 1) && alive) chooseBossAttack(B); break;
      case "slamTele": B.vx = 0; if (B.t > 0.7 / sm) { B.state = "slamHit"; B.t = 0; doBossSlam(B); } break;
      case "slamHit": B.vx = 0; if (B.t > 0.26) { B.state = "recover"; B.t = 0; } break;
      case "spitTele": B.vx = 0; if (B.t > 0.62 / sm) { B.state = "spit"; B.t = 0; doBossSpit(B); } break;
      case "spit": if (B.t > 0.22) { B.state = "recover"; B.t = 0; } break;
      case "rockTele": B.vx = 0; if (B.t > 0.6 / sm) { B.state = "recover"; B.t = 0; doBossRocks(B); } break;
      case "chargeTele":
        B.vx = -B.facing * 46;
        if (Math.random() < dt * 22) burst(B.x + rand(-22, 22), B.y - 2, 1, ["#cbb896", "#8e7b60"], { speed: 40, up: 22, life: 0.45, size: 2.2, grav: 140 });
        if (B.t > 0.6 / sm) { B.state = "charge"; B.t = 0; B.vx = B.facing * (enr ? 388 : 334); AU.sfx("swingHeavy"); }
        break;
      case "charge": {
        B.x += B.vx * dt;
        if (Math.random() < dt * 34) burst(B.x - B.facing * 22, B.y - 3, 2, ["#cbb896", "#8e7b60", "#e3d4b3"], { speed: 75, up: 24, angle: B.facing > 0 ? Math.PI : 0, spread: 0.5, life: 0.5, size: 2.6, grav: 180 });
        if (alive && Math.abs(P.x - B.x) < B.w / 2 + P.w / 2 + 3 && P.y > B.y - 78 && P.y <= B.y + 2) hurtPlayer(B.dmg, B.x, 270);
        if (B.x >= B.arenaR || B.x <= B.arenaL || B.t > 1.5) {
          B.x = clamp(B.x, B.arenaL, B.arenaR); B.vx = 0; B.state = "stunned"; B.t = 0; cam.shake = Math.max(cam.shake, 10); AU.sfx("bossSlam"); S.hitstop = Math.max(S.hitstop, 0.05);
          burst(B.x + (B.facing > 0 ? 26 : -26), B.y - 16, 22, ["#b9a68a", "#7c6a52", "#e2d2b4", "#ffbf5c"], { speed: 165, life: 0.65, size: 2.9, grav: 260 });
        }
        break; }
      case "stunned": B.vx = 0; if (B.t > (enr ? 0.95 : 1.25)) { B.state = "idle"; B.t = 0; } break;
      case "recover": B.vx = 0; if (B.t > (enr ? 0.33 : 0.47)) { B.state = "idle"; B.t = 0; } break;
      default: B.state = "idle"; B.t = 0; break;
    }
    B.x = clamp(B.x, B.arenaL, B.arenaR);
    if (alive && B.state !== "charge" && Math.abs(P.x - B.x) < B.w / 2 + P.w / 2 - 6 && P.y > B.y - 70) {
      if (P.x < B.x) P.x = B.x - B.w / 2 - P.w / 2 + 6; else P.x = B.x + B.w / 2 + P.w / 2 - 6;
    }
  }
  function updateBoss(dt) {
    const B = S.boss; if (!B) return;
    if (B.flash > 0) B.flash -= dt;
    if (B.lash > 0) B.lash -= dt;
    if (B.dead) {
      B.vx = 0;
      /* non-victory bosses leave the arena once their fall has played, so vaults, hearts and summons unlock again */
      if (!B.victory) { B.clearT = (B.clearT || 0) + dt; if (B.clearT > 1.25 && S.boss === B) { S.boss = null; showScreen(D.bossBar, false); } }
      return;
    }
    B.t += dt;
    const alive = isPlaying() && !P.dead;
    if (B.state === "intro") {
      B.facing = P.x < B.x ? -1 : 1;
      if (Math.random() < dt * 16) burst(B.x + rand(-26, 26), B.y - rand(4, 70), 1, ["#cbb896", "#ffcf5c", "#6a4a2f"], { speed: 50, up: 30, life: 0.6, size: 2.4, grav: 160 });
      if (B.t > 0.95) { B.state = "idle"; B.t = 0; }
      return;
    }
    const lx = P.x - B.x, ly = (P.y - 12) - (B.kind === "golem" || B.kind === "warden" ? B.y - 50 : B.kind === "cinderhorn" ? B.y - 34 : B.kind === "widow" ? B.y - 26 : B.y), ll = Math.hypot(lx, ly) || 1;
    B.lookX = lx / ll; B.lookY = ly / ll;
    if (B.kind === "eye") updateEyeBoss(B, dt, alive, lx, ly, ll);
    else if (B.kind === "skull") updateSkullBoss(B, dt, alive, lx, ly, ll);
    else if (B.kind === "worm") updateWormBoss(B, dt, alive, lx, ly, ll);
    else if (B.kind === "maw") updateMawBoss(B, dt, alive, lx, ly, ll);
    else if (B.kind === "widow") updateWidowBoss(B, dt, alive, lx, ly, ll);
    else if (B.kind === "cinderhorn") updateCinderhornBoss(B, dt, alive, lx, ly, ll);
    else if (B.kind === "seraph") updateSeraphBoss(B, dt, alive, lx, ly, ll);
    else updateGroundBoss(B, dt, alive);
    D.bossFill.style.width = Math.max(0, B.hp / B.maxHp * 100).toFixed(1) + "%";
  }
  function updateProjectiles(dt) {
    const B = S.boss;
    const cx = world.sx * TILE + 8, xlim = 19 * TILE;
    for (let i = projectiles.length - 1; i >= 0; i--) {
      const p = projectiles[i]; p.life -= dt;
      if (p.friendly) {
        p.vy += (p.grav || 0) * dt; p.x += p.vx * dt; p.y += p.vy * dt;
        let dead = p.life <= 0 || HW.isSolid(world, Math.floor(p.x / TILE), Math.floor(p.y / TILE));
        if (!dead && p.type === "bolt" && Math.random() < dt * 40) burst(p.x, p.y, 1, [p.col || "#ffb544", "#ffffff"], { speed: 20, life: 0.28, size: 2.0, grav: 0, glow: true });
        let doSplash = false;
        if (!dead) {
          for (let ei = enemies.length - 1; ei >= 0; ei--) {
            const e = enemies[ei]; if (e.dead || e.invuln || e.type === "mossback") continue;
            if (p.hitList && p.hitList.indexOf(e) >= 0) continue;
            if (Math.hypot(p.x - e.x, p.y - (e.y - e.h * 0.5)) < 13 + e.w * 0.35) {
              const crit = Math.random() < critChance();
              const d = Math.max(1, Math.round(p.dmg * (crit ? 1.5 : 1)));
              hitEnemy(ei, e, d, crit, Math.atan2(p.vy, p.vx));
              if (p.hitList) p.hitList.push(e);
              if (p.aoe) { doSplash = true; dead = true; break; }
              if (p.pierce > 0) p.pierce--; else { dead = true; break; }
            }
          }
        }
        if (!dead && S.boss && !S.boss.dead) {
          const Bb = S.boss;
          let pts;
          if (Bb.kind === "worm") pts = Bb.segs || [];
          else pts = [{ x: Bb.x, y: Bb.y - (Bb.kind === "golem" || Bb.kind === "warden" || Bb.kind === "cinderhorn" ? 48 : Bb.kind === "widow" ? 24 : 0), r: Bb.kind === "golem" || Bb.kind === "warden" || Bb.kind === "cinderhorn" ? 42 : Bb.kind === "maw" ? 42 : Bb.kind === "widow" ? 32 : 30 }];
          for (const pt of pts) {
            if (p.hitList && p.hitList.indexOf(pt) >= 0) continue;
            if (Math.hypot(p.x - pt.x, p.y - pt.y) < (pt.r || 24) + 4) {
              const crit = Math.random() < critChance();
              const d = Math.max(1, Math.round(p.dmg * (crit ? 1.5 : 1)));
              hitBoss(d, crit, Math.atan2(p.vy, p.vx), pt);
              if (p.hitList) p.hitList.push(pt);
              if (p.aoe) { doSplash = true; dead = true; break; }
              if (p.pierce > 0) p.pierce--; else { dead = true; break; }
            }
          }
        }
        if (dead) {
          burst(p.x, p.y, p.aoe ? 18 : 6, p.aoe ? ["#ffd05a", "#ff9a4a", "#fff3c4"] : [p.col || "#ffd76a", "#fff3c4"], { speed: p.aoe ? 170 : 90, life: 0.4, size: 2.4, grav: 120, glow: true });
          if (doSplash) {
            for (let ei = enemies.length - 1; ei >= 0; ei--) { const e = enemies[ei]; if (!e.dead && !e.invuln && e.type !== "mossback" && !(p.hitList && p.hitList.indexOf(e) >= 0) && Math.hypot(p.x - e.x, p.y - (e.y - e.h / 2)) < 56) hitEnemy(ei, e, Math.round(p.dmg * 0.6), false, Math.atan2(e.y - p.y, e.x - p.x)); }
            if (S.boss && !S.boss.dead && BbDist(S.boss, p) < 70 && !(p.hitList && p.hitList.indexOf(S.boss) >= 0)) { p.hitList = p.hitList || []; p.hitList.push(S.boss); hitBoss(Math.round(p.dmg * 0.6), false, 0); }
          }
          projectiles.splice(i, 1);
        }
        continue;
      }
      if (p.type === "shock") {
        p.x += p.vx * dt;
        const gy = p.y + 8;
        if (Math.random() < dt * 26) burst(p.x + rand(-6, 6), gy - 3, 1, ["#ffb544", "#ff8a2e", "#fff0b2"], { speed: 60, up: 46, life: 0.4, size: 2.2, grav: 240, glow: true });
        if (isPlaying() && !P.dead && Math.abs(P.x - p.x) < 8 + P.w / 2 + 2 && P.y > gy - 24) {
          hurtPlayer(p.dmg, p.x, 185); burst(p.x, p.y, 8, ["#ffb544", "#ff8a2e"], { speed: 120, life: 0.4, size: 2.4, grav: 200 }); projectiles.splice(i, 1); continue;
        }
        const out = B ? Math.abs(p.x - B.x) > 900 : Math.abs(p.x - cx) > xlim;
        if (p.life <= 0 || out || HW.isSolid(world, Math.floor(p.x / TILE), Math.floor((p.y + 8) / TILE))) { projectiles.splice(i, 1); continue; }
      } else {
        p.vy += (p.grav == null ? 620 : p.grav) * dt; p.x += p.vx * dt; p.y += p.vy * dt;
        if (isPlaying() && !P.dead && Math.hypot(p.x - P.x, p.y - (P.y - 11)) < 15 + (p.r || 0) * 0.35) {
          hurtPlayer(p.dmg, p.x, 130); burst(p.x, p.y, 9, p.col ? [p.col, "#fff3c4"] : ["#ffda7c", "#e28b36", "#fff0b2"], { speed: 110, life: 0.4, size: 2.4, grav: 200 }); projectiles.splice(i, 1); continue;
        }
        const out2 = B ? (p.x < B.arenaL - 240 || p.x > B.arenaR + 240) : Math.abs(p.x - cx) > xlim;
        if (p.life <= 0 || HW.isSolid(world, Math.floor(p.x / TILE), Math.floor(p.y / TILE)) || p.y > (B ? B.floorY + 260 : world.floorY * TILE + 60) || p.y > H * TILE + 40 || out2) {
          burst(p.x, p.y, 5, ["#ffda7c", "#e28b36", "#fff0b2"], { speed: 70, life: 0.3, size: 1.9, grav: 240 }); projectiles.splice(i, 1);
        }
      }
    }
  }
  function BbDist(B, p) {
    if (B.kind === "worm" && B.segs) { let best = 1e9; for (const s of B.segs) best = Math.min(best, Math.hypot(p.x - s.x, p.y - s.y) - s.r); return best; }
    const gy = isGroundBoss(B) ? B.y - (B.kind === "widow" ? 26 : B.kind === "cinderhorn" ? 34 : 50) : B.y;
    return Math.hypot(p.x - B.x, p.y - gy);
  }

  /* ---------------------------------------------------------------- natural spawning */
  function flyingType(type) { return type === "duskwing" || type === "hornet" || type === "eater" || type === "imp" || type === "burner" || type === "wraith" || type === "glowmoth" || type === "ashwing"; }
  function spawnFoe(type, x, y, hard, t) {
    const e = makeEnemy(type, x, y);
    if (hard && type !== "duskwing" && type !== "wraith") { e.hard = true; e.hp = Math.round(e.hp * 1.55 + 8); e.maxHp = e.hp; }
    if (isBloodMoon() && type !== "wraith" && Math.random() < 0.78) { e.blood = true; e.hp = Math.round(e.hp * 1.45 + 8); e.maxHp = e.hp; }
    e.t = t == null ? rand(0.5, 1.8) : t;
    enemies.push(e);
    return e;
  }
  function updateSpawning(dt) {
    S.spawnT -= dt; if (S.spawnT > 0) return; S.spawnT = rand(1.7, 2.9);
    if (S.boss || !isPlaying() || P.dead) return;
    const pal = HArt.palette(S.tod), night = pal.night, hard = !!S.flags.hardmode;
    let hostile = 0; for (const e of enemies) if (e.type !== "mossback" && !e.dead) hostile++;
    const ptx = Math.floor(P.x / TILE), pty = Math.floor(P.y / TILE);
    const surfAt = world.surface[clamp(ptx, 4, W - 5)];
    const depth = pty - surfAt;
    const cave = depth > 8;
    const pRegion = HC.regionAt(world, P.x, P.y - 8);
    let cap = cave ? (hard ? 8 : 7) : (night > 0.45 ? (hard ? 9 : 8) : (hard ? 6 : 5));
    if (isBloodMoon()) cap += 3;
    if (hostile >= cap) return;
    const pickHard = function (base) {
      if (hard && Math.random() < 0.34) { const pool = ["wraith", "skeleton", "walker", "hornet", "eater"]; return pool[(Math.random() * pool.length) | 0]; }
      return base;
    };
    const regionType = function (reg, deep) {
      const r = Math.random();
      if (reg === "underworld") return r < 0.42 ? "imp" : r < 0.78 ? "burner" : "skeleton";
      if (reg === "dungeon") return r < 0.6 ? "skeleton" : "wraith";
      if (reg === "temple" || reg === "jungle") return r < 0.4 ? "hornet" : r < 0.7 ? "eater" : "antlion";
      if (reg === "blight") return r < 0.48 ? "eater" : r < 0.74 ? "husk" : "duskwing";
      if (reg === "moor") return r < 0.34 ? "bogling" : r < 0.6 ? "reedspitter" : r < 0.82 ? "glowmoth" : "husk";
      if (reg === "cinderwaste") return r < 0.3 ? "cinderling" : r < 0.56 ? "slagbeast" : r < 0.8 ? "ashwing" : "skeleton";
      if (reg === "snow") return r < 0.42 ? "walker" : r < 0.72 ? "duskwing" : "skeleton";
      if (reg === "desert") return r < 0.44 ? "antlion" : r < 0.72 ? "walker" : "skeleton";
      if (deep) return r < 0.32 ? "bramble" : r < 0.58 ? "duskwing" : r < 0.76 ? "husk" : r < 0.9 ? "skeleton" : "hornet";
      return r < 0.5 ? "bramble" : r < 0.82 ? "duskwing" : "husk";
    };
    for (let attempt = 0; attempt < 14; attempt++) {
      const side = Math.random() < 0.5 ? -1 : 1;
      const tx = clamp(ptx + side * Math.floor(rand(13, 27)), 7, W - 8);
      if (pRegion === "underworld" || pRegion === "dungeon" || pRegion === "temple" || pRegion === "jungle" || cave) {
        const ty = clamp(pty + Math.floor(rand(-7, 7)), 12, H - 8);
        for (let ty2 = ty; ty2 < Math.min(H - 5, ty + 5); ty2++) {
          const id = HW.getTile(world, tx, ty2), above = HW.getTile(world, tx, ty2 - 1), below = HW.getTile(world, tx, ty2 + 1);
          if (id === T.AIR && above === T.AIR && TILES[below].solid && below !== T.THORN && !HW.isSolid(world, tx, ty2)) {
            const depthHere = ty2 - world.surface[tx];
            if (depthHere < 6 && pRegion === "meadow") break;
            const reg = HC.regionAt(world, tx * TILE + 8, ty2 * TILE);
            let type = pickHard(regionType(reg === pRegion ? reg : (reg || pRegion), depthHere > 24));
            if (flyingType(type) && HW.isSolid(world, tx, ty2 - 3)) type = reg === "underworld" ? "imp" : "bramble";
            if ((type === "bramble" || type === "walker" || type === "antlion" || type === "skeleton" || type === "bogling" || type === "reedspitter" || type === "cinderling" || type === "slagbeast") && waterTileId(below)) break;
            if (type === "bramble" && Math.abs(tx - world.caveX) < 4 && ty2 > world.yMouth + 12 && ty2 < world.yShrine) break;
            if (type === "husk" && depthHere < 16) type = "bramble";
            const y = flyingType(type) ? (ty2 - 2) * TILE + 8 : (ty2 + 1) * TILE;
            spawnFoe(type, tx * TILE + 8, y, hard, rand(0.6, 2.0));
            return;
          }
        }
      } else {
        const spot = findGroundSpot(tx, true);
        if (!spot) continue;
        if (Math.abs(spot.x - world.spawn.x) < 150 && night < 0.45 && !hard) continue;
        if (Math.abs(tx - world.lakeX) > world.lakeR + 3) {
          const below = HW.getTile(world, spot.tx, spot.ty);
          if (waterTileId(below)) continue;
          const reg = HC.regionAt(world, spot.x, spot.y - 8);
          let type;
          if (night > 0.42) {
            const r = Math.random();
            if (reg === "snow") type = r < 0.5 ? "walker" : r < 0.8 ? "skeleton" : "duskwing";
            else if (reg === "desert") type = r < 0.45 ? "antlion" : r < 0.75 ? "skeleton" : "walker";
            else if (reg === "blight") type = r < 0.5 ? "eater" : r < 0.8 ? "walker" : "duskwing";
            else if (reg === "moor") type = r < 0.4 ? "glowmoth" : r < 0.74 ? "bogling" : "walker";
            else if (reg === "cinderwaste") type = r < 0.38 ? "ashwing" : r < 0.72 ? "cinderling" : "slagbeast";
            else type = r < 0.34 ? "duskwing" : r < 0.78 ? "walker" : "skeleton";
            type = pickHard(type);
          } else {
            let day = "bramble";
            if (reg === "desert") day = Math.random() < 0.5 ? "antlion" : "walker";
            else if (reg === "snow") day = Math.random() < 0.5 ? "walker" : "duskwing";
            else if (reg === "blight") day = Math.random() < 0.55 ? "eater" : "walker";
            else if (reg === "moor") day = Math.random() < 0.45 ? "bogling" : Math.random() < 0.72 ? "reedspitter" : "bramble";
            else if (reg === "cinderwaste") day = Math.random() < 0.45 ? "cinderling" : Math.random() < 0.74 ? "slagbeast" : "ashwing";
            else if (hard) day = Math.random() < 0.4 ? "skeleton" : Math.random() < 0.5 ? "walker" : "bramble";
            type = pickHard(day);
          }
          if (Math.abs(tx - world.caveX) < 5 && !hard) continue;
          const y = flyingType(type) ? spot.y - 3.2 * TILE : spot.y;
          spawnFoe(type, spot.x, y, hard, rand(0.4, 1.4));
          return;
        }
      }
    }
  }

  /* ---------------------------------------------------------------- scene, camera, victory */
  function sceneForPlayer() {
    if (S.boss && !S.boss.dead) return "boss";
    if (!P) return "overworld";
    const tx = clamp(Math.floor(P.x / TILE), 0, W - 1), ty = Math.floor(P.y / TILE);
    const depth = ty - world.surface[tx];
    const inShrineBand = P.y > (world.yShrine - 10) * TILE && Math.abs(P.x - world.heart.x) < 21 * TILE;
    if (depth > 5 || inShrineBand) return "cave";
    const pal = HArt.palette(S.tod);
    if (pal.night > 0.3) return "night";
    return "overworld";
  }
  function applyScene(force) {
    if (S.mode !== "playing") return;
    const sc = sceneForPlayer();
    if (force || sc !== S.lastScene) {
      S.lastScene = sc; AU.setScene(sc);
      if (sc === "boss" && !(S.boss && S.boss.state === "intro")) AU.enraged = !!(S.boss && S.boss.enraged);
    }
  }
  function updateCamera(dt, snap) {
    // Look ahead only in the direction of travel — never with the mouse, so a
    // still cursor always rests on the same tile while mining or building.
    const look = clamp(P.vx * 0.26, -28, 28);
    const tx = P.x + look, ty = P.y - 46;
    if (snap) { cam.x = tx; cam.y = ty; }
    else { const k = 1 - Math.exp(-6.5 * dt); cam.x += (tx - cam.x) * k; cam.y += (ty - cam.y) * k; }
    const hw = VW / (2 * ZOOM), hh = VH / (2 * ZOOM);
    cam.x = clamp(cam.x, hw - 20, W * TILE - hw + 20);
    cam.y = clamp(cam.y, Math.min(hh - 300, -200), H * TILE - hh + 10);
    cam.shake *= Math.exp(-9.5 * dt); if (cam.shake < 0.08) cam.shake = 0;
    cam.jx = (Math.random() * 2 - 1) * cam.shake; cam.jy = (Math.random() * 2 - 1) * cam.shake;
  }
  function updateTime(dt) {
    S.tod += dt / 480;
    if (S.tod >= 1) { S.tod -= 1; S.day++; if (isPlaying()) showToast("Dawn breaks — Day " + S.day, "gold"); }
  }
  function updatePlaying(dt) {
    if (!P || !world) return;
    S.playTime += dt; updateTime(dt);
    updateMouseWorld();
    S.sceneT = (S.sceneT || 0) - dt; if (S.sceneT <= 0) { S.sceneT = 1.1; applyScene(false); }
    if (S.comboT > 0) { S.comboT -= dt; if (S.comboT <= 0) resetCombo(); }
    S.guideT -= dt; if (S.guideT <= 0) { S.guideT = 0.45; S.guide = computeGuide(); }
    updatePlayer(dt);
    if (S.mode !== "playing") return;
    updateMining(dt);
    updateNpcs(dt); checkNpcHousing(dt);
    updateEvents(dt); updateWorldTriggers(); updateFishing(dt); updateMinions(dt); updateSentries(dt);
    updateDrops(dt); updateEnemies(dt); updateBoss(dt); updateProjectiles(dt); updateSpikes(dt); updateMechanisms(dt); updateParticles(dt); updateSpawning(dt);
    updateCamera(dt, false);
    // first-time hints and night warning
    const pal = HArt.palette(S.tod);
    const ptx = clamp(Math.floor(P.x / TILE), 0, W - 1), pty = Math.floor(P.y / TILE);
    const depth = pty - world.surface[ptx];
    if (!S.tutorial.tree && !S.flags.woodGathered) {
      for (let dx = -3; dx <= 3 && !S.tutorial.tree; dx++) for (let dy = -3; dy <= 1; dy++) {
        if (HW.getTile(world, ptx + dx, pty + dy) === T.LOG) { S.tutorial.tree = true; showToast("Hold LMB on the trunk to chop the tree down."); break; }
      }
    }
    if (!S.tutorial.cave && depth > 8) { S.tutorial.cave = true; showToast("It is dark down here. Place torches on the walls to see."); }
    if (S.nightWarnedDay !== S.day && pal.night > 0.45) { S.nightWarnedDay = S.day; showToast("Night falls. Duskwings hunt in the dark."); AU.sfx("night"); }
    // light rain on every fourth day: little splashes on the meadow
    if (S.day % 4 === 2 && S.tod > 0.32 && S.tod < 0.68 && depth < 5 && Math.random() < dt * 16) {
      const sx2 = clamp(ptx + Math.floor(rand(-14, 14)), 5, W - 6);
      burst(sx2 * TILE + 8, (world.surface[sx2] - 0.1) * TILE, 1, ["#bfe4f4", "#e6f7ff"], { speed: 34, angle: -Math.PI / 2, spread: 1.1, up: 0, life: 0.26, size: 1.6, grav: 180 });
    }
    if (S.boss && S.boss.dead && !S.victoryShown && S.boss.victory) { S.victoryT += dt; if (S.victoryT > 1.8) { showVictory(); return; } }
    if (S.boss) D.bossFill.style.width = Math.max(0, S.boss.hp / S.boss.maxHp * 100).toFixed(1) + "%";
    if (invHintTimer > 0) invHintTimer -= dt;
    S.toastFlushT -= dt; if (S.toastFlushT <= 0) { S.toastFlushT = 0.36; flushPickups(); }
    S.autoSaveT += dt; if (S.autoSaveT > 8 && isPlaying() && !P.dead) saveRun(false);
    if (savePending) { S.pendingSaveT = (S.pendingSaveT == null ? 1.1 : S.pendingSaveT) - dt; if (S.pendingSaveT <= 0) { savePending = false; S.pendingSaveT = null; saveRun(false); } }
    S.lightT += dt; if (S.lightDirty || S.lightT > 0.4) computeLightNow();
  }
  function updateTitle(dt) {
    S.titleT += dt;
    const t = S.titleT;
    if (!P || !world) return;
    // gentle cinematic drift around the camp; the Rootling rests by the fire
    const narrow = VW < 760;
    const baseX = narrow ? P.x : P.x - 4.6 * TILE;
    cam.x = baseX + Math.sin(t * 0.065) * (narrow ? 2.2 : 1.5) * TILE;
    cam.y = (world.campY - (narrow ? 4.0 : 4.4)) * TILE + Math.sin(t * 0.1) * 0.8 * TILE;
    cam.jx = 0; cam.jy = 0; cam.shake = 0;
    P.facing = 1; P.vx = 0; P.vy = 0; P.onGround = true; P.inWater = false; P.attackT = 0; P.mining = false; P.iframes = 0; P.hurtT = 0; P.walkT = 0; P.squash = 0;
    updateEnemies(dt); updateParticles(dt);
  }
  function showVictory() {
    if (S.victoryShown) return;
    S.victoryShown = true; S.mode = "victory"; keysDownClear(); mining.active = false; mouse.lmb = false; resetCombo(); hideBossCard();
    const res = refreshBestOnVictory(); S.victorySaved = true;
    S.boss = null; showScreen(D.bossBar, false);
    D.vicStats.innerHTML = '<div><span>Time</span><b>' + fmtTime(S.playTime) + '</b></div><div><span>Days</span><b>' + S.day + '</b></div><div><span>Foes bested</span><b>' + S.stats.kills + '</b></div><div><span>Ore mined</span><b>' + S.stats.oreMined + '</b></div>';
    const storyEl = document.getElementById("vicStory");
    if (storyEl) storyEl.textContent = "You helped the Wayfarer wake the grove, housed its folk (" + Math.max(0, npcs.length - 1) + " neighbour" + (npcs.length === 2 ? "" : "s") + "), silenced the Hollow Maw, broke hardmode's three machines, toppled the Groveheart Colossus and laid the Rootbound Warden to rest. The grove breathes again — and the world is still yours to build in.";
    elText(D.vicBest, res.improved ? "New best grove time!" : "Best grove time: " + fmtTime(res.best.time));
    showScreen(D.victory, true); showScreen(D.touch, false); syncHudVisibility();
    AU.resume(); AU.setScene("victory"); S.lastScene = "victory";
    computeLightNow(); saveRun(false);
    AU.sfx("victory");
  }
  function keepExploring() {
    if (S.mode !== "victory") return;
    showScreen(D.victory, false); S.mode = "playing"; S.victoryShown = true;
    syncHudVisibility(); AU.resume(); S.lastScene = "__"; applyScene(true); computeLightNow();
    lastT = performance.now(); saveRun(false);
    showToast("The grove is at peace. Keep building — everything is saved.", "gold");
  }

  /* ---------------------------------------------------------------- rendering */
  function resize() {
    VW = Math.max(1, window.innerWidth); VH = Math.max(1, window.innerHeight);
    DPR = Math.min(2, window.devicePixelRatio || 1);
    const w = Math.max(1, Math.floor(VW * DPR)), h = Math.max(1, Math.floor(VH * DPR));
    for (const cv of [canvas, sceneCv]) { cv.width = w; cv.height = h; }
    canvas.style.width = VW + "px"; canvas.style.height = VH + "px";
    vignetteCv = null;
    ctx.imageSmoothingEnabled = false; sctx.imageSmoothingEnabled = false;
  }
  function withWorld(c, wx, wy, flip, fn) {
    c.save();
    c.translate((wx - (cam.x + cam.jx)) * ZOOM + VW / 2, (wy - (cam.y + cam.jy)) * ZOOM + VH / 2);
    c.scale(ZOOM * (flip ? -1 : 1), ZOOM);
    fn(c); c.restore();
  }
  function drawShrineBloom(c, x, y, t) {
    withWorld(c, x, y, 0, (g) => {
      g.fillStyle = "#3f8759"; g.fillRect(-2, -16, 4, 16);
      ovalG(g, -11, -11, 8, 3, "#4d9c60"); ovalG(g, 10, -8, 7, 2.6, "#5cae67"); ovalG(g, -6, -7, 6, 2.4, "#3f8550");
      for (let i = 0; i < 6; i++) {
        const a = i / 6 * TAU + t * 0.25, px = Math.cos(a) * 9, py = -22 + Math.sin(a) * 5;
        ovalG(g, px, py, 5.6, 3.4, i % 2 ? "#f0c95b" : "#ffe39a");
      }
      ovalG(g, 0, -22, 5.2, 4.2, "#fff6d2"); ovalG(g, -1.4, -23, 2.2, 1.8, "#ffffff");
      for (let i = 0; i < 4; i++) { const a = t * 0.9 + i * 1.57; g.fillStyle = i % 2 ? "#ffe39a" : "#9fe08a"; g.fillRect(Math.cos(a) * 15, -30 + Math.sin(a) * 8, 2.2, 2.2); }
    });
  }
  function ovalG(g, x, y, rx, ry, fill) { g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, TAU); g.fillStyle = fill; g.fill(); }
  function drawFoeSprite(g, e, t) {
    switch (e.type) {
      case "bramble": HArt.drawBramble(g, e, t); break;
      case "husk": HArt.drawHusk(g, e, t); break;
      case "duskwing": HArt.drawDuskwing(g, e, t); break;
      case "mossback": HArt.drawMossback(g, e, t); break;
      case "walker": HArt.drawWalker(g, e, t); break;
      case "skeleton": HArt.drawSkeleton(g, e, t); break;
      case "hornet": HArt.drawHornet(g, e, t); break;
      case "eater": HArt.drawEater(g, e, t); break;
      case "antlion": HArt.drawAntlion(g, e, t); break;
      case "imp": HArt.drawImp(g, e, t); break;
      case "burner": HArt.drawBurner(g, e, t); break;
      case "wraith": HArt.drawWraith(g, e, t); break;
      case "raider": HArt.drawRaider(g, e, t); break;
      case "bogling": HArt.drawBogling(g, e, t); break;
      case "reedspitter": HArt.drawReedspitter(g, e, t); break;
      case "glowmoth": HArt.drawGlowmoth(g, e, t); break;
      case "cinderling": HArt.drawCinderling(g, e, t); break;
      case "ashwing": HArt.drawAshwing(g, e, t); break;
      case "slagbeast": HArt.drawSlagbeast(g, e, t); break;
      default: HArt.drawBramble(g, e, t); break;
    }
  }
  function drawFoeSpriteSafe(g, e, t) {
    if (e.blood) { g.fillStyle = "rgba(255,50,60,.24)"; g.beginPath(); g.ellipse(0, -e.h * 0.55, e.w * 0.95, e.h * 0.78, 0, 0, TAU); g.fill(); }
    drawFoeSprite(g, e, t);
  }
  function drawBossSprite(g, B, t) {
    if (B.kind === "eye") HArt.drawEyeBoss(g, B, t);
    else if (B.kind === "skull") HArt.drawSkullBoss(g, B, t);
    else if (B.kind === "worm") { if (B.segs) for (let i = B.segs.length - 1; i >= 0; i--) HArt.drawWormSeg(g, B.segs[i], i, B, t); }
    else if (B.kind === "maw") HArt.drawMawBoss(g, B, t);
    else if (B.kind === "golem") HArt.drawGolemBoss(g, B, t);
    else if (B.kind === "widow") HArt.drawWidowBoss(g, B, t);
    else if (B.kind === "cinderhorn") HArt.drawCinderhornBoss(g, B, t);
    else if (B.kind === "seraph") HArt.drawSeraphBoss(g, B, t);
    else HArt.drawBoss(g, B, t);
  }

  function drawWorldScene(c, titleMode) {
    const ecx = cam.x + cam.jx, ecy = cam.y + cam.jy;
    const ox = Math.round(-ecx * ZOOM + VW / 2), oy = Math.round(-ecy * ZOOM + VH / 2);
    const TS = TILE * ZOOM;
    const tx0 = Math.max(0, Math.floor(-ox / TS)), tx1 = Math.min(W - 1, Math.floor((VW - ox) / TS));
    const ty0 = Math.max(0, Math.floor(-oy / TS)), ty1 = Math.min(H - 1, Math.floor((VH - oy) / TS));
    const atlas = HW.atlas, t = S.animT, U = ZOOM;
    // cave backwall (only for enclosed air; open-sky air stays transparent)
    const bw = HW.backwall;
    for (let ty = ty0; ty <= ty1; ty++) {
      for (let tx = tx0; tx <= tx1; tx++) {
        const i = ty * W + tx;
        if (world.tiles[i] === 0 && !world.skyOpen[i]) {
          const bv = (tileHash(tx, ty, 201) * 4) | 0;
          c.drawImage(bw, bv * 16, 0, 16, 16, ox + tx * TS, oy + ty * TS, TS, TS);
        }
      }
    }
    // tiles (leaves are drawn in the tree pass below so they can sway)
    for (let ty = ty0; ty <= ty1; ty++) {
      for (let tx = tx0; tx <= tx1; tx++) {
        const id = world.tiles[ty * W + tx]; if (id === 0 || id === T.LEAF) continue;
        let v;
        if (id === T.WATER) v = (Math.floor(t * 4.5) + tx * 3 + ((ty >> 1) & 1)) & 3;
        else if (id === T.TORCH || id === T.LANTERN) v = (Math.floor(t * 8 + tx * 1.7 + ty * 0.9)) & 3;
        else v = (tileHash(tx, ty, id * 13) * 4) | 0;
        c.drawImage(atlas, v * 16, id * 16, 16, 16, ox + tx * TS, oy + ty * TS, TS, TS);
      }
    }
    // tree detail: bark, branches, mossy roots, swaying leaf clusters and hanging vines
    for (let ty = ty0; ty <= ty1; ty++) {
      for (let tx = tx0; tx <= tx1; tx++) {
        const id = world.tiles[ty * W + tx];
        if (id !== T.LOG && id !== T.LEAF) continue;
        const dx = ox + tx * TS, dy = oy + ty * TS;
        if (id === T.LOG) {
          const h = tileHash(tx, ty, 311);
          c.fillStyle = "rgba(30,18,10,.32)"; c.fillRect(dx + TS * 0.64, dy, TS * 0.14, TS);
          c.fillStyle = "rgba(196,146,94,.22)"; c.fillRect(dx + TS * 0.2, dy, TS * 0.1, TS);
          if (h < 0.42) { c.fillStyle = "#3a2414"; c.fillRect(dx + TS * 0.4, dy + TS * 0.28, TS * 0.2, TS * 0.28); c.fillStyle = "#8a5f3a"; c.fillRect(dx + TS * 0.4, dy + TS * 0.28, TS * 0.1, TS * 0.1); }
          const below = HW.getTile(world, tx, ty + 1);
          if (below !== T.LOG && below !== T.LEAF) {
            c.fillStyle = "#4e8d58"; c.fillRect(dx, dy + TS * 0.72, TS * 0.36, TS * 0.28);
            c.fillStyle = "#7cc16d"; c.fillRect(dx + TS * 0.08, dy + TS * 0.72, TS * 0.16, TS * 0.1);
            c.fillStyle = "#3a2414"; c.fillRect(dx + TS * 0.5, dy + TS * 0.86, TS * 0.5, TS * 0.14);
          }
          if (HW.getTile(world, tx + 1, ty - 1) === T.LEAF) { c.strokeStyle = "#4a2f1b"; c.lineWidth = U * 1.5; c.beginPath(); c.moveTo(dx + TS * 0.5, dy + TS * 0.3); c.lineTo(dx + TS * 1.1, dy - TS * 0.1); c.stroke(); }
          if (HW.getTile(world, tx - 1, ty - 1) === T.LEAF) { c.strokeStyle = "#4a2f1b"; c.lineWidth = U * 1.5; c.beginPath(); c.moveTo(dx + TS * 0.5, dy + TS * 0.3); c.lineTo(dx - TS * 0.1, dy - TS * 0.1); c.stroke(); }
        } else {
          const h = tileHash(tx, ty, 173);
          const sw = Math.round(Math.sin(t * 1.5 + tx * 0.55 + ty * 0.35) * 1.7 * U);
          const v = (tileHash(tx, ty, 6 * 13) * 4) | 0;
          c.drawImage(atlas, v * 16, id * 16, 16, 16, dx + sw, dy, TS, TS);
          // extra leaf clusters break up the tile grid and round the canopy silhouette
          const h2 = tileHash(tx, ty, 419);
          c.fillStyle = h2 < 0.34 ? "#276b3f" : h2 < 0.68 ? "#3a8f4e" : "#5cba5e";
          c.fillRect(dx + sw + ((h2 * 7) | 0) % 3 * U * 3, dy + ((h2 * 13) | 0) % 3 * U * 3, U * 3, U * 2);
          c.fillStyle = "#8cdc78"; c.fillRect(dx + sw + ((h2 * 11) | 0) % 4 * U * 3, dy + ((h2 * 17) | 0) % 4 * U * 3, U * 2, U);
          if (HW.getTile(world, tx, ty - 1) === T.AIR) { c.fillStyle = "#1c4f33"; c.fillRect(dx + sw + U * 2, dy, TS - U * 4, U); c.fillStyle = "#3a8f4e"; c.fillRect(dx + sw + U * 4, dy - U, U * 4, U); c.fillStyle = "#8cdc78"; c.fillRect(dx + sw + U * 5, dy - U, U * 2, U); }
          if (h < 0.5) { c.fillStyle = "rgba(196,247,164,.5)"; c.fillRect(dx + sw + TS * 0.18, dy + TS * 0.12, U * 2, U); c.fillRect(dx + sw + TS * 0.3, dy + TS * 0.2, U, U); }
          if (h > 0.7 && HW.getTile(world, tx, ty + 1) === T.AIR) {
            const vl = (2 + ((h * 10) | 0) % 3) * U;
            c.fillStyle = "#2f6b3a"; c.fillRect(dx + sw + TS * 0.5, dy + TS, U, vl);
            c.fillStyle = "#5cba5e"; c.fillRect(dx + sw + TS * 0.5 - U, dy + TS + vl - U, U * 2, U); c.fillRect(dx + sw + TS * 0.5 + U, dy + TS + vl * 0.5, U, U);
          }
        }
      }
    }
    // swaying grass tufts, flowers and pebbles on top of grass tiles
    for (let tx = tx0; tx <= tx1; tx++) {
      for (let ty = ty0; ty <= ty1; ty++) {
        if (world.tiles[ty * W + tx] !== T.GRASS) continue;
        if (HW.getTile(world, tx, ty - 1) !== T.AIR) continue;
        const h = tileHash(tx, ty, 71), h2 = tileHash(tx, ty, 113);
        const dx = ox + tx * TS, dy = oy + ty * TS;
        if (h < 0.56) {
          const sway = Math.sin(t * 1.7 + tx * 0.6 + ty * 0.2) * 1.1 * U;
          const n = 2 + ((h * 1000) | 0) % 2;
          for (let k = 0; k < n; k++) {
            const bx = dx + (3 + k * 4 + ((h2 * 7 + k) | 0) % 2) * U, bh = (4 + ((h2 * 31 + k * 5) % 3 | 0) + (k % 2) * 2) * U;
            c.fillStyle = k % 2 ? "#4b9752" : "#6cc268";
            c.fillRect(bx, dy - bh, U, bh);
            c.fillRect(bx + Math.round(sway * 0.6), dy - bh - U, U, U);
            c.fillStyle = "#9bdc7e"; c.fillRect(bx, dy - bh, U, U);
          }
        }
        if (h > 0.78) {
          const fx = dx + (4 + ((h2 * 9) | 0) % 8) * U, fh = (6 + ((h2 * 13) | 0) % 4) * U;
          const sway = Math.round(Math.sin(t * 1.9 + tx) * 1.2) * U;
          c.fillStyle = "#3f8750"; c.fillRect(fx, dy - fh, U, fh);
          const col = h2 > 0.72 ? "#ffe18a" : h2 > 0.58 ? "#f3a6d8" : h2 > 0.5 ? "#a9e6ff" : "#fff6e0";
          c.fillStyle = col; c.fillRect(fx - U + sway, dy - fh - U, U * 3, U * 2); c.fillRect(fx + sway, dy - fh - U * 2, U, U);
          c.fillStyle = "#ffd05a"; c.fillRect(fx + sway, dy - fh, U, U);
        }
        if (h > 0.6 && h < 0.68) {
          const sway = Math.round(Math.sin(t * 1.5 + tx * 0.7) * 1.2) * U;
          c.fillStyle = "#3f8750"; c.fillRect(dx + 5 * U, dy - 4 * U, U, 4 * U);
          c.fillStyle = "#6cc268"; c.fillRect(dx + 4 * U + sway, dy - 6 * U, U, 3 * U); c.fillRect(dx + 6 * U + sway, dy - 7 * U, U, 4 * U); c.fillRect(dx + 8 * U + sway, dy - 5 * U, U, 3 * U);
        } else if (h > 0.7 && h < 0.78) {
          c.fillStyle = "#7c848c"; c.fillRect(dx + 6 * U, dy - 3 * U, 4 * U, 3 * U); c.fillStyle = "#a3abb3"; c.fillRect(dx + 6 * U, dy - 3 * U, 3 * U, U); c.fillStyle = "#4f565e"; c.fillRect(dx + 9 * U, dy - 2 * U, U, 2 * U);
        }
      }
    }
    // mining cracks
    if (!titleMode && mining.active && mining.progress > 0.02 && mining.tx >= 0) {
      const stage = clamp(Math.floor(mining.progress * 3), 0, 2);
      c.drawImage(HW.cracks, stage * 16, 0, 16, 16, ox + mining.tx * TS, oy + mining.ty * TS, TS, TS);
    }
    // camp props, signpost, tent, fire
    const cf = campfirePos();
    withWorld(c, tentPos().x, tentPos().y, 0, (g) => HArt.drawTent(g, t));
    withWorld(c, signPos().x, signPos().y, 0, (g) => HArt.drawSignpost(g, t));
    withWorld(c, cf.x, cf.y, 0, (g) => HArt.drawCampfire(g, t, true));
    // shrine pedestal, heart / bloom
    withWorld(c, world.pedestal.x, world.pedestal.y, 0, (g) => HArt.drawPedestal(g, t, S.flags.bossDead));
    if (!S.flags.heartTaken || titleMode) {
      withWorld(c, world.heart.x, world.heart.y + Math.sin(t * 2) * 3.5, 0, (g) => HArt.drawRootheart(g, t, false));
    } else if (S.flags.bossDead && !S.boss) {
      drawShrineBloom(c, world.pedestal.x, world.pedestal.y, t);
    }
    // drops
    for (const d of drops) {
      const bob = d.onGround ? Math.sin(t * 4.5 + d.phase) * 1.4 : 0;
      withWorld(c, d.x, d.y + bob, 0, (g) => {
        if (d.id === "coin" || d.id === "crystal" || d.id === "gold") { g.fillStyle = "rgba(255,214,110,.2)"; g.beginPath(); g.arc(0, -3, 9, 0, TAU); g.fill(); }
        g.drawImage(HW.iconCanvas(d.id), -7, -14, 14, 14);
      });
    }
    // neighbours (wayfarer, merchant, healer, tinkerer, wizard)
    for (const n of npcs) {
      if (Math.abs(n.x - (cam.x + cam.jx)) > VW / ZOOM + 60) continue;
      withWorld(c, n.x, n.y, n.facing < 0, (g) => HArt.drawNpc(g, n, t));
    }
    // enemies (dead ones shrink and fade out)
    for (const e of enemies) {
      if (e.dead) {
        const k = clamp((e.deadT == null ? 0.42 : e.deadT) / 0.42, 0, 1);
        if (k <= 0) continue;
        withWorld(c, e.x, e.y, (e.facing || 1) < 0, (g) => {
          g.globalAlpha = k; g.translate(0, -7 * (1 - k)); g.scale(1 + (1 - k) * 0.3, 1 - (1 - k) * 0.3);
          drawFoeSpriteSafe(g, e, t);
        });
        continue;
      }
      if (e.type === "duskwing" || e.type === "hornet" || e.type === "eater" || e.type === "imp" || e.type === "burner" || e.type === "wraith") {
        withWorld(c, e.x, e.y + Math.sin(t * 4.2 + e.phase) * 2.0, e.facing < 0, (g) => drawFoeSpriteSafe(g, e, t));
      } else {
        const flip = (e.facing || 1) < 0;
        withWorld(c, e.x, e.y, flip, (g) => drawFoeSpriteSafe(g, e, t));
      }
    }
    // summoned sentries (above ground enemies, below boss)
    for (const s of S.sentries) {
      if (Math.abs(s.x - (cam.x + cam.jx)) > VW / ZOOM + 80) continue;
      withWorld(c, s.x, s.y, s.face < 0, (g) => HArt.drawSentry(g, s, t));
    }
    // boss
    if (S.boss && (!S.boss.dead || S.boss.variant === "warden")) {
      if (S.boss.kind === "worm") withWorld(c, S.boss.x, S.boss.y, 0, (g) => drawBossSprite(g, S.boss, t));
      else withWorld(c, S.boss.x, S.boss.y, S.boss.facing < 0 && (S.boss.kind === "golem" || S.boss.kind === "warden"), (g) => drawBossSprite(g, S.boss, t));
    }
    // projectiles (shockwaves and seed pods keep their own art; the rest use the shared projectile art)
    for (const p of projectiles) {
      if (p.type === "shock") withWorld(c, p.x, p.y + 8, 0, (g) => HArt.drawShock(g, p, t));
      else if (p.type === "seed") withWorld(c, p.x, p.y, 0, (g) => HArt.drawSeed(g, p, t));
      else withWorld(c, 0, 0, 0, (g) => HArt.drawProjectile(g, p, t));
    }
    // minions
    for (const m of S.minions) {
      if (Math.abs(m.x - (cam.x + cam.jx)) > VW / ZOOM + 80) continue;
      withWorld(c, m.x, m.y + Math.sin(t * 3 + m.phase) * 2, m.facing < 0, (g) => HArt.drawMinion(g, m, t));
    }
    // fishing line and bobber
    if (S.fish && P && !P.dead && S.mode !== "title") {
      const f = S.fish, dip = f.state === "bite" ? Math.sin(t * 26) * 2.4 + 2.2 : Math.sin(t * 3.2) * 1.1;
      const hx = P.x + P.facing * 7, hy = P.y - 17;
      const px0 = (hx - ecx) * ZOOM + VW / 2, py0 = (hy - ecy) * ZOOM + VH / 2;
      const bx = (f.x - ecx) * ZOOM + VW / 2, by = (f.y + dip - ecy) * ZOOM + VH / 2;
      c.save();
      c.strokeStyle = "rgba(240,244,230,.82)"; c.lineWidth = 1.4;
      c.beginPath(); c.moveTo(px0, py0); c.quadraticCurveTo((px0 + bx) / 2, Math.min(py0, by) - 24, bx, by); c.stroke();
      if (f.state === "bite") {
        c.strokeStyle = "rgba(190,236,255,.6)"; c.lineWidth = 1.6;
        for (let rr2 = 0; rr2 < 2; rr2++) { const rad = 9 + rr2 * 7 + ((f.t * 28) % 8); c.beginPath(); c.ellipse(bx, by + 5, rad, rad * 0.36, 0, 0, TAU); c.stroke(); }
      }
      c.fillStyle = "#e8eef2"; c.beginPath(); c.arc(bx, by, 3.4, 0, TAU); c.fill();
      c.fillStyle = "#d84a3a"; c.beginPath(); c.arc(bx, by - 1.4, 3.2, Math.PI, 0); c.fill();
      c.restore();
    }
    // player
    if (P && !P.dead && S.mode !== "dead") {
      withWorld(c, P.x, P.y, P.facing < 0, (g) => {
        if (P.iframes > 0 && P.hurtT <= 0 && Math.floor(t * 22) % 2 === 0) g.globalAlpha = 0.5;
        HArt.drawPlayer(g, P, selId(), t);
      });
      // sword / pick slash arc
      if (P.attackT > 0) {
        const prog = 1 - clamp(P.attackT / 0.26, 0, 1);
        const alpha = Math.sin(Math.min(1, prog * 1.15) * Math.PI) * 0.9;
        if (alpha > 0.02) {
          withWorld(c, P.x, P.y - 12, 0, (g) => {
            g.save(); g.globalCompositeOperation = "lighter";
            const a0 = P.swingAim - 1.02 + prog * 0.55, a1 = P.swingAim + 0.98 + prog * 0.25;
            g.lineCap = "round";
            g.strokeStyle = "rgba(255,238,190," + (alpha * 0.32).toFixed(3) + ")"; g.lineWidth = 10;
            g.beginPath(); g.arc(0, 0, 34, a0, a1); g.stroke();
            g.strokeStyle = "rgba(255,246,220," + alpha.toFixed(3) + ")"; g.lineWidth = 3.2;
            g.beginPath(); g.arc(0, 0, 37, a0 + 0.1, a1); g.stroke();
            g.strokeStyle = "rgba(255,214,120," + (alpha * 0.7).toFixed(3) + ")"; g.lineWidth = 1.6;
            g.beginPath(); g.arc(0, 0, 29, a0 + 0.25, a1 - 0.1); g.stroke();
            g.restore();
          });
        }
      }
    }
    // particles
    for (const p of particles) {
      const a = clamp(p.life / p.max, 0, 1);
      c.globalAlpha = a; c.fillStyle = p.color;
      const sz = p.size * (p.glow ? 1.15 : 1);
      c.fillRect((p.x - ecx) * ZOOM + VW / 2 - sz / 2, (p.y - ecy) * ZOOM + VH / 2 - sz / 2, sz, sz);
    }
    c.globalAlpha = 1;
  }

  const glowSprites = {};
  function addGlow(c, x, y, radius, rgb, a) {
    if (radius <= 0 || a <= 0.004 || x < -radius || x > VW + radius || y < -radius || y > VH + radius) return;
    let sp = glowSprites[rgb];
    if (!sp) {
      sp = document.createElement("canvas"); sp.width = sp.height = 128;
      const g = sp.getContext("2d");
      const gr = g.createRadialGradient(64, 64, 2, 64, 64, 64);
      gr.addColorStop(0, "rgba(" + rgb + ",1)");
      gr.addColorStop(0.42, "rgba(" + rgb + ",0.42)");
      gr.addColorStop(1, "rgba(" + rgb + ",0)");
      g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
      glowSprites[rgb] = sp;
    }
    const prev = c.globalAlpha;
    c.globalAlpha = prev * Math.min(1, a);
    c.drawImage(sp, x - radius, y - radius, radius * 2, radius * 2);
    c.globalAlpha = prev;
  }

  function drawPostFx(c, titleMode, pal, ecx, ecy) {
    const t = S.animT, sx = (wx) => (wx - ecx) * ZOOM + VW / 2, sy = (wy) => (wy - ecy) * ZOOM + VH / 2;
    // additive glows from visible light tiles
    const ox = (-ecx * ZOOM + VW / 2), oy = (-ecy * ZOOM + VH / 2), TS = TILE * ZOOM;
    const tx0 = Math.max(0, Math.floor(-ox / TS)), tx1 = Math.min(W - 1, Math.floor((VW - ox) / TS));
    const ty0 = Math.max(0, Math.floor(-oy / TS)), ty1 = Math.min(H - 1, Math.floor((VH - oy) / TS));
    c.save(); c.globalCompositeOperation = "lighter";
    let glowCount = 0;
    for (let ty = ty0; ty <= ty1 && glowCount < 34; ty++) {
      for (let tx = tx0; tx <= tx1 && glowCount < 34; tx++) {
        const id = world.tiles[ty * W + tx]; if (id === 0) continue;
        let radius = 0, rgb = "255,178,84", baseA = 0.2;
        if (id === T.TORCH) { radius = 56 * ZOOM; }
        else if (id === T.LANTERN) { radius = 92 * ZOOM; baseA = 0.24; }
        else if (id === T.CRYSTAL) { radius = 74 * ZOOM; rgb = "96,208,255"; baseA = 0.2; }
        else if (id === T.SHROOM) { radius = 42 * ZOOM; rgb = "104,226,220"; baseA = 0.16; }
        else if (id === T.LAMP_ON) { radius = 86 * ZOOM; baseA = 0.24; }
        else if (id === T.METEOR) { radius = 54 * ZOOM; rgb = "214,160,255"; baseA = 0.2; }
        else continue;
        const fl = 0.84 + 0.16 * Math.sin(t * 9 + tx * 2.3 + ty * 1.7);
        const gx = ox + tx * TS + TS / 2, gy = oy + ty * TS + TS / 2;
        addGlow(c, gx, gy, radius * (0.9 + fl * 0.1), rgb, baseA * fl);
        glowCount++;
      }
    }
    // campfire glow
    const cf = campfirePos();
    addGlow(c, sx(cf.x), sy(cf.y - 13), 84 * ZOOM, "255,166,74", 0.2 + 0.06 * Math.sin(t * 9));
    // shrine heart or bloom
    if (!S.flags.heartTaken || titleMode) {
      const hy = world.heart.y + Math.sin(t * 2) * 3.5;
      addGlow(c, sx(world.heart.x), sy(hy), 58 * ZOOM, "255,130,92", 0.24 + 0.08 * Math.sin(t * 3.4));
    } else if (S.flags.bossDead && !S.boss) {
      addGlow(c, sx(world.pedestal.x), sy(world.pedestal.y - 24), 74 * ZOOM, "255,206,110", 0.22 + 0.06 * Math.sin(t * 2.2));
    }
    // boss core
    if (S.boss && !S.boss.dead) {
      const B = S.boss, pulse = 0.3 + 0.1 * Math.sin(t * (B.enraged ? 8 : 4.2));
      const byy = B.kind === "golem" || B.kind === "warden" ? B.y - 47 : B.y;
      addGlow(c, sx(B.x), sy(byy), (B.kind === "maw" ? 96 : 78) * ZOOM, B.enraged ? "255,112,72" : "255,172,80", pulse);
    }
    if (S.fish && S.fish.state === "bite") addGlow(c, sx(S.fish.x), sy(S.fish.y), 26 * ZOOM, "160,220,255", 0.3);
    // glowing projectiles
    for (const p of projectiles) {
      if (p.type === "seed") addGlow(c, sx(p.x), sy(p.y), 20 * ZOOM, "255,186,86", 0.28);
      else if (p.type === "bolt") addGlow(c, sx(p.x), sy(p.y), 20 * ZOOM, p.col === "#9ad8ff" ? "154,216,255" : p.col === "#fff6c0" ? "255,246,192" : "255,181,68", 0.3);
      else if (p.type === "eye") addGlow(c, sx(p.x), sy(p.y), 18 * ZOOM, "255,110,120", 0.28);
      else if (p.type === "shot") addGlow(c, sx(p.x), sy(p.y), 14 * ZOOM, "255,170,90", 0.22);
    }
    // player aura in dark caves (small warm touch so the hero stays readable)
    if (P && !titleMode && S.mode !== "title") {
      const ptx = Math.floor(P.x / TILE), pty = Math.floor((P.y - 10) / TILE);
      const depth = pty - (world.surface[clamp(ptx, 0, W - 1)] || 40);
      if (depth > 6) addGlow(c, sx(P.x), sy(P.y - 12), 58 * ZOOM, "255,196,130", 0.13);
    }
    // fireflies at dusk/night on the surface
    if (P && pal.night > 0.28) {
      const ptx = Math.floor(P.x / TILE), pty = Math.floor(P.y / TILE);
      const depth = pty - (world.surface[clamp(ptx, 0, W - 1)] || 40);
      if (depth < 6) {
        const night = pal.night;
        for (const fl of fireflies) {
          const a = t * fl.sp + fl.ph;
          const fx = P.x + fl.ox * TILE * 0.55 + Math.cos(a) * fl.amp;
          const sTx = clamp(Math.floor(fx / TILE), 0, W - 1);
          const groundY = (world.surface[sTx] - 2.3) * TILE;
          const fy = groundY + fl.oy * TILE * 0.5 + Math.sin(a * 1.3) * fl.amp * 0.45;
          const alpha = night * (0.35 + 0.65 * Math.max(0, Math.sin(t * 1.5 + fl.ph * 3.1)));
          if (alpha < 0.03) continue;
          const gx = sx(fx), gy = sy(fy);
          if (gx < -20 || gx > VW + 20 || gy < -20 || gy > VH + 20) continue;
          addGlow(c, gx, gy, 7 * ZOOM, "214,255,140", alpha * 0.55);
          c.fillStyle = "rgba(240,255,180," + Math.min(1, alpha).toFixed(3) + ")";
          c.fillRect(Math.round(gx - fl.r), Math.round(gy - fl.r), Math.ceil(fl.r * 2), Math.ceil(fl.r * 2));
        }
      }
    }
    c.restore();
    // ---- ambient weather and wildlife (screen space) ----
    const ptx0 = P ? clamp(Math.floor(P.x / TILE), 0, W - 1) : 0;
    const pty0 = P ? Math.floor(P.y / TILE) : 0;
    const inCave = P ? (pty0 - world.surface[ptx0] > 5) : false;
    if (!inCave) {
      // drifting leaves and pollen
      const leafA = clamp(1 - pal.night * 0.65, 0.3, 1);
      for (let i = 0; i < 12; i++) {
        const ph = i * 1.7;
        const lx = ((i * 137.5 + t * (16 + (i % 3) * 8) - ecx * 0.25) % (VW + 60) + VW + 60) % (VW + 60) - 30;
        const ly = ((i * 71.3 + t * (24 + (i % 4) * 6) + Math.sin(t * 1.3 + ph) * 22) % (VH + 40) + VH + 40) % (VH + 40) - 20;
        c.save(); c.translate(lx, ly); c.rotate(t * (1.1 + (i % 3) * 0.5) + ph);
        c.fillStyle = i % 3 === 0 ? "rgba(233,196,106," + (0.5 * leafA).toFixed(3) + ")" : i % 3 === 1 ? "rgba(140,220,120," + (0.45 * leafA).toFixed(3) + ")" : "rgba(214,160,90," + (0.45 * leafA).toFixed(3) + ")";
        c.fillRect(-3, -1.5, 6, 3); c.fillRect(-1, -2.5, 2, 5);
        c.restore();
      }
      // butterflies near the meadow floor
      if (pal.night < 0.5 && P) {
        for (let i = 0; i < 4; i++) {
          const bx = P.x + Math.sin(t * 0.5 + i * 2.1) * 96 + (i - 1.5) * 44;
          const sTx = clamp(Math.floor(bx / TILE), 0, W - 1);
          const by = (world.surface[sTx] - 1.7) * TILE + Math.sin(t * 3.1 + i) * 8;
          const gx = sx(bx), gy = sy(by);
          if (gx < -20 || gx > VW + 20 || gy < -20 || gy > VH + 20) continue;
          const flap = Math.abs(Math.sin(t * 14 + i * 1.7));
          c.save(); c.translate(gx, gy); c.fillStyle = i % 2 ? "rgba(255,226,150,.9)" : "rgba(170,230,255,.9)";
          c.beginPath(); c.ellipse(-3 * flap - 1, 0, 3 * flap + 1, 2.4, -0.4, 0, TAU); c.fill();
          c.beginPath(); c.ellipse(3 * flap + 1, 0, 3 * flap + 1, 2.4, 0.4, 0, TAU); c.fill();
          c.restore();
        }
      }
      // light rain on every fourth day
      if (!titleMode && S.day % 4 === 2 && S.tod > 0.32 && S.tod < 0.68) {
        c.save(); c.strokeStyle = "rgba(190,225,245,.32)"; c.lineWidth = 1.2; c.beginPath();
        for (let i = 0; i < 64; i++) {
          const rx = ((i * 197.3 + t * 140) % (VW + 80)) - 40;
          const ry = ((i * 83.7 + t * 760) % (VH + 60)) - 30;
          c.moveTo(rx, ry); c.lineTo(rx - 5, ry + 16);
        }
        c.stroke(); c.restore();
      }
    }
    // goal guide arrow
    if (!titleMode && S.mode === "playing" && P && !P.dead && S.guide) {
      const px0 = sx(P.x), py0 = sy(P.y - 12), gx = sx(S.guide.x), gy = sy(S.guide.y);
      const dx = gx - px0, dy = gy - py0, dist = Math.hypot(dx, dy);
      if (dist > 170) {
        const ang = Math.atan2(dy, dx);
        const rad = Math.min(VW, VH) * 0.3;
        const ax = clamp(px0 + Math.cos(ang) * rad, 44, VW - 44), ay = clamp(py0 + Math.sin(ang) * rad, 74, VH - 120);
        c.save(); c.translate(ax, ay); c.rotate(ang); c.translate(Math.sin(t * 4) * 3, 0);
        c.fillStyle = "rgba(8,19,13,.7)"; c.beginPath(); c.arc(0, 0, 15, 0, TAU); c.fill();
        c.strokeStyle = "rgba(233,196,106,.55)"; c.lineWidth = 1.5; c.stroke();
        c.fillStyle = "#ffe39a"; c.beginPath(); c.moveTo(8, 0); c.lineTo(-4, -6); c.lineTo(-1, 0); c.lineTo(-4, 6); c.closePath(); c.fill();
        c.restore();
      }
    }
    // floating damage numbers (always readable)
    if (!titleMode && numbers.length) {
      c.save(); c.textAlign = "center"; c.textBaseline = "middle";
      for (const n of numbers) {
        const a = clamp(n.life / (n.max * 0.55), 0, 1);
        c.globalAlpha = a;
        c.font = (n.big ? "800 " : "800 ") + (n.big ? 21 : 14) + "px 'Trebuchet MS', system-ui, sans-serif";
        const nx = sx(n.x), ny = sy(n.y);
        c.lineWidth = n.big ? 4.5 : 3.2; c.strokeStyle = "rgba(12,10,8,.85)"; c.strokeText(n.text, nx, ny);
        c.fillStyle = n.color; c.fillText(n.text, nx, ny);
      }
      c.restore();
    }
    // cursor tile highlight + placement ghost
    if (!titleMode && S.mode === "playing" && P && !P.dead) {
      const ccur = cursorTile(), id = HW.getTile(world, ccur.tx, ccur.ty);
      if (inReach(ccur.tx, ccur.ty) && (id !== T.AIR || (selItem() && selItem().place != null))) {
        const dx = Math.round(ox + ccur.tx * TS + 1), dy = Math.round(oy + ccur.ty * TS + 1), sz = TS - 2;
        const def = TILES[id], it = selItem();
        let col = "rgba(255,236,180,.92)";
        if (id !== T.AIR) {
          if (def.hardness === Infinity || def.tier >= 90) col = "rgba(255,128,112,.9)";
          else if (def.hardness > 0) {
            const tier = it && it.tool ? it.tier : 0;
            col = def.tier <= tier ? (mining.active ? "rgba(255,214,120,.98)" : "rgba(255,240,200,.88)") : "rgba(255,128,112,.95)";
          }
        } else {
          // ghost preview of the block about to be placed
          if (it && it.place != null && itemCount(selId()) > 0) {
            const bad = tileOverlapsPlayer(ccur.tx, ccur.ty) || tileOverlapsEnemy(ccur.tx, ccur.ty);
            col = bad ? "rgba(255,128,112,.9)" : "rgba(150,232,140,.92)";
            c.save(); c.globalAlpha = 0.5;
            c.drawImage(HW.atlas, ((tileHash(ccur.tx, ccur.ty, 5) * 4) | 0) * 16, it.place * 16, 16, 16, dx + 1, dy + 1, sz - 2, sz - 2);
            c.restore();
          }
        }
        // corner brackets + soft fill
        c.fillStyle = col.replace(/[\d.]+\)$/, "0.08)"); c.fillRect(dx, dy, sz, sz);
        c.strokeStyle = col; c.lineWidth = 2.5; c.lineCap = "square";
        const L = 8; c.beginPath();
        c.moveTo(dx, dy + L); c.lineTo(dx, dy); c.lineTo(dx + L, dy);
        c.moveTo(dx + sz - L, dy); c.lineTo(dx + sz, dy); c.lineTo(dx + sz, dy + L);
        c.moveTo(dx + sz, dy + sz - L); c.lineTo(dx + sz, dy + sz); c.lineTo(dx + sz - L, dy + sz);
        c.moveTo(dx + L, dy + sz); c.lineTo(dx, dy + sz); c.lineTo(dx, dy + sz - L); c.stroke();
        if (mining.active && mining.progress > 0) {
          const pct = clamp(mining.progress, 0, 1);
          c.fillStyle = "rgba(12,16,12,.7)"; c.fillRect(dx + 4, dy + sz + 4, sz - 8, 4);
          c.fillStyle = "#ffd978"; c.fillRect(dx + 4, dy + sz + 4, (sz - 8) * pct, 4);
        }
      }
    }
  }

  function renderScene(titleMode) {
    if (!world || !bg) return;
    const t = S.animT, pal = HArt.palette(S.tod);
    const ecx = cam.x + cam.jx, ecy = cam.y + cam.jy;
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0); ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over"; ctx.imageSmoothingEnabled = false;
    const horizonY = ((world.campY - 0.4) * TILE - ecy) * ZOOM + VH / 2;
    let caveAmt = 0;
    if (!titleMode) {
      const ct = Math.floor(ecy / TILE), ctx2 = clamp(Math.floor(ecx / TILE), 0, W - 1);
      const dep = ct - world.surface[ctx2];
      caveAmt = clamp((dep - 1.2) / 6.5, 0, 1);
      if (Math.abs(ecx - world.heart.x) < 17 * TILE && ecy > (world.yShrine - 9) * TILE) caveAmt = Math.max(caveAmt, clamp((ecy - (world.yShrine - 9) * TILE) / (4 * TILE), 0, 1));
    }
    HArt.drawBackground(ctx, VW, VH, bg, S.tod, t, ecx, horizonY, caveAmt);
    if (!titleMode && P && world) {
      const ctxS = clamp(Math.floor(ecx / TILE), 0, W - 1);
      const regFx = HC.regionAt(world, ecx, (world.surface[ctxS] - 1) * TILE);
      HArt.drawRegionFx(ctx, VW, VH, regFx, t, S.tod, ecx, horizonY, caveAmt, S.mistfall, S.emberfall);
    }
    // draw world into transparent scene buffer
    sctx.setTransform(DPR, 0, 0, DPR, 0, 0); sctx.clearRect(0, 0, VW, VH); sctx.globalAlpha = 1; sctx.globalCompositeOperation = "source-over";
    drawWorldScene(sctx, titleMode);
    // darken the world buffer with the light map (source-atop leaves transparent pixels alone)
    const TS2 = TILE * ZOOM;
    const lx = Math.round(-ecx * ZOOM + VW / 2), ly = Math.round(-ecy * ZOOM + VH / 2);
    const ltx0 = Math.max(0, Math.floor(-lx / TS2)), lty0 = Math.max(0, Math.floor(-ly / TS2));
    const ltx1 = Math.min(W, Math.ceil((VW - lx) / TS2)), lty1 = Math.min(H, Math.ceil((VH - ly) / TS2));
    if (ltx1 > ltx0 && lty1 > lty0) {
      sctx.imageSmoothingEnabled = true; sctx.globalCompositeOperation = "source-atop";
      sctx.drawImage(world.lightCanvas, ltx0, lty0, ltx1 - ltx0, lty1 - lty0, lx + ltx0 * TS2, ly + lty0 * TS2, (ltx1 - ltx0) * TS2, (lty1 - lty0) * TS2);
      sctx.globalCompositeOperation = "source-over"; sctx.imageSmoothingEnabled = false;
    }
    // composite the lit world over the sky
    ctx.drawImage(sceneCv, 0, 0, VW, VH);
    drawPostFx(ctx, titleMode, pal, ecx, ecy);
    // soft vignette (pre-rendered once per size)
    if (!vignetteCv) {
      vignetteCv = document.createElement("canvas"); vignetteCv.width = VW; vignetteCv.height = VH;
      const vc = vignetteCv.getContext("2d");
      const vg = vc.createRadialGradient(VW / 2, VH * 0.48, Math.min(VW, VH) * 0.34, VW / 2, VH * 0.5, Math.max(VW, VH) * 0.74);
      vg.addColorStop(0, "rgba(0,0,0,0)"); vg.addColorStop(0.74, "rgba(0,0,0,.08)"); vg.addColorStop(1, "rgba(0,0,0,.44)");
      vc.fillStyle = vg; vc.fillRect(0, 0, VW, VH);
    }
    ctx.drawImage(vignetteCv, 0, 0);
  }

  /* ---------------------------------------------------------------- HUD per-frame updates */
  let lastHpShown = -1, lastClockTxt = "", lastDepthTxt = "", lastTipHtml = "", lastTipMode = "", lastHeartPulse = 0;
  function ensureHearts() {
    if (D.hearts.children.length === 5) return;
    let h = ""; for (let i = 0; i < 5; i++) h += '<span class="heart"><i></i></span>';
    D.hearts.innerHTML = h; lastHpShown = -1;
  }
  function updateHearts() {
    if (!D.hearts) return; ensureHearts();
    const hp = Math.ceil((P ? P.hp : 0) * 10) / 10;
    if (hp !== lastHpShown) {
      const kids = D.hearts.children;
      for (let i = 0; i < 5; i++) {
        const pct = clamp((hp - i * 20) / 20, 0, 1);
        const fill = kids[i].firstChild;
        fill.style.width = (pct * 100).toFixed(1) + "%";
        kids[i].classList.toggle("empty", pct <= 0.001);
      }
      if (lastHpShown >= 0 && hp < lastHpShown) {
        for (let i = 0; i < 5; i++) { kids[i].classList.remove("pulse"); void kids[i].offsetWidth; kids[i].classList.add("pulse"); }
      }
      if (hp > lastHpShown && lastHpShown >= 0) { /* healed — subtle no-op */ }
      lastHpShown = hp;
    }
  }
  function depthRegion() {
    const tx = clamp(Math.floor(P.x / TILE), 0, W - 1), ty = Math.floor(P.y / TILE);
    const depth = ty - world.surface[tx];
    const reg = HC.regionAt(world, P.x, P.y - 8);
    const label = HC.regionLabel(reg);
    if (P.inWater) return { depth: depth, label: "Swimming · " + label };
    if (reg === "underworld") return { depth: Math.max(0, depth), label: label + " · " + Math.max(0, depth) + " deep" };
    if (reg === "dungeon" || reg === "temple") return { depth: Math.max(0, depth), label: label };
    if (reg === "jungle") return { depth: Math.max(0, depth), label: label };
    if (depth > 4 || (P.y > (world.yShrine - 9) * TILE && Math.abs(P.x - world.heart.x) < 20 * TILE)) {
      if (reg === "blight") return { depth: Math.max(0, depth), label: label + " · " + Math.max(0, depth) + " deep" };
      return { depth: Math.max(0, depth), label: "Underground · " + Math.max(0, depth) + " deep" };
    }
    if (Math.abs(P.x - world.spawn.x) < 5 * TILE && reg === "meadow") return { depth: depth, label: "Camp" };
    return { depth: depth, label: label };
  }
  function updateHUDFast() {
    if (!P || !world) return;
    ensureHearts();
    if (D.hearts) {
      if (Math.ceil(P.hp * 10) / 10 !== lastHpShown) updateHearts();
    }
    // clock
    const pal = HArt.palette(S.tod), hour = S.tod * 24, hh = Math.floor(hour), mm = Math.floor((hour - hh) * 60);
    const bmNow = isBloodMoon();
    const clock = "Day " + S.day + " · " + (hh < 10 ? "0" : "") + hh + ":" + (mm < 10 ? "0" : "") + mm + (bmNow ? " · BLOOD MOON" : "");
    if (clock !== lastClockTxt) {
      lastClockTxt = clock; elText(D.clockTxt, clock);
      elText(D.clockIcon, bmNow || pal.night > 0.5 ? "☾" : pal.night > 0.2 ? "◐" : "☀");
      const cc = document.getElementById("clockChip"); if (cc) cc.classList.toggle("blood", bmNow);
    }
    // region / depth
    const reg = depthRegion();
    if (reg.label !== lastDepthTxt) {
      lastDepthTxt = reg.label; elText(D.depthTxt, reg.label);
      D.depthChip.classList.toggle("deeper", reg.depth > 4 || P.inWater);
    }
    // underwater tint
    const under = isPlaying() && P.inWater;
    if (D.underwater) { const v = under ? "1" : "0"; if (D.underwater.style.opacity !== v) D.underwater.style.opacity = v; }
    // prompt: heart, NPC, chest or campfire rest
    const showHeart = isPlaying() && !P.dead && nearHeart() && !(S.boss && !S.boss.dead);
    const nearN = isPlaying() && !P.dead && !showHeart ? npcNear(48) : null;
    const nearC = isPlaying() && !P.dead && !showHeart && !nearN ? chestAtCursor() : null;
    const showFire = isPlaying() && !P.dead && !showHeart && !nearN && !nearC && nearCampfire() && !(S.boss && !S.boss.dead);
    const showPrompt = showHeart || showFire || !!nearN || !!nearC;
    D.prompt.classList.toggle("hidden", !showPrompt);
    if (showHeart) elText(D.promptTxt, "Take the Sunken Rootheart");
    else if (nearN) elText(D.promptTxt, "Talk to " + (npcDef(nearN.id).name || "neighbour"));
    else if (nearC) elText(D.promptTxt, "Open chest");
    else if (showFire) elText(D.promptTxt, "Rest by the fire until dawn");
    // mana bar and active buffs
    if (D.manaFill) { const mm = maxManaOf(), wv = (clamp(P.mana / mm, 0, 1) * 100).toFixed(1) + "%"; if (D.manaFill.style.width !== wv) D.manaFill.style.width = wv; }
    if (D.manaTxt) elText(D.manaTxt, Math.floor(P.mana) + "/" + Math.floor(maxManaOf()));
    if (D.buffRow) {
      let bh = "";
      const bn = { iron: ["Ironskin", "def"], swift: ["Swiftness", "spd"], regen: ["Regen", "reg"], owl: ["Night Owl", "owl"], might: ["Strength", "str"], haste: ["Haste", "spd"], mregen: ["Mana Dew", "mregen"], feather: ["Feather", "reg"] };
      for (const bk in P.buffs) if (P.buffs[bk] > 0 && bn[bk]) bh += '<span class="buffChip ' + bn[bk][1] + '">' + bn[bk][0] + ' ' + Math.ceil(P.buffs[bk]) + 's</span>';
      if (D.buffRow.__h !== bh) { D.buffRow.__h = bh; D.buffRow.innerHTML = bh; }
    }
    // contextual tile tip
    let tip = "";
    if (isPlaying() && !isTouch && !P.dead) {
      const c = cursorTile(), id = HW.getTile(world, c.tx, c.ty), def = TILES[id], it = selItem();
      if (inReach(c.tx, c.ty)) {
        if (id !== T.AIR) {
          tip = "<b>" + def.name + "</b>";
          if (def.hardness === Infinity || def.tier >= 90) tip += "<em>Unbreakable</em>";
          else if (def.tier > 0) {
            const tier = it && it.tool ? it.tier : 0;
            tip += def.tier <= tier ? "<span>Hold LMB to mine</span>" : "<em>Needs " + (def.tier >= 3 ? "Iron Pickaxe" : "Copper Pickaxe") + "</em>";
          } else if (def.hardness > 0) tip += "<span>Hold LMB to gather</span>";
        } else if (it && it.place != null && itemCount(selId()) > 0) {
          tip = "<b>" + it.name + "</b><span>RMB to place" + (TILES[it.place].needsSupport ? " (needs support)" : "") + "</span>";
        }
      } else if (id !== T.AIR) tip = "<b>" + def.name + "</b><span>Too far to reach</span>";
    }
    if (tip !== lastTipHtml) { lastTipHtml = tip; D.tileTip.innerHTML = tip; }
    D.tileTip.classList.toggle("hidden", !tip);
  }

  /* ---------------------------------------------------------------- input: keyboard */
  function bindKeyboard() {
    window.addEventListener("keydown", (e) => {
      const code = e.code;
      if (e.repeat && (code === "KeyE" || code === "Tab" || code === "KeyP" || code === "Escape")) { e.preventDefault(); return; }
      if (S.mode === "intro") { if (code === "Space" || code === "Enter" || code === "Escape") { e.preventDefault(); skipIntro(); } return; }
      if (S.mode === "title") {
        if (code === "Enter") { e.preventDefault(); unlockAudio(); const qs = new URLSearchParams(location.search), seed = qs.get("seed") ? (Number(qs.get("seed")) >>> 0) : 0; startNewWorld(seed, false); }
        return;
      }
      if (code === "Escape") {
        if (S.mode === "chest") { e.preventDefault(); closeStorage(); return; }
        if (S.mode === "npc") { e.preventDefault(); closeNpc(); return; }
        if (S.mode === "map") { e.preventDefault(); closeMap(); return; }
        if (S.mode === "inventory") { e.preventDefault(); closeInventory(); return; }
        if (S.howReturn) { e.preventDefault(); closeHow(); return; }
        if (S.mode === "paused") { e.preventDefault(); resumeGame(); return; }
        if (S.mode === "playing") { e.preventDefault(); pauseGame(); return; }
        return;
      }
      if (S.howReturn) { if (code === "Space" || code === "Enter") { e.preventDefault(); closeHow(); } return; }
      if (S.mode === "chest") { if (code === "KeyE") { e.preventDefault(); closeStorage(); } return; }
      if (S.mode === "npc") { if (code === "KeyE") { e.preventDefault(); closeNpc(); } return; }
      if (S.mode === "map") { if (code === "KeyM") { e.preventDefault(); closeMap(); } return; }
      if (S.mode === "inventory") { if (code === "KeyE" || code === "Tab") { e.preventDefault(); closeInventory(); } return; }
      if (S.mode === "paused") { if (code === "KeyP") { e.preventDefault(); resumeGame(); } return; }
      if (S.mode === "dead") { if (code === "Enter" || code === "Space") { e.preventDefault(); respawn(); } return; }
      if (S.mode === "victory") return;
      if (S.mode !== "playing") return;
      if (code === "Tab" || code === "KeyE" || code === "Space" || (code.indexOf("Arrow") === 0) || code === "KeyP" || code.indexOf("Digit") === 0) e.preventDefault();
      keys[code] = true;
      if (code === "Space" || code === "KeyW" || code === "ArrowUp") { if (!e.repeat) jumpPressed = true; }
      if (code === "Tab") { openInventory(); return; }
      if (code === "KeyE") {
        const inter = currentInteraction();
        if (inter && inter.kind !== "use") { interactOrUse(); return; }
        openInventory(); return;
      }
      if (code === "KeyM") { openMap(); return; }
      if (code === "KeyF" || code === "KeyG") { fireHook(); return; }
      if (code === "KeyP") { pauseGame(); return; }
      if (code.indexOf("Digit") === 0) {
        const d = Number(code.slice(5)); if (d >= 1 && d <= 9) selectSlot(d - 1); else if (d === 0) selectSlot(9);
      }
    });
    window.addEventListener("keyup", (e) => {
      keys[e.code] = false;
      if (e.code === "Space" || e.code === "KeyW" || e.code === "ArrowUp") touchJump = false;
    });
    window.addEventListener("blur", () => { keysDownClear(); });
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) { keysDownClear(); if (isPlaying()) { saveRun(false); } }
      else { lastT = performance.now(); }
    });
  }

  /* ---------------------------------------------------------------- input: pointer / mouse */
  function mouseFromEvent(e) {
    const r = canvas.getBoundingClientRect();
    mouse.sx = clamp(e.clientX - r.left, 0, VW); mouse.sy = clamp(e.clientY - r.top, 0, VH);
    updateMouseWorld();
  }
  function bindMouse() {
    canvas.addEventListener("pointerdown", (e) => {
      if (S.mode !== "playing") return;
      mouseFromEvent(e);
      if (e.pointerType === "touch") {
        mouse.touch = true;
        if (touchMode === "place") {
          const c = cursorTile(); attemptPlace(c.tx, c.ty); mouse.lmb = false;
        } else { mouse.lmb = true; }
        e.preventDefault(); return;
      }
      if (e.button === 0) { onPrimaryDown(); e.preventDefault(); }
      else if (e.button === 2) { onSecondaryDown(); e.preventDefault(); }
    });
    window.addEventListener("pointermove", (e) => {
      if (e.pointerType === "touch") {
        if (mouse.touch && mouse.lmb && S.mode === "playing") mouseFromEvent(e);
        return;
      }
      if (S.mode === "playing" || S.mode === "title") mouseFromEvent(e);
    });
    window.addEventListener("pointerup", (e) => {
      if (e.pointerType === "touch") { if (mouse.touch) { mouse.lmb = false; mouse.touch = false; } return; }
      if (e.button === 0) mouse.lmb = false; else if (e.button === 2) mouse.rmb = false;
    });
    window.addEventListener("pointercancel", () => { if (mouse.touch) { mouse.lmb = false; mouse.touch = false; } });
    canvas.addEventListener("contextmenu", (e) => e.preventDefault());
    canvas.addEventListener("wheel", (e) => { if (S.mode !== "playing") return; e.preventDefault(); cycleSlot(e.deltaY > 0 ? 1 : -1); }, { passive: false });
    document.addEventListener("contextmenu", (e) => { if (e.target === canvas) e.preventDefault(); });
  }

  /* ---------------------------------------------------------------- input: touch controls */
  function updateTouchPlaceLabel() {
    if (!D.tPlace) return;
    D.tPlace.textContent = touchMode === "place" ? "PLACE" : "MINE";
    D.tPlace.classList.toggle("on", touchMode === "place");
    D.tPlace.setAttribute("aria-label", touchMode === "place" ? "Tap tiles to place blocks" : "Tap tiles to mine");
  }
  function bindTouch() {
    function setKnob(dx, dy) { if (D.stickKnob) D.stickKnob.style.transform = "translate(" + dx + "px," + dy + "px)"; }
    function stickMove(e) {
      if (!stick.active) return;
      const r = D.stick.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      let dx = e.clientX - cx, dy = e.clientY - cy; const max = 42, d = Math.hypot(dx, dy) || 1;
      if (d > max) { dx = (dx / d) * max; dy = (dy / d) * max; }
      stick.x = dx / max; stick.y = dy / max; setKnob(dx, dy);
      if (stick.y < -0.68 && !stick.upArmed) { stick.upArmed = true; jumpPressed = true; }
      else if (stick.y > -0.3) stick.upArmed = false;
      e.preventDefault();
    }
    D.stick.addEventListener("pointerdown", (e) => {
      if (S.mode !== "playing") return;
      stick.active = true; stick.id = e.pointerId; stick.upArmed = false;
      try { D.stick.setPointerCapture(e.pointerId); } catch (err) {}
      stickMove(e);
    });
    D.stick.addEventListener("pointermove", (e) => { if (stick.active && e.pointerId === stick.id) stickMove(e); });
    const stickEnd = (e) => { if (stick.active && (e.pointerId == null || e.pointerId === stick.id)) { stick.active = false; stick.x = 0; stick.y = 0; stick.upArmed = false; setKnob(0, 0); } };
    D.stick.addEventListener("pointerup", stickEnd); D.stick.addEventListener("pointercancel", stickEnd); D.stick.addEventListener("lostpointercapture", stickEnd);
    function holdBtn(el, onDown, onUp) {
      if (!el) return;
      el.addEventListener("pointerdown", (e) => { e.preventDefault(); try { el.setPointerCapture(e.pointerId); } catch (err) {} if (onDown) onDown(); });
      const end = (e) => { if (onUp) onUp(); };
      el.addEventListener("pointerup", end); el.addEventListener("pointercancel", end); el.addEventListener("pointerleave", end);
    }
    holdBtn(D.tJump, () => { if (S.mode === "playing") { touchJump = true; jumpPressed = true; D.tJump.classList.add("down"); } }, () => { touchJump = false; D.tJump.classList.remove("down"); });
    D.tSwing.addEventListener("pointerdown", (e) => { e.preventDefault(); if (S.mode === "playing") { AU.unlock(); mouse.wx = P.x + P.facing * 44; mouse.wy = P.y - 12; mouse.sx = (mouse.wx - cam.x) * ZOOM + VW / 2; mouse.sy = (mouse.wy - cam.y) * ZOOM + VH / 2; doSwing(); D.tSwing.classList.add("down"); } });
    D.tSwing.addEventListener("pointerup", () => D.tSwing.classList.remove("down"));
    D.tSwing.addEventListener("pointercancel", () => D.tSwing.classList.remove("down"));
    D.tUse.addEventListener("pointerdown", (e) => { e.preventDefault(); if (S.mode === "playing") { AU.unlock(); interactOrUse(); D.tUse.classList.add("down"); } });
    D.tUse.addEventListener("pointerup", () => D.tUse.classList.remove("down"));
    D.tPlace.addEventListener("pointerdown", (e) => { e.preventDefault(); touchMode = touchMode === "place" ? "mine" : "place"; updateTouchPlaceLabel(); if (isPlaying()) showToast(touchMode === "place" ? "Tap a tile to place the selected block" : "Tap tiles to mine"); AU.sfx("click"); });
    updateTouchPlaceLabel();
  }

  /* ---------------------------------------------------------------- buttons and panels */
  function bindUI() {
    D.startBtn.addEventListener("click", () => {
      unlockAudio(); AU.sfx("click");
      const qs = new URLSearchParams(location.search), seed = qs.get("seed") ? (Number(qs.get("seed")) >>> 0) : 0;
      startNewWorld(seed, false);
    });
    D.continueBtn.addEventListener("click", () => { unlockAudio(); AU.sfx("click"); continueGame(false); });
    if (D.intro) D.intro.addEventListener("click", () => { skipIntro(); });
    D.howBtn.addEventListener("click", () => openHow("title"));
    D.howClose.addEventListener("click", closeHow); D.howClose2.addEventListener("click", closeHow);
    D.titleMute.addEventListener("click", toggleMute); D.muteBtn.addEventListener("click", toggleMute);
    D.bagBtn.addEventListener("click", () => { if (S.mode === "playing") openInventory(); });
    D.pauseBtn.addEventListener("click", () => { if (S.mode === "playing") pauseGame(); });
    D.resumeBtn.addEventListener("click", () => { AU.sfx("click"); resumeGame(); });
    D.pauseHowBtn.addEventListener("click", () => openHow("pause"));
    D.pauseSaveBtn.addEventListener("click", () => { saveRun(false); AU.sfx("click"); elText(D.pauseTag, "Saved in this browser. The grove waits."); });
    D.pauseQuitBtn.addEventListener("click", () => { saveRun(false); AU.sfx("click"); quitToTitle(); });
    D.invClose.addEventListener("click", closeInventory);
    D.invGrid.addEventListener("click", (e) => {
      const eqb = e.target.closest ? e.target.closest(".equipBtn") : null;
      if (eqb) { const eid = eqb.getAttribute("data-equip"); if (eid && equipItem(eid)) { AU.sfx("equip"); } return; }
      const card = e.target.closest ? e.target.closest(".invItem") : null; if (!card) return;
      const id = card.getAttribute("data-id"); if (!id || itemCount(id) <= 0) return;
      const at = S.hotbar.indexOf(id);
      if (at >= 0) S.sel = at; else S.hotbar[S.sel] = id;
      AU.sfx("click"); renderHotbar(); renderInventory();
    });
    if (D.invEquip) D.invEquip.addEventListener("click", (e) => {
      const b = e.target.closest ? e.target.closest(".eqSlot") : null; if (!b) return;
      const slot = b.getAttribute("data-slot"); if (slot) { unequipSlot(slot); }
    });
    D.craftList.addEventListener("click", (e) => {
      const btn = e.target.closest ? e.target.closest(".craftBtn") : null; if (!btn) return;
      if (!btn.disabled) craftItem(btn.getAttribute("data-id")); else AU.sfx("deny");
    });
    D.hotbar.addEventListener("click", (e) => {
      const b = e.target.closest ? e.target.closest(".slot") : null; if (!b) return;
      if (S.mode === "playing") selectSlot(Number(b.getAttribute("data-idx")));
    });
    D.respawnBtn.addEventListener("click", () => { AU.unlock(); respawn(); });
    D.vicContinue.addEventListener("click", () => { AU.unlock(); AU.sfx("click"); keepExploring(); });
    D.vicNew.addEventListener("click", () => { AU.unlock(); AU.sfx("click"); startNewWorld(0); });
    D.vicTitle.addEventListener("click", () => { AU.sfx("click"); if (S.mode === "victory") { saveRun(false); quitToTitle(); } });
    if (D.mapBtn) D.mapBtn.addEventListener("click", () => { if (S.mode === "playing") openMap(); });
    if (D.npcClose) D.npcClose.addEventListener("click", () => { AU.sfx("click"); closeNpc(); });
    if (D.chestClose) D.chestClose.addEventListener("click", () => { AU.sfx("click"); closeStorage(); });
    if (D.chestItems) D.chestItems.addEventListener("click", (e) => { const b = e.target.closest ? e.target.closest("[data-take]") : null; if (b) takeItem(b.getAttribute("data-take")); });
    if (D.chestPack) D.chestPack.addEventListener("click", (e) => { const b = e.target.closest ? e.target.closest("[data-store]") : null; if (b) storeItem(b.getAttribute("data-store")); });
    if (D.mapClose) D.mapClose.addEventListener("click", () => { AU.sfx("click"); closeMap(); });
    if (D.npcActions) D.npcActions.addEventListener("click", (e) => { const b = e.target.closest ? e.target.closest("[data-act]") : null; if (!b || b.disabled) return; const act = b.getAttribute("data-act"); if (act === "heal") npcHeal(); else if (act === "angler") anglerTurnIn(); });
    if (D.npcShop) D.npcShop.addEventListener("click", (e) => { const b = e.target.closest ? e.target.closest("[data-buy]") : null; if (!b || b.disabled) return; buyFromNpc(b.getAttribute("data-buy"), Number(b.getAttribute("data-n")) || 1, Number(b.getAttribute("data-price")) || 0); });
    window.addEventListener("resize", resize);
    document.addEventListener("pointerdown", unlockAudio, { capture: true });
    window.addEventListener("keydown", unlockAudio, { capture: true });
  }

  /* ---------------------------------------------------------------- main loop */
  function frame(now) {
    requestAnimationFrame(frame);
    if (!S.ready) return;
    let dt = (now - lastT) / 1000;
    if (!isFinite(dt) || dt < 0) dt = 0;
    lastT = now;
    if (dt > 0.05) dt = 0.05;
    S.animT += dt;
    if (S.mode === "title") {
      updateTitle(dt); renderScene(true);
    } else if (S.mode === "intro") {
      updateIntro(dt); renderScene(false);
    } else if (S.mode === "playing") {
      if (S.hitstop > 0) S.hitstop -= dt;
      else updatePlaying(dt);
      if (S.mode === "playing" || S.mode === "dead" || S.mode === "victory") { renderScene(false); updateHUDFast(); }
    } else if (S.mode === "victory") {
      updateParticles(dt); cam.shake *= Math.exp(-9 * dt); cam.jx = (Math.random() * 2 - 1) * cam.shake; cam.jy = (Math.random() * 2 - 1) * cam.shake;
      renderScene(false); updateHUDFast();
    } else if (S.mode === "dead") {
      updateParticles(dt); cam.shake *= Math.exp(-8 * dt); cam.jx = (Math.random() * 2 - 1) * cam.shake; cam.jy = (Math.random() * 2 - 1) * cam.shake;
      renderScene(false); updateHUDFast();
    }
    // paused / inventory: keep the last rendered frame behind the panel
    AU.tick();
    hurtFlashV *= Math.exp(-6.5 * dt); if (hurtFlashV < 0.01) hurtFlashV = 0;
    if (D.hurtFlash) D.hurtFlash.style.opacity = (hurtFlashV * 0.9).toFixed(3);
  }

  /* ---------------------------------------------------------------- debug + test API */
  function defineDebug() {
    const dbg = {
      ready: false,
      get mode() { return S.mode; },
      get state() {
        return {
          mode: S.mode, seed: S.seed, day: S.day, tod: S.tod, playTime: S.playTime,
          hp: P ? P.hp : 0, x: P ? P.x : 0, y: P ? P.y : 0, vx: P ? P.vx : 0, vy: P ? P.vy : 0, onGround: P ? P.onGround : false, inWater: P ? P.inWater : false,
          tileX: P ? Math.floor(P.x / TILE) : 0, tileY: P ? Math.floor(P.y / TILE) : 0, facing: P ? P.facing : 1,
          sel: S.sel, selItem: selId(), inv: Object.assign({}, S.inv), hotbar: S.hotbar.slice(), coins: S.coins,
          flags: Object.assign({}, S.flags), stats: Object.assign({}, S.stats), questsDone: questsDone(), edits: S.edits.size,
          boss: S.boss ? { hp: S.boss.hp, maxHp: S.boss.maxHp, state: S.boss.state, enraged: S.boss.enraged, dead: S.boss.dead, x: Math.round(S.boss.x), y: Math.round(S.boss.y) } : null,
          enemies: enemies.map((e) => ({ type: e.type, hp: e.hp, x: Math.round(e.x), y: Math.round(e.y), dead: !!e.dead, state: e.state, blood: !!e.blood })),
          drops: drops.length, projectiles: projectiles.map((p) => ({ type: p.type, x: Math.round(p.x), y: Math.round(p.y) })),
          mining: { active: mining.active, progress: mining.progress, tx: mining.tx, ty: mining.ty },
          nearHeart: P ? nearHeart() : false, nearFire: P ? nearCampfire() : false, hasWorkbench: hasNearbyWorkbench(), combo: S.combo,
          npcs: npcs.map(function (n) { return { id: n.id, x: Math.round(n.x), y: Math.round(n.y) }; }),
          bossVariant: S.boss ? S.boss.variant : null, bossCardShown: D.bossCard ? !D.bossCard.classList.contains("hidden") : false,
          hardmode: !!S.flags.hardmode, mana: P ? Math.round(P.mana) : 0, maxMana: P ? maxManaOf() : 0, defense: P ? defenseOf() : 0,
          equip: Object.assign({}, S.equip), buffs: P ? Object.assign({}, P.buffs) : {}, chestsOpen: S.stats.chests || 0, npcOpen: S.npc ? S.npc.id : null,
          projectilesHostile: projectiles.filter(function (p) { return !p.friendly; }).length, projectilesFriendly: projectiles.filter(function (p) { return !!p.friendly; }).length,
          camera: { x: Math.round(cam.x * 10) / 10, y: Math.round(cam.y * 10) / 10 }, screen: { w: VW, h: VH, dpr: DPR },
          minions: S.minions.map(function (m) { return m.kind; }), sentries: S.sentries.map(function (s) { return s.kind; }), fish: S.fish ? S.fish.state : null,
          bloodMoon: isBloodMoon(), invasion: S.invasion ? { wave: S.invasion.wave, left: S.invasion.left, killed: S.invasion.killed || 0 } : null, anglerN: S.anglerN || 0,
          levers: Object.assign({}, S.levers), devices: Object.keys(S.devices).length, minionCap: minionCap(), meteors: S.stats.meteors || 0, fishCaught: S.stats.fish || 0
        };
      },
      worldInfo() { return world ? { seed: world.seed, startX: world.startX, campY: world.campY, spawn: Object.assign({}, world.spawn), caveX: world.caveX, caveMouthY: world.caveMouthY, sx: world.sx, yShrine: world.yShrine, floorY: world.floorY, heart: Object.assign({}, world.heart), pedestal: Object.assign({}, world.pedestal), waterLevel: world.waterLevel, lakeX: world.lakeX, lakeR: world.lakeR, regions: world.regions, hardmode: !!world.hardmode, chestCount: world.chests ? Object.keys(world.chests).length : 0 } : null; },
      player() { return P; },
      newWorld(seed) { AU.unlock(); return startNewWorld(seed || 0, true); },
      startNew(seed) { AU.unlock(); return startNewWorld(seed || 0, true); },
      startNewWithIntro(seed) { AU.unlock(); return startNewWorld(seed || 0, false); },
      continueGame() { AU.unlock(); return continueGame(true); },
      continueWithIntro() { AU.unlock(); return continueGame(false); },
      skipIntro() { skipIntro(); return S.mode; },
      introActive() { return S.mode === "intro"; },
      rest() { return restAtCamp(); },
      combo() { return { n: S.combo, t: S.comboT }; },
      teleport(tx, ty) {
        if (!P || !world) return false;
        P.x = tx * TILE + 8; P.y = (ty + 1) * TILE - 0.5; P.vx = 0; P.vy = 0; P.onGround = false; P.inWater = false;
        cam.x = P.x; cam.y = P.y - 46; cam.shake = 0; cam.jx = 0; cam.jy = 0;
        computeLightNow(); updateMouseWorld(); return true;
      },
      screenOfTile(tx, ty) { return { x: (tx * TILE + 8 - cam.x) * ZOOM + VW / 2, y: (ty * TILE + 8 - cam.y) * ZOOM + VH / 2 }; },
      screenOfWorld(wx, wy) { return { x: (wx - cam.x) * ZOOM + VW / 2, y: (wy - cam.y) * ZOOM + VH / 2 }; },
      tileAt(tx, ty) { return world ? HW.getTile(world, tx, ty) : -1; },
      tileCenterWorld(tx, ty) { return { x: tx * TILE + 8, y: ty * TILE + 8 }; },
      give(id, n) {
        if (!ITEMS[id] || !P) return -1; addItem(id, n || 1, true); renderHotbar(); if (S.mode === "inventory") renderInventory();
        return ITEMS[id].currency ? S.coins : itemCount(id);
      },
      setTile(tx, ty, id) { if (!world || !HW.inb(tx, ty) || !TILES[id]) return false; setWorldTile(tx, ty, id, true); computeLightNow(); return true; },
      breakTile(tx, ty) { if (!world) return false; breakTile(tx, ty, true); computeLightNow(); return true; },
      craft(rid) { if (!world) return false; return craftItem(rid); },
      wakeBoss() {
        if (!P || !isPlaying()) return false;
        if (!S.flags.heartTaken) { setFlag("heartTaken"); S.flags.heartTaken = true; }
        P.x = world.heart.x - 3 * TILE; P.y = world.floorY * TILE - 0.5; P.vx = 0; P.vy = 0; P.onGround = true; P.inWater = false;
        cam.x = P.x + 46; cam.y = P.y - 46; computeLightNow(); updateMouseWorld();
        spawnBoss("warden", { quiet: true }); return true;
      },
      damageBoss(n) {
        if (!S.boss || S.boss.dead) return false;
        hitBoss(Math.max(1, Math.round(n || 10)), false, 0);
        if (S.boss && S.boss.dead) S.victoryT = 1.7;
        return S.boss ? S.boss.hp : 0;
      },
      killBoss() { if (!S.boss || S.boss.dead) return false; hitBoss(9999, false, 0); S.victoryT = 1.7; return true; },
      spawnEnemy(type, dx, dy) {
        if (!P || !isPlaying()) return false;
        const sp = findGroundSpot(Math.floor(P.x / TILE) + (dx == null ? 5 : dx), true);
        if (!sp) return false;
        const e = makeEnemy(type || "bramble", sp.x, sp.y, { dir: -1 }); if (type === "duskwing") { e.x = P.x + (dx == null ? 5 : dx) * TILE; e.y = P.y - 4 * TILE; }
        enemies.push(e); return true;
      },
      killEnemies() { let n = 0; for (const e of enemies) if (e.type !== "mossback" && !e.dead) { e.hp = 0; e.dead = true; e.deadT = 0.05; n++; } return n; },
      slayAll() { let n = 0; for (let i = enemies.length - 1; i >= 0; i--) { const e = enemies[i]; if (!e || e.dead || e.type === "mossback") continue; e.hp = 1; killEnemy(i, e, 0); n++; } return n; },
      hurt(n) { if (!P) return false; P.iframes = 0; return hurtPlayer(n || 10, P.x - P.facing * 20, 80); },
      interact() { interactOrUse(); return true; },
      takeHeart() { return takeHeart(); },
      place(tx, ty) { return attemptPlace(tx, ty); },
      useHeal() { return useHealSelected(); },
      openInventory() { openInventory(); return S.mode; },
      closeInventory() { closeInventory(); return S.mode; },
      pause() { pauseGame(); return S.mode; },
      resume() { resumeGame(); return S.mode; },
      setTime(tod) { S.tod = ((tod % 1) + 1) % 1; computeLightNow(); return S.tod; },
      setGod(on) { S.god = !!on; return S.god; },
      fight(key, opts) { if (!P || !isPlaying()) return false; const bk = key === "ironworm" ? "ironcoil" : (key || "warden"); const b = spawnBoss(bk, Object.assign({ quiet: true }, opts || {})); return b ? b.variant : false; },
      setHardmode() { if (!world) return false; setFlag("hardmode"); HC.applyHardmode(world, function (tx, ty, id) { if (HW.inb(tx, ty)) setWorldTile(tx, ty, id, true); }); document.body.classList.add("hardmode"); computeLightNow(); return true; },
      npcList() { return npcs.map(function (n) { return { id: n.id, x: Math.round(n.x), y: Math.round(n.y), homeX: n.homeX, homeY: n.homeY }; }); },
      npcOpen(id) { const n = npcs.find(function (x) { return x.id === id; }); return n ? openNpc(n) : false; },
      npcClose() { closeNpc(); return S.mode; },
      npcHeal() { return npcHeal(); },
      buy(id, n, price) { return buyFromNpc(id, n || 1, price || 0); },
      addNpc(id) { const sp = worldNpcSpot(id, true); if (!sp) return false; const np = makeNpc(id, sp.x, sp.y, sp.x, sp.y); npcs.push(np); return true; },
      lootChest(tx, ty) { return openChest(tx, ty); },
      chestList() { return world && world.chests ? Object.keys(world.chests).map(function (k) { const p = k.split(","); return { tx: +p[0], ty: +p[1], loot: world.chests[k] }; }) : []; },
      showMap() { return openMap(); },
      hideMap() { closeMap(); return S.mode; },
      regions() { return world ? world.regions : null; },
      findHouse() { return world ? HC.findHouseSpot(world, Math.floor(P.x / TILE), [], 60) : null; },
      guide() { return HC.guideLine(S.flags); },
      bossIdle() { if (S.boss) { S.boss.state = "idle"; S.boss.t = 0; } return true; },
      save() { return saveRun(false); },
      readSave() { return loadSave(); },
      setTouchMode(m) { touchMode = m === "place" ? "place" : "mine"; updateTouchPlaceLabel(); return touchMode; },
      audio() { return { muted: AU.muted, ready: AU.ready, scene: AU.scene, state: AU.ctx ? AU.ctx.state : "none", suspended: AU.suspended }; },
      fishState() { return S.fish ? Object.assign({}, S.fish) : null; },
      callInvasion() { return startInvasion(true); },
      dropMeteor() { return spawnMeteor(false); },
      toggleLever(tx, ty) { return toggleLever(tx, ty); },
      leversList() { return Object.assign({}, S.levers); },
      npcHoused(id) { return npcHoused(id); },
      anglerTurnIn() { return anglerTurnIn(); },
      setDay(d) { S.day = Math.max(1, Math.floor(d) || 1); S.nightSeenDay = 0; return S.day; },
      spawnRaider() { return spawnRaider(); },
      spawnAt(type, tx, ty) { if (!world || !type) return false; const e = makeEnemy(type, tx * TILE + 8, (ty + 1) * TILE - 0.5, { dir: -1 }); e.onGround = true; if (type === "raider") e.raider = true; enemies.push(e); return true; },
      equip(id) { return equipItem(id); },
      unequip(slot) { return unequipSlot(slot); },
      selectSlot(i) { selectSlot(i); return S.sel; },
      selectItem(id) { const i = S.hotbar.indexOf(id); if (i >= 0) selectSlot(i); return S.sel; },
      setBuffs(o) { if (P && o) for (const k in o) P.buffs[k] = o[k]; return P ? Object.assign({}, P.buffs) : {}; },
      startFish() { if (P) P.attackCd = 0; return fishUse(ITEMS.fishing_rod); },
      reelFish() { return S.fish && S.fish.state === "bite" ? catchFish() : false; },
      spawnMinion(kind) { return summonMinion(kind || "thornling"); },
      useSelected() { return useSelected(); },
      mech() { return { timers: Object.assign({}, S.timers || {}), plates: Object.assign({}, S.plates || {}), emberfall: S.emberfall ? Object.assign({}, S.emberfall) : null, mistfall: S.mistfall ? Object.assign({}, S.mistfall) : null }; },
      regionNow() { return world && P ? HC.regionAt(world, P.x, P.y - 8) : null; },
      chest() { return S.mode === "chest" && S.chest ? { tx: S.chest.tx, ty: S.chest.ty, items: Object.assign({}, S.store[S.chest.key] || {}) } : null; },
      storage() { return JSON.parse(JSON.stringify(S.store || {})); }
    };
    window.__hollowroot = dbg;
  }

  /* ---------------------------------------------------------------- boot */
  function detectTouch() {
    const q = new URLSearchParams(location.search).get("touch");
    if (q === "1") isTouch = true; else if (q === "0") isTouch = false;
    else isTouch = !!((window.matchMedia && window.matchMedia("(pointer: coarse)").matches) || (("ontouchstart" in window) && navigator.maxTouchPoints > 0));
    document.body.classList.toggle("touch-on", isTouch);
  }
  function init() {
    resize(); detectTouch(); ensureHearts();
    D.hotbar.innerHTML = ""; D.prompt.classList.add("hidden"); D.tileTip.classList.add("hidden");
    bindKeyboard(); bindMouse(); bindTouch(); bindUI(); defineDebug();
    // initial mouse at a useful point right of centre
    mouse.sx = VW / 2 + 90; mouse.sy = VH / 2 - 20;
    lastT = performance.now();
    initTitle();
    requestAnimationFrame((t) => { lastT = t; requestAnimationFrame(frame); });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();
