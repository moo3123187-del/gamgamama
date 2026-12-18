/* Hollowroot — game loop, physics, combat, UI, saves and rendering. */
(function () {
  "use strict";
  const HW = window.HW, T = HW.T, TILE = HW.TILE, ITEMS = HW.ITEMS, TILES = HW.TILES, RECIPES = HW.RECIPES, QUESTS = HW.QUESTS, HArt = window.HArt, AU = window.HollowAudio;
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
    bossCard: $("bossCard"), combo: $("combo"), comboN: $("comboN")
  };

  /* ---------------------------------------------------------------- state */
  const S = {
    mode: "boot", ready: false, seed: 0, day: 1, tod: 0.335, playTime: 0, animT: 0, coins: 0,
    inv: {}, hotbar: new Array(10).fill(null), sel: 0, edits: new Map(),
    flags: { woodGathered: false, craftedBench: false, craftedCopperPick: false, heartTaken: false, bossDead: false },
    stats: { kills: 0, oreMined: 0, deaths: 0, blocksPlaced: 0, woodGathered: 0 },
    boss: null, hitstop: 0, victoryShown: false, victorySaved: false, howReturn: null,
    lastScene: "", lightDirty: true, autoSaveT: 0, spawnT: 2.2, toastFlushT: 0, lightT: 0, titleT: 0, hintT: 14,
    respawnFade: 0, tutorialShown: {},
    introT: 0, introDur: 2.7, introKind: "new", introFrom: null,
    combo: 0, comboT: 0, guideT: 0, guide: null, nightWarnedDay: 0, tutorial: {}, bossCardT: 0
  };
  const pendingToasts = {};
  let world = null, bg = null, P = null;
  const cam = { x: 0, y: 0, shake: 0, jx: 0, jy: 0 };
  let enemies = [], drops = [], particles = [], numbers = [], projectiles = [], fireflies = [];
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
    let activeFound = false, html = "";
    for (const q of QUESTS) {
      const done = q.done(S.flags);
      const active = !done && !activeFound; if (active) activeFound = true;
      html += '<li class="' + (done ? "done" : active ? "active" : "") + '"><span class="tick">' + (done ? "✓" : "") + '</span><span><span class="qtxt">' + q.label + '</span><span class="qsub">' + (done ? "" : q.sub) + '</span></span></li>';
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
    for (const k in r.req) if (itemCount(k) < r.req[k]) return false;
    return true;
  }
  function renderInventory() {
    if (!D.invGrid) return;
    const wbOk = hasNearbyWorkbench();
    const fireOk = hasNearbyFire();
    D.wbStatus.textContent = wbOk ? "Workbench nearby ✓" : "No workbench nearby";
    D.wbStatus.className = "pill" + (wbOk ? " on" : "");
    D.invCoins.textContent = "◎ " + S.coins;
    // item cards
    let html = "", shown = 0;
    const curSel = selId();
    for (const id in ITEMS) {
      if (ITEMS[id].currency) continue;
      const cnt = itemCount(id); if (cnt <= 0) continue;
      const it = ITEMS[id];
      const tag = it.tool ? "Tool" : it.weapon ? "Weapon" : it.place != null ? "Block" : it.heal ? "Use" : "Craft";
      html += '<button class="invItem' + (curSel === id ? " sel" : "") + '" type="button" data-id="' + id + '">' +
        '<img src="' + HW.iconURL(id) + '" alt="">' +
        '<span class="invTxt"><span class="invName">' + it.name + '</span><span class="invSub">' + it.short + '</span></span>' +
        '<span class="invCnt">×' + cnt + '</span><span class="tagTool">' + tag + '</span></button>';
      shown++;
    }
    D.invGrid.innerHTML = html;
    showScreen(D.invEmpty, shown === 0);
    const curName = curSel && ITEMS[curSel] ? ITEMS[curSel].name : "empty";
    D.invSelNote.innerHTML = "Selected hotbar slot <b>" + (((S.sel + 1) % 10)) + "</b>: <b>" + curName + "</b>. Click an item to put it in that slot.";
    // recipes
    let ch = "";
    for (const r of RECIPES) {
      const out = ITEMS[r.out];
      let req = "";
      for (const k in r.req) {
        const have = itemCount(k), need = r.req[k];
        req += '<span class="' + (have >= need ? "ok" : "miss") + '">' + have + "/" + need + " " + ITEMS[k].name + '</span> ';
      }
      if (r.wb) req += wbOk ? '<span class="ok">· Workbench ✓</span>' : '<span class="wb">· Needs a workbench nearby</span>';
      if (r.fire) req += fireOk ? '<span class="ok">· Campfire ✓</span>' : '<span class="wb">· Needs the campfire nearby</span>';
      const can = recipeCan(r, wbOk, fireOk);
      ch += '<div class="recipe' + (can ? " can" : "") + '">' +
        '<img src="' + HW.iconURL(r.out) + '" alt="">' +
        '<div class="rTxt"><div class="rName">' + out.name + (r.n > 1 ? " ×" + r.n : "") + ' <small>' + out.short + '</small></div><div class="rReq">' + req + '</div></div>' +
        '<button class="craftBtn" type="button" data-id="' + r.id + '"' + (can ? "" : " disabled") + '>Craft</button></div>';
    }
    D.craftList.innerHTML = ch;
    if (invHintTimer <= 0) D.craftHint.textContent = "Craft what you can. Workbench and campfire recipes need one within 5 tiles.";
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
      return false;
    }
    for (const k in r.req) consume(k, r.req[k]);
    const out = ITEMS[r.out];
    addItem(r.out, r.n, true);
    if (rid === "workbench") setFlag("craftedBench");
    if (rid === "pick_copper") setFlag("craftedCopperPick");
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
    const boss = S.boss && !S.boss.dead ? { hp: Math.max(1, Math.round(S.boss.hp)), awake: true } : null;
    return {
      v: 1, seed: S.seed, tod: S.tod, day: S.day, playTime: S.playTime, savedAt: Date.now(),
      player: { x: Math.round(P.x * 10) / 10, y: Math.round(P.y * 10) / 10, hp: Math.max(1, Math.round(P.hp)) },
      inv: Object.assign({}, S.inv), hotbar: S.hotbar.slice(), sel: S.sel, edits, coins: S.coins,
      flags: Object.assign({}, S.flags), stats: Object.assign({}, S.stats), boss
    };
  }
  function loadSave() {
    const sv = loadJSON(SAVE_KEY);
    if (!sv || sv.v !== 1 || typeof sv.seed !== "number" || !sv.player || !sv.inv || !Array.isArray(sv.hotbar) || !Array.isArray(sv.edits)) return null;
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
    const inWorld = S.mode === "playing" || S.mode === "paused" || S.mode === "inventory" || S.mode === "victory" || S.mode === "dead";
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
      hp: 100, maxHp: 100, iframes: 0, hurtT: 0, attackT: 0, attackCd: 0, swingAim: 0, swingDir: 1, attackSeq: 0,
      walkT: 0, mining: false, stepT: 0, inWater: false, wasInWater: false, dead: false, airT: 0, squash: 0
    };
  }
  function makeEnemy(type, x, y, opt) {
    opt = opt || {};
    const e = { type, x, y, vx: 0, vy: 0, w: 18, h: 14, facing: 1, hp: 28, maxHp: 28, onGround: false, state: "idle", t: rand(0.3, 1.4), walkT: 0, phase: rand(0, TAU), flash: 0, hitStun: 0, squash: 0, dir: Math.random() < 0.5 ? -1 : 1, attackCd: 0, dead: false, invuln: false };
    if (type === "bramble") { e.w = 18; e.h = 14; e.hp = 28; e.maxHp = 28; }
    else if (type === "duskwing") { e.w = 18; e.h = 12; e.hp = 22; e.maxHp = 22; e.onGround = false; }
    else if (type === "husk") { e.w = 18; e.h = 26; e.hp = 52; e.maxHp = 52; }
    else if (type === "mossback") { e.w = 16; e.h = 12; e.hp = 9999; e.maxHp = 9999; e.invuln = true; }
    if (opt.hp) { e.hp = opt.hp; e.maxHp = opt.hp; }
    if (opt.dir) e.dir = opt.dir;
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
    if (S.boss && !S.boss.dead) ex.push({ tx: Math.floor(S.boss.x / TILE), ty: Math.floor((S.boss.y - 48) / TILE), kind: "warm", val: 1.2 });
    return ex;
  }
  function computeLightNow() {
    const pal = HArt.palette(S.tod);
    HW.computeLight(world, pal.sky[0], pal.sky[1], pal.sky[2], gatherExtraLights());
    world.lightDirty = false; S.lightDirty = false; S.lightT = 0;
  }

  /* ---------------------------------------------------------------- title / new / continue */
  function hideAllOverlays() {
    for (const el of [D.how, D.pause, D.inv, D.dead, D.victory]) showScreen(el, false);
    S.howReturn = null;
    if (D.hurtFlash) { hurtFlashV = 0; D.hurtFlash.style.opacity = "0"; }
  }
  function beginIntro(kind) {
    S.mode = "intro"; S.introT = 0; S.introKind = kind;
    S.introFrom = { x: P.x - 9.5 * TILE, y: (world.campY - 15) * TILE };
    cam.x = S.introFrom.x; cam.y = S.introFrom.y; cam.shake = 0; cam.jx = 0; cam.jy = 0;
    if (D.intro) {
      elText(D.introKicker, kind === "continue" ? "DAY " + S.day : "DAY 1");
      elText(D.introTitle, kind === "continue" ? "Back to the Grove" : "The Quiet Grove");
      elText(D.introSub, kind === "continue" ? "The forest remembers you. Pick up where you left off." : "Chop wood, craft a pick, and follow the torch trail into the dark.");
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
    S.edits.clear(); S.seed = TITLE_SEED; S.day = 1; S.tod = 0.335; S.playTime = 0; S.coins = 0; S.sel = 0;
    S.flags = { woodGathered: false, craftedBench: false, craftedCopperPick: false, heartTaken: false, bossDead: false };
    S.stats = { kills: 0, oreMined: 0, deaths: 0, blocksPlaced: 0, woodGathered: 0 };
    S.inv = {}; S.hotbar = ["pick_worn", "torch", "apple", "salve", null, null, null, null, null, null];
    world = HW.generate(TITLE_SEED); world.lightCanvas = null; world.lightUpdated = false; world.lightDirty = true;
    bg = HArt.buildLayers(world.seed);
    P = newPlayer(world.spawn.x, world.spawn.y); P.onGround = true; P.inWater = false;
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
    S.flags = { woodGathered: false, craftedBench: false, craftedCopperPick: false, heartTaken: false, bossDead: false };
    S.stats = { kills: 0, oreMined: 0, deaths: 0, blocksPlaced: 0, woodGathered: 0 };
    S.inv = { pick_worn: 1, torch: 3, apple: 2, salve: 1 };
    S.hotbar = ["pick_worn", "torch", "apple", "salve", null, null, null, null, null, null];
    world = HW.generate(S.seed); world.lightCanvas = null; world.lightDirty = true; world.lightUpdated = false;
    bg = HArt.buildLayers(world.seed);
    P = newPlayer(world.spawn.x, world.spawn.y); P.onGround = true;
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
    S.flags = Object.assign({ woodGathered: false, craftedBench: false, craftedCopperPick: false, heartTaken: false, bossDead: false }, sv.flags || {});
    S.stats = Object.assign({ kills: 0, oreMined: 0, deaths: 0, blocksPlaced: 0, woodGathered: 0 }, sv.stats || {});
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
    let px = sv.player.x, py = sv.player.y;
    if (!isFinite(px) || !isFinite(py) || Math.abs(px) > W * TILE || py < 0 || py > H * TILE) { px = world.spawn.x; py = world.spawn.y; }
    P = newPlayer(px, py); P.hp = clamp(sv.player.hp || 100, 1, 100); P.onGround = false;
    resetMining(); makeFireflies(); spawnInitialEntities();
    if (S.flags.heartTaken && !S.flags.bossDead) spawnBoss(sv.boss && sv.boss.hp ? clamp(sv.boss.hp, 60, 480) : 480, true);
    cam.x = P.x; cam.y = P.y - 46; cam.shake = 0; cam.jx = 0; cam.jy = 0;
    S.autoSaveT = 0; S.spawnT = 2.2; S.lightT = 0;
    computeLightNow(); resetCombo(); hideBossCard();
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
  function inWaterAt(x, y) { return HW.getTile(world, Math.floor(x / TILE), Math.floor(y / TILE)) === T.WATER; }

  function updatePlayer(dt) {
    const left = !!(keys.KeyA || keys.ArrowLeft || (stick.active && stick.x < -0.3));
    const right = !!(keys.KeyD || keys.ArrowRight || (stick.active && stick.x > 0.3));
    const jumpHeld = !!(keys.Space || keys.KeyW || keys.ArrowUp || touchJump || (stick.active && stick.y < -0.62));
    const dir = (right ? 1 : 0) - (left ? 1 : 0);
    // timers
    if (P.iframes > 0) P.iframes -= dt; if (P.hurtT > 0) P.hurtT -= dt;
    if (P.squash) { P.squash *= Math.exp(-10 * dt); if (Math.abs(P.squash) < 0.012) P.squash = 0; }
    if (P.attackCd > 0) P.attackCd -= dt; if (P.attackT > 0) P.attackT -= dt;
    if (jumpPressed) { P.jumpBuf = 0.13; jumpPressed = false; }
    if (P.onGround) P.coyote = 0.11; else if (P.coyote > 0) P.coyote -= dt;
    // water state
    const wasW = P.inWater;
    P.inWater = inWaterAt(P.x, P.y - 9) || inWaterAt(P.x, P.y - 2);
    if (P.inWater && !wasW) {
      AU.sfx("splash"); burst(P.x, P.y - 6, 12, ["#bfefff", "#7ed6f2", "#e8fdff"], { speed: 130, up: 40, angle: -Math.PI / 2, spread: 1.1, life: 0.55, size: 2.4, grav: 260 });
      if (P.vy > 220) P.vy *= 0.5;
    }
    // horizontal steering
    const speed = P.inWater ? 80 : MOVE;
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
      } else P.jumpBuf -= dt;
    }
    if (P.inWater) {
      if (jumpHeld) { P.vy -= 560 * dt; if (P.vy < -108) P.vy = -108; }
      else { P.vy += 275 * dt; if (P.vy > 98) P.vy = 98; }
      if (keys.KeyS || keys.ArrowDown || (stick.active && stick.y > 0.6)) { P.vy += 360 * dt; if (P.vy > 128) P.vy = 128; }
    } else {
      if (!jumpHeld && P.vy < -130 && !P.cutJump) { P.vy *= 0.56; P.cutJump = true; }
      P.vy += GRAV * dt; if (P.vy > MAXFALL) P.vy = MAXFALL;
    }
    const prevGround = P.onGround;
    collideMove(P, dt, true);
    if (P.onGround) P.cutJump = false;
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
    if (S.boss && !S.boss.dead && Math.hypot(wx - S.boss.x, wy - (S.boss.y - 44)) < rad + 34) return S.boss;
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
    if (id === T.LOG) {
      // fell the whole trunk above, pop the nearby leaves
      let topY = ty;
      for (let y = ty; y >= Math.max(1, ty - 11); y--) {
        if (HW.getTile(world, tx, y) === T.LOG) { setWorldTile(tx, y, T.AIR, true); topY = y; spawnDrop("wood", 1, tx * TILE + 8, y * TILE + 8); }
      }
      for (let y = topY - 3; y <= topY + 2; y++) for (let x = tx - 3; x <= tx + 3; x++) {
        if (HW.getTile(world, x, y) === T.LEAF) {
          if (Math.abs(x - tx) + Math.abs(y - topY) < 6 && Math.random() < 0.8) {
            setWorldTile(x, y, T.AIR, true);
            burst(x * TILE + 8, y * TILE + 8, 2, ["#3d9551", "#8cdc78", "#2b7443"], { speed: 55, life: 0.5, size: 2.1, grav: 150 });
          }
        }
      }
      burst(wx, topY * TILE + 8, 12, cols, { speed: 130, life: 0.55, size: 2.6, grav: 360 });
      AU.sfx("break_wood"); cam.shake = Math.max(cam.shake, 3);
      return;
    }
    setWorldTile(tx, ty, T.AIR, true);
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
    if (id === T.WATER) return ["#8fdcf3", "#4aa7d8"];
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
      } else if (P.attackCd <= 0) doSwing();
    }
  }
  function tileOverlapsPlayer(tx, ty) {
    const px0 = P.x - P.w / 2, px1 = P.x + P.w / 2, py0 = P.y - P.h, py1 = P.y;
    return px1 > tx * TILE + 1 && px0 < (tx + 1) * TILE - 1 && py1 > ty * TILE + 1 && py0 < (ty + 1) * TILE - 1;
  }
  function tileOverlapsEnemy(tx, ty) {
    const x0 = tx * TILE, x1 = x0 + TILE, y0 = ty * TILE, y1 = y0 + TILE;
    for (const e of enemies) { if (e.dead) continue; if (e.x + e.w / 2 > x0 && e.x - e.w / 2 < x1 && e.y > y0 && e.y - e.h < y1) return true; }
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
    } else if (id === T.WORKBENCH) {
      if (!solidAt(dn)) { flashTileDeny(tx, ty, "Workbench needs firm ground below"); return false; }
    } else {
      if (!(up || dn || lf || rt) || (!solidAt(dn) && !solidAt(lf) && !solidAt(rt) && !solidAt(up) && !(up || dn || lf || rt))) { flashTileDeny(tx, ty, "Needs a neighbour"); return false; }
      // at least one neighbour must be non-air; placing in mid-air far from blocks rejected
      if (up === T.AIR && dn === T.AIR && lf === T.AIR && rt === T.AIR) { flashTileDeny(tx, ty, "Needs a neighbour"); return false; }
    }
    setWorldTile(tx, ty, id, true);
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
  function useHealSelected() {
    const id = selId(), it = selItem();
    if (!it || !it.heal || itemCount(id) <= 0) return false;
    if (P.hp >= P.maxHp) { if (mining.denyT <= 0) { showToast("Already at full health", "bad"); mining.denyT = 1.1; AU.sfx("deny"); } return false; }
    const before = P.hp; P.hp = Math.min(P.maxHp, P.hp + it.heal); consume(id, 1);
    AU.sfx("heal"); burst(P.x, P.y - 14, 14, ["#9fe38d", "#d6ffc2", "#ffe39a"], { speed: 70, up: 55, life: 0.7, size: 2.4, grav: -70, glow: true });
    addNumber(P.x, P.y - 32, "+" + Math.round(P.hp - before), "#9fe38d");
    if (isPlaying()) { renderHotbar(); showItemName(); }
    savePending = true;
    return true;
  }
  function onPrimaryDown() {
    if (!isPlaying()) return;
    AU.unlock();
    mouse.lmb = true;
    const c = cursorTile(), idAt = HW.getTile(world, c.tx, c.ty);
    // instant attack if clicking an enemy with a weapon or no mine target is handled by update; a quick response feels good
    if (P.attackCd <= 0 && (selItem() && selItem().weapon || nearEnemyAt(mouse.wx, mouse.wy, 24))) {
      if (!(selItem() && selItem().tool && inReach(c.tx, c.ty) && idAt !== T.AIR && !(selItem().weapon))) doSwing();
    }
  }
  function onSecondaryDown() {
    if (!isPlaying()) return;
    AU.unlock();
    const it = selItem();
    if (!it) return;
    if (it.place != null) { const c = cursorTile(); attemptPlace(c.tx, c.ty); }
    else if (it.heal) useHealSelected();
    else if (nearHeart()) takeHeart();
  }
  function nearHeart() { return !S.flags.heartTaken && Math.hypot(P.x - world.heart.x, P.y - 12 - world.heart.y) < 46; }
  function takeHeart() {
    if (S.flags.heartTaken || !isPlaying()) return false;
    setFlag("heartTaken");
    AU.sfx("takeHeart"); cam.shake = Math.max(cam.shake, 9);
    burst(world.heart.x, world.heart.y, 26, ["#ffcb6b", "#ff8a6b", "#fff0b8", "#ff6f61"], { speed: 150, life: 0.9, size: 3.0, grav: -35, glow: true });
    showToast("The Sunken Rootheart wakes something below...", "bad");
    S.lightDirty = true;
    spawnBoss(480, false);
    savePending = true;
    return true;
  }
  function interactOrUse() {
    if (!isPlaying()) return;
    if (nearHeart()) { takeHeart(); return; }
    if (nearCampfire() && !(S.boss && !S.boss.dead)) { restAtCamp(); return; }
    if (!useHealSelected()) {
      // nothing to use — open bag for discoverability
      openInventory();
    }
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

  /* ---------------------------------------------------------------- combat */
  function doSwing() {
    if (!isPlaying() || P.dead || P.attackCd > 0) return;
    const it = selItem();
    let dmg = 5, reach = 37, arc = 1.32, heavy = false;
    if (it && it.weapon) { dmg = it.weapon; reach = 40; arc = 1.34; }
    else if (it && it.tool) { dmg = Math.round(it.dmg * 0.9); reach = 35; arc = 1.2; }
    heavy = dmg >= 15;
    const cy = P.y - 12;
    let aim = Math.atan2(mouse.wy - cy, mouse.wx - P.x);
    if (!isFinite(aim) || Math.hypot(mouse.wx - P.x, mouse.wy - cy) < 12) aim = P.facing > 0 ? 0 : Math.PI;
    P.attackSeq++; P.attackT = 0.26; P.attackCd = heavy ? 0.37 : 0.35; P.swingAim = aim;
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
        const crit = Math.random() < 0.13;
        const d = Math.max(1, Math.round(dmg * comboMul * (crit ? 1.5 : 1)));
        hitEnemy(i, e, d, crit, aim);
        hitAny = true;
      }
    }
    if (S.boss && !S.boss.dead) {
      const B = S.boss, bx = B.x, by = B.y - 44, dx = bx - P.x, dy = by - cy;
      const dist = Math.hypot(dx, dy), ang = Math.atan2(dy, dx);
      if (dist <= reach + 36 && Math.abs(angDiff(aim, ang)) <= arc / 2 + 0.62) {
        const crit = Math.random() < 0.13;
        hitBoss(Math.max(1, Math.round(dmg * comboMul * (crit ? 1.5 : 1))), crit, aim);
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
    if (e.type === "duskwing") { e.vx = Math.cos(aim) * 170 + dir * 40; e.vy = Math.sin(aim) * 100 - 30; e.state = "hurt"; e.t = 0.25; }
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
    const x = e.x, y = e.y - e.h * 0.5;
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
    } else if (e.type === "husk") {
      burst(x, y, 26, ["#4a5153", "#737d7f", "#ff9a3c", "#d9e1e2"], { speed: 170, life: 0.7, size: 3.0, grav: 420 });
      if (Math.random() < 0.8) spawnDrop("iron", 1, x, y);
      if (Math.random() < 0.5) spawnDrop("gel", 1, x, y);
      spawnDrop("coin", 2 + Math.floor(Math.random() * 3), x, y);
      cam.shake = Math.max(cam.shake, 5); S.hitstop = Math.max(S.hitstop, 0.07);
    } else {
      burst(x, y, 12, ["#7fd079", "#c7a46a", "#fff3c4"], { speed: 100, life: 0.5, size: 2.4, grav: 240 });
    }
    addNumber(x, y - 22, "+", "#9fe08a");
    AU.sfx("enemyDie");
  }
  function hitBoss(dmg, crit, aim) {
    const B = S.boss; if (!B || B.dead) return;
    if (B.state === "intro") dmg = Math.max(1, Math.round(dmg * 0.35));
    B.hp = Math.max(0, B.hp - dmg); B.flash = 0.16;
    addNumber(B.x + rand(-10, 10), B.y - 86, dmg, crit ? "#ffe27a" : "#fff3d4", true);
    burst(B.x, B.y - 50, crit ? 12 : 7, ["#ffd76a", "#ff9c38", "#fff3c4", "#8a5a32"], { speed: 135, life: 0.45, size: 2.6, grav: 220, angle: aim, spread: 1.3 });
    AU.sfx(crit ? "crit" : "hit"); cam.shake = Math.max(cam.shake, crit ? 5 : 3); S.hitstop = Math.max(S.hitstop, 0.045);
    bumpCombo();
    if (!B.enraged && B.hp <= B.maxHp * 0.4 && B.hp > 0) triggerEnrage();
    if (B.hp <= 0) killBoss();
  }
  function triggerEnrage() {
    const B = S.boss; if (!B || B.dead || B.enraged) return;
    B.enraged = true; D.bossBar.classList.add("enraged"); elText(D.bossPhase, "ENRAGED"); AU.enraged = true;
    AU.sfx("bossRoar"); cam.shake = Math.max(cam.shake, 12); S.hitstop = Math.max(S.hitstop, 0.09);
    burst(B.x, B.y - 50, 26, ["#ff6a3c", "#ffb544", "#ffe39a"], { speed: 190, life: 0.7, size: 3.0, grav: -20, glow: true });
    showToast("The Warden is enraged!", "bad");
  }
  function killBoss() {
    const B = S.boss; if (!B || B.dead) return;
    B.hp = 0; B.dead = true; B.state = "dead"; B.vx = 0; B.t = 0;
    hideBossCard(); resetCombo();
    setFlag("bossDead");
    projectiles = [];
    cam.shake = 18; S.hitstop = 0.2; AU.sfx("bossDie"); AU.enraged = false; AU.setScene("none");
    for (let i = 0; i < 4; i++) burst(B.x + rand(-24, 24), B.y - rand(20, 86), 18, ["#ffd76a", "#ff9c38", "#4f8b58", "#fff3c4"], { speed: 200, life: 0.9, size: 3.2, grav: 160, glow: i % 2 === 0 });
    for (let i = 0; i < 10; i++) spawnDrop(i % 3 === 0 ? "crystal" : "coin", 1, B.x + rand(-26, 26), B.y - rand(16, 60));
    showToast("The Rootbound Warden falls. The grove wakes.", "gold");
    D.bossBar.classList.add("hidden");
    S.victoryT = 0; S.victoryShown = false;
  }
  function hurtPlayer(dmg, sourceX, knock) {
    if (!isPlaying() || P.dead || P.iframes > 0 || S.god) return false;
    dmg = Math.max(1, Math.round(dmg));
    P.hp -= dmg; P.iframes = 0.9; P.hurtT = 0.28; hurtFlashV = 0.9; resetCombo();
    let dir = sourceX == null ? -P.facing : Math.sign(P.x - sourceX); if (!dir) dir = P.facing > 0 ? -1 : 1;
    P.vx = dir * (knock == null ? 155 : knock); P.vy = P.inWater ? -90 : -178;
    if (P.onGround) P.onGround = false;
    addNumber(P.x, P.y - 30, "-" + dmg, "#ff9d8c");
    burst(P.x, P.y - 14, 8, ["#ff8d7c", "#ffd0b8", "#d84c4c"], { speed: 110, life: 0.4, size: 2.4, grav: 250 });
    cam.shake = Math.max(cam.shake, 7); AU.sfx("hurt"); S.hitstop = Math.max(S.hitstop, 0.035);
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
    P.dead = false; P.hp = P.maxHp; P.iframes = 1.6; P.hurtT = 0; P.vx = 0; P.vy = 0; P.x = world.spawn.x; P.y = world.spawn.y; P.inWater = false; P.onGround = true;
    projectiles = []; enemies = []; drops = [];
    spawnInitialEntities();
    if (S.flags.heartTaken && !S.flags.bossDead) spawnBoss(480, true); else { S.boss = null; showScreen(D.bossBar, false); }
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
      if (d.delay <= 0 && dist < 82 && isPlaying()) {
        const sp = 250 + (82 - dist) * 3.5;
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
  function updateEnemies(dt) {
    for (let i = enemies.length - 1; i >= 0; i--) {
      const e = enemies[i];
      if (e.dead) { e.deadT = (e.deadT == null ? 0.42 : e.deadT) - dt; if (e.deadT <= 0) enemies.splice(i, 1); continue; }
      if (e.flash > 0) e.flash -= dt;
      if (e.hitStun > 0) e.hitStun -= dt;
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
    elText(D.bossPhase, S.boss.enraged ? "ENRAGED" : "AWAKENED");
    D.bossFill.style.width = Math.max(0, S.boss.hp / S.boss.maxHp * 100).toFixed(1) + "%";
  }
  function spawnBoss(hp, quiet) {
    if (S.boss && !S.boss.dead) return S.boss;
    const floorY = world.floorY * TILE;
    const arenaL = (world.sx - 12) * TILE, arenaR = (world.sx + 12) * TILE;
    let bx = clamp((world.sx + 5) * TILE + 8, arenaL + 44, arenaR - 44);
    if (P && Math.abs(P.x - bx) < 62) bx = clamp((world.sx - 6) * TILE, arenaL + 44, arenaR - 44);
    S.boss = { x: bx, y: floorY, w: 56, h: 92, hp: hp || 480, maxHp: 480, state: "intro", t: 0, facing: -1, flash: 0, enraged: false, attackIdx: 0, dead: false, arenaL: arenaL, arenaR: arenaR, floorY: floorY, vx: 0 };
    if (!quiet) {
      AU.sfx("bossRoar"); AU.sfx("bossCard"); showBossCard(); cam.shake = Math.max(cam.shake, 13); S.hitstop = Math.max(S.hitstop, 0.14);
      burst(S.boss.x, floorY - 50, 24, ["#ffcf5c", "#ff8a3c", "#6a4a2f", "#9fe08a"], { speed: 170, life: 0.8, size: 3.0, grav: 120 });
    }
    if (S.boss.hp <= S.boss.maxHp * 0.4) { S.boss.enraged = true; AU.enraged = true; D.bossBar.classList.add("enraged"); }
    else { D.bossBar.classList.remove("enraged"); AU.enraged = false; }
    showBossBar(); AU.setScene("boss"); S.lastScene = "boss"; S.lightDirty = true; world.lightUpdated = false;
    return S.boss;
  }
  function chooseBossAttack(B) {
    const seq = [0, 1, 0, 3, 1, 0, 3, 1, 3];
    let atk = seq[B.attackIdx % seq.length]; B.attackIdx++;
    if (atk === 3 && Math.abs(P.x - B.x) < 78) atk = 0;
    B.state = atk === 0 ? "slamTele" : atk === 1 ? "spitTele" : "chargeTele";
    B.t = 0; if (atk === 3) B.facing = P.x < B.x ? -1 : 1;
  }
  function doBossSlam(B) {
    cam.shake = Math.max(cam.shake, 12); AU.sfx("bossSlam"); S.hitstop = Math.max(S.hitstop, 0.04);
    const fy = B.floorY;
    burst(B.x - 18, fy - 4, 10, ["#cbb896", "#8e7b60", "#ffe0a0"], { speed: 130, life: 0.55, size: 2.8, grav: 280, angle: -Math.PI / 2, spread: 1.3 });
    burst(B.x + 18, fy - 4, 10, ["#cbb896", "#8e7b60", "#ffe0a0"], { speed: 130, life: 0.55, size: 2.8, grav: 280, angle: -Math.PI / 2, spread: 1.3 });
    const sp = B.enraged ? 236 : 192;
    projectiles.push({ type: "shock", x: B.x - 24, y: fy - 8, vx: -sp, vy: 0, r: 12, dmg: 18, life: 2.4, dir: -1 });
    projectiles.push({ type: "shock", x: B.x + 24, y: fy - 8, vx: sp, vy: 0, r: 12, dmg: 18, life: 2.4, dir: 1 });
    if (B.enraged) {
      const d = P.x < B.x ? -1 : 1;
      projectiles.push({ type: "shock", x: B.x + d * 18, y: fy - 8, vx: d * sp * 0.8, vy: 0, r: 12, dmg: 16, life: 2.0, dir: d });
    }
  }
  function doBossSpit(B) {
    AU.sfx("bossSpit"); cam.shake = Math.max(cam.shake, 5);
    const n = B.enraged ? 7 : 5, T = 0.96;
    const dx = (P.x - B.x) * 0.95, dy = (P.y - 12) - (B.y - 58);
    const baseVx = clamp(dx / T, -330, 330), baseVy = clamp(dy / T - 0.5 * 620 * T, -530, -200);
    for (let i = 0; i < n; i++) {
      const k = i - (n - 1) / 2;
      projectiles.push({ type: "seed", x: B.x + B.facing * 8, y: B.y - 58, vx: baseVx + k * 27 + rand(-12, 12), vy: baseVy + (i % 2 ? -24 : 14), r: 6, dmg: 10, life: 3.4, grav: 620, phase: rand(0, 6) });
    }
    burst(B.x + B.facing * 8, B.y - 58, 10, ["#ffda7c", "#e28b36", "#fff0b2"], { speed: 100, life: 0.4, size: 2.4, grav: 80, glow: true });
  }
  function updateBoss(dt) {
    const B = S.boss; if (!B) return;
    if (B.flash > 0) B.flash -= dt;
    if (B.dead) { B.vx = 0; return; }
    B.t += dt;
    const alive = isPlaying() && !P.dead;
    if (B.state === "intro") {
      B.facing = P.x < B.x ? -1 : 1;
      if (Math.random() < dt * 16) burst(B.x + rand(-26, 26), B.y - rand(4, 70), 1, ["#cbb896", "#ffcf5c", "#6a4a2f"], { speed: 50, up: 30, life: 0.6, size: 2.4, grav: 160 });
      if (B.t > 0.95) { B.state = "idle"; B.t = 0; }
      return;
    }
    B.facing = P.x < B.x ? -1 : 1;
    const enr = B.enraged, sm = enr ? 1.22 : 1;
    switch (B.state) {
      case "idle": B.vx = 0; if (B.t > (enr ? 0.54 : 0.86) && alive) chooseBossAttack(B); break;
      case "slamTele": B.vx = 0; if (B.t > 0.7 / sm) { B.state = "slamHit"; B.t = 0; doBossSlam(B); } break;
      case "slamHit": B.vx = 0; if (B.t > 0.26) { B.state = "recover"; B.t = 0; } break;
      case "spitTele": B.vx = 0; if (B.t > 0.62 / sm) { B.state = "spit"; B.t = 0; doBossSpit(B); } break;
      case "spit": if (B.t > 0.22) { B.state = "recover"; B.t = 0; } break;
      case "chargeTele":
        B.vx = -B.facing * 46;
        if (Math.random() < dt * 22) burst(B.x + rand(-22, 22), B.y - 2, 1, ["#cbb896", "#8e7b60"], { speed: 40, up: 22, life: 0.45, size: 2.2, grav: 140 });
        if (B.t > 0.6 / sm) { B.state = "charge"; B.t = 0; B.vx = B.facing * (enr ? 388 : 334); AU.sfx("swingHeavy"); }
        break;
      case "charge": {
        B.x += B.vx * dt;
        if (Math.random() < dt * 34) burst(B.x - B.facing * 22, B.y - 3, 2, ["#cbb896", "#8e7b60", "#e3d4b3"], { speed: 75, up: 24, angle: B.facing > 0 ? Math.PI : 0, spread: 0.5, life: 0.5, size: 2.6, grav: 180 });
        if (alive && Math.abs(P.x - B.x) < B.w / 2 + P.w / 2 + 3 && P.y > B.y - 78 && P.y <= B.y + 2) hurtPlayer(24, B.x, 270);
        if (B.x >= B.arenaR || B.x <= B.arenaL || B.t > 1.5) {
          B.x = clamp(B.x, B.arenaL, B.arenaR); B.vx = 0; B.state = "stunned"; B.t = 0; cam.shake = Math.max(cam.shake, 10); AU.sfx("bossSlam"); S.hitstop = Math.max(S.hitstop, 0.05);
          burst(B.x + (B.facing > 0 ? 26 : -26), B.y - 16, 22, ["#b9a68a", "#7c6a52", "#e2d2b4", "#ffbf5c"], { speed: 165, life: 0.65, size: 2.9, grav: 260 });
        }
        break; }
      case "stunned": B.vx = 0; if (B.t > (enr ? 0.95 : 1.25)) { B.state = "idle"; B.t = 0; } break;
      case "recover": B.vx = 0; if (B.t > (enr ? 0.33 : 0.47)) { B.state = "idle"; B.t = 0; } break;
      default: break;
    }
    B.x = clamp(B.x, B.arenaL, B.arenaR);
    // keep the player from walking through the boss body (unless charging, which hurts instead)
    if (alive && B.state !== "charge" && Math.abs(P.x - B.x) < B.w / 2 + P.w / 2 - 6 && P.y > B.y - 70) {
      if (P.x < B.x) P.x = B.x - B.w / 2 - P.w / 2 + 6; else P.x = B.x + B.w / 2 + P.w / 2 - 6;
    }
    D.bossFill.style.width = Math.max(0, B.hp / B.maxHp * 100).toFixed(1) + "%";
  }
  function updateProjectiles(dt) {
    const B = S.boss, floorY = B ? B.floorY : world.floorY * TILE;
    const cx = world.sx * TILE + 8, xlim = 19 * TILE;
    for (let i = projectiles.length - 1; i >= 0; i--) {
      const p = projectiles[i]; p.life -= dt;
      if (p.type === "shock") {
        p.x += p.vx * dt;
        if (Math.random() < dt * 26) burst(p.x + rand(-6, 6), floorY - 3, 1, ["#ffb544", "#ff8a2e", "#fff0b2"], { speed: 60, up: 46, life: 0.4, size: 2.2, grav: 240, glow: true });
        if (isPlaying() && !P.dead && Math.abs(P.x - p.x) < 8 + P.w / 2 + 2 && P.y > floorY - 20) {
          hurtPlayer(p.dmg, p.x, 185); burst(p.x, p.y, 8, ["#ffb544", "#ff8a2e"], { speed: 120, life: 0.4, size: 2.4, grav: 200 }); projectiles.splice(i, 1); continue;
        }
        if (p.life <= 0 || Math.abs(p.x - cx) > xlim || HW.isSolid(world, Math.floor(p.x / TILE), Math.floor((p.y + 8) / TILE))) { projectiles.splice(i, 1); continue; }
      } else {
        p.vy += (p.grav || 620) * dt; p.x += p.vx * dt; p.y += p.vy * dt;
        if (isPlaying() && !P.dead && Math.hypot(p.x - P.x, p.y - (P.y - 11)) < 15) {
          hurtPlayer(p.dmg, p.x, 130); burst(p.x, p.y, 9, ["#ffda7c", "#e28b36", "#fff0b2"], { speed: 110, life: 0.4, size: 2.4, grav: 200 }); projectiles.splice(i, 1); continue;
        }
        if (p.life <= 0 || HW.isSolid(world, Math.floor(p.x / TILE), Math.floor(p.y / TILE)) || p.y > floorY + 18) {
          burst(p.x, Math.min(p.y, floorY - 3), 8, ["#ffda7c", "#e28b36", "#fff0b2", "#6c8f5b"], { speed: 100, life: 0.45, size: 2.4, grav: 320 }); projectiles.splice(i, 1);
        }
      }
    }
  }

  /* ---------------------------------------------------------------- natural spawning */
  function updateSpawning(dt) {
    S.spawnT -= dt; if (S.spawnT > 0) return; S.spawnT = rand(1.7, 2.9);
    if (S.boss || !isPlaying() || P.dead) return;
    const pal = HArt.palette(S.tod), night = pal.night;
    let hostile = 0; for (const e of enemies) if (e.type !== "mossback" && !e.dead) hostile++;
    const ptx = Math.floor(P.x / TILE), pty = Math.floor(P.y / TILE);
    const surfAt = world.surface[clamp(ptx, 4, W - 5)];
    const depth = pty - surfAt;
    const cave = depth > 8;
    const cap = cave ? 7 : (night > 0.45 ? 8 : 5);
    if (hostile >= cap) return;
    for (let attempt = 0; attempt < 12; attempt++) {
      const side = Math.random() < 0.5 ? -1 : 1;
      const tx = clamp(ptx + side * Math.floor(rand(13, 27)), 7, W - 8);
      if (cave) {
        const ty = clamp(pty + Math.floor(rand(-7, 7)), 12, H - 8);
        for (let ty2 = ty; ty2 < Math.min(H - 5, ty + 5); ty2++) {
          const id = HW.getTile(world, tx, ty2), above = HW.getTile(world, tx, ty2 - 1), below = HW.getTile(world, tx, ty2 + 1);
          if (id === T.AIR && above === T.AIR && TILES[below].solid && below !== T.THORN && !HW.isSolid(world, tx, ty2)) {
            const depthHere = ty2 - world.surface[tx];
            if (depthHere < 10) break;
            const roll = Math.random();
            let type = roll < 0.42 ? "bramble" : roll < 0.74 ? "duskwing" : "husk";
            if (depthHere > 24 && roll < 0.42) { type = roll < 0.24 ? "husk" : "duskwing"; if (roll >= 0.24) type = "duskwing"; }
            const y = type === "duskwing" ? (ty2 - 2) * TILE + 8 : (ty2 + 1) * TILE;
            if (type === "duskwing" && HW.isSolid(world, tx, ty2 - 3)) type = "bramble";
            if (type === "bramble" && Math.abs(tx - world.caveX) < 4 && ty2 > world.yMouth + 12 && ty2 < world.yShrine) break;
            if (type === "husk" && depthHere < 16) type = "bramble";
            if (type === "bramble" && below === T.WATER) break;
            const e = makeEnemy(type, tx * TILE + 8, y); e.t = rand(0.6, 2.0);
            enemies.push(e); return;
          }
        }
      } else {
        const spot = findGroundSpot(tx, true);
        if (!spot) continue;
        if (Math.abs(spot.x - world.spawn.x) < 150 && night < 0.45) continue;
        if (spot.x < (world.lakeX - world.lakeR - 2) * TILE || spot.x > (world.lakeX + world.lakeR + 2) * TILE || Math.abs(tx - world.lakeX) > world.lakeR + 3) {
          const below = HW.getTile(world, spot.tx, spot.ty);
          if (below === T.WATER) continue;
          if (night > 0.42 && Math.random() < 0.34) {
            const e = makeEnemy("duskwing", spot.x, spot.y - 3.2 * TILE); e.state = "idle"; e.t = rand(0.5, 1.6); enemies.push(e); return;
          }
          if (Math.abs(tx - world.caveX) < 5) continue;
          const e = makeEnemy("bramble", spot.x, spot.y); e.t = rand(0.4, 1.4); enemies.push(e); return;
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
    updateDrops(dt); updateEnemies(dt); updateBoss(dt); updateProjectiles(dt); updateParticles(dt); updateSpawning(dt);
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
    if (S.boss && S.boss.dead && !S.victoryShown) { S.victoryT += dt; if (S.victoryT > 1.8) { showVictory(); return; } }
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
    // enemies (dead ones shrink and fade out)
    for (const e of enemies) {
      if (e.dead) {
        const k = clamp((e.deadT == null ? 0.42 : e.deadT) / 0.42, 0, 1);
        if (k <= 0) continue;
        withWorld(c, e.x, e.y, (e.facing || 1) < 0, (g) => {
          g.globalAlpha = k; g.translate(0, -7 * (1 - k)); g.scale(1 + (1 - k) * 0.3, 1 - (1 - k) * 0.3);
          if (e.type === "bramble") HArt.drawBramble(g, e, t);
          else if (e.type === "husk") HArt.drawHusk(g, e, t);
          else if (e.type === "duskwing") HArt.drawDuskwing(g, e, t);
          else HArt.drawMossback(g, e, t);
        });
        continue;
      }
      if (e.type === "duskwing") {
        withWorld(c, e.x, e.y + Math.sin(t * 4.2 + e.phase) * 2.0, e.facing < 0, (g) => HArt.drawDuskwing(g, e, t));
      } else {
        const flip = (e.facing || 1) < 0;
        withWorld(c, e.x, e.y, flip, (g) => {
          if (e.type === "bramble") HArt.drawBramble(g, e, t);
          else if (e.type === "husk") HArt.drawHusk(g, e, t);
          else HArt.drawMossback(g, e, t);
        });
      }
    }
    // boss
    if (S.boss) withWorld(c, S.boss.x, S.boss.y, S.boss.facing < 0, (g) => HArt.drawBoss(g, S.boss, t));
    // projectiles
    for (const p of projectiles) {
      if (p.type === "shock") withWorld(c, p.x, p.y + 8, 0, (g) => HArt.drawShock(g, p, t));
      else withWorld(c, p.x, p.y, 0, (g) => HArt.drawSeed(g, p, t));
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
      addGlow(c, sx(B.x), sy(B.y - 47), 78 * ZOOM, B.enraged ? "255,112,72" : "255,172,80", pulse);
    }
    // seed pods glow
    for (const p of projectiles) if (p.type === "seed") addGlow(c, sx(p.x), sy(p.y), 20 * ZOOM, "255,186,86", 0.28);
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
    if (P.inWater) return { depth: depth, label: "Swimming" };
    if (depth > 4 || (P.y > (world.yShrine - 9) * TILE && Math.abs(P.x - world.heart.x) < 20 * TILE)) return { depth: Math.max(0, depth), label: "Underground · " + Math.max(0, depth) + " deep" };
    if (Math.abs(tx - world.lakeX) < world.lakeR + 5) return { depth: depth, label: "Lakeshore" };
    if (Math.abs(P.x - world.spawn.x) < 8 * TILE) return { depth: depth, label: "Camp" };
    return { depth: depth, label: "Meadow" };
  }
  function updateHUDFast() {
    if (!P || !world) return;
    ensureHearts();
    if (D.hearts) {
      if (Math.ceil(P.hp * 10) / 10 !== lastHpShown) updateHearts();
    }
    // clock
    const pal = HArt.palette(S.tod), hour = S.tod * 24, hh = Math.floor(hour), mm = Math.floor((hour - hh) * 60);
    const clock = "Day " + S.day + " · " + (hh < 10 ? "0" : "") + hh + ":" + (mm < 10 ? "0" : "") + mm;
    if (clock !== lastClockTxt) { lastClockTxt = clock; elText(D.clockTxt, clock); elText(D.clockIcon, pal.night > 0.5 ? "☾" : pal.night > 0.2 ? "◐" : "☀"); }
    // region / depth
    const reg = depthRegion();
    if (reg.label !== lastDepthTxt) {
      lastDepthTxt = reg.label; elText(D.depthTxt, reg.label);
      D.depthChip.classList.toggle("deeper", reg.depth > 4 || P.inWater);
    }
    // underwater tint
    const under = isPlaying() && P.inWater;
    if (D.underwater) { const v = under ? "1" : "0"; if (D.underwater.style.opacity !== v) D.underwater.style.opacity = v; }
    // prompt: heart or campfire rest
    const showHeart = isPlaying() && !P.dead && nearHeart() && !(S.boss && !S.boss.dead);
    const showFire = isPlaying() && !P.dead && !showHeart && nearCampfire() && !(S.boss && !S.boss.dead);
    const showPrompt = showHeart || showFire;
    D.prompt.classList.toggle("hidden", !showPrompt);
    if (showHeart) elText(D.promptTxt, "Take the Sunken Rootheart");
    else if (showFire) elText(D.promptTxt, "Rest by the fire until dawn");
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
        if (S.mode === "inventory") { e.preventDefault(); closeInventory(); return; }
        if (S.howReturn) { e.preventDefault(); closeHow(); return; }
        if (S.mode === "paused") { e.preventDefault(); resumeGame(); return; }
        if (S.mode === "playing") { e.preventDefault(); pauseGame(); return; }
        return;
      }
      if (S.howReturn) { if (code === "Space" || code === "Enter") { e.preventDefault(); closeHow(); } return; }
      if (S.mode === "inventory") { if (code === "KeyE" || code === "Tab") { e.preventDefault(); closeInventory(); } return; }
      if (S.mode === "paused") { if (code === "KeyP") { e.preventDefault(); resumeGame(); } return; }
      if (S.mode === "dead") { if (code === "Enter" || code === "Space") { e.preventDefault(); respawn(); } return; }
      if (S.mode === "victory") return;
      if (S.mode !== "playing") return;
      if (code === "Tab" || code === "KeyE" || code === "Space" || (code.indexOf("Arrow") === 0) || code === "KeyP" || code.indexOf("Digit") === 0) e.preventDefault();
      keys[code] = true;
      if (code === "Space" || code === "KeyW" || code === "ArrowUp") { if (!e.repeat) jumpPressed = true; }
      if (code === "Tab") { openInventory(); return; }
      if (code === "KeyE") { if (nearHeart()) takeHeart(); else if (nearCampfire() && !(S.boss && !S.boss.dead)) restAtCamp(); else openInventory(); return; }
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
      const card = e.target.closest ? e.target.closest(".invItem") : null; if (!card) return;
      const id = card.getAttribute("data-id"); if (!id || itemCount(id) <= 0) return;
      const at = S.hotbar.indexOf(id);
      if (at >= 0) S.sel = at; else S.hotbar[S.sel] = id;
      AU.sfx("click"); renderHotbar(); renderInventory();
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
          enemies: enemies.map((e) => ({ type: e.type, hp: e.hp, x: Math.round(e.x), y: Math.round(e.y), dead: !!e.dead, state: e.state })),
          drops: drops.length, projectiles: projectiles.map((p) => ({ type: p.type, x: Math.round(p.x), y: Math.round(p.y) })),
          mining: { active: mining.active, progress: mining.progress, tx: mining.tx, ty: mining.ty },
          nearHeart: P ? nearHeart() : false, nearFire: P ? nearCampfire() : false, hasWorkbench: hasNearbyWorkbench(), combo: S.combo,
          camera: { x: Math.round(cam.x * 10) / 10, y: Math.round(cam.y * 10) / 10 }, screen: { w: VW, h: VH, dpr: DPR }
        };
      },
      worldInfo() { return world ? { seed: world.seed, startX: world.startX, campY: world.campY, spawn: Object.assign({}, world.spawn), caveX: world.caveX, caveMouthY: world.caveMouthY, sx: world.sx, yShrine: world.yShrine, floorY: world.floorY, heart: Object.assign({}, world.heart), pedestal: Object.assign({}, world.pedestal), waterLevel: world.waterLevel, lakeX: world.lakeX, lakeR: world.lakeR } : null; },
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
        spawnBoss(480, false); return true;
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
      save() { return saveRun(false); },
      readSave() { return loadSave(); },
      setTouchMode(m) { touchMode = m === "place" ? "place" : "mine"; updateTouchPlaceLabel(); return touchMode; },
      audio() { return { muted: AU.muted, ready: AU.ready, scene: AU.scene, state: AU.ctx ? AU.ctx.state : "none", suspended: AU.suspended }; }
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
