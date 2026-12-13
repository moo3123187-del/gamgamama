/* Sound guard for a game page.
   Runs before the game's own scripts, so the saved mute choice works when a
   game is opened in a new tab and when a game makes sound while it loads.
   The hub also talks to this file with postMessage and the storage event.

   The guard only undoes the mutes it made itself. Media that the game muted,
   and audio contexts that the game suspended, stay as the game left them. */
(function () {
  "use strict";

  var muted = false;
  try { muted = localStorage.getItem("ug.mute") === "true"; } catch (e) {}

  var g = { muted: muted, ctxs: [], held: [], patched: true };
  window.__arcadeAudio = g;

  /* Every media element this guard muted. Nothing else goes in this list. */
  var mine = [];

  function indexOf(list, item) {
    for (var i = 0; i < list.length; i++) if (list[i] === item) return i;
    return -1;
  }

  function muteMedia() {
    if (!document.querySelectorAll) return;
    var list = document.querySelectorAll("audio, video");
    for (var i = 0; i < list.length; i++) {
      var el = list[i];
      var at = indexOf(mine, el);
      try {
        if (muted) {
          /* The game owns a mute it set before us; leave that one alone. */
          if (!el.muted && at === -1) { el.muted = true; mine.push(el); }
        } else if (at > -1) {
          mine.splice(at, 1);
          el.muted = false;
        }
      } catch (e) {}
    }
  }

  function apply() {
    g.muted = muted;
    muteMedia();
    if (muted) {
      for (var i = 0; i < g.ctxs.length; i++) {
        var ctx = g.ctxs[i];
        try {
          if (ctx.state === "running" && indexOf(g.held, ctx) === -1) {
            ctx.suspend();
            g.held.push(ctx);
          }
        } catch (e) {}
      }
      if (!g.obs && window.MutationObserver && document.documentElement) {
        try {
          g.obs = new MutationObserver(muteMedia);
          g.obs.observe(document.documentElement, { childList: true, subtree: true });
        } catch (e) {}
      }
    } else {
      if (g.obs) { try { g.obs.disconnect(); } catch (e) {} g.obs = null; }
      while (g.held.length) {
        try { g.held.pop().resume(); } catch (e) {}
      }
    }
  }

  function setMuted(on) {
    muted = !!on;
    apply();
  }
  g.setMuted = setMuted;

  var Native = window.AudioContext || window.webkitAudioContext;
  if (Native) {
    var Wrapped = function () {
      var args = Array.prototype.slice.call(arguments);
      var ctx = new (Function.prototype.bind.apply(Native, [null].concat(args)))();
      g.ctxs.push(ctx);
      var resume = ctx.resume;
      ctx.resume = function () {
        if (g.muted) return window.Promise ? Promise.resolve() : { then: function (f) { if (f) f(); } };
        return resume.apply(ctx, arguments);
      };
      if (g.muted && ctx.suspend) {
        try { ctx.suspend(); g.held.push(ctx); } catch (e) {}
      }
      return ctx;
    };
    Wrapped.prototype = Native.prototype;
    try { window.AudioContext = Wrapped; } catch (e) {}
    try { if (window.webkitAudioContext) window.webkitAudioContext = Wrapped; } catch (e) {}
  }

  var proto = window.HTMLMediaElement && window.HTMLMediaElement.prototype;
  if (proto && proto.play) {
    var origPlay = proto.play;
    proto.play = function () {
      try {
        if (g.muted && !this.muted) { this.muted = true; if (indexOf(mine, this) === -1) mine.push(this); }
      } catch (e) {}
      return origPlay.apply(this, arguments);
    };
  }

  /* Catches a media element that starts through an autoplay attribute. */
  document.addEventListener("play", function (e) {
    if (!g.muted || !e.target || !("muted" in e.target) || e.target.muted) return;
    try {
      e.target.muted = true;
      if (indexOf(mine, e.target) === -1) mine.push(e.target);
    } catch (x) {}
  }, true);

  function ready() {
    apply();
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", ready);
  else ready();

  window.addEventListener("message", function (e) {
    var d = e.data;
    if (!d || typeof d.arcadeMute !== "boolean") return;
    setMuted(d.arcadeMute);
  });

  window.addEventListener("storage", function (e) {
    if (e.key !== "ug.mute") return;
    setMuted(e.newValue === "true");
  });
})();
