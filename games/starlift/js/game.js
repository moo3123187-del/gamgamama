/* Starlift Program — game shell, VAB, flight UI, rendering and input. Original code. */
(function () {
  "use strict";
  var D = window.SLData, P = window.SLPhysics, A = window.SLAudio, C = D.CONST, PARTS = D.PARTS;
  var SAVE_KEY = "arcade.starlift.v1";
  var QS = new URLSearchParams(location.search);
  var IS_TOUCH = QS.get("touch") === "1" || (QS.get("touch") !== "0" && ((window.matchMedia && window.matchMedia("(pointer: coarse)").matches) || (("ontouchstart" in window) && navigator.maxTouchPoints > 0)));
  var $ = function (id) { return document.getElementById(id); };
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function fmtNum(n) { return Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ","); }
  function fmtDist(m) {
    if (m == null || !isFinite(m)) return "—";
    var a = Math.abs(m);
    if (a >= 1e9) return (m / 1e9).toFixed(2) + " Gm";
    if (a >= 1e6) return (m / 1e6).toFixed(2) + " Mm";
    if (a >= 1e4) return (m / 1000).toFixed(1) + " km";
    if (a >= 1000) return (m / 1000).toFixed(2) + " km";
    return Math.round(m) + " m";
  }
  function fmtSpeed(v) {
    if (v == null || !isFinite(v)) return "—";
    if (Math.abs(v) >= 1000) return (v / 1000).toFixed(2) + " km/s";
    return Math.round(v) + " m/s";
  }
  function fmtTime(s) {
    s = Math.max(0, Math.floor(s || 0));
    var h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), ss = s % 60;
    return "T+ " + (h > 0 ? h + ":" + (m < 10 ? "0" : "") + m : (m < 10 ? "0" : "") + m) + ":" + (ss < 10 ? "0" : "") + ss;
  }
  function setText(id, v) { var el = $(id); if (el && el.__t !== v) { el.__t = v; el.textContent = v; } }
  function setCls(id, cls, on) { var el = $(id); if (el) el.classList.toggle(cls, !!on); }
  function show(id) { var el = $(id); if (el) el.classList.remove("hidden"); }
  function hide(id) { var el = $(id); if (el) el.classList.add("hidden"); }
  function esc(s) { return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"); }

  /* ------------------------------------------------------------ state */
  var state = {
    screen: "loading", overlay: null, funds: C.START_FUNDS, completed: [], unlocked: D.BASE_UNLOCKED.slice(),
    design: D.starterDesign(), sandbox: false, tutorialSeen: false,
    stats: { flights: 0, landings: 0, maxAlt: 0, bestOrbit: 0, crashes: 0 },
    mapView: false, selectedPart: null, undoStack: [], rocketName: "KESTREL I",
    lastCompleted: [], victory: false, resultType: null, resultData: null, hasSave: false,
    flightScene: "flight", hudAcc: 0, toastId: 0, bannerTimer: null, touchMode: IS_TOUCH
  };
  var sim = null;
  var keys = {};
  var touch = { left: false, right: false };
  var time = 0, lastT = 0, titleT = 0;
  var particles = [];
  var scene = $("scene"), ctx = scene.getContext("2d");
  var vabCanvas = $("vabCanvas"), vabCtx = vabCanvas.getContext("2d");
  var W = 0, H = 0, VW = 0, VH = 0, DPR = 1;
  var uidCounter = 100;

  /* ------------------------------------------------------------ persistence */
  function loadSave() {
    try {
      var raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return null;
      var s = JSON.parse(raw);
      if (!s || s.v !== 1 || !s.design || !Array.isArray(s.design.stack)) return null;
      return s;
    } catch (e) { return null; }
  }
  function saveGame() {
    if (state.screen === "title" || state.screen === "loading") return;
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify({
        v: 1, funds: state.funds, completed: state.completed.slice(), unlocked: state.unlocked.slice(),
        design: D.cloneDesign(state.design), sandbox: !!state.sandbox, tutorialSeen: !!state.tutorialSeen,
        stats: state.stats, rocketName: state.rocketName
      }));
      state.hasSave = true;
    } catch (e) {}
  }
  function applySave(s) {
    state.funds = typeof s.funds === "number" ? s.funds : C.START_FUNDS;
    state.completed = Array.isArray(s.completed) ? s.completed.slice() : [];
    state.unlocked = Array.isArray(s.unlocked) ? s.unlocked.slice() : D.BASE_UNLOCKED.slice();
    state.design = D.cloneDesign(s.design);
    state.sandbox = !!s.sandbox;
    state.tutorialSeen = !!s.tutorialSeen;
    state.stats = Object.assign({ flights: 0, landings: 0, maxAlt: 0, bestOrbit: 0, crashes: 0 }, s.stats || {});
    state.rocketName = s.rocketName || "CUSTOM";
    state.undoStack = [];
  }

  /* ------------------------------------------------------------ overlays and screens */
  function hideOverlays() {
    ["how", "pause", "contracts", "results", "victory"].forEach(function (id) { hide(id); });
  }
  function openOverlay(name) {
    if (name === "how") state.howReturn = (state.overlay && state.overlay !== "how") ? state.overlay : null;
    state.overlay = name;
    hideOverlays();
    if (name === "contracts") renderContracts();
    if (name === "pause") {
      $("pauseSub").textContent = state.screen === "vab" ? "The hangar waits. Your design is saved." : "Take a breath. Your rocket is frozen exactly where you left it.";
      $("pauseRevertBtn").textContent = state.screen === "vab" ? "Back to Hangar" : "Revert to Hangar";
      $("pauseRevertBtn").classList.toggle("hidden", state.screen === "vab");
    }
    show(name);
    A.setThrust(0, false);
    if (name === "pause" || name === "contracts" || name === "results" || name === "victory") A.suspend();
  }
  function closeOverlay() {
    if (!state.overlay) return;
    var was = state.overlay;
    if (was === "how" && state.howReturn) { var back = state.howReturn; state.howReturn = null; openOverlay(back); return; }
    state.overlay = null;
    hideOverlays();
    A.resume();
    if (state.screen === "flight" && sim) {
      A.setScene(state.flightScene);
      if (was === "pause" || was === "contracts" || was === "how") A.setThrust(sim.throttle, sim.active && sim.engineInfo().thrust > 0);
    } else if (state.screen === "vab") A.setScene("vab");
    else if (state.screen === "title") A.setScene("title");
  }
  function toast(msg, kind) {
    var box = $("toasts");
    var el = document.createElement("div");
    el.className = "toast" + (kind ? " " + kind : "");
    el.textContent = msg;
    box.appendChild(el);
    while (box.children.length > 2) box.removeChild(box.firstChild);
    var id = ++state.toastId;
    setTimeout(function () { if (el.parentNode) { el.classList.add("out"); setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 320); } }, 2600);
  }
  function banner(title, sub, ms) {
    var b = $("banner");
    $("bannerTitle").textContent = title || "";
    $("bannerSub").textContent = sub || "";
    b.classList.add("show");
    if (state.bannerTimer) clearTimeout(state.bannerTimer);
    state.bannerTimer = setTimeout(function () { b.classList.remove("show"); }, ms || 3200);
  }
  function setBodyMode(m) {
    document.body.classList.remove("mode-loading", "mode-title", "mode-vab", "mode-flight");
    document.body.classList.add("mode-" + m);
  }

  /* ------------------------------------------------------------ title */
  function refreshTitle() {
    var s = loadSave();
    state.hasSave = !!s;
    var cont = $("titleContinueBtn");
    if (s) {
      cont.classList.remove("hidden");
      cont.textContent = "Continue · " + fmtNum(s.funds) + " funds · " + (s.completed || []).length + "/5";
      $("titleSaveLine").textContent = "Career on file: " + fmtNum(s.funds) + " funds · " + (s.completed || []).length + " of 5 contracts · " + ((s.stats && s.stats.flights) || 0) + " flights.";
    } else {
      cont.classList.add("hidden");
      $("titleSaveLine").textContent = "No career on file yet. Start with the Kestrel I on the pad.";
    }
    A.updateButtons();
  }
  function enterTitle() {
    state.screen = "title"; state.overlay = null; state.mapView = false; sim = null; particles = [];
    hideOverlays(); hide("vab"); hide("hud"); show("title");
    setBodyMode("title"); refreshTitle(); A.setThrust(0, false); A.setScene("title");
  }
  function newCareer() {
    state.funds = C.START_FUNDS; state.completed = []; state.unlocked = D.BASE_UNLOCKED.slice();
    state.design = D.starterDesign(); state.sandbox = false; state.undoStack = []; state.rocketName = "KESTREL I";
    state.stats = { flights: 0, landings: 0, maxAlt: 0, bestOrbit: 0, crashes: 0 };
    state.victory = false; state.lastCompleted = [];
    enterVAB(); saveGame();
    toast("New career started. Kestrel I is ready on the pad.", "good");
  }
  function startSandbox() {
    state.funds = 999999; state.completed = []; state.unlocked = D.PART_ORDER.slice();
    state.design = D.starterDesign(); state.sandbox = true; state.undoStack = []; state.rocketName = "KESTREL I";
    state.stats = { flights: 0, landings: 0, maxAlt: 0, bestOrbit: 0, crashes: 0 };
    state.victory = false; state.lastCompleted = [];
    enterVAB(); saveGame();
    toast("Sandbox open. Every part is unlocked and launches are free.", "good");
  }
  function continueGame() {
    var s = loadSave();
    if (!s) { newCareer(); return; }
    applySave(s);
    state.victory = false; state.lastCompleted = [];
    enterVAB();
    toast("Career loaded. " + fmtNum(state.funds) + " funds available.", "good");
  }

  /* ------------------------------------------------------------ VAB logic */
  var ICONS = { pod: "◉", probe: "◎", dove: "▮", sparrow: "▮", albatross: "▮", pip: "▲", skipper: "▲", heron: "▲", alder: "⇈", chute: "◠", clamp: "═", fin: "◢" };
  function partIcon(id) { return ICONS[id] || "◆"; }
  function snapshot() { return D.cloneDesign(state.design); }
  function pushUndo() { state.undoStack.push(snapshot()); if (state.undoStack.length > 30) state.undoStack.shift(); }
  function nextUid() { return "p" + (++uidCounter); }
  function unlockName(partId) {
    var p = PARTS[partId]; if (!p || !p.unlock) return "";
    for (var i = 0; i < D.CONTRACTS.length; i++) if (D.CONTRACTS[i].id === p.unlock) return D.CONTRACTS[i].name;
    return p.unlock;
  }
  function addPart(id, silent) {
    var p = PARTS[id]; if (!p) return false;
    if (!state.sandbox && !D.isUnlocked(id, state.unlocked)) {
      toast("Locked. Complete “" + unlockName(id) + "” to unlock the " + p.name + ".", "warn");
      A.sfx("deny"); return false;
    }
    pushUndo();
    if (p.radial) {
      state.design.radials.push({ uid: nextUid(), id: id, anchor: Math.max(0, state.design.stack.length - 1) });
    } else if (id === "chute") {
      state.design.stack.unshift({ uid: nextUid(), id: id });
    } else {
      state.design.stack.push({ uid: nextUid(), id: id });
    }
    if (!silent) A.sfx("add");
    refreshVAB();
    return true;
  }
  function removePart(uid) {
    var i, found = false;
    for (i = 0; i < state.design.stack.length; i++) if (state.design.stack[i].uid === uid) { state.design.stack.splice(i, 1); found = true; break; }
    if (!found) for (i = 0; i < state.design.radials.length; i++) if (state.design.radials[i].uid === uid) { state.design.radials.splice(i, 1); found = true; break; }
    if (!found) return false;
    for (i = 0; i < state.design.radials.length; i++) state.design.radials[i].anchor = Math.min(state.design.radials[i].anchor, Math.max(0, state.design.stack.length - 1));
    A.sfx("remove"); refreshVAB(); return true;
  }
  function undoPart() {
    if (!state.undoStack.length) { toast("Nothing to undo.", "warn"); return; }
    state.design = state.undoStack.pop(); A.sfx("remove"); refreshVAB();
  }
  function clearRocket() {
    if (!state.design.stack.length && !state.design.radials.length) return;
    pushUndo(); state.design = { stack: [], radials: [] }; A.sfx("remove"); refreshVAB();
  }
  function loadStarter() {
    pushUndo(); state.design = D.starterDesign(); state.rocketName = "KESTREL I"; A.sfx("add"); refreshVAB();
  }
  function buildPalette() {
    var box = $("vabPalette"); box.innerHTML = "";
    D.PART_ORDER.forEach(function (id) {
      var p = PARTS[id], locked = !state.sandbox && !D.isUnlocked(id, state.unlocked);
      var btn = document.createElement("button");
      btn.type = "button"; btn.className = "part-card" + (locked ? " locked" : ""); btn.setAttribute("data-part", id);
      btn.setAttribute("aria-label", (locked ? "Locked: " : "Add ") + p.name);
      var stat = p.kind;
      if (p.thrust) stat += " · " + p.thrust + " kN";
      if (p.fuel) stat += " · " + p.fuel + " t fuel";
      if (p.crew) stat += " · crew " + p.crew;
      if (locked) stat = "Unlock: " + unlockName(id);
      btn.innerHTML = '<span class="part-ic">' + partIcon(id) + '</span><span class="part-info"><b>' + esc(p.name) + '</b><small>' + esc(stat) + '</small></span><span class="part-cost">' + (locked ? "LOCK" : (state.sandbox ? "FREE" : "$" + fmtNum(p.cost))) + '</span>';
      btn.addEventListener("click", function () { A.init(); addPart(id); });
      box.appendChild(btn);
    });
  }
  function refreshVAB() {
    if (state.screen !== "vab") return;
    var st = D.designStats(state.design, state.unlocked, state.sandbox);
    setText("vabFunds", fmtNum(state.funds));
    setText("vabModePill", state.sandbox ? "SANDBOX" : "CAREER");
    setText("statDv", Math.round(st.dv) + " m/s");
    setText("statTwr", st.twr.toFixed(2));
    setText("statMass", st.totalMass.toFixed(1) + " t");
    setText("statCost", state.sandbox ? "FREE" : fmtNum(st.cost));
    setText("vabStageCount", st.stages.length + (st.stages.length === 1 ? " stage" : " stages"));
    var warn = $("vabWarn");
    if (st.errors.length) { warn.classList.remove("hidden", "ok"); warn.textContent = st.errors[0]; }
    else if (!state.sandbox && state.funds < st.cost) { warn.classList.remove("hidden", "ok"); warn.textContent = "Not enough funds. You need " + fmtNum(st.cost - state.funds) + " more."; }
    else { warn.classList.remove("hidden"); warn.classList.add("ok"); warn.textContent = "Flight ready · " + Math.round(st.dv) + " m/s of Δv in the tanks."; }
    // stack list
    var list = $("vabStack"); list.innerHTML = "";
    if (!state.design.stack.length && !state.design.radials.length) {
      list.innerHTML = '<div class="stack-empty">No parts yet. Pick a command pod, a tank and an engine.</div>';
    } else {
      state.design.stack.forEach(function (q, idx) {
        var p = PARTS[q.id]; if (!p) return;
        var row = document.createElement("div"); row.className = "stack-item" + (q.id === "clamp" ? " clamp" : "");
        row.innerHTML = '<span class="si-ic">' + partIcon(q.id) + '</span><span class="si-name">' + esc(p.name) + '</span><span class="si-tag">' + (idx === 0 ? "TOP" : p.kind.toUpperCase()) + '</span><button class="si-x" type="button" aria-label="Remove ' + esc(p.name) + '">✕</button>';
        row.querySelector(".si-x").addEventListener("click", function () { pushUndo(); removePart(q.uid); });
        list.appendChild(row);
      });
      state.design.radials.forEach(function (q) {
        var p = PARTS[q.id]; if (!p) return;
        var row = document.createElement("div"); row.className = "stack-item radial";
        row.innerHTML = '<span class="si-ic">' + partIcon(q.id) + '</span><span class="si-name">' + esc(p.name) + '</span><span class="si-tag">SIDE</span><button class="si-x" type="button" aria-label="Remove ' + esc(p.name) + '">✕</button>';
        row.querySelector(".si-x").addEventListener("click", function () { pushUndo(); removePart(q.uid); });
        list.appendChild(row);
      });
    }
    var canLaunch = st.valid && (state.sandbox || state.funds >= st.cost);
    $("vabLaunchBtn").disabled = !canLaunch;
    var note = $("vabLaunchNote");
    if (!st.valid) note.textContent = st.errors[0];
    else if (!state.sandbox && state.funds < st.cost) note.textContent = "Need " + fmtNum(st.cost - state.funds) + " more funds. Try Load Starter.";
    else note.textContent = state.sandbox ? "Sandbox launch · no cost." : "Launch costs " + fmtNum(st.cost) + " funds. Rewards pay on completion.";
    // rocket name
    var nm = "CUSTOM STACK";
    if (state.design.stack.length === 4 && state.design.stack[0].id === "chute" && state.design.stack[1].id === "pod" && state.design.stack[2].id === "sparrow" && state.design.stack[3].id === "pip" && !state.design.radials.length) nm = "KESTREL I";
    else if (state.design.stack.length >= 7 && state.design.stack.some(function (q) { return q.id === "clamp"; })) nm = "KESTREL II";
    setText("vabRocketName", nm);
    setText("vabRocketSub", st.crew > 0 ? (st.crew + " crew · " + st.stages.length + " stage" + (st.stages.length > 1 ? "s" : "")) : (st.hasPod ? "Uncrewed probe" : "No command core"));
    // palette lock state may change after contracts
    var cards = document.querySelectorAll("#vabPalette .part-card");
    for (var i = 0; i < cards.length; i++) {
      var id = cards[i].getAttribute("data-part"), locked = !state.sandbox && !D.isUnlocked(id, state.unlocked);
      cards[i].classList.toggle("locked", locked);
      var costEl = cards[i].querySelector(".part-cost");
      if (costEl) costEl.textContent = locked ? "LOCK" : (state.sandbox ? "FREE" : "$" + fmtNum(PARTS[id].cost));
      var info = cards[i].querySelector(".part-info small");
      if (info) {
        var p = PARTS[id], stat = p.kind;
        if (p.thrust) stat += " · " + p.thrust + " kN";
        if (p.fuel) stat += " · " + p.fuel + " t fuel";
        if (p.crew) stat += " · crew " + p.crew;
        info.textContent = locked ? "Unlock: " + unlockName(id) : stat;
      }
    }
  }
  function enterVAB() {
    state.screen = "vab"; state.overlay = null; state.mapView = false; sim = null;
    hideOverlays(); hide("title"); hide("hud"); show("vab");
    setBodyMode("vab"); buildPalette(); refreshVAB(); A.setThrust(0, false); A.setScene("vab");
    setTimeout(resize, 0);
  }
  function launch() {
    if (state.screen !== "vab") return false;
    var st = D.designStats(state.design, state.unlocked, state.sandbox);
    if (!st.valid) { toast(st.errors[0], "bad"); A.sfx("deny"); return false; }
    if (!state.sandbox && state.funds < st.cost) { toast("Not enough funds for this rocket.", "bad"); A.sfx("deny"); return false; }
    if (!state.sandbox) state.funds -= st.cost;
    sim = new P.SLSim(state.design);
    sim.active = true; sim.throttle = 1; sim.sasOn = true; sim.autoStage = true; sim.airborne = false;
    state.stats.flights++;
    state.lastCompleted = []; state.victory = false; state.resultType = null; state.resultData = null;
    particles = [];
    state.screen = "flight"; state.overlay = null; state.mapView = false; state.flightScene = "flight";
    hideOverlays(); hide("vab"); hide("title"); show("hud");
    setBodyMode("flight"); resize(); updateTouchUI();
    $("toasts").innerHTML = "";
    A.init(); A.setScene("flight"); A.sfx("launch");
    banner("LIFTOFF", "Kestrel is on the pad. Hold the climb, then cut throttle and bring the crew home.", 3600);
    refreshHUD();
    saveGame();
    return true;
  }
  function backToVab() {
    if (sim) {
      if (sim.result === "recovered" || sim.result === "cinder_landed") state.stats.landings++;
      if (sim.result === "crashed") state.stats.crashes++;
      state.stats.maxAlt = Math.max(state.stats.maxAlt, sim.maxAlt || 0);
    }
    if (!state.sandbox && state.funds < C.MIN_FUNDS) {
      state.funds = C.MIN_FUNDS;
      toast("Agency grant: funds topped up to " + fmtNum(C.MIN_FUNDS) + ".", "good");
    }
    sim = null; particles = []; state.overlay = null; state.mapView = false; state.resultType = null;
    hideOverlays(); hide("hud"); show("vab");
    state.screen = "vab"; setBodyMode("vab"); buildPalette(); refreshVAB(); A.setThrust(0, false); A.setScene("vab");
    saveGame(); resize();
  }

  /* ------------------------------------------------------------ canvas sizing */
  function resize() {
    W = window.innerWidth; H = window.innerHeight; DPR = Math.min(window.devicePixelRatio || 1, 2);
    scene.width = Math.round(W * DPR); scene.height = Math.round(H * DPR);
    scene.style.width = W + "px"; scene.style.height = H + "px";
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    resizeVab();
  }
  function resizeVab() {
    var cw = vabCanvas.clientWidth || 600, ch = vabCanvas.clientHeight || 420;
    if (VW !== cw || VH !== ch) {
      VW = cw; VH = ch; DPR = Math.min(window.devicePixelRatio || 1, 2);
      vabCanvas.width = Math.round(cw * DPR); vabCanvas.height = Math.round(ch * DPR);
      vabCtx.setTransform(DPR, 0, 0, DPR, 0, 0);
    }
  }

  /* ------------------------------------------------------------ deterministic decoration */
  function seeded(seed) { var s = seed >>> 0; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  var rnd = seeded(90210);
  var stars = [];
  for (var si = 0; si < 150; si++) stars.push({ x: rnd(), y: rnd() * 0.72, r: 0.4 + rnd() * 1.3, a: 0.25 + rnd() * 0.7, tw: rnd() * 6.28 });
  var clouds = [];
  for (var ci = 0; ci < 9; ci++) clouds.push({ x: rnd(), y: 0.18 + rnd() * 0.42, s: 0.6 + rnd() * 1.2, sp: 0.004 + rnd() * 0.008 });

  /* ------------------------------------------------------------ rocket vector art */
  function partWidth(id) {
    if (id === "pod") return 1.7; if (id === "probe") return 1.1; if (id === "dove") return 1.5;
    if (id === "sparrow") return 1.8; if (id === "albatross") return 2.1; if (id === "pip") return 1.3;
    if (id === "skipper") return 1.8; if (id === "heron") return 1.6; if (id === "chute") return 0.95;
    if (id === "clamp") return 2.0; return 1.6;
  }
  function roundRect(c, x, y, w, h, r) {
    r = Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2);
    c.beginPath(); c.moveTo(x + r, y); c.lineTo(x + w - r, y); c.quadraticCurveTo(x + w, y, x + w, y + r);
    c.lineTo(x + w, y + h - r); c.quadraticCurveTo(x + w, y + h, x + w - r, y + h); c.lineTo(x + r, y + h);
    c.quadraticCurveTo(x, y + h, x, y + h - r); c.lineTo(x, y + r); c.quadraticCurveTo(x, y, x + r, y); c.closePath();
  }
  function drawCadet(c, x, y, s, wave) {
    c.save(); c.translate(x, y); c.scale(s, s);
    // legs / suit
    c.fillStyle = "#3a2a1e"; roundRect(c, -7, -12, 6, 12, 2); c.fill(); roundRect(c, 1, -12, 6, 12, 2); c.fill();
    c.fillStyle = "#e8a23a"; roundRect(c, -11, -32, 22, 22, 8); c.fill();
    c.fillStyle = "#ffcf6b"; roundRect(c, -11, -32, 22, 7, 4); c.fill();
    c.fillStyle = "#1c2742"; roundRect(c, -5, -25, 10, 7, 2); c.fill(); c.fillStyle = "#5fe3f0"; c.fillRect(-2, -23, 4, 3);
    // arms
    c.strokeStyle = "#e8a23a"; c.lineWidth = 6; c.lineCap = "round";
    c.beginPath(); c.moveTo(-10, -27); c.lineTo(-15, -16); c.stroke();
    c.beginPath(); c.moveTo(10, -27); c.lineTo(wave ? 18 : 14, wave ? -40 : -17); c.stroke();
    c.fillStyle = "#f4f1e6"; c.beginPath(); c.arc(wave ? 18 : 14, wave ? -41 : -17, 3.2, 0, 6.283); c.fill();
    // head + round ears
    c.fillStyle = "#f2c9a0"; c.beginPath(); c.arc(-11, -44, 5, 0, 6.283); c.fill(); c.beginPath(); c.arc(11, -44, 5, 0, 6.283); c.fill();
    c.fillStyle = "#f2c9a0"; c.beginPath(); c.arc(0, -45, 12, 0, 6.283); c.fill();
    c.fillStyle = "#f2c9a0"; c.beginPath(); c.arc(-11, -44, 2.6, 0, 6.283); c.fill(); c.beginPath(); c.arc(11, -44, 2.6, 0, 6.283); c.fill();
    // cap + goggles
    c.fillStyle = "#ffb454"; c.beginPath(); c.arc(0, -48, 12, Math.PI, 0); c.closePath(); c.fill();
    c.fillStyle = "#1c2742"; roundRect(c, -9, -48, 18, 7, 3); c.fill();
    c.fillStyle = "#5fe3f0"; roundRect(c, -7, -46.5, 6, 4, 1.5); c.fill(); roundRect(c, 1, -46.5, 6, 4, 1.5); c.fill();
    c.strokeStyle = "#7a4a2a"; c.lineWidth = 1.4; c.beginPath(); c.arc(0, -38, 4, 0.15, Math.PI - 0.15); c.stroke();
    c.restore();
  }
  function drawRocket(c, design, pxPerM, opts) {
    opts = opts || {};
    var stack = (design && design.stack) || [], radials = (design && design.radials) || [];
    if (!stack.length) return 0;
    var topY = [], botY = [], y = 0, i;
    for (i = stack.length - 1; i >= 0; i--) {
      var p = PARTS[stack[i].id]; var h = (p ? p.h : 1.5) * pxPerM;
      botY[i] = y; y -= h; topY[i] = y;
    }
    var totalH = -y;
    var outline = "rgba(7,11,24,.62)";
    c.save();
    c.lineJoin = "round"; c.lineCap = "round";
    // fins and boosters behind the core
    for (i = 0; i < radials.length; i++) {
      var r = radials[i], rp = PARTS[r.id]; if (!rp) continue;
      var a = clamp(r.anchor == null ? stack.length - 1 : r.anchor, 0, stack.length - 1);
      var ay = botY[a];
      if (r.id === "fin") {
        var fw = 0.95 * pxPerM, fh = 1.3 * pxPerM, coreW = partWidth(stack[a].id) * pxPerM;
        for (var side = -1; side <= 1; side += 2) {
          c.save(); c.scale(side, 1);
          var g = c.createLinearGradient(coreW / 2, 0, coreW / 2 + fw, 0); g.addColorStop(0, "#ff8a4c"); g.addColorStop(1, "#c9402a");
          c.fillStyle = g; c.strokeStyle = outline; c.lineWidth = Math.max(1, pxPerM * 0.12);
          c.beginPath(); c.moveTo(coreW / 2 - 1, ay - fh * 0.95); c.lineTo(coreW / 2 + fw, ay - fh * 0.1); c.lineTo(coreW / 2 + fw * 0.72, ay + fh * 0.12); c.lineTo(coreW / 2 - 1, ay + fh * 0.08); c.closePath(); c.fill(); c.stroke();
          c.fillStyle = "rgba(255,255,255,.22)"; c.beginPath(); c.moveTo(coreW / 2, ay - fh * 0.8); c.lineTo(coreW / 2 + fw * 0.72, ay - fh * 0.18); c.lineTo(coreW / 2 + fw * 0.5, ay - fh * 0.12); c.closePath(); c.fill();
          c.restore();
        }
      } else if (r.id === "alder") {
        var bw = 0.95 * pxPerM, bh = 3.4 * pxPerM, coreW2 = partWidth(stack[a].id) * pxPerM;
        for (var sd = -1; sd <= 1; sd += 2) {
          c.save(); c.translate(sd * (coreW2 / 2 + bw / 2 + pxPerM * 0.12), ay);
          // nozzle
          c.fillStyle = "#3a4358"; c.strokeStyle = outline; c.lineWidth = Math.max(1, pxPerM * 0.1);
          c.beginPath(); c.moveTo(-bw * 0.28, 0); c.lineTo(bw * 0.28, 0); c.lineTo(bw * 0.42, pxPerM * 0.55); c.lineTo(-bw * 0.42, pxPerM * 0.55); c.closePath(); c.fill(); c.stroke();
          // body
          var bg = c.createLinearGradient(-bw / 2, 0, bw / 2, 0); bg.addColorStop(0, "#fff0d2"); bg.addColorStop(0.35, "#f4f1e6"); bg.addColorStop(1, "#b8b3a6");
          c.fillStyle = bg; roundRect(c, -bw / 2, -bh, bw, bh, bw * 0.18); c.fill(); c.stroke();
          c.fillStyle = "#ff6b4a"; c.fillRect(-bw / 2 + 1, -bh * 0.62, bw - 2, bh * 0.12);
          c.fillStyle = "#1c2742"; c.fillRect(-bw / 2 + 1, -bh * 0.42, bw - 2, bh * 0.08);
          // nose cone
          c.fillStyle = "#ffb454"; c.beginPath(); c.moveTo(-bw / 2, -bh); c.quadraticCurveTo(0, -bh - pxPerM * 1.0, bw / 2, -bh); c.closePath(); c.fill(); c.stroke();
          c.fillStyle = "rgba(255,255,255,.25)"; c.fillRect(-bw * 0.3, -bh + 2, bw * 0.16, bh - 4);
          c.restore();
        }
      }
    }
    // stack parts, bottom to top
    for (i = stack.length - 1; i >= 0; i--) {
      var q = stack[i], pp = PARTS[q.id]; if (!pp) continue;
      var w = partWidth(q.id) * pxPerM, hh = pp.h * pxPerM, yb = botY[i], yt = topY[i];
      c.save(); c.lineWidth = Math.max(1, pxPerM * 0.11); c.strokeStyle = outline;
      if (q.id === "pod") {
        var pg = c.createLinearGradient(-w / 2, 0, w / 2, 0); pg.addColorStop(0, "#fffaf0"); pg.addColorStop(0.38, "#f4f1e6"); pg.addColorStop(1, "#b9b3a4");
        c.fillStyle = pg; c.beginPath(); c.moveTo(-w / 2, yb - hh * 0.08); c.lineTo(-w / 2, yt + hh * 0.38); c.quadraticCurveTo(-w / 2, yt, 0, yt); c.quadraticCurveTo(w / 2, yt, w / 2, yt + hh * 0.38); c.lineTo(w / 2, yb - hh * 0.08); c.closePath(); c.fill(); c.stroke();
        c.fillStyle = "#2a3147"; roundRect(c, -w / 2, yb - hh * 0.16, w, hh * 0.16, pxPerM * 0.12); c.fill(); c.stroke();
        c.fillStyle = "#ffb454"; c.fillRect(-w / 2 + 1, yt + hh * 0.56, w - 2, hh * 0.09);
        // porthole
        var pr = w * 0.27, pcx = 0, pcy = yt + hh * 0.43;
        c.fillStyle = "#1c2742"; c.beginPath(); c.arc(pcx, pcy, pr + pxPerM * 0.12, 0, 6.283); c.fill();
        var wg = c.createRadialGradient(pcx - pr * 0.3, pcy - pr * 0.3, 1, pcx, pcy, pr); wg.addColorStop(0, "#bff8ff"); wg.addColorStop(1, "#2b8fb0");
        c.fillStyle = wg; c.beginPath(); c.arc(pcx, pcy, pr, 0, 6.283); c.fill();
        // tiny cadet face in window
        c.fillStyle = "#f2c9a0"; c.beginPath(); c.arc(pcx, pcy + pr * 0.18, pr * 0.55, 0, 6.283); c.fill();
        c.fillStyle = "#ffb454"; c.beginPath(); c.arc(pcx, pcy + pr * 0.05, pr * 0.58, Math.PI, 0); c.fill();
        c.fillStyle = "#1c2742"; c.beginPath(); c.arc(pcx - pr * 0.22, pcy + pr * 0.2, pr * 0.1, 0, 6.283); c.fill(); c.beginPath(); c.arc(pcx + pr * 0.22, pcy + pr * 0.2, pr * 0.1, 0, 6.283); c.fill();
        c.fillStyle = "rgba(255,255,255,.35)"; c.beginPath(); c.arc(pcx - pr * 0.35, pcy - pr * 0.35, pr * 0.18, 0, 6.283); c.fill();
      } else if (q.id === "probe") {
        c.fillStyle = "#c9d6e8"; roundRect(c, -w / 2, yt, w, hh, pxPerM * 0.16); c.fill(); c.stroke();
        c.fillStyle = "#1c2742"; roundRect(c, -w * 0.32, yt + hh * 0.25, w * 0.64, hh * 0.32, pxPerM * 0.08); c.fill();
        c.fillStyle = "#5fe3f0"; c.beginPath(); c.arc(-w * 0.14, yt + hh * 0.41, pxPerM * 0.1, 0, 6.283); c.fill(); c.fillStyle = "#ffb454"; c.beginPath(); c.arc(w * 0.14, yt + hh * 0.41, pxPerM * 0.1, 0, 6.283); c.fill();
        c.strokeStyle = "#c9d6e8"; c.lineWidth = Math.max(1, pxPerM * 0.08); c.beginPath(); c.moveTo(0, yt); c.lineTo(0, yt - pxPerM * 0.6); c.stroke(); c.fillStyle = "#ff6b4a"; c.beginPath(); c.arc(0, yt - pxPerM * 0.65, pxPerM * 0.13, 0, 6.283); c.fill();
      } else if (q.id === "dove" || q.id === "sparrow" || q.id === "albatross") {
        var tg = c.createLinearGradient(-w / 2, 0, w / 2, 0); tg.addColorStop(0, "#fff6e2"); tg.addColorStop(0.3, "#f4f1e6"); tg.addColorStop(0.75, "#d9d3c3"); tg.addColorStop(1, "#a9a394");
        c.fillStyle = tg; roundRect(c, -w / 2, yt, w, hh, pxPerM * 0.16); c.fill(); c.stroke();
        var stripe = q.id === "dove" ? "#5fe3f0" : (q.id === "sparrow" ? "#ffb454" : "#ff6b4a");
        c.fillStyle = stripe; c.fillRect(-w / 2 + 1, yt + hh * 0.16, w - 2, hh * 0.1);
        c.fillStyle = "#1c2742"; c.fillRect(-w / 2 + 1, yt + hh * 0.74, w - 2, hh * 0.07);
        if (q.id === "albatross") { c.fillStyle = "#ffb454"; c.fillRect(-w / 2 + 1, yt + hh * 0.5, w - 2, hh * 0.08); }
        // rivets
        c.fillStyle = "rgba(30,40,64,.35)";
        for (var rv = 0; rv < 3; rv++) { c.beginPath(); c.arc(-w * 0.32, yt + hh * (0.34 + rv * 0.14), Math.max(0.8, pxPerM * 0.055), 0, 6.283); c.fill(); c.beginPath(); c.arc(w * 0.32, yt + hh * (0.34 + rv * 0.14), Math.max(0.8, pxPerM * 0.055), 0, 6.283); c.fill(); }
        // highlight
        c.fillStyle = "rgba(255,255,255,.35)"; roundRect(c, -w * 0.34, yt + hh * 0.06, w * 0.1, hh * 0.86, pxPerM * 0.05); c.fill();
        if (hh > pxPerM * 2.2) { c.save(); c.translate(0, yt + hh * 0.58); c.fillStyle = "rgba(28,39,66,.6)"; c.font = "700 " + Math.max(6, pxPerM * 0.42) + "px ui-monospace,monospace"; c.textAlign = "center"; c.fillText(q.id === "albatross" ? "T400" : (q.id === "sparrow" ? "T200" : "T100"), 0, 0); c.restore(); }
      } else if (q.id === "pip" || q.id === "skipper" || q.id === "heron") {
        var ew = w, eh = hh, bell = q.id === "skipper" ? 1.25 : (q.id === "heron" ? 1.35 : 1.05);
        var eg = c.createLinearGradient(-ew / 2, 0, ew / 2, 0); eg.addColorStop(0, "#8e9bb5"); eg.addColorStop(0.35, "#d7deea"); eg.addColorStop(0.7, "#6d7891"); eg.addColorStop(1, "#39425a");
        c.fillStyle = eg; c.beginPath(); c.moveTo(-ew * 0.28, yt); c.lineTo(ew * 0.28, yt); c.lineTo(ew * 0.5 * bell, yb); c.lineTo(-ew * 0.5 * bell, yb); c.closePath(); c.fill(); c.stroke();
        c.fillStyle = "#2a3147"; roundRect(c, -ew * 0.3, yt, ew * 0.6, eh * 0.26, pxPerM * 0.08); c.fill(); c.stroke();
        c.fillStyle = "#ffb454"; c.fillRect(-ew * 0.24, yt + eh * 0.12, ew * 0.48, eh * 0.07);
        c.fillStyle = "rgba(95,227,240,.75)"; c.beginPath(); c.ellipse(0, yb - pxPerM * 0.05, ew * 0.44 * bell, pxPerM * 0.12, 0, 0, 6.283); c.fill();
        c.fillStyle = "#1c2742"; c.beginPath(); c.ellipse(0, yb - pxPerM * 0.02, ew * 0.38 * bell, pxPerM * 0.09, 0, 0, 6.283); c.fill();
        c.fillStyle = "rgba(255,255,255,.25)"; c.fillRect(-ew * 0.16, yt + eh * 0.28, ew * 0.08, eh * 0.6);
      } else if (q.id === "chute") {
        c.fillStyle = "#ffb454"; c.beginPath(); c.moveTo(-w / 2, yb); c.lineTo(-w * 0.36, yt + hh * 0.2); c.quadraticCurveTo(0, yt - hh * 0.25, w * 0.36, yt + hh * 0.2); c.lineTo(w / 2, yb); c.closePath(); c.fill(); c.stroke();
        c.fillStyle = "#ff6b4a"; c.beginPath(); c.moveTo(-w * 0.2, yb); c.lineTo(-w * 0.12, yt + hh * 0.12); c.quadraticCurveTo(0, yt - hh * 0.08, w * 0.12, yt + hh * 0.12); c.lineTo(w * 0.2, yb); c.closePath(); c.fill();
        c.fillStyle = "#f4f1e6"; c.fillRect(-w * 0.44, yb - hh * 0.16, w * 0.88, hh * 0.14);
      } else if (q.id === "clamp") {
        c.fillStyle = "#2a3147"; roundRect(c, -w / 2, yt, w, hh, pxPerM * 0.1); c.fill(); c.stroke();
        c.fillStyle = "#ffb454"; c.fillRect(-w / 2 + 2, yt + hh * 0.32, w - 4, hh * 0.36);
        c.fillStyle = "#1c2742"; for (var bx = -w * 0.36; bx <= w * 0.36; bx += w * 0.24) { c.beginPath(); c.arc(bx, yt + hh * 0.5, Math.max(1, pxPerM * 0.09), 0, 6.283); c.fill(); }
      }
      c.restore();
    }
    c.restore();
    return totalH;
  }

  /* ------------------------------------------------------------ VAB scene */
  function drawVAB(t) {
    resizeVab();
    var c = vabCtx, w = VW, h = VH;
    if (!w || !h) return;
    c.setTransform(DPR, 0, 0, DPR, 0, 0);
    c.clearRect(0, 0, w, h);
    var bg = c.createLinearGradient(0, 0, 0, h); bg.addColorStop(0, "#0a1328"); bg.addColorStop(0.55, "#17213c"); bg.addColorStop(0.84, "#2a2638"); bg.addColorStop(1, "#171a2a");
    c.fillStyle = bg; c.fillRect(0, 0, w, h);
    // blueprint grid
    c.strokeStyle = "rgba(110,170,255,.075)"; c.lineWidth = 1;
    for (var gx = (w % 36) / 2; gx < w; gx += 36) { c.beginPath(); c.moveTo(gx, 0); c.lineTo(gx, h); c.stroke(); }
    for (var gy = (h % 36) / 2; gy < h; gy += 36) { c.beginPath(); c.moveTo(0, gy); c.lineTo(w, gy); c.stroke(); }
    // spotlights
    var spots = [[w * 0.22, -40, "rgba(255,196,107,.22)"], [w * 0.78, -40, "rgba(95,227,240,.16)"], [w * 0.5, -80, "rgba(255,255,255,.10)"]];
    for (var sp = 0; sp < spots.length; sp++) {
      var sg = c.createRadialGradient(spots[sp][0], spots[sp][1], 10, spots[sp][0], spots[sp][1], h * 0.95); sg.addColorStop(0, spots[sp][2]); sg.addColorStop(1, "rgba(0,0,0,0)");
      c.fillStyle = sg; c.fillRect(0, 0, w, h);
    }
    // crane
    c.fillStyle = "rgba(10,16,32,.85)"; c.fillRect(0, h * 0.1, w, 10);
    c.fillStyle = "#ffb454"; for (var cx = 10; cx < w; cx += 44) c.fillRect(cx, h * 0.1 + 2, 22, 6);
    c.strokeStyle = "rgba(200,215,240,.35)"; c.lineWidth = 2; c.beginPath(); c.moveTo(w * 0.5, h * 0.1 + 10); c.lineTo(w * 0.5, h * 0.2); c.stroke();
    c.fillStyle = "#ffb454"; roundRect(c, w * 0.5 - 9, h * 0.2, 18, 12, 3); c.fill();
    // floor
    var fy = h * 0.84;
    var fg = c.createLinearGradient(0, fy, 0, h); fg.addColorStop(0, "#34324a"); fg.addColorStop(1, "#141827");
    c.fillStyle = fg; c.fillRect(0, fy, w, h - fy);
    c.strokeStyle = "rgba(255,180,84,.55)"; c.lineWidth = 2; c.beginPath(); c.moveTo(0, fy); c.lineTo(w, fy); c.stroke();
    c.fillStyle = "rgba(255,180,84,.22)"; for (var hx = -20; hx < w + 20; hx += 34) { c.beginPath(); c.moveTo(hx, fy + 4); c.lineTo(hx + 16, fy + 4); c.lineTo(hx + 4, fy + 16); c.lineTo(hx - 12, fy + 16); c.closePath(); c.fill(); }
    // rocket
    var design = state.design;
    var st = D.designStats(design, state.unlocked, state.sandbox);
    var heightM = Math.max(4, st.height || 4);
    var pxPerM = Math.min(24, (h * 0.62) / heightM);
    var cx2 = w * 0.5, baseY = fy - 8;
    c.save(); c.translate(cx2, baseY);
    c.fillStyle = "rgba(0,0,0,.35)"; c.beginPath(); c.ellipse(0, 6, Math.max(42, pxPerM * 2.6), 10, 0, 0, 6.283); c.fill();
    if (design.stack.length) {
      drawRocket(c, design, pxPerM, {});
    } else {
      c.strokeStyle = "rgba(160,190,240,.35)"; c.setLineDash([6, 6]); c.lineWidth = 2; roundRect(c, -pxPerM * 0.9, -pxPerM * 7, pxPerM * 1.8, pxPerM * 7, 14); c.stroke(); c.setLineDash([]);
      c.fillStyle = "rgba(190,210,245,.6)"; c.font = "700 12px ui-sans-serif,system-ui"; c.textAlign = "center"; c.fillText("ADD PARTS TO BEGIN", 0, -pxPerM * 3.5);
    }
    c.restore();
    // cadets
    drawCadet(c, cx2 - Math.min(150, w * 0.22), fy + 2, 1.05, Math.sin(t * 2.2) > 0.2);
    drawCadet(c, cx2 + Math.min(160, w * 0.24), fy + 4, 0.95, Math.sin(t * 1.7 + 1) > 0.4);
    // measurement ticks
    c.strokeStyle = "rgba(160,190,240,.28)"; c.fillStyle = "rgba(180,200,235,.55)"; c.font = "600 9px ui-monospace,monospace"; c.textAlign = "left"; c.lineWidth = 1;
    var tickX = Math.min(w - 26, cx2 + 120);
    for (var ty = 0; ty < 6; ty++) { var yy = fy - 8 - ty * (h * 0.085); c.beginPath(); c.moveTo(tickX, yy); c.lineTo(tickX + 8, yy); c.stroke(); c.fillText((ty * 2) + "m", tickX + 11, yy + 3); }
    // welding sparkle
    var spk = (Math.sin(t * 3.1) + 1) / 2; c.fillStyle = "rgba(255,220,150," + (0.25 + spk * 0.5) + ")"; c.beginPath(); c.arc(cx2 - Math.min(150, w * 0.22) + 22, fy - 28, 1.6 + spk * 1.4, 0, 6.283); c.fill();
  }

  /* ------------------------------------------------------------ title scene */
  function drawTitleScene(t) {
    var c = ctx, w = W, h = H;
    var sky = c.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, "#050b1c"); sky.addColorStop(0.38, "#122a55"); sky.addColorStop(0.62, "#7a4a6e"); sky.addColorStop(0.78, "#f08a5a"); sky.addColorStop(0.86, "#ffcf8a"); sky.addColorStop(1, "#1a2038");
    c.fillStyle = sky; c.fillRect(0, 0, w, h);
    // stars
    for (var i = 0; i < stars.length; i++) { var s = stars[i]; c.globalAlpha = s.a * (0.55 + 0.45 * Math.sin(t * 1.4 + s.tw)) * 0.8; c.fillStyle = "#eaf2ff"; c.beginPath(); c.arc(s.x * w, s.y * h * 0.62, s.r, 0, 6.283); c.fill(); }
    c.globalAlpha = 1;
    // sun glow
    var sx = w * 0.68, sy = h * 0.68;
    var sun = c.createRadialGradient(sx, sy, 4, sx, sy, Math.max(w, h) * 0.42); sun.addColorStop(0, "rgba(255,238,190,.95)"); sun.addColorStop(0.08, "rgba(255,190,110,.75)"); sun.addColorStop(0.35, "rgba(255,120,80,.22)"); sun.addColorStop(1, "rgba(255,120,80,0)");
    c.fillStyle = sun; c.fillRect(0, 0, w, h);
    c.fillStyle = "#fff3d0"; c.beginPath(); c.arc(sx, sy, Math.min(w, h) * 0.045, 0, 6.283); c.fill();
    // clouds
    for (var k = 0; k < clouds.length; k++) {
      var cl = clouds[k], cxp = ((cl.x + t * cl.sp) % 1.2 - 0.1) * w, cyp = cl.y * h, cs = cl.s * Math.min(w, h) * 0.06;
      c.fillStyle = "rgba(255,205,170,.16)";
      for (var p = 0; p < 4; p++) { c.beginPath(); c.ellipse(cxp + p * cs * 0.9, cyp + Math.sin(p * 1.7) * cs * 0.15, cs * (1.1 - p * 0.12), cs * 0.34, 0, 0, 6.283); c.fill(); }
    }
    // mountains
    function ridge(base, amp, col, seed) {
      c.fillStyle = col; c.beginPath(); c.moveTo(0, h);
      for (var x = 0; x <= w; x += 24) { var yv = base - Math.sin(x * 0.006 + seed) * amp - Math.sin(x * 0.017 + seed * 2.3) * amp * 0.45; c.lineTo(x, yv); }
      c.lineTo(w, h); c.closePath(); c.fill();
    }
    ridge(h * 0.78, h * 0.09, "#3b2f55", 1.2); ridge(h * 0.83, h * 0.06, "#262a4a", 3.4); ridge(h * 0.88, h * 0.035, "#161d36", 5.1);
    // lake
    var lake = c.createLinearGradient(0, h * 0.84, 0, h); lake.addColorStop(0, "rgba(255,160,100,.35)"); lake.addColorStop(1, "rgba(10,18,40,.9)");
    c.fillStyle = lake; c.fillRect(0, h * 0.84, w, h * 0.16);
    for (var rf = 0; rf < 8; rf++) { c.fillStyle = "rgba(255,200,140," + (0.08 + 0.05 * Math.sin(t * 1.2 + rf)) + ")"; c.fillRect(sx - 60 + rf * 14, h * 0.86 + rf * 9, 120 - rf * 10, 2); }
    // launch pad
    var px = w * 0.72, baseY = h * 0.87;
    c.fillStyle = "#1a2238"; c.beginPath(); c.moveTo(px - 150, baseY + 20); c.lineTo(px - 110, baseY - 12); c.lineTo(px + 110, baseY - 12); c.lineTo(px + 150, baseY + 20); c.closePath(); c.fill();
    c.fillStyle = "#2c3856"; c.fillRect(px - 110, baseY - 18, 220, 8);
    c.fillStyle = "rgba(255,180,84,.65)"; c.fillRect(px - 104, baseY - 12, 208, 3);
    // gantry tower
    c.strokeStyle = "rgba(170,190,225,.55)"; c.lineWidth = 3; c.beginPath(); c.moveTo(px - 92, baseY - 12); c.lineTo(px - 92, baseY - h * 0.34); c.moveTo(px - 62, baseY - 12); c.lineTo(px - 62, baseY - h * 0.34); c.stroke();
    c.lineWidth = 1.5; for (var gy2 = 0; gy2 < 7; gy2++) { var yy2 = baseY - 20 - gy2 * (h * 0.045); c.beginPath(); c.moveTo(px - 92, yy2); c.lineTo(px - 62, yy2 - h * 0.045); c.moveTo(px - 62, yy2); c.lineTo(px - 92, yy2 - h * 0.045); c.stroke(); }
    c.fillStyle = "#ff6b4a"; c.beginPath(); c.arc(px - 77, baseY - h * 0.35, 4, 0, 6.283); c.fill();
    // rocket on pad
    var pxPerM = clamp(h / 720 * 19, 10, 22);
    var bob = Math.sin(t * 1.6) * 0.6;
    c.save(); c.translate(px, baseY - 14 + bob);
    c.fillStyle = "rgba(0,0,0,.4)"; c.beginPath(); c.ellipse(0, 8, 46, 9, 0, 0, 6.283); c.fill();
    drawRocket(c, D.starterDesign(), pxPerM, {});
    c.restore();
    // vapor / smoke at base
    for (var sm = 0; sm < 12; sm++) {
      var ph = (t * 0.22 + sm / 12) % 1, sx2 = px - 30 - ph * 150 + Math.sin(sm * 2.1) * 18, sy2 = baseY - 6 - ph * 34, sr = 10 + ph * 34;
      c.fillStyle = "rgba(235,225,220," + (0.16 * (1 - ph)) + ")"; c.beginPath(); c.arc(sx2, sy2, sr, 0, 6.283); c.fill();
    }
    // cadets
    drawCadet(c, px - 150, baseY + 8, 1.0, Math.sin(t * 2.4) > 0.1);
    drawCadet(c, px + 138, baseY + 10, 0.9, Math.sin(t * 1.9 + 1) > 0.5);
    // foreground haze
    var fg = c.createLinearGradient(0, h * 0.86, 0, h); fg.addColorStop(0, "rgba(6,10,22,0)"); fg.addColorStop(1, "rgba(6,10,22,.85)"); c.fillStyle = fg; c.fillRect(0, h * 0.86, w, h * 0.14);
  }

  /* ------------------------------------------------------------ contracts */
  function activeContractIndex() {
    for (var i = 0; i < D.CONTRACTS.length; i++) if (state.completed.indexOf(D.CONTRACTS[i].id) === -1) return i;
    return -1;
  }
  function checkContracts(landedEvent, dt) {
    var newly = [];
    if (!sim) return newly;
    var guard = 0;
    while (guard++ < 8) {
      var idx = activeContractIndex();
      if (idx < 0) break;
      var c = D.CONTRACTS[idx], done = false;
      if (c.id === "first_flight") {
        if (landedEvent && landedEvent.on === "verdant" && sim.result === "recovered" && sim.crew > 0 && sim.maxAlt >= 5000) done = true;
      } else if (c.id === "reach_space") {
        if (sim.maxAlt >= 70000) done = true;
      } else if (c.id === "orbit_verdant") {
        if (dt > 0 && !sim.inCinderSOI) {
          var el = sim.elements("verdant");
          if (!el.escape && el.pe >= 70000 && el.apo >= 70000) sim.orbitHold += dt; else sim.orbitHold = 0;
          if (sim.orbitHold >= 4) done = true;
        } else if (sim.orbitHold >= 4) done = true;
      } else if (c.id === "cinder_flyby") {
        if (sim.inCinderSOI) done = true;
      } else if (c.id === "cinder_landing") {
        if (landedEvent && landedEvent.on === "cinder" && sim.result === "cinder_landed" && sim.crew > 0) done = true;
      }
      if (!done) break;
      state.completed.push(c.id);
      state.funds += c.reward;
      (c.unlock || []).forEach(function (u) { if (state.unlocked.indexOf(u) === -1) state.unlocked.push(u); });
      state.lastCompleted.push(c); newly.push(c);
      if (c.id === "cinder_landing") state.victory = true;
      toast("Contract complete: " + c.name + "  +" + fmtNum(c.reward) + " funds", "good");
      banner("CONTRACT COMPLETE", c.name + " · +" + fmtNum(c.reward) + " funds", 3800);
      A.sfx("fanfare");
      if (c.unlock && c.unlock.length) setTimeout(function () { A.sfx("unlock"); }, 500);
      saveGame();
    }
    return newly;
  }

  /* ------------------------------------------------------------ results and victory */
  function statRow(label, value) { return "<div><span>" + esc(label) + "</span><b>" + esc(value) + "</b></div>"; }
  function showResults(type) {
    if (!sim) return;
    state.overlay = "results"; state.resultType = type;
    hideOverlays();
    var s = sim.summary();
    var title = "Recovered", eyebrow = "FLIGHT REPORT", sub = "The crew is home and the data is in.";
    if (type === "crashed") { title = "Vehicle lost"; eyebrow = "FLIGHT REPORT · ANOMALY"; sub = "Impact at " + fmtSpeed(s.lastImpact) + ". The crew did not make it home this time. Revert to the hangar and try a lighter stack or a gentler descent."; }
    else if (type === "cinder_landed") { title = "Cinder touchdown"; eyebrow = "FLIGHT REPORT · MOON LANDING"; sub = "A crewed Kestrel pod is standing on Cinder. The flag is planted and the whole of Verdant is looking up."; }
    else if (type === "probe_landed") { title = "Probe down"; eyebrow = "FLIGHT REPORT"; sub = "The probe landed safely on Cinder, but there was no crew aboard to claim the landing contract."; }
    else if (s.maxAlt < 5000 && activeContractIndex() === 0) { sub = "The crew is home safely. Climb above 5,000 m before coming back down to complete First Flight."; }
    $("resultsEyebrow").textContent = eyebrow; $("resultsTitle").textContent = title; $("resultsSub").textContent = sub;
    var statsHtml = statRow("Max altitude", fmtDist(s.maxAlt)) + statRow("Top speed", fmtSpeed(s.maxSpeed)) + statRow("Mission time", fmtTime(s.missionTime).replace("T+ ", "")) + statRow(type === "crashed" ? "Impact speed" : "Touchdown speed", fmtSpeed(type === "crashed" ? s.lastImpact : s.lastImpact)) + statRow("Crew", String(s.crew)) + statRow("Funds", fmtNum(state.funds));
    $("resultsStats").innerHTML = statsHtml;
    var box = $("resultsContract");
    if (state.lastCompleted.length) {
      box.classList.remove("hidden");
      box.innerHTML = state.lastCompleted.map(function (c) { return "<b>Contract complete:</b> " + esc(c.name) + " <b>+" + fmtNum(c.reward) + " funds</b>" + ((c.unlock && c.unlock.length) ? " · unlocked " + c.unlock.map(function (u) { return PARTS[u].name; }).join(", ") : ""); }).join("<br>");
    } else if (type === "crashed") {
      box.classList.remove("hidden"); box.innerHTML = "<b>No reward this flight.</b> A lighter stack, a lower gravity turn, or opening the chute earlier can help.";
    } else if (type === "cinder_landed") {
      box.classList.remove("hidden"); box.innerHTML = "<b>Flag planted on Cinder.</b> The moon is yours to explore.";
    } else { box.classList.add("hidden"); box.innerHTML = ""; }
    $("resultsPrimaryBtn").textContent = type === "crashed" ? "Retry in Hangar" : "Return to Hangar";
    $("resultsSecondaryBtn").textContent = "Title";
    show("results"); A.setThrust(0, false); A.suspend(); saveGame();
  }
  function showVictory() {
    state.overlay = "victory"; hideOverlays();
    var s = sim ? sim.summary() : null;
    $("victoryStats").innerHTML = statRow("Contracts", "5 / 5") + statRow("Funds", fmtNum(state.funds)) + statRow("Flights", String(state.stats.flights)) + statRow("Best altitude", fmtDist(Math.max(state.stats.maxAlt, s ? s.maxAlt : 0))) + statRow("Cinder landing", "Flag planted") + statRow("Programme", "Complete");
    show("victory"); A.setThrust(0, false); A.suspend(); saveGame();
  }
  function renderContracts() {
    var box = $("contractsList"); box.innerHTML = "";
    var active = activeContractIndex();
    D.CONTRACTS.forEach(function (c, i) {
      var done = state.completed.indexOf(c.id) !== -1, isActive = i === active;
      var row = document.createElement("div"); row.className = "contract-row" + (done ? " done" : (isActive ? " active" : ""));
      row.innerHTML = '<div class="cr-mark">' + (done ? "✓" : (isActive ? "●" : (i + 1))) + '</div><div class="cr-body"><b>' + esc(c.name) + '</b><span>' + esc(c.goal) + '</span>' + ((isActive || done) ? '<small>' + esc(c.detail) + '</small>' : '') + '</div><div class="cr-reward">' + (done ? "PAID " : "+") + fmtNum(c.reward) + ' ◈</div>';
      box.appendChild(row);
    });
  }

  /* ------------------------------------------------------------ flight update */
  function spawnSmoke(x, y, vx, vy, size, color, life) {
    if (particles.length > 240) particles.shift();
    particles.push({ x: x, y: y, vx: vx, vy: vy, size: size, color: color || "235,230,225", life: life || 1.2, max: life || 1.2, kind: "smoke" });
  }
  function spawnSpark(x, y, vx, vy, color, life) {
    if (particles.length > 240) particles.shift();
    particles.push({ x: x, y: y, vx: vx, vy: vy, size: 2 + Math.random() * 2, color: color || "255,196,107", life: life || 0.6, max: life || 0.6, kind: "spark" });
  }
  function spawnExplosion(x, y) {
    for (var i = 0; i < 70; i++) {
      var a = Math.random() * 6.283, sp = 40 + Math.random() * 260;
      if (particles.length > 250) particles.shift();
      particles.push({ x: x, y: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 40, size: 2 + Math.random() * 5, color: i % 3 === 0 ? "255,107,74" : (i % 3 === 1 ? "255,196,107" : "235,230,225"), life: 0.6 + Math.random() * 1.1, max: 1.7, kind: i % 4 === 0 ? "smoke" : "spark" });
    }
  }
  function updateParticles(dt) {
    for (var i = particles.length - 1; i >= 0; i--) {
      var p = particles[i]; p.life -= dt;
      if (p.life <= 0) { particles.splice(i, 1); continue; }
      p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.kind === "smoke") { p.vx *= (1 - 0.7 * dt); p.vy = p.vy * (1 - 0.5 * dt) - 8 * dt; p.size += 18 * dt; }
      else { p.vy += 120 * dt; p.vx *= (1 - 0.4 * dt); }
    }
  }
  function updateFlight(dt) {
    if (!sim) return;
    if (state.overlay) { updateParticles(dt * 0.2); return; }
    // continuous throttle
    var up = keys.KeyW || keys.ShiftLeft || keys.ShiftRight, down = keys.KeyS || keys.ControlLeft || keys.ControlRight;
    if (up) sim.throttle = clamp(sim.throttle + 0.6 * dt, 0, 1);
    if (down) sim.throttle = clamp(sim.throttle - 0.6 * dt, 0, 1);
    var left = keys.KeyA || keys.ArrowLeft || keys.KeyQ || touch.left;
    var right = keys.KeyD || keys.ArrowRight || keys.KeyE || touch.right;
    sim.rotInput = (right ? 1 : 0) - (left ? 1 : 0);
    sim.advance(dt);
    // events
    var evs = sim.events; sim.events = [];
    for (var i = 0; i < evs.length; i++) {
      var ev = evs[i];
      if (ev.type === "liftoff") { banner("LIFTOFF", "The clamps are away. Hold the climb, then cut throttle and let the chute bring you home.", 2600); A.sfx("launch"); }
      else if (ev.type === "stage") { A.sfx("stage"); toast("Stage separated. Next engine lit.", "good"); for (var k = 0; k < 12; k++) spawnSpark(W * 0.5 + (Math.random() - 0.5) * 60, H * 0.56 + 20, (Math.random() - 0.5) * 180, 40 + Math.random() * 120, "255,196,107", 0.7); }
      else if (ev.type === "boosterDrop") { A.sfx("stage"); toast("Alder boosters away.", "good"); for (var k2 = 0; k2 < 10; k2++) spawnSpark(W * 0.5 + (Math.random() - 0.5) * 90, H * 0.56 + 10, (Math.random() - 0.5) * 220, 30 + Math.random() * 100, "255,180,84", 0.7); }
      else if (ev.type === "chute") { A.sfx("chute"); toast("Canopy Chute deployed. Hold steady for a soft landing.", "good"); }
      else if (ev.type === "landed") { handleLanding(ev); return; }
      else if (ev.type === "crashed") { handleLanding(ev); return; }
    }
    if (sim.active) {
      checkContracts(null, dt);
      if (sim.active) {
        var sceneName = (sim.inCinderSOI || sim.altitude() > 70000) ? "space" : "flight";
        if (sceneName !== state.flightScene) { state.flightScene = sceneName; A.setScene(sceneName); }
        var info = sim.engineInfo();
        A.setThrust(sim.throttle, sim.active && info.thrust > 0 && sim.remainingFuel() > 0.0001);
        // engine smoke / sparks
        if (sim.throttle > 0.05 && info.thrust > 0 && sim.remainingFuel() > 0.0001) {
          var alt = sim.altitude();
          if (alt < 6000 && Math.random() < 0.55) spawnSmoke(W * 0.5 + (Math.random() - 0.5) * 26, H * 0.56 + 46, (Math.random() - 0.5) * 90, 60 + Math.random() * 90, 8 + Math.random() * 10, "238,232,226", 0.9 + Math.random() * 0.6);
          else if (Math.random() < 0.35) spawnSpark(W * 0.5 + (Math.random() - 0.5) * 14, H * 0.56 + 44, (Math.random() - 0.5) * 50, 80 + Math.random() * 80, "255,196,107", 0.35);
        }
      }
    }
    updateParticles(dt);
    state.hudAcc += dt;
    if (state.hudAcc > 0.08) { state.hudAcc = 0; refreshHUD(); }
  }
  function handleLanding(ev) {
    if (ev.type === "crashed") {
      spawnExplosion(W * 0.5, H * 0.58);
      A.sfx("boom"); A.setThrust(0, false);
      state.lastCompleted = [];
      showResults("crashed");
      return;
    }
    var newly = checkContracts(ev, 0);
    A.setThrust(0, false);
    if (state.victory) { showVictory(); return; }
    var type = ev.on === "cinder" ? (ev.uncrewed ? "probe_landed" : "cinder_landed") : "recovered";
    showResults(type);
  }

  /* ------------------------------------------------------------ HUD */
  function refreshHUD() {
    if (!sim) return;
    var s = sim.summary();
    var showAlt = s.inCinderSOI ? s.relAlt : s.alt;
    var showSpeed = s.inCinderSOI ? s.relSpeed : s.speed;
    var showVs = s.vs;
    if (s.inCinderSOI) { var relHud = sim.relativeToMoon(); showVs = (relHud.vx * relHud.x + relHud.vy * relHud.y) / (relHud.dist || 1); }
    setText("tAlt", fmtDist(showAlt));
    setText("tSpeed", fmtSpeed(showSpeed));
    setText("tVs", (showVs >= 0 ? "+" : "") + Math.round(showVs) + " m/s");
    setText("tApo", s.escape ? "ESCAPE" : (s.apo > 1000 ? fmtDist(s.apo) : "—"));
    setText("tPe", s.pe > 0 ? fmtDist(s.pe) : "—");
    setText("tG", s.gForce.toFixed(1) + " g");
    setText("tTime", fmtTime(s.missionTime));
    setText("tBody", s.inCinderSOI ? (s.relAlt < 500 ? "CINDER SURFACE" : "CINDER SPHERE OF INFLUENCE") : (s.alt > 70000 ? "VERDANT ORBIT · SPACE" : "VERDANT AIRSPACE"));
    setText("tStage", "STAGE " + (s.stageIndex + 1) + " / " + s.stageCount);
    setText("tSas", s.sasOn ? "SAS ON" : "SAS OFF");
    var coreF = s.stageFuelMax[s.stageIndex] > 0 ? s.stageFuel[s.stageIndex] / s.stageFuelMax[s.stageIndex] : 0;
    var bAlive = 0, bF = 0, bMax = 0;
    s.boosters.forEach(function (b) { if (b.alive) { bAlive++; bF += b.fuel; bMax += b.fuelMax; } });
    var fuelPct = bAlive > 0 ? ((coreF * (s.stageFuelMax[s.stageIndex] || 0) + bF) / ((s.stageFuelMax[s.stageIndex] || 0) + bMax)) * 100 : coreF * 100;
    if (!isFinite(fuelPct)) fuelPct = 0;
    fuelPct = clamp(fuelPct, 0, 100);
    setText("tFuel", Math.round(fuelPct) + "%");
    var ff = $("fuelFill"); if (ff) ff.style.width = fuelPct + "%";
    setText("tThrottle", Math.round(s.throttle * 100) + "%");
    var tf = $("throttleFill"); if (tf) tf.style.width = Math.round(s.throttle * 100) + "%";
    setText("tDv", fmtDist(s.dvRemaining) + "/s");
    setText("tWarp", s.warp + "×");
    setCls("btnSas", "on", s.sasOn);
    setCls("btnChute", "on", s.chuteDeployed);
    setCls("btnAssist", "on", s.landingAssist);
    setCls("btnMap", "on", state.mapView);
    var idx = activeContractIndex();
    if (idx >= 0) {
      var c = D.CONTRACTS[idx];
      setText("hudContractName", c.name);
      setText("hudContractGoal", c.goal);
    } else { setText("hudContractName", "Programme complete"); setText("hudContractGoal", "Free flight. The sky is yours."); }
    var slider = $("tfThrottle"); if (slider && document.activeElement !== slider) slider.value = Math.round(s.throttle * 100);
  }
  function updateTouchUI() {
    var tf = $("touchFlight");
    if (!tf) return;
    tf.classList.toggle("hidden", !(state.touchMode && state.screen === "flight"));
  }
  function toggleMap() { if (!sim || state.overlay) return; state.mapView = !state.mapView; A.sfx("beep"); refreshHUD(); }
  function toggleSas() { if (!sim || state.overlay) return; sim.sasOn = !sim.sasOn; A.sfx("beep"); toast(sim.sasOn ? "SAS on — holding prograde." : "SAS off — manual attitude control.", ""); refreshHUD(); }
  function stageNow() { if (!sim || state.overlay || !sim.active) return; var ok = sim.nextStage(); if (!ok) toast("No more stages to fire.", "warn"); refreshHUD(); }
  function chuteNow() {
    if (!sim || state.overlay || !sim.active) return;
    if (sim.chuteDeployed) { toast("The Canopy Chute is already open.", ""); return; }
    if (!sim.hasChute) { toast("This rocket has no Canopy Chute.", "warn"); A.sfx("deny"); return; }
    if (sim.deployChute(true)) { A.sfx("chute"); toast("Canopy Chute deployed.", "good"); }
    else { toast("Chute can open below 3 km and under 900 m/s.", "warn"); A.sfx("deny"); }
    refreshHUD();
  }
  function toggleAssist() {
    if (!sim || state.overlay) return;
    if (!sim.inCinderSOI) { toast("Landing Assist only works near Cinder.", "warn"); A.sfx("deny"); return; }
    sim.landingAssist = !sim.landingAssist;
    if (sim.landingAssist) { sim.throttle = 0; sim.warp = 1; toast("Landing Assist on. It holds a gentle descent and uses real fuel.", "good"); }
    else toast("Landing Assist off.", "");
    A.sfx("beep"); refreshHUD();
  }
  function warp(dir) {
    if (!sim || state.overlay) return;
    var before = sim.warp; var w = sim.cycleWarp(dir);
    if (dir > 0 && w === before && w === 1 && !sim.canWarp()) toast("Time warp needs a coasting rocket in space.", "warn");
    A.sfx("warp"); refreshHUD();
  }
  function setThrottle(v) { if (!sim || state.overlay) return; sim.throttle = clamp(v, 0, 1); refreshHUD(); }

  /* ------------------------------------------------------------ flight rendering */
  function lerpColor(a, b, t) { return [Math.round(lerp(a[0], b[0], t)), Math.round(lerp(a[1], b[1], t)), Math.round(lerp(a[2], b[2], t))]; }
  function rgb(c, a) { return "rgba(" + c[0] + "," + c[1] + "," + c[2] + "," + (a == null ? 1 : a) + ")"; }
  function drawStars(c, w, h, alpha, t) {
    if (alpha <= 0.01) return;
    for (var i = 0; i < stars.length; i++) { var s = stars[i]; c.globalAlpha = alpha * s.a * (0.65 + 0.35 * Math.sin(t * 1.3 + s.tw)); c.fillStyle = "#eaf2ff"; c.beginPath(); c.arc(s.x * w, s.y * h, s.r, 0, 6.283); c.fill(); }
    c.globalAlpha = 1;
  }
  function visualDesign(sim) {
    var stack = [], i;
    for (i = sim.stages.length - 1; i >= sim.stageIndex; i--) {
      for (var k = 0; k < sim.stages[i].parts.length; k++) stack.push({ uid: sim.stages[i].parts[k].uid, id: sim.stages[i].parts[k].id });
    }
    var boostersAlive = sim.boosters.some(function (b) { return b.alive; });
    var radials = [];
    for (i = 0; i < sim.design.radials.length; i++) {
      var r = sim.design.radials[i];
      if (r.id === "fin" || (r.id === "alder" && boostersAlive)) radials.push({ uid: r.uid, id: r.id, anchor: Math.max(0, stack.length - 1) });
    }
    return { stack: stack, radials: radials };
  }
  function rocketScaleFor(alt, cinder) {
    var z = cinder ? clamp(2.6 * Math.exp(-alt / 5000), 0.02, 2.6) : clamp(10 * Math.exp(-alt / 22000), 0.004, 10);
    var base = cinder ? clamp(0.45 + 0.55 * Math.min(1, z / 2.6), 0.45, 1.0) : clamp(0.42 + 0.58 * Math.min(1, z / 10), 0.42, 1.0);
    return base * clamp(Math.min(W, H) / 720, 0.72, 1.15);
  }
  function drawFlame(c, pxPerM, throttle, t, active) {
    if (!active || throttle <= 0.02) return;
    var len = (1.2 + throttle * 2.6) * pxPerM * (0.9 + 0.12 * Math.sin(t * 42) + 0.06 * Math.sin(t * 71));
    var w = 0.55 * pxPerM * (0.8 + throttle * 0.5);
    var g = c.createLinearGradient(0, 0, 0, len); g.addColorStop(0, "rgba(255,255,235,.95)"); g.addColorStop(0.22, "rgba(255,214,120,.95)"); g.addColorStop(0.6, "rgba(255,120,60,.75)"); g.addColorStop(1, "rgba(255,70,40,0)");
    c.save(); c.globalCompositeOperation = "lighter";
    c.fillStyle = g; c.beginPath(); c.moveTo(-w * 0.55, 0); c.quadraticCurveTo(-w * 0.9, len * 0.45, 0, len); c.quadraticCurveTo(w * 0.9, len * 0.45, w * 0.55, 0); c.closePath(); c.fill();
    c.fillStyle = "rgba(190,240,255,.85)"; c.beginPath(); c.moveTo(-w * 0.22, 0); c.quadraticCurveTo(-w * 0.3, len * 0.3, 0, len * 0.62); c.quadraticCurveTo(w * 0.3, len * 0.3, w * 0.22, 0); c.closePath(); c.fill();
    var glow = c.createRadialGradient(0, len * 0.15, 1, 0, len * 0.15, len * 1.1); glow.addColorStop(0, "rgba(255,190,110,.5)"); glow.addColorStop(1, "rgba(255,120,60,0)");
    c.fillStyle = glow; c.beginPath(); c.arc(0, len * 0.15, len * 1.1, 0, 6.283); c.fill();
    c.restore();
  }
  function drawChute(c, cx, cy, rocketH, s, t) {
    if (!s.chuteDeployed) return;
    var open = clamp(s.chuteOpen, 0, 1), cw = (34 + 42 * open) * clamp(Math.min(W, H) / 720, 0.8, 1.2), ch = (16 + 26 * open) * clamp(Math.min(W, H) / 720, 0.8, 1.2);
    var topY = cy - rocketH - 22 - 46 * open;
    c.save();
    c.strokeStyle = "rgba(240,235,220,.75)"; c.lineWidth = 1.6;
    for (var i = -2; i <= 2; i++) { c.beginPath(); c.moveTo(cx + i * 4, cy - rocketH + 2); c.lineTo(cx + i * cw * 0.2, topY + ch * 0.55); c.stroke(); }
    var g = c.createLinearGradient(cx - cw, topY, cx + cw, topY + ch); g.addColorStop(0, "#ffd28a"); g.addColorStop(0.45, "#ffb454"); g.addColorStop(0.7, "#ff6b4a"); g.addColorStop(1, "#f4f1e6");
    c.fillStyle = g; c.strokeStyle = "rgba(28,16,8,.55)"; c.lineWidth = 2;
    c.beginPath(); c.moveTo(cx - cw, topY + ch * 0.7); c.quadraticCurveTo(cx - cw * 0.8, topY - ch * 0.35, cx, topY - ch * 0.25); c.quadraticCurveTo(cx + cw * 0.8, topY - ch * 0.35, cx + cw, topY + ch * 0.7);
    for (var k = 2; k >= -2; k--) { c.quadraticCurveTo(cx + k * cw * 0.3 + cw * 0.1, topY + ch * 0.45, cx + k * cw * 0.33, topY + ch * 0.72); }
    c.closePath(); c.fill(); c.stroke();
    c.strokeStyle = "rgba(255,255,255,.35)"; c.lineWidth = 1.5; c.beginPath(); c.moveTo(cx - cw * 0.55, topY + ch * 0.2); c.quadraticCurveTo(cx, topY - ch * 0.2, cx + cw * 0.55, topY + ch * 0.2); c.stroke();
    c.restore();
  }
  function drawRocketAt(c, cx, cy, s, t) {
    var cinder = s.inCinderSOI;
    var rs = rocketScaleFor(cinder ? s.relAlt : s.alt, cinder);
    var pxPerM = 21 * rs;
    var vd = visualDesign(sim);
    var hM = 0; vd.stack.forEach(function (q) { var p = PARTS[q.id]; if (p) hM += p.h; });
    var rocketH = hM * pxPerM;
    c.save(); c.translate(cx, cy); c.rotate(s.angle);
    var info = sim.engineInfo();
    var burning = s.active && s.throttle > 0.02 && info.thrust > 0 && s.fuelRemaining > 0.0001;
    if (burning) drawFlame(c, pxPerM, s.throttle, t, true);
    drawRocket(c, vd, pxPerM, {});
    c.restore();
    drawChute(c, cx, cy, rocketH, s, t);
  }
  function drawPad(c, cx, groundY, scale, t) {
    c.save(); c.translate(cx, groundY); c.scale(scale, scale);
    // ground
    var gg = c.createLinearGradient(0, 0, 0, 260); gg.addColorStop(0, "#26324c"); gg.addColorStop(1, "#0b1020"); c.fillStyle = gg; c.fillRect(-W, 0, W * 2, 600);
    c.fillStyle = "#1a2238"; c.beginPath(); c.moveTo(-170, 0); c.lineTo(-120, -16); c.lineTo(120, -16); c.lineTo(170, 0); c.closePath(); c.fill();
    c.fillStyle = "#2c3856"; c.fillRect(-120, -22, 240, 8); c.fillStyle = "rgba(255,180,84,.7)"; c.fillRect(-112, -16, 224, 3);
    // tower
    c.strokeStyle = "rgba(170,190,225,.6)"; c.lineWidth = 3; c.beginPath(); c.moveTo(-98, -16); c.lineTo(-98, -230); c.moveTo(-68, -16); c.lineTo(-68, -230); c.stroke();
    c.lineWidth = 1.5; for (var i = 0; i < 8; i++) { var y = -24 - i * 25; c.beginPath(); c.moveTo(-98, y); c.lineTo(-68, y - 25); c.moveTo(-68, y); c.lineTo(-98, y - 25); c.stroke(); }
    c.fillStyle = "#ff6b4a"; c.beginPath(); c.arc(-83, -236, 4, 0, 6.283); c.fill();
    // floodlights
    c.fillStyle = "rgba(255,220,150,.9)"; c.beginPath(); c.arc(120, -34, 4, 0, 6.283); c.fill(); c.beginPath(); c.arc(-130, -34, 4, 0, 6.283); c.fill();
    // cadets
    drawCadet(c, -140, 2, 0.85, Math.sin(t * 2.2) > 0.2); drawCadet(c, 140, 4, 0.8, Math.sin(t * 1.8 + 1) > 0.4);
    c.restore();
  }
  function drawVerdant(c, w, h, s, t) {
    var alt = s.alt, cy = h * 0.56, cx = w * 0.5;
    var tAlt = clamp(alt / 70000, 0, 1);
    var top = lerpColor([20, 62, 128], [2, 4, 12], tAlt), bot = lerpColor([255, 204, 150], [3, 6, 16], tAlt);
    var sky = c.createLinearGradient(0, 0, 0, h); sky.addColorStop(0, rgb(top)); sky.addColorStop(0.62, rgb(lerpColor(top, bot, 0.55))); sky.addColorStop(1, rgb(bot));
    c.fillStyle = sky; c.fillRect(0, 0, w, h);
    drawStars(c, w, h, clamp((alt - 8000) / 50000, 0, 1) * 0.95, t);
    // sun
    var sx = w * 0.78, sy = h * 0.2;
    var sun = c.createRadialGradient(sx, sy, 2, sx, sy, Math.max(w, h) * 0.34); sun.addColorStop(0, "rgba(255,245,210,.95)"); sun.addColorStop(0.08, "rgba(255,205,140,.6)"); sun.addColorStop(0.35, "rgba(255,160,100,.16)"); sun.addColorStop(1, "rgba(255,160,100,0)");
    c.fillStyle = sun; c.fillRect(0, 0, w, h); c.fillStyle = "#fff6dc"; c.beginPath(); c.arc(sx, sy, Math.max(10, Math.min(w, h) * 0.03), 0, 6.283); c.fill();
    // cloud layers
    var bgZoom = clamp(10 * Math.exp(-alt / 22000), 0.004, 10);
    var layers = [420, 900, 1700, 3000, 4800, 7200, 10500, 14500];
    for (var li = 0; li < layers.length; li++) {
      var la = layers[li], sy2 = cy + (alt - la) * bgZoom;
      if (sy2 < -120 || sy2 > h + 120) continue;
      var fade = clamp(1 - Math.abs(alt - la) / 900, 0.25, 1);
      for (var k = 0; k < 5; k++) {
        var px = ((k * 0.27 + li * 0.13 + t * 0.004) % 1.2 - 0.1) * w, sc = (0.7 + ((k * 7 + li * 3) % 5) * 0.16) * Math.min(w, h) * 0.055;
        c.fillStyle = "rgba(255,245,235," + (0.22 * fade) + ")";
        for (var p = 0; p < 4; p++) { c.beginPath(); c.ellipse(px + p * sc * 0.85, sy2 + Math.sin(p * 1.7 + li) * sc * 0.12, sc * (1.05 - p * 0.12), sc * 0.3, 0, 0, 6.283); c.fill(); }
      }
    }
    // ground and pad near the launch site
    var groundY = cy + alt * bgZoom;
    if (groundY < h + 500) {
      // distant hills
      c.fillStyle = "rgba(30,48,74,.85)"; c.beginPath(); c.moveTo(0, groundY);
      for (var x = 0; x <= w; x += 30) c.lineTo(x, groundY - 30 - Math.sin(x * 0.008 + 1.2) * 26 - Math.sin(x * 0.021) * 12);
      c.lineTo(w, groundY); c.closePath(); c.fill();
      drawPad(c, cx, groundY, clamp(bgZoom / 10, 0.35, 1.2), t);
    }
    // planet horizon at high altitude
    if (alt > 25000) {
      var hz = h * 0.74 + clamp((alt - 25000) / 160000, 0, 1) * h * 0.34;
      var rv = w * 1.55, pcx = w * 0.5 - s.x * 0.00002, pcy = hz + rv;
      var pg = c.createRadialGradient(pcx - rv * 0.2, pcy - rv * 0.9, rv * 0.2, pcx, pcy, rv); pg.addColorStop(0, "#4aa6c9"); pg.addColorStop(0.55, "#1e5f8f"); pg.addColorStop(1, "#0a1c3a");
      c.save(); c.beginPath(); c.arc(pcx, pcy, rv, 0, 6.283); c.fillStyle = pg; c.fill();
      c.strokeStyle = "rgba(120,220,255,.55)"; c.lineWidth = 5; c.beginPath(); c.arc(pcx, pcy, rv + 2, Math.PI * 1.15, Math.PI * 1.85); c.stroke();
      c.strokeStyle = "rgba(120,220,255,.18)"; c.lineWidth = 16; c.beginPath(); c.arc(pcx, pcy, rv + 9, Math.PI * 1.15, Math.PI * 1.85); c.stroke(); c.restore();
    }
    // rocket
    drawRocketAt(c, cx, cy, s, t);
  }
  function drawCinder(c, w, h, s, t) {
    var cy = h * 0.56, cx = w * 0.5, relAlt = s.relAlt;
    var sky = c.createLinearGradient(0, 0, 0, h); sky.addColorStop(0, "#050716"); sky.addColorStop(0.6, "#10122e"); sky.addColorStop(1, "#1c1a36");
    c.fillStyle = sky; c.fillRect(0, 0, w, h);
    drawStars(c, w, h, 1, t);
    // distant Verdant
    var vx = w * 0.36, vy = h * 0.24, vr = Math.max(18, Math.min(w, h) * 0.045);
    var vg = c.createRadialGradient(vx - vr * 0.3, vy - vr * 0.3, 1, vx, vy, vr); vg.addColorStop(0, "#bff4ff"); vg.addColorStop(0.45, "#3f9ed0"); vg.addColorStop(1, "#123a6e");
    var vglow = c.createRadialGradient(vx, vy, vr * 0.8, vx, vy, vr * 2.6); vglow.addColorStop(0, "rgba(95,200,255,.35)"); vglow.addColorStop(1, "rgba(95,200,255,0)");
    c.fillStyle = vglow; c.beginPath(); c.arc(vx, vy, vr * 2.6, 0, 6.283); c.fill(); c.fillStyle = vg; c.beginPath(); c.arc(vx, vy, vr, 0, 6.283); c.fill();
    c.fillStyle = "rgba(110,231,168,.35)"; c.beginPath(); c.ellipse(vx - vr * 0.25, vy + vr * 0.1, vr * 0.35, vr * 0.2, 0.4, 0, 6.283); c.fill(); c.beginPath(); c.ellipse(vx + vr * 0.3, vy - vr * 0.25, vr * 0.28, vr * 0.16, -0.3, 0, 6.283); c.fill();
    c.fillStyle = "rgba(230,240,255,.75)"; c.font = "700 10px ui-monospace,monospace"; c.textAlign = "center"; c.fillText("VERDANT", vx, vy + vr + 16);
    // Cinder surface
    var bgZoom = clamp(2.6 * Math.exp(-relAlt / 5000), 0.02, 2.6);
    var surfaceY = cy + relAlt * bgZoom;
    if (surfaceY < h + 600) {
      var sg = c.createLinearGradient(0, surfaceY, 0, h); sg.addColorStop(0, "#8a84a6"); sg.addColorStop(0.25, "#5e5a7c"); sg.addColorStop(1, "#1c1a30");
      c.fillStyle = sg; c.beginPath(); c.moveTo(0, surfaceY + 18);
      for (var x = 0; x <= w; x += 40) c.lineTo(x, surfaceY + Math.sin(x * 0.012 + 0.6) * 10 + Math.sin(x * 0.031) * 4);
      c.lineTo(w, h); c.lineTo(0, h); c.closePath(); c.fill();
      c.strokeStyle = "rgba(210,205,240,.35)"; c.lineWidth = 2; c.beginPath(); c.moveTo(0, surfaceY + 18); for (var x2 = 0; x2 <= w; x2 += 40) c.lineTo(x2, surfaceY + Math.sin(x2 * 0.012 + 0.6) * 10 + Math.sin(x2 * 0.031) * 4); c.stroke();
      // craters
      for (var k = 0; k < 9; k++) {
        var crx = ((k * 0.37 + 0.11) % 1) * w, cry = surfaceY + 42 + ((k * 53) % 140), crr = 16 + (k % 4) * 9;
        if (cry > h + 20) continue;
        c.fillStyle = "rgba(28,26,52,.5)"; c.beginPath(); c.ellipse(crx, cry, crr, crr * 0.32, 0, 0, 6.283); c.fill();
        c.strokeStyle = "rgba(220,214,245,.22)"; c.lineWidth = 2; c.beginPath(); c.ellipse(crx, cry - 2, crr, crr * 0.32, 0, Math.PI, 2 * Math.PI); c.stroke();
      }
      if (s.landed && s.landedOn === "cinder") {
        var fx = cx + 86, fy = cy + 4;
        c.strokeStyle = "#e8e4f2"; c.lineWidth = 3; c.beginPath(); c.moveTo(fx, fy); c.lineTo(fx, fy - 74); c.stroke();
        c.fillStyle = "#ffb454"; c.beginPath(); c.moveTo(fx, fy - 74); c.lineTo(fx + 46, fy - 62); c.lineTo(fx, fy - 48); c.closePath(); c.fill();
        c.fillStyle = "#1c2742"; c.beginPath(); c.arc(fx + 16, fy - 61, 5, 0, 6.283); c.fill(); c.fillStyle = "#5fe3f0"; c.beginPath(); c.arc(fx + 16, fy - 61, 2.2, 0, 6.283); c.fill();
      }
    } else {
      var hz = h * 0.82 + clamp(relAlt / 60000, 0, 1) * h * 0.24;
      var rv2 = w * 1.25, mcx = w * 0.5, mcy = hz + rv2;
      var mg = c.createRadialGradient(mcx - rv2 * 0.2, mcy - rv2 * 0.95, rv2 * 0.1, mcx, mcy, rv2); mg.addColorStop(0, "#9a94b8"); mg.addColorStop(0.5, "#5e5a7c"); mg.addColorStop(1, "#1c1a30");
      c.fillStyle = mg; c.beginPath(); c.arc(mcx, mcy, rv2, 0, 6.283); c.fill();
    }
    drawRocketAt(c, cx, cy, s, t);
  }
  function drawParticles(c) {
    for (var i = 0; i < particles.length; i++) {
      var p = particles[i], a = clamp(p.life / p.max, 0, 1);
      if (p.kind === "smoke") { c.fillStyle = "rgba(" + p.color + "," + (a * 0.32) + ")"; c.beginPath(); c.arc(p.x, p.y, p.size, 0, 6.283); c.fill(); }
      else { c.fillStyle = "rgba(" + p.color + "," + a + ")"; c.beginPath(); c.arc(p.x, p.y, p.size * (0.5 + a * 0.5), 0, 6.283); c.fill(); }
    }
  }
  function drawWorldFlight() {
    if (!sim) return;
    var s = sim.summary(), c = ctx, w = W, h = H;
    c.setTransform(DPR, 0, 0, DPR, 0, 0);
    if (s.inCinderSOI) drawCinder(c, w, h, s, time); else drawVerdant(c, w, h, s, time);
    drawParticles(c);
  }

  /* ------------------------------------------------------------ orbit map */
  function predictPath(s) {
    var pts = [], i, dt = 35;
    if (s.inCinderSOI) {
      var rel = sim.relativeToMoon();
      var rx = rel.x, ry = rel.y, vx = rel.vx, vy = rel.vy, mx = rel.mx, my = rel.my;
      for (i = 0; i < 170; i++) {
        var d = Math.sqrt(rx * rx + ry * ry) || 1;
        if (d < C.MOON_R) break;
        var a = -C.MOON_MU / (d * d * d);
        vx += rx * a * dt; vy += ry * a * dt; rx += vx * dt; ry += vy * dt;
        pts.push({ x: mx + rx, y: my + ry });
      }
    } else {
      var x = sim.x, y = sim.y, vx2 = sim.vx, vy2 = sim.vy;
      for (i = 0; i < 190; i++) {
        var r = Math.sqrt(x * x + y * y) || 1;
        if (r < C.R) break;
        var a2 = -C.MU / (r * r * r);
        vx2 += x * a2 * dt; vy2 += y * a2 * dt; x += vx2 * dt; y += vy2 * dt;
        pts.push({ x: x, y: y });
      }
    }
    return pts;
  }
  function drawMap() {
    if (!sim) return;
    var c = ctx, w = W, h = H, s = sim.summary(), t = time;
    c.setTransform(DPR, 0, 0, DPR, 0, 0);
    var bg = c.createLinearGradient(0, 0, 0, h); bg.addColorStop(0, "#040714"); bg.addColorStop(0.6, "#0a1026"); bg.addColorStop(1, "#0d1430");
    c.fillStyle = bg; c.fillRect(0, 0, w, h);
    drawStars(c, w, h, 0.9, t);
    var mcx = w * 0.5, mcy = h * 0.53, mapR = Math.min(w, h) * 0.4, scale = mapR / C.MOON_ORBIT;
    // grid rings
    c.strokeStyle = "rgba(120,160,230,.12)"; c.lineWidth = 1;
    for (var gr = 1; gr <= 4; gr++) { c.beginPath(); c.arc(mcx, mcy, mapR * gr / 4, 0, 6.283); c.stroke(); }
    c.beginPath(); c.moveTo(mcx - mapR * 1.1, mcy); c.lineTo(mcx + mapR * 1.1, mcy); c.moveTo(mcx, mcy - mapR * 1.1); c.lineTo(mcx, mcy + mapR * 1.1); c.stroke();
    // Cinder orbit
    c.strokeStyle = "rgba(255,180,84,.35)"; c.setLineDash([5, 7]); c.lineWidth = 1.5; c.beginPath(); c.arc(mcx, mcy, mapR, 0, 6.283); c.stroke(); c.setLineDash([]);
    // Verdant
    var vr = C.R * scale;
    var vg = c.createRadialGradient(mcx - vr * 0.35, mcy - vr * 0.35, 1, mcx, mcy, vr); vg.addColorStop(0, "#bff4ff"); vg.addColorStop(0.4, "#3f9ed0"); vg.addColorStop(1, "#0e2c5c");
    var glow = c.createRadialGradient(mcx, mcy, vr * 0.8, mcx, mcy, vr * 2.1); glow.addColorStop(0, "rgba(95,200,255,.35)"); glow.addColorStop(1, "rgba(95,200,255,0)");
    c.fillStyle = glow; c.beginPath(); c.arc(mcx, mcy, vr * 2.1, 0, 6.283); c.fill();
    c.fillStyle = vg; c.beginPath(); c.arc(mcx, mcy, vr, 0, 6.283); c.fill();
    c.fillStyle = "rgba(110,231,168,.4)"; c.beginPath(); c.ellipse(mcx - vr * 0.25, mcy - vr * 0.1, vr * 0.34, vr * 0.2, 0.5, 0, 6.283); c.fill(); c.beginPath(); c.ellipse(mcx + vr * 0.3, mcy + vr * 0.25, vr * 0.26, vr * 0.15, -0.4, 0, 6.283); c.fill();
    c.fillStyle = "rgba(240,246,255,.85)"; c.font = "700 11px ui-monospace,monospace"; c.textAlign = "center"; c.fillText("VERDANT", mcx, mcy + 4);
    // Cinder
    var mp = sim.moonPosition(sim.missionTime), mv = sim.moonVelocity(sim.missionTime);
    var cmx = mcx + mp.x * scale, cmy = mcy - mp.y * scale, cmr = Math.max(5, C.MOON_R * scale);
    c.strokeStyle = "rgba(180,200,255,.18)"; c.setLineDash([3, 5]); c.beginPath(); c.arc(cmx, cmy, C.MOON_SOI * scale, 0, 6.283); c.stroke(); c.setLineDash([]);
    c.fillStyle = "#c9c3e0"; c.beginPath(); c.arc(cmx, cmy, cmr, 0, 6.283); c.fill(); c.fillStyle = "rgba(70,64,100,.5)"; c.beginPath(); c.arc(cmx - cmr * 0.3, cmy - cmr * 0.2, cmr * 0.25, 0, 6.283); c.fill(); c.beginPath(); c.arc(cmx + cmr * 0.35, cmy + cmr * 0.25, cmr * 0.18, 0, 6.283); c.fill();
    c.fillStyle = "rgba(240,246,255,.8)"; c.font = "700 10px ui-monospace,monospace"; c.fillText("CINDER", cmx, cmy - cmr - 8);
    // predicted path
    var pts = predictPath(s);
    if (pts.length > 1) {
      c.strokeStyle = "rgba(95,227,240,.85)"; c.lineWidth = 2; c.beginPath();
      for (var i = 0; i < pts.length; i++) { var px = mcx + pts[i].x * scale, py = mcy - pts[i].y * scale; if (i === 0) c.moveTo(px, py); else c.lineTo(px, py); }
      c.stroke();
    }
    // Apo / Pe markers
    var body = s.inCinderSOI ? "cinder" : "verdant";
    var el = sim.elements(body);
    var centerX = s.inCinderSOI ? cmx : mcx, centerY = s.inCinderSOI ? cmy : mcy, bodyR = s.inCinderSOI ? C.MOON_R : C.R;
    if (!el.escape) {
      var rx = s.inCinderSOI ? sim.x - mp.x : sim.x, ry = s.inCinderSOI ? sim.y - mp.y : sim.y;
      if (el.e <= 0.002) {
        c.fillStyle = "#5fe3f0"; c.font = "700 10px ui-monospace,monospace"; c.textAlign = "left";
        c.fillText("CIRCULAR ORBIT · APO/PE " + fmtDist(el.apo), clamp(centerX - 90, 12, w - 230), centerY + (bodyR + el.apo) * scale + 18);
      } else {
        var ex = Math.cos(el.argPeri), ey = Math.sin(el.argPeri);
        var peR = bodyR + el.pe, apoR = bodyR + el.apo;
        var peX = centerX + ex * peR * scale, peY = centerY - ey * peR * scale;
        var apX = centerX - ex * apoR * scale, apY = centerY + ey * apoR * scale;
        function marker(x, y, label, col) {
          if (x < 10 || x > w - 10 || y < 10 || y > h - 10) return;
          c.fillStyle = col; c.beginPath(); c.moveTo(x, y - 6); c.lineTo(x + 6, y); c.lineTo(x, y + 6); c.lineTo(x - 6, y); c.closePath(); c.fill();
          var alignRight = x > w * 0.5 - 20;
          c.font = "700 10px ui-monospace,monospace"; c.textAlign = alignRight ? "right" : "left"; c.fillStyle = col; c.fillText(label, x + (alignRight ? -18 : 18), y + 4);
        }
        if (el.apo > 0) marker(apX, apY, "APO " + fmtDist(el.apo), "#ffb454");
        if (el.pe > 0) marker(peX, peY, "PE " + fmtDist(el.pe), "#5fe3f0");
      }
    }
    // rocket marker
    var rmx = mcx + sim.x * scale, rmy = mcy - sim.y * scale;
    c.save(); c.translate(rmx, rmy);
    c.strokeStyle = "rgba(255,255,255,.35)"; c.lineWidth = 1.5; c.beginPath(); c.arc(0, 0, 13 + 2 * Math.sin(t * 4), 0, 6.283); c.stroke();
    c.rotate(sim.angle); c.fillStyle = "#fff"; c.beginPath(); c.moveTo(0, -9); c.lineTo(6, 7); c.lineTo(0, 4); c.lineTo(-6, 7); c.closePath(); c.fill(); c.restore();
    // info panel
    var panelX = 16, panelY = h - 122;
    c.fillStyle = "rgba(8,14,30,.82)"; roundRect(c, panelX, panelY, 250, 104, 12); c.fill(); c.strokeStyle = "rgba(130,160,220,.25)"; c.lineWidth = 1; c.stroke();
    c.textAlign = "left"; c.fillStyle = "#5fe3f0"; c.font = "800 10px ui-monospace,monospace"; c.fillText("ORBIT MAP · PRESS M TO RETURN", panelX + 12, panelY + 18);
    c.fillStyle = "#eaf2ff"; c.font = "700 12px ui-monospace,monospace";
    c.fillText("BODY   " + (s.inCinderSOI ? "CINDER" : "VERDANT"), panelX + 12, panelY + 38);
    c.fillText("APO    " + (el.escape ? "ESCAPE" : (el.apo > 1000 ? fmtDist(el.apo) : "—")), panelX + 12, panelY + 56);
    c.fillText("PE     " + (el.pe > 0 ? fmtDist(el.pe) : "—"), panelX + 12, panelY + 74);
    c.fillText("PERIOD " + (isFinite(el.period) ? fmtTime(el.period).replace("T+ ", "") : "—"), panelX + 12, panelY + 92);
    c.textAlign = "right"; c.fillStyle = "rgba(180,200,235,.65)"; c.font = "600 10px ui-monospace,monospace"; c.fillText("Cinder orbit " + fmtDist(C.MOON_ORBIT - C.R), w - 16, h - 16);
  }
  function drawFlight() {
    if (!sim) return;
    if (state.mapView) drawMap(); else drawWorldFlight();
  }

  /* ------------------------------------------------------------ input */
  function onKeyDown(e) {
    var code = e.code;
    if (state.screen === "flight" || state.screen === "vab") {
      if (["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Tab"].indexOf(code) !== -1) e.preventDefault();
    }
    keys[code] = true;
    if (e.repeat) return;
    if (state.overlay) {
      if (code === "Escape" && (state.overlay === "how" || state.overlay === "pause" || state.overlay === "contracts")) { e.preventDefault(); closeOverlay(); }
      return;
    }
    if (state.screen === "flight") {
      if (code === "Escape") { e.preventDefault(); openOverlay("pause"); return; }
      if (code === "KeyM") { toggleMap(); return; }
      if (code === "KeyC") { openOverlay("contracts"); return; }
      if (code === "KeyT") { toggleSas(); return; }
      if (code === "KeyP") { chuteNow(); return; }
      if (code === "Space") { stageNow(); return; }
      if (code === "KeyZ") { setThrottle(1); return; }
      if (code === "KeyX") { setThrottle(0); return; }
      if (code === "Period" || code === "BracketRight") { warp(1); return; }
      if (code === "Comma" || code === "BracketLeft") { warp(-1); return; }
    } else if (state.screen === "vab") {
      if (code === "Escape") { e.preventDefault(); openOverlay("pause"); return; }
    }
  }
  function onKeyUp(e) { keys[e.code] = false; }
  function clearInputs() { keys = {}; touch.left = false; touch.right = false; }
  function bindClick(id, fn) { var el = $(id); if (el) el.addEventListener("click", function (e) { A.init(); fn(e); }); }
  function bindHold(id, on, off) {
    var el = $(id); if (!el) return;
    function down(e) { e.preventDefault(); A.init(); on(); }
    function up(e) { if (e) e.preventDefault(); off(); }
    el.addEventListener("pointerdown", down); el.addEventListener("pointerup", up); el.addEventListener("pointerleave", up); el.addEventListener("pointercancel", up);
  }
  function wireUI() {
    bindClick("titleNewBtn", newCareer);
    bindClick("titleContinueBtn", continueGame);
    bindClick("titleSandboxBtn", startSandbox);
    bindClick("titleHowBtn", function () { openOverlay("how"); });
    bindClick("titleMute", function () { A.toggleMute(); });
    bindClick("vabContractsBtn", function () { openOverlay("contracts"); });
    bindClick("vabHowBtn", function () { openOverlay("how"); });
    bindClick("vabMute", function () { A.toggleMute(); });
    bindClick("vabTitleBtn", function () { saveGame(); enterTitle(); });
    bindClick("vabUndoBtn", undoPart);
    bindClick("vabClearBtn", clearRocket);
    bindClick("vabStarterBtn", loadStarter);
    bindClick("vabLaunchBtn", launch);
    bindClick("hudContractsBtn", function () { openOverlay("contracts"); });
    bindClick("hudMapBtn", toggleMap);
    bindClick("hudMute", function () { A.toggleMute(); });
    bindClick("hudPauseBtn", function () { openOverlay("pause"); });
    bindClick("btnStage", stageNow);
    bindClick("btnSas", toggleSas);
    bindClick("btnChute", chuteNow);
    bindClick("btnAssist", toggleAssist);
    bindClick("btnWarpDown", function () { warp(-1); });
    bindClick("btnWarpUp", function () { warp(1); });
    bindClick("howClose", closeOverlay);
    bindClick("pauseResumeBtn", closeOverlay);
    bindClick("pauseHowBtn", function () { openOverlay("how"); });
    bindClick("pauseRevertBtn", function () { closeOverlay(); backToVab(); });
    bindClick("pauseQuitBtn", function () { saveGame(); closeOverlay(); enterTitle(); });
    bindClick("contractsClose", closeOverlay);
    bindClick("resultsPrimaryBtn", backToVab);
    bindClick("resultsSecondaryBtn", enterTitle);
    bindClick("victoryContinueBtn", backToVab);
    bindClick("victoryTitleBtn", enterTitle);
    // touch flight
    bindHold("tfLeft", function () { touch.left = true; }, function () { touch.left = false; });
    bindHold("tfRight", function () { touch.right = true; }, function () { touch.right = false; });
    bindClick("tfStage", stageNow);
    bindClick("tfSas", toggleSas);
    bindClick("tfChute", chuteNow);
    bindClick("tfMap", toggleMap);
    bindClick("tfDown", function () { if (sim) setThrottle(sim.throttle - 0.1); });
    bindClick("tfUp", function () { if (sim) setThrottle(sim.throttle + 0.1); });
    var slider = $("tfThrottle");
    if (slider) slider.addEventListener("input", function () { if (sim) setThrottle(Number(slider.value) / 100); });
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", clearInputs);
    window.addEventListener("resize", resize);
    window.addEventListener("pagehide", saveGame);
    document.addEventListener("visibilitychange", function () {
      if (document.hidden) {
        clearInputs();
        if (state.screen === "flight" && !state.overlay) openOverlay("pause");
      }
    });
  }

  /* ------------------------------------------------------------ debug API */
  function ensureFlightForDebug() {
    if (state.screen === "flight" && sim) return sim;
    var st = D.designStats(state.design, state.unlocked, state.sandbox);
    if (!st.valid) state.design = D.starterDesign();
    sim = new P.SLSim(state.design);
    sim.active = true; sim.throttle = 0; sim.sasOn = true; sim.autoStage = true; sim.airborne = true;
    state.screen = "flight"; state.overlay = null; state.mapView = false; state.flightScene = "space";
    hideOverlays(); hide("vab"); hide("title"); show("hud"); setBodyMode("flight"); resize(); updateTouchUI();
    A.setScene("space");
    return sim;
  }
  function teleportToOrbit(alt) {
    alt = alt == null ? 120000 : Number(alt);
    var s = ensureFlightForDebug();
    s.active = true; s.airborne = true; s.x = 0; s.y = C.R + alt; s.vx = Math.sqrt(C.MU / (C.R + alt)); s.vy = 0;
    s.angle = 0; s.omega = 0; s.throttle = 0; s.sasOn = true; s.warp = 1; s.chuteDeployed = false; s.chuteOpen = 0;
    s.landed = false; s.crashed = false; s.result = null; s.landedOn = null; s.flagPlanted = false; s.landingAssist = false;
    s.orbitHold = 0; s.missionTime = 0; s.maxAlt = Math.max(s.maxAlt, alt); s.events = []; s.inCinderSOI = false;
    s.stageIndex = 0; s.stageFuel = s.stageFuelMax.slice(); s.boosters.forEach(function (b) { b.alive = true; b.fuel = b.fuelMax; });
    particles = [];
    state.mapView = false; state.overlay = null; hideOverlays(); state.flightScene = "space"; A.setScene("space"); refreshHUD();
    return s.summary();
  }
  function teleportToCinder(alt) {
    alt = alt == null ? 30000 : Number(alt);
    var s = ensureFlightForDebug();
    var mp = s.moonPosition(s.missionTime), mv = s.moonVelocity(s.missionTime);
    s.active = true; s.airborne = true; s.landed = false; s.crashed = false; s.result = null; s.landedOn = null; s.flagPlanted = false;
    s.chuteDeployed = false; s.chuteOpen = 0; s.throttle = 0; s.sasOn = true; s.warp = 1; s.orbitHold = 0; s.events = []; s.inCinderSOI = true;
    s.maxAlt = Math.max(s.maxAlt, alt); s.x = mp.x; s.y = mp.y + C.MOON_R + alt; s.angle = 0; s.omega = 0;
    if (alt > 5000) { s.vx = mv.x + Math.sqrt(C.MOON_MU / (C.MOON_R + alt)); s.vy = mv.y; s.landingAssist = false; }
    else { s.vx = mv.x; s.vy = mv.y - 2; s.landingAssist = true; }
    particles = [];
    state.mapView = false; state.overlay = null; hideOverlays(); state.flightScene = "space"; A.setScene("space"); refreshHUD();
    return s.summary();
  }
  function landOnCinder() {
    var s = ensureFlightForDebug();
    var mp = s.moonPosition(s.missionTime), mv = s.moonVelocity(s.missionTime);
    s.active = true; s.airborne = true; s.landed = false; s.crashed = false; s.result = null; s.landedOn = null; s.flagPlanted = false;
    s.x = mp.x; s.y = mp.y + C.MOON_R + 2.5; s.vx = mv.x; s.vy = mv.y - 2; s.angle = 0; s.omega = 0;
    s.landingAssist = true; s.throttle = 0; s.warp = 1; s.inCinderSOI = true; s.events = []; s.chuteDeployed = false; s.chuteOpen = 0;
    particles = [];
    state.mapView = false; state.overlay = null; hideOverlays(); state.flightScene = "space"; A.setScene("space"); refreshHUD();
    return s.summary();
  }
  function completeActiveContract() {
    var s = ensureFlightForDebug();
    var idx = activeContractIndex(); if (idx < 0) return null;
    var c = D.CONTRACTS[idx];
    state.completed.push(c.id); state.funds += c.reward;
    (c.unlock || []).forEach(function (u) { if (state.unlocked.indexOf(u) === -1) state.unlocked.push(u); });
    state.lastCompleted.push(c); if (c.id === "cinder_landing") state.victory = true;
    toast("Contract complete: " + c.name + "  +" + fmtNum(c.reward) + " funds", "good"); A.sfx("fanfare"); saveGame(); refreshHUD();
    return c.id;
  }
  function debugState() {
    return {
      screen: state.screen, overlay: state.overlay, funds: state.funds, completed: state.completed.slice(), unlocked: state.unlocked.slice(),
      sandbox: state.sandbox, design: D.cloneDesign(state.design), stats: state.stats, victory: state.victory, mapView: state.mapView,
      activeContract: activeContractIndex(), designStats: D.designStats(state.design, state.unlocked, state.sandbox),
      flight: sim ? sim.summary() : null, orbit: sim ? sim.elements(sim.inCinderSOI ? "cinder" : "verdant") : null
    };
  }
  window.__starlift = {
    get ready() { return state.screen !== "loading"; },
    get screen() { return state.screen; },
    get overlay() { return state.overlay; },
    getState: debugState,
    newCareer: newCareer, startSandbox: startSandbox, continueGame: continueGame, enterTitle: enterTitle,
    addPart: addPart, removePart: removePart, clearRocket: clearRocket, loadStarter: loadStarter, undoPart: undoPart,
    launch: launch, getDesign: function () { return D.cloneDesign(state.design); }, getStats: function () { return D.designStats(state.design, state.unlocked, state.sandbox); },
    teleportToOrbit: teleportToOrbit, teleportToCinder: teleportToCinder, landOnCinder: landOnCinder,
    setFuel: function (i, f) { if (!sim) return false; var r = sim.setFuel(i, f); refreshHUD(); return r; },
    setThrottle: function (v) { setThrottle(v); return sim ? sim.throttle : null; },
    backToVab: backToVab, dismissResults: function () { if (state.overlay === "results" || state.overlay === "victory") backToVab(); else closeOverlay(); },
    completeActiveContract: completeActiveContract, toggleMap: toggleMap, toggleSas: toggleSas, stageNow: stageNow, chuteNow: chuteNow,
    toggleAssist: toggleAssist, warp: warp, openOverlay: openOverlay, closeOverlay: closeOverlay,
    getOrbit: function () { return sim ? sim.elements(sim.inCinderSOI ? "cinder" : "verdant") : null; }
  };

  /* ------------------------------------------------------------ main loop and init */
  function frame(t) {
    if (!lastT) lastT = t;
    var dt = Math.min(0.05, Math.max(0.001, (t - lastT) / 1000)); lastT = t; time += dt;
    if (state.screen === "title") drawTitleScene(time);
    else if (state.screen === "vab") drawVAB(time);
    else if (state.screen === "flight") { updateFlight(dt); drawFlight(); }
    requestAnimationFrame(frame);
  }
  function init() {
    resize(); wireUI(); A.updateButtons(); enterTitle();
    setTimeout(function () { var l = $("loading"); if (l) { l.classList.add("out"); setTimeout(function () { hide("loading"); }, 420); } }, 220);
    requestAnimationFrame(frame);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();
