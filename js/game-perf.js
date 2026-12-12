/* Unblocked Arcade — game performance guard.
   Loads inside every game page, before the game's own scripts.
   It makes old laptops without a graphics card hold a steady frame rate:
     1. Draws 1 device pixel per CSS pixel. A 2x screen costs 4x the fill rate.
     2. Caps canvas shadow blur (very slow when the CPU must paint it).
     3. Turns off expensive canvas filters (blur, drop-shadow).
     4. Asks WebGL for cheaper settings (no antialias, software rendering allowed).
     5. If the frame rate stays under 28, drops the rest of the effects
        (shadows, CSS animations, filters) and tells the hub the new rate.
   Turn it off for testing with ?perf=off.
   Plain ES5: old Chromebooks and school laptops must parse it. */
(function () {
  "use strict";
  var W = window;
  if (!W || !W.document) return;
  if (/[?&]perf=off\b/.test(W.location.search)) return;

  var MAX_BLUR = 6;   /* px */
  var LOW = false;    /* stage 2 active */

  /* 1. One device pixel per CSS pixel. */
  try {
    Object.defineProperty(W, "devicePixelRatio", {
      configurable: true,
      get: function () { return 1; }
    });
  } catch (e) {}

  /* 2 + 3. Canvas 2D. */
  var C2D = W.CanvasRenderingContext2D;
  if (C2D) {
    var blurLimit = function () { return LOW ? 0 : MAX_BLUR; };
    var fd = Object.getOwnPropertyDescriptor(C2D.prototype, "filter");
    if (fd && fd.set) {
      try {
        Object.defineProperty(C2D.prototype, "filter", {
          configurable: true,
          enumerable: fd.enumerable,
          get: fd.get,
          set: function (v) {
            var s = String(v);
            fd.set.call(this, LOW || /blur|drop-shadow/i.test(s) ? "none" : s);
          }
        });
      } catch (e) {}
    }
    try {
      var bd = Object.getOwnPropertyDescriptor(C2D.prototype, "shadowBlur");
      Object.defineProperty(C2D.prototype, "shadowBlur", {
        configurable: true,
        enumerable: bd.enumerable,
        get: bd.get,
        set: function (v) {
          var n = +v;
          var lim = blurLimit();
          bd.set.call(this, isFinite(n) && n > lim ? lim : v);
        }
      });
    } catch (e) {}
  }

  /* 4. Context creation. */
  var gc = W.HTMLCanvasElement && W.HTMLCanvasElement.prototype.getContext;
  if (gc) {
    W.HTMLCanvasElement.prototype.getContext = function (type, attrs) {
      var t = String(type);
      if (t === "2d") {
        var ctx = gc.call(this, type, attrs);
        try { if (ctx) ctx.imageSmoothingQuality = "low"; } catch (e) {}
        return ctx;
      }
      if (t.indexOf("webgl") === 0) {
        var a = {}, k;
        if (attrs) for (k in attrs) { if (Object.prototype.hasOwnProperty.call(attrs, k)) a[k] = attrs[k]; }
        a.antialias = false;
        a.failIfMajorPerformanceCaveat = false;
        return gc.call(this, type, a);
      }
      return gc.call(this, type, attrs);
    };
  }

  /* 5. Last resort: remove the remaining effects. */
  function dropEffects() {
    if (LOW) return;
    LOW = true;
    MAX_BLUR = 0;
    try {
      var s = W.document.createElement("style");
      s.textContent = "html.arcade-lowfx *,html.arcade-lowfx *::before,html.arcade-lowfx *::after{" +
        "animation:none!important;transition:none!important;filter:none!important;" +
        "backdrop-filter:none!important;box-shadow:none!important;text-shadow:none!important}";
      (W.document.head || W.document.documentElement).appendChild(s);
      W.document.documentElement.className += " arcade-lowfx";
    } catch (e) {}
  }

  function post(fps) {
    try {
      if (W.parent && W.parent !== W) W.parent.postMessage({ arcadeFps: fps }, "*");
    } catch (e) {}
  }

  var frames = 0, start = 0, bad = 0;

  function tick(t) {
    if (!start) start = t;
    frames++;
    if (t - start >= 1000) {
      var fps = Math.round((frames * 1000) / (t - start));
      frames = 0;
      start = t;
      if (fps < 28) { bad++; } else if (bad) { bad--; }
      if (bad >= 2 && !LOW) dropEffects();
      post(fps);
    }
    W.requestAnimationFrame(tick);
  }
  try { W.requestAnimationFrame(tick); } catch (e) {}

  W.__arcadePerf = { drop: dropEffects, low: function () { return LOW; } };
})();
