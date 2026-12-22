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
    lastCompleted: [], victory: false, victoryShown: false, resultType: null, resultData: null, hasSave: false,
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
  var lastFlightDt = 1 / 60;
  var use3D = false;
  var scene = $("scene"), ctx = scene.getContext("2d");
  var vabCanvas = $("vabCanvas"), vabCtx = vabCanvas.getContext("2d");
  var W = 0, H = 0, VW = 0, VH = 0, DPR = 1;
  var uidCounter = 100;

  /* ------------------------------------------------------------ toasts and banners */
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
  var bannerTitle = "";
  function banner(title, sub, ms) {
    var b = $("banner");
    bannerTitle = title || "";
    $("bannerTitle").textContent = title || "";
    $("bannerSub").textContent = sub || "";
    b.classList.add("show");
    if (state.bannerTimer) clearTimeout(state.bannerTimer);
    state.bannerTimer = setTimeout(function () { b.classList.remove("show"); }, ms || 3200);
  }
  function setBodyMode(m) {
    document.body.classList.remove("mode-loading", "mode-title", "mode-vab", "mode-flight");
    document.body.classList.add("mode-" + m);
    if (m !== "vab") document.body.classList.remove("vab-3d");
    if (window.SLVab3D) window.SLVab3D.setActive(m === "vab");
  }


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
  function snapshot() { return D.cloneDesign(state.design); }
  function pushUndo() { state.undoStack.push(snapshot()); if (state.undoStack.length > 30) state.undoStack.shift(); }
  function nextUid() { return "p" + (++uidCounter); }
  function unlockName(partId) {
    var p = PARTS[partId]; if (!p || !p.unlock) return "";
    for (var i = 0; i < D.CONTRACTS.length; i++) if (D.CONTRACTS[i].id === p.unlock) return D.CONTRACTS[i].name;
    return p.unlock;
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
  function clearRocket() {
    if (!state.design.stack.length && !state.design.radials.length) return;
    pushUndo(); state.design = { stack: [], radials: [] }; A.sfx("remove"); refreshVAB();
  }
  function loadStarter() {
    pushUndo(); state.design = D.starterDesign(); state.rocketName = "KESTREL I"; A.sfx("add"); refreshVAB();
  }
  function skipLaunchCine() { if (launchCine.active) launchCine.t = launchCine.dur; }
  function setCineHud(on) { var hud = $("hud"); if (hud) hud.classList.toggle("cine", !!on); }

  /* ------------------------------------------------------------ canvas sizing */
  function resize() {
    W = window.innerWidth; H = window.innerHeight; DPR = Math.min(window.devicePixelRatio || 1, 2);
    scene.width = Math.round(W * DPR); scene.height = Math.round(H * DPR);
    scene.style.width = W + "px"; scene.style.height = H + "px";
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    if (window.SL3D) window.SL3D.resize(W, H);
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
    var stripeCol = { finch: "#8fe9f5", dove: "#2fd0e0", sparrow: "#ffb454", albatross: "#ff6b4a", pelican: "#ffb454", aurora: "#c9d6e8", wren: "#5fe3f0", kestrelT: "#ffd08a", longtank: "#8fa6cf", cormorant: "#ff9a58", titan: "#5fe3f0", squirt: "#8fa6cf" };
    c.save();
    c.lineJoin = "round"; c.lineCap = "round";

    /* ---- radial parts behind the core ---- */
    for (i = 0; i < radials.length; i++) {
      var r = radials[i], rp = PARTS[r.id]; if (!rp) continue;
      var a = clamp(r.anchor == null ? stack.length - 1 : r.anchor, 0, stack.length - 1);
      var ay = botY[a], coreW = partWidth(stack[a].id) * pxPerM;
      var radId = r.id;
      if (radId === "rcsBig") radId = "rcs"; else if (radId === "solarHuge") radId = "solarLarge"; else if (radId === "legsHeavy") radId = "legs"; else if (radId === "delta") radId = "wing"; else if (radId === "canard" || radId === "tail") radId = "fin";
      if (radId === "fin") {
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
      } else if (radId === "legs" || radId === "rcs" || radId === "solar" || radId === "wing" || radId === "ladder" || radId === "solarLarge") {
        drawExtraRadial(c, radId, pxPerM, ay, coreW, lw);
      } else if (r.id === "alder" || r.id === "birch" || r.id === "thistle" || r.id === "cedar" || r.id === "redwood") {
        var bspec = r.id === "redwood" ? [1.9, 6.2] : (r.id === "cedar" ? [1.5, 5.0] : (r.id === "thistle" ? [1.0, 1.8] : (r.id === "birch" ? [1.22, 4.2] : [1.05, 3.4])));
        var bw = bspec[0] * pxPerM, bh = bspec[1] * pxPerM;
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
      } else if (q.id === "dove" || q.id === "sparrow" || q.id === "albatross" || q.id === "finch" || q.id === "pelican" || q.id === "aurora" || q.id === "wren" || q.id === "kestrelT" || q.id === "longtank" || q.id === "cormorant" || q.id === "titan" || q.id === "squirt") {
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
        if (q.id === "albatross" || q.id === "pelican" || q.id === "aurora") { c.fillStyle = stripe; c.fillRect(-hw, yt + hh * 0.8, w, hh * 0.06); }
        if (q.id === "pelican" || q.id === "aurora") { c.fillStyle = "#1c2742"; c.fillRect(-hw, yt + hh * 0.52, w, hh * 0.045); }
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
          c.fillText(q.id === "aurora" ? "T1600" : (q.id === "pelican" ? "T800" : (q.id === "albatross" ? "T400" : (q.id === "finch" ? "T50" : (q.id === "sparrow" ? "T200" : "T100")))), 0, 0);
          c.fillStyle = "rgba(28,39,66,.45)"; c.font = "700 " + Math.max(5, pxPerM * 0.26) + "px ui-monospace,monospace"; c.fillText(q.id === "albatross" || q.id === "pelican" || q.id === "aurora" ? "LOX · RP1" : "KEROLOX", 0, pxPerM * 0.42);
          c.restore();
        }
        /* weld ribs near ends */
        c.strokeStyle = "rgba(30,36,56,.35)"; c.lineWidth = Math.max(1, pxPerM * 0.045);
        for (var wb = 0; wb < 2; wb++) { var wyy = wb ? yt + hh * 0.84 : yt + hh * 0.1; c.beginPath(); c.moveTo(-hw + lw, wyy); c.lineTo(hw - lw, wyy); c.stroke(); }
      } else if (q.id === "pip" || q.id === "skipper" || q.id === "heron" || q.id === "tern" || q.id === "gale" || q.id === "osprey" || q.id === "kite" || q.id === "skua" || q.id === "gannet" || q.id === "colossus" || q.id === "torch" || q.id === "atom" || q.id === "ion" || q.id === "puff") {
        var bellMap = { skipper: 1.3, heron: 1.42, osprey: 1.52, gannet: 1.5, colossus: 1.55, gale: 1.2, tern: 1.16, atom: 1.28, torch: 1.28, kite: 1.06, ion: 1.06, puff: 1.06, skua: 1.24 };
        var bell = bellMap[q.id] || 1.08;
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
      } else if (q.id === "clamp" || q.id === "separator" || q.id === "clampHeavy") {
        c.fillStyle = dark(-hw, hw); roundRect(c, -hw, yt, w, hh, pxPerM * 0.1); c.fill(); c.stroke();
        c.fillStyle = metal(-hw, hw, [[0, "#ffd694"], [0.4, "#ffb454"], [1, "#b45d24"]]); c.fillRect(-hw + lw, yt + hh * 0.3, w - lw * 2, hh * 0.42);
        c.fillStyle = "rgba(255,255,255,.35)"; c.fillRect(-hw + lw, yt + hh * 0.3, w - lw * 2, hh * 0.08);
        c.fillStyle = "#151b2c";
        for (var bx = -hw * 0.8; bx <= hw * 0.8; bx += w * 0.2) { c.beginPath(); c.arc(bx, yt + hh * 0.51, Math.max(1, pxPerM * 0.075), 0, 6.283); c.fill(); }
        /* pyrotechnic bolts */
        c.fillStyle = "#ff6b4a"; c.fillRect(-hw * 0.94, yt + hh * 0.06, w * 0.1, hh * 0.14); c.fillRect(hw * 0.84, yt + hh * 0.06, w * 0.1, hh * 0.14);
      } else {
        drawExtraPart(c, q.id, pp, w, hh, yt, yb, hw, pxPerM, lw);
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
    var V3 = window.SLVab3D;
    if (V3 && V3.available && V3.available()) {
      if (!V3.canvas) V3.init($("vab3d"));
      if (V3.render(state.design, { time: t, dt: 0.016, W: w, H: h, bump: vabBump })) {
        document.body.classList.add("vab-3d");
        if (vabBump > 0) vabBump = Math.max(0, vabBump - 0.022);
        return;
      }
    }
    document.body.classList.remove("vab-3d");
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
    var eyebrow = kind === "cinder" ? "MOON LANDING · CINDER" : (kind === "crash" ? "FLIGHT ANOMALY" : (kind === "story" ? "PROGRAMME BRIEFING · YEAR ONE" : "CONTRACT COMPLETE · VSA"));
    el.className = "cine-card " + kind;
    el.innerHTML = '<div class="cc-bar top"></div><div class="cc-bar bot"></div>' + (kind === "cinder" ? flag : "") +
      '<div class="cc-body"><span class="cc-eyebrow">' + esc(eyebrow) + '</span>' +
      '<b class="cc-title">' + esc(title) + '</b><span class="cc-sub">' + esc(sub || "") + '</span>' +
      (foot ? '<span class="cc-foot">' + esc(foot) + "</span>" : "") +
      '<div class="cc-dismiss">Click or press Space to continue</div></div>';
    void el.offsetWidth;
    el.classList.add("show");
    if (cineCardLast) clearTimeout(cineCardLast);
    cineCardLast = setTimeout(hideCineCard, ms || 3000);
  }
  function hideCineCard() {
    var el = $("cineCard"); if (!el) return false;
    var was = el.classList.contains("show");
    if (cineCardLast) { clearTimeout(cineCardLast); cineCardLast = null; }
    el.classList.remove("show");
    return was;
  }
  var cineCardLast = null;

  /* ------------------------------------------------------------ particles */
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

  /* ------------------------------------------------------------ HUD */
  function updateTouchUI() {
    var tf = $("touchFlight");
    if (!tf) return;
    tf.classList.toggle("hidden", !(state.touchMode && state.screen === "flight"));
  }
  function toggleMap() { if (!sim || state.overlay) return; state.mapView = !state.mapView; A.sfx("beep"); refreshHUD(); }
  var SAS_MODES = ["prograde", "retrograde", "radial", "antiradial", "normal", "antinormal", "node", "stability"];
  function sasModeLabel(m) { return ({ prograde: "PROGRADE", retrograde: "RETROGRADE", radial: "RADIAL+", antiradial: "RADIAL−", normal: "NORMAL+", antinormal: "NORMAL−", node: "NODE", stability: "STABILITY" })[m] || "PROGRADE"; }
  function toggleSas() { if (!sim || state.overlay) return; sim.sasOn = !sim.sasOn; A.sfx("beep"); toast(sim.sasOn ? "SAS on — holding " + sasModeLabel(sim.sasMode).toLowerCase() + "." : "SAS off — manual attitude control.", ""); refreshHUD(); }
  function cycleSasMode() { if (!sim || state.overlay) return; var i = SAS_MODES.indexOf(sim.sasMode || "prograde"); sim.sasMode = SAS_MODES[(i + 1) % SAS_MODES.length]; sim.sasOn = true; A.sfx("beep"); toast("SAS · " + sasModeLabel(sim.sasMode), ""); refreshHUD(); }
  function stageNow() { if (!sim || state.overlay || !sim.active) return; var ok = sim.nextStage(); if (!ok) toast("No more stages to fire.", "warn"); refreshHUD(); }
  function chuteNow() {
    if (!sim || state.overlay || !sim.active) return;
    if (sim.chuteDeployed) { toast("The Canopy Chute is already open.", ""); return; }
    if (!sim.hasChute) { toast("This rocket has no Canopy Chute.", "warn"); A.sfx("deny"); return; }
    if (sim.deployChute(true)) { A.sfx("chute"); toast("Canopy Chute deployed.", "good"); }
    else { toast("Chute can open below 3 km and under 900 m/s.", "warn"); A.sfx("deny"); }
    refreshHUD();
  }
  function toggleIva() {
    if (state.screen !== "flight" || state.mapView || state.overlay || !sim) return false;
    state.iva = !state.iva; A.sfx("beep"); refreshHUD(); return state.iva;
  }
  function toggleRover() {
    if (!sim || state.overlay) return false;
    if (sim.rov) { if (sim.recallRover()) { A.sfx("click"); toast("Pebble Rover stowed back in its bay.", "good"); refreshHUD(); return true; } return false; }
    if (sim.deployRover()) {
      A.sfx("rover"); refreshHUD();
      banner("ROVER DEPLOYED", "Drive with A / D or the touch arrows · H to stow · Rover Survey is in Science (O)", 3800);
      return true;
    }
    toast(sim.hasRover ? "Land softly on a surface first, then deploy the rover." : "This rocket has no Pebble Rover aboard (Exploration tech).", "warn"); A.sfx("deny"); return false;
  }
  function toggleAssist() {
    if (!sim || state.overlay) return;
    if (sim.body === "verdant") { toast("Landing Assist works near moons and planets, not on Verdant.", "warn"); A.sfx("deny"); return; }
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
    var wide = w >= 720;
    var big = wide ? Math.round(clamp(h * 0.062, 26, 46)) : Math.round(clamp(Math.min(w * 0.085, h * 0.105), 28, 60));
    c.globalAlpha *= fadeIn;
    c.textAlign = wide ? "left" : "center";
    var pw = wide ? Math.min(430, w * 0.36) : Math.min(w * 0.86, 620), ph = big * 1.5 + small * 1.7;
    var px0 = wide ? 22 : w * 0.5 - pw / 2, py0 = wide ? h * 0.6 + slide : h * 0.83 + slide - big * 0.74;
    var tx = wide ? px0 + 18 : w * 0.5;
    c.fillStyle = "rgba(5,9,20,.66)"; roundRect(c, px0, py0, pw, ph, 16); c.fill();
    c.strokeStyle = "rgba(255,180,84,.45)"; c.lineWidth = 1.5; c.stroke();
    c.fillStyle = phase2 ? "#ffd08a" : "#8fe9f5"; c.font = "800 " + small + "px ui-monospace,monospace";
    c.fillText(phase2 ? "PAD ONE · T+ LIFTOFF" : "PAD ONE · T- 00:00", tx, py0 + small * 1.35);
    c.fillStyle = "#fff6e4"; c.font = "900 " + big + "px ui-sans-serif,system-ui,sans-serif";
    c.fillText(title, tx, py0 + small * 1.35 + big * 0.92);
    c.fillStyle = "#ffd9a2"; c.font = "600 " + Math.round(small * 1.05) + "px ui-sans-serif,system-ui,sans-serif";
    c.fillText(sub, tx, py0 + ph - small * 0.62);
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
  function drawFlight() {
    if (!sim) return;
    if (state.mapView) {
      var S3m = window.SL3D, sm = sim.summary();
      if (S3m && S3m.available && S3m.available() && S3m.renderMap && S3m.renderMap(sim, sm, { time: time, sys: state.mapZoom === 1, W: W, H: H, span: mapSpan() })) {
        S3m.setActive(true); use3D = true; drawMapInfo(sim, sm); return;
      }
      if (S3m) S3m.setActive(false);
      drawMap(); return;
    }
    var s = sim.summary();
    var S3 = window.SL3D;
    if (S3 && S3.available && S3.available()) {
      var ok3 = S3.render(sim, s, visualDesign(sim), { time: time, dt: lastFlightDt, W: W, H: H, launchCine: launchCine, iva: state.iva });
      if (ok3) {
        S3.setActive(true);
        ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
        ctx.clearRect(0, 0, W, H);
        var cineOn = launchCine.active && !s.inBodySOI && s.alt < 9000;
        if (!s.rov) {
          if (s.heat > 0.12) drawReentryGlow(s);
          if (state.iva) drawIVAOverlay(s);
        }
        if (cineOn) drawLaunchCineOverlay(ctx, W, H);
        use3D = true;
        return;
      }
    }
    use3D = false;
    if (S3) S3.setActive(false);
    drawWorldFlight();
    if (s.rov) drawRoverScene(s, time);
    if (s.heat > 0.12) drawReentryGlow(s);
    if (state.iva) drawIVA(s);
  }
  function drawRoverScene(s, t) {
    var r = s.rov; if (!r) return;
    var c = ctx, w = W, h = H, cx = w * 0.5, cy = h * 0.56;
    var b = D.BODY[r.body] || D.BODY.verdant;
    var dAng = sim.rov.ang - (sim.landAngle || 0); dAng = Math.atan2(Math.sin(dAng), Math.cos(dAng));
    var dist = dAng * b.radius;
    var rs = clamp(Math.min(W, H) / 720, 0.72, 1.15);
    var pxPerM = 21 * 0.95 * rs;
    var lim = w > 900 ? Math.max(140, w * 0.5 - 300) : w * 0.36;
    var sx = clamp(dist * pxPerM, -lim, lim);
    var x = cx + sx, groundY = cy + 6;
    c.save(); c.translate(x, groundY);
    var heading = clamp(r.rv / 8, -1, 1);
    c.rotate(heading * 0.05);
    c.fillStyle = "rgba(0,0,0,.35)"; c.beginPath(); c.ellipse(0, 2, 36 * rs, 6 * rs, 0, 0, 6.283); c.fill();
    var wheelR = 7.5 * rs;
    for (var wl = 0; wl < 2; wl++) {
      var wx = (wl ? 18 : -18) * rs, wy = -wheelR;
      c.fillStyle = "#1b2233"; c.beginPath(); c.arc(wx, wy, wheelR, 0, 6.283); c.fill();
      c.strokeStyle = "#8b98b5"; c.lineWidth = 2; c.beginPath(); c.arc(wx, wy, wheelR - 1.6, 0, 6.283); c.stroke();
      var wr = r.wheel || 0; c.strokeStyle = "#c9d6e8"; c.lineWidth = 1.6;
      for (var sp2 = 0; sp2 < 3; sp2++) { var sa2 = wr + sp2 * 2.094; c.beginPath(); c.moveTo(wx + Math.cos(sa2) * 2, wy + Math.sin(sa2) * 2); c.lineTo(wx + Math.cos(sa2) * (wheelR - 2.4), wy + Math.sin(sa2) * (wheelR - 2.4)); c.stroke(); }
    }
    var cg = c.createLinearGradient(0, -30 * rs, 0, -4 * rs); cg.addColorStop(0, "#f4f1e6"); cg.addColorStop(0.6, "#cfc9b8"); cg.addColorStop(1, "#8f897a");
    c.fillStyle = cg; c.strokeStyle = "rgba(7,11,24,.75)"; c.lineWidth = 2;
    roundRect(c, -30 * rs, -26 * rs, 60 * rs, 16 * rs, 5 * rs); c.fill(); c.stroke();
    c.fillStyle = "#ffb454"; c.fillRect(-26 * rs, -20 * rs, 52 * rs, 3.5 * rs);
    c.strokeStyle = "#c6d2e6"; c.lineWidth = 2.4; c.beginPath(); c.moveTo(10 * rs, -26 * rs); c.lineTo(16 * rs, -42 * rs); c.stroke();
    c.fillStyle = "#5fe3f0"; c.beginPath(); c.arc(17 * rs, -44 * rs, 4 * rs, 0, 6.283); c.fill();
    c.fillStyle = "#1b3f7a"; c.strokeStyle = "#8fa6cf"; c.lineWidth = 1.2; roundRect(c, -28 * rs, -36 * rs, 30 * rs, 8 * rs, 2 * rs); c.fill(); c.stroke();
    if (Math.abs(r.rv) > 0.3) { var hg = c.createLinearGradient(30 * rs, -16 * rs, 96 * rs, -12 * rs); hg.addColorStop(0, "rgba(255,236,170,.5)"); hg.addColorStop(1, "rgba(255,236,170,0)"); c.fillStyle = hg; c.beginPath(); c.moveTo(30 * rs, -20 * rs); c.lineTo(96 * rs, -34 * rs); c.lineTo(96 * rs, 2 * rs); c.closePath(); c.fill(); }
    c.restore();
    c.fillStyle = "rgba(8,14,30,.72)"; roundRect(c, x - 74, groundY - 78 * rs, 148, 19, 9); c.fill();
    c.fillStyle = "#bfe9f5"; c.font = "700 10px ui-monospace,monospace"; c.textAlign = "center";
    c.fillText((Math.abs(sx) >= lim - 1 ? "ROVER " + Math.round(Math.abs(dist)) + " m " + (sx > 0 ? "→" : "←") : "ROVER · " + Math.abs(r.rv).toFixed(1) + " m/s · " + Math.round(r.odo) + " m"), x, groundY - 65 * rs);
    c.textAlign = "left";
    if (Math.abs(r.rv) > 1 && Math.random() < 0.35) spawnSmoke(x - Math.sign(r.rv) * 26 * rs, groundY - 2, -Math.sign(r.rv) * (20 + Math.random() * 30), -8 - Math.random() * 16, 4 + Math.random() * 5, "196,186,170", 0.5 + Math.random() * 0.4);
  }
  function drawReentryGlow(s) {
    var c = ctx, w = W, h = H, k = clamp((s.heat - 0.12) / 0.88, 0, 1);
    var g = c.createRadialGradient(w * 0.5, h * 0.56, Math.min(w, h) * 0.18, w * 0.5, h * 0.56, Math.max(w, h) * 0.7);
    g.addColorStop(0, "rgba(255,140,60,0)"); g.addColorStop(0.55, "rgba(255,110,50," + (0.22 * k) + ")"); g.addColorStop(1, "rgba(180,40,10," + (0.5 * k) + ")");
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    for (var i = 0; i < 10; i++) {
      var a = Math.random() * 6.283, r = Math.min(w, h) * (0.16 + Math.random() * 0.22);
      c.fillStyle = "rgba(255," + (120 + Math.floor(Math.random() * 100)) + ",60," + (0.25 + Math.random() * 0.4 * k) + ")";
      c.beginPath(); c.arc(w * 0.5 + Math.cos(a) * r, h * 0.56 + Math.sin(a) * r * 0.7 - 20, 1.5 + Math.random() * 3, 0, 6.283); c.fill();
    }
  }
  /* Slim overlay for the 3D IVA: the frame, dashboard and window are real 3D geometry in render3d.js. */
  function drawIVAOverlay(s) {
    var c = ctx, w = W, h = H;
    c.save();
    var vg = c.createRadialGradient(w * 0.5, h * 0.52, Math.min(w, h) * 0.3, w * 0.5, h * 0.52, Math.max(w, h) * 0.72);
    vg.addColorStop(0, "rgba(0,0,0,0)"); vg.addColorStop(1, "rgba(2,5,14,.42)");
    c.fillStyle = vg; c.fillRect(0, 0, w, h);
    c.fillStyle = "rgba(6,11,24,.62)"; roundRect(c, w * 0.5 - 96, h - 96, 192, 24, 12); c.fill();
    c.fillStyle = "#ffd9a2"; c.font = "700 10px ui-monospace,monospace"; c.textAlign = "center";
    c.fillText("COMMAND SEAT · IVA · I TO EXIT", w * 0.5, h - 80);
    c.strokeStyle = "rgba(160,220,255,.45)"; c.lineWidth = 1.5;
    var cx = w * 0.5, cy = h * 0.46;
    c.beginPath(); c.moveTo(cx - 16, cy); c.lineTo(cx - 6, cy); c.moveTo(cx + 6, cy); c.lineTo(cx + 16, cy); c.moveTo(cx, cy - 16); c.lineTo(cx, cy - 6); c.moveTo(cx, cy + 6); c.lineTo(cx, cy + 16); c.stroke();
    c.textAlign = "left"; c.restore();
  }
  function drawIVA(s) {
    var c = ctx, w = W, h = H;
    c.save();
    var mx = w * 0.5, top = h * 0.055, ww = Math.min(w * 0.76, 980), wh = Math.min(h * 0.6, 620), wx0 = mx - ww / 2, wy0 = top;
    c.fillStyle = "#0a0f1e";
    c.beginPath(); c.rect(0, 0, w, h); c.moveTo(wx0 + 60, wy0);
    c.lineTo(wx0 + ww - 60, wy0); c.quadraticCurveTo(wx0 + ww, wy0, wx0 + ww, wy0 + 60);
    c.lineTo(wx0 + ww, wy0 + wh - 50); c.quadraticCurveTo(wx0 + ww - 20, wy0 + wh, wx0 + ww - 90, wy0 + wh);
    c.lineTo(wx0 + 90, wy0 + wh); c.quadraticCurveTo(wx0 + 20, wy0 + wh, wx0, wy0 + wh - 50);
    c.lineTo(wx0, wy0 + 60); c.quadraticCurveTo(wx0, wy0, wx0 + 60, wy0); c.closePath();
    c.fill("evenodd");
    c.strokeStyle = "rgba(160,190,240,.35)"; c.lineWidth = 10; c.stroke();
    c.strokeStyle = "rgba(20,30,52,.9)"; c.lineWidth = 3; c.stroke();
    c.strokeStyle = "#1a2338"; c.lineWidth = Math.max(8, w * 0.012); c.lineCap = "round";
    c.beginPath(); c.moveTo(wx0 - 10, wy0 + wh * 0.55); c.lineTo(wx0 + ww * 0.2, wy0 + 6); c.stroke();
    c.beginPath(); c.moveTo(wx0 + ww + 10, wy0 + wh * 0.55); c.lineTo(wx0 + ww * 0.8, wy0 + 6); c.stroke();
    var dy = h * 0.72;
    var dg = c.createLinearGradient(0, dy, 0, h); dg.addColorStop(0, "#1d2740"); dg.addColorStop(0.25, "#121a2e"); dg.addColorStop(1, "#070b16");
    c.fillStyle = dg; c.beginPath(); c.moveTo(0, h); c.lineTo(0, dy + 40); c.quadraticCurveTo(w * 0.5, dy - 34, w, dy + 40); c.lineTo(w, h); c.closePath(); c.fill();
    c.strokeStyle = "rgba(255,180,84,.55)"; c.lineWidth = 2.4; c.beginPath(); c.moveTo(0, dy + 40); c.quadraticCurveTo(w * 0.5, dy - 34, w, dy + 40); c.stroke();
    var gx = w * 0.5, gy = Math.min(h * 0.87, dy + Math.min(96, h * 0.14)), gr = Math.min(52, w * 0.065, h * 0.085);
    c.save(); c.beginPath(); c.arc(gx, gy, gr, 0, 6.283); c.clip();
    c.fillStyle = "#1b3f7a"; c.fillRect(gx - gr, gy - gr, gr * 2, gr * 2);
    c.save(); c.translate(gx, gy); c.rotate(s.angle);
    c.fillStyle = "#3f9ed0"; c.fillRect(-gr * 2, -gr * 3, gr * 4, gr * 3);
    c.fillStyle = "#7a4a2a"; c.fillRect(-gr * 2, 0, gr * 4, gr * 3);
    c.strokeStyle = "rgba(255,255,255,.85)"; c.lineWidth = 2; c.beginPath(); c.moveTo(-gr, 0); c.lineTo(gr, 0); c.stroke();
    for (var pitch = -2; pitch <= 2; pitch++) { if (!pitch) continue; c.strokeStyle = "rgba(255,255,255,.45)"; c.lineWidth = 1.2; c.beginPath(); c.moveTo(-gr * 0.35, pitch * gr * 0.34); c.lineTo(gr * 0.35, pitch * gr * 0.34); c.stroke(); }
    c.restore(); c.restore();
    c.strokeStyle = "#c6d2e6"; c.lineWidth = 3; c.beginPath(); c.arc(gx, gy, gr, 0, 6.283); c.stroke();
    c.fillStyle = "#ffb454"; c.beginPath(); c.moveTo(gx, gy - gr * 0.72); c.lineTo(gx - 5, gy - gr * 0.45); c.lineTo(gx + 5, gy - gr * 0.45); c.closePath(); c.fill();
    function gauge(x, label, value, frac, col) {
      var yy = dy + 20, ww2 = Math.min(74, w * 0.09), hh2 = Math.min(110, h * 0.17);
      c.fillStyle = "rgba(8,13,26,.9)"; roundRect(c, x - ww2 / 2, yy, ww2, hh2, 8); c.fill();
      c.strokeStyle = "rgba(130,160,220,.3)"; c.lineWidth = 1; c.stroke();
      c.fillStyle = col; c.fillRect(x - ww2 / 2 + 7, yy + hh2 - 10, (ww2 - 14) * clamp(frac, 0.02, 1), 4);
      c.fillStyle = "#8fa6cf"; c.font = "700 8.5px ui-monospace,monospace"; c.textAlign = "center"; c.fillText(label, x, yy + 14);
      c.fillStyle = "#eaf2ff"; c.font = "700 11px ui-monospace,monospace"; c.fillText(value, x, yy + hh2 * 0.56);
    }
    var gdx = Math.min(280, w * 0.3), g1x = w * 0.5 - gdx, g2x = w * 0.5 + gdx;
    gauge(g1x, "ALTITUDE", fmtDist(s.inBodySOI ? s.relAlt : s.alt), clamp((s.inBodySOI ? s.relAlt : s.alt) / 100000, 0, 1), "#5fe3f0");
    gauge(g2x, "SPEED", fmtSpeed(s.inBodySOI ? s.relSpeed : s.speed), clamp((s.inBodySOI ? s.relSpeed : s.speed) / 3000, 0, 1), "#ffb454");
    function vbar(x, label, frac, col, val) {
      var yy = dy + 18, hh2 = Math.min(108, h * 0.16), bw = 10;
      c.fillStyle = "rgba(8,13,26,.9)"; roundRect(c, x - bw / 2, yy, bw, hh2, 4); c.fill();
      c.fillStyle = col; var fh = (hh2 - 4) * clamp(frac, 0, 1); roundRect(c, x - bw / 2 + 2, yy + hh2 - 2 - fh, bw - 4, fh, 2); c.fill();
      c.fillStyle = "#8fa6cf"; c.font = "700 8px ui-monospace,monospace"; c.textAlign = "center"; c.fillText(label, x, yy + hh2 + 12); c.fillText(val, x, yy - 4);
    }
    var bdx = Math.min(96, w * 0.11);
    vbar(gx - bdx, "THR", s.throttle, "#ffb454", Math.round(s.throttle * 100) + "%");
    vbar(gx + bdx, "STAGE", 1 - s.stageIndex / Math.max(1, s.stageCount), "#5fe3f0", (s.stageIndex + 1) + "/" + s.stageCount);
    var lamps = [["HEAT", s.heat > 0.3, "#ff6b4a"], ["ABL", s.ablatorMax > 0 && s.ablator < s.ablatorMax * 0.25, "#ffb454"], ["LANDED", s.landed, "#9fe6b8"], ["DOCK", s.docked, "#5fe3f0"], ["SAS", s.sasOn, "#9fe6b8"]];
    var lx = w * 0.5 - (lamps.length * 46) / 2 + 23;
    lamps.forEach(function (l) { c.fillStyle = l[1] ? l[2] : "rgba(90,105,135,.4)"; c.beginPath(); c.arc(lx, dy - 2, 5, 0, 6.283); c.fill(); c.fillStyle = l[1] ? "#eaf2ff" : "#5d6c8a"; c.font = "700 7.5px ui-monospace,monospace"; c.textAlign = "center"; c.fillText(l[0], lx, dy + 12); lx += 46; });
    c.fillStyle = "#8fa6cf"; c.font = "700 9px ui-monospace,monospace"; c.textAlign = "left"; c.fillText("IVA · " + (s.crew > 0 ? "COMMAND SEAT" : "PROBE CAMERA") + " · " + bodyName(s.body).toUpperCase(), 16, h - 12);
    c.textAlign = "right"; c.fillText("I · SWITCH VIEW", w - 16, h - 12); c.textAlign = "left";
    c.restore();
  }

  /* ------------------------------------------------------------ input */
  function onKeyUp(e) { keys[e.code] = false; }
  function clearInputs() { keys = {}; touch.left = false; touch.right = false; }

  /* ============================================================ PROGRAM UPGRADE: state, persistence, career, screens ============================================================ */
  var SAVE_VER = 2;
  /* defaults for the campaign fields while on the title screen */
  state.mode = "career"; state.science = 0; state.rep = 0; state.tech = D.BASE_TECH.slice();
  state.sideActive = []; state.sideDone = []; state.epiDone = []; state.milestones = {}; state.crew = freshCrew(); state.flightCrew = [];
  state.symmetry = 1; state.slot = 0; state.mapZoom = 0; state.settings = { sens: 1, particles: true };
  state.lastCompleted = []; state.redoStack = []; state.newMode = "career"; state.lastSlot = 0;
  state.lastCost = 0; state.lastRecovered = null; state.lastRefund = 0;
  state.vessels = []; state.vesselSeq = 1; state.currentVessel = 0; state.iva = false; state.heatWarned = false;
  function slotKey(n) { return "arcade.starlift.v2.s" + (n || 0); }
  function teamNums(v) { return fmtNum(v); }
  function freshCrew() { return D.CREW_NAMES.slice(0, 3).map(function (n, i) { return { id: i + 1, name: n, level: 0, missions: 0 }; }); }
  function techById(id) { for (var i = 0; i < D.TECHS.length; i++) if (D.TECHS[i].id === id) return D.TECHS[i]; return null; }
  function techForPart(partId) { var p = PARTS[partId]; if (!p) return null; return techById(p.tech); }
  function techPartsList(techId) { var t = techById(techId); return t ? (t.parts || []) : []; }
  function partLocked(id) { if (state.mode === "sandbox") return false; return state.unlocked.indexOf(id) === -1 && D.BASE_UNLOCKED.indexOf(id) === -1; }
  function syncUnlocked() {
    if (state.mode === "sandbox") { state.unlocked = D.PART_ORDER.slice(); state.sandbox = true; return; }
    state.sandbox = false;
    state.unlocked = D.partsForTechs(state.tech);
  }
  function isCareer() { return state.mode === "career"; }
  function canAfford(cost) { return !isCareer() || state.funds >= cost; }
  function pay(cost) { if (isCareer()) state.funds = Math.max(0, state.funds - cost); }
  function modeLabel() { return state.mode === "career" ? "CAREER" : (state.mode === "science" ? "SCIENCE" : "SANDBOX"); }
  function storyContract() {
    for (var i = 0; i < D.STORY.length; i++) if (state.completed.indexOf(D.STORY[i].id) === -1) return D.STORY[i];
    return null;
  }
  function epilogueContract() {
    if (storyContract()) return null;
    for (var i = 0; i < D.EPILOGUE.length; i++) if (state.epiDone.indexOf(D.EPILOGUE[i].id) === -1) return D.EPILOGUE[i];
    return null;
  }
  function activeContractIndex() {
    var sc = storyContract(); return sc ? D.STORY.indexOf(sc) : -1;
  }
  function allActiveContracts() {
    var out = [], sc = storyContract();
    if (sc) out.push(sc);
    for (var i = 0; i < state.sideActive.length; i++) {
      var c = D.SIDE_BY_ID[state.sideActive[i]];
      if (c && state.sideDone.indexOf(c.id) === -1) out.push(c);
    }
    var ep = epilogueContract(); if (ep) out.push(ep);
    return out;
  }
  function sideAvailable() {
    return D.SIDE.filter(function (c) { return state.sideDone.indexOf(c.id) === -1 && state.sideActive.indexOf(c.id) === -1; });
  }
  function grantMilestone(id) {
    if (state.milestones[id]) return false;
    var m = null;
    for (var i = 0; i < D.MILESTONES.length; i++) if (D.MILESTONES[i].id === id) { m = D.MILESTONES[i]; break; }
    if (!m) return false;
    state.milestones[id] = true;
    state.science += m.sci || 0; state.rep += m.rep || 0;
    toast("Milestone · " + m.name + "  +" + m.sci + " science", "good");
    A.sfx("chime");
    saveGame();
    return true;
  }
  function contractMet(c, ev) {
    if (!sim) return false;
    if (c.type === "alt") return !!(ev && ev.on === "verdant" && !ev.crashed && sim.maxAlt >= c.alt && (!c.crewed || sim.crew > 0));
    if (c.type === "space") return sim.maxAlt >= c.alt;
    if (c.type === "orbit") return !!(sim.orbitHoldBy && (sim.orbitHoldBy[c.body] || 0) >= (c.hold || 3));
    if (c.type === "flyby") return !!(sim.visited && sim.visited[c.body]);
    if (c.type === "land") {
      var le = sim.landedEvent; if (!le || le.on !== c.body || le.crashed) return false;
      return c.crewed ? !!le.crewed : !!le.uncrewed;
    }
    if (c.type === "dock") return !!sim.docked;
    if (c.type === "eva") { if (c.where === "space") return !!sim.evaSpace; return !!(c.body && sim.evaBodies && sim.evaBodies[c.body]); }
    if (c.type === "science") return !!(sim.recoveredScience && (sim.recoveredScience.byBody[c.body] || 0) >= c.amount);
    if (c.type === "return") return !!(ev && ev.on === "verdant" && !ev.crashed && (sim.maxAlt >= 70000 || (sim.orbitHoldBy && (sim.orbitHoldBy.verdant || 0) >= 1)));
    if (c.type === "dock2") return stationDockedCount() >= 2;
    return false;
  }
  function completeContract(c) {
    var isStory = !!D.STORY_BY_ID[c.id], isEpi = !!D.EPILOGUE_BY_ID[c.id];
    if (isStory) { if (state.completed.indexOf(c.id) === -1) state.completed.push(c.id); }
    else if (isEpi) { if (state.epiDone.indexOf(c.id) === -1) state.epiDone.push(c.id); }
    else { if (state.sideDone.indexOf(c.id) === -1) state.sideDone.push(c.id); state.sideActive = state.sideActive.filter(function (id) { return id !== c.id; }); }
    if (isCareer()) state.funds += c.reward;
    state.science += c.sci || 0; state.rep += c.rep || 0;
    state.lastCompleted = state.lastCompleted || [];
    state.lastCompleted.push(c);
    var rewardText = (isCareer() ? "+" + fmtNum(c.reward) + " funds · " : "") + "+" + (c.sci || 0) + " science · +" + (c.rep || 0) + " rep";
    toast("Contract complete: " + c.name, "good");
    banner("CONTRACT COMPLETE", c.name + " · " + rewardText, 4200);
    A.sfx("fanfare");
    if (c.news) showCineCard("contract", c.news, c.goal, rewardText, 3600);
    else showCineCard("contract", c.name, c.goal, rewardText, 2800);
    if (c.id === "ember_landing") state.victory = true;
    saveGame();
  }
  function checkContracts(ev, dt) {
    var newly = [];
    if (!sim) return newly;
    var guard = 0;
    while (guard++ < 14) {
      var list = allActiveContracts(), any = false;
      for (var i = 0; i < list.length; i++) {
        var c = list[i];
        if ((state.completed.indexOf(c.id) !== -1) || (state.sideDone.indexOf(c.id) !== -1)) continue;
        if (contractMet(c, ev || null)) { completeContract(c); newly.push(c); any = true; }
      }
      if (!any) break;
    }
    return newly;
  }
  function acceptSide(id) {
    var c = D.SIDE_BY_ID[id]; if (!c) return false;
    if (state.sideActive.length >= 3) { toast("You can hold three side contracts at a time.", "warn"); A.sfx("deny"); return false; }
    if (state.sideActive.indexOf(id) !== -1 || state.sideDone.indexOf(id) !== -1) return false;
    state.sideActive.push(id); A.sfx("add"); toast("Contract accepted: " + c.name, "good");
    if (state.overlay === "contracts") renderContracts();
    saveGame(); return true;
  }
  function abandonSide(id) {
    state.sideActive = state.sideActive.filter(function (x) { return x !== id; });
    if (state.overlay === "contracts") renderContracts();
    saveGame();
  }
  function buyTech(id) {
    var t = techById(id); if (!t) return { ok: false, reason: "Unknown technology." };
    if (state.tech.indexOf(id) !== -1) return { ok: false, reason: "Already researched." };
    var pre = t.col === 0 ? true : state.tech.some(function (tid) { var o = techById(tid); return o && o.col === t.col - 1; });
    if (!pre) return { ok: false, reason: "Research a technology in the column to the left first." };
    if (state.science < t.cost) return { ok: false, reason: "Not enough science. You need " + (t.cost - state.science) + " more." };
    state.science -= t.cost; state.tech.push(id); syncUnlocked();
    A.sfx("unlock"); toast("Researched: " + t.name + " · " + (t.parts || []).length + " parts unlocked", "good");
    if (state.overlay === "tech") renderTech();
    if (state.screen === "vab") { buildPalette(); refreshVAB(); }
    saveGame();
    return { ok: true, tech: t };
  }
  function hireCrew() {
    var cost = 900;
    if (isCareer() && state.funds < cost) { toast("Not enough funds to hire a cadet (" + fmtNum(cost) + ").", "warn"); A.sfx("deny"); return false; }
    var next = null;
    for (var i = 0; i < D.CREW_NAMES.length; i++) { var n = D.CREW_NAMES[i], has = state.crew.some(function (c) { return c.name === n; }); if (!has) { next = n; break; } }
    if (!next) { toast("No more cadets are looking for work.", "warn"); return false; }
    pay(cost);
    var nid = state.crew.reduce(function (a, c) { return Math.max(a, c.id); }, 0) + 1;
    state.crew.push({ id: nid, name: next, level: 0, missions: 0 });
    A.sfx("add"); toast("Hired " + next + " for the programme.", "good");
    if (state.overlay === "crew") renderCrew();
    saveGame(); return true;
  }

  /* ---- persistence ---- */
  function serializeRun() {
    return {
      v: SAVE_VER, mode: state.mode, slot: state.slot, funds: state.funds, science: state.science, rep: state.rep,
      tech: state.tech.slice(), completed: state.completed.slice(), sideActive: state.sideActive.slice(), sideDone: state.sideDone.slice(),
      milestones: Object.assign({}, state.milestones), crew: state.crew.map(function (c) { return { id: c.id, name: c.name, level: c.level, missions: c.missions }; }),
      design: D.cloneDesign(state.design), rocketName: state.rocketName, stats: state.stats, symmetry: state.symmetry,
      epiDone: (state.epiDone || []).slice(), tutorial: state.tutorial ? { id: state.tutorial.id } : null, victory: !!state.victory,
      vessels: (state.vessels || []).slice(0, 8).map(function (v) { return { id: v.id, name: v.name, design: D.cloneDesign(v.design), state: v.state || null, status: v.status || "In flight" }; }),
      vesselSeq: state.vesselSeq || 1, savedAt: Date.now()
    };
  }
  function migrateV1(o) {
    var tech = D.BASE_TECH.slice();
    if ((o.completed || []).length) tech = ["basic", "survivability", "electrics", "rocketry"];
    return {
      v: SAVE_VER, mode: o.sandbox ? "sandbox" : "career", slot: 0, funds: typeof o.funds === "number" ? o.funds : C.START_FUNDS, science: 0, rep: 0,
      tech: tech, completed: (o.completed || []).filter(function (id) { return D.STORY_BY_ID[id]; }), sideActive: [], sideDone: [],
      milestones: {}, crew: freshCrew(), design: D.cloneDesign(o.design), rocketName: o.rocketName || "KESTREL I",
      stats: Object.assign({ flights: 0, landings: 0, maxAlt: 0, bestOrbit: 0, crashes: 0, science: 0 }, o.stats || {}), symmetry: 1, tutorial: null, victory: false, savedAt: 0
    };
  }
  function readSlot(n) {
    try {
      var raw = localStorage.getItem(slotKey(n));
      if (raw) { var s = JSON.parse(raw); if (s && s.v === SAVE_VER && s.design && Array.isArray(s.design.stack)) { s.slot = n; return s; } }
      if ((n || 0) === 0) { var old = localStorage.getItem("arcade.starlift.v1"); if (old) { var o = JSON.parse(old); if (o && o.v === 1 && o.design && Array.isArray(o.design.stack)) return migrateV1(o); } }
    } catch (e) {}
    return null;
  }
  function loadSave(slot) {
    var n = slot == null ? (state.lastSlot != null ? state.lastSlot : 0) : slot;
    var s = readSlot(n); if (!s && n !== 0) s = readSlot(0);
    return s;
  }
  function saveGame() {
    if (state.screen === "title" || state.screen === "loading") return;
    try {
      localStorage.setItem(slotKey(state.slot), JSON.stringify(serializeRun()));
      localStorage.setItem("arcade.starlift.lastSlot", String(state.slot));
      state.lastSlot = state.slot; state.hasSave = true;
    } catch (e) {}
  }
  function applySave(s) {
    state.mode = s.mode || (s.sandbox ? "sandbox" : "career");
    state.slot = s.slot || 0;
    state.funds = s.mode === "sandbox" ? 999999 : (typeof s.funds === "number" ? s.funds : C.START_FUNDS);
    state.science = typeof s.science === "number" ? s.science : 0;
    state.rep = typeof s.rep === "number" ? s.rep : 0;
    state.tech = Array.isArray(s.tech) ? s.tech.slice() : D.BASE_TECH.slice();
    state.completed = Array.isArray(s.completed) ? s.completed.slice() : [];
    state.sideActive = Array.isArray(s.sideActive) ? s.sideActive.slice() : [];
    state.sideDone = Array.isArray(s.sideDone) ? s.sideDone.slice() : [];
    state.epiDone = Array.isArray(s.epiDone) ? s.epiDone.slice() : [];
    state.milestones = Object.assign({}, s.milestones || {});
    state.crew = Array.isArray(s.crew) && s.crew.length ? s.crew.map(function (c) { return { id: c.id, name: c.name, level: c.level || 0, missions: c.missions || 0 }; }) : freshCrew();
    state.design = D.cloneDesign(s.design || D.starterDesign());
    state.rocketName = s.rocketName || "KESTREL I";
    state.stats = Object.assign({ flights: 0, landings: 0, maxAlt: 0, bestOrbit: 0, crashes: 0, science: 0 }, s.stats || {});
    state.symmetry = s.symmetry || 1;
    state.tutorial = s.tutorial && D.TUTORIALS.filter(function (t) { return t.id === s.tutorial.id; })[0] ? { id: s.tutorial.id } : null;
    state.victory = !!s.victory; state.victoryShown = !!s.victory; state.lastCompleted = []; state.undoStack = [];
    state.vessels = Array.isArray(s.vessels) ? s.vessels.filter(function (v) { return v && v.id && v.design && v.state; }).map(function (v) { return { id: v.id, name: v.name || "Vessel", design: D.cloneDesign(v.design), state: fixSim(v.state), status: v.status || "In flight" }; }) : [];
    state.vesselSeq = s.vesselSeq || (state.vessels.reduce(function (a, v) { return Math.max(a, v.id); }, 0) + 1);
    state.currentVessel = 0; state.iva = false;
    state.sandbox = state.mode === "sandbox";
    syncUnlocked();
  }
  function resetRun(mode, slot) {
    state.mode = mode || "career"; state.slot = slot || 0; state.sandbox = state.mode === "sandbox";
    state.funds = state.sandbox ? 999999 : C.START_FUNDS; state.science = state.sandbox ? 500 : 0; state.rep = 0;
    state.tech = state.sandbox ? D.TECHS.map(function (t) { return t.id; }) : D.BASE_TECH.slice();
    state.completed = []; state.sideActive = []; state.sideDone = []; state.epiDone = []; state.milestones = {};
    state.crew = freshCrew(); state.flightCrew = [];
    state.design = D.starterDesign(); state.rocketName = "KESTREL I"; state.undoStack = []; state.symmetry = 1;
    state.stats = { flights: 0, landings: 0, maxAlt: 0, bestOrbit: 0, crashes: 0, science: 0 };
    state.victory = false; state.victoryShown = false; state.lastCompleted = []; state.tutorial = null; state.news = [];
    state.vessels = []; state.vesselSeq = 1; state.currentVessel = 0; state.iva = false;
    syncUnlocked();
  }
  function newCareer() { resetRun("career", state.nextSlot || 0); state.nextSlot = 0; enterVAB(); saveGame(); showStoryCard(0); toast("New career started. Kestrel I is ready on the pad.", "good"); }
  function startSandbox() { resetRun("sandbox", 2); enterVAB(); saveGame(); toast("Sandbox open. Every part is researched and launches are free.", "good"); }
  function startScience() { resetRun("science", state.nextSlot || 0); state.nextSlot = 0; enterVAB(); saveGame(); showStoryCard(0); toast("Science mode: research parts with science. Launches are free.", "good"); }
  function startRun(mode, slot) { resetRun(mode, slot || 0); enterVAB(); saveGame(); if (mode !== "sandbox") showStoryCard(0); }
  function continueGame() {
    var s = loadSave();
    if (!s) { openNewGame(); return; }
    applySave(s); state.lastCompleted = []; enterVAB();
    toast(modeLabel() + " loaded · slot " + (state.slot + 1) + " · " + fmtNum(state.funds) + " funds.", "good");
  }
  function showStoryCard(i) {
    var card = D.STORY_CARDS[i]; if (!card) return;
    showCineCard("story", card.title, card.body, card.eyebrow, 4200);
  }
  function refreshTitle() {
    var last = 0, best = 0;
    try { last = Number(localStorage.getItem("arcade.starlift.lastSlot") || 0); } catch (e) {}
    state.lastSlot = last;
    var s = readSlot(last); if (!s) { for (var k = 2; k >= 0; k--) { s = readSlot(k); if (s) { last = k; state.lastSlot = k; break; } } }
    state.hasSave = !!s;
    var cont = $("titleContinueBtn");
    if (s) {
      var total = s.completed ? s.completed.length : 0;
      if (cont) { cont.classList.remove("hidden"); cont.textContent = "Continue · slot " + (last + 1) + " · " + (s.mode || "career").toUpperCase(); }
      var line = $("titleSaveLine");
      if (line) line.textContent = "Slot " + (last + 1) + ": " + (s.mode || "career").toUpperCase() + " · " + fmtNum(s.funds || 0) + " funds · " + (s.completed ? s.completed.length : 0) + "/" + D.STORY.length + " story contracts · " + ((s.stats && s.stats.flights) || 0) + " flights.";
    } else {
      if (cont) cont.classList.add("hidden");
      var line2 = $("titleSaveLine");
      if (line2) line2.textContent = "No mission on file yet. Start a career with the Kestrel I on the pad.";
    }
    A.updateButtons();
  }
  function hideOverlays() {
    ["how", "pause", "contracts", "results", "victory", "newgame", "tech", "crew", "science", "settings", "training", "tracking"].forEach(function (id) { hide(id); });
  }
  function openOverlay(name) {
    if (name === "how") state.howReturn = (state.overlay && state.overlay !== "how") ? state.overlay : null;
    state.overlay = name;
    hideOverlays();
    if (name === "contracts") renderContracts();
    if (name === "tech") renderTech();
    if (name === "crew") renderCrew();
    if (name === "science") renderScience();
    if (name === "newgame") renderNewGame();
    if (name === "training") renderTraining();
    if (name === "settings") renderSettings();
    if (name === "tracking") renderTracking();
    if (name === "pause") {
      $("pauseSub").textContent = state.screen === "vab" ? "The hangar waits. Your design is saved." : "Take a breath. Your rocket is frozen exactly where you left it.";
      $("pauseRevertBtn").textContent = state.screen === "vab" ? "Back to Hangar" : "Revert to Hangar";
      $("pauseRevertBtn").classList.toggle("hidden", state.screen === "vab");
    }
    show(name);
    A.setThrust(0, false);
    if (name !== "how" && name !== "science") A.suspend();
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
      if (was === "pause" || was === "contracts" || was === "how" || was === "science" || was === "tech" || was === "crew" || was === "tracking") A.setThrust(sim.throttle, sim.active && !sim.eva && sim.engineInfo().thrust > 0);
    } else if (state.screen === "vab") A.setScene("vab");
    else if (state.screen === "title") A.setScene("title");
  }
  function newCareerWithIntro() { openNewGame(); }
  function startSandboxWithIntro() { playCareerIntro("sandbox", function () { startSandbox(); }); }
  function continueGameWithIntro() { playCareerIntro("resume", function () { continueGame(); }); }

  /* ---- screens: new game, tech, crew, science, training, settings, contracts ---- */
  function renderNewGame() {
    var modeBox = $("ngModes");
    if (modeBox) {
      state.newMode = state.newMode || "career";
      var modes = [
        { id: "career", name: "Career", icon: "◈", desc: "Funds, science and reputation. Run contracts, research parts, pay for launches." },
        { id: "science", name: "Science", icon: "🔬", desc: "No funds. Earn science from experiments and contracts to research new parts." },
        { id: "sandbox", name: "Sandbox", icon: "∞", desc: "Every part researched. Free launches. Build anything." }
      ];
      modeBox.innerHTML = modes.map(function (m) { return '<button type="button" class="ng-mode' + (state.newMode === m.id ? " on" : "") + '" data-mode="' + m.id + '"><b>' + m.icon + ' ' + m.name + '</b><span>' + m.desc + '</span></button>'; }).join("");
      Array.prototype.forEach.call(modeBox.querySelectorAll(".ng-mode"), function (b) {
        b.addEventListener("click", function () { A.init(); state.newMode = b.getAttribute("data-mode"); renderNewGame(); A.sfx("click"); });
      });
    }
    var box = $("ngSlots"); if (!box) return;
    box.innerHTML = "";
    for (var i = 0; i < 3; i++) {
      var s = readSlot(i), btn = document.createElement("button");
      btn.type = "button"; btn.className = "ng-slot" + (s ? " filled" : ""); btn.setAttribute("data-slot", i);
      if (s) {
        btn.innerHTML = '<b>Slot ' + (i + 1) + ' · ' + (s.mode || "career").toUpperCase() + '</b><span>' + fmtNum(s.funds || 0) + ' funds · ' + fmtNum(s.science || 0) + ' science · ' + (s.completed ? s.completed.length : 0) + '/' + D.STORY.length + ' story contracts</span><small>' + ((s.completed && s.completed.length) ? "Next: " + ((function () { for (var k = 0; k < D.STORY.length; k++) if ((s.completed || []).indexOf(D.STORY[k].id) === -1) return D.STORY[k].name; return "Free flight"; })()) : "A new career awaits.") + ' · ' + ((s.stats && s.stats.flights) || 0) + ' flights</small><i>Overwrite with new ' + state.newMode + '</i>';
      } else {
        btn.innerHTML = '<b>Slot ' + (i + 1) + ' · Empty</b><span>Start a new ' + state.newMode + ' mission here.</span><i>Start →</i>';
      }
      (function (slotIdx) { btn.addEventListener("click", function () { A.init(); A.sfx("click"); beginNew(state.newMode || "career", slotIdx); }); })(i);
      box.appendChild(btn);
    }
  }
  function openNewGame() { state.newMode = state.newMode || "career"; openOverlay("newgame"); }
  function beginNew(mode, slot) {
    state.overlay = null; hideOverlays(); state.nextSlot = slot;
    if (mode === "career") { playCareerIntro("career", function () { state.nextSlot = 0; resetRun("career", slot); enterVAB(); saveGame(); showStoryCard(0); toast("New career started in slot " + (slot + 1) + ". Kestrel I is ready on the pad.", "good"); }); }
    else { resetRun(mode, slot); enterVAB(); saveGame(); if (mode === "science") showStoryCard(0); toast((mode === "science" ? "Science mode started" : "Sandbox started") + " in slot " + (slot + 1) + ".", "good"); }
  }
  function renderTech() {
    var box = $("techTree"); if (!box) return;
    var bal = $("techScience"); if (bal) bal.textContent = fmtNum(state.science);
    box.innerHTML = "";
    D.TECHS.forEach(function (t) {
      var owned = state.tech.indexOf(t.id) !== -1;
      var pre = t.col === 0 ? true : state.tech.some(function (tid) { var o = techById(tid); return o && o.col === t.col - 1; });
      var afford = state.science >= t.cost;
      var card = document.createElement("div");
      card.className = "tech-card" + (owned ? " owned" : (pre && afford ? " ready" : (pre ? " short" : " locked")));
      card.setAttribute("data-tech", t.id);
      var partsHtml = (t.parts || []).map(function (pid) { return '<span class="tp">' + esc(PARTS[pid] ? PARTS[pid].short || PARTS[pid].name : pid) + '</span>'; }).join("");
      card.innerHTML = '<div class="tc-head"><span class="tc-icon">' + t.icon + '</span><div><b>' + esc(t.name) + '</b><small>' + (owned ? "RESEARCHED" : (pre ? t.cost + " science" : "Locked")) + '</small></div><span class="tc-col">T' + (t.col + 1) + '</span></div><p>' + esc(t.desc) + '</p><div class="tc-parts">' + partsHtml + '</div>' + (owned ? '<span class="tc-owned">✓ In service</span>' : '<button type="button" class="btn tiny ' + (pre && afford ? "primary" : "ghost") + ' tc-buy" data-tech="' + t.id + '"' + (pre && afford ? "" : " disabled") + '>' + (pre ? "Research · " + t.cost + " science" : "Needs column T" + t.col) + '</button>');
      var btn = card.querySelector(".tc-buy");
      if (btn) btn.addEventListener("click", function () { A.init(); var r = buyTech(t.id); if (!r.ok) { toast(r.reason, "warn"); A.sfx("deny"); } });
      box.appendChild(card);
    });
  }
  function renderCrew() {
    var box = $("crewList"); if (!box) return;
    var line = $("crewLine");
    if (line) line.textContent = state.crew.length + " cadets on the roster · " + (isCareer() ? fmtNum(900) + " funds to hire" : "free to hire in this mode") + " · a pod needs one cadet per seat at launch.";
    box.innerHTML = "";
    state.crew.forEach(function (c) {
      var el = document.createElement("div"); el.className = "crew-card";
      el.innerHTML = '<span class="crew-face" style="--h:' + ((c.id * 47) % 360) + '">' + c.name.split(" ").map(function (x) { return x[0]; }).join("") + '</span><b>' + esc(c.name) + '</b><small>Level ' + (c.level + 1) + ' cadet · ' + c.missions + ' mission' + (c.missions === 1 ? "" : "s") + '</small>';
      box.appendChild(el);
    });
    var hire = $("crewHireBtn"); if (hire) hire.disabled = state.crew.length >= D.CREW_NAMES.length;
  }
  function renderScience() {
    var ctxBox = $("scienceCtx"), list = $("scienceList"), dataBox = $("scienceData"), foot = $("scienceFoot");
    if (!sim || !ctxBox) return;
    var ctx = sim.scienceContext();
    ctxBox.innerHTML = '<b>' + esc(ctx.body.name) + '</b> · ' + esc(ctx.biome) + ' · ' + esc(D.SITUATION_LABEL[ctx.situation] || ctx.situation) + '<small>' + (sim.eva ? "Cadet on EVA" : "Ship") + ' · experiments in this situation pay less each repeat · data is worth full value only when recovered on Verdant; transmitting pays half.</small>';
    list.innerHTML = "";
    D.EXPERIMENTS.forEach(function (e) {
      var a = sim.expAvailable(e.id);
      var row = document.createElement("div"); row.className = "sci-row" + (a.ok ? "" : " off"); row.setAttribute("data-exp", e.id);
      row.innerHTML = '<span class="sci-ic">' + e.icon + '</span><div class="sci-body"><b>' + esc(e.name) + '</b><small>' + esc(a.ok ? ("Worth " + a.value + " science" + (a.times ? " (repeat " + a.times + ")" : "")) : a.reason) + '</small></div><button type="button" class="btn tiny ' + (a.ok ? "primary" : "ghost") + ' sci-run" data-exp="' + e.id + '"' + (a.ok ? "" : " disabled") + '>Run</button>';
      var b = row.querySelector(".sci-run");
      if (b) b.addEventListener("click", function () { A.init(); runFlightExperiment(e.id); });
      list.appendChild(row);
    });
    dataBox.innerHTML = "";
    if (!sim.scienceData.length) dataBox.innerHTML = '<div class="sci-empty">No data in the hold yet. Run an experiment above.</div>';
    sim.scienceData.forEach(function (d, idx) {
      var row = document.createElement("div"); row.className = "sci-row data";
      var where = (D.BODY[d.body] ? D.BODY[d.body].name : d.body) + " · " + d.biome + " · " + (D.SITUATION_LABEL[d.situation] || d.situation);
      row.innerHTML = '<span class="sci-ic">' + d.icon + '</span><div class="sci-body"><b>' + esc(d.name) + ' <em>' + d.value + '</em></b><small>' + esc(where) + '</small></div><button type="button" class="btn tiny ghost sci-tx" data-idx="' + idx + '"' + (sim.hasAntenna ? "" : " disabled title='Fit a Relay Antenna to transmit'") + '>Transmit +' + Math.max(1, Math.round(d.value * 0.5)) + '</button>';
      var tb = row.querySelector(".sci-tx");
      if (tb) tb.addEventListener("click", function () { A.init(); transmitScienceAt(idx); });
      dataBox.appendChild(row);
    });
    if (foot) foot.textContent = "Data held: " + sim.scienceData.length + " · " + sim.scienceTotal() + " science if recovered" + (sim.hasAntenna ? " · antenna ready" : " · no antenna fitted");
  }
  function renderSettings() {
    var m = $("setMute"); if (m) m.textContent = A.isMuted() ? "Sound: OFF" : "Sound: ON";
    var s = $("setSens"); if (s) { s.value = String(Math.round((state.settings.sens || 1) * 10)); }
    var q = $("setQuality"); if (q) q.textContent = "Particles: " + (state.settings.particles === false ? "LOW" : "FULL");
  }
  function renderTraining() {
    var box = $("trainingList"); if (!box) return;
    box.innerHTML = "";
    D.TUTORIALS.forEach(function (t) {
      var row = document.createElement("div"); row.className = "train-row";
      row.innerHTML = '<div><b>' + esc(t.name) + '</b><span>' + esc(t.goal) + '</span></div><button type="button" class="btn tiny primary train-start" data-tut="' + t.id + '">Start</button>';
      row.querySelector(".train-start").addEventListener("click", function () { A.init(); startTutorial(t.id); });
      box.appendChild(row);
    });
  }
  function startTutorial(id) {
    var t = D.TUTORIALS.filter(function (x) { return x.id === id; })[0]; if (!t) return;
    resetRun("sandbox", 2); state.slot = 2;
    if (t.design === "orbit") state.design = D.orbitDesign();
    else if (t.design === "lander") state.design = D.landerDesign();
    else if (t.design === "rover") state.design = D.roverDesign();
    else state.design = D.starterDesign();
    if (t.id === "docking") { state.design = D.orbitDesign(); state.design.stack.splice(3, 0, { uid: "tutdock", id: "docking" }); state.tech = D.TECHS.map(function (x) { return x.id; }); syncUnlocked(); }
    state.tutorial = { id: id };
    state.overlay = null; hideOverlays(); state.sandbox = true; state.mode = "sandbox"; state.funds = 999999; syncUnlocked();
    enterVAB(); saveGame();
    toast("Training: " + t.name + ". Load the craft and press Launch.", "good");
    renderTutorialBox();
  }
  function currentTutorial() { if (!state.tutorial) return null; return D.TUTORIALS.filter(function (x) { return x.id === state.tutorial.id; })[0] || null; }
  function renderTutorialBox() {
    var box = $("tutorialBox"); if (!box) return;
    var t = currentTutorial();
    if (!t || state.screen === "title") { box.classList.add("hidden"); return; }
    box.classList.remove("hidden");
    box.innerHTML = '<div class="tb-head"><b>TRAINING · ' + esc(t.name) + '</b><button type="button" class="tb-x" aria-label="End training">✕</button></div><ol>' + t.steps.map(function (s) { return '<li>' + esc(s) + '</li>'; }).join("") + '</ol>';
    box.querySelector(".tb-x").addEventListener("click", function () { state.tutorial = null; box.classList.add("hidden"); saveGame(); });
  }
  /* ============================================================ PROGRAM UPGRADE: VAB, new part art ============================================================ */
  function partWidth(id) {
    var W2 = { pod: 1.7, probe: 1.1, lander: 1.9, cabin: 2.3, finch: 1.15, dove: 1.5, sparrow: 1.8, albatross: 2.1, pelican: 2.35, aurora: 2.65, taper: 1.9, nose: 1.2, pip: 1.3, tern: 1.5, skipper: 1.8, heron: 1.6, gale: 1.7, osprey: 2.4, chute: 0.95, clamp: 2.0, separator: 1.9, heatshield: 1.85, heatshield2: 2.0, docking: 1.6, battery: 1.4, reaction: 1.4, antenna: 1.0, thermo: 0.8, baro: 0.8, magnet: 0.8, goo: 1.3, materials: 1.7, telescope: 1.2, rover: 1.55, fairing: 1.6, jet: 1.45, batteryLarge: 1.5, wren: 1.0, kite: 1.1, thistle: 1.0, kestrelT: 1.9, skua: 1.6, longtank: 2.1, cormorant: 2.8, gannet: 2.3, colossus: 2.7, cedar: 1.5, redwood: 1.9, clampHeavy: 2.6, adapter2: 2.4, noseHeavy: 2.4, fairingBig: 2.6, titan: 3.2, torch: 1.8, atom: 2.0, ion: 1.1, puff: 1.2, squirt: 1.3, reaction2: 1.6, rcsBig: 1.5, truss: 1.7, airlock: 2.0, hub: 2.1, hab: 2.3, cupola: 2.0, delta: 1.8, canard: 1.2, tail: 1.6, heatshield3: 2.4, legsHeavy: 1.8, ridge: 1.6, seismo: 1.1, drill: 1.4, spectro: 0.9, reactor: 1.5, solarHuge: 1.8, antennaBig: 1.4 };
    return W2[id] || 1.6;
  }
  function visualDesign(sim) {
    var stack = [], i, k;
    for (i = sim.stages.length - 1; i >= sim.stageIndex; i--) {
      for (k = 0; k < sim.stages[i].parts.length; k++) stack.push({ uid: sim.stages[i].parts[k].uid, id: sim.stages[i].parts[k].id });
    }
    var boostersAlive = sim.boosters.some(function (b) { return b.alive; });
    var radials = [];
    for (i = 0; i < sim.design.radials.length; i++) {
      var r = sim.design.radials[i];
      var rp = PARTS[r.id];
      var keep = !!rp && !(rp.thrust && !boostersAlive);
      if (keep) radials.push({ uid: r.uid, id: r.id, anchor: Math.max(0, Math.min(stack.length - 1, r.anchor == null ? stack.length - 1 : r.anchor)) });
    }
    return { stack: stack, radials: radials };
  }
  function partIcon(id, size) {
    var s = size || 22;
    if (!PART_ICONS[id]) {
      var p = PARTS[id] || {}, k = p.kind || "Part", col = "#9aa9c7", glyph = "◆";
      if (k === "Command") { glyph = "◉"; col = "#ffb454"; } else if (k === "Rover") { glyph = "🛞"; col = "#ffb454"; } else if (k === "Tank") { glyph = "▮"; col = "#f4f1e6"; } else if (k === "Engine") { glyph = "▲"; col = "#ff8a4c"; } else if (k === "Booster") { glyph = "⇈"; col = "#ffd08a"; } else if (k === "Power") { glyph = id === "solar" ? "☀" : "⚡"; col = "#5fe3f0"; } else if (k === "Science") { glyph = id === "telescope" ? "🔭" : (id === "goo" ? "🫙" : (id === "magnet" ? "🧲" : "🌡")); col = "#9fe6b8"; } else if (k === "Control") { glyph = "✦"; col = "#c9d6e8"; } else if (k === "Aero") { glyph = "◤"; col = "#ff9a58"; } else if (k === "Thermal") { glyph = "⛨"; col = "#8f897a"; } else if (k === "Structure") { glyph = id === "docking" ? "◎" : "▤"; col = "#c6d2e6"; } else if (k === "Utility") { glyph = "📡"; col = "#8fa6cf"; } else if (k === "Stage") { glyph = "═"; col = "#ffb454"; }
      PART_ICONS[id] = '<rect x="4" y="4" width="16" height="16" rx="4" fill="#101a32" stroke="' + col + '" stroke-width="1.3"/><text x="12" y="16.5" font-size="10" text-anchor="middle" fill="' + col + '" font-family="ui-sans-serif,system-ui">' + glyph + '</text>';
    }
    return '<svg viewBox="0 0 24 24" width="' + s + '" height="' + s + '" aria-hidden="true" focusable="false" style="display:block">' + PART_ICONS[id] + '</svg>';
  }
  function extraGrad(c, x0, x1, stops) { var g = c.createLinearGradient(x0, 0, x1, 0); for (var i = 0; i < stops.length; i++) g.addColorStop(stops[i][0], stops[i][1]); return g; }
  function extraCream(c, x0, x1) { return extraGrad(c, x0, x1, [[0, "#fff9ec"], [0.3, "#f7f2e4"], [0.62, "#e3ddce"], [0.86, "#bcb5a4"], [1, "#8f897a"]]); }
  function extraSteel(c, x0, x1) { return extraGrad(c, x0, x1, [[0, "#c6d2e6"], [0.3, "#e8eff9"], [0.56, "#98a5bd"], [0.82, "#5b6780"], [1, "#343d54"]]); }
  function extraDark(c, x0, x1) { return extraGrad(c, x0, x1, [[0, "#4a5670"], [0.4, "#2b3448"], [1, "#121828"]]); }
  function drawExtraPart(c, id, pp, w, hh, yt, yb, hw, pxPerM, lw) {
    var outline = "rgba(7,11,24,.72)"; c.strokeStyle = outline; c.lineWidth = lw;
    /* map the expansion parts onto existing vector art, then add station modules below */
    if (id === "adapter2") id = "taper";
    else if (id === "heatshield3") id = "heatshield2";
    else if (id === "fairingBig") id = "fairing";
    else if (id === "noseHeavy") id = "nose";
    else if (id === "ridge") id = "rover";
    else if (id === "reactor" || id === "solarHuge") id = "batteryLarge";
    else if (id === "antennaBig") id = "antenna";
    else if (id === "seismo" || id === "drill" || id === "spectro") id = "goo";
    if (id === "lander") {
      c.fillStyle = extraCream(c, -hw, hw); roundRect(c, -hw, yt + hh * 0.1, w, hh * 0.82, pxPerM * 0.3); c.fill(); c.stroke();
      c.fillStyle = extraDark(c, -hw, hw); roundRect(c, -hw, yb - hh * 0.14, w, hh * 0.14, pxPerM * 0.12); c.fill(); c.stroke();
      c.fillStyle = "#ff6b4a"; c.fillRect(-hw + lw, yt + hh * 0.2, w - lw * 2, hh * 0.08);
      for (var lw2 = 0; lw2 < 3; lw2++) { var wx = -hw * 0.62 + lw2 * hw * 0.62; c.fillStyle = "#1c2742"; roundRect(c, wx - hw * 0.2, yt + hh * 0.44, hw * 0.4, hh * 0.22, pxPerM * 0.08); c.fill(); c.fillStyle = "#5fe3f0"; c.fillRect(wx - hw * 0.13, yt + hh * 0.49, hw * 0.26, hh * 0.1); }
      c.strokeStyle = "#c8d4ee"; c.lineWidth = Math.max(1.4, pxPerM * 0.09); c.beginPath(); c.moveTo(-hw * 0.9, yt + hh * 0.16); c.lineTo(-hw * 0.9, yt - pxPerM * 0.35); c.stroke(); c.fillStyle = "#ffb454"; c.beginPath(); c.arc(-hw * 0.9, yt - pxPerM * 0.4, Math.max(1.3, pxPerM * 0.1), 0, 6.283); c.fill();
    } else if (id === "cabin") {
      c.fillStyle = extraSteel(c, -hw, hw); roundRect(c, -hw, yt, w, hh, pxPerM * 0.22); c.fill(); c.stroke();
      c.fillStyle = "#ffb454"; c.fillRect(-hw + lw, yt + hh * 0.16, w - lw * 2, hh * 0.07); c.fillRect(-hw + lw, yt + hh * 0.8, w - lw * 2, hh * 0.06);
      c.fillStyle = "#1c2742"; roundRect(c, -hw * 0.42, yt + hh * 0.34, hw * 0.84, hh * 0.34, pxPerM * 0.1); c.fill();
      for (var cw = -1; cw <= 1; cw++) { c.fillStyle = "#5fe3f0"; c.fillRect(cw * hw * 0.26 - hw * 0.07, yt + hh * 0.4, hw * 0.14, hh * 0.18); }
      c.fillStyle = "rgba(255,255,255,.4)"; roundRect(c, -hw * 0.8, yt + hh * 0.06, w * 0.08, hh * 0.88, 2); c.fill();
      c.fillStyle = "rgba(28,39,66,.5)"; c.font = "800 " + Math.max(6, pxPerM * 0.32) + "px ui-monospace,monospace"; c.textAlign = "center"; c.fillText("OSPREY · 3", 0, yt + hh * 0.76);
    } else if (id === "taper") {
      c.fillStyle = extraSteel(c, -hw, hw); c.beginPath(); c.moveTo(-hw, yb); c.lineTo(hw, yb); c.lineTo(hw * 0.7, yt); c.lineTo(-hw * 0.7, yt); c.closePath(); c.fill(); c.stroke();
      c.fillStyle = "#ffb454"; c.fillRect(-hw * 0.78, yb - hh * 0.22, w * 0.78, hh * 0.1); c.fillStyle = "#1c2742"; c.fillRect(-hw * 0.72, yt + hh * 0.1, w * 0.72, hh * 0.08);
    } else if (id === "nose") {
      var ng = extraCream(c, -hw, hw); c.fillStyle = ng; c.beginPath(); c.moveTo(-hw, yb); c.quadraticCurveTo(-hw * 0.72, yt + hh * 0.36, 0, yt); c.quadraticCurveTo(hw * 0.72, yt + hh * 0.36, hw, yb); c.closePath(); c.fill(); c.stroke();
      c.fillStyle = "#ff6b4a"; c.beginPath(); c.moveTo(-hw * 0.26, yt + hh * 0.2); c.quadraticCurveTo(-hw * 0.1, yt + hh * 0.06, 0, yt); c.quadraticCurveTo(hw * 0.1, yt + hh * 0.06, hw * 0.26, yt + hh * 0.2); c.closePath(); c.fill();
      c.fillStyle = "rgba(255,255,255,.45)"; c.beginPath(); c.moveTo(-hw * 0.7, yb - hh * 0.06); c.quadraticCurveTo(-hw * 0.46, yt + hh * 0.4, -hw * 0.16, yt + hh * 0.2); c.lineTo(-hw * 0.34, yb - hh * 0.06); c.closePath(); c.fill();
    } else if (id === "heatshield") {
      c.fillStyle = extraDark(c, -hw, hw); roundRect(c, -hw, yt + hh * 0.2, w, hh * 0.8, pxPerM * 0.18); c.fill(); c.stroke();
      c.fillStyle = "rgba(255,130,70,.6)"; c.fillRect(-hw + lw, yb - hh * 0.22, w - lw * 2, hh * 0.1);
      c.strokeStyle = "rgba(230,200,170,.4)"; c.lineWidth = Math.max(1, pxPerM * 0.05); for (var hs = 1; hs < 6; hs++) { var hx2 = -hw + hs * w / 6; c.beginPath(); c.moveTo(hx2, yt + hh * 0.3); c.lineTo(hx2 * 1.08, yb - hh * 0.1); c.stroke(); }
    } else if (id === "docking") {
      c.fillStyle = extraSteel(c, -hw, hw); roundRect(c, -hw, yt + hh * 0.18, w, hh * 0.64, pxPerM * 0.1); c.fill(); c.stroke();
      c.fillStyle = extraGrad(c, -hw, hw, [[0, "#ffd694"], [0.4, "#ffb454"], [1, "#c76a2a"]]); c.fillRect(-hw * 0.86, yt + hh * 0.32, w * 0.86, hh * 0.12);
      for (var dp = -2; dp <= 2; dp++) { c.fillStyle = "#c6d2e6"; c.beginPath(); c.moveTo(dp * hw * 0.32 - hw * 0.08, yt + hh * 0.18); c.lineTo(dp * hw * 0.32 + hw * 0.08, yt + hh * 0.18); c.lineTo(dp * hw * 0.24, yt + hh * 0.04); c.closePath(); c.fill(); }
      c.fillStyle = "#1c2742"; c.beginPath(); c.arc(0, yt + hh * 0.55, hw * 0.34, 0, 6.283); c.fill(); c.strokeStyle = "#5fe3f0"; c.lineWidth = Math.max(1, pxPerM * 0.06); c.stroke();
    } else if (id === "battery") {
      c.fillStyle = extraSteel(c, -hw, hw); roundRect(c, -hw, yt, w, hh, pxPerM * 0.1); c.fill(); c.stroke();
      c.fillStyle = "#1c2742"; c.fillRect(-hw * 0.8, yt + hh * 0.18, w * 0.8, hh * 0.64);
      for (var bc = 0; bc < 3; bc++) { c.fillStyle = bc === 1 ? "#5fe3f0" : "#ffb454"; c.fillRect(-hw * 0.7 + bc * hw * 0.5, yt + hh * 0.26, hw * 0.36, hh * 0.48); }
      c.fillStyle = "#f4f1e6"; c.font = "800 " + Math.max(5, pxPerM * 0.3) + "px ui-monospace,monospace"; c.textAlign = "center"; c.fillText("⚡", 0, yt + hh * 0.95);
    } else if (id === "reaction") {
      c.fillStyle = extraDark(c, -hw, hw); roundRect(c, -hw, yt, w, hh, pxPerM * 0.12); c.fill(); c.stroke();
      c.strokeStyle = "#ffb454"; c.lineWidth = Math.max(1.4, pxPerM * 0.09); c.beginPath(); c.arc(0, yt + hh * 0.5, hw * 0.56, time * 1.4, time * 1.4 + 4.2); c.stroke();
      c.fillStyle = "#5fe3f0"; c.beginPath(); c.arc(Math.cos(time * 1.4) * hw * 0.56, yt + hh * 0.5 + Math.sin(time * 1.4) * hw * 0.56, Math.max(1, pxPerM * 0.09), 0, 6.283); c.fill();
    } else if (id === "antenna") {
      c.fillStyle = extraSteel(c, -hw, hw); roundRect(c, -hw, yt + hh * 0.3, w, hh * 0.62, pxPerM * 0.1); c.fill(); c.stroke();
      c.fillStyle = "rgba(255,255,255,.45)"; c.beginPath(); c.ellipse(-hw * 0.2, yt + hh * 0.02, hw * 0.9, hh * 0.2, -0.4, 0, 6.283); c.fill(); c.strokeStyle = outline; c.lineWidth = lw; c.stroke();
      c.fillStyle = "#ff6b4a"; c.beginPath(); c.arc(hw * 0.44, yt + hh * 0.06, Math.max(1.2, pxPerM * 0.09), 0, 6.283); c.fill();
    } else if (id === "thermo" || id === "baro" || id === "magnet") {
      c.fillStyle = extraSteel(c, -hw, hw); roundRect(c, -hw, yt + hh * 0.1, w, hh * 0.8, pxPerM * 0.12); c.fill(); c.stroke();
      if (id === "thermo") { c.fillStyle = "#ff6b4a"; c.beginPath(); c.arc(0, yt + hh * 0.68, hw * 0.34, 0, 6.283); c.fill(); c.strokeStyle = "#ff6b4a"; c.lineWidth = Math.max(1.4, pxPerM * 0.09); c.beginPath(); c.moveTo(0, yt + hh * 0.68); c.lineTo(0, yt - pxPerM * 0.2); c.stroke(); }
      else if (id === "baro") { c.fillStyle = "#f4f1e6"; c.beginPath(); c.arc(0, yt + hh * 0.45, hw * 0.44, 0, 6.283); c.fill(); c.strokeStyle = "#1c2742"; c.beginPath(); c.moveTo(0, yt + hh * 0.45); c.lineTo(hw * 0.3, yt + hh * 0.28); c.stroke(); }
      else { c.strokeStyle = "#c6d2e6"; c.lineWidth = Math.max(1.4, pxPerM * 0.09); c.beginPath(); c.moveTo(hw * 0.9, yt + hh * 0.5); c.lineTo(hw * 2.2, yt + hh * 0.1); c.stroke(); c.fillStyle = "#5fe3f0"; c.beginPath(); c.arc(hw * 2.2, yt + hh * 0.1, Math.max(1.2, pxPerM * 0.1), 0, 6.283); c.fill(); }
    } else if (id === "goo") {
      c.fillStyle = extraSteel(c, -hw, hw); roundRect(c, -hw * 0.92, yt + hh * 0.04, w * 0.92, hh * 0.92, pxPerM * 0.2); c.fill(); c.stroke();
      c.fillStyle = "rgba(110,230,200,.42)"; roundRect(c, -hw * 0.66, yt + hh * 0.24, w * 0.66, hh * 0.62, pxPerM * 0.18); c.fill();
      for (var gd = 0; gd < 5; gd++) { c.fillStyle = gd % 2 ? "#ffb454" : "#9fe6b8"; c.beginPath(); c.arc(-hw * (0.1 + (gd * 0.13) % 0.5), yt + hh * (0.4 + (gd * 0.17) % 0.4) + Math.sin(time * 2 + gd) * 2, Math.max(1.2, pxPerM * 0.1), 0, 6.283); c.fill(); }
      c.fillStyle = "#2b3448"; c.fillRect(-hw * 0.8, yt, w * 0.8, hh * 0.12);
    } else if (id === "materials") {
      c.fillStyle = extraSteel(c, -hw, hw); roundRect(c, -hw, yt, w, hh, pxPerM * 0.12); c.fill(); c.stroke();
      c.fillStyle = "#1c2742"; c.fillRect(-hw * 0.8, yt + hh * 0.18, w * 0.8, hh * 0.62);
      for (var mr = 0; mr < 2; mr++) for (var mc2 = 0; mc2 < 3; mc2++) { c.fillStyle = ["#ffb454", "#5fe3f0", "#9fe6b8", "#ff8a4c", "#c9d6e8", "#ff6b4a"][mr * 3 + mc2]; c.fillRect(-hw * 0.72 + mc2 * hw * 0.5, yt + hh * 0.26 + mr * hh * 0.26, hw * 0.36, hh * 0.16); }
    } else if (id === "telescope") {
      c.fillStyle = extraDark(c, -hw, hw); roundRect(c, -hw * 0.5, yt + hh * 0.56, w * 0.5, hh * 0.4, pxPerM * 0.08); c.fill(); c.stroke();
      c.save(); c.translate(0, yt + hh * 0.46); c.rotate(-0.5); c.fillStyle = extraGrad(c, -hw, hw, [[0, "#ffe0a3"], [0.4, "#ffb454"], [1, "#b45d24"]]); roundRect(c, -hw * 0.3, -pxPerM * 1.1, w * 0.3, pxPerM * 1.7, pxPerM * 0.12); c.fill(); c.strokeStyle = outline; c.lineWidth = lw; c.stroke(); c.fillStyle = "#5fe3f0"; c.beginPath(); c.ellipse(0, -pxPerM * 1.08, hw * 0.34, pxPerM * 0.14, 0, 0, 6.283); c.fill(); c.restore();
    } else if (id === "heatshield2") {
      c.fillStyle = extraDark(c, -hw, hw); roundRect(c, -hw, yt + hh * 0.06, w, hh * 0.94, pxPerM * 0.2); c.fill(); c.stroke();
      c.fillStyle = "#3a2c28"; roundRect(c, -hw * 0.94, yt + hh * 0.28, w * 0.94, hh * 0.42, pxPerM * 0.1); c.fill();
      c.fillStyle = "rgba(255,120,60,.75)"; c.fillRect(-hw + lw, yb - hh * 0.2, w - lw * 2, hh * 0.12);
      c.strokeStyle = "rgba(240,210,180,.45)"; c.lineWidth = Math.max(1, pxPerM * 0.06); for (var a2 = 1; a2 < 7; a2++) { var ax2 = -hw + a2 * w / 7; c.beginPath(); c.moveTo(ax2, yt + hh * 0.16); c.lineTo(ax2 * 1.06, yb - hh * 0.1); c.stroke(); }
      c.fillStyle = "#ffd0a0"; c.font = "800 " + Math.max(5, pxPerM * 0.26) + "px ui-monospace,monospace"; c.textAlign = "center"; c.fillText("AEGIS", 0, yt + hh * 0.52); c.textAlign = "left";
    } else if (id === "rover") {
      c.fillStyle = extraSteel(c, -hw, hw); roundRect(c, -hw, yt + hh * 0.2, w, hh * 0.72, pxPerM * 0.1); c.fill(); c.stroke();
      c.fillStyle = "#1c2742"; c.fillRect(-hw * 0.84, yt + hh * 0.32, w * 0.84, hh * 0.32);
      for (var rw2 = 0; rw2 < 3; rw2++) { c.fillStyle = "#ffb454"; c.beginPath(); c.arc(-hw * 0.6 + rw2 * hw * 0.6, yt + hh * 0.48, hw * 0.2, 0, 6.283); c.fill(); c.fillStyle = "#1c2742"; c.beginPath(); c.arc(-hw * 0.6 + rw2 * hw * 0.6, yt + hh * 0.48, hw * 0.08, 0, 6.283); c.fill(); }
      c.fillStyle = "#5fe3f0"; c.beginPath(); c.arc(hw * 0.7, yt + hh * 0.3, Math.max(1.4, pxPerM * 0.1), 0, 6.283); c.fill();
      c.fillStyle = "#f4f1e6"; c.font = "800 " + Math.max(5, pxPerM * 0.26) + "px ui-monospace,monospace"; c.textAlign = "center"; c.fillText("ROVER", 0, yt + hh * 0.86); c.textAlign = "left";
    } else if (id === "fairing") {
      c.fillStyle = extraCream(c, -hw, hw); c.beginPath(); c.moveTo(-hw, yb); c.lineTo(-hw, yt + hh * 0.42); c.quadraticCurveTo(-hw * 0.72, yt + hh * 0.08, 0, yt); c.quadraticCurveTo(hw * 0.72, yt + hh * 0.08, hw, yt + hh * 0.42); c.lineTo(hw, yb); c.closePath(); c.fill(); c.stroke();
      c.strokeStyle = "rgba(40,48,70,.4)"; c.lineWidth = Math.max(1, pxPerM * 0.06); c.beginPath(); c.moveTo(0, yt + 2); c.lineTo(0, yb); c.stroke();
      c.fillStyle = "#ffb454"; c.fillRect(-hw + lw, yt + hh * 0.62, w - lw * 2, hh * 0.09);
      c.fillStyle = "#1c2742"; c.fillRect(-hw + lw, yb - hh * 0.14, w - lw * 2, hh * 0.09);
      c.fillStyle = "rgba(255,255,255,.4)"; c.beginPath(); c.moveTo(-hw * 0.66, yb - hh * 0.08); c.quadraticCurveTo(-hw * 0.5, yt + hh * 0.36, -hw * 0.14, yt + hh * 0.16); c.lineTo(-hw * 0.3, yb - hh * 0.08); c.closePath(); c.fill();
    } else if (id === "jet") {
      c.fillStyle = extraSteel(c, -hw, hw); roundRect(c, -hw, yt + hh * 0.08, w, hh * 0.56, pxPerM * 0.16); c.fill(); c.stroke();
      c.fillStyle = extraDark(c, -hw, hw); roundRect(c, -hw * 0.86, yt + hh * 0.14, w * 0.86, hh * 0.2, pxPerM * 0.08); c.fill();
      c.fillStyle = "#0f1628"; c.beginPath(); c.ellipse(0, yt + hh * 0.24, hw * 0.62, hh * 0.08, 0, 0, 6.283); c.fill();
      c.strokeStyle = "#8fa6cf"; c.lineWidth = Math.max(1, pxPerM * 0.06); for (var jb = -2; jb <= 2; jb++) { c.beginPath(); c.moveTo(jb * hw * 0.22, yt + hh * 0.24); c.lineTo(jb * hw * 0.16, yt + hh * 0.3); c.stroke(); }
      c.strokeStyle = outline; c.lineWidth = lw; c.fillStyle = extraDark(c, -hw, hw); c.beginPath(); c.moveTo(-hw * 0.5, yt + hh * 0.64); c.lineTo(hw * 0.5, yt + hh * 0.64); c.lineTo(hw * 0.72, yb); c.lineTo(-hw * 0.72, yb); c.closePath(); c.fill(); c.stroke();
      c.fillStyle = "#5fe3f0"; c.fillRect(-hw * 0.6, yt + hh * 0.46, w * 0.6, hh * 0.07);
      c.fillStyle = "#ffb454"; c.beginPath(); c.arc(hw * 0.56, yt + hh * 0.36, Math.max(1.2, pxPerM * 0.09), 0, 6.283); c.fill();
    } else if (id === "batteryLarge") {
      c.fillStyle = extraSteel(c, -hw, hw); roundRect(c, -hw, yt, w, hh, pxPerM * 0.12); c.fill(); c.stroke();
      c.fillStyle = "#1c2742"; c.fillRect(-hw * 0.82, yt + hh * 0.14, w * 0.82, hh * 0.72);
      for (var bl2 = 0; bl2 < 4; bl2++) { c.fillStyle = bl2 % 2 ? "#5fe3f0" : "#ffb454"; c.fillRect(-hw * 0.72 + bl2 * hw * 0.38, yt + hh * 0.22, hw * 0.26, hh * 0.56); }
      c.fillStyle = "#f4f1e6"; c.font = "800 " + Math.max(5, pxPerM * 0.28) + "px ui-monospace,monospace"; c.textAlign = "center"; c.fillText("⚡", hw * 0.74, yt + hh * 0.78); c.textAlign = "left";
    } else if (id === "hub" || id === "airlock") {
      c.fillStyle = extraSteel(c, -hw, hw); roundRect(c, -hw, yt, w, hh, pxPerM * 0.14); c.fill(); c.stroke();
      c.fillStyle = "#ffb454"; c.fillRect(-hw + lw, yt + hh * 0.2, w - lw * 2, hh * 0.08);
      if (id === "hub") { c.fillStyle = "#2b3448"; c.fillRect(-hw * 0.36, yt + hh * 0.38, w * 0.72, hh * 0.2); c.fillStyle = "#5fe3f0"; c.fillRect(-hw * 0.26, yt + hh * 0.44, w * 0.52, hh * 0.08); }
      else { c.fillStyle = "#33405c"; c.fillRect(-hw * 0.28, yt + hh * 0.36, w * 0.56, hh * 0.44); c.fillStyle = "#9fd6ff"; c.beginPath(); c.arc(0, yt + hh * 0.58, hw * 0.12, 0, 6.283); c.fill(); }
    } else if (id === "hab") {
      c.fillStyle = extraCream(c, -hw, hw); roundRect(c, -hw, yt, w, hh, pxPerM * 0.16); c.fill(); c.stroke();
      c.fillStyle = "#ffb454"; c.fillRect(-hw + lw, yt + hh * 0.14, w - lw * 2, hh * 0.05); c.fillRect(-hw + lw, yt + hh * 0.8, w - lw * 2, hh * 0.05);
      c.fillStyle = "#1c2742"; roundRect(c, -hw * 0.42, yt + hh * 0.36, hw * 0.84, hh * 0.22, pxPerM * 0.08); c.fill();
      for (var hw2 = -1; hw2 <= 1; hw2++) { c.fillStyle = "#5fe3f0"; c.fillRect(hw2 * hw * 0.26 - hw * 0.06, yt + hh * 0.4, hw * 0.12, hh * 0.13); }
    } else if (id === "cupola") {
      c.fillStyle = extraSteel(c, -hw, hw); roundRect(c, -hw, yt + hh * 0.3, w, hh * 0.66, pxPerM * 0.12); c.fill(); c.stroke();
      c.fillStyle = "#7fdcf2"; c.beginPath(); c.moveTo(-hw * 0.82, yt + hh * 0.34); c.quadraticCurveTo(0, yt - hh * 0.12, hw * 0.82, yt + hh * 0.34); c.closePath(); c.fill(); c.strokeStyle = outline; c.stroke();
      c.fillStyle = "rgba(255,255,255,.4)"; c.beginPath(); c.ellipse(-hw * 0.3, yt + hh * 0.18, hw * 0.2, hh * 0.06, -0.4, 0, 6.283); c.fill();
    } else if (id === "truss") {
      c.strokeStyle = "#c6d2e6"; c.lineWidth = Math.max(1.4, pxPerM * 0.09);
      c.strokeRect(-hw * 0.8, yt, w * 0.8, hh);
      c.beginPath(); c.moveTo(-hw * 0.8, yt); c.lineTo(hw * 0.8, yt + hh * 0.5); c.lineTo(-hw * 0.8, yt + hh); c.stroke();
      c.beginPath(); c.moveTo(hw * 0.8, yt); c.lineTo(-hw * 0.8, yt + hh * 0.5); c.lineTo(hw * 0.8, yt + hh); c.stroke();
    } else {
      c.fillStyle = extraSteel(c, -hw, hw); roundRect(c, -hw, yt, w, hh, pxPerM * 0.14); c.fill(); c.stroke();
    }
  }
  function drawExtraRadial(c, id, pxPerM, ay, coreW, lw) {
    var outline = "rgba(7,11,24,.72)"; c.strokeStyle = outline; c.lineWidth = lw;
    if (id === "legs") {
      for (var sd = -1; sd <= 1; sd += 2) {
        c.save(); c.scale(sd, 1);
        c.strokeStyle = "#9aa6be"; c.lineWidth = Math.max(1.8, pxPerM * 0.12); c.lineCap = "round";
        c.beginPath(); c.moveTo(coreW / 2, ay - pxPerM * 0.9); c.lineTo(coreW / 2 + pxPerM * 0.95, ay + pxPerM * 0.32); c.stroke();
        c.strokeStyle = "#5b6780"; c.lineWidth = Math.max(1.2, pxPerM * 0.08); c.beginPath(); c.moveTo(coreW / 2, ay - pxPerM * 0.38); c.lineTo(coreW / 2 + pxPerM * 0.62, ay + pxPerM * 0.18); c.stroke();
        c.fillStyle = "#3a4358"; c.beginPath(); c.ellipse(coreW / 2 + pxPerM * 0.98, ay + pxPerM * 0.4, pxPerM * 0.24, pxPerM * 0.09, 0, 0, 6.283); c.fill();
        c.restore();
      }
    } else if (id === "rcs") {
      for (var r2 = -1; r2 <= 1; r2 += 2) {
        c.fillStyle = "#2b3448"; roundRect(c, r2 * (coreW / 2 + pxPerM * 0.2) - pxPerM * 0.2, ay - pxPerM * 0.5, pxPerM * 0.4, pxPerM * 0.44, pxPerM * 0.08); c.fill(); c.stroke();
        c.fillStyle = "#ffb454"; c.fillRect(r2 * (coreW / 2 + pxPerM * 0.2) - pxPerM * 0.07, ay - pxPerM * 0.36, pxPerM * 0.14, pxPerM * 0.14);
      }
    } else if (id === "solar") {
      for (var s3 = -1; s3 <= 1; s3 += 2) {
        c.save(); c.translate(s3 * (coreW / 2 + pxPerM * 0.1), ay - pxPerM * 0.55);
        c.fillStyle = "#1b3f7a"; c.strokeStyle = "#8fa6cf"; c.lineWidth = Math.max(1, pxPerM * 0.07);
        roundRect(c, 0, -pxPerM * 0.34, pxPerM * 1.5, pxPerM * 0.76, pxPerM * 0.05); c.fill(); c.stroke();
        c.strokeStyle = "rgba(160,200,255,.5)"; c.lineWidth = 1; for (var gx = 1; gx < 4; gx++) { c.beginPath(); c.moveTo(gx * pxPerM * 0.375, -pxPerM * 0.34); c.lineTo(gx * pxPerM * 0.375, pxPerM * 0.42); c.stroke(); } c.beginPath(); c.moveTo(0, pxPerM * 0.04); c.lineTo(pxPerM * 1.5, pxPerM * 0.04); c.stroke();
        c.fillStyle = "#c6d2e6"; c.fillRect(-pxPerM * 0.08, -pxPerM * 0.12, pxPerM * 0.12, pxPerM * 0.32);
        c.restore();
      }
    } else if (id === "wing") {
      for (var w3 = -1; w3 <= 1; w3 += 2) {
        c.save(); c.scale(w3, 1);
        var wg2 = c.createLinearGradient(coreW / 2, ay - pxPerM * 1.1, coreW / 2 + pxPerM * 1.5, ay);
        wg2.addColorStop(0, "#f4f1e6"); wg2.addColorStop(0.55, "#cfd6e2"); wg2.addColorStop(1, "#8f98ab");
        c.fillStyle = wg2; c.strokeStyle = outline; c.lineWidth = lw;
        c.beginPath(); c.moveTo(coreW / 2 - 1, ay - pxPerM * 1.0); c.lineTo(coreW / 2 + pxPerM * 1.55, ay - pxPerM * 0.22); c.lineTo(coreW / 2 + pxPerM * 1.3, ay + pxPerM * 0.22); c.lineTo(coreW / 2 - 1, ay + pxPerM * 0.04); c.closePath(); c.fill(); c.stroke();
        c.fillStyle = "#ff6b4a"; c.beginPath(); c.moveTo(coreW / 2 + pxPerM * 1.3, ay - pxPerM * 0.22); c.lineTo(coreW / 2 + pxPerM * 1.5, ay - pxPerM * 0.2); c.lineTo(coreW / 2 + pxPerM * 1.26, ay + pxPerM * 0.2); c.lineTo(coreW / 2 + pxPerM * 1.1, ay + pxPerM * 0.14); c.closePath(); c.fill();
        c.restore();
      }
    } else if (id === "ladder") {
      for (var ld = -1; ld <= 1; ld += 2) {
        c.strokeStyle = "#c6d2e6"; c.lineWidth = Math.max(1.4, pxPerM * 0.09);
        c.beginPath(); c.moveTo(ld * (coreW / 2 + pxPerM * 0.14), ay - pxPerM * 0.85); c.lineTo(ld * (coreW / 2 + pxPerM * 0.14), ay); c.stroke();
        for (var rg = 0; rg < 4; rg++) { c.beginPath(); c.moveTo(ld * (coreW / 2 + pxPerM * 0.02), ay - pxPerM * (0.8 - rg * 0.22)); c.lineTo(ld * (coreW / 2 + pxPerM * 0.26), ay - pxPerM * (0.8 - rg * 0.22)); c.stroke(); }
      }
    } else if (id === "solarLarge") {
      for (var s4 = -1; s4 <= 1; s4 += 2) {
        c.save(); c.translate(s4 * (coreW / 2 + pxPerM * 0.1), ay - pxPerM * 0.62);
        c.fillStyle = "#173466"; c.strokeStyle = "#ffb454"; c.lineWidth = Math.max(1, pxPerM * 0.07);
        roundRect(c, 0, -pxPerM * 0.5, pxPerM * 2.4, pxPerM * 1.08, pxPerM * 0.06); c.fill(); c.stroke();
        c.strokeStyle = "rgba(160,200,255,.55)"; c.lineWidth = 1; for (var gx2 = 1; gx2 < 6; gx2++) { c.beginPath(); c.moveTo(gx2 * pxPerM * 0.4, -pxPerM * 0.5); c.lineTo(gx2 * pxPerM * 0.4, pxPerM * 0.58); c.stroke(); } c.beginPath(); c.moveTo(0, pxPerM * 0.04); c.lineTo(pxPerM * 2.4, pxPerM * 0.04); c.stroke();
        c.fillStyle = "rgba(255,255,255,.25)"; c.beginPath(); c.moveTo(pxPerM * 0.1, -pxPerM * 0.46); c.lineTo(pxPerM * 1.1, -pxPerM * 0.46); c.lineTo(pxPerM * 0.3, pxPerM * 0.54); c.lineTo(pxPerM * 0.05, pxPerM * 0.54); c.closePath(); c.fill();
        c.fillStyle = "#c6d2e6"; c.fillRect(-pxPerM * 0.08, -pxPerM * 0.16, pxPerM * 0.12, pxPerM * 0.4);
        c.restore();
      }
    }
  }

  /* ---- VAB behaviour overrides ---- */
  function partUnlockText(partId) { var t = techForPart(partId); return t ? t.name : ""; }
  function addPart(id, silent) {
    var p = PARTS[id]; if (!p) return false;
    vabBump = 0.3;
    if (partLocked(id)) {
      toast("Locked. Research “" + partUnlockText(id) + "” in R&D to unlock the " + p.name + ".", "warn"); A.sfx("deny"); return false;
    }
    pushUndo(); state.redoStack = [];
    var times = 1;
    if (p.radial && id !== "fin") times = state.symmetry || 1;
    for (var i = 0; i < times; i++) {
      if (p.radial) state.design.radials.push({ uid: nextUid(), id: id, anchor: Math.max(0, state.design.stack.length - 1) });
      else if (id === "chute" || id === "nose") state.design.stack.unshift({ uid: nextUid(), id: id });
      else state.design.stack.push({ uid: nextUid(), id: id });
    }
    if (!silent) A.sfx("add");
    refreshVAB(); vabBump = 0.3; return true;
  }
  function undoPart() {
    if (!state.undoStack.length) { toast("Nothing to undo.", "warn"); return; }
    state.redoStack = state.redoStack || []; state.redoStack.push(snapshot());
    state.design = state.undoStack.pop(); A.sfx("remove"); refreshVAB();
  }
  function redoPart() {
    if (!state.redoStack || !state.redoStack.length) { toast("Nothing to redo.", "warn"); return; }
    pushUndo(); state.design = state.redoStack.pop(); A.sfx("add"); refreshVAB();
  }
  function cycleSymmetry() {
    var opts = [1, 2, 4, 6], i = opts.indexOf(state.symmetry || 1);
    state.symmetry = opts[(i + 1) % opts.length];
    A.sfx("click"); refreshVAB(); toast("Radial symmetry: ×" + state.symmetry, "");
  }
  function saveCraft() {
    try { localStorage.setItem("arcade.starlift.craft", JSON.stringify({ name: state.rocketName, design: D.cloneDesign(state.design) })); toast("Craft saved to this browser.", "good"); A.sfx("click"); } catch (e) { toast("Could not save the craft.", "warn"); }
  }
  function loadCraft() {
    try {
      var raw = localStorage.getItem("arcade.starlift.craft"); if (!raw) { toast("No saved craft yet. Use Save first.", "warn"); return false; }
      var c = JSON.parse(raw); if (!c || !c.design) return false;
      pushUndo(); state.design = D.cloneDesign(c.design); state.rocketName = c.name || "CUSTOM"; A.sfx("add"); refreshVAB(); toast("Craft loaded.", "good"); return true;
    } catch (e) { return false; }
  }
  function buildPalette() {
    var box = $("vabPalette"); if (!box) return; box.innerHTML = "";
    D.PART_ORDER.forEach(function (id) {
      var p = PARTS[id]; if (!p) return;
      var locked = partLocked(id), tech = techForPart(id);
      var btn = document.createElement("button"); btn.type = "button"; btn.className = "part-card" + (locked ? " locked" : ""); btn.setAttribute("data-part", id); btn.title = p.desc || p.name;
      btn.setAttribute("aria-label", (locked ? "Locked: " : "Add ") + p.name);
      var stat = p.kind;
      if (p.thrust) stat += " · " + p.thrust + " kN";
      if (p.fuel) stat += " · " + p.fuel + " t fuel";
      if (p.crew) stat += " · crew " + p.crew;
      if (p.gen) stat += " · " + p.gen + " EC/s";
      if (p.science) stat = "Science · " + p.science;
      if (locked) stat = "Research: " + (tech ? tech.name : "?");
      btn.innerHTML = '<span class="part-ic">' + partIcon(id, 26) + '</span><span class="part-info"><b>' + esc(p.name) + '</b><small>' + esc(stat) + '</small></span><span class="part-cost">' + (locked ? "LOCK" : (state.mode === "sandbox" ? "FREE" : (state.mode === "science" ? "FREE" : "$" + fmtNum(p.cost)))) + '</span>';
      btn.addEventListener("click", function () { A.init(); addPart(id); });
      box.appendChild(btn);
    });
  }
  function refreshVAB() {
    if (state.screen !== "vab") return;
    var st = D.designStats(state.design, state.unlocked, state.sandbox);
    setText("vabFunds", state.mode === "career" ? fmtNum(state.funds) : (state.mode === "science" ? "∞" : "∞"));
    setText("vabScience", fmtNum(state.science));
    setText("vabModePill", modeLabel());
    setText("statDv", Math.round(st.dv) + " m/s");
    setText("statTwr", st.twr.toFixed(2));
    setText("statMass", st.totalMass.toFixed(1) + " t");
    setText("statCost", isCareer() ? fmtNum(st.cost) : "FREE");
    setText("vabStageCount", st.stages.length + (st.stages.length === 1 ? " stage" : " stages"));
    var warnEl = $("vabWarn");
    var crewShort = st.crew > state.crew.length;
    if (st.errors.length) { warnEl.classList.remove("hidden", "ok"); warnEl.textContent = st.errors[0]; }
    else if (!canAfford(st.cost)) { warnEl.classList.remove("hidden", "ok"); warnEl.textContent = "Not enough funds. You need " + fmtNum(st.cost - state.funds) + " more."; }
    else if (crewShort) { warnEl.classList.remove("hidden", "ok"); warnEl.textContent = "This stack needs " + st.crew + " cadets; the roster has " + state.crew.length + ". Hire more in the Astronaut Complex."; }
    else { warnEl.classList.remove("hidden"); warnEl.classList.add("ok"); warnEl.textContent = "Flight ready · " + Math.round(st.dv) + " m/s of Δv" + (st.science.length ? " · " + st.science.length + " instrument" + (st.science.length > 1 ? "s" : "") : "") + (st.docking ? " · docking port" : "") + (st.heatShield ? " · heat shield (" + (st.ablator || 0) + " ablator)" : "") + (st.rover ? " · rover" : "") + (st.jet ? " · jet engine" : ""); }
    var list = $("vabStack"); list.innerHTML = "";
    if (!state.design.stack.length && !state.design.radials.length) {
      list.innerHTML = '<div class="stack-empty">No parts yet. Pick a command pod, a tank and an engine.</div>';
    } else {
      state.design.stack.forEach(function (q, idx) {
        var p = PARTS[q.id]; if (!p) return;
        var row = document.createElement("div"); row.className = "stack-item" + (p.decoupler ? " clamp" : ""); row.title = p.desc || "";
        row.innerHTML = '<span class="si-ic">' + partIcon(q.id, 16) + '</span><span class="si-name">' + esc(p.name) + '</span><span class="si-tag">' + (idx === 0 ? "TOP" : p.kind.toUpperCase()) + '</span><button class="si-x" type="button" aria-label="Remove ' + esc(p.name) + '">✕</button>';
        row.querySelector(".si-x").addEventListener("click", function () { pushUndo(); removePart(q.uid); });
        list.appendChild(row);
      });
      var counts = {};
      state.design.radials.forEach(function (q) {
        var p = PARTS[q.id]; if (!p) return;
        counts[q.id] = (counts[q.id] || 0) + 1;
        var row = document.createElement("div"); row.className = "stack-item radial"; row.title = p.desc || "";
        row.innerHTML = '<span class="si-ic">' + partIcon(q.id, 16) + '</span><span class="si-name">' + esc(p.name) + '</span><span class="si-tag">SIDE</span><button class="si-x" type="button" aria-label="Remove ' + esc(p.name) + '">✕</button>';
        row.querySelector(".si-x").addEventListener("click", function () { pushUndo(); removePart(q.uid); });
        list.appendChild(row);
      });
    }
    var canLaunch = st.valid && canAfford(st.cost) && !crewShort;
    $("vabLaunchBtn").disabled = !canLaunch;
    var note = $("vabLaunchNote");
    if (!st.valid) note.textContent = st.errors[0];
    else if (!canAfford(st.cost)) note.textContent = "Need " + fmtNum(st.cost - state.funds) + " more funds. Try Load Starter or take a contract.";
    else if (crewShort) note.textContent = "Hire " + (st.crew - state.crew.length) + " more cadet" + (st.crew - state.crew.length > 1 ? "s" : "") + " in the Astronaut Complex.";
    else note.textContent = state.mode === "career" ? "Launch costs " + fmtNum(st.cost) + " funds. Rewards pay on contract completion." : (state.mode === "science" ? "Free launch · science mode." : "Sandbox launch · no cost.");
    var nm = "CUSTOM STACK";
    if (state.design.stack.length === 4 && state.design.stack[0].id === "chute" && state.design.stack[1].id === "pod" && state.design.stack[2].id === "sparrow" && state.design.stack[3].id === "pip" && !state.design.radials.length) nm = "KESTREL I";
    else if (state.design.stack.some(function (q) { return q.id === "aurora"; })) nm = "AURORA HEAVY";
    else if (state.design.stack.some(function (q) { return q.id === "cabin"; })) nm = "OSPREY CRUISER";
    else if (state.design.stack.some(function (q) { return q.id === "lander"; })) nm = "WREN LANDER";
    else if (state.design.stack.length >= 7 && state.design.stack.some(function (q) { return q.id === "clamp" || q.id === "separator"; })) nm = "KESTREL II";
    setText("vabRocketName", nm);
    setText("vabRocketSub", st.crew > 0 ? (st.crew + " crew · " + st.stages.length + " stage" + (st.stages.length > 1 ? "s" : "") + " · " + Math.round(st.dv) + " m/s") : (st.hasPod ? "Uncrewed probe · " + Math.round(st.dv) + " m/s" : "No command core"));
    var sym = $("vabSymBtn"); if (sym) sym.textContent = "SYM ×" + (state.symmetry || 1);
    var cards = document.querySelectorAll("#vabPalette .part-card");
    for (var i = 0; i < cards.length; i++) {
      var id = cards[i].getAttribute("data-part"), locked = partLocked(id), p = PARTS[id];
      cards[i].classList.toggle("locked", locked);
      var costEl = cards[i].querySelector(".part-cost");
      if (costEl) costEl.textContent = locked ? "LOCK" : (state.mode === "career" ? "$" + fmtNum(p.cost) : "FREE");
      var info = cards[i].querySelector(".part-info small");
      if (info) {
        var stat = p.kind; if (p.thrust) stat += " · " + p.thrust + " kN"; if (p.fuel) stat += " · " + p.fuel + " t fuel"; if (p.crew) stat += " · crew " + p.crew; if (p.gen) stat += " · " + p.gen + " EC/s"; if (p.science) stat = "Science · " + p.science;
        info.textContent = locked ? "Research: " + partUnlockText(id) : stat;
      }
    }
  }
  /* ============================================================ multi-vessel tracking & station assembly ============================================================ */
  function stationDockedCount() {
    var n = 0;
    if (sim && sim.docked && !sim.landed && !sim.crashed && sim.active) n++;
    for (var i = 0; i < state.vessels.length; i++) {
      var v = state.vessels[i];
      if (v.id !== state.currentVessel && v.state && v.state.docked && !v.state.landed && v.state.active) n++;
    }
    return n;
  }
  function vesselStatus(v) {
    var st = v.state || {}; if (!st.body) return "In flight";
    var b = D.BODY[st.body] || D.BODY.verdant;
    if (st.docked && !st.landed) return "Docked · Starlift Station";
    if (st.landed) return "Landed · " + ((D.BODY[st.landedOn] || b).name);
    if (st.crashed) return "Lost";
    if (st.body !== "verdant") return "In flight · " + bodyName(st.body);
    return "In flight · Verdant space";
  }
  function stashCurrentVessel() {
    if (!sim || !state.currentVessel) return;
    for (var i = 0; i < state.vessels.length; i++) {
      var v = state.vessels[i];
      if (v.id === state.currentVessel) { v.state = JSON.parse(JSON.stringify(sim)); v.status = vesselStatus(v); return; }
    }
  }
  function removeCurrentVessel() {
    if (!state.currentVessel) return;
    state.vessels = state.vessels.filter(function (v) { return v.id !== state.currentVessel; });
    state.currentVessel = 0;
  }
  /* Old saves store the flat 2D flight model. Fill in the 3D fields so they load in the 3D model. */
  function fixSim(s) {
    if (!s) return s;
    if (typeof s.z !== "number" || !isFinite(s.z)) s.z = 0;
    if (typeof s.vz !== "number" || !isFinite(s.vz)) s.vz = 0;
    if (!s.q || s.q.length !== 4) {
      var ang = (typeof s.angle === "number" ? s.angle : 0);
      s.q = [0, 0, -Math.sin(ang / 2), Math.cos(ang / 2)];
      s.wx = 0; s.wy = 0; s.wz = 0;
    }
    if (typeof s.wx !== "number") s.wx = 0; if (typeof s.wy !== "number") s.wy = 0; if (typeof s.wz !== "number") s.wz = 0;
    if (!s.landDir || typeof s.landDir.x !== "number") {
      var la = typeof s.landAngle === "number" ? s.landAngle : 0;
      s.landDir = { x: Math.sin(la), y: Math.cos(la), z: 0 };
    }
    if (!s.heading || typeof s.heading.x !== "number") s.heading = { x: 1, y: 0, z: 0 };
    if (typeof s.landAngle !== "number") s.landAngle = Math.atan2(s.landDir.x, s.landDir.y);
    if (typeof s.rotInput !== "number") s.rotInput = 0; if (typeof s.yawInput !== "number") s.yawInput = 0; if (typeof s.rollInput !== "number") s.rollInput = 0;
    if (!s.sasMode) s.sasMode = "prograde";
    if (s.assistDir === undefined) s.assistDir = null;
    if (!s.orbitHoldBy) s.orbitHoldBy = {};
    if (s.node && s.node.dvz == null) { s.node.dvz = 0; if (typeof s.node.dvNor !== "number") s.node.dvNor = 0; }
    if (s.rov && typeof s.rov.dir === "undefined") { s.rov.dir = null; s.rov.head = null; }
    if (Array.isArray(s.flags)) s.flags.forEach(function (f) { if (typeof f.z !== "number") { f.z = 0; f.rz = f.rz || 0; } if (!f.rz) f.rz = 0; });
    return s;
  }
  function applySimRecord(v) {
    state.design = D.cloneDesign(v.design); state.currentVessel = v.id;
    sim = new P.SLSim(state.design);
    Object.assign(sim, JSON.parse(JSON.stringify(v.state)));
    fixSim(sim);
    particles = []; milestones = {}; flagT = 0; state.mapView = false; state.overlay = null; state.resultType = null; state.iva = false;
    launchCine = { t: 0, dur: 0.01, active: false, skipped: true };
    state.screen = "flight"; state.flightScene = (sim.body !== "verdant" || sim.relAltitude() > 70000) ? "space" : "flight";
    setBodyMode("flight"); hideOverlays(); hide("vab"); hide("title"); show("hud"); resize(); updateTouchUI(); setCineHud(false);
    A.init(); A.setScene(state.flightScene); renderTutorialBox(); refreshHUD(); saveGame();
  }
  function switchVessel(id) {
    var target = null;
    for (var i = 0; i < state.vessels.length; i++) if (state.vessels[i].id === id && state.vessels[i].state) target = state.vessels[i];
    if (!target) return false;
    if (sim && state.currentVessel) stashCurrentVessel();
    applySimRecord(target);
    toast("Switched to " + target.name + " · " + vesselStatus(target), "good");
    A.sfx("click");
    return true;
  }
  function terminateVessel(id) {
    for (var i = 0; i < state.vessels.length; i++) {
      var v = state.vessels[i];
      if (v.id === id && v.id !== state.currentVessel) {
        state.vessels.splice(i, 1); saveGame(); A.sfx("remove");
        if (state.overlay === "tracking") renderTracking();
        return true;
      }
    }
    return false;
  }
  function leaveToHangarKeepVessels() {
    if (sim && state.currentVessel) stashCurrentVessel();
    sim = null; particles = []; state.overlay = null; state.mapView = false; state.resultType = null; state.currentVessel = 0; state.iva = false;
    launchCine.active = false; setCineHud(false);
    hideOverlays(); hide("hud"); hide("title"); show("vab");
    state.screen = "vab"; setBodyMode("vab"); vabBump = 0.25; buildPalette(); refreshVAB(); renderTutorialBox(); A.setThrust(0, false); A.setScene("vab");
    saveGame(); resize();
  }
  function currentVesselName() {
    for (var i = 0; i < state.vessels.length; i++) if (state.vessels[i].id === state.currentVessel) return state.vessels[i].name;
    return "Active vessel";
  }
  function renderTracking() {
    var box = $("trackingList"); if (!box) return;
    var html = "";
    if (sim && state.screen === "flight") {
      html += '<div class="vessel-row current"><div class="cr-body"><b>' + esc(currentVesselName()) + ' <em>FLYING NOW</em></b><span>' + esc(vesselStatus({ state: sim })) + '</span></div><div class="cr-reward">ACTIVE</div></div>';
    }
    state.vessels.forEach(function (v) {
      if (v.id === state.currentVessel && sim && state.screen === "flight") return;
      html += '<div class="vessel-row" data-vessel="' + v.id + '"><div class="cr-body"><b>' + esc(v.name) + '</b><span>' + esc(vesselStatus(v)) + '</span><small>' + esc((v.design.stack || []).length) + ' stack parts · ' + esc((v.design.radials || []).length) + ' side parts</small></div><div class="cr-reward"><button type="button" class="btn tiny primary v-fly" data-vessel="' + v.id + '">Fly</button><button type="button" class="btn tiny ghost v-term" data-vessel="' + v.id + '">Scrap</button></div></div>';
    });
    if (state.screen === "flight" && sim && !state.vessels.some(function (v) { return v.id !== state.currentVessel; })) {
      html += '<p class="small">Keep this vessel in flight: press “Leave &amp; Track” below, build another rocket in the hangar, then launch it and dock at Starlift Station. Return here (Tracking) to switch back at any time.</p>';
    }
    if (!html) html = '<div class="stack-empty">No vessels in the tracking list yet. Fly a mission, open Tracking (U) and choose “Leave &amp; Track” to keep it in flight while you build another rocket.</div>';
    box.innerHTML = html;
    Array.prototype.forEach.call(box.querySelectorAll(".v-fly"), function (b) { b.addEventListener("click", function () { A.init(); A.sfx("click"); switchVessel(Number(b.getAttribute("data-vessel"))); }); });
    Array.prototype.forEach.call(box.querySelectorAll(".v-term"), function (b) { b.addEventListener("click", function () { A.init(); terminateVessel(Number(b.getAttribute("data-vessel"))); }); });
    var docked = stationDockedCount();
    var line = $("trackingLine");
    if (line) line.textContent = "Starlift Station clamps: " + docked + " vessel" + (docked === 1 ? "" : "s") + " attached. Station Assembly needs two docked at the same time. Tracked vessels keep flying while you build or fly another rocket.";
    var hb = $("trackingHangarBtn"); if (hb) hb.classList.toggle("hidden", !(state.screen === "flight" && sim));
  }

  function launch() {
    if (state.screen !== "vab") return false;
    var st = D.designStats(state.design, state.unlocked, state.sandbox);
    if (!st.valid) { toast(st.errors[0], "bad"); A.sfx("deny"); return false; }
    if (!canAfford(st.cost)) { toast("Not enough funds for this rocket.", "bad"); A.sfx("deny"); return false; }
    if (st.crew > state.crew.length) { toast("Not enough cadets. Hire more in the Astronaut Complex.", "bad"); A.sfx("deny"); return false; }
    pay(st.cost);
    state.lastCost = st.cost;
    state.flightCrew = state.crew.slice(0, st.crew).map(function (c) { return c.id; });
    sim = new P.SLSim(state.design);
    sim.active = true; sim.throttle = 1; sim.sasOn = true; sim.autoStage = true; sim.airborne = false;
    state.currentVessel = state.vesselSeq++;
    var vname = ($("vabRocketName") && $("vabRocketName").textContent) || "Kestrel";
    state.vessels.push({ id: state.currentVessel, name: vname + " #" + state.currentVessel, design: D.cloneDesign(state.design), state: null, status: "In flight" });
    while (state.vessels.length > 8) { var drop = -1; for (var vi = 0; vi < state.vessels.length; vi++) if (state.vessels[vi].id !== state.currentVessel) { drop = vi; break; } if (drop < 0) break; state.vessels.splice(drop, 1); }
    state.stats.flights++;
    state.lastCompleted = []; state.victoryShown = false; state.resultType = null; state.resultData = null;
    particles = []; flagT = 0; state.mapZoom = 0;
    launchCine = { t: 0, dur: 2.9, active: true, skipped: false };
    state.screen = "flight"; state.overlay = null; state.mapView = false; state.iva = false; state.heatWarned = false; state.flightScene = "flight";
    hideOverlays(); hide("vab"); hide("title"); show("hud");
    setBodyMode("flight"); resize(); updateTouchUI(); setCineHud(true);
    $("toasts").innerHTML = "";
    A.init(); A.setScene("flight"); A.sfx("ignition");
    renderTutorialBox(); refreshHUD(); saveGame();
    return true;
  }
  /* ============================================================ PROGRAM UPGRADE: flight logic, HUD, results, contracts list ============================================================ */
  function bodyName(id) { var b = D.BODY[id]; return b ? b.name : id; }
  function toggleEva() {
    if (!sim || state.overlay) return false;
    if (sim.crashed) { toast("The ship is gone.", "warn"); return false; }
    if (sim.eva) {
      if (sim.boardEva()) { refreshHUD(); return true; }
      toast("Drift within 30 m of the ship to climb back in (distance " + Math.round(sim.evaDistance()) + " m).", "warn"); A.sfx("deny"); return false;
    }
    if (sim.crew <= 0) { toast("A probe has no cadet to send outside.", "warn"); A.sfx("deny"); return false; }
    if (sim.startEva()) {
      toast(sim.landed ? "Cadet on the surface. A/D walk · W/S jetpack · F flag · G sample · V board." : "Spacewalk! WASD jetpack · V to board · F flag (on a surface) · G sample.", "good");
      refreshHUD(); return true;
    }
    return false;
  }
  function plantFlagNow() {
    if (!sim || state.overlay) return false;
    if (sim.plantFlag()) { refreshHUD(); return true; }
    toast("Land on a surface or step outside with V first, then plant the flag with F.", "warn"); A.sfx("deny"); return false;
  }
  function runFlightExperiment(id) {
    if (!sim || state.overlay === "pause") return false;
    var r = sim.collectScience(id);
    if (!r.ok) { toast(r.reason, "warn"); A.sfx("deny"); return false; }
    toast(r.entry.name + " logged · " + r.entry.biome + " · " + r.entry.value + " science data", "good");
    A.sfx("science"); refreshHUD();
    if (state.overlay === "science") renderScience();
    return true;
  }
  function transmitScienceAt(i) {
    if (!sim) return -1;
    var amt = sim.transmitScience(i);
    if (amt < 0) { toast("Fit a Relay Antenna to transmit data.", "warn"); A.sfx("deny"); return -1; }
    if (amt > 0) {
      state.science += amt; state.stats.science = (state.stats.science || 0) + amt;
      toast("Data transmitted · +" + amt + " science", "good"); A.sfx("transmit");
      refreshHUD(); if (state.overlay === "science") renderScience();
    }
    return amt;
  }
  function addNodeAt(t) {
    if (!sim || state.overlay) return false;
    if (sim.landed || sim.crashed) { toast("Maneuver nodes need a ship in flight.", "warn"); return false; }
    var nt = t == null ? sim.missionTime + 90 : t;
    var n = sim.setNode(nt, 100, 0);
    if (!n) { toast("Could not place the node here.", "warn"); return false; }
    A.sfx("beep"); toast("Maneuver node added " + Math.round(nt - sim.missionTime) + " s ahead · 100 m/s prograde. Adjust it with the node buttons.", "good");
    refreshHUD(); return true;
  }
  function adjustNode(kind, delta) {
    if (!sim) return false;
    if (!sim.node) { if (!addNodeAt()) return false; }
    if (!sim.node) return false;
    var pro = sim.node.dvPro + (kind === "pro" ? delta : 0), rad = sim.node.dvRad + (kind === "rad" ? delta : 0), nor = (sim.node.dvNor || 0) + (kind === "nor" ? delta : 0);
    pro = clamp(pro, -6000, 6000); rad = clamp(rad, -4000, 4000); nor = clamp(nor, -4000, 4000);
    sim.setNode(sim.node.t, pro, rad, nor);
    A.sfx("click"); refreshHUD(); return true;
  }
  function burnNodeNow() {
    if (!sim || !sim.node) { toast("No maneuver node. Press N in map view to add one.", "warn"); return false; }
    var r = sim.executeNode();
    if (!r.ok) { toast(r.reason, "warn"); A.sfx("deny"); refreshHUD(); return false; }
    toast("Maneuver burn complete · Δv " + Math.round(r.dv) + " m/s" + (r.full ? "" : " (ran out of fuel)"), r.full ? "good" : "warn");
    A.sfx("stage"); refreshHUD(); return true;
  }
  function warpToNode() {
    if (!sim || !sim.node) { toast("No maneuver node. Press N in map view to add one.", "warn"); return false; }
    if (!sim.canWarp() && sim.missionTime < sim.node.t) { toast("Time warp needs a coasting rocket with no throttle, outside the atmosphere", "warn"); A.sfx("deny"); return false; }
    var guard = 0, target = sim.node.t;
    while (sim.node && sim.missionTime < target - 0.3 && guard++ < 4000) {
      sim.warp = sim.canWarp() ? 5000 : 1;
      sim.advance(0.02);
      if (!sim.active || sim.crashed || sim.landed) break;
      if (sim.events.length) { var evs = sim.events; sim.events = []; for (var i = 0; i < evs.length; i++) { if (evs[i].type === "crashed" || evs[i].type === "landed") { handleLanding(evs[i]); return false; } } }
    }
    sim.warp = 1;
    refreshHUD();
    if (!sim.node) return false;
    return burnNodeNow();
  }
  function toggleMapZoom() { state.mapZoom = state.mapZoom ? 0 : 1; A.sfx("beep"); refreshHUD(); }
  function recoverFlight() {
    if (!sim || !sim.landed || state.overlay === "results" || state.overlay === "victory") return false;
    var ev = sim.landedEvent || { on: sim.landedOn || sim.body, speed: sim.lastImpact, uncrewed: sim.crew <= 0, crewed: sim.crew > 0 };
    sim.active = false;
    removeCurrentVessel();
    var rec = sim.recoverScience();
    if (rec.total > 0) { state.science += rec.total; state.stats.science = (state.stats.science || 0) + rec.total; }
    if (state.flightCrew && state.flightCrew.length) {
      state.crew.forEach(function (c) { if (state.flightCrew.indexOf(c.id) !== -1) { c.missions++; if (c.missions % 2 === 0) c.level++; } });
    }
    var refund = 0;
    if (ev.on === "verdant" && isCareer()) { refund = Math.round((state.lastCost || 0) * 0.25); state.funds += refund; }
    state.stats.landings++;
    state.stats.maxAlt = Math.max(state.stats.maxAlt || 0, sim.maxAlt || 0);
    state.lastRefund = refund; state.lastRecovered = rec;
    checkContracts(ev, 0);
    checkMilestones();
    if (state.victory && !state.victoryShown) { showVictory(); saveGame(); return true; }
    var type = ev.on === "verdant" ? "recovered" : (sim.crew > 0 ? "landed_" + ev.on : "probe_landed_" + ev.on);
    showResults(type); return true;
  }
  function updateFlight(dt) {
    if (!sim) return;
    lastFlightDt = dt;
    if (sim.landed) flagT += dt;
    if (launchCine.active) {
      launchCine.t += dt;
      if (launchCine.t >= launchCine.dur || sim.relAltitude() > 9000 || sim.body !== "verdant") {
        launchCine.active = false; setCineHud(false);
        if (sim && sim.relAltitude() < 12000 && sim.body === "verdant") banner("LIFTOFF", "Hold the climb past 5 km, then cut throttle and open the chute to bring the crew home.", 3400);
      }
    }
    /* a stale LIFTOFF banner must not hang over orbit or space */
    if (bannerTitle === "LIFTOFF" && (sim.relAltitude() > 45000 || sim.body !== "verdant") && $("banner").classList.contains("show")) {
      $("banner").classList.remove("show");
      if (state.bannerTimer) { clearTimeout(state.bannerTimer); state.bannerTimer = null; }
    }
    if (state.overlay) { updateParticles(dt * 0.2); return; }
    if (sim.eva) {
      var ev0 = sim.eva, d0 = Math.sqrt(ev0.rx * ev0.rx + ev0.ry * ev0.ry + ev0.rz * ev0.rz) || 1;
      var ux = ev0.rx / d0, uy = ev0.ry / d0, uz = ev0.rz / d0; /* radial up on the astronaut's body */
      var hz = Math.sqrt(ux * ux + uy * uy) || 1;
      var ex = uy / hz, ey = -ux / hz, ez = 0; /* east = up x world Z */
      var nx0 = ey * uz - ez * uy, ny0 = ez * ux - ex * uz, nz0 = ex * uy - ey * ux; /* north = east x up */
      var fwd = (keys.KeyW || keys.ArrowUp) ? 1 : 0, back = (keys.KeyS || keys.ArrowDown) ? 1 : 0;
      var lk = (keys.KeyA || keys.ArrowLeft) ? 1 : 0, rk = (keys.KeyD || keys.ArrowRight) ? 1 : 0;
      var dn = (keys.KeyQ) ? 1 : 0, upj = (keys.KeyE) ? 1 : 0;
      var acc = ev0.onGround ? 8 : 3.2;
      ev0.ax = (nx0 * (fwd - back) + ex * (rk - lk) + ux * (upj - dn)) * acc;
      ev0.ay = (ny0 * (fwd - back) + ey * (rk - lk) + uy * (upj - dn)) * acc;
      ev0.az = (nz0 * (fwd - back) + ez * (rk - lk) + uz * (upj - dn)) * acc;
      sim.rotInput = 0; sim.yawInput = 0; sim.rollInput = 0;
      sim.advance(dt);
    } else {
      var up = keys.KeyW || keys.ShiftLeft || keys.ShiftRight, down = keys.KeyS || keys.ControlLeft || keys.ControlRight;
      if (up) sim.throttle = clamp(sim.throttle + 0.6 * dt, 0, 1);
      if (down) sim.throttle = clamp(sim.throttle - 0.6 * dt, 0, 1);
      var left = keys.KeyA || keys.ArrowLeft || touch.left;
      var right = keys.KeyD || keys.ArrowRight || touch.right;
      var dirIn = (right ? 1 : 0) - (left ? 1 : 0);
      var yawIn = (keys.KeyE ? 1 : 0) - (keys.KeyQ ? 1 : 0);
      var rollIn = (keys.KeyL ? 1 : 0) - (keys.KeyK ? 1 : 0);
      if (sim.rov) { sim.rov.drive = dirIn; sim.rotInput = 0; sim.yawInput = 0; sim.rollInput = 0; }
      else { sim.rotInput = dirIn; sim.yawInput = yawIn; sim.rollInput = rollIn; }
      sim.advance(dt);
    }
    if (sim && sim.heat > 0.7 && !state.heatWarned) {
      state.heatWarned = true;
      banner("RE-ENTRY HEATING", sim.ablator > 0 ? "Ablator burning away · " + Math.round(sim.ablator) + " left" : "No ablator left — the hull is overheating!", 2600);
    }
    if (sim && sim.heat < 0.05) state.heatWarned = false;
    var evs = sim.events; sim.events = [];
    for (var i = 0; i < evs.length; i++) {
      var ev = evs[i];
      if (ev.type === "liftoff") {
        if (launchCine.active) { A.sfx("liftoff"); if (launchCine.t < 0.6) launchCine.t = 0.6; }
        else { banner("LIFTOFF", "The clamps are away. Hold the climb, then cut throttle and let the chute bring you home.", 2600); A.sfx("launch"); }
      } else if (ev.type === "stage") { A.sfx("stage"); toast("Stage separated. Next engine lit.", "good"); for (var k = 0; k < 12; k++) spawnSpark(W * 0.5 + (Math.random() - 0.5) * 60, H * 0.56 + 20, (Math.random() - 0.5) * 180, 40 + Math.random() * 120, "255,196,107", 0.7); }
      else if (ev.type === "boosterDrop") { A.sfx("stage"); toast("Boosters away.", "good"); for (var k2 = 0; k2 < 10; k2++) spawnSpark(W * 0.5 + (Math.random() - 0.5) * 90, H * 0.56 + 10, (Math.random() - 0.5) * 220, 30 + Math.random() * 100, "255,180,84", 0.7); }
      else if (ev.type === "chute") { A.sfx("chute"); toast("Canopy Chute deployed. Hold steady for a soft landing.", "good"); }
      else if (ev.type === "enterSOI") { toast("Entering " + bodyName(ev.body) + " · sphere of influence", "good"); A.sfx("chime"); }
      else if (ev.type === "eva") { A.sfx("evo"); }
      else if (ev.type === "boarded") { A.sfx("click"); toast("Cadet back aboard.", "good"); }
      else if (ev.type === "flag") { A.sfx("flag"); toast("Flag planted on " + bodyName(ev.body) + "!", "good"); banner("FLAG PLANTED", bodyName(ev.body) + " · Starlift Programme", 3000); }
      else if (ev.type === "docked") { A.sfx("dock"); toast("Docked with Starlift Station at " + Math.round(ev.speed * 10) / 10 + " m/s.", "good"); banner("DOCKED", "Starlift Station · clamps captured", 3400); }
      else if (ev.type === "nodeBurn") { A.sfx("stage"); }
      else if (ev.type === "science") { A.sfx("science"); toast(ev.entry.name + " logged · " + ev.entry.value + " science data", "good"); }
      else if (ev.type === "transmit") { state.science += ev.amount; state.stats.science = (state.stats.science || 0) + ev.amount; A.sfx("transmit"); toast("Transmitted · +" + ev.amount + " science", "good"); if (state.overlay === "science") renderScience(); }
      else if (ev.type === "rover") { A.sfx("rover"); for (var rk = 0; rk < 8; rk++) spawnSmoke(W * 0.5 + (Math.random() - 0.5) * 50, H * 0.6, (Math.random() - 0.5) * 80, -10 - Math.random() * 30, 6 + Math.random() * 6, "224,214,200", 0.6 + Math.random() * 0.5); }
      else if (ev.type === "roverStow") { A.sfx("click"); }
      else if (ev.type === "reentry") { A.sfx("reentry"); toast("Re-entry heating! " + (sim.ablatorMax > 0 ? "The heat shield is ablating — watch the ABL gauge." : "No heat shield: keep the entry shallow or the ship will burn up."), sim.ablatorMax > 0 ? "good" : "warn"); }
      else if (ev.type === "landed") { handleLanding(ev); }
      else if (ev.type === "crashed") { handleLanding(ev); return; }
    }
    if (sim.active) {
      checkContracts(null, dt);
      checkMilestones();
      if (sim.active) {
        var inSpace = sim.body !== "verdant" || sim.relAltitude() > (D.BODY.verdant.atmo || 70000);
        var sceneName = inSpace ? "space" : "flight";
        if (sceneName !== state.flightScene) { state.flightScene = sceneName; A.setScene(sceneName); }
        var info = sim.engineInfo();
        A.setThrust(sim.throttle, sim.active && !sim.eva && info.thrust > 0 && sim.remainingFuel() > 0.0001);
        if (!sim.eva && sim.throttle > 0.05 && info.thrust > 0 && sim.remainingFuel() > 0.0001) {
          var alt = sim.relAltitude();
          if (alt < 6000 && Math.random() < 0.55) spawnSmoke(W * 0.5 + (Math.random() - 0.5) * 26, H * 0.56 + 46, (Math.random() - 0.5) * 90, 60 + Math.random() * 90, 8 + Math.random() * 10, "238,232,226", 0.9 + Math.random() * 0.6);
          else if (Math.random() < 0.35) spawnSpark(W * 0.5 + (Math.random() - 0.5) * 14, H * 0.56 + 44, (Math.random() - 0.5) * 50, 80 + Math.random() * 80, "255,196,107", 0.35);
        }
      }
    }
    updateParticles(dt);
    state.hudAcc += dt;
    if (state.hudAcc > 0.08) { state.hudAcc = 0; refreshHUD(); }
    if (state.tutorial && Math.sin(time * 3) > 0.999) renderTutorialBox();
  }
  function handleLanding(ev) {
    if (ev.type === "crashed") {
      spawnExplosion(W * 0.5, H * 0.58);
      A.sfx("boom"); A.setThrust(0, false);
      state.lastCompleted = []; state.stats.crashes++;
      removeCurrentVessel();
      if (launchCine.active) { launchCine.active = false; setCineHud(false); }
      sim.warp = 1;
      showResults("crashed");
      return;
    }
    var newly = checkContracts(ev, 0);
    checkMilestones();
    A.setThrust(0, false);
    if (launchCine.active) { launchCine.active = false; setCineHud(false); }
    flagT = 0; sim.warp = 1;
    var b = D.BODY[ev.on] || D.BODY.verdant;
    A.sfx(ev.on === "verdant" ? "chute" : "thud");
    banner(ev.uncrewed ? "PROBE DOWN · " + b.name.toUpperCase() : "TOUCHDOWN · " + b.name.toUpperCase(), ev.on === "verdant" ? "Press R to recover the crew and the data." : "V step out · F flag · G surface sample · R recover the ship", 4600);
    toast("Touchdown on " + b.name + " at " + Math.round(ev.speed * 10) / 10 + " m/s.", "good");
    if (newly.length) A.sfx("fanfare");
    refreshHUD();
  }
  function checkMilestones() {
    if (!sim || sim.crashed) return;
    var s = sim.summary();
    if (s.airborne) grantMilestone("liftoff");
    if (sim.maxAlt >= 5000) grantMilestone("alt5k");
    if (s.alt < 18000 && s.speed > 340) grantMilestone("mach1");
    if (sim.maxAlt >= 70000) grantMilestone("space");
    if ((sim.orbitHoldBy.verdant || 0) >= 4) grantMilestone("orbit");
    if (sim.evaSpace) grantMilestone("eva");
    if (s.docked) grantMilestone("dock");
    if (sim.visited.cinder) grantMilestone("flyby_cinder");
    if (sim.visited.moss) grantMilestone("flyby_moss");
    if (sim.visited.ember) grantMilestone("flyby_ember");
    if (sim.visited.halcyon) grantMilestone("flyby_halcyon");
    if (sim.visited.scoria) grantMilestone("flyby_scoria");
    if (sim.visited.tessaly) grantMilestone("flyby_tessaly");
    if (sim.visited.kiln) grantMilestone("flyby_kiln");
    if (sim.visited.willow) grantMilestone("flyby_willow");
    if (sim.visited.mire) grantMilestone("flyby_mire");
    if (sim.visited.aurelia) grantMilestone("flyby_aurelia");
    if (sim.visited.nemeris) grantMilestone("flyby_nemeris");
    if (sim.visited.sable) grantMilestone("flyby_sable");
    if (sim.rov) grantMilestone("rover");
    if (sim.landedEvent && !sim.landedEvent.crashed) {
      if (sim.landedEvent.on === "cinder") grantMilestone("land_cinder");
      if (sim.landedEvent.on === "moss") grantMilestone("land_moss");
      if (sim.landedEvent.on === "ember") grantMilestone("land_ember");
      if (sim.landedEvent.on === "scoria") grantMilestone("land_scoria");
      if (sim.landedEvent.on === "tessaly") grantMilestone("land_tessaly");
      if (sim.landedEvent.on === "willow") grantMilestone("land_willow");
      if (sim.landedEvent.on === "kiln") grantMilestone("land_kiln");
      if (sim.landedEvent.on === "mire") grantMilestone("land_mire");
      if (sim.landedEvent.on === "aurelia") grantMilestone("land_aurelia");
      if (sim.landedEvent.on === "sable") grantMilestone("land_sable");
      if (sim.landedEvent.on === "verdant" && sim.maxAlt >= 70000) {
        grantMilestone("return");
        if ((sim.orbitHoldBy.verdant || 0) >= 1) grantMilestone("returned_orbit");
      }
    }
    if (sim.flags.some(function (f) { return f.body !== "verdant"; }) || (sim.flagPlanted && sim.landedOn && sim.landedOn !== "verdant")) grantMilestone("flag");
  }
  function refreshHUD() {
    if (!sim) return;
    var s = sim.summary();
    var showAlt = s.inBodySOI ? s.relAlt : s.alt;
    var showSpeed = s.inBodySOI ? s.relSpeed : s.speed;
    setText("tAlt", fmtDist(showAlt));
    setText("tSpeed", fmtSpeed(showSpeed));
    setText("tVs", (s.vs >= 0 ? "+" : "") + Math.round(s.vs) + " m/s");
    setText("tApo", s.escape ? "ESCAPE" : (s.apo > 1000 ? fmtDist(s.apo) : "—"));
    setText("tPe", s.pe > 0 ? fmtDist(s.pe) : "—");
    setText("tG", s.gForce.toFixed(1) + " g");
    var qv = s.q || 0, mv = s.mach || 0;
    setText("tQ", (qv >= 1000 ? (qv / 1000).toFixed(1) + "kPa" : Math.round(qv) + "Pa") + " M" + mv.toFixed(1));
    setText("tTwr", (s.twr || 0).toFixed(2));
    var ot = null; try { ot = sim.orbitTiming(sim.body); } catch (eOT) {}
    if (!ot || s.landed || ot.escape) setText("tOrbit", s.escape ? "ESCAPE" : "—");
    else { var od = ot.tAp, omin = Math.floor(od / 60), osec = Math.floor(od % 60); setText("tOrbit", od > 5999 ? "+" + Math.round(od / 60) + " min" : "+" + omin + ":" + (osec < 10 ? "0" : "") + osec); }
    setText("tTime", fmtTime(s.missionTime));
    var vb = D.BODY[s.body] || D.BODY.verdant;
    var where;
    if (s.landed) where = vb.name.toUpperCase() + " SURFACE";
    else if (s.inBodySOI) where = vb.name.toUpperCase() + (s.relAlt < 30000 ? " AIRSPACE" : " SPHERE");
    else where = s.alt > 70000 ? "VERDANT ORBIT · SPACE" : "VERDANT AIRSPACE";
    if (s.eva) where = "EVA · " + where;
    setText("tBody", where);
    setText("tStage", "STAGE " + (s.stageIndex + 1) + " / " + s.stageCount);
    setText("tSas", s.eva ? "JETPACK" : (s.sasOn ? "SAS · " + sasModeLabel(s.sasMode) : "SAS OFF"));
    setText("tAtt", Math.round(s.pitchDeg || 0) + "° / " + Math.round(s.yawDeg || 0) + "°");
    setText("tInc", (s.incDeg || 0).toFixed(1) + "°");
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
    setText("tHeat", s.heat > 0.06 ? Math.round(clamp(s.heat, 0, 1) * 100) + "%" : "COLD");
    setText("tAbl", s.ablatorMax > 0 ? Math.round(s.ablator) + " / " + Math.round(s.ablatorMax) : "—");
    var rovEl = $("tRover");
    if (rovEl) {
      var rrow = $("roverRow");
      if (s.rov) { rovEl.textContent = Math.abs(s.rov.rv).toFixed(1) + " m/s · " + Math.round(s.rov.odo) + " m · " + Math.round(s.rov.battery) + "%"; if (rrow) rrow.classList.remove("hidden"); }
      else if (rrow) rrow.classList.add("hidden");
    }
    var rb = $("btnRover");
    if (rb) {
      var showRover = !!(s.hasRover && (s.landed || s.rov));
      rb.classList.toggle("hidden", !showRover);
      var rlab = (s.rov ? "STOW ROVER" : "DEPLOY ROVER") + " <kbd>H</kbd>";
      if (rb.__lab !== rlab) { rb.innerHTML = rlab; rb.__lab = rlab; }
      rb.classList.toggle("on", !!s.rov);
    }
    var tfR = $("tfRover"); if (tfR) { tfR.classList.toggle("hidden", !(s.hasRover && (s.landed || s.rov))); tfR.textContent = s.rov ? "STOW" : "ROVER"; }
    setCls("btnIva", "on", state.iva);
    setCls("tfIva", "on", state.iva);
    setText("tCharge", Math.round(s.charge) + " / " + Math.round(s.chargeMax));
    var sr = sim.stationRelative();
    setText("tStation", sr.dist < 80000 ? fmtDist(sr.dist) + " · " + Math.round(sr.relSpeed) + " m/s" : "—");
    setText("tSci", s.scienceCount ? (s.scienceCount + " · " + s.scienceTotal) : "none");
    setCls("btnSas", "on", s.sasOn);
    setCls("btnChute", "on", s.chuteDeployed);
    setCls("btnAssist", "on", s.landingAssist);
    setCls("btnEva", "on", !!s.eva);
    setCls("btnMap", "on", state.mapView);
    setCls("hudMapBtn", "on", state.mapView);
    setCls("btnMapZoom", "on", !!state.mapZoom);
    var rec = $("btnRecover"); if (rec) rec.classList.toggle("hidden", !s.landed);
    var mb = $("mapBar"); if (mb) mb.classList.toggle("hidden", !state.mapView);
    var hd = $("hud"); if (hd) { hd.classList.toggle("hud-touch", !!state.touchMode); hd.classList.toggle("mapping", !!state.mapView); }
    var c = storyContract() || epilogueContract();
    if (c) {
      var prog = "";
      if (c.type === "orbit") prog = " · " + Math.min(c.hold || 3, Math.floor((sim.orbitHoldBy[c.body] || 0) * 10) / 10) + "/" + (c.hold || 3) + " s";
      else if (c.type === "science" && sim.recoveredScience) prog = " · " + (sim.recoveredScience.byBody[c.body] || 0) + "/" + c.amount;
      setText("hudContractName", c.name);
      setText("hudContractGoal", c.goal + prog);
    } else {
      setText("hudContractName", state.victory ? "Programme complete" : "Free flight");
      setText("hudContractGoal", state.sideActive.length ? state.sideActive.length + " side contract(s) active · C to view" : "Story complete. Side contracts are in Mission Control (C).");
    }
    var slider = $("tfThrottle"); if (slider && document.activeElement !== slider) slider.value = Math.round(s.throttle * 100);
    if (sim.node) {
      setText("hudNode", "NODE " + fmtDist(sim.nodeDv()) + "/s · T" + (sim.node.t - sim.missionTime >= 0 ? "+" : "") + Math.round(sim.node.t - sim.missionTime) + " s · PRO " + Math.round(sim.node.dvPro) + " RAD " + Math.round(sim.node.dvRad) + " NOR " + Math.round(sim.node.dvNor || 0));
    } else setText("hudNode", "No maneuver node");
  }
  function statRow(label, value) { return "<div><span>" + esc(label) + "</span><b>" + esc(value) + "</b></div>"; }
  function showResults(type) {
    if (!sim) return;
    state.overlay = "results"; state.resultType = type;
    hideOverlays();
    var s = sim.summary();
    var onId = sim.landedOn || sim.body || "verdant";
    var vb = D.BODY[onId] || D.BODY.verdant;
    var title = "Recovered", eyebrow = "FLIGHT REPORT", sub = "The crew is home and the data is in.";
    if (type === "crashed") { title = "Vehicle lost"; eyebrow = "FLIGHT REPORT · ANOMALY"; sub = (sim.result === "burned" ? "The ship burned up on re-entry. Fit a heat shield for a hot return." : "Impact at " + fmtSpeed(s.lastImpact) + ". The crew did not make it home this time.") + " Revert to the hangar and try again."; }
    else if (type === "recovered") { sub = state.lastRefund ? ("The crew is home safely. Recovery refund: +" + fmtNum(state.lastRefund) + " funds.") : "The crew is home safely and the data is in."; }
    else if (type.indexOf("landed_") === 0) { eyebrow = "FLIGHT REPORT · " + vb.name.toUpperCase() + " LANDING"; title = vb.name + " touchdown"; sub = "A crewed pod is standing on " + vb.name + ". The flag is planted."; }
    else if (type.indexOf("probe_landed_") === 0) { title = "Probe down"; eyebrow = "FLIGHT REPORT · " + vb.name.toUpperCase(); sub = "The probe landed safely on " + vb.name + ", but there was no crew aboard to claim a crewed landing."; }
    else if (type === "cinder_landed") { title = "Cinder touchdown"; eyebrow = "FLIGHT REPORT · MOON LANDING"; sub = "A crewed pod is standing on Cinder. The flag is planted."; }
    $("resultsEyebrow").textContent = eyebrow; $("resultsTitle").textContent = title; $("resultsSub").textContent = sub;
    var rec = state.lastRecovered || { total: 0 };
    var statsHtml = statRow("Max altitude", fmtDist(s.maxAlt)) + statRow("Top speed", fmtSpeed(s.maxSpeed)) + statRow("Mission time", fmtTime(s.missionTime).replace("T+ ", "")) + statRow(type === "crashed" ? "Impact speed" : "Touchdown speed", fmtSpeed(s.lastImpact)) + statRow("Crew", String(s.crew)) + statRow("Data recovered", rec.total + " science") + statRow("Funds", fmtNum(state.funds)) + statRow("Science", fmtNum(state.science));
    $("resultsStats").innerHTML = statsHtml;
    var box = $("resultsContract");
    if (state.lastCompleted && state.lastCompleted.length) {
      box.classList.remove("hidden");
      box.innerHTML = state.lastCompleted.map(function (c) { return "<b>Contract complete:</b> " + esc(c.name) + " <b>+" + fmtNum(c.reward) + " funds · +" + (c.sci || 0) + " science</b>"; }).join("<br>");
    } else if (type === "crashed") {
      box.classList.remove("hidden"); box.innerHTML = "<b>No reward this flight.</b> Check your staging, add a heat shield, or open the chute earlier.";
    } else if (type.indexOf("landed_") === 0) {
      box.classList.remove("hidden"); box.innerHTML = "<b>Flag planted on " + esc(vb.name) + ".</b> " + esc(vb.desc);
    } else { box.classList.add("hidden"); box.innerHTML = ""; }
    $("resultsPrimaryBtn").textContent = type === "crashed" ? "Retry in Hangar" : "Return to Hangar";
    $("resultsSecondaryBtn").textContent = "Title";
    show("results"); A.setThrust(0, false); A.suspend(); saveGame();
  }
  function showVictory() {
    state.overlay = "victory"; state.victoryShown = true; hideOverlays();
    var s = sim ? sim.summary() : null;
    var panel = $("victory").querySelector(".modal");
    if (panel) {
      var h2 = panel.querySelector("h2"); if (h2) h2.textContent = "Ember: a new world, one flag.";
      var sub = panel.querySelector(".modal-sub"); if (sub) sub.textContent = "A crewed Starlift pod is standing on the red dunes of Ember. Every contract is signed, the flag is planted, and Verdant is watching. The programme has its greatest headline.";
      var eb = panel.querySelector(".eyebrow"); if (eb) eb.textContent = "CAMPAIGN COMPLETE · STARLIFT PROGRAMME";
    }
    var visited = 0; ["cinder", "moss", "ember", "halcyon", "scoria", "tessaly"].forEach(function (id) { if (state.milestones["flyby_" + id]) visited++; });
    $("victoryStats").innerHTML = statRow("Story contracts", state.completed.length + " / " + D.STORY.length) + statRow("Side contracts", state.sideDone.length + " / " + D.SIDE.length) + statRow("Worlds visited", visited + " / 6") + statRow("Science earned", fmtNum(state.science)) + statRow("Funds", fmtNum(state.funds)) + statRow("Flights", String(state.stats.flights)) + statRow("Flags planted", String(state.milestones.flag ? "Yes" : "—")) + statRow("Programme", "Complete");
    show("victory"); A.setThrust(0, false); A.suspend(); saveGame(); A.sfx("fanfare");
    showCineCard("cinder", "EMBER TOUCHED DOWN", "A new world, one flag. The Starlift Programme is complete.", "CAMPAIGN COMPLETE · STARLIFT PROGRAMME", 4200);
  }
  function renderContracts() {
    var box = $("contractsList"); if (!box) return;
    var sc = storyContract();
    box.innerHTML = "";
    var sum = document.createElement("div"); sum.className = "mc-sum";
    sum.innerHTML = '<span class="pill funds"><i>◈</i> <b>' + (state.mode === "career" ? fmtNum(state.funds) : "∞") + '</b> funds</span><span class="pill"><i>🔬</i> <b>' + fmtNum(state.science) + '</b> science</span><span class="pill"><i>★</i> <b>' + fmtNum(state.rep) + '</b> rep</span><span class="pill">' + modeLabel() + ' · ' + esc(sim ? (sim.body === "verdant" ? "Verdant airspace" : bodyName(sim.body) + " space") : "Mission Control") + '</span>';
    box.appendChild(sum);
    var h1 = document.createElement("div"); h1.className = "mc-head"; h1.innerHTML = '<b>STORY CONTRACTS</b><small>' + state.completed.length + ' / ' + D.STORY.length + ' signed</small>'; box.appendChild(h1);
    var storyBox = document.createElement("div"); storyBox.className = "mc-list";
    D.STORY.forEach(function (c, i) {
      var done = state.completed.indexOf(c.id) !== -1, isActive = sc && sc.id === c.id;
      var row = document.createElement("div"); row.className = "contract-row" + (done ? " done" : (isActive ? " active" : " locked"));
      row.setAttribute("data-contract", c.id);
      var txt = '<div class="cr-mark">' + (done ? "✓" : (isActive ? "●" : (i + 1))) + '</div><div class="cr-body"><b>' + esc(c.name) + '</b><span>' + esc(c.goal) + '</span>' + ((isActive) ? '<small>' + esc(c.detail) + '</small>' : '') + '</div><div class="cr-reward">' + (done ? "PAID" : (isActive ? "ACTIVE" : "LOCKED")) + '<small>+' + c.sci + ' sci · +' + c.rep + ' rep' + (isCareer() ? ' · +' + fmtNum(c.reward) + ' ◈' : '') + '</small></div>';
      row.innerHTML = txt; storyBox.appendChild(row);
    });
    box.appendChild(storyBox);
    var hE = document.createElement("div"); hE.className = "mc-head"; hE.innerHTML = '<b>EPILOGUE CONTRACTS</b><small>' + (state.epiDone || []).length + ' / ' + D.EPILOGUE.length + ' done · open after the story</small>'; box.appendChild(hE);
    var epBox = document.createElement("div"); epBox.className = "mc-list";
    var epCur = epilogueContract();
    D.EPILOGUE.forEach(function (c, i) {
      var done = (state.epiDone || []).indexOf(c.id) !== -1, isActive = epCur && epCur.id === c.id;
      var row = document.createElement("div"); row.className = "contract-row" + (done ? " done" : (isActive ? " active" : " locked")); row.setAttribute("data-epilogue", c.id);
      row.innerHTML = '<div class="cr-mark">' + (done ? "✓" : (isActive ? "●" : (i + 1))) + '</div><div class="cr-body"><b>' + esc(c.name) + '</b><span>' + esc(c.goal) + '</span>' + (isActive ? '<small>' + esc(c.detail) + '</small>' : '') + '</div><div class="cr-reward">' + (done ? "PAID" : (isActive ? "ACTIVE" : "LOCKED")) + '<small>+' + c.sci + ' sci · +' + c.rep + ' rep' + (isCareer() ? ' · +' + fmtNum(c.reward) + ' ◈' : '') + '</small></div>';
      epBox.appendChild(row);
    });
    box.appendChild(epBox);
    var h2 = document.createElement("div"); h2.className = "mc-head"; h2.innerHTML = '<b>SIDE CONTRACTS</b><small>' + state.sideActive.length + ' / 3 active · ' + state.sideDone.length + ' done</small>'; box.appendChild(h2);
    var sideBox = document.createElement("div"); sideBox.className = "mc-list";
    state.sideActive.forEach(function (id) {
      var c = D.SIDE_BY_ID[id]; if (!c) return;
      var row = document.createElement("div"); row.className = "contract-row active side"; row.setAttribute("data-side", id);
      row.innerHTML = '<div class="cr-mark">●</div><div class="cr-body"><b>' + esc(c.name) + '</b><span>' + esc(c.goal) + '</span><small>' + esc(c.detail) + '</small></div><div class="cr-reward">ACTIVE<small>+' + c.sci + ' sci · +' + c.rep + ' rep' + (isCareer() ? ' · +' + fmtNum(c.reward) + ' ◈' : '') + '</small><button type="button" class="btn tiny ghost side-drop" data-side="' + id + '">Drop</button></div>';
      row.querySelector(".side-drop").addEventListener("click", function () { A.init(); abandonSide(id); });
      sideBox.appendChild(row);
    });
    var avail = sideAvailable();
    avail.forEach(function (c) {
      if (state.sideActive.length >= 3 && false) return;
      var row = document.createElement("div"); row.className = "contract-row side off"; row.setAttribute("data-side", c.id);
      row.innerHTML = '<div class="cr-mark">+</div><div class="cr-body"><b>' + esc(c.name) + '</b><span>' + esc(c.goal) + '</span></div><div class="cr-reward">+' + c.sci + ' sci<button type="button" class="btn tiny ghost side-take" data-side="' + c.id + '">Accept</button></div>';
      row.querySelector(".side-take").addEventListener("click", function () { A.init(); acceptSide(c.id); });
      sideBox.appendChild(row);
    });
    if (!state.sideActive.length && !avail.length) sideBox.innerHTML = '<div class="stack-empty">All side contracts are done.</div>';
    box.appendChild(sideBox);
    var h3 = document.createElement("div"); h3.className = "mc-head"; h3.innerHTML = '<b>MILESTONES</b><small>' + Object.keys(state.milestones).length + ' / ' + D.MILESTONES.length + ' reached</small>'; box.appendChild(h3);
    var ms = document.createElement("div"); ms.className = "ms-grid";
    D.MILESTONES.forEach(function (m) {
      var got = !!state.milestones[m.id];
      ms.innerHTML += '<div class="ms-cell' + (got ? " got" : "") + '"><b>' + (got ? "✓ " : "○ ") + esc(m.name) + '</b><small>' + esc(m.desc) + ' · +' + m.sci + ' sci</small></div>';
    });
    box.appendChild(ms);
    var btnRow = document.createElement("div"); btnRow.className = "mc-actions";
    btnRow.innerHTML = '<button type="button" class="btn tiny ghost" id="mcTech">Open R&D</button><button type="button" class="btn tiny ghost" id="mcCrew">Astronaut Complex</button>';
    box.appendChild(btnRow);
    var b1 = btnRow.querySelector("#mcTech"); if (b1) b1.addEventListener("click", function () { A.init(); openOverlay("tech"); });
    var b2 = btnRow.querySelector("#mcCrew"); if (b2) b2.addEventListener("click", function () { A.init(); openOverlay("crew"); });
  }
  /* ============================================================ PROGRAM UPGRADE: flight drawing for all bodies, EVA, flags, orbit map ============================================================ */
  function drawRocketAt(c, cx, cy, s, t) {
    var inBody = s.inBodySOI;
    var relAlt = inBody ? s.relAlt : s.alt;
    var speed = inBody ? s.relSpeed : s.speed;
    var rs = rocketScaleFor(relAlt, inBody);
    var pxPerM = 21 * rs;
    var vd = visualDesign(sim);
    var hM = 0; vd.stack.forEach(function (q) { var p = PARTS[q.id]; if (p) hM += p.h; });
    var rocketH = hM * pxPerM;
    var info = sim.engineInfo();
    var burning = s.active && !s.eva && s.throttle > 0.02 && info.thrust > 0 && s.fuelRemaining > 0.0001;
    var jx = burning ? (Math.sin(t * 61) + Math.sin(t * 37)) * 0.5 : 0;
    var rotJ = burning ? Math.sin(t * 43) * 0.005 : 0;
    c.save(); c.translate(cx + jx, cy); c.rotate(s.angle + rotJ);
    if (burning) drawFlame(c, pxPerM, s.throttle, t, true);
    if (s.heat > 0.06) {
      var heat = clamp(s.heat, 0, 1);
      var hg = c.createRadialGradient(0, -rocketH * 0.22, 2, 0, -rocketH * 0.22, rocketH * 1.15);
      hg.addColorStop(0, "rgba(255,190,110," + (0.62 * heat) + ")"); hg.addColorStop(0.5, "rgba(255,110,60," + (0.3 * heat) + ")"); hg.addColorStop(1, "rgba(255,90,40,0)");
      c.fillStyle = hg; c.beginPath(); c.arc(0, -rocketH * 0.22, rocketH * 1.15, 0, 6.283); c.fill();
    }
    drawRocket(c, vd, pxPerM, { hot: burning });
    /* Heatshield glow on hot re-entry */
    if (s.heat > 0.2) {
      c.fillStyle = "rgba(255,180,90," + (0.4 * clamp(s.heat, 0, 1)) + ")"; c.beginPath(); c.ellipse(0, 0, pxPerM * 0.9, pxPerM * 0.16, 0, 0, 6.283); c.fill();
    }
    /* Landing legs when low or on a surface */
    if ((relAlt < 90 || s.landed) && (s.landed || inBody || s.alt < 120)) {
      var leg = clamp(1 - relAlt / 90, 0, 1);
      c.strokeStyle = "#9aa6be"; c.lineWidth = Math.max(1.6, pxPerM * 0.11); c.lineCap = "round";
      c.beginPath(); c.moveTo(-pxPerM * 0.5, -rocketH * 0.06); c.lineTo(-pxPerM * (0.6 + leg * 0.55), pxPerM * (0.18 + leg * 0.25)); c.stroke();
      c.beginPath(); c.moveTo(pxPerM * 0.5, -rocketH * 0.06); c.lineTo(pxPerM * (0.6 + leg * 0.55), pxPerM * (0.18 + leg * 0.25)); c.stroke();
      c.fillStyle = "#3a4358"; c.beginPath(); c.ellipse(-pxPerM * (0.6 + leg * 0.55), pxPerM * (0.2 + leg * 0.26), pxPerM * 0.16, pxPerM * 0.06, 0, 0, 6.283); c.fill(); c.beginPath(); c.ellipse(pxPerM * (0.6 + leg * 0.55), pxPerM * (0.2 + leg * 0.26), pxPerM * 0.16, pxPerM * 0.06, 0, 0, 6.283); c.fill();
    }
    c.restore();
    /* Transonic vapor cone at Verdant */
    if (!inBody && s.alt > 400 && s.alt < 17000 && speed > 270) {
      var cone = clamp((speed - 270) / 120, 0, 1) * (1 - clamp((s.alt - 12000) / 5000, 0, 1));
      c.save(); c.translate(cx, cy); c.rotate(s.angle);
      c.strokeStyle = "rgba(235,245,255," + (0.4 * cone) + ")"; c.lineWidth = 2;
      for (var vc = 0; vc < 3; vc++) { c.beginPath(); c.ellipse(0, -rocketH * (0.42 + vc * 0.1), pxPerM * (0.9 - vc * 0.16), pxPerM * 0.22, 0, Math.PI * 0.08, Math.PI * 0.92); c.stroke(); }
      c.restore();
    }
    if (s.landed && s.landedOn === "verdant") {
      for (var dd = 0; dd < 5; dd++) { c.fillStyle = "rgba(235,228,215,.14)"; c.beginPath(); c.ellipse(cx + (dd - 2) * 26, cy + 16, 34 - dd * 3, 9, 0, 0, 6.283); c.fill(); }
    }
    drawChute(c, cx, cy, rocketH, s, t);
    /* EVA cadet and planted flags drawn in the rocket frame */
    var limitX = W * 0.42, limitY = H * 0.38;
    for (var fi = 0; fi < sim.flags.length; fi++) {
      var f = sim.flags[fi]; if (f.body !== sim.body) continue;
      var fb = D.BODY[f.body], fbp = D.bodyPos(fb, sim.missionTime);
      var fdx = (fbp.x + f.rx - sim.x) * pxPerM, fdy = (fbp.y + f.ry - sim.y) * pxPerM;
      if (Math.abs(fdx) > limitX * 1.6 || Math.abs(fdy) > limitY * 1.6) continue;
      var fx = cx + fdx, fy = cy - fdy;
      c.strokeStyle = "#e8e4f2"; c.lineWidth = 2.4; c.beginPath(); c.moveTo(fx, fy); c.lineTo(fx, fy - 42); c.stroke();
      c.fillStyle = "#ffb454"; c.beginPath(); c.arc(fx, fy - 44, 2.6, 0, 6.283); c.fill();
      c.fillStyle = "#ffb454"; c.beginPath(); c.moveTo(fx, fy - 40); c.lineTo(fx + 24 + Math.sin(t * 4) * 2, fy - 36); c.lineTo(fx + 24 + Math.sin(t * 4 + 1) * 2, fy - 24); c.lineTo(fx, fy - 28); c.closePath(); c.fill();
    }
    if (s.eva) {
      var ew = sim.evaWorld();
      var edx = clamp((ew.x - sim.x) * pxPerM, -limitX, limitX), edy = clamp(-(ew.y - sim.y) * pxPerM, -limitY, limitY);
      c.save(); c.translate(cx + edx, cy + edy + 22);
      /* jetpack puffs */
      if (!ew.onGround && (Math.abs(sim.eva.ax) > 0.1 || Math.abs(sim.eva.ay) > 0.1)) {
        var pa = Math.atan2(sim.eva.ay, sim.eva.ax) + Math.PI / 2;
        for (var pp2 = 0; pp2 < 3; pp2++) { c.fillStyle = "rgba(210,235,255," + (0.4 - pp2 * 0.1) + ")"; c.beginPath(); c.arc(Math.sin(pa) * (14 + pp2 * 6) * (pp2 % 2 ? 1 : -1), 10 + pp2 * 3, 3 + pp2 * 1.4, 0, 6.283); c.fill(); }
      }
      drawCadet(c, 0, 0, 0.62, false);
      c.fillStyle = "#5fe3f0"; c.beginPath(); c.arc(0, -38, 3, 0, 6.283); c.fill();
      c.restore();
      /* tether line */
      var td = Math.sqrt(edx * edx + edy * edy); if (td < limitX * 0.9) { c.strokeStyle = "rgba(200,220,255,.35)"; c.lineWidth = 1.2; c.setLineDash([4, 5]); c.beginPath(); c.moveTo(cx, cy - 10); c.quadraticCurveTo(cx + edx * 0.5, cy + edy * 0.5 + 18, cx + edx, cy + edy + 12); c.stroke(); c.setLineDash([]); }
      /* distance tag */
      c.fillStyle = "rgba(8,14,30,.7)"; roundRect(c, cx + edx - 46, cy + edy - 12, 92, 18, 9); c.fill();
      c.fillStyle = "#bfe9f5"; c.font = "700 10px ui-monospace,monospace"; c.textAlign = "center"; c.fillText("CADET · " + Math.round(s.evaDist) + " m · V board", cx + edx, cy + edy + 1);
      c.textAlign = "left";
    }
  }
  function drawBodyScene(c, w, h, s, t, b) {
    var cy = h * 0.56, cx = w * 0.5, relAlt = s.relAlt;
    var sky = c.createLinearGradient(0, 0, 0, h);
    if (b.id === "ember") { sky.addColorStop(0, "#170a12"); sky.addColorStop(0.5, "#3b1a1c"); sky.addColorStop(1, "#7a3a28"); }
    else if (b.id === "moss") { sky.addColorStop(0, "#02060f"); sky.addColorStop(0.55, "#081a20"); sky.addColorStop(1, "#102a28"); }
    else { sky.addColorStop(0, "#0d0a06"); sky.addColorStop(0.55, "#3a2a14"); sky.addColorStop(1, "#8a6230"); }
    c.fillStyle = sky; c.fillRect(0, 0, w, h);
    drawStars(c, w, h, b.id === "ember" ? 0.4 : 1, t);
    if (b.id === "ember") {
      /* thin dusty glow near the horizon */
      var eg = c.createRadialGradient(w * 0.7, h * 0.62, 10, w * 0.7, h * 0.62, w * 0.7); eg.addColorStop(0, "rgba(255,150,90,.35)"); eg.addColorStop(0.5, "rgba(200,90,50,.14)"); eg.addColorStop(1, "rgba(200,90,50,0)");
      c.fillStyle = eg; c.fillRect(0, 0, w, h);
    }
    /* a familiar world in the sky */
    if (b.id === "halcyon") {
      /* giant cloud tops below the ship */
      var hz = clamp(relAlt / 900000, 0, 1);
      var gy = h * (0.66 + hz * 0.16);
      var hg = c.createLinearGradient(0, gy - 200, 0, h);
      hg.addColorStop(0, "rgba(255,225,160,0)"); hg.addColorStop(0.25, "#e9c98a"); hg.addColorStop(0.55, "#b9824a"); hg.addColorStop(1, "#5a3418");
      c.fillStyle = hg; c.beginPath(); c.moveTo(0, gy + 160); c.quadraticCurveTo(w * 0.5, gy - 150 - relAlt * -0.00002, w, gy + 160); c.lineTo(w, h); c.lineTo(0, h); c.closePath(); c.fill();
      for (var hb = 0; hb < 6; hb++) {
        var by = gy + 60 + hb * 34 + Math.sin(t * 0.1 + hb) * 6;
        c.fillStyle = hb % 2 ? "rgba(255,235,190,.25)" : "rgba(90,50,20,.22)";
        c.beginPath(); c.ellipse(w * (0.3 + (hb % 3) * 0.2) + Math.sin(t * 0.15 + hb) * 30, by, w * 0.42, 16 + hb * 3, 0, 0, 6.283); c.fill();
      }
      c.save(); c.translate(w * 0.5, gy + 40); c.rotate(-0.25); c.strokeStyle = "rgba(255,235,190,.35)"; c.lineWidth = 12; c.beginPath(); c.ellipse(0, 0, w * 0.7, 60, 0, 0, Math.PI * 2); c.stroke(); c.strokeStyle = "rgba(120,80,40,.3)"; c.lineWidth = 4; c.beginPath(); c.ellipse(0, 0, w * 0.62, 52, 0, 0, Math.PI * 2); c.stroke(); c.restore();
    } else {
      var vx = w * (b.id === "moss" ? 0.26 : 0.3), vy = h * 0.22, vr = Math.max(20, Math.min(w, h) * (b.id === "moss" ? 0.075 : 0.05));
      drawVerdantPlanet(c, vx, vy, vr, t);
      c.fillStyle = "rgba(230,240,255,.78)"; c.font = "700 10px ui-monospace,monospace"; c.textAlign = "center"; c.fillText("VERDANT", vx, vy + vr + 17);
      if (b.id === "moss") { var cr = Math.max(7, vr * 0.26); c.fillStyle = "#d9e6ef"; c.beginPath(); c.arc(vx + vr * 1.5, vy - vr * 0.5, cr, 0, 6.283); c.fill(); c.fillStyle = "rgba(60,70,90,.45)"; c.beginPath(); c.arc(vx + vr * 1.5 - cr * 0.3, vy - vr * 0.5 - cr * 0.2, cr * 0.28, 0, 6.283); c.fill(); }
    }
    if (b.id === "halcyon") { drawRocketAt(c, cx, cy, s, t); return; }
    /* surface below */
    var bgZoom = clamp(2.4 * Math.exp(-relAlt / 5000), 0.02, 2.4);
    var surfaceY = cy + relAlt * bgZoom;
    if (surfaceY < h + 720) {
      var colTop = b.id === "moss" ? "#b6e2ad" : "#d98a5a", colMid = b.id === "moss" ? "#6fa58a" : "#9a4c30", colDeep = b.id === "moss" ? "#1f3a3c" : "#33161a";
      c.fillStyle = b.id === "moss" ? "#34586a" : "#5a2a20"; c.beginPath(); c.moveTo(0, surfaceY + 30);
      for (var fx = 0; fx <= w; fx += 26) c.lineTo(fx, surfaceY + 8 - Math.sin(fx * 0.006 + 1.4) * 18 - Math.sin(fx * 0.016) * 8);
      c.lineTo(w, h + 10); c.lineTo(0, h + 10); c.closePath(); c.fill();
      var sg = c.createLinearGradient(0, surfaceY, 0, h); sg.addColorStop(0, colTop); sg.addColorStop(0.2, colMid); sg.addColorStop(0.62, colDeep); sg.addColorStop(1, "#0a0c16");
      c.fillStyle = sg; c.beginPath(); c.moveTo(0, surfaceY + 26);
      for (var x = 0; x <= w; x += 32) c.lineTo(x, surfaceY + 22 + Math.sin(x * 0.011 + 0.6) * 9 + Math.sin(x * 0.029) * 4);
      c.lineTo(w, h + 10); c.lineTo(0, h + 10); c.closePath(); c.fill();
      c.strokeStyle = b.id === "moss" ? "rgba(220,255,230,.5)" : "rgba(255,214,180,.45)"; c.lineWidth = 2.4; c.beginPath(); c.moveTo(0, surfaceY + 26);
      for (var x2 = 0; x2 <= w; x2 += 32) c.lineTo(x2, surfaceY + 22 + Math.sin(x2 * 0.011 + 0.6) * 9 + Math.sin(x2 * 0.029) * 4);
      c.stroke();
      for (var k = 0; k < 14; k++) {
        var crx = ((k * 0.37 + 0.11) % 1) * w, cry = surfaceY + 46 + ((k * 47) % 170), crr = 12 + (k % 5) * 8 + (k % 2) * 6;
        if (cry > h + 24) continue;
        c.fillStyle = b.id === "moss" ? "rgba(30,70,70,.4)" : "rgba(50,20,18,.45)"; c.beginPath(); c.ellipse(crx, cry, crr, crr * 0.32, 0, 0, 6.283); c.fill();
        c.strokeStyle = b.id === "moss" ? "rgba(220,255,235,.35)" : "rgba(255,210,170,.3)"; c.lineWidth = 2; c.beginPath(); c.ellipse(crx, cry - 1.5, crr, crr * 0.32, 0, Math.PI * 1.02, Math.PI * 1.98); c.stroke();
      }
      for (var bd = 0; bd < 10; bd++) {
        var bx = ((bd * 0.29 + 0.17) % 1) * w, byy = surfaceY + 42 + ((bd * 61) % 150), bs = 4 + (bd % 4) * 3.2;
        if (byy > h + 12) continue;
        c.fillStyle = b.id === "moss" ? "#4f8a78" : "#7a4030"; c.beginPath(); c.moveTo(bx - bs, byy); c.lineTo(bx - bs * 0.4, byy - bs * 0.95); c.lineTo(bx + bs * 0.5, byy - bs * 0.75); c.lineTo(bx + bs, byy); c.closePath(); c.fill();
        c.fillStyle = "rgba(255,255,255,.25)"; c.beginPath(); c.moveTo(bx - bs * 0.4, byy - bs * 0.95); c.lineTo(bx + bs * 0.5, byy - bs * 0.75); c.lineTo(bx + bs * 0.1, byy - bs * 0.45); c.closePath(); c.fill();
      }
      if (s.landed && s.landedOn === b.id) {
        var dk = clamp(flagT / 1.6, 0, 1);
        for (var dm = 0; dm < 8; dm++) { var da = dm * 0.8 + 0.4; c.fillStyle = "rgba(240,220,200," + (0.22 * (1 - dk)) + ")"; c.beginPath(); c.arc(cx + Math.cos(da) * (30 + dk * 120), cy + 10 + Math.sin(da) * (6 + dk * 18) - dk * 20, 10 + dk * 16, 0, 6.283); c.fill(); }
      }
    } else {
      /* limb from orbit */
      var hz2 = h * 0.74 + clamp(relAlt / 80000, 0, 1) * h * 0.2;
      var rv = w * 1.25, mcx = w * 0.5, mcy = hz2 + rv;
      var mh = c.createRadialGradient(mcx, mcy, rv - 2, mcx, mcy, rv + 56); mh.addColorStop(0, b.glow); mh.addColorStop(1, "rgba(0,0,0,0)");
      c.fillStyle = mh; c.beginPath(); c.arc(mcx, mcy, rv + 56, 0, 6.283); c.fill();
      c.save(); c.beginPath(); c.arc(mcx, mcy, rv, 0, 6.283); c.clip();
      var mlg = c.createLinearGradient(0, mcy - rv, 0, mcy - rv + 280);
      mlg.addColorStop(0, b.id === "moss" ? "#e2f5da" : "#ffd2ae"); mlg.addColorStop(0.14, b.col); mlg.addColorStop(0.45, b.col2); mlg.addColorStop(0.8, "#241822"); mlg.addColorStop(1, "#0c0a16");
      c.fillStyle = mlg; c.fillRect(mcx - rv, mcy - rv, rv * 2, 300);
      for (var mc = 0; mc < 12; mc++) {
        var ma = -0.42 + mc * 0.075 + Math.sin(mc * 1.7) * 0.015, mr = rv - 24 - (mc % 3) * 26;
        var mpx = mcx + Math.sin(ma) * mr, mpy = mcy - Math.cos(ma) * mr + (mc % 2) * 8 + 10;
        c.fillStyle = b.id === "moss" ? "rgba(30,70,70,.4)" : "rgba(70,26,20,.42)"; c.beginPath(); c.ellipse(mpx, mpy, 22 + (mc % 3) * 15, 6 + (mc % 2) * 3, ma, 0, 6.283); c.fill();
      }
      c.restore();
    }
    drawRocketAt(c, cx, cy, s, t);
  }
  function drawWorldFlight() {
    if (!sim) return;
    var s = sim.summary(), c = ctx, w = W, h = H;
    c.setTransform(DPR, 0, 0, DPR, 0, 0);
    var cineOn = launchCine.active && !s.inBodySOI && s.alt < 9000;
    var cx = w * 0.5, cy = h * 0.56;
    c.save();
    if (cineOn) {
      var k = easeOutCubic(clamp(launchCine.t / 1.7, 0, 1));
      var z = lerp(1.32, 1, k);
      var sh = (1 - k) * 4.5;
      c.translate(cx + (Math.sin(time * 71) + Math.sin(time * 43)) * sh * 0.5, cy + Math.sin(time * 67 + 1) * sh * 0.55);
      c.scale(z, z); c.translate(-cx, -cy);
    }
    if (!s.inBodySOI) drawVerdant(c, w, h, s, time);
    else if (s.body === "cinder") drawCinder(c, w, h, s, time);
    else drawBodyScene(c, w, h, s, time, D.BODY[s.body] || D.BODY.verdant);
    if (cineOn) {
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
  function mapSpan() {
    if (state.mapZoom === 1) return 130000000;
    if (sim.body === "scoria") return 900000;
    if (sim.body === "tessaly") return 2800000;
    if (sim.body === "halcyon") return 36000000;
    if (sim.body === "ember") return 12500000;
    return 4600000;
  }
  /* 2D info panel drawn over the 3D orbit map. */
  function drawMapInfo(sim, s) {
    if (!sim) return;
    var c = ctx, w = W, h = H, tM = sim.missionTime, sys = state.mapZoom === 1, node = sim.node;
    c.setTransform(DPR, 0, 0, DPR, 0, 0);
    var el = sim.elements(sim.body), bb2 = D.BODY[sim.body] || D.BODY.verdant;
    var panelX = 16, panelY = w < 760 ? 88 : h - 222, pw = Math.min(330, w - 32);
    c.fillStyle = "rgba(8,14,30,.86)"; roundRect(c, panelX, panelY, pw, 132, 12); c.fill(); c.strokeStyle = "rgba(130,160,220,.25)"; c.lineWidth = 1; c.stroke();
    c.textAlign = "left"; c.fillStyle = "#5fe3f0"; c.font = "800 10px ui-monospace,monospace"; c.fillText("ORBIT MAP 3D · Z zoom · N node · M return", panelX + 12, panelY + 17);
    c.fillStyle = "#eaf2ff"; c.font = "700 12px ui-monospace,monospace";
    var curB = sim.body === "verdant" ? "VERDANT" : bb2.name.toUpperCase();
    var viewName = sys ? "SYSTEM VIEW · SOLACE" : (sim.body === "verdant" ? "MOON VIEW" : "LOCAL VIEW · " + bb2.name.toUpperCase());
    c.fillText("BODY   " + curB + " · " + viewName, panelX + 12, panelY + 36);
    c.fillText("ALT    " + fmtDist(s.inBodySOI ? s.relAlt : s.alt) + "   V " + fmtSpeed(s.inBodySOI ? s.relSpeed : s.speed), panelX + 12, panelY + 53);
    c.fillText("APO    " + (el.escape ? "ESCAPE" : (el.apo > 1000 ? fmtDist(el.apo) : "—")) + "   PE " + (el.pe > 0 ? fmtDist(el.pe) : "—"), panelX + 12, panelY + 70);
    c.fillText("PERIOD " + (isFinite(el.period) ? fmtTime(el.period).replace("T+ ", "") : "—") + "   INC " + (el.incDeg || 0).toFixed(1) + "°   WARP " + s.warp + "×", panelX + 12, panelY + 87);
    if (sys) {
      var ed = D.bodyPos("ember", tM), hd2 = D.bodyPos("halcyon", tM);
      c.font = "700 11px ui-monospace,monospace"; c.fillStyle = "rgba(190,210,240,.85)";
      c.fillText("VERDANT→EMBER " + fmtDist(Math.hypot(ed.x, ed.y, ed.z || 0)) + " · →HALCYON " + fmtDist(Math.hypot(hd2.x, hd2.y, hd2.z || 0)), panelX + 12, panelY + 104);
    } else if (node) c.fillText("NODE   dv " + Math.round(sim.nodeDv()) + " m/s · PRO " + Math.round(node.dvPro) + " · RAD " + Math.round(node.dvRad) + " · NOR " + Math.round(node.dvNor || 0), panelX + 12, panelY + 106);
    else { c.fillStyle = "rgba(180,200,235,.6)"; c.fillText("NODE   none · press N to add a burn", panelX + 12, panelY + 106); }
    if (sim.rov) { c.fillStyle = "rgba(190,210,240,.85)"; c.font = "700 11px ui-monospace,monospace"; c.fillText("ROVER  " + Math.abs(sim.rov.rv).toFixed(1) + " m/s · " + Math.round(sim.rov.odo || 0) + " m on " + bodyName(sim.rov.body).toUpperCase(), panelX + 12, panelY + 122); }
    c.textAlign = "left";
  }
  function drawMap() {
    if (!sim) return;
    var c = ctx, w = W, h = H, s = sim.summary(), t = time, sys = state.mapZoom === 1;
    var tM = sim.missionTime;
    c.setTransform(DPR, 0, 0, DPR, 0, 0);
    var bg = c.createLinearGradient(0, 0, 0, h); bg.addColorStop(0, "#040714"); bg.addColorStop(0.6, "#0a1026"); bg.addColorStop(1, "#0d1430");
    c.fillStyle = bg; c.fillRect(0, 0, w, h);
    drawStars(c, w, h, 0.9, t);
    var mcx = w * 0.5, mcy = h * 0.5, mapR = Math.min(w, h) * 0.4, span = mapSpan(), scale = mapR / span;
    /* world point -> map point. Local view is Verdant-relative; system view is centred on Solace. */
    function wp(x, y, tt) {
      if (sys) { var vp = D.systemPos("verdant", tt == null ? tM : tt); return { x: vp.x + x, y: vp.y + y }; }
      return { x: x, y: y };
    }
    function sx(x) { return mcx + x * scale; } function sy(y) { return mcy - y * scale; }
    c.strokeStyle = "rgba(120,160,230,.10)"; c.lineWidth = 1;
    for (var gr = 1; gr <= 4; gr++) { c.beginPath(); c.arc(mcx, mcy, mapR * gr / 4, 0, 6.283); c.stroke(); }
    c.beginPath(); c.moveTo(mcx - mapR * 1.08, mcy); c.lineTo(mcx + mapR * 1.08, mcy); c.moveTo(mcx, mcy - mapR * 1.08); c.lineTo(mcx, mcy + mapR * 1.08); c.stroke();
    function bodyMapPos(b, tt) { return sys ? D.systemPos(b.id, tt) : D.bodyPos(b.id, tt); }
    if (sys) {
      /* the star at the centre and the lanes of the planets around it */
      var sgr = c.createRadialGradient(mcx, mcy, 4, mcx, mcy, 62); sgr.addColorStop(0, "rgba(255,244,200,.95)"); sgr.addColorStop(0.3, "rgba(255,210,120,.55)"); sgr.addColorStop(1, "rgba(255,190,90,0)");
      c.fillStyle = sgr; c.beginPath(); c.arc(mcx, mcy, 62, 0, 6.283); c.fill();
      c.fillStyle = "#ffe6a8"; c.beginPath(); c.arc(mcx, mcy, 11, 0, 6.283); c.fill();
      c.fillStyle = "rgba(255,226,160,.9)"; c.font = "700 10px ui-monospace,monospace"; c.textAlign = "center"; c.fillText("SOLACE", mcx, mcy + 26);
      D.BODIES.forEach(function (b) {
        if (b.parent !== "solace") return;
        c.strokeStyle = "rgba(255,180,84,.16)"; c.setLineDash([5, 7]); c.lineWidth = 1.2;
        c.beginPath(); c.arc(mcx, mcy, b.orbit * scale, 0, 6.283); c.stroke(); c.setLineDash([]);
      });
    } else {
      D.BODIES.forEach(function (b) {
        if (!b.parent || b.star) return;
        var par = D.BODY[b.parent];
        if (b.parent === "solace" || b.parent === "verdant") return;
        /* moon lanes around their planet when the lane is big enough to read */
        if (b.orbit * scale > 10) {
          var pp = bodyMapPos(par, tM), ppx = sx(pp.x), ppy = sy(pp.y);
          c.strokeStyle = "rgba(255,180,84,.2)"; c.setLineDash([3, 5]); c.lineWidth = 1;
          c.beginPath(); c.arc(ppx, ppy, b.orbit * scale, 0, 6.283); c.stroke(); c.setLineDash([]);
        }
      });
    }
    /* station orbit (150 km) around Verdant */
    var vpos = wp(0, 0, tM), vsx = sx(vpos.x), vsy = sy(vpos.y);
    if (!sys && D.CONST.STATION_R < span * 0.9) {
      c.strokeStyle = "rgba(95,227,240,.25)"; c.setLineDash([2, 5]); c.beginPath(); c.arc(vsx, vsy, D.CONST.STATION_R * scale, 0, 6.283); c.stroke(); c.setLineDash([]);
    }
    /* Verdant */
    var vr = Math.max(4, Math.min(sys ? 9 : 18, D.BODY.verdant.radius * scale));
    if (vr > 5) { var glow = c.createRadialGradient(vsx, vsy, vr * 0.8, vsx, vsy, vr * 2.2); glow.addColorStop(0, "rgba(95,200,255,.35)"); glow.addColorStop(1, "rgba(95,200,255,0)"); c.fillStyle = glow; c.beginPath(); c.arc(vsx, vsy, vr * 2.2, 0, 6.283); c.fill(); }
    var vg = c.createRadialGradient(vsx - vr * 0.35, vsy - vr * 0.35, 1, vsx, vsy, vr); vg.addColorStop(0, "#bff4ff"); vg.addColorStop(0.4, "#3f9ed0"); vg.addColorStop(1, "#0e2c5c");
    c.fillStyle = vg; c.beginPath(); c.arc(vsx, vsy, vr, 0, 6.283); c.fill();
    c.fillStyle = "rgba(240,246,255,.85)"; c.font = "700 10px ui-monospace,monospace";
    if (sys) { c.textAlign = "right"; c.fillText("VERDANT", vsx - vr - 8, vsy + 3); c.textAlign = "center"; }
    else c.fillText("VERDANT", vsx, vsy + vr + 13);
    /* other bodies, planets first so their moons sit on top */
    var order = D.BODIES.filter(function (b) { return b.parent && !b.star && b.id !== "verdant"; }).sort(function (a, b2) { return (D.bodyById(b2.parent).star ? 0 : 1) - (D.bodyById(a.parent).star ? 0 : 1); });
    order.forEach(function (bb) {
      var bp = bodyMapPos(bb, tM);
      var bx = sx(bp.x), by = sy(bp.y);
      if (bx < -20 || bx > w + 20 || by < -20 || by > h + 20) return;
      var parentB = D.bodyById(bb.parent);
      var isMoonOfMoon = parentB && parentB.parent && !parentB.star;
      var br = Math.max(sys ? 3.5 : (isMoonOfMoon ? 3 : 4), Math.min(sys ? 8 : 14, bb.radius * scale));
      if (sim.body === bb.id) { c.strokeStyle = "rgba(180,200,255,.22)"; c.setLineDash([3, 5]); c.beginPath(); c.arc(bx, by, Math.max(8, bb.soi * scale), 0, 6.283); c.stroke(); c.setLineDash([]); }
      c.fillStyle = bb.col; c.beginPath(); c.arc(bx, by, br, 0, 6.283); c.fill();
      c.fillStyle = bb.col2; c.beginPath(); c.arc(bx - br * 0.3, by - br * 0.2, br * 0.3, 0, 6.283); c.fill();
      if (bb.ring) { c.strokeStyle = "rgba(255,235,190,.55)"; c.lineWidth = 2; c.beginPath(); c.ellipse(bx, by, br * 2, br * 0.6, -0.4, 0, 6.283); c.stroke(); }
      var showLabel = sim.body === bb.id || (sys ? !parentB.parent || parentB.star : (!isMoonOfMoon || bb.orbit * scale > 22));
      if (showLabel) {
        c.fillStyle = sim.body === bb.id ? "#5fe3f0" : "rgba(240,246,255,.78)"; c.font = "700 " + (isMoonOfMoon ? 9 : 10) + "px ui-monospace,monospace";
        if (sys && !isMoonOfMoon) { c.textAlign = "left"; c.fillText(bb.name.toUpperCase(), bx + br + 7, by + 3); c.textAlign = "center"; }
        else {
          c.fillText(bb.name.toUpperCase(), bx, by - br - 6);
          if (sim.visited[bb.id]) { c.fillStyle = "#9fe6b8"; c.font = "700 9px ui-monospace,monospace"; c.fillText("✓ visited", bx, by + br + 13); }
        }
      }
    });
    /* station marker (local view only: 150 km is too small for the system view) */
    if (!sys && D.CONST.STATION_R <= span * 1.02) {
      var sp0 = sim.stationPosition(tM), spw = wp(sp0.x, sp0.y, tM), stx = sx(spw.x), sty = sy(spw.y);
      c.save(); c.translate(stx, sty); c.rotate(Math.PI / 4); c.fillStyle = "#5fe3f0"; c.fillRect(-4, -4, 8, 8); c.restore();
      c.fillStyle = "#5fe3f0"; c.font = "700 9px ui-monospace,monospace"; c.textAlign = "left"; c.fillText("STATION", stx + 9, sty + 3); c.textAlign = "center";
    }
    /* predicted path (mapped into the current view, following Verdant in the system view) */
    var node = sim.node;
    var basePts = sim.predictPoints(node, node ? 460 : 560, 26);
    function strokePts(pts, col, dash, width) {
      if (!pts.length) return;
      c.strokeStyle = col; c.lineWidth = width || 2; c.setLineDash(dash || []); c.beginPath();
      for (var i = 0; i < pts.length; i++) { var mp = wp(pts[i].x, pts[i].y, pts[i].t), px = sx(mp.x), py = sy(mp.y); if (i === 0) c.moveTo(px, py); else c.lineTo(px, py); }
      c.stroke(); c.setLineDash([]);
    }
    if (node) {
      var split = basePts.length, best = 1e9;
      for (var k = 0; k < basePts.length; k++) { var dd = Math.abs(basePts[k].t - node.t); if (dd < best) { best = dd; split = k + 1; } }
      strokePts(basePts.slice(0, split), "rgba(255,255,255,.35)", [3, 5], 1.5);
      strokePts(basePts.slice(split), "rgba(95,227,240,.9)", [], 2.2);
    } else strokePts(basePts, "rgba(95,227,240,.85)", [], 2);
    /* AP / PE markers */
    var el = sim.elements(sim.body), bb2 = D.BODY[sim.body] || D.BODY.verdant;
    var bp3 = bodyMapPos(bb2, tM), cX = sx(bp3.x), cY = sy(bp3.y);
    if (!el.escape && isFinite(el.apo) && !sys) {
      var peR = bb2.radius + el.pe, apoR = bb2.radius + el.apo;
      var ex = Math.cos(el.argPeri), ey = Math.sin(el.argPeri);
      function marker(x, y, label, col) {
        if (x < 10 || x > w - 10 || y < 10 || y > h - 10) return;
        c.fillStyle = col; c.beginPath(); c.moveTo(x, y - 5); c.lineTo(x + 5, y); c.lineTo(x, y + 5); c.lineTo(x - 5, y); c.closePath(); c.fill();
        c.font = "700 10px ui-monospace,monospace"; c.textAlign = "center"; c.fillStyle = col; c.fillText(label, x, y - 9); c.textAlign = "left";
      }
      if (el.apo > 0) marker(cX - ex * apoR * scale, cY + ey * apoR * scale, "APO " + fmtDist(el.apo), "#ffb454");
      if (el.pe > 0) marker(cX + ex * peR * scale, cY - ey * peR * scale, "PE " + fmtDist(el.pe), "#5fe3f0");
    }
    /* ship marker */
    var root = wp(sim.x, sim.y, tM), rmx = sx(root.x), rmy = sy(root.y);
    c.save(); c.translate(rmx, rmy);
    c.strokeStyle = "rgba(255,255,255,.4)"; c.lineWidth = 1.5; c.beginPath(); c.arc(0, 0, 12 + 2 * Math.sin(t * 4), 0, 6.283); c.stroke();
    c.rotate(sim.angle); c.fillStyle = "#fff"; c.beginPath(); c.moveTo(0, -8); c.lineTo(5, 6); c.lineTo(0, 3.5); c.lineTo(-5, 6); c.closePath(); c.fill(); c.restore();
    /* node marker */
    if (node) {
      var pn = sim.propagate(sim.missionTime, node.t, null, 20);
      if (pn.length) {
        var np = pn[pn.length - 1], npm = wp(np.x, np.y, node.t), nx2 = sx(npm.x), ny2 = sy(npm.y);
        c.strokeStyle = "#ffd166"; c.lineWidth = 2; c.beginPath(); c.arc(nx2, ny2, 7, 0, 6.283); c.moveTo(nx2 - 11, ny2); c.lineTo(nx2 + 11, ny2); c.moveTo(nx2, ny2 - 11); c.lineTo(nx2, ny2 + 11); c.stroke();
        c.fillStyle = "#ffd166"; c.font = "700 10px ui-monospace,monospace"; c.textAlign = "left"; c.fillText("NODE · " + Math.round(sim.nodeDv()) + " m/s · T" + Math.max(0, Math.round(node.t - sim.missionTime)) + "s", nx2 + 12, ny2 - 8);
      }
    }
    /* info panel */
    var panelX = 16, panelY = w < 760 ? 88 : h - 222, pw = Math.min(330, w - 32);
    c.fillStyle = "rgba(8,14,30,.86)"; roundRect(c, panelX, panelY, pw, 132, 12); c.fill(); c.strokeStyle = "rgba(130,160,220,.25)"; c.lineWidth = 1; c.stroke();
    c.textAlign = "left"; c.fillStyle = "#5fe3f0"; c.font = "800 10px ui-monospace,monospace"; c.fillText("ORBIT MAP · Z zoom · N node · M return", panelX + 12, panelY + 17);
    c.fillStyle = "#eaf2ff"; c.font = "700 12px ui-monospace,monospace";
    var curB = sim.body === "verdant" ? "VERDANT" : bb2.name.toUpperCase();
    var viewName = sys ? "SYSTEM VIEW · SOLACE" : (sim.body === "verdant" ? "MOON VIEW" : "LOCAL VIEW · " + bb2.name.toUpperCase());
    c.fillText("BODY   " + curB + " · " + viewName, panelX + 12, panelY + 36);
    c.fillText("ALT    " + fmtDist(s.inBodySOI ? s.relAlt : s.alt) + "   V " + fmtSpeed(s.inBodySOI ? s.relSpeed : s.speed), panelX + 12, panelY + 53);
    c.fillText("APO    " + (el.escape ? "ESCAPE" : (el.apo > 1000 ? fmtDist(el.apo) : "—")) + "   PE " + (el.pe > 0 ? fmtDist(el.pe) : "—"), panelX + 12, panelY + 70);
    c.fillText("PERIOD " + (isFinite(el.period) ? fmtTime(el.period).replace("T+ ", "") : "—") + "   WARP " + s.warp + "×", panelX + 12, panelY + 87);
    if (sys) {
      var ed = D.bodyPos("ember", tM), hd2 = D.bodyPos("halcyon", tM);
      c.font = "700 11px ui-monospace,monospace"; c.fillStyle = "rgba(190,210,240,.85)";
      c.fillText("VERDANT→EMBER " + fmtDist(Math.hypot(ed.x, ed.y)) + " · →HALCYON " + fmtDist(Math.hypot(hd2.x, hd2.y)), panelX + 12, panelY + 104);
    } else if (node) c.fillText("NODE   dv " + Math.round(sim.nodeDv()) + " m/s · PRO " + Math.round(node.dvPro) + " · RAD " + Math.round(node.dvRad), panelX + 12, panelY + 106);
    else { c.fillStyle = "rgba(180,200,235,.6)"; c.fillText("NODE   none · press N to add a burn", panelX + 12, panelY + 106); }
    if (sim.rov) { c.fillStyle = "rgba(190,210,240,.85)"; c.font = "700 11px ui-monospace,monospace"; c.fillText("ROVER  " + Math.abs(sim.rov.rv).toFixed(1) + " m/s · " + Math.round(sim.rov.odo || 0) + " m on " + bodyName(sim.rov.body).toUpperCase(), panelX + 12, panelY + 122); }
    c.textAlign = "right"; c.fillStyle = "rgba(180,200,235,.6)"; c.font = "600 10px ui-monospace,monospace";
    c.fillText((sys ? "System span: " : "Scale: 1 grid ring = ") + fmtDist(sys ? span : span / 4), w - 16, h - 148);
    c.textAlign = "left";
  }
  /* ============================================================ PROGRAM UPGRADE: screens, input, init, quicksave ============================================================ */
  function enterTitle() {
    state.screen = "title"; state.overlay = null; state.mapView = false; sim = null; particles = []; state.iva = false; state.currentVessel = 0;
    careerIntro = null; launchCine.active = false; setCineHud(false);
    hideOverlays(); hide("vab"); hide("hud"); show("title");
    setBodyMode("title"); refreshTitle(); A.setThrust(0, false); A.setScene("title"); renderTutorialBox();
  }
  function enterVAB() {
    state.screen = "vab"; state.overlay = null; state.mapView = false; sim = null; state.iva = false; state.currentVessel = 0;
    launchCine.active = false; setCineHud(false); vabBump = 0.3;
    hideOverlays(); hide("title"); hide("hud"); show("vab");
    var vs = $("vab"); if (vs) { vs.classList.remove("enter"); void vs.offsetWidth; vs.classList.add("enter"); }
    setBodyMode("vab"); buildPalette(); refreshVAB(); renderTutorialBox(); A.setThrust(0, false); A.setScene("vab");
    setTimeout(resize, 0);
  }
  function backToVab() {
    removeCurrentVessel();
    if (isCareer() && state.funds < C.MIN_FUNDS) {
      state.funds = C.MIN_FUNDS;
      toast("Agency grant: funds topped up to " + fmtNum(C.MIN_FUNDS) + ".", "good");
    }
    sim = null; particles = []; state.overlay = null; state.mapView = false; state.resultType = null; state.iva = false;
    launchCine.active = false; setCineHud(false);
    hideOverlays(); hide("hud"); show("vab");
    state.screen = "vab"; setBodyMode("vab"); vabBump = 0.25; buildPalette(); refreshVAB(); renderTutorialBox(); A.setThrust(0, false); A.setScene("vab");
    saveGame(); resize();
  }
  function quicksaveNow() {
    if (!sim) return false;
    try {
      var data = { run: serializeRun(), design: D.cloneDesign(state.design), sim: JSON.parse(JSON.stringify(sim)), vesselId: state.currentVessel, savedAt: Date.now() };
      localStorage.setItem("arcade.starlift.quicksave", JSON.stringify(data));
      toast("Quick saved.", "good"); A.sfx("click"); return true;
    } catch (e) { toast("Quick save failed.", "warn"); return false; }
  }
  function quickloadNow() {
    try {
      var raw = localStorage.getItem("arcade.starlift.quicksave"); if (!raw) { toast("No quick save yet. Press F5 in flight.", "warn"); return false; }
      var data = JSON.parse(raw); if (!data || !data.run || !data.sim) return false;
      applySave(data.run);
      state.design = D.cloneDesign(data.design || data.run.design);
      sim = new P.SLSim(state.design);
      Object.assign(sim, data.sim);
      fixSim(sim);
      state.currentVessel = data.vesselId || 0;
      if (state.currentVessel && !state.vessels.some(function (v) { return v.id === state.currentVessel; })) state.vessels.push({ id: state.currentVessel, name: (($("vabRocketName") && $("vabRocketName").textContent) || "Kestrel") + " #" + state.currentVessel, design: D.cloneDesign(state.design), state: JSON.parse(JSON.stringify(sim)), status: "In flight" });
      particles = []; milestones = {}; flagT = 0; state.mapView = false; state.overlay = null; state.resultType = null;
      launchCine = { t: 0, dur: 0.01, active: false, skipped: true };
      state.screen = "flight"; state.flightScene = "space"; setBodyMode("flight");
      hideOverlays(); hide("vab"); hide("title"); show("hud"); resize(); updateTouchUI(); setCineHud(false);
      A.setScene("space"); refreshHUD(); toast("Quick loaded.", "good"); A.sfx("chime"); return true;
    } catch (e) { return false; }
  }
  function closeOverlaySmart() {
    if (!state.overlay) return;
    if (state.overlay === "results" || state.overlay === "victory" || state.overlay === "newgame") return;
    closeOverlay();
  }
  function onKeyDown(e) {
    var code = e.code;
    if (careerIntro) {
      if (code === "Space" || code === "Enter" || code === "Escape") { e.preventDefault(); skipCareerIntro(); }
      return;
    }
    if (state.overlay) {
      if (code === "Escape") { e.preventDefault(); closeOverlaySmart(); }
      return;
    }
    if (state.screen === "flight" && launchCine.active && (code === "Space" || code === "Enter")) { e.preventDefault(); skipLaunchCine(); return; }
    if (state.screen === "flight" || state.screen === "vab") {
      if (["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Tab"].indexOf(code) !== -1) e.preventDefault();
    }
    keys[code] = true;
    if (e.repeat) return;
    if (state.screen === "flight") {
      if (code === "Escape") { e.preventDefault(); openOverlay("pause"); return; }
      if (code === "KeyM") { toggleMap(); return; }
      if (code === "KeyC") { openOverlay("contracts"); return; }
      if (code === "KeyT") { toggleSas(); return; }
      if (code === "KeyY") { cycleSasMode(); return; }
      if (code === "KeyP") { chuteNow(); return; }
      if (code === "Space") { stageNow(); return; }
      if (code === "KeyZ") { setThrottle(1); return; }
      if (code === "KeyX") { setThrottle(0); return; }
      if (code === "Period" || code === "BracketRight") { warp(1); return; }
      if (code === "Comma" || code === "BracketLeft") { warp(-1); return; }
      if (code === "KeyV") { toggleEva(); return; }
      if (code === "KeyI") { toggleIva(); return; }
      if (code === "KeyH") { toggleRover(); return; }
      if (code === "KeyU") { openOverlay("tracking"); return; }
      if (code === "KeyF") { plantFlagNow(); return; }
      if (code === "KeyG") { runFlightExperiment("sample"); return; }
      if (code === "KeyR") { recoverFlight(); return; }
      if (code === "KeyN") { addNodeAt(); return; }
      if (code === "KeyB") { burnNodeNow(); return; }
      if (code === "KeyJ") { runFlightExperiment("crew"); return; }
      if (code === "KeyO") { openOverlay("science"); return; }
      if (code === "F5") { e.preventDefault(); quicksaveNow(); return; }
      if (code === "F9") { e.preventDefault(); quickloadNow(); return; }
      if (code === "KeyZ" ) return;
    } else if (state.screen === "vab") {
      if (code === "Escape") { e.preventDefault(); openOverlay("pause"); return; }
      if ((e.ctrlKey || e.metaKey) && code === "KeyZ") { e.preventDefault(); undoPart(); return; }
      if ((e.ctrlKey || e.metaKey) && (code === "KeyY" || (code === "KeyZ" && e.shiftKey))) { e.preventDefault(); redoPart(); return; }
    } else if (state.screen === "title") {
      if (code === "KeyN") { openNewGame(); return; }
    }
  }
  function bindClick(id, fn) {
    var el = $(id); if (!el) return;
    el.addEventListener("click", function (e) { A.init(); fn(e); });
  }
  function bindHold(id, on, off) {
    var el = $(id); if (!el) return;
    function down(e) { e.preventDefault(); A.init(); on(); }
    function up(e) { if (e) e.preventDefault(); off(); }
    el.addEventListener("pointerdown", down); el.addEventListener("pointerup", up); el.addEventListener("pointerleave", up); el.addEventListener("pointercancel", up);
  }
  function wireUI() {
    bindClick("titleNewBtn", openNewGame);
    bindClick("titleContinueBtn", continueGameWithIntro);
    bindClick("titleSandboxBtn", startSandboxWithIntro);
    bindClick("titleHowBtn", function () { openOverlay("how"); });
    bindClick("titleMute", function () { A.toggleMute(); });
    bindClick("titleTrainingBtn", function () { openOverlay("training"); });
    bindClick("titleSettingsBtn", function () { openOverlay("settings"); });
    bindClick("vabContractsBtn", function () { openOverlay("contracts"); });
    bindClick("vabTechBtn", function () { openOverlay("tech"); });
    bindClick("vabCrewBtn", function () { openOverlay("crew"); });
    bindClick("vabHowBtn", function () { openOverlay("how"); });
    bindClick("vabMute", function () { A.toggleMute(); });
    bindClick("vabTitleBtn", function () { saveGame(); enterTitle(); });
    bindClick("vabUndoBtn", undoPart);
    bindClick("vabRedoBtn", redoPart);
    bindClick("vabClearBtn", clearRocket);
    bindClick("vabStarterBtn", loadStarter);
    bindClick("vabSymBtn", cycleSymmetry);
    bindClick("vabSaveBtn", saveCraft);
    bindClick("vabLoadBtn", loadCraft);
    bindClick("vabLaunchBtn", launch);
    bindClick("vabSettingsBtn", function () { openOverlay("settings"); });
    bindClick("hudContractsBtn", function () { openOverlay("contracts"); });
    bindClick("hudTechBtn", function () { openOverlay("tech"); });
    bindClick("hudMapBtn", toggleMap);
    bindClick("hudMute", function () { A.toggleMute(); });
    bindClick("hudPauseBtn", function () { openOverlay("pause"); });
    bindClick("hudScienceBtn", function () { openOverlay("science"); });
    bindClick("hudTrackBtn", function () { openOverlay("tracking"); });
    bindClick("vabTrackBtn", function () { openOverlay("tracking"); });
    bindClick("trackingClose", closeOverlay);
    bindClick("trackingHangarBtn", leaveToHangarKeepVessels);
    bindClick("btnIva", toggleIva);
    bindClick("btnRover", toggleRover);
    bindClick("tfIva", toggleIva);
    bindClick("tfRover", toggleRover);
    bindClick("btnStage", stageNow);
    bindClick("btnSas", toggleSas);
    bindClick("btnChute", chuteNow);
    bindClick("btnAssist", toggleAssist);
    bindClick("btnWarpDown", function () { warp(-1); });
    bindClick("btnWarpUp", function () { warp(1); });
    bindClick("btnEva", toggleEva);
    bindClick("btnFlag", plantFlagNow);
    bindClick("btnSample", function () { runFlightExperiment("sample"); });
    bindClick("btnRecover", recoverFlight);
    bindClick("btnScience", function () { openOverlay("science"); });
    bindClick("mapZoomBtn", toggleMapZoom);
    bindClick("mapNodeBtn", function () { addNodeAt(); });
    bindClick("mapProMinus", function () { adjustNode("pro", -25); });
    bindClick("mapProPlus", function () { adjustNode("pro", 25); });
    bindClick("mapRadMinus", function () { adjustNode("rad", -25); });
    bindClick("mapRadPlus", function () { adjustNode("rad", 25); });
    bindClick("mapNorMinus", function () { adjustNode("nor", -25); });
    bindClick("mapNorPlus", function () { adjustNode("nor", 25); });
    bindClick("mapWarpBtn", warpToNode);
    bindClick("mapBurnBtn", burnNodeNow);
    bindClick("mapCloseBtn", function () { if (state.mapView) toggleMap(); });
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
    bindClick("newgameClose", closeOverlay);
    bindClick("techClose", closeOverlay);
    bindClick("crewClose", closeOverlay);
    bindClick("crewHireBtn", hireCrew);
    bindClick("scienceClose", closeOverlay);
    bindClick("settingsClose", closeOverlay);
    bindClick("trainingClose", closeOverlay);
    bindClick("setMute", function () { A.toggleMute(); renderSettings(); });
    bindClick("setQuality", function () { state.settings.particles = state.settings.particles === false; renderSettings(); saveGame(); });
    var sens = $("setSens");
    if (sens) sens.addEventListener("input", function () { state.settings.sens = Number(sens.value) / 10; saveGame(); });
    var ccEl = $("cineCard"); if (ccEl) ccEl.addEventListener("click", function () { if (hideCineCard()) A.sfx("click"); });
    window.addEventListener("keydown", function (e) {
      if (!hideCineCard()) return;
      e.preventDefault(); e.stopImmediatePropagation(); A.sfx("click");
    }, true);
    bindHold("tfLeft", function () { touch.left = true; }, function () { touch.left = false; });
    bindHold("tfRight", function () { touch.right = true; }, function () { touch.right = false; });
    bindClick("tfStage", stageNow);
    bindClick("tfSas", toggleSas);
    bindClick("tfChute", chuteNow);
    bindClick("tfMap", toggleMap);
    bindClick("tfEva", toggleEva);
    bindClick("tfSci", function () { openOverlay("science"); });
    bindClick("tfUp", function () { if (sim) setThrottle(sim.throttle + 0.1); });
    bindClick("tfDown", function () { if (sim) setThrottle(sim.throttle - 0.1); });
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
  /* ====== UPGRADE-INSERT ====== */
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
    s.active = true; s.airborne = true; s.x = 0; s.y = C.R + alt; s.z = 0; s.vx = Math.sqrt(C.MU / (C.R + alt)); s.vy = 0; s.vz = 0;
    s.q = [0, 0, 0, 1]; s.wx = 0; s.wy = 0; s.wz = 0; s.body = "verdant"; s.landDir = { x: 0, y: 1, z: 0 }; s.landAngle = 0;
    s.angle = 0; s.omega = 0; s.throttle = 0; s.sasOn = true; s.warp = 1; s.chuteDeployed = false; s.chuteOpen = 0;
    s.landed = false; s.crashed = false; s.result = null; s.landedOn = null; s.flagPlanted = false; s.landingAssist = false;
    s.rov = null; s.ablator = s.ablatorMax || 0;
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
    var mp = D.bodyPos("cinder", s.missionTime), mv = D.bodyVel("cinder", s.missionTime);
    var rl = Math.sqrt(mp.x * mp.x + mp.y * mp.y) || 1, rx = mp.x / rl, ry = mp.y / rl;
    s.active = true; s.airborne = true; s.landed = false; s.crashed = false; s.result = null; s.landedOn = null; s.flagPlanted = false;
    s.chuteDeployed = false; s.chuteOpen = 0; s.throttle = 0; s.sasOn = true; s.warp = 1; s.orbitHold = 0; s.events = []; s.inCinderSOI = true; s.body = "cinder";
    s.rov = null; s.ablator = s.ablatorMax || 0;
    s.maxAlt = Math.max(s.maxAlt, alt + C.MOON_R); s.x = mp.x + rx * (C.MOON_R + alt); s.y = mp.y + ry * (C.MOON_R + alt); s.z = mp.z || 0;
    s.angle = 0; s.omega = 0; s.q = [0, 0, 0, 1]; s.wx = 0; s.wy = 0; s.wz = 0; s.landDir = { x: rx, y: ry, z: 0 }; s.landAngle = Math.atan2(rx, ry);
    var vc = Math.sqrt(C.MOON_MU / (C.MOON_R + alt));
    if (alt > 5000) { s.vx = mv.x - ry * vc; s.vy = mv.y + rx * vc; s.vz = mv.z || 0; s.landingAssist = false; }
    else { s.vx = mv.x - rx * 2; s.vy = mv.y - ry * 2; s.vz = mv.z || 0; s.landingAssist = true; }
    particles = [];
    launchCine.active = false; setCineHud(false); flagT = 0; milestones = {};
    state.mapView = false; state.overlay = null; hideOverlays(); state.flightScene = "space"; A.setScene("space"); refreshHUD();
    return s.summary();
  }
  function landOnCinder() {
    var s = ensureFlightForDebug();
    var mp = D.bodyPos("cinder", s.missionTime), mv = D.bodyVel("cinder", s.missionTime);
    var rl = Math.sqrt(mp.x * mp.x + mp.y * mp.y) || 1, rx = mp.x / rl, ry = mp.y / rl;
    s.active = true; s.airborne = true; s.landed = false; s.crashed = false; s.result = null; s.landedOn = null; s.flagPlanted = false;
    s.x = mp.x + rx * (C.MOON_R + 2.5); s.y = mp.y + ry * (C.MOON_R + 2.5); s.z = mp.z || 0; s.vx = mv.x - rx * 2; s.vy = mv.y - ry * 2; s.vz = mv.z || 0;
    s.angle = 0; s.omega = 0; s.q = [0, 0, 0, 1]; s.wx = 0; s.wy = 0; s.wz = 0; s.body = "cinder";
    s.landingAssist = true; s.throttle = 0; s.warp = 1; s.inCinderSOI = true; s.events = []; s.chuteDeployed = false; s.chuteOpen = 0; s.rov = null; s.ablator = s.ablatorMax || 0;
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

  /* ============================================================ PROGRAM UPGRADE: debug API extensions ============================================================ */
  (function () {
    var api = window.__starlift; if (!api) return;
    api.newCareer = newCareer; api.startScience = startScience; api.startSandbox = startSandbox; api.continueGame = continueGame;
    api.startGame = startRun; api.openNewGame = openNewGame; api.beginNew = beginNew;
    api.openOverlay = openOverlay; api.closeOverlay = closeOverlay;
    api.setFunds = function (n) { state.funds = Number(n) || 0; refreshVAB(); return state.funds; };
    api.setScience = function (n) { state.science = Number(n) || 0; if (state.overlay === "tech") renderTech(); refreshVAB(); return state.science; };
    api.addScience = function (n) { state.science += Number(n) || 0; if (state.overlay === "tech") renderTech(); return state.science; };
    api.setRep = function (n) { state.rep = Number(n) || 0; return state.rep; };
    api.buyTech = function (id) { var r = buyTech(id); return r.ok ? id : r.reason; };
    api.grantTech = function (id) { if (techById(id) && state.tech.indexOf(id) === -1) { state.tech.push(id); syncUnlocked(); buildPalette(); refreshVAB(); saveGame(); } return state.tech.slice(); };
    api.getTech = function () { return { tech: state.tech.slice(), unlocked: state.unlocked.slice(), science: state.science }; };
    api.acceptSide = acceptSide; api.abandonSide = abandonSide; api.hireCrew = hireCrew;
    api.getCrew = function () { return state.crew.map(function (c) { return { id: c.id, name: c.name, level: c.level, missions: c.missions }; }); };
    api.setSymmetry = function (n) { state.symmetry = [1, 2, 4, 6].indexOf(Number(n)) !== -1 ? Number(n) : 1; refreshVAB(); return state.symmetry; };
    api.cycleSymmetry = cycleSymmetry; api.saveCraft = saveCraft; api.loadCraft = loadCraft;
    api.storyInfo = function () {
      var sc = storyContract();
      var ep = epilogueContract();
      return { story: sc ? sc.id : null, completed: state.completed.slice(), sideActive: state.sideActive.slice(), sideDone: state.sideDone.slice(), epilogue: ep ? ep.id : null, epiDone: (state.epiDone || []).slice(), sideOffers: sideAvailable().map(function (c) { return c.id; }), milestones: Object.keys(state.milestones) };
    };
    api.scienceList = function () {
      if (!sim) return [];
      var ctx = sim.scienceContext();
      return {
        ctx: { body: ctx.bodyId, biome: ctx.biome, situation: ctx.situation, alt: ctx.alt, landed: ctx.landed },
        data: sim.scienceData.map(function (d) { return { id: d.id, name: d.name, body: d.body, biome: d.biome, situation: d.situation, value: d.value }; }),
        available: D.EXPERIMENTS.map(function (e) { var a = sim.expAvailable(e.id); return { id: e.id, ok: a.ok, value: a.value || 0, reason: a.reason || "" }; }),
        hasAntenna: sim.hasAntenna
      };
    };
    api.runExperiment = function (id) { var r = runFlightExperiment(id); return r; };
    api.transmitScience = function (i) { return transmitScienceAt(i); };
    api.toggleEva = toggleEva;
    api.startEva = function () { if (!sim) return false; var r = sim.startEva(); refreshHUD(); return r; };
    api.boardEva = function (force) { if (!sim || !sim.eva) return false; var r = sim.boardEva(force !== false); refreshHUD(); return r; };
    api.plantFlag = plantFlagNow;
    api.recover = recoverFlight;
    api.landed = function () { return !!(sim && sim.landed); };
    api.addNode = addNodeAt;
    api.setNodeDv = function (pro, rad, nor) {
      if (!sim) return false;
      if (!sim.node) addNodeAt(sim.missionTime + 10);
      if (!sim.node) return false;
      sim.setNode(sim.node.t, Number(pro) || 0, Number(rad) || 0, Number(nor) || 0); refreshHUD(); return true;
    };
    api.nodeInfo = function () { return sim && sim.node ? { t: sim.node.t, dvPro: sim.node.dvPro, dvRad: sim.node.dvRad, dvNor: sim.node.dvNor || 0, dv: sim.nodeDv(), in: sim.node.t - sim.missionTime } : null; };
    api.cycleSasMode = cycleSasMode;
    api.warpToNode = warpToNode; api.burnNode = burnNodeNow;
    api.quicksave = quicksaveNow; api.quickload = quickloadNow;
    api.tick = function (sec) {
      if (!sim) return null;
      var want = sec == null ? 1 : (Number(sec) || 0);
      var n = Math.min(36000, Math.max(0, Math.round(want * 60)));
      for (var i = 0; i < n && sim && !state.overlay; i++) {
        updateFlight(1 / 60);
        if (sim && sim.landed && i > 2 && !state.overlay) { /* keep sitting until caller recovers */ }
      }
      if (sim) refreshHUD();
      return sim ? sim.summary() : null;
    };
    api.teleportToBody = function (bodyId, alt, circular, retro) {
      var b = D.BODY[bodyId]; if (!b) return null;
      var s = ensureFlightForDebug();
      s.teleportRelative(bodyId, alt == null ? 30000 : Number(alt), circular !== false, !!retro);
      s.events = []; particles = []; milestones = {}; state.overlay = null; state.mapView = false;
      launchCine.active = false; setCineHud(false); state.flightScene = bodyId === "verdant" && s.relAltitude() < 70000 ? "flight" : "space";
      A.setScene(state.flightScene); refreshHUD();
      return s.summary();
    };
    api.teleportToStation = function (offset, closing) {
      var s = ensureFlightForDebug();
      s.missionTime = Math.max(s.missionTime, 1);
      var a = D.CONST.STATION_ANGLE0 + D.CONST.STATION_OMEGA * s.missionTime, v = D.CONST.STATION_R * D.CONST.STATION_OMEGA;
      var sp = s.stationPosition(s.missionTime), off = offset == null ? 25 : offset, cl = closing == null ? 0 : closing;
      s.x = sp.x + Math.cos(a) * off; s.y = sp.y + Math.sin(a) * off; s.z = 0;
      s.vx = -Math.sin(a) * v - Math.cos(a) * cl; s.vy = Math.cos(a) * v - Math.sin(a) * cl; s.vz = 0;
      s.q = [0, 0, 0, 1]; s.wx = 0; s.wy = 0; s.wz = 0;
      s.body = "verdant"; s.airborne = true; s.landed = false; s.crashed = false; s.docked = false; s.active = true; s.throttle = 0; s.warp = 1; s.events = []; s.rov = null;
      particles = []; state.overlay = null; state.mapView = false; launchCine.active = false; setCineHud(false);
      refreshHUD(); return s.summary();
    };
    api.landOn = function (bodyId, impact) {
      var b = D.BODY[bodyId]; if (!b || !b.landable) return null;
      var s = ensureFlightForDebug();
      s.teleportRelative(bodyId, 2.2, true);
      var bp = D.bodyPos(b, s.missionTime), bv = D.bodyVel(b, s.missionTime);
      s.x = bp.x; s.y = bp.y + b.radius + 2.2; s.z = bp.z || 0; s.vx = bv.x; s.vy = bv.y - (impact == null ? 2 : Number(impact)); s.vz = bv.z || 0;
      s.q = [0, 0, 0, 1]; s.wx = 0; s.wy = 0; s.wz = 0; s.landDir = { x: 0, y: 1, z: 0 }; s.landAngle = 0;
      s.landingAssist = false; s.airborne = true; s.landed = false; s.crashed = false; s.active = true; s.throttle = 0; s.warp = 1; s.events = []; s.rov = null; s.ablator = s.ablatorMax || 0;
      particles = []; state.overlay = null; state.mapView = false; launchCine.active = false; setCineHud(false); refreshHUD();
      return s.summary();
    };
    api.landOnCinder = function () { return api.landOn("cinder", 2); };
    api.landOnMoss = function () { return api.landOn("moss", 2); };
    api.landOnEmber = function () { return api.landOn("ember", 2); };
    api.landOnVerdant = function () { return api.landOn("verdant", 2); };
    api.render3d = function () { return window.SL3D ? window.SL3D.info() : null; };
    api.resetCamera = function () { if (window.SL3D) window.SL3D.resetCamera(); };
    api.orbitCamera = function (yaw, pitch, zoom) { return window.SL3D ? window.SL3D.orbit(yaw, pitch, zoom) : null; };
    api.completeActiveContract = function () {
      var s = ensureFlightForDebug();
      var c = storyContract(); if (!c) return null;
      completeContract(c); refreshHUD(); return c.id;
    };
    api.finishLanding = function () { return recoverFlight(); };
    api.toggleIva = toggleIva; api.toggleRover = toggleRover; api.switchVessel = switchVessel; api.leaveToHangar = leaveToHangarKeepVessels;
    api.vessels = function () { return state.vessels.map(function (v) { return { id: v.id, name: v.name, status: vesselStatus(v), docked: !!(v.state && v.state.docked), body: v.state ? v.state.body : null, landed: !!(v.state && v.state.landed), current: v.id === state.currentVessel }; }); };
    api.stationDocked = stationDockedCount;
    api.systemInfo = function () { var out = {}; D.BODIES.forEach(function (b) { out[b.id] = { parent: b.parent || null, pos: D.bodyPos(b.id, sim ? sim.missionTime : 0), star: D.systemPos(b.id, sim ? sim.missionTime : 0) }; }); return out; };
    api.deployRover = function () { if (!sim) return false; var r = sim.deployRover(); if (r) refreshHUD(); return r; };
    api.acceptSideContract = acceptSide;
    api.getState = function () {
      var st = D.designStats(state.design, state.unlocked, state.sandbox);
      return {
        screen: state.screen, overlay: state.overlay, mode: state.mode, slot: state.slot, funds: state.funds, science: state.science, rep: state.rep,
        tech: state.tech.slice(), unlocked: state.unlocked.slice(), completed: state.completed.slice(), sideActive: state.sideActive.slice(), sideDone: state.sideDone.slice(),
        milestones: Object.keys(state.milestones), crew: state.crew.map(function (c) { return { id: c.id, name: c.name, level: c.level, missions: c.missions }; }),
        sandbox: state.sandbox, design: D.cloneDesign(state.design), symmetry: state.symmetry, stats: state.stats, victory: state.victory, mapView: state.mapView, mapZoom: state.mapZoom,
        tutorial: state.tutorial ? state.tutorial.id : null, activeContract: storyContract() ? storyContract().id : null, designStats: st,
        flight: sim ? sim.summary() : null, orbit: sim ? sim.elements(sim.body) : null,
        stationRel: sim ? sim.stationRelative() : null, hasSave: !!state.hasSave,
        iva: !!state.iva, vessels: state.vessels.map(function (v) { return { id: v.id, name: v.name, status: vesselStatus(v), current: v.id === state.currentVessel }; }),
        currentVessel: state.currentVessel, stationDocked: stationDockedCount()
      };
    };
  })();

  /* ------------------------------------------------------------ main loop and init */
  function frame(t) {
    if (!lastT) lastT = t;
    var dt = Math.min(0.05, Math.max(0.001, (t - lastT) / 1000)); lastT = t; time += dt;
    if (careerIntro) {
      careerIntro.t += dt;
      if (careerIntro.t >= careerIntro.dur) endCareerIntro();
      if (careerIntro) { drawCareerIntro(time); requestAnimationFrame(frame); return; }
    }
    if (state.screen === "title") { if (window.SL3D) window.SL3D.setActive(false); drawTitleScene(time); }
    else if (state.screen === "vab") { if (window.SL3D) window.SL3D.setActive(false); drawVAB(time); }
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
