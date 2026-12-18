/* Unblocked Arcade — shared game kit for the games made for this site.
   Load this before the game's own scripts. It adds four things:
     1. Cookie saves. Every localStorage write is copied into cookies, and
        restored from cookies when localStorage is empty.
     2. A Settings panel (gear tab on the right edge): master volume, reduce
        motion, FPS readout, how-to-play, fullscreen and reset save.
     3. A master volume stage on Web Audio, so the volume slider works for
        every game that makes sound with AudioContext.
     4. A clean way for a game to ask for the settings (window.ArcadeKit).
   Plain ES5. No dependencies. */
(function () {
  "use strict";
  if (window.ArcadeKit) return;
  var W = window, D = document;
  var SETTINGS_KEY = "arcadeKit.settings";
  var COOKIE_AGE = 63072000;            /* two years, in seconds */
  var CHUNK = 3400, MAX_CHUNKS = 14;    /* one cookie holds about 4 KB */

  /* ------------------------------------------------------------ settings */
  function osCalm() {
    try { return !!(W.matchMedia && W.matchMedia("(prefers-reduced-motion: reduce)").matches); }
    catch (e) { return false; }
  }
  var settings = { vol: 100, calm: osCalm(), fps: false };
  var listeners = [];

  function loadSettings() {
    try {
      var raw = W.localStorage.getItem(SETTINGS_KEY);
      if (!raw) return;
      var p = JSON.parse(raw);
      if (!p || typeof p !== "object") return;
      if (typeof p.vol === "number" && isFinite(p.vol)) settings.vol = Math.max(0, Math.min(100, Math.round(p.vol)));
      if (typeof p.calm === "boolean") settings.calm = p.calm;
      if (typeof p.fps === "boolean") settings.fps = p.fps;
    } catch (e) {}
  }
  function saveSettings() {
    try { W.localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings)); } catch (e) {}
  }
  function notify() {
    var copy = { vol: settings.vol, calm: settings.calm, fps: settings.fps };
    for (var i = 0; i < listeners.length; i++) {
      try { listeners[i](copy); } catch (e) {}
    }
  }

  /* ------------------------------------------------------------ cookies */
  function ckRaw(name) {
    var c = D.cookie;
    if (!c) return null;
    var parts = c.split("; ");
    for (var i = 0; i < parts.length; i++) {
      var eq = parts[i].indexOf("=");
      if (eq > 0 && parts[i].slice(0, eq) === name) return parts[i].slice(eq + 1);
    }
    return null;
  }
  function ckDec(name) {
    var v = ckRaw(name);
    if (v == null) return null;
    try { return decodeURIComponent(v); } catch (e) { return v; }
  }
  function ckSet(name, value) {
    try { D.cookie = name + "=" + value + "; path=/; max-age=" + COOKIE_AGE + "; SameSite=Lax"; } catch (e) {}
  }
  function ckDel(name) {
    try { D.cookie = name + "=; path=/; max-age=0; SameSite=Lax"; } catch (e) {}
  }
  function ckBase(key) {
    var n = encodeURIComponent(key).replace(/[!'()*~]/g, function (c) {
      return "%" + c.charCodeAt(0).toString(16).toUpperCase();
    });
    return "ak.k." + n;
  }
  function ckDelKey(key) {
    var pre = ckBase(key) + ".";
    ckDel(ckBase(key) + ".n");
    var c = D.cookie;
    if (!c) return;
    var names = c.split("; "), drop = [];
    for (var i = 0; i < names.length; i++) {
      var eq = names[i].indexOf("=");
      if (eq > 0) {
        var nm = names[i].slice(0, eq);
        if (nm.indexOf(pre) === 0) drop.push(nm);
      }
    }
    for (var j = 0; j < drop.length; j++) ckDel(drop[j]);
  }

  var idxSet = {};                        /* keys copied to cookies */
  function saveIndex() {
    var keys = [];
    for (var k in idxSet) if (Object.prototype.hasOwnProperty.call(idxSet, k)) keys.push(k);
    if (!keys.length) { ckDel("ak.index"); return; }
    ckSet("ak.index", encodeURIComponent(keys.join("\n")));
  }
  function loadIndex() {
    idxSet = {};
    var raw = ckDec("ak.index");
    if (!raw) return;
    var parts = raw.split("\n");
    for (var i = 0; i < parts.length; i++) if (parts[i]) idxSet[parts[i]] = 1;
  }
  function addIndex(key) {
    if (idxSet[key]) return;
    idxSet[key] = 1;
    saveIndex();
  }
  function mirrorSet(key, val) {
    var enc;
    try { enc = encodeURIComponent(val); } catch (e) { return; }
    if (enc.length > CHUNK * MAX_CHUNKS) { ckDelKey(key); return; }
    var n = Math.max(1, Math.ceil(enc.length / CHUNK));
    var pre = ckBase(key);
    var oldN = parseInt(ckRaw(pre + ".n"), 10) || 0;
    for (var i = n; i < oldN; i++) ckDel(pre + "." + i);
    for (var j = 0; j < n; j++) ckSet(pre + "." + j, enc.slice(j * CHUNK, (j + 1) * CHUNK));
    ckSet(pre + ".n", String(n));
    addIndex(key);
  }
  function mirrorRemove(key) {
    ckDelKey(key);
    if (idxSet[key]) { delete idxSet[key]; saveIndex(); }
  }
  function clearAllMirror() {
    for (var k in idxSet) if (Object.prototype.hasOwnProperty.call(idxSet, k)) ckDelKey(k);
    idxSet = {};
    ckDel("ak.index");
    var c = D.cookie;
    if (!c) return;
    var names = c.split("; "), drop = [];
    for (var i = 0; i < names.length; i++) {
      var eq = names[i].indexOf("=");
      if (eq < 1) continue;
      var nm = names[i].slice(0, eq);
      if (nm.indexOf("ak.k.") === 0 || nm === "ak.index") drop.push(nm);
    }
    for (var j = 0; j < drop.length; j++) ckDel(drop[j]);
  }
  function restoreCookies(origGet, origSet) {
    var c = D.cookie;
    if (!c) return;
    var parts = c.split("; "), counts = {}, i;
    for (i = 0; i < parts.length; i++) {
      var eq = parts[i].indexOf("=");
      if (eq < 1) continue;
      var nm = parts[i].slice(0, eq);
      if (nm.indexOf("ak.k.") === 0 && /\.n$/.test(nm)) {
        counts[nm.slice(5, -2)] = parseInt(parts[i].slice(eq + 1), 10) || 0;
      }
    }
    for (var encKey in counts) {
      if (!Object.prototype.hasOwnProperty.call(counts, encKey)) continue;
      var n = counts[encKey], enc = "", ok = true;
      if (n < 1 || n > MAX_CHUNKS) continue;
      for (i = 0; i < n; i++) {
        var piece = ckRaw("ak.k." + encKey + "." + i);
        if (piece == null) { ok = false; break; }
        enc += piece;
      }
      if (!ok) continue;
      var key, val;
      try { key = decodeURIComponent(encKey); val = decodeURIComponent(enc); } catch (e) { continue; }
      try {
        if (origGet.call(W.localStorage, key) == null) origSet.call(W.localStorage, key, val);
        idxSet[key] = 1;
      } catch (e) {}
    }
  }

  /* ------------------------------------------------------------ storage hook */
  var origSet, origRemove, origClear;
  function isLocal(s) { try { return s === W.localStorage; } catch (e) { return false; } }
  function patchStorage() {
    var proto = W.Storage && W.Storage.prototype;
    if (!proto || proto.__arcadeKitPatched) return;
    origSet = proto.setItem; origRemove = proto.removeItem; origClear = proto.clear;
    if (typeof origSet !== "function") return;
    try {
      proto.setItem = function (k, v) {
        origSet.call(this, k, v);
        if (isLocal(this)) { try { mirrorSet(String(k), String(v)); } catch (e) {} }
      };
      proto.removeItem = function (k) {
        origRemove.call(this, k);
        if (isLocal(this)) { try { mirrorRemove(String(k)); } catch (e) {} }
      };
      proto.clear = function () {
        origClear.call(this);
        if (isLocal(this)) { try { clearAllMirror(); } catch (e) {} }
      };
      proto.__arcadeKitPatched = true;
    } catch (e) {}
  }

  /* ------------------------------------------------------------ master volume */
  var masters = [];
  function applyVolume() {
    var g = settings.vol / 100;
    for (var i = 0; i < masters.length; i++) {
      try { masters[i].gain.value = g; } catch (e) {}
    }
  }
  function patchAudio() {
    if (!W.AudioNode || !W.AudioNode.prototype) return;
    var proto = W.AudioNode.prototype;
    if (proto.__arcadeKitPatched) return;
    var orig = proto.connect;
    if (typeof orig !== "function") return;
    try {
      proto.connect = function (dest) {
        try {
          if (dest && this.context && dest === this.context.destination) {
            var ctx = this.context, master = ctx.__arcadeKitMaster;
            if (!master) {
              master = ctx.createGain();
              master.gain.value = settings.vol / 100;
              orig.call(master, ctx.destination);
              ctx.__arcadeKitMaster = master;
              masters.push(master);
            }
            var args = Array.prototype.slice.call(arguments);
            args[0] = master;
            return orig.apply(this, args);
          }
        } catch (e) {}
        return orig.apply(this, arguments);
      };
      proto.__arcadeKitPatched = true;
    } catch (e) {}
  }

  /* ------------------------------------------------------------ calm mode */
  function applyCalm() {
    try { D.documentElement.classList.toggle("ak-calm", settings.calm); } catch (e) {}
  }
  (function addCalmStyle() {
    try {
      var st = D.createElement("style");
      st.id = "arcadeKitCalm";
      st.textContent = "html.ak-calm *,html.ak-calm *::before,html.ak-calm *::after{animation:none!important;transition:none!important;scroll-behavior:auto!important}";
      (D.head || D.documentElement).appendChild(st);
    } catch (e) {}
  })();

  /* ------------------------------------------------------------ API */
  function setVolume(v) {
    v = Number(v);
    if (!isFinite(v)) return;
    settings.vol = Math.max(0, Math.min(100, Math.round(v)));
    applyVolume(); saveSettings(); syncUI(); notify();
  }
  function setCalm(on) {
    settings.calm = !!on;
    applyCalm(); saveSettings(); syncUI(); notify();
  }
  function setFps(on) {
    settings.fps = !!on;
    saveSettings(); syncUI(); notify();
  }
  function resetSave(noReload) {
    var keys = [];
    for (var k in idxSet) if (Object.prototype.hasOwnProperty.call(idxSet, k)) keys.push(k);
    for (var i = 0; i < keys.length; i++) {
      if (keys[i] === "ug.mute") continue;     /* keep the site-wide mute choice */
      try { if (origRemove) origRemove.call(W.localStorage, keys[i]); } catch (e) {}
    }
    clearAllMirror();
    if (!noReload) setTimeout(function () { try { W.location.reload(); } catch (e) {} }, 40);
  }
  var api = {
    version: 1,
    get settings() { return { vol: settings.vol, calm: settings.calm, fps: settings.fps }; },
    get volume() { return settings.vol; },
    get calm() { return settings.calm; },
    setVolume: setVolume,
    setCalm: setCalm,
    setFps: setFps,
    resetSave: resetSave,
    onChange: function (fn) {
      if (typeof fn !== "function") return function () {};
      listeners.push(fn);
      return function () { var i = listeners.indexOf(fn); if (i >= 0) listeners.splice(i, 1); };
    },
    openSettings: function () { openPanel(); }
  };
  W.ArcadeKit = api;

  /* ------------------------------------------------------------ UI */
  var host = null, root = null, veil = null, panelOpen = false;
  var elVol, elVolOut, elCalm, elFpsCb, elFps, elHelp, elReset, elFs, elX;
  var fpsRaf = 0, fpsFrames = 0, fpsLast = 0;
  var resetArmed = 0;

  function fpsTick(now) {
    if (!settings.fps) return;
    fpsFrames++;
    if (!fpsLast) fpsLast = now;
    if (now - fpsLast >= 500) {
      var v = Math.round(fpsFrames * 1000 / (now - fpsLast));
      if (elFps) elFps.textContent = v + " fps";
      fpsFrames = 0; fpsLast = now;
    }
    fpsRaf = W.requestAnimationFrame(fpsTick);
  }
  function syncUI() {
    if (!root) return;
    if (elVol) { elVol.value = String(settings.vol); elVolOut.textContent = settings.vol + "%"; }
    if (elCalm) elCalm.checked = settings.calm;
    if (elFpsCb) elFpsCb.checked = settings.fps;
    if (elFps) elFps.hidden = !settings.fps;
    if (settings.fps && !fpsRaf) { fpsFrames = 0; fpsLast = 0; fpsRaf = W.requestAnimationFrame(fpsTick); }
    if (!settings.fps && fpsRaf) { W.cancelAnimationFrame(fpsRaf); fpsRaf = 0; }
  }
  function isShown(el) {
    if (!el) return false;
    try {
      if (!el.getClientRects || !el.getClientRects().length) return false;
      var cs = W.getComputedStyle(el);
      return cs.visibility !== "hidden" && cs.display !== "none" && cs.pointerEvents !== "none";
    } catch (e) { return false; }
  }
  function closePanel() {
    if (!veil || !panelOpen) return;
    panelOpen = false;
    veil.hidden = true;
    if (host) { try { host.focus && host.focus({ preventScroll: true }); } catch (e) {} }
  }
  function syncHelp() {
    if (!elHelp) return;
    var sels = ["#howBtn", "#btnHow", "#pauseHowBtn", "#titleHowBtn", "#howOpen", "#howBtn2"];
    var found = false;
    for (var i = 0; i < sels.length; i++) {
      var el = D.querySelector(sels[i]);
      if (isShown(el)) { found = true; break; }
    }
    elHelp.hidden = !found;
  }
  function openPanel() {
    if (!root) return;
    resetArmed = 0;
    if (elReset) { elReset.classList.remove("arm"); elReset.textContent = "Reset saved progress"; }
    syncUI(); syncHelp();
    if (elFs) elFs.textContent = (D.fullscreenElement || D.webkitFullscreenElement) ? "Exit fullscreen" : "Fullscreen";
    veil.hidden = false;
    panelOpen = true;
    try { elX && elX.focus({ preventScroll: true }); } catch (e) {}
  }
  function onKeyCapture(e) {
    if (!panelOpen) return;
    if (e.key === "Escape" || e.key === "Esc") {
      e.preventDefault(); e.stopImmediatePropagation(); closePanel(); return;
    }
    var path = e.composedPath ? e.composedPath() : [];
    var inside = false;
    for (var i = 0; i < path.length; i++) if (path[i] === host) { inside = true; break; }
    if (!inside) { e.stopImmediatePropagation(); }
  }
  function openHelp() {
    var sels = ["#howBtn", "#btnHow", "#pauseHowBtn", "#titleHowBtn", "#howOpen", "#howBtn2"];
    for (var i = 0; i < sels.length; i++) {
      var el = D.querySelector(sels[i]);
      if (isShown(el)) {
        closePanel();
        setTimeout(function () { try { el.click(); } catch (e) {} }, 30);
        return;
      }
    }
  }
  function toggleFullscreen() {
    try {
      var de = D.documentElement;
      if (D.fullscreenElement || D.webkitFullscreenElement) {
        (D.exitFullscreen || D.webkitExitFullscreen).call(D);
      } else {
        var go = de.requestFullscreen || de.webkitRequestFullscreen;
        if (go) go.call(de);
      }
    } catch (e) {}
  }
  function initUI() {
    if (host) return;
    host = D.createElement("div");
    host.id = "arcade-kit";
    host.style.cssText = "position:fixed;inset:0;z-index:2147483000;pointer-events:none";
    root = host.attachShadow ? host.attachShadow({ mode: "open" }) : host;
    var css = [
      ":host{all:initial}",
      "*,*::before,*::after{box-sizing:border-box}",
      "[hidden]{display:none!important}",
      "#tab{position:fixed;right:0;top:50%;transform:translateY(-50%);width:30px;height:50px;pointer-events:auto;border-radius:11px 0 0 11px;border:1px solid rgba(255,255,255,.16);border-right:0;background:rgba(11,16,28,.72);color:#dbe6fa;font:16px/1 system-ui,sans-serif;cursor:pointer;z-index:2;display:flex;align-items:center;justify-content:center;padding:0;backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px);opacity:.72;transition:opacity .15s,width .15s}",
      "#tab:hover,#tab:focus-visible{opacity:1;width:36px;outline:none}",
      "#fps{position:fixed;right:42px;top:50%;transform:translateY(-50%);z-index:2;background:rgba(11,16,28,.72);color:#9fe8ff;font:700 11px/1 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;padding:6px 8px;border-radius:8px;border:1px solid rgba(255,255,255,.14);pointer-events:none;font-variant-numeric:tabular-nums}",
      "#veil{position:fixed;inset:0;z-index:3;background:rgba(3,6,12,.62);display:flex;align-items:center;justify-content:center;padding:16px;pointer-events:auto;backdrop-filter:blur(4px);-webkit-backdrop-filter:blur(4px)}",
      "#panel{width:min(370px,100%);max-height:88vh;overflow:auto;background:#0d1322;color:#e8eefc;border:1px solid rgba(255,255,255,.14);border-radius:16px;padding:16px 16px 12px;box-shadow:0 26px 70px rgba(0,0,0,.65);font:14px/1.4 system-ui,-apple-system,'Segoe UI',Roboto,sans-serif}",
      ".hd{display:flex;align-items:center;justify-content:space-between;margin-bottom:8px}",
      ".hd b{font-size:17px;letter-spacing:.01em}",
      "#x{width:32px;height:32px;border-radius:9px;border:1px solid rgba(255,255,255,.16);background:rgba(255,255,255,.05);color:#dfe8fb;font-size:14px;cursor:pointer}",
      ".row{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:10px 0;border-top:1px solid rgba(255,255,255,.07);font-weight:600;color:#cdd8ee;cursor:default}",
      "label.row{cursor:pointer}",
      ".ctl{display:flex;align-items:center;gap:8px}",
      "#vol{width:132px;accent-color:#22d3ee;cursor:pointer}",
      "#volOut{width:40px;text-align:right;font-variant-numeric:tabular-nums;color:#9fe8ff;font-weight:700;font-size:12px}",
      "input[type=checkbox]{width:18px;height:18px;accent-color:#22d3ee;cursor:pointer}",
      ".btns{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:10px}",
      ".btns button,#reset{padding:10px 12px;border-radius:10px;border:1px solid rgba(255,255,255,.16);background:rgba(255,255,255,.06);color:#e8eefc;font:600 13px system-ui,sans-serif;cursor:pointer}",
      ".btns button:hover{background:rgba(255,255,255,.11)}",
      "#reset{width:100%;margin-top:8px;color:#ffc9c9;border-color:rgba(255,120,120,.3);background:rgba(255,90,90,.08)}",
      "#reset.arm{background:rgba(255,90,90,.24);border-color:rgba(255,120,120,.55);color:#fff}",
      ".note{margin:10px 2px 0;color:#8d9ab5;font-size:11.5px;line-height:1.45;font-weight:400}"
    ].join("\n");
    var html = [
      "<style>", css, "</style>",
      "<button id='tab' type='button' title='Settings' aria-label='Open settings' aria-haspopup='dialog'>⚙</button>",
      "<div id='fps' hidden>60 fps</div>",
      "<div id='veil' hidden>",
      "<div id='panel' role='dialog' aria-modal='true' aria-label='Game settings'>",
      "<div class='hd'><b>Settings</b><button id='x' type='button' aria-label='Close settings'>✕</button></div>",
      "<div class='row'><label for='vol'>Master volume</label><div class='ctl'><input id='vol' type='range' min='0' max='100' step='5' value='100' aria-label='Master volume'><output id='volOut' for='vol'>100%</output></div></div>",
      "<label class='row'><span>Reduce motion</span><input id='calm' type='checkbox'></label>",
      "<label class='row'><span>Show FPS</span><input id='fpsCb' type='checkbox'></label>",
      "<div class='btns'><button id='help' type='button'>How to play</button><button id='fs' type='button'>Fullscreen</button></div>",
      "<button id='reset' type='button'>Reset saved progress</button>",
      "<p class='note'>Progress and settings save in cookies. Mouse, trackpad, keyboard and touch all work.</p>",
      "</div></div>"
    ].join("");
    root.innerHTML = html;
    elVol = root.getElementById("vol"); elVolOut = root.getElementById("volOut");
    elCalm = root.getElementById("calm"); elFpsCb = root.getElementById("fpsCb");
    elFps = root.getElementById("fps"); elHelp = root.getElementById("help");
    elReset = root.getElementById("reset"); elFs = root.getElementById("fs");
    elX = root.getElementById("x"); veil = root.getElementById("veil");

    root.getElementById("tab").addEventListener("click", openPanel);
    elX.addEventListener("click", closePanel);
    veil.addEventListener("click", function (e) { if (e.target === veil) closePanel(); });
    elVol.addEventListener("input", function () { setVolume(elVol.value); });
    elCalm.addEventListener("change", function () { setCalm(elCalm.checked); });
    elFpsCb.addEventListener("change", function () { setFps(elFpsCb.checked); });
    elHelp.addEventListener("click", openHelp);
    elFs.addEventListener("click", toggleFullscreen);
    elReset.addEventListener("click", function () {
      if (!resetArmed) {
        resetArmed = 1;
        elReset.classList.add("arm");
        elReset.textContent = "Click again to erase saves";
        return;
      }
      elReset.textContent = "Erasing…";
      resetSave(false);
    });

    /* Keep clicks and typing inside the panel away from the game. */
    var stop = ["pointerdown", "pointerup", "mousedown", "mouseup", "click", "dblclick",
      "touchstart", "touchend", "wheel", "contextmenu", "keydown", "keyup"];
    for (var i = 0; i < stop.length; i++) {
      host.addEventListener(stop[i], function (e) { e.stopPropagation(); }, false);
    }
    W.addEventListener("keydown", onKeyCapture, true);
    W.addEventListener("keyup", onKeyCapture, true);
    D.addEventListener("fullscreenchange", function () {
      if (elFs) elFs.textContent = D.fullscreenElement ? "Exit fullscreen" : "Fullscreen";
    });
    (D.body || D.documentElement).appendChild(host);
    syncUI();
  }

  /* ------------------------------------------------------------ boot */
  (function boot() {
    try {
      var proto = W.Storage && W.Storage.prototype;
      var g = proto && proto.getItem, s = proto && proto.setItem;
      loadIndex();
      if (g && s) {
        try { restoreCookies(g, s); } catch (e) {}
      }
    } catch (e) {}
    loadSettings();
    applyCalm();
    patchAudio();
    patchStorage();
    applyVolume();
    if (D.readyState === "loading") D.addEventListener("DOMContentLoaded", initUI);
    else initUI();
  })();
})();
