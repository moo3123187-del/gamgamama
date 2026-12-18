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
  var flagT = 0;
  var launchCine = { t: 0, dur: 2.9, active: false };
  var milestones = {};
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
    careerIntro = null; launchCine.active = false; setCineHud(false);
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
  /* Buttons on the title play a short launch-complex intro first. The debug API
     (window.__starlift.newCareer etc.) still jumps straight to the hangar so
     automated tests skip the cinematic. */
  function newCareerWithIntro() { playCareerIntro("career", function () { newCareer(); }); }
  function startSandboxWithIntro() { playCareerIntro("sandbox", function () { startSandbox(); }); }
  function continueGameWithIntro() { playCareerIntro("resume", function () { continueGame(); }); }

  /* ------------------------------------------------------------ VAB logic */
  /* Hand-drawn part icons (inline SVG) for the catalogue and stage list. */
  var PART_ICONS = {
    pod: '<rect x="7" y="3" width="10" height="4" rx="1.4" fill="#ffb454"/><path d="M7 7h10v11a5 5 0 0 1-10 0z" fill="#f4f1e6"/><path d="M7 15h10v3a5 5 0 0 1-10 0z" fill="#2b3448"/><circle cx="12" cy="12" r="3.2" fill="#1c2742"/><circle cx="12" cy="12" r="2.2" fill="#5fe3f0"/><path d="M9 8.6h6" stroke="#ffb454" stroke-width="1.2"/><path d="M17.4 5.6v-3" stroke="#c8d4ee" stroke-width="1"/><circle cx="17.4" cy="2.2" r="1.1" fill="#ff6b4a"/>',
    probe: '<rect x="4" y="5" width="4" height="7" rx="1" fill="#1b3f7a" stroke="#8fa6cf" stroke-width=".8"/><rect x="16" y="5" width="4" height="7" rx="1" fill="#1b3f7a" stroke="#8fa6cf" stroke-width=".8"/><rect x="8.5" y="7" width="7" height="10" rx="2" fill="#c9d6e8"/><rect x="10" y="10" width="4" height="3" rx="1" fill="#1c2742"/><circle cx="11.2" cy="11.5" r=".9" fill="#5fe3f0"/><circle cx="12.8" cy="11.5" r=".9" fill="#ffb454"/><path d="M12 7V3" stroke="#c8d4ee" stroke-width="1"/><circle cx="12" cy="2.6" r="1.2" fill="#ff6b4a"/>',
    dove: '<rect x="8" y="3" width="8" height="14" rx="2.6" fill="#f4f1e6"/><path d="M8 6.6h8v1.8H8z" fill="#2fd0e0"/><path d="M8 13.6h8v1.4H8z" fill="#1c2742"/><path d="M9.6 5v10" stroke="#fff" stroke-opacity=".5" stroke-width="1"/><rect x="9" y="17" width="6" height="2.4" rx="1" fill="#98a5bd"/>',
    sparrow: '<rect x="7" y="3" width="10" height="14" rx="3" fill="#f4f1e6"/><path d="M7 6.6h10v2H7z" fill="#ffb454"/><path d="M7 13.4h10v1.6H7z" fill="#1c2742"/><text x="12" y="12.4" font-size="5" font-weight="800" text-anchor="middle" fill="#1c2742" font-family="monospace">T2</text><path d="M9 5v11" stroke="#fff" stroke-opacity=".55" stroke-width="1.2"/><rect x="8.4" y="17" width="7.2" height="2.6" rx="1" fill="#98a5bd"/>',
    albatross: '<rect x="6.6" y="2" width="10.8" height="17" rx="3.2" fill="#f4f1e6"/><path d="M6.6 6.2h10.8v1.8H6.6z" fill="#ff6b4a"/><path d="M6.6 15.2h10.8v1.6H6.6z" fill="#ff6b4a"/><path d="M6.6 18.4h10.8v.9H6.6z" fill="#1c2742"/><text x="12" y="12.6" font-size="5" font-weight="800" text-anchor="middle" fill="#1c2742" font-family="monospace">T4</text><path d="M8.8 4v13" stroke="#fff" stroke-opacity=".55" stroke-width="1.2"/>',
    pip: '<rect x="9" y="4" width="6" height="4" rx="1" fill="#2b3448"/><path d="M9 8h6l4 11H5z" fill="#b9c5da"/><path d="M9 8h6l1 3H8z" fill="#7d8aa4"/><path d="M10 10.5l-1.4 6" stroke="#fff" stroke-opacity=".45" stroke-width="1"/><ellipse cx="12" cy="19" rx="6" ry="1.8" fill="#2b3448"/><ellipse cx="12" cy="19" rx="4.4" ry="1.1" fill="#ffb454"/>',
    skipper: '<rect x="8" y="3" width="8" height="4" rx="1" fill="#2b3448"/><path d="M8 7h8l5 12H3z" fill="#c6d2e6"/><path d="M8 7h8l1.4 3.4H6.6z" fill="#7d8aa4"/><path d="M9.4 10l-2 7.6" stroke="#fff" stroke-opacity=".45" stroke-width="1.1"/><ellipse cx="12" cy="19" rx="7.6" ry="2" fill="#2b3448"/><ellipse cx="12" cy="19" rx="5.6" ry="1.2" fill="#ffb454"/>',
    heron: '<rect x="9" y="2.4" width="6" height="3.6" rx="1" fill="#2b3448"/><path d="M9.4 6h5.2l5.2 13.4H4.2z" fill="#b9c5da"/><path d="M9.4 6h5.2l1 2.8H8.4z" fill="#6d7891"/><path d="M8 7.8h8M6.6 11.2h10.8M5.4 14.8h13.2" stroke="#39425a" stroke-width=".8"/><ellipse cx="12" cy="19.4" rx="7.8" ry="1.7" fill="#2b3448"/><ellipse cx="12" cy="19.4" rx="5.8" ry="1" fill="#5fe3f0"/>',
    alder: '<path d="M10 1.4l2.6 3.4H7.4z" fill="#ffb454"/><rect x="7.4" y="4.8" width="9.2" height="12" rx="2" fill="#f4f1e6"/><path d="M7.4 7.6h9.2v1.4H7.4z" fill="#ff6b4a"/><path d="M7.4 12.4h9.2v.8H7.4z" fill="#1c2742"/><path d="M9 17.2h6l1.4 3.4H7.6z" fill="#4a5670"/><path d="M9 6v9" stroke="#fff" stroke-opacity=".5" stroke-width="1"/><path d="M4.6 7h2.8M16.6 7h2.8" stroke="#5b6478" stroke-width="1.2"/>',
    chute: '<path d="M4 15c0-6.4 3.6-10.4 8-10.4S20 8.6 20 15c-2.6.8-4.2-1-8-1s-5.4 1.8-8 1z" fill="#ffb454"/><path d="M12 4.6C10 8 10 11 12 14c2-3 2-6 0-9.4z" fill="#ff6b4a"/><path d="M4 15l4 4h8l4-4" fill="none" stroke="#8fa0bf" stroke-width="1.1"/><rect x="8.4" y="18.6" width="7.2" height="3" rx="1.2" fill="#c6d2e6"/>',
    clamp: '<rect x="4" y="9" width="16" height="6" rx="1.6" fill="#2b3448"/><rect x="4" y="10.6" width="16" height="2.8" fill="#ffb454"/><circle cx="7" cy="12" r="1" fill="#151b2c"/><circle cx="12" cy="12" r="1" fill="#151b2c"/><circle cx="17" cy="12" r="1" fill="#151b2c"/><rect x="4.6" y="7.4" width="2.4" height="2" rx=".6" fill="#ff6b4a"/><rect x="17" y="7.4" width="2.4" height="2" rx=".6" fill="#ff6b4a"/>',
    fin: '<path d="M10 2.6l1.8 6.4V18l-6 4 1.4-6.8z" fill="#ff8a4c"/><path d="M14 3l-1.4 6.4V18l5 4-1-6.8z" fill="#e8572f"/><path d="M10.4 6.6L6 16.6" stroke="#ffd0b0" stroke-opacity=".55" stroke-width="1"/>'
  };
  function partIcon(id, size) {
    var s = size || 22;
    return '<svg viewBox="0 0 24 24" width="' + s + '" height="' + s + '" aria-hidden="true" focusable="false" style="display:block">' + (PART_ICONS[id] || '<circle cx="12" cy="12" r="6" fill="#9aa9c7"/>') + '</svg>';
  }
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
    vabBump = 0.3;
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
    vabBump = 0.3;
    return true;
  }
  function removePart(uid) {
    var i, found = false;
    for (i = 0; i < state.design.stack.length; i++) if (state.design.stack[i].uid === uid) { state.design.stack.splice(i, 1); found = true; break; }
    if (!found) for (i = 0; i < state.design.radials.length; i++) if (state.design.radials[i].uid === uid) { state.design.radials.splice(i, 1); found = true; break; }
    if (!found) return false;
    vabBump = 0.26;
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
      btn.innerHTML = '<span class="part-ic">' + partIcon(id, 26) + '</span><span class="part-info"><b>' + esc(p.name) + '</b><small>' + esc(stat) + '</small></span><span class="part-cost">' + (locked ? "LOCK" : (state.sandbox ? "FREE" : "$" + fmtNum(p.cost))) + '</span>';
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
        row.innerHTML = '<span class="si-ic">' + partIcon(q.id, 16) + '</span><span class="si-name">' + esc(p.name) + '</span><span class="si-tag">' + (idx === 0 ? "TOP" : p.kind.toUpperCase()) + '</span><button class="si-x" type="button" aria-label="Remove ' + esc(p.name) + '">✕</button>';
        row.querySelector(".si-x").addEventListener("click", function () { pushUndo(); removePart(q.uid); });
        list.appendChild(row);
      });
      state.design.radials.forEach(function (q) {
        var p = PARTS[q.id]; if (!p) return;
        var row = document.createElement("div"); row.className = "stack-item radial";
        row.innerHTML = '<span class="si-ic">' + partIcon(q.id, 16) + '</span><span class="si-name">' + esc(p.name) + '</span><span class="si-tag">SIDE</span><button class="si-x" type="button" aria-label="Remove ' + esc(p.name) + '">✕</button>';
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
    launchCine.active = false; setCineHud(false); vabBump = 0.3;
    hideOverlays(); hide("title"); hide("hud"); show("vab");
    var vs = $("vab"); if (vs) { vs.classList.remove("enter"); void vs.offsetWidth; vs.classList.add("enter"); }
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
    particles = []; milestones = {}; flagT = 0;
    launchCine = { t: 0, dur: 2.9, active: true, skipped: false };
    state.screen = "flight"; state.overlay = null; state.mapView = false; state.flightScene = "flight";
    hideOverlays(); hide("vab"); hide("title"); show("hud");
    setBodyMode("flight"); resize(); updateTouchUI(); setCineHud(true);
    $("toasts").innerHTML = "";
    A.init(); A.setScene("flight"); A.sfx("ignition");
    refreshHUD();
    saveGame();
    return true;
  }
  function skipLaunchCine() { if (launchCine.active) launchCine.t = launchCine.dur; }
  function setCineHud(on) { var hud = $("hud"); if (hud) hud.classList.toggle("cine", !!on); }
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
    launchCine.active = false; setCineHud(false);
    hideOverlays(); hide("hud"); show("vab");
    state.screen = "vab"; setBodyMode("vab"); vabBump = 0.25; buildPalette(); refreshVAB(); A.setThrust(0, false); A.setScene("vab");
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
    var bob = Math.sin(time * 2.1 + x * 0.013) * 1.1;
    c.save(); c.translate(x, y); c.scale(s, s);
    /* ground shadow */
    c.fillStyle = "rgba(4,7,16,.32)"; c.beginPath(); c.ellipse(0, 1, 16, 4, 0, 0, 6.283); c.fill();
    c.translate(0, bob);
    /* legs + boots */
    c.fillStyle = "#3a2a1e"; roundRect(c, -8, -13, 6.5, 12, 2.5); c.fill(); roundRect(c, 1.5, -13, 6.5, 12, 2.5); c.fill();
    c.fillStyle = "#2a1c14"; roundRect(c, -9.5, -4.5, 9, 5, 2.2); c.fill(); roundRect(c, 0.8, -4.5, 9, 5, 2.2); c.fill();
    c.fillStyle = "#ffb454"; c.fillRect(-8, -5.4, 6.5, 1.3); c.fillRect(1.5, -5.4, 6.5, 1.3);
    /* life-support backpack */
    c.fillStyle = "#8d97ad"; roundRect(c, -15, -34, 9, 17, 3); c.fill();
    c.fillStyle = "#5fe3f0"; c.fillRect(-13, -30, 5, 2); c.fillStyle = "#ff6b4a"; c.fillRect(-13, -26, 5, 2);
    /* torso with shading */
    var tg = c.createLinearGradient(-12, 0, 12, 0); tg.addColorStop(0, "#ffc56e"); tg.addColorStop(0.45, "#f2a63c"); tg.addColorStop(1, "#bd7421");
    c.fillStyle = tg; roundRect(c, -11.5, -34, 23, 23, 8); c.fill();
    c.fillStyle = "rgba(255,255,255,.32)"; roundRect(c, -9, -32.5, 4, 16, 2); c.fill();
    c.fillStyle = "#26314c"; roundRect(c, -5.5, -27, 11, 8.5, 2.6); c.fill();
    c.fillStyle = "#5fe3f0"; c.beginPath(); c.arc(-2.4, -23, 1.5, 0, 6.283); c.fill(); c.fillStyle = "#ffb454"; c.beginPath(); c.arc(1.6, -23, 1.5, 0, 6.283); c.fill();
    c.fillStyle = "#2a1c14"; c.fillRect(-11.5, -14.5, 23, 3.2);
    c.fillStyle = "#ffcf6b"; c.fillRect(-2.4, -14.5, 4.8, 3.2);
    /* left arm holds a clipboard */
    c.strokeStyle = "#e8a23a"; c.lineWidth = 6; c.lineCap = "round";
    c.beginPath(); c.moveTo(-10.5, -29); c.quadraticCurveTo(-16.5, -24, -14.5, -16); c.stroke();
    c.fillStyle = "#f4f1e6"; c.save(); c.translate(-16.5, -15.5); c.rotate(-0.22); roundRect(c, -5.5, -8, 10, 13, 2); c.fill(); c.fillStyle = "#8fa0bf"; c.fillRect(-3.5, -5.2, 6.4, 1.2); c.fillRect(-3.5, -2.6, 6.4, 1.2); c.fillRect(-3.5, 0, 4.2, 1.2); c.restore();
    c.fillStyle = "#f2c9a0"; c.beginPath(); c.arc(-14.5, -16, 3.4, 0, 6.283); c.fill();
    /* right arm waves */
    var wv = wave ? Math.sin(time * 6.5) * 0.28 : 0;
    c.save(); c.translate(10, -29); c.rotate(wave ? (-0.5 + wv) : 0.12);
    c.strokeStyle = "#e8a23a"; c.lineWidth = 6; c.beginPath(); c.moveTo(0, 0); c.lineTo(7.5, wave ? -13 : 11); c.stroke();
    c.fillStyle = "#f4f1e6"; c.beginPath(); c.arc(8.6, wave ? -15 : 12.6, 3.5, 0, 6.283); c.fill();
    c.restore();
    /* head */
    c.fillStyle = "#f2c9a0"; c.beginPath(); c.arc(-9.5, -44.5, 4, 0, 6.283); c.fill(); c.beginPath(); c.arc(9.5, -44.5, 4, 0, 6.283); c.fill();
    var hg = c.createRadialGradient(-3, -50, 2, 0, -45, 13); hg.addColorStop(0, "#ffe1c2"); hg.addColorStop(1, "#e8b689");
    c.fillStyle = hg; c.beginPath(); c.arc(0, -45.5, 11.5, 0, 6.283); c.fill();
    /* hair tuft */
    c.fillStyle = "#5a3520"; c.beginPath(); c.moveTo(-9.5, -51); c.quadraticCurveTo(-2, -60, 5, -54.5); c.quadraticCurveTo(9.5, -55.5, 9.5, -50.5); c.quadraticCurveTo(0, -54, -9.5, -51); c.fill();
    /* goggles */
    c.fillStyle = "#1c2742"; roundRect(c, -9.5, -48.2, 19.4, 8, 3.4); c.fill();
    var blink = (Math.sin(time * 1.3 + x * 0.02) > 0.985) ? 0.35 : 1;
    var gg = c.createLinearGradient(0, -47, 0, -41); gg.addColorStop(0, "#a8f6ff"); gg.addColorStop(1, "#2b8fb0");
    c.fillStyle = gg; roundRect(c, -8, -46.8, 7.2, 5, 1.8); c.fill(); roundRect(c, 0.8, -46.8, 7.2, 5, 1.8); c.fill();
    c.fillStyle = "rgba(255,255,255,.7)"; c.beginPath(); c.arc(-5.4, -44.8, 1.1 * blink, 0, 6.283); c.fill(); c.beginPath(); c.arc(3.4, -44.8, 1.1 * blink, 0, 6.283); c.fill();
    c.fillStyle = "#ffb454"; c.fillRect(-2, -47.6, 4, 2.2);
    /* smile */
    c.strokeStyle = "#8a4b2c"; c.lineWidth = 1.5; c.beginPath(); c.arc(0, -38.6, 3.6, 0.18, Math.PI - 0.18); c.stroke();
    /* headset + antenna */
    c.strokeStyle = "#26314c"; c.lineWidth = 2.2; c.beginPath(); c.arc(10, -45.5, 3.8, -1.2, 1.2); c.stroke();
    c.strokeStyle = "#c8d4ee"; c.lineWidth = 1.2; c.beginPath(); c.moveTo(-8, -54); c.lineTo(-11, -61); c.stroke();
    c.fillStyle = Math.sin(time * 4 + x) > 0 ? "#ff6b4a" : "#7a3020"; c.beginPath(); c.arc(-11.4, -61.8, 1.7, 0, 6.283); c.fill();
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
    var outline = "rgba(7,11,24,.72)";
    var lw = Math.max(1, pxPerM * 0.1);
    function metal(x0, x1, stops) {
      var g = c.createLinearGradient(x0, 0, x1, 0);
      for (var k = 0; k < stops.length; k++) g.addColorStop(stops[k][0], stops[k][1]);
      return g;
    }
    function cream(x0, x1) { return metal(x0, x1, [[0, "#fff9ec"], [0.26, "#f7f2e4"], [0.6, "#e3ddce"], [0.84, "#bcb5a4"], [1, "#8f897a"]]); }
    function steel(x0, x1) { return metal(x0, x1, [[0, "#c6d2e6"], [0.3, "#e8eff9"], [0.56, "#98a5bd"], [0.82, "#5b6780"], [1, "#343d54"]]); }
    function dark(x0, x1) { return metal(x0, x1, [[0, "#4a5670"], [0.4, "#2b3448"], [1, "#121828"]]); }
    var stripeCol = { dove: "#2fd0e0", sparrow: "#ffb454", albatross: "#ff6b4a" };
    c.save();
    c.lineJoin = "round"; c.lineCap = "round";

    /* ---- radial parts behind the core ---- */
    for (i = 0; i < radials.length; i++) {
      var r = radials[i], rp = PARTS[r.id]; if (!rp) continue;
      var a = clamp(r.anchor == null ? stack.length - 1 : r.anchor, 0, stack.length - 1);
      var ay = botY[a], coreW = partWidth(stack[a].id) * pxPerM;
      if (r.id === "fin") {
        var fw = 1.1 * pxPerM, fh = 1.7 * pxPerM;
        for (var side = -1; side <= 1; side += 2) {
          c.save(); c.scale(side, 1);
          var fg = c.createLinearGradient(coreW / 2, ay - fh, coreW / 2 + fw, ay);
          fg.addColorStop(0, "#ff9a58"); fg.addColorStop(0.55, "#e8572f"); fg.addColorStop(1, "#8f2a1d");
          c.fillStyle = fg; c.strokeStyle = outline; c.lineWidth = lw;
          c.beginPath();
          c.moveTo(coreW / 2 - lw, ay - fh * 0.98);
          c.quadraticCurveTo(coreW / 2 + fw * 0.5, ay - fh * 0.5, coreW / 2 + fw, ay - fh * 0.06);
          c.lineTo(coreW / 2 + fw * 0.7, ay + fh * 0.18);
          c.lineTo(coreW / 2 - lw, ay + fh * 0.06);
          c.closePath(); c.fill(); c.stroke();
          c.fillStyle = "rgba(255,255,255,.32)";
          c.beginPath(); c.moveTo(coreW / 2 + lw, ay - fh * 0.86); c.lineTo(coreW / 2 + fw * 0.62, ay - fh * 0.2); c.lineTo(coreW / 2 + fw * 0.36, ay - fh * 0.14); c.lineTo(coreW / 2 + lw, ay - fh * 0.42); c.closePath(); c.fill();
          c.fillStyle = "rgba(30,18,12,.45)";
          c.beginPath(); c.arc(coreW / 2 + pxPerM * 0.16, ay - fh * 0.12, Math.max(0.8, pxPerM * 0.06), 0, 6.283); c.fill();
          c.beginPath(); c.arc(coreW / 2 + pxPerM * 0.16, ay - fh * 0.42, Math.max(0.8, pxPerM * 0.06), 0, 6.283); c.fill();
          c.restore();
        }
      } else if (r.id === "alder") {
        var bw = 1.05 * pxPerM, bh = 3.4 * pxPerM;
        for (var sd = -1; sd <= 1; sd += 2) {
          c.save();
          c.translate(sd * (coreW / 2 + bw / 2 + pxPerM * 0.16), ay);
          c.strokeStyle = "#5b6478"; c.lineWidth = Math.max(1.2, pxPerM * 0.1);
          c.beginPath(); c.moveTo(-sd * bw * 0.48, -bh * 0.82); c.lineTo(-sd * bw * 0.72, -bh * 0.74); c.stroke();
          c.beginPath(); c.moveTo(-sd * bw * 0.48, -bh * 0.2); c.lineTo(-sd * bw * 0.72, -bh * 0.26); c.stroke();
          c.fillStyle = dark(-bw * 0.4, bw * 0.4); c.strokeStyle = outline; c.lineWidth = lw;
          c.beginPath(); c.moveTo(-bw * 0.26, 0); c.lineTo(bw * 0.26, 0); c.quadraticCurveTo(bw * 0.44, pxPerM * 0.34, bw * 0.46, pxPerM * 0.62); c.lineTo(-bw * 0.46, pxPerM * 0.62); c.quadraticCurveTo(-bw * 0.44, pxPerM * 0.34, -bw * 0.26, 0); c.closePath(); c.fill(); c.stroke();
          if (opts.hot) { c.fillStyle = "rgba(255,180,90,.75)"; c.beginPath(); c.ellipse(0, pxPerM * 0.56, bw * 0.34, pxPerM * 0.1, 0, 0, 6.283); c.fill(); }
          c.fillStyle = cream(-bw / 2, bw / 2); roundRect(c, -bw / 2, -bh, bw, bh, bw * 0.2); c.fill(); c.stroke();
          c.fillStyle = "rgba(255,255,255,.5)"; roundRect(c, -bw * 0.36, -bh + bw * 0.22, bw * 0.12, bh - bw * 0.5, bw * 0.06); c.fill();
          c.fillStyle = "#ff6b4a"; c.fillRect(-bw / 2 + 1, -bh * 0.64, bw - 2, bh * 0.1);
          c.fillStyle = "#1c2742"; c.fillRect(-bw / 2 + 1, -bh * 0.42, bw - 2, bh * 0.055);
          c.fillStyle = "rgba(28,39,66,.5)"; for (var rt = 0; rt < 3; rt++) c.fillRect(-bw * 0.24, -bh * 0.34 + rt * bh * 0.08, bw * 0.48, Math.max(1, bh * 0.012));
          c.fillStyle = metal(-bw / 2, bw / 2, [[0, "#ffd694"], [0.4, "#ffb454"], [1, "#c76a2a"]]);
          c.beginPath(); c.moveTo(-bw / 2, -bh + 1); c.quadraticCurveTo(-bw * 0.3, -bh - pxPerM * 0.5, 0, -bh - pxPerM * 0.95); c.quadraticCurveTo(bw * 0.3, -bh - pxPerM * 0.5, bw / 2, -bh + 1); c.closePath(); c.fill(); c.stroke();
          c.fillStyle = "#2b3448"; c.fillRect(-sd * bw * 0.34 - bw * 0.08, -bh * 0.94, bw * 0.16, bh * 0.07);
          c.restore();
        }
      }
    }

    /* ---- stack parts, bottom to top ---- */
    for (i = stack.length - 1; i >= 0; i--) {
      var q = stack[i], pp = PARTS[q.id]; if (!pp) continue;
      var w = partWidth(q.id) * pxPerM, hh = pp.h * pxPerM, yb = botY[i], yt = topY[i];
      var hw = w / 2;
      c.save(); c.lineWidth = lw; c.strokeStyle = outline;
      if (q.id === "pod") {
        var pg = cream(-hw, hw);
        c.fillStyle = pg;
        c.beginPath();
        c.moveTo(-hw, yb - hh * 0.1);
        c.lineTo(-hw, yt + hh * 0.4);
        c.bezierCurveTo(-hw, yt + hh * 0.12, -hw * 0.56, yt, 0, yt);
        c.bezierCurveTo(hw * 0.56, yt, hw, yt + hh * 0.12, hw, yt + hh * 0.4);
        c.lineTo(hw, yb - hh * 0.1);
        c.closePath(); c.fill(); c.stroke();
        /* heat shield */
        c.fillStyle = dark(-hw, hw); roundRect(c, -hw, yb - hh * 0.17, w, hh * 0.17, pxPerM * 0.14); c.fill(); c.stroke();
        c.fillStyle = "rgba(255,120,70,.55)"; c.fillRect(-hw + 2, yb - 1.6, w - 4, Math.max(1.2, pxPerM * 0.07));
        for (var ht = 0; ht < 5; ht++) { c.fillStyle = "rgba(12,16,28,.55)"; c.fillRect(-hw + 3 + ht * (w - 6) / 5, yb - hh * 0.15, 1, hh * 0.1); }
        /* gold trim */
        c.fillStyle = "#ffb454"; c.fillRect(-hw + lw, yt + hh * 0.585, w - lw * 2, hh * 0.075);
        c.fillStyle = "rgba(255,255,255,.35)"; c.fillRect(-hw + lw, yt + hh * 0.585, w - lw * 2, hh * 0.022);
        /* hatch */
        c.strokeStyle = "rgba(40,48,70,.5)"; c.lineWidth = Math.max(1, pxPerM * 0.07);
        roundRect(c, -hw * 0.74, yt + hh * 0.7, w * 0.34, hh * 0.2, pxPerM * 0.14); c.stroke();
        c.fillStyle = "rgba(40,48,70,.4)"; c.beginPath(); c.arc(-hw * 0.6, yt + hh * 0.8, Math.max(1, pxPerM * 0.07), 0, 6.283); c.fill();
        /* RCS blocks */
        c.fillStyle = "#2b3448"; roundRect(c, -hw - pxPerM * 0.12, yt + hh * 0.46, pxPerM * 0.24, pxPerM * 0.42, 2); c.fill(); roundRect(c, hw - pxPerM * 0.12, yt + hh * 0.46, pxPerM * 0.24, pxPerM * 0.42, 2); c.fill();
        /* porthole */
        var pr = w * 0.27, pcx = 0, pcy = yt + hh * 0.4;
        var rg = c.createLinearGradient(pcx - pr, pcy - pr, pcx + pr, pcy + pr); rg.addColorStop(0, "#f2f6ff"); rg.addColorStop(0.5, "#9aa8c2"); rg.addColorStop(1, "#4c5872");
        c.fillStyle = rg; c.beginPath(); c.arc(pcx, pcy, pr + pxPerM * 0.16, 0, 6.283); c.fill();
        c.fillStyle = "#1c2742"; c.beginPath(); c.arc(pcx, pcy, pr + pxPerM * 0.09, 0, 6.283); c.fill();
        for (var pb = 0; pb < 6; pb++) { var pa = pb / 6 * 6.283 + 0.3; c.fillStyle = "#c8d4ee"; c.beginPath(); c.arc(pcx + Math.cos(pa) * (pr + pxPerM * 0.125), pcy + Math.sin(pa) * (pr + pxPerM * 0.125), Math.max(0.7, pxPerM * 0.045), 0, 6.283); c.fill(); }
        var wg = c.createRadialGradient(pcx - pr * 0.35, pcy - pr * 0.4, 1, pcx, pcy, pr * 1.1); wg.addColorStop(0, "#d9fbff"); wg.addColorStop(0.45, "#63cdec"); wg.addColorStop(1, "#1f6f92");
        c.fillStyle = wg; c.beginPath(); c.arc(pcx, pcy, pr, 0, 6.283); c.fill();
        /* cadet in the window */
        c.fillStyle = "#f2c9a0"; c.beginPath(); c.arc(pcx, pcy + pr * 0.22, pr * 0.52, 0, 6.283); c.fill();
        c.fillStyle = "#ffb454"; c.beginPath(); c.arc(pcx, pcy + pr * 0.08, pr * 0.58, Math.PI, 0); c.fill();
        c.fillStyle = "#1c2742"; roundRect(c, pcx - pr * 0.42, pcy + pr * 0.08, pr * 0.8, pr * 0.28, pr * 0.1); c.fill();
        c.fillStyle = "#5fe3f0"; c.fillRect(pcx - pr * 0.3, pcy + pr * 0.13, pr * 0.24, pr * 0.12); c.fillRect(pcx + pr * 0.04, pcy + pr * 0.13, pr * 0.24, pr * 0.12); c.fill();
        c.strokeStyle = "#8a4b2c"; c.lineWidth = Math.max(1, pr * 0.09); c.beginPath(); c.arc(pcx, pcy + pr * 0.34, pr * 0.2, 0.15, Math.PI - 0.15); c.stroke();
        c.fillStyle = "rgba(255,255,255,.42)"; c.beginPath(); c.ellipse(pcx - pr * 0.34, pcy - pr * 0.4, pr * 0.28, pr * 0.16, -0.6, 0, 6.283); c.fill();
        /* panel seams + highlight + rivets */
        c.fillStyle = "rgba(255,255,255,.4)"; roundRect(c, -hw * 0.78, yt + hh * 0.5, w * 0.07, hh * 0.34, 2); c.fill();
        c.strokeStyle = "rgba(40,48,70,.25)"; c.lineWidth = Math.max(1, pxPerM * 0.05); c.beginPath(); c.moveTo(-hw, yt + hh * 0.66); c.lineTo(hw, yt + hh * 0.66); c.stroke();
        /* antenna */
        c.strokeStyle = "#c8d4ee"; c.lineWidth = Math.max(1.2, pxPerM * 0.08); c.beginPath(); c.moveTo(hw * 0.42, yt + hh * 0.08); c.lineTo(hw * 0.42, yt - pxPerM * 0.55); c.stroke();
        c.fillStyle = Math.sin(time * 5) > 0 ? "#ff6b4a" : "#7a3020"; c.beginPath(); c.arc(hw * 0.42, yt - pxPerM * 0.62, Math.max(1.4, pxPerM * 0.11), 0, 6.283); c.fill();
      } else if (q.id === "probe") {
        /* solar wings */
        for (var sw = -1; sw <= 1; sw += 2) {
          c.fillStyle = "#1b3f7a"; c.strokeStyle = "#8fa6cf"; c.lineWidth = Math.max(1, pxPerM * 0.07);
          var swx = sw > 0 ? hw * 0.8 : -hw * 0.8 - pxPerM * 1.25;
          roundRect(c, swx, yt + hh * 0.36, pxPerM * 1.25, hh * 0.42, pxPerM * 0.05); c.fill(); c.stroke();
          c.strokeStyle = "rgba(160,200,255,.45)"; c.lineWidth = 1;
          for (var gxx = 1; gxx < 3; gxx++) { c.beginPath(); c.moveTo(swx + gxx * pxPerM * 0.42, yt + hh * 0.36); c.lineTo(swx + gxx * pxPerM * 0.42, yt + hh * 0.78); c.stroke(); }
          c.beginPath(); c.moveTo(swx, yt + hh * 0.57); c.lineTo(swx + pxPerM * 1.25, yt + hh * 0.57); c.stroke();
        }
        c.fillStyle = steel(-hw, hw); roundRect(c, -hw, yt, w, hh, pxPerM * 0.16); c.fill(); c.stroke();
        c.fillStyle = "rgba(255,255,255,.45)"; roundRect(c, -hw * 0.76, yt + hh * 0.14, w * 0.12, hh * 0.7, 2); c.fill();
        c.fillStyle = "#1c2742"; roundRect(c, -w * 0.34, yt + hh * 0.22, w * 0.68, hh * 0.34, pxPerM * 0.08); c.fill();
        c.fillStyle = "#5fe3f0"; c.beginPath(); c.arc(-w * 0.15, yt + hh * 0.39, pxPerM * 0.11, 0, 6.283); c.fill();
        c.fillStyle = Math.sin(time * 6) > 0 ? "#ffb454" : "#7a4a20"; c.beginPath(); c.arc(w * 0.16, yt + hh * 0.39, pxPerM * 0.11, 0, 6.283); c.fill();
        c.fillStyle = "#ff6b4a"; c.fillRect(-w * 0.34, yt + hh * 0.62, w * 0.68, hh * 0.06);
        /* dish + whip */
        c.strokeStyle = "#c8d4ee"; c.lineWidth = Math.max(1, pxPerM * 0.07); c.beginPath(); c.moveTo(-hw * 0.2, yt); c.lineTo(-hw * 0.35, yt - pxPerM * 0.42); c.stroke();
        c.fillStyle = "#e6edf8"; c.beginPath(); c.ellipse(-hw * 0.35, yt - pxPerM * 0.46, pxPerM * 0.3, pxPerM * 0.14, -0.5, 0, 6.283); c.fill();
        c.strokeStyle = "#e6edf8"; c.beginPath(); c.moveTo(0, yt); c.lineTo(0, yt - pxPerM * 0.68); c.stroke();
        c.fillStyle = "#ff6b4a"; c.beginPath(); c.arc(0, yt - pxPerM * 0.74, Math.max(1.3, pxPerM * 0.13), 0, 6.283); c.fill();
      } else if (q.id === "dove" || q.id === "sparrow" || q.id === "albatross") {
        var stripe = stripeCol[q.id] || "#ffb454";
        c.fillStyle = cream(-hw, hw);
        roundRect(c, -hw, yt, w, hh, pxPerM * 0.24); c.fill(); c.stroke();
        /* dome shading top & bottom */
        c.save(); roundRect(c, -hw, yt, w, hh, pxPerM * 0.24); c.clip();
        c.fillStyle = "rgba(255,255,255,.45)"; c.beginPath(); c.ellipse(0, yt + hh * 0.06, hw * 0.95, hh * 0.08, 0, 0, 6.283); c.fill();
        c.fillStyle = "rgba(60,58,66,.32)"; c.fillRect(-hw, yb - hh * 0.1, w, hh * 0.1);
        c.fillStyle = "rgba(30,36,56,.18)"; c.fillRect(-hw, yt + hh * 0.3, w, Math.max(1, hh * 0.018));
        c.fillRect(-hw, yt + hh * 0.68, w, Math.max(1, hh * 0.018));
        /* colour band with sheen */
        c.fillStyle = stripe; c.fillRect(-hw, yt + hh * 0.16, w, hh * 0.105);
        c.fillStyle = "rgba(255,255,255,.3)"; c.fillRect(-hw, yt + hh * 0.16, w, hh * 0.025);
        c.fillStyle = "rgba(30,36,56,.35)"; c.fillRect(-hw, yt + hh * 0.25, w, hh * 0.015);
        if (q.id === "albatross") { c.fillStyle = stripe; c.fillRect(-hw, yt + hh * 0.8, w, hh * 0.06); }
        c.fillStyle = "#1c2742"; c.fillRect(-hw, yt + hh * 0.885, w, hh * 0.05);
        c.restore();
        /* highlight strip */
        c.fillStyle = "rgba(255,255,255,.5)"; roundRect(c, -hw * 0.72, yt + hh * 0.05, w * 0.1, hh * 0.9, pxPerM * 0.05); c.fill();
        /* rivets */
        c.fillStyle = "rgba(30,40,64,.38)";
        for (var rv = 0; rv < 4; rv++) { c.beginPath(); c.arc(-hw * 0.62, yt + hh * (0.36 + rv * 0.13), Math.max(0.7, pxPerM * 0.05), 0, 6.283); c.fill(); c.beginPath(); c.arc(hw * 0.62, yt + hh * (0.36 + rv * 0.13), Math.max(0.7, pxPerM * 0.05), 0, 6.283); c.fill(); }
        /* label plate */
        if (hh > pxPerM * 1.6) {
          c.save(); c.translate(0, yt + hh * 0.6);
          c.fillStyle = "rgba(28,39,66,.72)"; c.font = "800 " + Math.max(6, pxPerM * 0.4) + "px ui-monospace,monospace"; c.textAlign = "center";
          c.fillText(q.id === "albatross" ? "T400" : (q.id === "sparrow" ? "T200" : "T100"), 0, 0);
          c.fillStyle = "rgba(28,39,66,.45)"; c.font = "700 " + Math.max(5, pxPerM * 0.26) + "px ui-monospace,monospace"; c.fillText(q.id === "albatross" ? "LOX · RP1" : "KEROLOX", 0, pxPerM * 0.42);
          c.restore();
        }
        /* weld ribs near ends */
        c.strokeStyle = "rgba(30,36,56,.35)"; c.lineWidth = Math.max(1, pxPerM * 0.045);
        for (var wb = 0; wb < 2; wb++) { var wyy = wb ? yt + hh * 0.84 : yt + hh * 0.1; c.beginPath(); c.moveTo(-hw + lw, wyy); c.lineTo(hw - lw, wyy); c.stroke(); }
      } else if (q.id === "pip" || q.id === "skipper" || q.id === "heron") {
        var bell = q.id === "skipper" ? 1.3 : (q.id === "heron" ? 1.42 : 1.08);
        /* powerhead / mount ring */
        c.fillStyle = dark(-hw * 0.42, hw * 0.42); roundRect(c, -hw * 0.36, yt, hw * 0.72, hh * 0.24, pxPerM * 0.08); c.fill(); c.stroke();
        c.fillStyle = "#ffb454"; c.fillRect(-hw * 0.28, yt + hh * 0.1, hw * 0.56, hh * 0.06);
        /* turbopump */
        c.fillStyle = steel(-hw * 0.5, -hw * 0.22); roundRect(c, -hw * 0.54, yt + hh * 0.16, hw * 0.3, hh * 0.3, pxPerM * 0.07); c.fill(); c.stroke();
        c.strokeStyle = "#8e9bb5"; c.lineWidth = Math.max(1.4, pxPerM * 0.08); c.beginPath(); c.moveTo(-hw * 0.54, yt + hh * 0.38); c.quadraticCurveTo(-hw * 0.8, yt + hh * 0.5, -hw * 0.62 * bell, yt + hh * 0.62); c.stroke();
        /* bell nozzle */
        var topW = hw * 0.62, botW = hw * bell;
        var eg = metal(-botW, botW, [[0, "#8e9bb5"], [0.22, "#dbe3ef"], [0.5, "#8b97b0"], [0.78, "#4c566e"], [1, "#252c40"]]);
        c.fillStyle = eg;
        c.beginPath();
        c.moveTo(-topW, yt + hh * 0.2);
        c.bezierCurveTo(-topW * 1.06, yt + hh * 0.52, -botW * 0.9, yt + hh * 0.78, -botW, yb);
        c.lineTo(botW, yb);
        c.bezierCurveTo(botW * 0.9, yt + hh * 0.78, topW * 1.06, yt + hh * 0.52, topW, yt + hh * 0.2);
        c.closePath(); c.fill(); c.stroke();
        /* cooling ribs on bell */
        c.strokeStyle = "rgba(20,28,46,.4)"; c.lineWidth = Math.max(1, pxPerM * 0.04);
        for (var br = 1; br <= 4; br++) { var bt = br / 5, byy = yt + hh * (0.24 + bt * 0.7), bww = lerp(topW, botW, bt) * 0.94; c.beginPath(); c.moveTo(-bww, byy); c.quadraticCurveTo(0, byy + pxPerM * 0.1, bww, byy); c.stroke(); }
        c.strokeStyle = "rgba(255,255,255,.4)"; c.lineWidth = Math.max(1.2, pxPerM * 0.07); c.beginPath(); c.moveTo(-topW * 0.66, yt + hh * 0.34); c.quadraticCurveTo(-botW * 0.56, yt + hh * 0.72, -botW * 0.66, yb - pxPerM * 0.1); c.stroke();
        /* lip ring */
        c.fillStyle = dark(-botW, botW); c.strokeStyle = outline; c.lineWidth = lw;
        c.beginPath(); c.ellipse(0, yb - pxPerM * 0.02, botW, pxPerM * 0.14, 0, 0, 6.283); c.fill(); c.stroke();
        /* glowing throat when burning */
        var glowA = opts.hot ? 0.95 : 0.25;
        var throat = c.createRadialGradient(0, yb - pxPerM * 0.02, 1, 0, yb - pxPerM * 0.02, botW * 0.9);
        throat.addColorStop(0, "rgba(255,244,200," + glowA + ")"); throat.addColorStop(0.55, "rgba(255,150,70," + (glowA * 0.7) + ")"); throat.addColorStop(1, "rgba(90,30,12,0)");
        c.fillStyle = throat; c.beginPath(); c.ellipse(0, yb - pxPerM * 0.02, botW * 0.92, pxPerM * 0.12, 0, 0, 6.283); c.fill();
        /* gimbal actuators */
        c.strokeStyle = "#9aa6be"; c.lineWidth = Math.max(1.2, pxPerM * 0.07);
        c.beginPath(); c.moveTo(-hw * 0.44, yt + hh * 0.18); c.lineTo(-topW * 1.05, yt + hh * 0.46); c.stroke();
        c.beginPath(); c.moveTo(hw * 0.44, yt + hh * 0.18); c.lineTo(topW * 1.05, yt + hh * 0.46); c.stroke();
      } else if (q.id === "chute") {
        /* packed canister */
        c.fillStyle = steel(-hw, hw); roundRect(c, -hw, yb - hh * 0.5, w, hh * 0.5, pxPerM * 0.08); c.fill(); c.stroke();
        /* packed canopy dome */
        var cg = metal(-hw, hw, [[0, "#ffe0a3"], [0.4, "#ffb454"], [0.75, "#f07c3c"], [1, "#a8421f"]]);
        c.fillStyle = cg; c.beginPath(); c.moveTo(-hw * 0.92, yb - hh * 0.48); c.quadraticCurveTo(-hw * 0.7, yt, 0, yt); c.quadraticCurveTo(hw * 0.7, yt, hw * 0.92, yb - hh * 0.48); c.closePath(); c.fill(); c.stroke();
        c.strokeStyle = "rgba(90,30,12,.5)"; c.lineWidth = Math.max(1, pxPerM * 0.05);
        c.beginPath(); c.moveTo(0, yt + 1); c.lineTo(0, yb - hh * 0.5); c.stroke();
        c.beginPath(); c.moveTo(-hw * 0.44, yb - hh * 0.5); c.quadraticCurveTo(-hw * 0.34, yt + hh * 0.14, 0, yt + 1); c.stroke();
        c.beginPath(); c.moveTo(hw * 0.44, yb - hh * 0.5); c.quadraticCurveTo(hw * 0.34, yt + hh * 0.14, 0, yt + 1); c.stroke();
        c.fillStyle = "rgba(255,255,255,.35)"; c.beginPath(); c.ellipse(-hw * 0.34, yt + hh * 0.22, hw * 0.16, hh * 0.09, -0.5, 0, 6.283); c.fill();
        c.fillStyle = "#ff6b4a"; c.fillRect(-hw * 0.86, yb - hh * 0.34, w * 0.72, hh * 0.1);
        c.fillStyle = "#1c2742"; c.fillRect(-hw * 0.86, yb - hh * 0.2, w * 0.5, hh * 0.07);
        c.fillStyle = "#5fe3f0"; c.beginPath(); c.arc(hw * 0.56, yt + hh * 0.1, Math.max(1.3, pxPerM * 0.1), 0, 6.283); c.fill();
      } else if (q.id === "clamp") {
        c.fillStyle = dark(-hw, hw); roundRect(c, -hw, yt, w, hh, pxPerM * 0.1); c.fill(); c.stroke();
        c.fillStyle = metal(-hw, hw, [[0, "#ffd694"], [0.4, "#ffb454"], [1, "#b45d24"]]); c.fillRect(-hw + lw, yt + hh * 0.3, w - lw * 2, hh * 0.42);
        c.fillStyle = "rgba(255,255,255,.35)"; c.fillRect(-hw + lw, yt + hh * 0.3, w - lw * 2, hh * 0.08);
        c.fillStyle = "#151b2c";
        for (var bx = -hw * 0.8; bx <= hw * 0.8; bx += w * 0.2) { c.beginPath(); c.arc(bx, yt + hh * 0.51, Math.max(1, pxPerM * 0.075), 0, 6.283); c.fill(); }
        /* pyrotechnic bolts */
        c.fillStyle = "#ff6b4a"; c.fillRect(-hw * 0.94, yt + hh * 0.06, w * 0.1, hh * 0.14); c.fillRect(hw * 0.84, yt + hh * 0.06, w * 0.1, hh * 0.14);
      }
      c.restore();
    }
    c.restore();
    return totalH;
  }

  /* ------------------------------------------------------------ VAB scene */
  var vabBump = 0;
  function drawVAB(t) {
    resizeVab();
    var c = vabCtx, w = VW, h = VH;
    if (!w || !h) return;
    if (vabBump > 0) vabBump = Math.max(0, vabBump - 0.022);
    c.setTransform(DPR, 0, 0, DPR, 0, 0);
    c.clearRect(0, 0, w, h);
    var bg = c.createLinearGradient(0, 0, 0, h); bg.addColorStop(0, "#091127"); bg.addColorStop(0.5, "#141f3c"); bg.addColorStop(0.84, "#282540"); bg.addColorStop(1, "#151828");
    c.fillStyle = bg; c.fillRect(0, 0, w, h);
    /* hangar wall panels */
    c.strokeStyle = "rgba(120,170,255,.06)"; c.lineWidth = 1;
    for (var px = 0; px < w + 60; px += 60) { c.beginPath(); c.moveTo(px, 0); c.lineTo(px, h); c.stroke(); }
    for (var py = 24; py < h; py += 52) { c.beginPath(); c.moveTo(0, py); c.lineTo(w, py); c.stroke(); }
    /* tall bay windows on the back wall */
    var bayW = Math.min(74, w * 0.11);
    for (var bi = 0; bi < 3; bi++) {
      var bx = w * (0.18 + bi * 0.32) - bayW / 2;
      var wg = c.createLinearGradient(0, h * 0.2, 0, h * 0.58); wg.addColorStop(0, "rgba(70,120,210,.32)"); wg.addColorStop(0.6, "rgba(240,150,110,.25)"); wg.addColorStop(1, "rgba(255,200,140,.12)");
      c.fillStyle = wg; roundRect(c, bx, h * 0.2, bayW, h * 0.38, 8); c.fill();
      c.strokeStyle = "rgba(150,180,230,.22)"; c.lineWidth = 2; c.stroke();
      c.strokeStyle = "rgba(150,180,230,.16)"; c.lineWidth = 1; c.beginPath(); c.moveTo(bx + bayW / 2, h * 0.2); c.lineTo(bx + bayW / 2, h * 0.58); c.moveTo(bx, h * 0.39); c.lineTo(bx + bayW, h * 0.39); c.stroke();
    }
    /* roof trusses */
    c.strokeStyle = "rgba(150,175,220,.22)"; c.lineWidth = 3;
    c.beginPath(); c.moveTo(0, h * 0.13); c.lineTo(w, h * 0.13); c.stroke();
    c.lineWidth = 1.6;
    for (var tx = -40; tx < w + 40; tx += 88) {
      c.beginPath(); c.moveTo(tx, h * 0.13); c.lineTo(tx + 44, h * 0.05); c.lineTo(tx + 88, h * 0.13); c.stroke();
      c.beginPath(); c.moveTo(tx + 44, h * 0.05); c.lineTo(tx + 44, h * 0.13); c.stroke();
    }
    /* gantry crane rail + moving trolley */
    c.fillStyle = "rgba(10,16,32,.9)"; c.fillRect(0, h * 0.13, w, 9);
    c.fillStyle = "#ffb454"; for (var cx2 = 10; cx2 < w; cx2 += 44) c.fillRect(cx2, h * 0.13 + 2, 22, 5);
    var craneX = w * (0.5 + Math.sin(t * 0.35) * 0.16);
    c.fillStyle = "#2b3448"; roundRect(c, craneX - 26, h * 0.13 + 8, 52, 12, 3); c.fill();
    c.fillStyle = "#ffb454"; c.fillRect(craneX - 21, h * 0.13 + 11, 10, 4); c.fillRect(craneX + 11, h * 0.13 + 11, 10, 4);
    c.strokeStyle = "rgba(210,222,245,.55)"; c.lineWidth = 2; c.beginPath(); c.moveTo(craneX, h * 0.13 + 20); c.lineTo(craneX + Math.sin(t * 0.8) * 6, h * 0.13 + 58); c.stroke();
    c.fillStyle = "#ffb454"; roundRect(c, craneX - 11 + Math.sin(t * 0.8) * 6, h * 0.13 + 58, 22, 14, 4); c.fill();
    c.strokeStyle = "#1c2742"; c.lineWidth = 2.4; c.beginPath(); c.arc(craneX + Math.sin(t * 0.8) * 6, h * 0.13 + 66, 5, 0.2, Math.PI - 0.2); c.stroke();
    /* wall lights + hazard sign */
    for (var wl = 0; wl < 5; wl++) {
      var lx = w * (0.1 + wl * 0.2), ly = h * 0.17, on = Math.sin(t * 1.7 + wl * 1.9) > -0.75;
      var lg = c.createRadialGradient(lx, ly, 1, lx, ly, 46); lg.addColorStop(0, on ? "rgba(255,220,150,.35)" : "rgba(255,220,150,.05)"); lg.addColorStop(1, "rgba(255,220,150,0)");
      c.fillStyle = lg; c.fillRect(lx - 46, ly - 46, 92, 92);
      c.fillStyle = on ? "#ffe7b0" : "#5d5a55"; roundRect(c, lx - 7, ly - 3, 14, 6, 2); c.fill();
    }
    /* spotlights */
    var spots = [[w * 0.22, -40, "rgba(255,196,107,.2)"], [w * 0.78, -40, "rgba(95,227,240,.15)"], [w * 0.5, -80, "rgba(255,255,255,.1)"]];
    for (var sp = 0; sp < spots.length; sp++) {
      var sg = c.createRadialGradient(spots[sp][0], spots[sp][1], 10, spots[sp][0], spots[sp][1], h * 0.95); sg.addColorStop(0, spots[sp][2]); sg.addColorStop(1, "rgba(0,0,0,0)");
      c.fillStyle = sg; c.fillRect(0, 0, w, h);
    }
    /* side scaffolding / catwalks */
    function catwalk(side) {
      var x0 = side < 0 ? 0 : w - Math.min(96, w * 0.16), cw = Math.min(96, w * 0.16);
      c.fillStyle = "rgba(9,15,30,.72)"; c.fillRect(x0, h * 0.26, cw, 7); c.fillRect(x0, h * 0.52, cw, 7);
      c.strokeStyle = "rgba(170,190,225,.4)"; c.lineWidth = 2;
      for (var ry = 0; ry < 2; ry++) {
        var cy2 = h * (ry ? 0.52 : 0.26);
        c.beginPath(); c.moveTo(x0, cy2 - 16); c.lineTo(x0 + cw, cy2 - 16); c.stroke();
        for (var rx = 6; rx < cw; rx += 16) { c.beginPath(); c.moveTo(x0 + rx, cy2 - 16); c.lineTo(x0 + rx, cy2); c.stroke(); }
      }
      c.strokeStyle = "rgba(150,175,220,.35)"; c.lineWidth = 3;
      c.beginPath(); c.moveTo(x0 + (side < 0 ? cw - 4 : 4), h * 0.52 + 7); c.lineTo(x0 + (side < 0 ? cw - 4 : 4), h * 0.84); c.stroke();
      c.beginPath(); c.moveTo(x0 + (side < 0 ? cw - 28 : 28), h * 0.26 + 7); c.lineTo(x0 + (side < 0 ? cw - 28 : 28), h * 0.26 + h * 0.26); c.stroke();
    }
    catwalk(-1); catwalk(1);
    /* floor */
    var fy = h * 0.84;
    var fg = c.createLinearGradient(0, fy, 0, h); fg.addColorStop(0, "#35334c"); fg.addColorStop(1, "#111524");
    c.fillStyle = fg; c.fillRect(0, fy, w, h - fy);
    c.strokeStyle = "rgba(255,180,84,.6)"; c.lineWidth = 2; c.beginPath(); c.moveTo(0, fy); c.lineTo(w, fy); c.stroke();
    c.fillStyle = "rgba(255,180,84,.2)"; for (var hx = -20; hx < w + 20; hx += 34) { c.beginPath(); c.moveTo(hx, fy + 4); c.lineTo(hx + 16, fy + 4); c.lineTo(hx + 4, fy + 16); c.lineTo(hx - 12, fy + 16); c.closePath(); c.fill(); }
    /* floor guide lines into the distance */
    c.strokeStyle = "rgba(160,190,240,.1)"; c.lineWidth = 1;
    for (var fl = 0; fl < 7; fl++) { c.beginPath(); c.moveTo(w * 0.5 + (fl - 3) * w * 0.06, fy); c.lineTo(w * 0.5 + (fl - 3) * w * 0.16, h); c.stroke(); }
    /* crates and tool cart */
    function crate(x, y, s) {
      c.save(); c.translate(x, y); c.scale(s, s);
      c.fillStyle = "#6b5a44"; roundRect(c, -20, -26, 40, 26, 3); c.fill();
      c.strokeStyle = "rgba(20,16,10,.55)"; c.lineWidth = 2; c.strokeRect(-20, -26, 40, 26); c.beginPath(); c.moveTo(-20, -13); c.lineTo(20, -13); c.stroke();
      c.fillStyle = "#ffb454"; c.fillRect(-8, -31, 16, 5);
      c.restore();
    }
    crate(Math.min(120, w * 0.1), fy + 2, 0.9); crate(Math.max(w - 120, w - w * 0.1), fy + 3, 0.8);
    /* rocket (with assembly bump when parts change) */
    var design = state.design;
    var st = D.designStats(design, state.unlocked, state.sandbox);
    var heightM = Math.max(4, st.height || 4);
    var pxPerM = Math.min(24, (h * 0.62) / heightM);
    var cx2 = w * 0.5, baseY = fy - 8;
    var bump = vabBump * vabBump * 26;
    /* service platform + clamps */
    c.fillStyle = "rgba(8,13,27,.7)"; roundRect(c, cx2 - pxPerM * 1.5, baseY - 6, pxPerM * 3, 9, 3); c.fill();
    c.fillStyle = "#ffb454"; c.fillRect(cx2 - pxPerM * 1.3, baseY - 4, pxPerM * 2.6, 2);
    c.save(); c.translate(cx2, baseY - bump);
    var shadowG = c.createRadialGradient(0, 6, 4, 0, 6, Math.max(46, pxPerM * 2.8)); shadowG.addColorStop(0, "rgba(0,0,0,.5)"); shadowG.addColorStop(1, "rgba(0,0,0,0)");
    c.fillStyle = shadowG; c.beginPath(); c.ellipse(0, 7, Math.max(48, pxPerM * 2.7), 11, 0, 0, 6.283); c.fill();
    if (design.stack.length) {
      drawRocket(c, design, pxPerM, {});
      /* assembly flash ring after adding a part */
      if (vabBump > 0) { c.strokeStyle = "rgba(255,220,150," + (vabBump * 1.8) + ")"; c.lineWidth = 2; c.beginPath(); c.ellipse(0, -pxPerM, pxPerM * (2 + (0.3 - vabBump) * 8), pxPerM * 0.5, 0, 0, 6.283); c.stroke(); }
    } else {
      c.strokeStyle = "rgba(160,190,240,.35)"; c.setLineDash([6, 6]); c.lineWidth = 2; roundRect(c, -pxPerM * 0.9, -pxPerM * 7, pxPerM * 1.8, pxPerM * 7, 14); c.stroke(); c.setLineDash([]);
      c.fillStyle = "rgba(190,210,245,.6)"; c.font = "700 12px ui-sans-serif,system-ui"; c.textAlign = "center"; c.fillText("ADD PARTS TO BEGIN", 0, -pxPerM * 3.5);
    }
    /* side access tower beside rocket */
    var tw = Math.max(pxPerM * 1.2, 26), th = Math.min(heightM * pxPerM + pxPerM * 1.2, h * 0.72);
    c.strokeStyle = "rgba(170,190,225,.42)"; c.lineWidth = 2;
    c.beginPath(); c.moveTo(pxPerM * 1.4 + 14, 0); c.lineTo(pxPerM * 1.4 + 14, -th); c.moveTo(pxPerM * 1.4 + tw, 0); c.lineTo(pxPerM * 1.4 + tw, -th); c.stroke();
    c.lineWidth = 1.2;
    for (var ty2 = -14; ty2 > -th; ty2 -= 26) { c.beginPath(); c.moveTo(pxPerM * 1.4 + 14, ty2); c.lineTo(pxPerM * 1.4 + tw, ty2 - 18); c.moveTo(pxPerM * 1.4 + tw, ty2); c.lineTo(pxPerM * 1.4 + 14, ty2 - 18); c.stroke(); }
    c.fillStyle = "rgba(20,30,54,.85)"; for (var arm = 0; arm < 3; arm++) { var ay2 = -th * (0.25 + arm * 0.28); c.fillRect(-pxPerM * 1.1, ay2, pxPerM * 1.1 + 14, 4); }
    c.restore();
    /* cadets */
    drawCadet(c, cx2 - Math.min(150, w * 0.22), fy + 2, 1.08, Math.sin(t * 2.2) > 0.2);
    drawCadet(c, cx2 + Math.min(160, w * 0.24), fy + 4, 0.96, Math.sin(t * 1.7 + 1) > 0.4);
    /* measurement ticks */
    c.strokeStyle = "rgba(160,190,240,.28)"; c.fillStyle = "rgba(180,200,235,.55)"; c.font = "600 9px ui-monospace,monospace"; c.textAlign = "left"; c.lineWidth = 1;
    var tickX = Math.min(w - 26, cx2 + 120 + 30);
    for (var ty = 0; ty < 6; ty++) { var yy = fy - 8 - ty * (h * 0.085); c.beginPath(); c.moveTo(tickX, yy); c.lineTo(tickX + 8, yy); c.stroke(); c.fillText((ty * 2) + "m", tickX + 11, yy + 3); }
    /* welding sparkle at the access tower */
    var spk = (Math.sin(t * 3.1) + 1) / 2;
    var wx = cx2 + Math.min(150, w * 0.22) - 6, wy = fy - 60 - Math.min(heightM * pxPerM * 0.3, h * 0.25);
    var wgl = c.createRadialGradient(wx, wy, 1, wx, wy, 30 + spk * 26); wgl.addColorStop(0, "rgba(190,225,255," + (0.35 + spk * 0.45) + ")"); wgl.addColorStop(0.4, "rgba(120,180,255,.18)"); wgl.addColorStop(1, "rgba(120,180,255,0)");
    c.fillStyle = wgl; c.beginPath(); c.arc(wx, wy, 30 + spk * 26, 0, 6.283); c.fill();
    c.fillStyle = "rgba(255,245,220," + (0.6 + spk * 0.4) + ")"; c.beginPath(); c.arc(wx, wy, 1.4 + spk * 1.6, 0, 6.283); c.fill();
    for (var sk = 0; sk < 5; sk++) {
      var sa = t * 3 + sk * 1.3, sr = 6 + ((sk * 7 + Math.floor(t * 9)) % 14);
      c.fillStyle = "rgba(255,214,140," + (0.7 - sr * 0.04) + ")"; c.beginPath(); c.arc(wx + Math.cos(sa) * sr, wy + Math.sin(sa) * sr + sr * 0.4, 1.1, 0, 6.283); c.fill();
    }
  }

  /* ------------------------------------------------------------ title scene */
  function easeOutCubic(x) { x = clamp(x, 0, 1); return 1 - Math.pow(1 - x, 3); }
  function easeInOut(x) { x = clamp(x, 0, 1); return x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2; }

  function drawVerdantPlanet(c, x, y, r, t) {
    var glow = c.createRadialGradient(x, y, r * 0.7, x, y, r * 2.4);
    glow.addColorStop(0, "rgba(95,190,255,.34)"); glow.addColorStop(0.55, "rgba(70,140,255,.12)"); glow.addColorStop(1, "rgba(70,140,255,0)");
    c.fillStyle = glow; c.beginPath(); c.arc(x, y, r * 2.4, 0, 6.283); c.fill();
    var g = c.createRadialGradient(x - r * 0.38, y - r * 0.36, r * 0.1, x, y, r);
    g.addColorStop(0, "#c9f5ff"); g.addColorStop(0.35, "#54b9e8"); g.addColorStop(0.72, "#1f6cae"); g.addColorStop(1, "#0b2856");
    c.save(); c.beginPath(); c.arc(x, y, r, 0, 6.283); c.clip();
    c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2);
    /* continents */
    c.fillStyle = "rgba(104,214,160,.55)";
    var blobs = [[-0.35, -0.1, 0.34, 0.22, 0.4], [0.25, 0.22, 0.3, 0.2, -0.3], [0.12, -0.42, 0.24, 0.13, 0.2], [-0.1, 0.48, 0.22, 0.12, 0]];
    for (var i = 0; i < blobs.length; i++) { var b = blobs[i]; c.beginPath(); c.ellipse(x + b[0] * r, y + b[1] * r, b[2] * r, b[3] * r, b[4], 0, 6.283); c.fill(); }
    /* cloud swirls drifting */
    c.fillStyle = "rgba(255,255,255,.55)";
    for (var k = 0; k < 5; k++) {
      var ph = ((k * 0.23 + t * 0.012) % 1) * 2.6 - 1.3;
      c.beginPath(); c.ellipse(x + ph * r, y + (-0.55 + k * 0.27) * r, r * (0.4 - Math.abs(ph) * 0.1), r * 0.06, 0.18, 0, 6.283); c.fill();
    }
    /* terminator shadow */
    var sh = c.createLinearGradient(x - r, y - r, x + r, y + r); sh.addColorStop(0, "rgba(4,10,28,0)"); sh.addColorStop(0.55, "rgba(4,10,28,.15)"); sh.addColorStop(1, "rgba(2,6,18,.86)");
    c.fillStyle = sh; c.fillRect(x - r, y - r, r * 2, r * 2);
    c.restore();
    c.strokeStyle = "rgba(140,225,255,.55)"; c.lineWidth = Math.max(1.5, r * 0.045);
    c.beginPath(); c.arc(x, y, r + r * 0.04, Math.PI * 0.72, Math.PI * 1.68); c.stroke();
  }

  /* Detailed launch complex drawn around (px, baseY). Used on the title and career intro. */
  function drawLaunchComplex(c, px, baseY, t, opts) {
    opts = opts || {};
    var rocketDesign = opts.design || D.starterDesign();
    var pxPerM = opts.pxPerM || clamp(baseY / 720 * 24, 12, 28);
    /* service road / fence line */
    c.strokeStyle = "rgba(150,175,220,.28)"; c.lineWidth = 2;
    c.beginPath(); c.moveTo(px - 380, baseY + 6); c.lineTo(px - 120, baseY + 6); c.stroke();
    for (var fp = px - 372; fp < px - 120; fp += 24) { c.beginPath(); c.moveTo(fp, baseY + 6); c.lineTo(fp, baseY - 4); c.stroke(); }
    /* water tower */
    var wtx = px - 250, wty = baseY - 150;
    c.strokeStyle = "rgba(160,180,215,.6)"; c.lineWidth = 3;
    c.beginPath(); c.moveTo(wtx - 16, baseY); c.lineTo(wtx - 10, wty); c.moveTo(wtx + 16, baseY); c.lineTo(wtx + 10, wty); c.stroke();
    c.lineWidth = 1.4;
    for (var wb2 = 0; wb2 < 4; wb2++) { var wy1 = baseY - wb2 * 38, wy2 = baseY - (wb2 + 1) * 38; c.beginPath(); c.moveTo(wtx - 15 + wb2 * 1.4, wy1); c.lineTo(wtx + 15 - (wb2 + 1) * 1.4, wy2); c.moveTo(wtx + 15 - wb2 * 1.4, wy1); c.lineTo(wtx - 15 + (wb2 + 1) * 1.4, wy2); c.stroke(); }
    var wtg = c.createLinearGradient(wtx - 28, 0, wtx + 28, 0); wtg.addColorStop(0, "#dfe7f5"); wtg.addColorStop(0.5, "#9fb0cb"); wtg.addColorStop(1, "#4e5b76");
    c.fillStyle = wtg; c.beginPath(); c.arc(wtx, wty - 22, 30, 0, 6.283); c.fill();
    c.fillStyle = "#c0503a"; c.beginPath(); c.moveTo(wtx - 30, wty - 30); c.lineTo(wtx, wty - 52); c.lineTo(wtx + 30, wty - 30); c.closePath(); c.fill();
    c.fillStyle = "rgba(255,255,255,.35)"; c.beginPath(); c.ellipse(wtx - 10, wty - 32, 10, 5, -0.5, 0, 6.283); c.fill();
    /* fuel tanks */
    c.fillStyle = "#b7c3d8"; roundRect(c, wtx + 4, baseY - 46, 26, 46, 9); c.fill(); roundRect(c, wtx + 36, baseY - 38, 22, 38, 8); c.fill();
    c.fillStyle = "#ffb454"; c.fillRect(wtx + 6, baseY - 30, 22, 4); c.fillRect(wtx + 38, baseY - 24, 18, 4);
    /* hangar building on the right */
    var hx = px + 150, hy = baseY;
    c.fillStyle = "#1d2740"; roundRect(c, hx, hy - 74, 156, 74, 4); c.fill();
    c.fillStyle = "#263350"; c.beginPath(); c.moveTo(hx - 8, hy - 74); c.lineTo(hx + 36, hy - 104); c.lineTo(hx + 156, hy - 104); c.lineTo(hx + 164, hy - 74); c.closePath(); c.fill();
    c.fillStyle = "#ffd489"; for (var hw2 = 0; hw2 < 4; hw2++) { c.fillRect(hx + 14 + hw2 * 25, hy - 52, 13, 11); }
    c.fillStyle = "#3b4d70"; roundRect(c, hx + 74, hy - 56, 66, 56, 2); c.fill();
    c.strokeStyle = "rgba(180,200,240,.35)"; c.lineWidth = 2; for (var hd = 0; hd < 5; hd++) { c.beginPath(); c.moveTo(hx + 76, hy - 52 + hd * 11); c.lineTo(hx + 138, hy - 52 + hd * 11); c.stroke(); }
    c.fillStyle = "#ff6b4a"; c.beginPath(); c.arc(hx + 82, hy - 84, 4, 0, 6.283); c.fill();
    /* lightning masts */
    function mast(mx) {
      c.strokeStyle = "rgba(170,188,222,.55)"; c.lineWidth = 2.4; c.beginPath(); c.moveTo(mx, baseY); c.lineTo(mx, baseY - 300); c.stroke();
      c.lineWidth = 1; c.beginPath(); c.moveTo(mx - 8, baseY); c.lineTo(mx, baseY - 300); c.lineTo(mx + 8, baseY); c.stroke();
      for (var lm = 0; lm < 7; lm++) { c.beginPath(); c.moveTo(mx - 5, baseY - lm * 40); c.lineTo(mx + 5, baseY - (lm + 1) * 40); c.moveTo(mx + 5, baseY - lm * 40); c.lineTo(mx - 5, baseY - (lm + 1) * 40); c.stroke(); }
      var blink = Math.sin(t * 2.6 + mx) > 0.4;
      c.fillStyle = blink ? "#ff6b4a" : "#6d2a20"; c.beginPath(); c.arc(mx, baseY - 304, 4, 0, 6.283); c.fill();
      if (blink) { var bg2 = c.createRadialGradient(mx, baseY - 304, 1, mx, baseY - 304, 22); bg2.addColorStop(0, "rgba(255,110,74,.6)"); bg2.addColorStop(1, "rgba(255,110,74,0)"); c.fillStyle = bg2; c.beginPath(); c.arc(mx, baseY - 304, 22, 0, 6.283); c.fill(); }
    }
    mast(px - 168); mast(px + 128);
    /* concrete pad with flame trench */
    c.fillStyle = "#1a2238"; c.beginPath(); c.moveTo(px - 150, baseY + 24); c.lineTo(px - 108, baseY - 14); c.lineTo(px + 110, baseY - 14); c.lineTo(px + 156, baseY + 24); c.closePath(); c.fill();
    c.fillStyle = "#2c3856"; c.fillRect(px - 108, baseY - 20, 218, 9);
    c.fillStyle = "rgba(255,180,84,.7)"; c.fillRect(px - 102, baseY - 14, 206, 3);
    c.fillStyle = "#0b1020"; roundRect(c, px - 30, baseY - 12, 60, 13, 4); c.fill();
    var trenchGlow = c.createRadialGradient(px, baseY - 4, 2, px, baseY - 4, 70); trenchGlow.addColorStop(0, "rgba(255,160,80,.55)"); trenchGlow.addColorStop(1, "rgba(255,120,60,0)");
    c.fillStyle = trenchGlow; c.beginPath(); c.ellipse(px, baseY - 4, 74, 18, 0, 0, 6.283); c.fill();
    /* floodlight poles with beams */
    for (var fl2 = -1; fl2 <= 1; fl2 += 2) {
      var lx = px + fl2 * 140, ly = baseY - 78;
      c.strokeStyle = "rgba(160,180,215,.6)"; c.lineWidth = 2.4; c.beginPath(); c.moveTo(lx, baseY); c.lineTo(lx, ly); c.stroke();
      c.fillStyle = "#ffe7b0"; roundRect(c, lx - 8, ly - 6, 16, 8, 2); c.fill();
      var beam = c.createLinearGradient(lx, ly, px, baseY - 60); beam.addColorStop(0, "rgba(255,220,150,.18)"); beam.addColorStop(1, "rgba(255,220,150,0)");
      c.fillStyle = beam; c.beginPath(); c.moveTo(lx - 8, ly); c.lineTo(lx + 8, ly); c.lineTo(px + fl2 * -18 + 20, baseY - 30); c.lineTo(px + fl2 * -18 - 20, baseY - 30); c.closePath(); c.fill();
    }
    /* gantry tower with swing arms */
    var gx = px - 62, gy = baseY - 8;
    var gtop = gy - Math.max(150, pxPerM * 12.5);
    c.strokeStyle = "rgba(178,196,228,.65)"; c.lineWidth = 3.4; c.beginPath(); c.moveTo(gx, gy); c.lineTo(gx, gtop); c.moveTo(gx + 30, gy); c.lineTo(gx + 30, gtop); c.stroke();
    c.lineWidth = 1.5;
    for (var gb = 0; gb < 12; gb++) { var yy3 = gy - 14 - gb * ((gy - gtop - 14) / 11); c.beginPath(); c.moveTo(gx, yy3); c.lineTo(gx + 16, yy3 - 12); c.lineTo(gx + 30, yy3); c.moveTo(gx + 30, yy3 - 12); c.lineTo(gx + 16, yy3 - 24); c.lineTo(gx, yy3 - 12); c.stroke(); }
    /* elevator shaft + red beacons */
    c.fillStyle = "rgba(18,28,52,.85)"; c.fillRect(gx + 10, gy - (gy - gtop) * 0.9, 10, (gy - gtop) * 0.9);
    for (var bcn = 0; bcn < 4; bcn++) { var bl = Math.sin(t * 2.4 + bcn * 1.5) > 0.3; c.fillStyle = bl ? "#ff6b4a" : "#6d2a20"; c.beginPath(); c.arc(gx + 15, gy - 30 - bcn * ((gy - gtop - 20) / 3.2), 3.2, 0, 6.283); c.fill(); if (bl) { c.fillStyle = "rgba(255,107,74,.25)"; c.beginPath(); c.arc(gx + 15, gy - 30 - bcn * ((gy - gtop - 20) / 3.2), 9, 0, 6.283); c.fill(); } }
    /* swing arms to rocket */
    var armYs = [0.36, 0.62, 0.86];
    for (var am = 0; am < armYs.length; am++) {
      var ay3 = gtop + (gy - gtop) * (1 - armYs[am]);
      c.strokeStyle = "rgba(200,214,240,.6)"; c.lineWidth = 4; c.beginPath(); c.moveTo(gx + 30, ay3); c.lineTo(px - pxPerM * 0.62, ay3); c.stroke();
      c.strokeStyle = "rgba(255,180,84,.65)"; c.lineWidth = 1.4; c.beginPath(); c.moveTo(gx + 30, ay3 - 3); c.lineTo(px - pxPerM * 0.62, ay3 - 3); c.stroke();
    }
    /* rocket on pad */
    var bob = opts.noBob ? 0 : Math.sin(t * 1.5) * 0.5;
    c.save(); c.translate(px, baseY - 16 + bob);
    var shd = c.createRadialGradient(0, 8, 4, 0, 8, pxPerM * 3.2); shd.addColorStop(0, "rgba(0,0,0,.55)"); shd.addColorStop(1, "rgba(0,0,0,0)");
    c.fillStyle = shd; c.beginPath(); c.ellipse(0, 8, pxPerM * 3.1, 11, 0, 0, 6.283); c.fill();
    drawRocket(c, rocketDesign, pxPerM, {});
    c.restore();
    /* vapor venting from the rocket base */
    for (var sm = 0; sm < 10; sm++) {
      var ph = (t * 0.18 + sm / 10) % 1, sx2 = px - pxPerM * 0.7 - ph * 130 + Math.sin(sm * 2.1) * 14, sy2 = baseY - 10 - ph * 42, sr = 8 + ph * 30;
      c.fillStyle = "rgba(238,232,228," + (0.2 * (1 - ph)) + ")"; c.beginPath(); c.arc(sx2, sy2, sr, 0, 6.283); c.fill();
    }
    /* cadets */
    drawCadet(c, px - 152, baseY + 10, 1.04, Math.sin(t * 2.4) > 0.1);
    drawCadet(c, px + 140, baseY + 12, 0.94, Math.sin(t * 1.9 + 1) > 0.5);
  }

  var birds = [];
  for (var bdi = 0; bdi < 6; bdi++) birds.push({ x: rnd(), y: 0.22 + rnd() * 0.28, sp: 0.006 + rnd() * 0.008, ph: rnd() * 6.28, s: 0.6 + rnd() * 0.6 });

  function drawTitleSky(c, w, h, t, opts) {
    opts = opts || {};
    var sky = c.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, "#040a1c"); sky.addColorStop(0.3, "#0e2450"); sky.addColorStop(0.52, "#3b3a78"); sky.addColorStop(0.68, "#b45e78"); sky.addColorStop(0.78, "#f3905c"); sky.addColorStop(0.85, "#ffd08a"); sky.addColorStop(0.88, "#2a2a48"); sky.addColorStop(1, "#131a30");
    c.fillStyle = sky; c.fillRect(0, 0, w, h);
    for (var i = 0; i < stars.length; i++) { var s = stars[i]; c.globalAlpha = s.a * (0.55 + 0.45 * Math.sin(t * 1.4 + s.tw)) * 0.85; c.fillStyle = "#eaf2ff"; c.beginPath(); c.arc(s.x * w, s.y * h * 0.6, s.r, 0, 6.283); c.fill(); }
    c.globalAlpha = 1;
    /* big planet and its small moon in the upper sky */
    var plx = w * 0.46, ply = h * 0.17, plr = clamp(Math.min(w, h) * 0.095, 26, 74);
    drawVerdantPlanet(c, plx, ply, plr, t);
    c.fillStyle = "rgba(225,230,245,.85)"; c.beginPath(); c.arc(plx + plr * 1.9, ply - plr * 0.5, Math.max(3, plr * 0.14), 0, 6.283); c.fill();
    /* occasional shooting star */
    var shoot = (t * 0.07) % 1;
    if (shoot < 0.16) { var sk = shoot / 0.16, sx0 = w * 0.42 + sk * w * 0.18, sy0 = h * 0.06 + sk * h * 0.09; var stg = c.createLinearGradient(sx0, sy0, sx0 - 70, sy0 - 34); stg.addColorStop(0, "rgba(255,255,255,.9)"); stg.addColorStop(1, "rgba(255,255,255,0)"); c.strokeStyle = stg; c.lineWidth = 2; c.beginPath(); c.moveTo(sx0, sy0); c.lineTo(sx0 - 70, sy0 - 34); c.stroke(); }
    /* stars near horizon fade */
    var sx = w * 0.7, sy = h * 0.7;
    var sun = c.createRadialGradient(sx, sy, 4, sx, sy, Math.max(w, h) * 0.44); sun.addColorStop(0, "rgba(255,240,196,.95)"); sun.addColorStop(0.07, "rgba(255,196,118,.8)"); sun.addColorStop(0.3, "rgba(255,124,84,.26)"); sun.addColorStop(1, "rgba(255,120,80,0)");
    c.fillStyle = sun; c.fillRect(0, 0, w, h);
    c.fillStyle = "#fff5d6"; c.beginPath(); c.arc(sx, sy, Math.min(w, h) * 0.043, 0, 6.283); c.fill();
    /* sun rays */
    c.save(); c.globalCompositeOperation = "lighter";
    for (var ry = 0; ry < 7; ry++) { var ra = t * 0.02 + ry * 0.5; c.fillStyle = "rgba(255,205,150,.035)"; c.beginPath(); c.moveTo(sx, sy); c.lineTo(sx + Math.cos(ra) * w, sy + Math.sin(ra) * w); c.lineTo(sx + Math.cos(ra + 0.12) * w, sy + Math.sin(ra + 0.12) * w); c.closePath(); c.fill(); }
    c.restore();
    /* birds */
    for (var b = 0; b < birds.length; b++) { var bd = birds[b], bx = ((bd.x + t * bd.sp) % 1.2 - 0.1) * w, by = bd.y * h + Math.sin(t * 1.6 + bd.ph) * 6, flp = Math.sin(t * 5 + bd.ph) * 4 * bd.s; c.strokeStyle = "rgba(20,24,44,.6)"; c.lineWidth = 1.6; c.beginPath(); c.moveTo(bx - 6 * bd.s, by - flp); c.quadraticCurveTo(bx - 2 * bd.s, by, bx, by); c.quadraticCurveTo(bx + 2 * bd.s, by, bx + 6 * bd.s, by - flp); c.stroke(); }
    /* clouds: soft two-tone puffs, layered */
    for (var k = 0; k < clouds.length; k++) {
      var cl = clouds[k], cxp = ((cl.x + t * cl.sp) % 1.3 - 0.15) * w, cyp = cl.y * h, cs = cl.s * Math.min(w, h) * 0.06;
      for (var pass = 0; pass < 2; pass++) {
        for (var p = 0; p < 4; p++) {
          var px2 = cxp + p * cs * 0.85, py2 = cyp + Math.sin(p * 1.7 + cl.x * 9) * cs * 0.14 + (pass ? -cs * 0.08 : cs * 0.12), pr2 = cs * (1.08 - p * 0.13);
          var cg = c.createRadialGradient(px2, py2, 1, px2, py2, pr2);
          if (pass) { cg.addColorStop(0, "rgba(255,216,184,.26)"); cg.addColorStop(0.6, "rgba(255,200,170,.11)"); cg.addColorStop(1, "rgba(255,200,170,0)"); }
          else { cg.addColorStop(0, "rgba(96,72,128,.26)"); cg.addColorStop(0.6, "rgba(96,72,128,.11)"); cg.addColorStop(1, "rgba(96,72,128,0)"); }
          c.fillStyle = cg; c.beginPath(); c.ellipse(px2, py2, pr2, pr2 * 0.42, 0, 0, 6.283); c.fill();
        }
      }
    }
  }

  function drawTitleScene(t) {
    var c = ctx, w = W, h = H;
    c.setTransform(DPR, 0, 0, DPR, 0, 0);
    c.save();
    /* slow camera drift around the launch pad */
    var zoom = 1.035 + Math.sin(t * 0.1) * 0.012;
    c.translate(w * 0.68, h * 0.58); c.scale(zoom, zoom); c.translate(-w * 0.68, -h * 0.58 - Math.sin(t * 0.17) * 4);
    drawTitleSky(c, w, h, t);
    /* mountain ridges */
    function ridge(base, amp, col, seed) {
      c.fillStyle = col; c.beginPath(); c.moveTo(-40, h + 40);
      for (var x = -40; x <= w + 40; x += 24) { var yv = base - Math.sin(x * 0.006 + seed) * amp - Math.sin(x * 0.017 + seed * 2.3) * amp * 0.45 - Math.sin(x * 0.04 + seed) * amp * 0.12; c.lineTo(x, yv); }
      c.lineTo(w + 40, h + 40); c.closePath(); c.fill();
    }
    ridge(h * 0.775, h * 0.095, "#4a3563", 1.2);
    ridge(h * 0.775, h * 0.055, "#3a2c54", 9.2);
    ridge(h * 0.82, h * 0.065, "#2a2848", 3.4);
    ridge(h * 0.875, h * 0.035, "#171f3a", 5.1);
    /* lake with shimmering sun path */
    var lake = c.createLinearGradient(0, h * 0.84, 0, h); lake.addColorStop(0, "rgba(255,160,100,.38)"); lake.addColorStop(0.4, "rgba(60,50,96,.75)"); lake.addColorStop(1, "rgba(10,18,40,.96)");
    c.fillStyle = lake; c.fillRect(-40, h * 0.84, w + 80, h * 0.2);
    var sx = w * 0.7;
    for (var rf = 0; rf < 10; rf++) {
      var rw = 130 - rf * 10, rx = sx - rw / 2 + Math.sin(t * 1.1 + rf * 0.8) * 6, ryy = h * 0.853 + rf * 8.4;
      c.fillStyle = "rgba(255,205,150," + (0.1 + 0.05 * Math.sin(t * 1.3 + rf)) + ")"; roundRect(c, rx, ryy, rw, 2.2, 1); c.fill();
    }
    /* headland + launch complex on the right */
    c.fillStyle = "#101529"; c.beginPath(); c.moveTo(w * 0.5, h); c.quadraticCurveTo(w * 0.58, h * 0.865, w * 0.72, h * 0.858); c.quadraticCurveTo(w * 0.86, h * 0.852, w + 40, h * 0.875); c.lineTo(w + 40, h + 40); c.lineTo(w * 0.5, h + 40); c.closePath(); c.fill();
    c.fillStyle = "rgba(40,52,86,.55)"; c.beginPath(); c.moveTo(w * 0.62, h * 0.868); c.quadraticCurveTo(w * 0.74, h * 0.846, w + 40, h * 0.868); c.lineTo(w + 40, h * 0.875); c.quadraticCurveTo(w * 0.8, h * 0.856, w * 0.62, h * 0.868); c.fill();
    /* launch complex */
    var px = w * 0.74, baseY = h * 0.868;
    var pxPerM = clamp(h / 720 * 27, 15, 30);
    drawLaunchComplex(c, px, baseY, t, { pxPerM: pxPerM });
    /* drifting warm embers */
    for (var em = 0; em < 16; em++) {
      var ep = (t * 0.05 + em * 0.137) % 1, ex = px - 180 + Math.sin(em * 9.7 + t * 0.6) * 150 + ep * 120, ey = baseY - 20 - ep * h * 0.35;
      c.fillStyle = "rgba(255,190,120," + (0.5 * (1 - ep)) + ")"; c.beginPath(); c.arc(ex, ey, 1.3 + (em % 3) * 0.5, 0, 6.283); c.fill();
    }
    c.restore();
    /* soft foreground haze */
    var fg = c.createLinearGradient(0, h * 0.86, 0, h); fg.addColorStop(0, "rgba(6,10,22,0)"); fg.addColorStop(1, "rgba(6,10,22,.85)"); c.fillStyle = fg; c.fillRect(0, h * 0.86, w, h * 0.14);
    var vg = c.createLinearGradient(0, 0, w * 0.62, 0); vg.addColorStop(0, "rgba(4,8,18,.55)"); vg.addColorStop(0.7, "rgba(4,8,18,.18)"); vg.addColorStop(1, "rgba(4,8,18,0)"); c.fillStyle = vg; c.fillRect(0, 0, w * 0.62, h);
  }

  /* ------------------------------------------------------------ career intro cinematic */
  var careerIntro = null;
  function playCareerIntro(kind, after) {
    careerIntro = { t: 0, dur: 2.45, kind: kind || "career", after: after, skipAt: 0.12 };
    hide("title");
    A.sfx("whoosh");
    try { A.init(); } catch (e) {}
  }
  function endCareerIntro() {
    if (!careerIntro) return;
    var f = careerIntro.after;
    careerIntro = null;
    show("title");
    if (f) f();
  }
  function skipCareerIntro() {
    if (careerIntro && careerIntro.t >= careerIntro.skipAt) endCareerIntro();
  }
  function drawCareerIntro(t) {
    var c = ctx, w = W, h = H, ci = careerIntro;
    var el = ci.t, k = clamp(el / ci.dur, 0, 1);
    c.setTransform(DPR, 0, 0, DPR, 0, 0);
    c.save();
    var zoom = 1.07 - easeOutCubic(k) * 0.07;
    c.translate(w * 0.68, h * 0.62); c.scale(zoom, zoom); c.translate(-w * 0.68, -h * 0.62 + (1 - easeOutCubic(k)) * -14 + Math.sin(el * 2.2) * 1.2);
    drawTitleSky(c, w, h, t);
    function ridge(base, amp, col, seed) {
      c.fillStyle = col; c.beginPath(); c.moveTo(-60, h + 60);
      for (var x = -60; x <= w + 60; x += 24) { var yv = base - Math.sin(x * 0.006 + seed) * amp - Math.sin(x * 0.017 + seed * 2.3) * amp * 0.45; c.lineTo(x, yv); }
      c.lineTo(w + 60, h + 60); c.closePath(); c.fill();
    }
    ridge(h * 0.775, h * 0.095, "#4a3563", 1.2); ridge(h * 0.82, h * 0.065, "#2a2848", 3.4); ridge(h * 0.875, h * 0.035, "#171f3a", 5.1);
    var lake = c.createLinearGradient(0, h * 0.84, 0, h); lake.addColorStop(0, "rgba(255,160,100,.38)"); lake.addColorStop(0.4, "rgba(60,50,96,.75)"); lake.addColorStop(1, "rgba(10,18,40,.96)");
    c.fillStyle = lake; c.fillRect(-60, h * 0.84, w + 120, h * 0.2);
    c.fillStyle = "#101529"; c.beginPath(); c.moveTo(w * 0.4, h); c.quadraticCurveTo(w * 0.52, h * 0.865, w * 0.7, h * 0.858); c.quadraticCurveTo(w * 0.86, h * 0.852, w + 60, h * 0.875); c.lineTo(w + 60, h + 60); c.lineTo(w * 0.4, h + 60); c.closePath(); c.fill();
    var px = w * 0.68, baseY = h * 0.868, pxPerM = clamp(Math.min(w, h * 1.3) / 720 * 28, 14, 30);
    drawLaunchComplex(c, px, baseY, t, { pxPerM: pxPerM, design: state.design.stack.length ? state.design : D.starterDesign() });
    c.restore();
    /* fade from / to black */
    var fade = Math.max(0, 1 - el / 0.4) + Math.max(0, (el - (ci.dur - 0.3)) / 0.3);
    if (fade > 0) { c.fillStyle = "rgba(4,7,16," + clamp(fade, 0, 1) + ")"; c.fillRect(0, 0, w, h); }
    /* letterbox */
    var bar = easeOutCubic(clamp(el / 0.35, 0, 1)) * Math.min(64, h * 0.09);
    c.fillStyle = "#03060e"; c.fillRect(0, 0, w, bar); c.fillRect(0, h - bar, w, bar);
    /* title cards */
    c.textAlign = "center";
    var small = Math.max(10, Math.round(Math.min(w, h) * 0.016));
    var big = Math.round(clamp(Math.min(w * 0.075, h * 0.105), 26, 62));
    var kindText = ci.kind === "sandbox" ? ["SANDBOX CLEARANCE", "Every part unlocked. The sky is the limit."]
      : (ci.kind === "resume" ? ["WELCOME BACK, FLIGHT DIRECTOR", "Rolling out your saved rocket to the hangar."]
        : ["KESTREL I · CLEARED FOR ASSEMBLY", "Rolling out to the Vehicle Assembly Building."]);
    function fitFont(text, weight, family, size, maxW) {
      c.font = weight + " " + size + "px " + family;
      var tw = c.measureText(text).width;
      if (tw > maxW) { size = Math.max(10, Math.floor(size * maxW / tw)); c.font = weight + " " + size + "px " + family; }
      return size;
    }
    function card(alpha, eyebrow, title, sub) {
      if (alpha <= 0.01) return;
      c.save(); c.globalAlpha = alpha;
      var pw = Math.min(w * 0.92, 860), maxTW = pw - 56;
      var eyeS = fitFont(eyebrow, "800", "ui-monospace,monospace", small, maxTW);
      var bigS = fitFont(title, "900", "ui-sans-serif,system-ui,sans-serif", big, maxTW);
      var smallS = fitFont(sub, "600", "ui-sans-serif,system-ui,sans-serif", Math.round(small * 1.08), maxTW);
      var padTop = eyeS * 1.7, padBot = smallS * 1.25;
      var ph = padTop + bigS * 1.08 + smallS * 1.5 + padBot, cyy = h * 0.5, top = cyy - ph / 2;
      c.fillStyle = "rgba(5,9,20,.72)"; roundRect(c, w * 0.5 - pw / 2, top, pw, ph, 18); c.fill();
      c.strokeStyle = "rgba(255,180,84,.4)"; c.lineWidth = 1.5; c.stroke();
      c.fillStyle = "#8fe9f5"; c.font = "800 " + eyeS + "px ui-monospace,monospace"; c.fillText(eyebrow, w * 0.5, top + padTop);
      c.fillStyle = "#fff6e4"; c.font = "900 " + bigS + "px ui-sans-serif,system-ui,sans-serif"; c.fillText(title, w * 0.5, top + padTop + bigS * 0.98);
      c.fillStyle = "#ffd9a2"; c.font = "600 " + smallS + "px ui-sans-serif,system-ui,sans-serif"; c.fillText(sub, w * 0.5, top + ph - padBot);
      c.restore();
    }
    var a1 = clamp(el / 0.28, 0, 1) * clamp((0.95 - el) / 0.22, 0, 1);
    var a2 = clamp((el - 0.95) / 0.25, 0, 1) * clamp((ci.dur + 0.2 - el) / 0.25, 0, 1);
    if (el < 0.95) card(a1, "VERDANT SPACE AGENCY · LAUNCH COMPLEX ONE", "STARLIFT PROGRAMME", "Mission day · dawn on the pad");
    else card(a2, "VEHICLE ASSEMBLY BUILDING", kindText[0], kindText[1]);
    if (el >= 1.25) {
      var prog = clamp((el - 1.25) / (ci.dur - 1.35), 0, 1), pw = Math.min(w * 0.5, 360);
      c.fillStyle = "rgba(255,255,255,.14)"; roundRect(c, w * 0.5 - pw / 2, h * 0.64, pw, 4, 2); c.fill();
      c.fillStyle = "#ffb454"; roundRect(c, w * 0.5 - pw / 2, h * 0.64, pw * prog, 4, 2); c.fill();
    }
    /* skip hint */
    c.fillStyle = "rgba(220,232,255,.6)"; c.font = "600 " + Math.max(10, small * 0.92) + "px ui-monospace,monospace";
    if (w < 620) { c.textAlign = "center"; c.fillText("TAP TO SKIP", w * 0.5, h - bar - 16); }
    else { c.textAlign = "right"; c.fillText("CLICK OR PRESS SPACE TO SKIP", w - 18, h - bar - 14); }
    c.textAlign = "left";
  }

  /* ------------------------------------------------------------ cinematic card overlay */
  function showCineCard(kind, title, sub, foot, ms) {
    var el = $("cineCard"); if (!el) return;
    var flag = '<div class="cc-flag" aria-hidden="true"><svg viewBox="0 0 120 150" width="96" height="120"><rect x="56" y="10" width="6" height="132" rx="3" fill="#dfe7f5"/><circle cx="59" cy="9" r="5" fill="#ffb454"/><path class="cc-cloth" d="M62 22 C78 14 92 30 112 22 L112 58 C92 66 78 50 62 58 Z" fill="#ffb454"/><path class="cc-cloth" d="M62 22 C78 14 92 30 112 22 L112 34 C92 42 78 26 62 34 Z" fill="#ff6b4a"/><circle cx="90" cy="40" r="7" fill="#1c2742"/><circle cx="90" cy="40" r="3" fill="#5fe3f0"/></svg></div>';
    el.className = "cine-card " + kind;
    el.innerHTML = '<div class="cc-bar top"></div><div class="cc-bar bot"></div>' + (kind === "cinder" ? flag : "") +
      '<div class="cc-body"><span class="cc-eyebrow">' + esc(kind === "cinder" ? "MOON LANDING · CINDER" : (kind === "crash" ? "FLIGHT ANOMALY" : "CONTRACT COMPLETE · VSA")) + '</span>' +
      '<b class="cc-title">' + esc(title) + '</b><span class="cc-sub">' + esc(sub || "") + '</span>' +
      (foot ? '<span class="cc-foot">' + esc(foot) + "</span>" : "") + '</div>';
    void el.offsetWidth;
    el.classList.add("show");
    if (cineCardLast) clearTimeout(cineCardLast);
    cineCardLast = setTimeout(function () { el.classList.remove("show"); }, ms || 3000);
  }
  var cineCardLast = null;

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
      if (!landedEvent) showCineCard("contract", c.name, c.goal, "+" + fmtNum(c.reward) + " funds" + ((c.unlock && c.unlock.length) ? " · unlocked " + c.unlock.map(function (u) { return PARTS[u].name; }).join(", ") : ""), 2700);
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
    showCineCard("cinder", "CINDER TOUCHED DOWN", "The flag is planted. Verdant hangs in the sky.", "CAMPAIGN COMPLETE · STARLIFT PROGRAMME", 3600);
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
  function checkMilestones() {
    if (!sim || !sim.active) return;
    var s = sim.summary();
    if (s.inCinderSOI) {
      if (!milestones.cinder && s.relAlt > 800) { milestones.cinder = true; toast("Entering Cinder space. Line up a gentle descent.", "good"); A.sfx("chime"); }
      return;
    }
    if (!milestones.k1 && s.alt > 1000) { milestones.k1 = true; toast("1 km · through the cloud deck.", ""); }
    if (!milestones.k5 && s.alt > 5000) { milestones.k5 = true; toast("5 km · First Flight altitude reached.", "good"); A.sfx("chime"); }
    if (!milestones.mach && s.speed > 340 && s.alt < 18000) { milestones.mach = true; toast("Mach 1 · supersonic.", ""); }
    if (!milestones.maxq && s.alt > 8500 && s.alt < 30000 && s.speed > 520) { milestones.maxq = true; toast("Max Q passed · the air is thinning.", ""); }
    if (!milestones.k70 && s.alt > 70000) { milestones.k70 = true; toast("70 km · the space line.", "good"); A.sfx("chime"); }
    if (!milestones.orbit && !s.escape && s.pe >= 70000 && s.apo >= 70000) { milestones.orbit = true; toast("Orbit achieved · apoapsis and periapsis above 70 km.", "good"); A.sfx("fanfare"); }
  }
  function updateFlight(dt) {
    if (!sim) return;
    if (sim.landed && sim.landedOn === "cinder") flagT += dt;
    if (launchCine.active) {
      launchCine.t += dt;
      if (launchCine.t >= launchCine.dur) {
        launchCine.active = false; setCineHud(false);
        banner("LIFTOFF", "Hold the climb past 5 km, then cut throttle and open the chute to bring the crew home.", 3400);
      }
    }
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
      if (ev.type === "liftoff") {
        if (launchCine.active) { A.sfx("liftoff"); if (launchCine.t < 0.6) launchCine.t = 0.6; }
        else { banner("LIFTOFF", "The clamps are away. Hold the climb, then cut throttle and let the chute bring you home.", 2600); A.sfx("launch"); }
      }
      else if (ev.type === "stage") { A.sfx("stage"); toast("Stage separated. Next engine lit.", "good"); for (var k = 0; k < 12; k++) spawnSpark(W * 0.5 + (Math.random() - 0.5) * 60, H * 0.56 + 20, (Math.random() - 0.5) * 180, 40 + Math.random() * 120, "255,196,107", 0.7); }
      else if (ev.type === "boosterDrop") { A.sfx("stage"); toast("Alder boosters away.", "good"); for (var k2 = 0; k2 < 10; k2++) spawnSpark(W * 0.5 + (Math.random() - 0.5) * 90, H * 0.56 + 10, (Math.random() - 0.5) * 220, 30 + Math.random() * 100, "255,180,84", 0.7); }
      else if (ev.type === "chute") { A.sfx("chute"); toast("Canopy Chute deployed. Hold steady for a soft landing.", "good"); }
      else if (ev.type === "landed") { handleLanding(ev); return; }
      else if (ev.type === "crashed") { handleLanding(ev); return; }
    }
    if (sim.active) {
      checkContracts(null, dt);
      checkMilestones();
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
      if (launchCine.active) { launchCine.active = false; setCineHud(false); }
      showResults("crashed");
      return;
    }
    var newly = checkContracts(ev, 0);
    A.setThrust(0, false);
    if (launchCine.active) { launchCine.active = false; setCineHud(false); }
    flagT = 0;
    var type = ev.on === "cinder" ? (ev.uncrewed ? "probe_landed" : "cinder_landed") : "recovered";
    if (ev.on === "cinder" && !ev.uncrewed) {
      var reward = 0; for (var nw = 0; nw < newly.length; nw++) reward += newly[nw].reward;
      showCineCard("cinder", "TOUCHDOWN ON CINDER", "The flag is planted. Verdant hangs in the sky.", state.victory ? "CAMPAIGN COMPLETE · STARLIFT PROGRAMME" : (reward ? "+" + fmtNum(reward) + " funds · contract paid" : "Moon landing logged"), 3400);
    } else if (ev.on === "verdant" && newly.length) {
      var reward2 = 0; for (var nw2 = 0; nw2 < newly.length; nw2++) reward2 += newly[nw2].reward;
      showCineCard("contract", newly[newly.length - 1].name, "Contract signed off at recovery.", "+" + fmtNum(reward2) + " funds", 3000);
    }
    if (state.victory) { showVictory(); return; }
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
    setCls("hudMapBtn", "on", state.mapView);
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
    var flick = 0.9 + 0.09 * Math.sin(t * 42) + 0.05 * Math.sin(t * 71 + 1.3);
    var len = (1.25 + throttle * 2.9) * pxPerM * flick;
    var w = 0.55 * pxPerM * (0.8 + throttle * 0.5);
    c.save(); c.globalCompositeOperation = "lighter";
    /* soft outer glow */
    var glow = c.createRadialGradient(0, len * 0.16, 1, 0, len * 0.16, len * 1.25);
    glow.addColorStop(0, "rgba(255,196,120,.55)"); glow.addColorStop(0.45, "rgba(255,130,64,.22)"); glow.addColorStop(1, "rgba(255,120,60,0)");
    c.fillStyle = glow; c.beginPath(); c.arc(0, len * 0.16, len * 1.25, 0, 6.283); c.fill();
    /* outer plume */
    var g = c.createLinearGradient(0, 0, 0, len); g.addColorStop(0, "rgba(255,252,232,.96)"); g.addColorStop(0.2, "rgba(255,216,124,.96)"); g.addColorStop(0.55, "rgba(255,124,62,.8)"); g.addColorStop(1, "rgba(255,70,40,0)");
    c.fillStyle = g; c.beginPath(); c.moveTo(-w * 0.55, 0); c.quadraticCurveTo(-w * 1.0, len * 0.42, -w * 0.16, len * 0.86); c.quadraticCurveTo(0, len * 1.06, w * 0.16, len * 0.86); c.quadraticCurveTo(w * 1.0, len * 0.42, w * 0.55, 0); c.closePath(); c.fill();
    /* inner blue-white core */
    var ig = c.createLinearGradient(0, 0, 0, len * 0.7); ig.addColorStop(0, "rgba(240,252,255,.95)"); ig.addColorStop(0.5, "rgba(160,228,255,.8)"); ig.addColorStop(1, "rgba(120,200,255,0)");
    c.fillStyle = ig; c.beginPath(); c.moveTo(-w * 0.26, 0); c.quadraticCurveTo(-w * 0.3, len * 0.26, 0, len * 0.66); c.quadraticCurveTo(w * 0.3, len * 0.26, w * 0.26, 0); c.closePath(); c.fill();
    /* shock diamonds */
    for (var d = 0; d < 4; d++) {
      var dy = len * (0.12 + d * 0.13), da = 0.55 - d * 0.11, dw = w * (0.3 - d * 0.045), dh = len * 0.05;
      c.fillStyle = "rgba(255,248,220," + Math.max(0, da) + ")";
      c.beginPath(); c.ellipse(0, dy, Math.max(1, dw), Math.max(1, dh), 0, 0, 6.283); c.fill();
    }
    /* hot spots at the nozzle */
    c.fillStyle = "rgba(255,255,245,.9)"; c.beginPath(); c.ellipse(0, 0, w * 0.5, Math.max(2, pxPerM * 0.14), 0, 0, 6.283); c.fill();
    /* escaping sparks */
    for (var sp = 0; sp < 4; sp++) {
      var spx = (Math.sin(t * 31 + sp * 2.4) * 0.5) * w * 1.3, spy = len * (0.3 + ((t * 2.3 + sp * 0.37) % 1) * 0.65);
      c.fillStyle = "rgba(255,210,140,.7)"; c.beginPath(); c.arc(spx, spy, Math.max(1, pxPerM * 0.05), 0, 6.283); c.fill();
    }
    c.restore();
  }
  function drawChute(c, cx, cy, rocketH, s, t) {
    if (!s.chuteDeployed) return;
    var open = clamp(s.chuteOpen, 0, 1);
    var m = clamp(Math.min(W, H) / 720, 0.8, 1.2);
    var cw = (30 + 52 * open) * m, ch = (14 + 34 * open) * m;
    var sway = Math.sin(t * 1.7) * 6 * open;
    var topY = cy - rocketH - 20 - 56 * open;
    c.save();
    c.strokeStyle = "rgba(240,235,220,.75)"; c.lineWidth = 1.5;
    for (var i = -3; i <= 3; i++) { c.beginPath(); c.moveTo(cx + i * 2.5, cy - rocketH + 2); c.lineTo(cx + sway + i * cw * 0.16, topY + ch * 0.62); c.stroke(); }
    c.translate(sway, 0);
    var g = c.createLinearGradient(cx - cw, topY, cx + cw, topY + ch); g.addColorStop(0, "#ffe2ac"); g.addColorStop(0.4, "#ffb454"); g.addColorStop(0.72, "#f2764c"); g.addColorStop(1, "#f4f1e6");
    c.fillStyle = g; c.strokeStyle = "rgba(28,16,8,.6)"; c.lineWidth = 2;
    c.beginPath(); c.moveTo(cx - cw, topY + ch * 0.72); c.quadraticCurveTo(cx - cw * 0.82, topY - ch * 0.36, cx, topY - ch * 0.28); c.quadraticCurveTo(cx + cw * 0.82, topY - ch * 0.36, cx + cw, topY + ch * 0.72);
    for (var k = 2; k >= -2; k--) { c.quadraticCurveTo(cx + k * cw * 0.3 + cw * 0.1, topY + ch * 0.42, cx + k * cw * 0.34, topY + ch * 0.74); }
    c.closePath(); c.fill(); c.stroke();
    /* canopy gores */
    c.strokeStyle = "rgba(90,30,12,.35)"; c.lineWidth = 1.4;
    for (var gore = -2; gore <= 2; gore++) { c.beginPath(); c.moveTo(cx + gore * cw * 0.07, topY - ch * 0.24); c.quadraticCurveTo(cx + gore * cw * 0.28, topY + ch * 0.2, cx + gore * cw * 0.34, topY + ch * 0.72); c.stroke(); }
    c.fillStyle = "rgba(255,255,255,.32)"; c.beginPath(); c.ellipse(cx - cw * 0.34, topY + ch * 0.06, cw * 0.22, ch * 0.14, -0.5, 0, 6.283); c.fill();
    c.restore();
  }
  function drawRocketAt(c, cx, cy, s, t) {
    var cinder = s.inCinderSOI;
    var rs = rocketScaleFor(cinder ? s.relAlt : s.alt, cinder);
    var pxPerM = 21 * rs;
    var vd = visualDesign(sim);
    var hM = 0, i; vd.stack.forEach(function (q) { var p = PARTS[q.id]; if (p) hM += p.h; });
    var rocketH = hM * pxPerM;
    var info = sim.engineInfo();
    var burning = s.active && s.throttle > 0.02 && info.thrust > 0 && s.fuelRemaining > 0.0001;
    var relAlt = cinder ? s.relAlt : s.alt;
    var speed = cinder ? s.relSpeed : s.speed;
    var jx = burning ? (Math.sin(t * 61) + Math.sin(t * 37)) * 0.5 : 0;
    var rotJ = burning ? Math.sin(t * 43) * 0.005 : 0;
    c.save(); c.translate(cx + jx, cy); c.rotate(s.angle + rotJ);
    if (burning) {
      drawFlame(c, pxPerM, s.throttle, t, true);
    }
    /* reentry plasma glow */
    if (!cinder && s.alt < 8000 && s.alt > 300 && s.vs < -60 && speed > 180) {
      var heat = clamp((speed - 180) / 500, 0, 1);
      var hg = c.createRadialGradient(0, -rocketH * 0.2, 2, 0, -rocketH * 0.2, rocketH * 1.15);
      hg.addColorStop(0, "rgba(255,190,110," + (0.55 * heat) + ")"); hg.addColorStop(0.5, "rgba(255,110,60," + (0.28 * heat) + ")"); hg.addColorStop(1, "rgba(255,90,40,0)");
      c.fillStyle = hg; c.beginPath(); c.arc(0, -rocketH * 0.2, rocketH * 1.15, 0, 6.283); c.fill();
    }
    drawRocket(c, vd, pxPerM, { hot: burning });
    /* landing legs when low or landed near a surface */
    if ((relAlt < 55 && (cinder || s.landed)) && (s.landed || (cinder ? s.relAlt < 80 : s.alt < 80))) {
      var leg = clamp(1 - relAlt / 80, 0, 1);
      c.strokeStyle = "#9aa6be"; c.lineWidth = Math.max(1.6, pxPerM * 0.11); c.lineCap = "round";
      c.beginPath(); c.moveTo(-pxPerM * 0.5, -rocketH * 0.06); c.lineTo(-pxPerM * (0.6 + leg * 0.55), pxPerM * (0.18 + leg * 0.25)); c.stroke();
      c.beginPath(); c.moveTo(pxPerM * 0.5, -rocketH * 0.06); c.lineTo(pxPerM * (0.6 + leg * 0.55), pxPerM * (0.18 + leg * 0.25)); c.stroke();
      c.fillStyle = "#3a4358"; c.beginPath(); c.ellipse(-pxPerM * (0.6 + leg * 0.55), pxPerM * (0.2 + leg * 0.26), pxPerM * 0.16, pxPerM * 0.06, 0, 0, 6.283); c.fill(); c.beginPath(); c.ellipse(pxPerM * (0.6 + leg * 0.55), pxPerM * (0.2 + leg * 0.26), pxPerM * 0.16, pxPerM * 0.06, 0, 0, 6.283); c.fill();
    }
    c.restore();
    /* transonic vapor cone */
    if (!cinder && s.alt > 400 && s.alt < 17000 && speed > 270 && s.alt < 17000) {
      var cone = clamp((speed - 270) / 120, 0, 1) * (1 - clamp((s.alt - 12000) / 5000, 0, 1));
      c.save(); c.translate(cx, cy); c.rotate(s.angle);
      c.strokeStyle = "rgba(235,245,255," + (0.4 * cone) + ")"; c.lineWidth = 2;
      for (var vc = 0; vc < 3; vc++) { c.beginPath(); c.ellipse(0, -rocketH * (0.42 + vc * 0.1), pxPerM * (0.9 - vc * 0.16), pxPerM * 0.22, 0, Math.PI * 0.08, Math.PI * 0.92); c.stroke(); }
      c.restore();
    }
    if (!s.inCinderSOI && (s.landed || s.alt < 120)) {
      /* landing dust */
      if (s.landed && s.landedOn === "verdant") {
        for (var dd = 0; dd < 5; dd++) { c.fillStyle = "rgba(235,228,215,.14)"; c.beginPath(); c.ellipse(cx + (dd - 2) * 26, cy + 16, 34 - dd * 3, 9, 0, 0, 6.283); c.fill(); }
      }
    }
    drawChute(c, cx, cy, rocketH, s, t);
  }
  function drawPad(c, cx, groundY, scale, t, opts) {
    opts = opts || {};
    c.save(); c.translate(cx, groundY); c.scale(scale, scale);
    /* distant ridge + green belt behind the pad */
    var gg = c.createLinearGradient(0, 0, 0, 300); gg.addColorStop(0, "#2b3a56"); gg.addColorStop(0.25, "#1d2a44"); gg.addColorStop(1, "#0b1020"); c.fillStyle = gg; c.fillRect(-W * 2, 0, W * 4, 700);
    /* grass + service road */
    c.fillStyle = "#1c2c3a"; c.fillRect(-W * 2, -6, W * 4, 10);
    c.fillStyle = "#3a3f55"; c.fillRect(-W * 2, -4, W * 4, 5);
    c.fillStyle = "rgba(255,180,84,.55)"; for (var rd = -W * 2; rd < W * 2; rd += 70) c.fillRect(rd, -1.5, 30, 2);
    /* fence posts */
    c.strokeStyle = "rgba(150,170,205,.5)"; c.lineWidth = 2;
    for (var fp = -420; fp <= 420; fp += 42) { if (Math.abs(fp) < 150) continue; c.beginPath(); c.moveTo(fp, -4); c.lineTo(fp, -24); c.stroke(); }
    /* concrete pad with flame trench */
    c.fillStyle = "#1a2238"; c.beginPath(); c.moveTo(-178, 2); c.lineTo(-128, -18); c.lineTo(128, -18); c.lineTo(178, 2); c.closePath(); c.fill();
    c.fillStyle = "#2c3856"; c.fillRect(-128, -24, 256, 8); c.fillStyle = "rgba(255,180,84,.75)"; c.fillRect(-118, -18, 236, 3);
    c.fillStyle = "#0b1020"; roundRect(c, -30, -16, 60, 15, 4); c.fill();
    /* hazard stripes on pad edge */
    c.fillStyle = "rgba(255,180,84,.5)"; for (var hs = -120; hs < 120; hs += 22) c.fillRect(hs, -23, 11, 2);
    /* water tower */
    var wtx = -214, wty = -166;
    c.strokeStyle = "rgba(160,180,215,.6)"; c.lineWidth = 3; c.beginPath(); c.moveTo(wtx - 14, -4); c.lineTo(wtx - 9, wty); c.moveTo(wtx + 14, -4); c.lineTo(wtx + 9, wty); c.stroke();
    c.lineWidth = 1.3; for (var wb2 = 0; wb2 < 4; wb2++) { var wy1 = -10 - wb2 * 38, wy2 = -48 - wb2 * 38; c.beginPath(); c.moveTo(wtx - 13 + wb2 * 1.2, wy1); c.lineTo(wtx + 13 - (wb2 + 1) * 1.1, wy2); c.moveTo(wtx + 13 - wb2 * 1.2, wy1); c.lineTo(wtx - 13 + (wb2 + 1) * 1.1, wy2); c.stroke(); }
    var wtg = c.createLinearGradient(wtx - 26, 0, wtx + 26, 0); wtg.addColorStop(0, "#dfe7f5"); wtg.addColorStop(0.5, "#9fb0cb"); wtg.addColorStop(1, "#4e5b76");
    c.fillStyle = wtg; c.beginPath(); c.arc(wtx, wty - 20, 27, 0, 6.283); c.fill();
    c.fillStyle = "#c0503a"; c.beginPath(); c.moveTo(wtx - 27, wty - 28); c.lineTo(wtx, wty - 48); c.lineTo(wtx + 27, wty - 28); c.closePath(); c.fill();
    /* fuel tanks */
    c.fillStyle = "#b7c3d8"; roundRect(c, 186, -48, 24, 46, 9); c.fill(); roundRect(c, 214, -40, 20, 38, 8); c.fill();
    c.fillStyle = "#ffb454"; c.fillRect(188, -32, 20, 4); c.fillRect(216, -26, 16, 4);
    /* hangar */
    var hx = 250, hy = 0;
    c.fillStyle = "#1d2740"; roundRect(c, hx, hy - 76, 150, 76, 4); c.fill();
    c.fillStyle = "#263350"; c.beginPath(); c.moveTo(hx - 8, hy - 76); c.lineTo(hx + 34, hy - 106); c.lineTo(hx + 150, hy - 106); c.lineTo(hx + 158, hy - 76); c.closePath(); c.fill();
    c.fillStyle = Math.sin(t * 3) > 0.6 ? "#9fd6ff" : "#ffd489"; for (var hw2 = 0; hw2 < 4; hw2++) c.fillRect(hx + 12 + hw2 * 22, hy - 54, 12, 10);
    c.fillStyle = "#3b4d70"; roundRect(c, hx + 72, hy - 58, 62, 58, 2); c.fill();
    /* lightning masts */
    function mast(mx) {
      c.strokeStyle = "rgba(170,188,222,.55)"; c.lineWidth = 2.4; c.beginPath(); c.moveTo(mx, -4); c.lineTo(mx, -320); c.stroke();
      c.lineWidth = 1; for (var lm = 0; lm < 8; lm++) { c.beginPath(); c.moveTo(mx - 6, -8 - lm * 38); c.lineTo(mx + 6, -46 - lm * 38); c.moveTo(mx + 6, -8 - lm * 38); c.lineTo(mx - 6, -46 - lm * 38); c.stroke(); }
      var blink = Math.sin(t * 2.5 + mx) > 0.35;
      c.fillStyle = blink ? "#ff6b4a" : "#6d2a20"; c.beginPath(); c.arc(mx, -324, 4.5, 0, 6.283); c.fill();
      if (blink) { var bg2 = c.createRadialGradient(mx, -324, 1, mx, -324, 24); bg2.addColorStop(0, "rgba(255,110,74,.6)"); bg2.addColorStop(1, "rgba(255,110,74,0)"); c.fillStyle = bg2; c.beginPath(); c.arc(mx, -324, 24, 0, 6.283); c.fill(); }
    }
    mast(-176); mast(150);
    /* gantry tower with lattice + swing arms */
    var gx = -98, gy = -8;
    c.strokeStyle = "rgba(180,198,230,.65)"; c.lineWidth = 3.2; c.beginPath(); c.moveTo(gx, gy); c.lineTo(gx, -248); c.moveTo(gx + 28, gy); c.lineTo(gx + 28, -248); c.stroke();
    c.lineWidth = 1.4; for (var gb = 0; gb < 10; gb++) { var yy3 = gy - 14 - gb * 24; c.beginPath(); c.moveTo(gx, yy3); c.lineTo(gx + 14, yy3 - 12); c.lineTo(gx + 28, yy3); c.moveTo(gx + 28, yy3 - 12); c.lineTo(gx + 14, yy3 - 24); c.lineTo(gx, yy3 - 12); c.stroke(); }
    c.fillStyle = "rgba(18,28,52,.85)"; c.fillRect(gx + 9, -228, 10, 208);
    for (var bcn = 0; bcn < 4; bcn++) { var bl = Math.sin(t * 2.4 + bcn * 1.5) > 0.3; c.fillStyle = bl ? "#ff6b4a" : "#6d2a20"; c.beginPath(); c.arc(gx + 14, -30 - bcn * 58, 3.2, 0, 6.283); c.fill(); if (bl) { c.fillStyle = "rgba(255,107,74,.25)"; c.beginPath(); c.arc(gx + 14, -30 - bcn * 58, 9, 0, 6.283); c.fill(); } }
    for (var am = 0; am < 3; am++) { var ay3 = -92 - am * 54; c.strokeStyle = "rgba(200,214,240,.6)"; c.lineWidth = 4; c.beginPath(); c.moveTo(gx + 28, ay3); c.lineTo(-42 - am * 6, ay3); c.stroke(); c.strokeStyle = "rgba(255,180,84,.65)"; c.lineWidth = 1.4; c.beginPath(); c.moveTo(gx + 28, ay3 - 3); c.lineTo(-42 - am * 6, ay3 - 3); c.stroke(); }
    /* floodlight poles */
    for (var fl2 = -1; fl2 <= 1; fl2 += 2) {
      var lx = fl2 * 152, ly = -86;
      c.strokeStyle = "rgba(160,180,215,.6)"; c.lineWidth = 2.4; c.beginPath(); c.moveTo(lx, -4); c.lineTo(lx, ly); c.stroke();
      c.fillStyle = "#ffe7b0"; roundRect(c, lx - 8, ly - 6, 16, 8, 2); c.fill();
      var beam = c.createLinearGradient(lx, ly, 0, -70); beam.addColorStop(0, "rgba(255,220,150,.16)"); beam.addColorStop(1, "rgba(255,220,150,0)");
      c.fillStyle = beam; c.beginPath(); c.moveTo(lx - 8, ly); c.lineTo(lx + 8, ly); c.lineTo(fl2 * -10 + 16, -20); c.lineTo(fl2 * -10 - 16, -20); c.closePath(); c.fill();
    }
    /* ignition glow / smoke wisps when opts.ignite */
    if (opts.ignite) {
      var ig = c.createRadialGradient(0, -2, 2, 0, -2, 130); ig.addColorStop(0, "rgba(255,220,160,.85)"); ig.addColorStop(0.35, "rgba(255,140,70,.45)"); ig.addColorStop(1, "rgba(255,90,40,0)");
      c.fillStyle = ig; c.beginPath(); c.ellipse(0, -2, 140, 44, 0, 0, 6.283); c.fill();
    }
    /* cadets at the perimeter */
    drawCadet(c, -146, 0, 0.85, Math.sin(t * 2.2) > 0.2); drawCadet(c, 146, 2, 0.8, Math.sin(t * 1.8 + 1) > 0.4);
    c.restore();
  }
  function drawVerdant(c, w, h, s, t) {
    var alt = s.alt, cy = h * 0.56, cx = w * 0.5;
    var tAlt = clamp(alt / 72000, 0, 1);
    var top = tAlt < 0.5 ? lerpColor([22, 66, 138], [7, 16, 44], tAlt * 2) : lerpColor([7, 16, 44], [1, 3, 10], (tAlt - 0.5) * 2);
    var mid = tAlt < 0.5 ? lerpColor([64, 118, 190], [16, 36, 84], tAlt * 2) : lerpColor([16, 36, 84], [2, 5, 14], (tAlt - 0.5) * 2);
    var bot = tAlt < 0.45 ? lerpColor([250, 198, 146], [120, 140, 180], tAlt / 0.45) : lerpColor([120, 140, 180], [4, 8, 20], (tAlt - 0.45) / 0.55);
    var sky = c.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, rgb(top)); sky.addColorStop(0.58, rgb(mid)); sky.addColorStop(1, rgb(bot));
    c.fillStyle = sky; c.fillRect(0, 0, w, h);
    drawStars(c, w, h, clamp((alt - 9000) / 44000, 0, 1) * 0.95, t);
    /* sun */
    var sx = w * 0.78, sy = h * 0.2 - clamp(alt / 60000, 0, 1) * h * 0.04;
    var sunR = Math.max(w, h) * 0.34;
    var sun = c.createRadialGradient(sx, sy, 2, sx, sy, sunR); sun.addColorStop(0, "rgba(255,246,214,.98)"); sun.addColorStop(0.06, "rgba(255,212,148,.7)"); sun.addColorStop(0.28, "rgba(255,166,106,.18)"); sun.addColorStop(1, "rgba(255,160,100,0)");
    c.fillStyle = sun; c.fillRect(0, 0, w, h);
    c.fillStyle = "#fff7e0"; c.beginPath(); c.arc(sx, sy, Math.max(10, Math.min(w, h) * 0.032), 0, 6.283); c.fill();
    /* soft high cirrus puffs in daylight */
    if (alt < 22000) {
      var cFade = clamp(1 - alt / 22000, 0, 1);
      for (var ci2 = 0; ci2 < 4; ci2++) {
        var cxw = ((ci2 * 0.31 + 0.08 + t * 0.003) % 1.2 - 0.1) * w, cyw = h * (0.1 + (ci2 % 2) * 0.08);
        for (var cp = 0; cp < 4; cp++) {
          c.fillStyle = "rgba(255,255,255," + (0.1 * cFade * (1 - cp * 0.18)) + ")";
          c.beginPath(); c.ellipse(cxw + cp * 34 - 50, cyw + Math.sin(cp * 1.3 + ci2) * 8, 46 - cp * 6, 9 - cp, 0, 0, 6.283); c.fill();
        }
      }
    }
    /* aurora curtains at the edge of space: thin fluttering ribbons */
    if (alt > 55000 && alt < 140000) {
      var aur = clamp((alt - 55000) / 20000, 0, 1) * clamp((140000 - alt) / 25000, 0, 1);
      c.save(); c.globalCompositeOperation = "lighter";
      for (var au = 0; au < 5; au++) {
        c.lineCap = "round";
        for (var pass = 0; pass < 2; pass++) {
          c.strokeStyle = pass ? "rgba(140,255,210," + (0.05 * aur) + ")" : "rgba(90,200,230," + (0.045 * aur) + ")";
          c.lineWidth = pass ? 9 - au : 22 - au * 2;
          c.beginPath();
          for (var ax = 0; ax <= w; ax += 20) {
            var ay = h * (0.14 + au * 0.032) + Math.sin(ax * 0.0055 + t * 0.22 + au * 1.2) * 26 + Math.sin(ax * 0.014 - t * 0.16 + au * 0.7) * 9;
            if (ax === 0) c.moveTo(ax, ay); else c.lineTo(ax, ay);
          }
          c.stroke();
        }
      }
      c.restore();
    }
    /* cloud decks: two-tone puffs with layers */
    var bgZoom = clamp(10 * Math.exp(-alt / 22000), 0.004, 10);
    var layers = [420, 900, 1700, 3000, 4800, 7200, 10500, 14500];
    for (var li = 0; li < layers.length; li++) {
      var la = layers[li], sy2 = cy + (alt - la) * bgZoom;
      if (sy2 < -140 || sy2 > h + 140) continue;
      var fade = clamp(1 - Math.abs(alt - la) / 1100, 0.2, 1) * clamp(1 - alt / 24000, 0, 1);
      for (var k = 0; k < 5; k++) {
        var px = ((k * 0.27 + li * 0.13 + t * 0.004) % 1.2 - 0.1) * w, sc = (0.7 + ((k * 7 + li * 3) % 5) * 0.16) * Math.min(w, h) * 0.06;
        for (var pass = 0; pass < 2; pass++) {
          c.fillStyle = pass ? "rgba(255,248,238," + (0.24 * fade) + ")" : "rgba(150,170,204," + (0.2 * fade) + ")";
          for (var p = 0; p < 5; p++) c.beginPath(), c.ellipse(px + p * sc * 0.8, sy2 + Math.sin(p * 1.7 + li) * sc * 0.12 + (pass ? -sc * 0.07 : sc * 0.09), sc * (1.08 - p * 0.13), sc * (pass ? 0.24 : 0.3), 0, 0, 6.283), c.fill();
        }
      }
    }
    /* ground and launch complex near the site */
    var groundY = cy + alt * bgZoom;
    if (groundY < h + 520) {
      /* distant hills at dawn */
      c.fillStyle = "rgba(34,54,84,.85)"; c.beginPath(); c.moveTo(0, groundY + 2);
      for (var x = 0; x <= w; x += 30) c.lineTo(x, groundY - 30 - Math.sin(x * 0.008 + 1.2) * 26 - Math.sin(x * 0.021) * 12);
      c.lineTo(w, groundY + 2); c.closePath(); c.fill();
      drawPad(c, cx, groundY, clamp(bgZoom / 10, 0.35, 1.2), t, { ignite: !!s.active && s.throttle > 0.05 && alt < 300 });
    }
    /* planet limb + atmosphere at high altitude */
    if (alt > 20000) {
      var hk = clamp((alt - 20000) / 150000, 0, 1);
      var hz = h * 0.66 + hk * h * 0.22;
      var rv = w * 1.6, pcx = w * 0.5 - s.x * 0.00002, pcy = hz + rv;
      /* atmosphere halo */
      var halo = c.createRadialGradient(pcx, pcy, rv - 4, pcx, pcy, rv + 90); halo.addColorStop(0, "rgba(130,222,255,.62)"); halo.addColorStop(0.3, "rgba(90,170,255,.24)"); halo.addColorStop(1, "rgba(80,150,255,0)");
      c.fillStyle = halo; c.beginPath(); c.arc(pcx, pcy, rv + 90, 0, 6.283); c.fill();
      c.save(); c.beginPath(); c.arc(pcx, pcy, rv, 0, 6.283); c.clip();
      var lg = c.createLinearGradient(0, pcy - rv, 0, pcy - rv + 330);
      lg.addColorStop(0, "#d2f3ff"); lg.addColorStop(0.08, "#7ccdea"); lg.addColorStop(0.24, "#3f95cc"); lg.addColorStop(0.52, "#1e5e9e"); lg.addColorStop(0.8, "#0d3162"); lg.addColorStop(1, "#061632");
      c.fillStyle = lg; c.fillRect(pcx - rv, pcy - rv, rv * 2, 360);
      /* continents + cloud swirls just below the limb */
      for (var cb = 0; cb < 9; cb++) {
        var ca = -0.36 + cb * 0.09 + Math.sin(cb * 2.3) * 0.02, crad = rv - 34 - (cb % 3) * 30;
        var ccx = pcx + Math.sin(ca) * crad, ccy = pcy - Math.cos(ca) * crad;
        c.save(); c.translate(ccx, ccy); c.rotate(ca);
        c.fillStyle = cb % 3 === 0 ? "rgba(255,255,255,.5)" : "rgba(104,210,162,.55)";
        c.beginPath(); c.ellipse(0, 0, 70 + (cb % 3) * 44, 11 + (cb % 2) * 6, 0, 0, 6.283); c.fill();
        c.restore();
      }
      var limbShade = c.createLinearGradient(0, pcy - rv, 0, pcy - rv + 180); limbShade.addColorStop(0, "rgba(228,248,255,.4)"); limbShade.addColorStop(1, "rgba(210,245,255,0)");
      c.fillStyle = limbShade; c.fillRect(pcx - rv, pcy - rv, rv * 2, 190);
      c.restore();
      c.strokeStyle = "rgba(160,236,255,.65)"; c.lineWidth = 4; c.beginPath(); c.arc(pcx, pcy, rv + 2, Math.PI * 1.16, Math.PI * 1.84); c.stroke();
    }
    /* rocket */
    drawRocketAt(c, cx, cy, s, t);
  }
  function drawCinder(c, w, h, s, t) {
    var cy = h * 0.56, cx = w * 0.5, relAlt = s.relAlt;
    var sky = c.createLinearGradient(0, 0, 0, h); sky.addColorStop(0, "#02040f"); sky.addColorStop(0.55, "#0a0d24"); sky.addColorStop(1, "#16142c");
    c.fillStyle = sky; c.fillRect(0, 0, w, h);
    /* soft galactic glow instead of a hard band */
    var mw = c.createRadialGradient(w * 0.28, h * 0.16, 10, w * 0.28, h * 0.16, w * 0.52);
    mw.addColorStop(0, "rgba(150,150,225,.17)"); mw.addColorStop(0.5, "rgba(120,130,205,.07)"); mw.addColorStop(1, "rgba(120,130,200,0)");
    c.fillStyle = mw; c.fillRect(0, 0, w, h * 0.8);
    drawStars(c, w, h, 1, t);
    /* distant Verdant with label */
    var vx = w * 0.34, vy = h * 0.23, vr = Math.max(22, Math.min(w, h) * 0.052);
    drawVerdantPlanet(c, vx, vy, vr, t);
    c.fillStyle = "rgba(230,240,255,.78)"; c.font = "700 10px ui-monospace,monospace"; c.textAlign = "center"; c.fillText("VERDANT", vx, vy + vr + 18);
    /* Cinder surface */
    var bgZoom = clamp(2.6 * Math.exp(-relAlt / 5000), 0.02, 2.6);
    var surfaceY = cy + relAlt * bgZoom;
    if (surfaceY < h + 700) {
      /* far ridge */
      c.fillStyle = "#3c385a"; c.beginPath(); c.moveTo(0, surfaceY + 34);
      for (var fx = 0; fx <= w; fx += 26) c.lineTo(fx, surfaceY + 10 - Math.sin(fx * 0.006 + 1.4) * 16 - Math.sin(fx * 0.015) * 8);
      c.lineTo(w, h + 10); c.lineTo(0, h + 10); c.closePath(); c.fill();
      /* main surface with light from Verdant side */
      var sg = c.createLinearGradient(0, surfaceY, 0, h); sg.addColorStop(0, "#a7a1c6"); sg.addColorStop(0.18, "#7a759c"); sg.addColorStop(0.55, "#4d4a70"); sg.addColorStop(1, "#191830");
      c.fillStyle = sg; c.beginPath(); c.moveTo(0, surfaceY + 26);
      for (var x = 0; x <= w; x += 32) c.lineTo(x, surfaceY + 22 + Math.sin(x * 0.011 + 0.6) * 9 + Math.sin(x * 0.029) * 4);
      c.lineTo(w, h + 10); c.lineTo(0, h + 10); c.closePath(); c.fill();
      /* lit crest */
      c.strokeStyle = "rgba(235,232,255,.5)"; c.lineWidth = 2.4; c.beginPath(); c.moveTo(0, surfaceY + 26);
      for (var x2 = 0; x2 <= w; x2 += 32) c.lineTo(x2, surfaceY + 22 + Math.sin(x2 * 0.011 + 0.6) * 9 + Math.sin(x2 * 0.029) * 4);
      c.stroke();
      /* strata bands */
      for (var sb = 0; sb < 4; sb++) {
        c.strokeStyle = "rgba(30,28,56," + (0.24 - sb * 0.04) + ")"; c.lineWidth = 3 - sb * 0.5; c.beginPath();
        for (var x3 = 0; x3 <= w; x3 += 36) { var yy4 = surfaceY + 62 + sb * 40 + Math.sin(x3 * 0.009 + sb * 1.3) * 12 + Math.sin(x3 * 0.02 + sb) * 5; if (x3 === 0) c.moveTo(x3, yy4); else c.lineTo(x3, yy4); }
        c.stroke();
      }
      /* craters */
      for (var k = 0; k < 16; k++) {
        var crx = ((k * 0.37 + 0.11) % 1) * w, cry = surfaceY + 44 + ((k * 47) % 170), crr = 11 + (k % 5) * 8 + (k % 2) * 6;
        if (cry > h + 24) continue;
        c.fillStyle = "rgba(28,26,54,.55)"; c.beginPath(); c.ellipse(crx, cry, crr, crr * 0.32, 0, 0, 6.283); c.fill();
        c.fillStyle = "rgba(16,15,34,.55)"; c.beginPath(); c.ellipse(crx, cry - crr * 0.05, crr * 0.72, crr * 0.22, 0, 0, 6.283); c.fill();
        c.strokeStyle = "rgba(226,222,250,.35)"; c.lineWidth = 2.2; c.beginPath(); c.ellipse(crx, cry - 1.5, crr, crr * 0.32, 0, Math.PI * 1.02, Math.PI * 1.98); c.stroke();
      }
      /* boulders and pebbles scattered over the regolith */
      for (var bd = 0; bd < 14; bd++) {
        var bx = ((bd * 0.29 + 0.17) % 1) * w, byy2 = surfaceY + 40 + ((bd * 61) % 150) + (bd % 3) * 6, bs = 4 + (bd % 4) * 3.4;
        if (byy2 > h + 12) continue;
        c.fillStyle = "rgba(24,22,48,.3)"; c.beginPath(); c.ellipse(bx + bs * 0.3, byy2 + 1, bs * 1.25, bs * 0.32, 0, 0, 6.283); c.fill();
        c.fillStyle = "#726e96"; c.beginPath(); c.moveTo(bx - bs, byy2); c.lineTo(bx - bs * 0.4, byy2 - bs * 0.95); c.lineTo(bx + bs * 0.5, byy2 - bs * 0.75); c.lineTo(bx + bs, byy2); c.closePath(); c.fill();
        c.fillStyle = "rgba(232,228,255,.42)"; c.beginPath(); c.moveTo(bx - bs * 0.4, byy2 - bs * 0.95); c.lineTo(bx + bs * 0.5, byy2 - bs * 0.75); c.lineTo(bx + bs * 0.1, byy2 - bs * 0.45); c.closePath(); c.fill();
      }
      for (var pb2 = 0; pb2 < 26; pb2++) {
        var ppx = ((pb2 * 0.173 + 0.05) % 1) * w, ppy = surfaceY + 36 + ((pb2 * 37) % 150);
        c.fillStyle = "rgba(226,222,250," + (0.16 + (pb2 % 3) * 0.06) + ")"; c.beginPath(); c.arc(ppx, ppy, 1 + (pb2 % 3) * 0.6, 0, 6.283); c.fill();
      }
      /* landed flag raising animation */
      if (s.landed && s.landedOn === "cinder") {
        var ft = clamp(flagT / 1.1, 0, 1), fe = easeOutCubic(ft);
        var fx2 = cx + 92, fy2 = cy + 8;
        var poleH = 86 * fe;
        c.strokeStyle = "#e8e4f2"; c.lineWidth = 3.4; c.beginPath(); c.moveTo(fx2, fy2); c.lineTo(fx2, fy2 - poleH); c.stroke();
        c.fillStyle = "#ffb454"; c.beginPath(); c.arc(fx2, fy2 - poleH - 3, 4.2, 0, 6.283); c.fill();
        if (ft > 0.35) {
          var fu = clamp((ft - 0.35) / 0.65, 0, 1), fw2 = 54 * easeOutCubic(fu), fh2 = 34;
          var fg2 = c.createLinearGradient(fx2, 0, fx2 + fw2, 0); fg2.addColorStop(0, "#ffb454"); fg2.addColorStop(1, "#ff7a4a");
          c.fillStyle = fg2; c.beginPath(); c.moveTo(fx2, fy2 - poleH + 2);
          for (var wv2 = 0; wv2 <= 5; wv2++) c.lineTo(fx2 + fw2 * wv2 / 5, fy2 - poleH + 2 + Math.sin(t * 4.2 + wv2 * 1.2) * 4 * fu + (wv2 % 2) * 2);
          for (var wv3 = 5; wv3 >= 0; wv3--) c.lineTo(fx2 + fw2 * wv3 / 5, fy2 - poleH + fh2 + Math.sin(t * 4.2 + wv3 * 1.2) * 4 * fu + (wv3 % 2) * 2);
          c.closePath(); c.fill();
          c.fillStyle = "rgba(28,39,66,.85)"; c.beginPath(); c.arc(fx2 + fw2 * 0.45, fy2 - poleH + fh2 * 0.5, 7, 0, 6.283); c.fill();
          c.fillStyle = "#5fe3f0"; c.beginPath(); c.arc(fx2 + fw2 * 0.45, fy2 - poleH + fh2 * 0.5, 3, 0, 6.283); c.fill();
        }
      }
      /* touchdown dust ring */
      if (s.landed && s.landedOn === "cinder" && flagT < 1.6) {
        var dk = clamp(flagT / 1.6, 0, 1);
        c.strokeStyle = "rgba(220,214,246," + (0.5 * (1 - dk)) + ")"; c.lineWidth = 3;
        c.beginPath(); c.ellipse(cx, cy + 14, 40 + dk * 110, 10 + dk * 22, 0, 0, 6.283); c.stroke();
        for (var dm = 0; dm < 8; dm++) { var da = dm * 0.8 + 0.4; c.fillStyle = "rgba(190,184,222," + (0.28 * (1 - dk)) + ")"; c.beginPath(); c.arc(cx + Math.cos(da) * (30 + dk * 120), cy + 10 + Math.sin(da) * (6 + dk * 18) - dk * 20, 10 + dk * 16, 0, 6.283); c.fill(); }
      }
    } else {
      /* moon limb from orbit */
      var hz = h * 0.74 + clamp(relAlt / 60000, 0, 1) * h * 0.2;
      var rv2 = w * 1.25, mcx = w * 0.5, mcy = hz + rv2;
      var mh = c.createRadialGradient(mcx, mcy, rv2 - 2, mcx, mcy, rv2 + 52); mh.addColorStop(0, "rgba(190,190,232,.34)"); mh.addColorStop(1, "rgba(190,190,230,0)");
      c.fillStyle = mh; c.beginPath(); c.arc(mcx, mcy, rv2 + 52, 0, 6.283); c.fill();
      c.save(); c.beginPath(); c.arc(mcx, mcy, rv2, 0, 6.283); c.clip();
      var mlg = c.createLinearGradient(0, mcy - rv2, 0, mcy - rv2 + 260);
      mlg.addColorStop(0, "#e2def4"); mlg.addColorStop(0.12, "#a9a4cc"); mlg.addColorStop(0.4, "#69658e"); mlg.addColorStop(0.75, "#35325a"); mlg.addColorStop(1, "#171632");
      c.fillStyle = mlg; c.fillRect(mcx - rv2, mcy - rv2, rv2 * 2, 280);
      for (var mc = 0; mc < 14; mc++) {
        var ma = -0.42 + mc * 0.065 + Math.sin(mc * 1.7) * 0.015, mr2 = rv2 - 22 - (mc % 3) * 26;
        var mpx = mcx + Math.sin(ma) * mr2, mpy2 = mcy - Math.cos(ma) * mr2 + (mc % 2) * 8 + 10;
        c.fillStyle = "rgba(42,40,72,.42)"; c.beginPath(); c.ellipse(mpx, mpy2, 22 + (mc % 3) * 15, 6 + (mc % 2) * 3, ma, 0, 6.283); c.fill();
        c.strokeStyle = "rgba(230,226,250,.3)"; c.lineWidth = 2; c.beginPath(); c.ellipse(mpx, mpy2 - 1.5, 22 + (mc % 3) * 15, 6 + (mc % 2) * 3, ma, Math.PI, 2 * Math.PI); c.stroke();
      }
      c.restore();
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
    var cineOn = launchCine.active && !s.inCinderSOI && s.alt < 9000;
    var cx = w * 0.5, cy = h * 0.56;
    c.save();
    if (cineOn) {
      /* cinematic liftoff camera: a slow push-in that eases out to the chase framing */
      var k = easeOutCubic(clamp(launchCine.t / 1.7, 0, 1));
      var z = lerp(1.32, 1, k);
      var sh = (1 - k) * 4.5;
      c.translate(cx + (Math.sin(time * 71) + Math.sin(time * 43)) * sh * 0.5, cy + Math.sin(time * 67 + 1) * sh * 0.55);
      c.scale(z, z);
      c.translate(-cx, -cy);
    }
    if (s.inCinderSOI) drawCinder(c, w, h, s, time); else drawVerdant(c, w, h, s, time);
    if (cineOn) {
      /* ground fireball and billowing pad smoke while the launch cinematic runs */
      var k2 = clamp(launchCine.t / 1.1, 0, 1);
      var flick = 0.75 + 0.25 * Math.sin(time * 33);
      var fr = 170 * (0.6 + k2 * 0.7);
      var fgl = c.createRadialGradient(cx, h * 0.64, 4, cx, h * 0.64, fr);
      fgl.addColorStop(0, "rgba(255,236,190," + (0.72 * flick * (1 - k2 * 0.45)) + ")"); fgl.addColorStop(0.4, "rgba(255,150,70," + (0.34 * (1 - k2 * 0.5)) + ")"); fgl.addColorStop(1, "rgba(255,120,60,0)");
      c.fillStyle = fgl; c.beginPath(); c.arc(cx, h * 0.64, fr, 0, 6.283); c.fill();
      if (Math.random() < 0.55) spawnSmoke(cx + (Math.random() - 0.5) * 90, h * 0.7 + Math.random() * 26, (Math.random() - 0.5) * 180, 40 + Math.random() * 110, 14 + Math.random() * 16, "238,232,226", 1.1 + Math.random() * 0.8);
    }
    drawParticles(c);
    c.restore();
    if (cineOn) drawLaunchCineOverlay(c, w, h);
  }
  function drawLaunchCineOverlay(c, w, h) {
    var t = launchCine.t;
    var kIn = easeOutCubic(clamp(t / 0.35, 0, 1)), kOut = easeInOut(clamp((t - (launchCine.dur - 0.45)) / 0.45, 0, 1));
    var bar = (1 - kOut) * Math.min(62, h * 0.085) * (0.35 + 0.65 * kIn);
    c.fillStyle = "#03060e"; c.fillRect(0, 0, w, bar); c.fillRect(0, h - bar, w, bar);
    var vg = c.createRadialGradient(w * 0.5, h * 0.52, Math.min(w, h) * 0.3, w * 0.5, h * 0.52, Math.max(w, h) * 0.72); vg.addColorStop(0, "rgba(0,0,0,0)"); vg.addColorStop(1, "rgba(2,4,12,.5)");
    c.fillStyle = vg; c.fillRect(0, bar, w, h - bar * 2);
    c.save(); c.globalAlpha = 1 - kOut;
    var fadeIn = clamp((t - 0.08) / 0.22, 0, 1);
    var phase2 = t >= 1.05;
    var title = phase2 ? "LIFTOFF" : "IGNITION";
    var sub = phase2 ? "The rocket is away · all engines nominal" : "Main engine start · flame trench clear";
    var phT = phase2 ? (t - 1.05) : t, slide = (1 - easeOutCubic(clamp(phT / 0.3, 0, 1))) * 22;
    var small = Math.max(10, Math.round(Math.min(w, h) * 0.015));
    var big = Math.round(clamp(Math.min(w * 0.085, h * 0.105), 28, 60));
    c.globalAlpha *= fadeIn;
    c.textAlign = "center";
    var pw = Math.min(w * 0.86, 620), ph = big * 1.5 + small * 1.7, px0 = w * 0.5 - pw / 2, py0 = h * 0.83 + slide - big * 0.74;
    c.fillStyle = "rgba(5,9,20,.66)"; roundRect(c, px0, py0, pw, ph, 16); c.fill();
    c.strokeStyle = "rgba(255,180,84,.45)"; c.lineWidth = 1.5; c.stroke();
    c.fillStyle = phase2 ? "#ffd08a" : "#8fe9f5"; c.font = "800 " + small + "px ui-monospace,monospace";
    c.fillText(phase2 ? "PAD ONE · T+ LIFTOFF" : "PAD ONE · T- 00:00", w * 0.5, py0 + small * 1.35);
    c.fillStyle = "#fff6e4"; c.font = "900 " + big + "px ui-sans-serif,system-ui,sans-serif";
    c.fillText(title, w * 0.5, py0 + small * 1.35 + big * 0.92);
    c.fillStyle = "#ffd9a2"; c.font = "600 " + Math.round(small * 1.05) + "px ui-sans-serif,system-ui,sans-serif";
    c.fillText(sub, w * 0.5, py0 + ph - small * 0.62);
    c.globalAlpha = (1 - kOut) * 0.55; c.fillStyle = "#dbe6ff"; c.font = "600 " + Math.max(10, small * 0.9) + "px ui-monospace,monospace";
    if (w < 620) { c.textAlign = "center"; c.fillText("TAP TO SKIP", w * 0.5, bar + 22); }
    else { c.textAlign = "right"; c.fillText("CLICK OR PRESS SPACE TO SKIP", w - 18, h - bar - 12); }
    c.restore();
    c.textAlign = "left";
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
    if (careerIntro) {
      if (code === "Space" || code === "Enter" || code === "Escape") { e.preventDefault(); skipCareerIntro(); }
      return;
    }
    if (state.screen === "flight" && launchCine.active && !state.overlay && (code === "Space" || code === "Enter")) { e.preventDefault(); skipLaunchCine(); return; }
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
    bindClick("titleNewBtn", newCareerWithIntro);
    bindClick("titleContinueBtn", continueGameWithIntro);
    bindClick("titleSandboxBtn", startSandboxWithIntro);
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
    var ccEl = $("cineCard"); if (ccEl) ccEl.addEventListener("click", function () { if (cineCardLast) clearTimeout(cineCardLast); ccEl.classList.remove("show"); A.sfx("click"); });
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
    window.addEventListener("pointerdown", function () {
      if (careerIntro) { skipCareerIntro(); return; }
      if (state.screen === "flight" && launchCine.active && !state.overlay) skipLaunchCine();
    }, true);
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
    launchCine.active = false; setCineHud(false);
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
    launchCine.active = false; setCineHud(false); flagT = 0; milestones = {};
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
    launchCine.active = false; setCineHud(false); flagT = 0; milestones = {};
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
    launchCine.active = false; setCineHud(false); flagT = 0; milestones = {};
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
    getOrbit: function () { return sim ? sim.elements(sim.inCinderSOI ? "cinder" : "verdant") : null; },
    newCareerWithIntro: newCareerWithIntro, startSandboxWithIntro: startSandboxWithIntro, continueGameWithIntro: continueGameWithIntro,
    playCareerIntro: playCareerIntro,
    skipIntro: function () {
      if (careerIntro) { careerIntro.t = Math.max(careerIntro.t, careerIntro.skipAt); skipCareerIntro(); return true; }
      if (launchCine.active) { skipLaunchCine(); launchCine.active = false; setCineHud(false); return true; }
      return false;
    },
    get introActive() { return !!careerIntro; },
    get launchCineActive() { return !!launchCine.active; }
  };

  /* ------------------------------------------------------------ main loop and init */
  function frame(t) {
    if (!lastT) lastT = t;
    var dt = Math.min(0.05, Math.max(0.001, (t - lastT) / 1000)); lastT = t; time += dt;
    if (careerIntro) {
      careerIntro.t += dt;
      if (careerIntro.t >= careerIntro.dur) endCareerIntro();
      if (careerIntro) { drawCareerIntro(time); requestAnimationFrame(frame); return; }
    }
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
