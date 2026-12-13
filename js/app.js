/* Unblocked Arcade — hub logic.
   Plain ES5 so it runs on old Chromebooks, old phones and desktop browsers.
   The game list lives in js/games-data.js (var GAMES). */
(function () {
  "use strict";

  var CHUNK = 12;                       /* cards added per batch */
  var FILL_GAP = 60;                    /* ms between background batches */
  var fillTimer = null;
  var fillPauseUntil = 0;
  var grid = document.getElementById("grid");
  var emptyEl = document.getElementById("empty");
  var chipsEl = document.getElementById("chips");
  var recentSection = document.getElementById("recentSection");
  var recentEl = document.getElementById("recent");
  var player = document.getElementById("player");
  var frame = document.getElementById("frame");
  var playerTitle = document.getElementById("playerTitle");
  var playerFps = document.getElementById("playerFps");
  var boostBtn = document.getElementById("boostBtn");
  var muteBtn = document.getElementById("muteBtn");
  var boostPref = readJSON("ug.boost", null);
  var boostOn = boostPref === true;
  var muted = readJSON("ug.mute", false) === true;
  var lowStreak = 0;
  var searchEl = document.getElementById("search");
  var moreBtn = document.getElementById("moreBtn");
  var moreWrap = document.getElementById("moreWrap");
  var resultCount = document.getElementById("resultCount");
  var searchClear = document.getElementById("searchClear");

  var CAT_ORDER = ["Arcade", "Puzzle", "Strategy", "Sports", "Cards", "Word", "Cooking", "Casual"];

  var favs = readJSON("ug.favourites", []);
  var activeCat = "All";
  var onlyFavs = false;
  var filtered = [];
  var shown = 0;
  var current = null;

  /* ---------- small helpers (no modern syntax) ---------- */
  function readJSON(key, fallback) {
    try {
      var raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (e) { return fallback; }
  }
  function writeJSON(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) {}
  }
  function esc(s) {
    return String(s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }
  function hasClass(el, name) {
    return !!(el && el.className && (" " + el.className + " ").indexOf(" " + name + " ") > -1);
  }
  function isFav(slug) { return favs.indexOf(slug) > -1; }
  function findGame(slug) {
    for (var i = 0; i < GAMES.length; i++) if (GAMES[i].slug === slug) return GAMES[i];
    return null;
  }

  var bootEl = document.getElementById("boot");

  if (!window.GAMES || !GAMES.length) {
    if (bootEl) {
      bootEl.innerHTML = "<p>The game list did not load. Open <a href=\"games/index.html\">the plain list of all games</a>.</p>";
    }
    return;
  }
  if (bootEl) bootEl.style.display = "none";

  /* ---------- cards ---------- */
  function cardHTML(g) {
    var fav = isFav(g.slug);
    return '<div class="card" role="button" tabindex="0" data-slug="' + esc(g.slug) + '"' +
      ' aria-label="Play ' + esc(g.title) + '. ' + esc(g.controls) + '"' +
      ' title="' + esc(g.title) + ' — controls: ' + esc(g.controls) + '">' +
      '<div class="thumb" style="background:linear-gradient(140deg,' + esc(g.tint) + ')">' +
        '<img class="shot" src="thumbs/' + esc(g.slug) + '.jpg" alt="" width="440" height="275" loading="lazy" decoding="async"' +
          ' onerror="this.remove()">' +
        '<span aria-hidden="true">' + esc(g.icon) + '</span>' +
        '<span class="play">▶ PLAY</span>' +
        '<button class="fav' + (fav ? " on" : "") + '" type="button" title="Favourite"' +
          ' aria-label="Favourite ' + esc(g.title) + '">★</button>' +
      '</div>' +
      '<div class="card-body">' +
        '<div class="card-title"><span>' + esc(g.title) + '</span></div>' +
        '<div class="card-desc">' + esc(g.desc) + '</div>' +
        '<div class="card-meta"><span class="tag">' + esc(g.cat) + '</span></div>' +
      '</div></div>';
  }

  function applyFilters() {
    var q = (searchEl.value || "").replace(/^\s+|\s+$/g, "").toLowerCase();
    filtered = [];
    for (var i = 0; i < GAMES.length; i++) {
      var g = GAMES[i];
      if (activeCat !== "All" && g.cat !== activeCat) continue;
      if (onlyFavs && !isFav(g.slug)) continue;
      if (q && (g.title + " " + g.desc + " " + g.cat + " " + g.controls + " " + (g.tags || "")).toLowerCase().indexOf(q) === -1) continue;
      filtered.push(g);
    }
    if (resultCount) {
      var words = filtered.length === 1 ? " game" : " games";
      resultCount.textContent = q ? filtered.length + words + " for \u201c" + searchEl.value.replace(/^\s+|\s+$/g, "") + "\u201d" : filtered.length + words;
    }
    if (searchClear) searchClear.className = "search-clear" + (searchEl.value ? "" : " hidden");
    shown = 0;
    grid.innerHTML = "";
    emptyEl.style.display = filtered.length ? "none" : "block";
    showMore();
    scheduleFill();
  }

  function showMore() {
    var end = Math.min(shown + CHUNK, filtered.length);
    if (end <= shown) { updateMore(); return; }
    var html = "";
    for (var i = shown; i < end; i++) html += cardHTML(filtered[i]);
    grid.insertAdjacentHTML("beforeend", html);
    shown = end;
    updateMore();
  }

  /* Fill the rest of the grid in small batches, but only while the page is at
     rest. Adding cards during a scroll forces a layout in the middle of a
     frame, which is what made the grid stutter. */
  function scheduleFill() {
    if (fillTimer) clearTimeout(fillTimer);
    fillTimer = setTimeout(fillStep, 200);
  }

  function fillStep() {
    fillTimer = null;
    if (shown >= filtered.length) return;
    if (new Date().getTime() < fillPauseUntil) {
      fillTimer = setTimeout(fillStep, 120);
      return;
    }
    showMore();
    if (shown < filtered.length) fillTimer = setTimeout(fillStep, FILL_GAP);
  }

  function updateMore() {
    var left = filtered.length - shown;
    if (left > 0) {
      moreWrap.style.display = "block";
      moreBtn.innerHTML = "Show more games <span class=\"muted\">(" + left + " left)</span>";
    } else {
      moreWrap.style.display = "none";
    }
  }

  function renderRecent() {
    var recents = readJSON("ug.recent", []);
    var html = "";
    var count = 0;
    for (var i = 0; i < recents.length && count < 6; i++) {
      var g = findGame(recents[i]);
      if (g) { html += cardHTML(g); count++; }
    }
    recentEl.innerHTML = html;
    recentSection.style.display = count ? "block" : "none";
  }

  function renderChips() {
    var present = [];
    for (var c = 0; c < CAT_ORDER.length; c++) {
      for (var i = 0; i < GAMES.length; i++) {
        if (GAMES[i].cat === CAT_ORDER[c]) { present.push(CAT_ORDER[c]); break; }
      }
    }
    var all = ["All"].concat(present);
    var html = "";
    for (var k = 0; k < all.length; k++) {
      html += '<button class="chip' + (all[k] === activeCat ? " active" : "") + '" type="button" role="tab" data-cat="' +
        esc(all[k]) + '">' + esc(all[k]) + "</button>";
    }
    chipsEl.innerHTML = html;
  }

  /* ---------- player ---------- */
  /* Silence and destroy the game frame. Removing the iframe is the only sure
     way to stop sounds from every game, including Web Audio. */
  function stopFrame() {
    if (!frame) return;
    try {
      var doc = frame.contentDocument;
      if (doc) {
        var media = doc.querySelectorAll("audio, video");
        for (var i = 0; i < media.length; i++) {
          try { media[i].pause(); media[i].removeAttribute("src"); media[i].load(); } catch (e) {}
        }
      }
    } catch (e) {}
    try {
      var fresh = frame.cloneNode(false);
      fresh.removeAttribute("src");
      fresh.src = "about:blank";
      fresh.addEventListener("load", hookAudio);
      frame.parentNode.replaceChild(fresh, frame);
      frame = fresh;
    } catch (e) {
      try { frame.src = "about:blank"; } catch (e2) {}
    }
  }

  /* Mute is applied inside the game page. The page runs on this site, so the
     hub can set its media to muted and pause its audio contexts. */
  function hookAudio() {
    var w;
    try { w = frame.contentWindow; } catch (e) { return; }
    if (!w) return;
    var g = w.__arcadeAudio;
    if (!g) {
      g = w.__arcadeAudio = { muted: muted, ctxs: [], held: [], patched: false };
      var Native = w.AudioContext || w.webkitAudioContext;
      if (Native) {
        var Wrapped = function () {
          var args = Array.prototype.slice.call(arguments);
          var ctx = new (Function.prototype.bind.apply(Native, [null].concat(args)))();
          g.ctxs.push(ctx);
          var resume = ctx.resume;
          ctx.resume = function () {
            if (g.muted) return w.Promise ? w.Promise.resolve() : { then: function (f) { if (f) f(); } };
            return resume.apply(ctx, arguments);
          };
          if (g.muted && ctx.suspend) {
            try { ctx.suspend(); g.held.push(ctx); } catch (e) {}
          }
          return ctx;
        };
        Wrapped.prototype = Native.prototype;
        try { w.AudioContext = Wrapped; } catch (e) {}
        try { if (w.webkitAudioContext) w.webkitAudioContext = Wrapped; } catch (e) {}
        g.patched = true;
      }
      var proto = w.HTMLMediaElement && w.HTMLMediaElement.prototype;
      if (proto && proto.play) {
        var origPlay = proto.play;
        proto.play = function () {
          try { if (g.muted) this.muted = true; } catch (e) {}
          return origPlay.apply(this, arguments);
        };
      }
    } else if (typeof g.setMuted === "function") {
      g.setMuted(muted);
      return;
    } else {
      g.muted = muted;
    }
    applyMute();
  }

  function applyMute() {
    var w;
    try { w = frame.contentWindow; } catch (e) { return; }
    if (!w) return;
    var g = w.__arcadeAudio;
    if (!g) return;
    g.muted = muted;
    try {
      var media = w.document.querySelectorAll("audio, video");
      for (var i = 0; i < media.length; i++) {
        try { media[i].muted = muted; } catch (e) {}
      }
    } catch (e) {}
    if (muted) {
      for (var j = 0; j < g.ctxs.length; j++) {
        var ctx = g.ctxs[j];
        try {
          if (ctx.state === "running") { ctx.suspend(); g.held.push(ctx); }
        } catch (e) {}
      }
    } else {
      while (g.held.length) {
        try { g.held.pop().resume(); } catch (e) {}
      }
    }
  }

  function setMute(on, save) {
    muted = !!on;
    if (muteBtn) {
      muteBtn.textContent = muted ? "🔇" : "🔊";
      muteBtn.setAttribute("aria-pressed", String(muted));
      muteBtn.title = muted ? "Sound is off (click to turn on)" : "Sound is on (click to mute)";
      muteBtn.setAttribute("aria-label", muteBtn.title);
    }
    applyMute();
    try { frame.contentWindow.postMessage({ arcadeMute: muted }, "*"); } catch (e) {}
    if (save) writeJSON("ug.mute", muted);
  }

  function openGame(g, push) {
    if (!g) return;
    if (current) stopFrame();
    current = g;
    frame.src = "games/" + g.slug + "/index.html";
    playerTitle.textContent = g.title + "  ·  " + g.controls;
    if (playerFps) { playerFps.textContent = ""; playerFps.className = "player-fps"; }
    document.getElementById("openTab").href = "games/" + g.slug + "/index.html";
    player.className = "player" + (boostOn ? " perf" : "");
    if (boostBtn) boostBtn.setAttribute("aria-pressed", String(boostOn));
    lowStreak = 0;
    player.setAttribute("aria-hidden", "false");
    document.body.style.overflow = "hidden";

    var recents = readJSON("ug.recent", []);
    var next = [g.slug];
    for (var i = 0; i < recents.length && next.length < 12; i++) {
      if (recents[i] !== g.slug) next.push(recents[i]);
    }
    writeJSON("ug.recent", next);

    if (push !== false) {
      try {
        if (location.hash !== "#" + g.slug) history.pushState({ slug: g.slug }, "", "#" + g.slug);
      } catch (e) {}
    }
  }

  function closeGame(push) {
    player.className = "player hidden";
    player.setAttribute("aria-hidden", "true");
    stopFrame();
    if (playerFps) { playerFps.textContent = ""; playerFps.className = "player-fps"; }
    document.body.style.overflow = "";
    current = null;
    if (push !== false) {
      try {
        if (location.hash) history.pushState({}, "", location.pathname + location.search);
      } catch (e) {}
    }
    renderRecent();
  }

  function fsElement() {
    return document.fullscreenElement || document.webkitFullscreenElement || document.msFullscreenElement;
  }
  function toggleFullscreen() {
    try {
      if (!fsElement()) {
        var req = player.requestFullscreen || player.webkitRequestFullscreen || player.msRequestFullscreen;
        if (req) req.call(player);
      } else {
        var exit = document.exitFullscreen || document.webkitExitFullscreen || document.msExitFullscreen;
        if (exit) exit.call(document);
      }
    } catch (e) {}
  }

  /* ---------- events ---------- */
  grid.addEventListener("click", function (e) {
    var t = e.target;
    var favBtn = null, card = null;
    while (t && t !== grid) {
      if (hasClass(t, "fav")) { favBtn = t; break; }
      if (hasClass(t, "card")) { card = t; break; }
      t = t.parentNode;
    }
    if (favBtn) {
      var holder = favBtn;
      while (holder && !hasClass(holder, "card")) holder = holder.parentNode;
      if (!holder) return;
      var slug = holder.getAttribute("data-slug");
      var at = favs.indexOf(slug);
      if (at > -1) favs.splice(at, 1); else favs.push(slug);
      writeJSON("ug.favourites", favs);
      favBtn.className = "fav" + (at > -1 ? "" : " on");
      if (onlyFavs) applyFilters();
      return;
    }
    if (card) openGame(findGame(card.getAttribute("data-slug")));
  });

  grid.addEventListener("keydown", function (e) {
    var key = e.key || e.keyCode;
    if (key !== "Enter" && key !== " " && key !== 13 && key !== 32) return;
    var t = e.target;
    while (t && t !== grid && !hasClass(t, "card")) t = t.parentNode;
    if (t && t !== grid) {
      e.preventDefault();
      openGame(findGame(t.getAttribute("data-slug")));
    }
  });

  chipsEl.addEventListener("click", function (e) {
    var t = e.target;
    while (t && t !== chipsEl && !hasClass(t, "chip")) t = t.parentNode;
    if (!t || t === chipsEl) return;
    activeCat = t.getAttribute("data-cat");
    renderChips();
    applyFilters();
  });

  moreBtn.addEventListener("click", showMore);

  var searchTimer = null;
  searchEl.addEventListener("input", function () {
    if (searchTimer) clearTimeout(searchTimer);
    searchTimer = setTimeout(applyFilters, 120);
  });
  searchEl.addEventListener("keydown", function (e) {
    var key = e.key || e.keyCode;
    if (key === "Escape" || key === 27) { searchEl.value = ""; applyFilters(); }
  });
  if (searchClear) searchClear.addEventListener("click", function () {
    searchEl.value = "";
    applyFilters();
    searchEl.focus();
  });

      document.getElementById("closePlayer").addEventListener("click", function () { closeGame(); });
  window.addEventListener("message", function (e) {
    var d = e.data;
    if (!playerFps || !d || typeof d.arcadeFps !== "number") return;
    try { if (e.source !== frame.contentWindow) return; } catch (err) { return; }
    playerFps.textContent = d.arcadeFps + " fps";
    playerFps.className = "player-fps" + (d.arcadeFps < 30 ? " slow" : "");
    /* Very slow game: switch to the cheaper picture after 3 slow seconds. */
    if (d.arcadeFps < 25) lowStreak++; else lowStreak = 0;
    if (lowStreak >= 3 && !boostOn) setBoost(true, false);
  });

  function setBoost(on, save) {
    boostOn = !!on;
    player.classList.toggle("perf", boostOn);
    if (boostBtn) boostBtn.setAttribute("aria-pressed", String(boostOn));
    if (save) writeJSON("ug.boost", boostOn);
  }
  if (boostBtn) boostBtn.addEventListener("click", function () { setBoost(!boostOn, true); });
  if (muteBtn) muteBtn.addEventListener("click", function () { setMute(!muted, true); });
  frame.addEventListener("load", hookAudio);
  document.getElementById("reloadBtn").addEventListener("click", function () {
    if (current) frame.src = "games/" + current.slug + "/index.html?r=" + new Date().getTime();
  });
  document.getElementById("fsBtn").addEventListener("click", toggleFullscreen);

  document.getElementById("randomBtn").addEventListener("click", function () {
    var pool = filtered.length ? filtered : GAMES;
    var pick = pool[Math.floor(Math.random() * pool.length)];
    if (pool.length > 1 && current && pick.slug === current.slug) {
      pick = pool[(pool.indexOf(pick) + 1) % pool.length];
    }
    openGame(pick);
  });

  document.getElementById("favFilter").addEventListener("click", function (e) {
    onlyFavs = !onlyFavs;
    e.currentTarget.setAttribute("aria-pressed", String(onlyFavs));
    applyFilters();
  });

  document.addEventListener("keydown", function (e) {
    var key = e.key || e.keyCode;
    if ((key === "Escape" || key === 27) && player.className.indexOf("hidden") === -1) closeGame();
    if (key === "/" && e.target === document.body) {
      e.preventDefault();
      searchEl.focus();
    }
    if (key === "Escape" || key === 27) {
      if (searchEl.value) { searchEl.value = ""; applyFilters(); }
    }
  });

  window.addEventListener("popstate", function () {
    var g = findGame(location.hash.replace("#", ""));
    if (g) openGame(g, false); else closeGame(false);
  });

  /* Leaving the page must not leave a game playing in the background. */
  window.addEventListener("pagehide", function () {
    if (current) stopFrame();
  });

  /* Keep the button in step when another tab changes the setting. */
  window.addEventListener("storage", function (e) {
    if (e.key !== "ug.mute") return;
    muted = e.newValue === "true";
    setMute(muted, false);
  });

  /* Pause background filling while the page scrolls (passive listener). */
  window.addEventListener("scroll", function () {
    fillPauseUntil = new Date().getTime() + 180;
  }, false);

  /* ---------- init ---------- */
  setMute(muted, false);
  document.getElementById("statGames").textContent = GAMES.length;
  renderChips();
  applyFilters();
  renderRecent();

  var start = findGame(location.hash.replace("#", ""));
  if (start) openGame(start, false);
})();
