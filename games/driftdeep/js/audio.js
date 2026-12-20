/* Driftdeep — synthesized underwater audio.
   Everything is generated with the Web Audio API; there are no audio files.
   The site audio guard (js/game-audio.js) remains in charge of the saved mute
   choice, so this module mirrors its state and falls back to its own master
   gain when the guard is not present. */
(function () {
  "use strict";

  var A = {};
  var ctx = null, master = null, ambientBus = null, sfxBus = null, padFilter = null;
  var voices = [], noiseSrc = null, noiseGain = null, lfoOsc = null;
  var muted = false, paused = true, started = false, chordIndex = 0, chordTimer = 0;
  var bubbleTimer = 0.4, hidden = false;
  var noiseBuffer = null;

  function readMuted() {
    try { return localStorage.getItem("ug.mute") === "true"; } catch (e) { return false; }
  }
  muted = readMuted();

  var CHORDS = [
    [55.00, 110.00, 164.81, 196.00, 261.63],   /* A minor 7 */
    [43.65, 87.31, 130.81, 174.61, 220.00],    /* F major 7 */
    [65.41, 98.00, 130.81, 196.00, 261.63],    /* C add 9 */
    [49.00, 98.00, 146.83, 185.00, 246.94]     /* G major 7 */
  ];
  var VOICE_TYPES = ["sine", "triangle", "triangle", "sine", "sine"];
  var VOICE_LEVELS = [0.42, 0.17, 0.15, 0.13, 0.09];

  function now() { return ctx ? ctx.currentTime : 0; }
  function safe(fn) { try { fn(); } catch (e) {} }

  function makeNoise(seconds) {
    var len = Math.floor(ctx.sampleRate * seconds);
    var buf = ctx.createBuffer(1, len, ctx.sampleRate);
    var data = buf.getChannelData(0), last = 0;
    for (var i = 0; i < len; i++) {
      var white = Math.random() * 2 - 1;
      last = (last + 0.035 * white) / 1.035;
      data[i] = last * 3.2;
    }
    return buf;
  }

  A.init = function () {
    if (ctx) { safe(function () { if (ctx.state === "suspended" && !muted && started) ctx.resume(); }); return true; }
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    try { ctx = new AC(); } catch (e) { ctx = null; return false; }

    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.78;
    master.connect(ctx.destination);

    ambientBus = ctx.createGain();
    ambientBus.gain.value = 0;
    ambientBus.connect(master);

    sfxBus = ctx.createGain();
    sfxBus.gain.value = 0.9;
    sfxBus.connect(master);

    /* ---- pad: five soft voices through a moving low-pass filter ---- */
    padFilter = ctx.createBiquadFilter();
    padFilter.type = "lowpass";
    padFilter.frequency.value = 520;
    padFilter.Q.value = 0.7;
    var padGain = ctx.createGain();
    padGain.gain.value = 1;
    padFilter.connect(padGain);
    padGain.connect(ambientBus);

    for (var i = 0; i < CHORDS[0].length; i++) {
      var osc = ctx.createOscillator();
      osc.type = VOICE_TYPES[i];
      osc.frequency.value = CHORDS[0][i];
      osc.detune.value = (i - 2) * 2.5;
      var g = ctx.createGain();
      g.gain.value = VOICE_LEVELS[i] * 0.55;
      osc.connect(g);
      g.connect(padFilter);
      try { osc.start(); } catch (e) {}
      voices.push({ osc: osc, gain: g, level: VOICE_LEVELS[i] });
    }

    /* slow sweep of the pad filter */
    safe(function () {
      lfoOsc = ctx.createOscillator();
      lfoOsc.type = "sine";
      lfoOsc.frequency.value = 0.06;
      var lg = ctx.createGain();
      lg.gain.value = 170;
      lfoOsc.connect(lg);
      lg.connect(padFilter.frequency);
      lfoOsc.start();
    });

    /* ---- low water rumble bed ---- */
    safe(function () {
      noiseBuffer = makeNoise(5);
      noiseSrc = ctx.createBufferSource();
      noiseSrc.buffer = noiseBuffer;
      noiseSrc.loop = true;
      var lp = ctx.createBiquadFilter();
      lp.type = "lowpass";
      lp.frequency.value = 240;
      lp.Q.value = 0.4;
      noiseGain = ctx.createGain();
      noiseGain.gain.value = 0.10;
      noiseSrc.connect(lp);
      lp.connect(noiseGain);
      noiseGain.connect(ambientBus);
      noiseSrc.start();
    });

    A.setMuted(muted);
    return true;
  };

  A.toggleMute = function () { A.setMuted(!muted); return muted; };
  A.isMuted = function () { return muted; };

  A.setMuted = function (on) {
    muted = !!on;
    /* The guard owns localStorage and the real context suspension. */
    safe(function () { localStorage.setItem("ug.mute", muted ? "true" : "false"); });
    if (window.__arcadeAudio && typeof window.__arcadeAudio.setMuted === "function") {
      safe(function () { window.__arcadeAudio.setMuted(muted); });
      if (ctx) safe(function () { master.gain.setTargetAtTime(0.78, now(), 0.03); });
    } else if (ctx) {
      safe(function () { master.gain.cancelScheduledValues(now()); master.gain.setTargetAtTime(muted ? 0 : 0.78, now(), 0.03); });
    }
  };

  A.setPaused = function (p) {
    paused = !!p;
    if (!ctx) return;
    var target = (!paused && !hidden && started) ? 0.9 : 0;
    safe(function () { ambientBus.gain.cancelScheduledValues(now()); ambientBus.gain.setTargetAtTime(target, now(), 0.25); });
    if (!paused && ctx.state === "suspended" && !muted && started) safe(function () { ctx.resume(); });
  };

  A.setHidden = function (h) {
    hidden = !!h;
    A.setPaused(paused || hidden);
  };

  A.startAmbient = function () {
    if (!A.init()) return;
    started = true;
    safe(function () { if (ctx.state === "suspended" && !muted) ctx.resume(); });
    A.setPaused(paused);
  };

  function setChord(idx, immediate) {
    if (!ctx) return;
    chordIndex = ((idx % CHORDS.length) + CHORDS.length) % CHORDS.length;
    var chord = CHORDS[chordIndex], t = now();
    for (var i = 0; i < voices.length; i++) {
      if (immediate) {
        voices[i].osc.frequency.setValueAtTime(chord[i], t);
      } else {
        voices[i].osc.frequency.cancelScheduledValues(t);
        voices[i].osc.frequency.setTargetAtTime(chord[i], t, 1.6);
      }
    }
  }

  /* Called every frame while the game is running. */
  A.update = function (dt, opts) {
    if (!ctx || !started) return;
    opts = opts || {};
    if (paused || hidden) return;
    chordTimer += dt;
    if (chordTimer > 9.5) { chordTimer = 0; setChord(chordIndex + 1, false); }
    safe(function () {
      if (padFilter) padFilter.frequency.setTargetAtTime(520 + (opts.depth || 0) * 9 + Math.sin(now() * 0.11) * 130, now(), 0.8);
      if (noiseGain) noiseGain.gain.setTargetAtTime(0.085 + (opts.depth || 0) * 0.004, now(), 0.8);
    });
    bubbleTimer -= dt;
    if (bubbleTimer <= 0) {
      bubbleTimer = 0.55 + Math.random() * 1.9;
      sfx("ambientBubble", { vol: 0.35 + Math.random() * 0.4 });
    }
  };

  /* ------------------------------------------------------------- one shots */
  function tone(o) {
    if (!ctx || paused && o.allowPaused !== true) return;
    if (hidden) return;
    safe(function () {
      var t0 = now() + (o.delay || 0);
      var dur = o.dur || 0.15;
      var osc = ctx.createOscillator();
      osc.type = o.type || "sine";
      osc.frequency.setValueAtTime(Math.max(20, o.freq || 440), t0);
      if (o.to) osc.frequency.exponentialRampToValueAtTime(Math.max(20, o.to), t0 + dur);
      if (o.detune) osc.detune.value = o.detune;
      var g = ctx.createGain();
      var v = o.vol == null ? 0.15 : o.vol;
      var atk = Math.min(o.attack == null ? 0.01 : o.attack, dur * 0.6);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(v, t0 + atk);
      if (o.hold) g.gain.setValueAtTime(v * 0.85, t0 + atk + o.hold);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      var last = osc;
      if (o.lp) {
        var f = ctx.createBiquadFilter();
        f.type = "lowpass"; f.frequency.value = o.lp; f.Q.value = o.q || 0.8;
        last.connect(f); last = f;
      }
      last.connect(g);
      if (o.pan && ctx.createStereoPanner) {
        var p = ctx.createStereoPanner(); p.pan.value = o.pan; g.connect(p); p.connect(sfxBus);
      } else g.connect(sfxBus);
      osc.start(t0);
      osc.stop(t0 + dur + 0.04);
    });
  }

  function noise(o) {
    if (!ctx || hidden) return;
    if (paused && o.allowPaused !== true) return;
    safe(function () {
      if (!noiseBuffer) noiseBuffer = makeNoise(3);
      var t0 = now() + (o.delay || 0);
      var dur = o.dur || 0.2;
      var src = ctx.createBufferSource();
      src.buffer = noiseBuffer;
      src.loop = true;
      src.playbackRate.value = o.rate || 1;
      var f = ctx.createBiquadFilter();
      f.type = o.filter || "bandpass";
      f.frequency.setValueAtTime(o.freq || 900, t0);
      if (o.to) f.frequency.exponentialRampToValueAtTime(Math.max(30, o.to), t0 + dur);
      f.Q.value = o.q == null ? 0.9 : o.q;
      var g = ctx.createGain();
      var v = o.vol == null ? 0.12 : o.vol;
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(v, t0 + (o.attack || 0.015));
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      src.connect(f); f.connect(g);
      if (o.pan && ctx.createStereoPanner) {
        var p = ctx.createStereoPanner(); p.pan.value = o.pan; g.connect(p); p.connect(sfxBus);
      } else g.connect(sfxBus);
      src.start(t0, Math.random() * 2);
      src.stop(t0 + dur + 0.04);
    });
  }

  var SFX = {
    ui: function () { tone({ freq: 720, to: 1040, type: "sine", dur: 0.08, vol: 0.10, allowPaused: true }); },
    uiBack: function () { tone({ freq: 620, to: 420, type: "sine", dur: 0.09, vol: 0.09, allowPaused: true }); },
    pickup: function () {
      tone({ freq: 620, to: 760, type: "triangle", dur: 0.10, vol: 0.13 });
      tone({ freq: 930, to: 1240, type: "sine", dur: 0.14, vol: 0.13, delay: 0.07 });
    },
    cellGet: function () {
      tone({ freq: 330, to: 495, type: "triangle", dur: 0.28, vol: 0.15 });
      tone({ freq: 660, to: 990, type: "sine", dur: 0.4, vol: 0.13, delay: 0.12 });
      tone({ freq: 1320, type: "sine", dur: 0.5, vol: 0.08, delay: 0.28 });
    },
    craft: function () {
      [440, 554.37, 659.25, 880].forEach(function (f, i) {
        tone({ freq: f, type: "triangle", dur: 0.22, vol: 0.11, delay: i * 0.075 });
      });
      noise({ freq: 1800, to: 4200, filter: "bandpass", dur: 0.35, vol: 0.04, delay: 0.1 });
    },
    deny: function () {
      tone({ freq: 190, to: 150, type: "square", dur: 0.11, vol: 0.07, lp: 700 });
      tone({ freq: 160, to: 120, type: "square", dur: 0.13, vol: 0.07, delay: 0.11, lp: 700 });
    },
    scanTick: function () { tone({ freq: 1300, to: 1500, type: "sine", dur: 0.06, vol: 0.045 }); },
    scanDone: function () {
      [660, 880, 1320].forEach(function (f, i) { tone({ freq: f, type: "sine", dur: 0.26, vol: 0.11, delay: i * 0.09 }); });
      noise({ freq: 2400, filter: "bandpass", dur: 0.28, vol: 0.035, delay: 0.05 });
    },
    slash: function () {
      noise({ freq: 1800, to: 300, filter: "bandpass", q: 0.8, dur: 0.16, vol: 0.10 });
      tone({ freq: 160, to: 70, type: "sine", dur: 0.12, vol: 0.11 });
    },
    hit: function () {
      tone({ freq: 170, to: 55, type: "sine", dur: 0.16, vol: 0.22 });
      noise({ freq: 460, to: 160, filter: "lowpass", dur: 0.18, vol: 0.16 });
    },
    kill: function () {
      tone({ freq: 240, to: 55, type: "sawtooth", dur: 0.5, vol: 0.12, lp: 600 });
      noise({ freq: 900, to: 200, filter: "lowpass", dur: 0.55, vol: 0.16 });
    },
    hurt: function () {
      tone({ freq: 150, to: 52, type: "sine", dur: 0.25, vol: 0.25 });
      noise({ freq: 380, to: 140, filter: "lowpass", dur: 0.3, vol: 0.2 });
    },
    stun: function () {
      tone({ freq: 1500, to: 180, type: "sawtooth", dur: 0.36, vol: 0.11, lp: 3200 });
      noise({ freq: 3400, to: 1200, filter: "bandpass", dur: 0.3, vol: 0.08 });
    },
    lunge: function () {
      tone({ freq: 92, to: 46, type: "sawtooth", dur: 0.55, vol: 0.17, lp: 360 });
      noise({ freq: 280, to: 110, filter: "lowpass", dur: 0.5, vol: 0.15 });
    },
    growl: function () {
      tone({ freq: 78, to: 56, type: "sawtooth", dur: 0.7, vol: 0.10, lp: 260 });
      tone({ freq: 117, to: 84, type: "sawtooth", dur: 0.6, vol: 0.05, lp: 300, delay: 0.08 });
    },
    rayCall: function () {
      tone({ freq: 196, to: 146.8, type: "sine", dur: 1.1, vol: 0.055, attack: 0.25 });
      tone({ freq: 293.7, to: 220, type: "sine", dur: 0.9, vol: 0.035, delay: 0.2, attack: 0.2 });
    },
    bubblePop: function (o) {
      o = o || {};
      var f = 340 + Math.random() * 420;
      tone({ freq: f, to: f * 1.9, type: "sine", dur: 0.10 + Math.random() * 0.06, vol: (o.vol == null ? 0.08 : o.vol) });
    },
    ambientBubble: function (o) {
      o = o || {};
      var f = 220 + Math.random() * 360;
      tone({ freq: f, to: f * 1.7, type: "sine", dur: 0.14, vol: 0.022 * (o.vol || 1), pan: Math.random() * 1.6 - 0.8 });
    },
    boost: function () {
      noise({ freq: 240, to: 880, filter: "bandpass", q: 0.6, dur: 0.6, vol: 0.11, attack: 0.08 });
      tone({ freq: 110, to: 165, type: "triangle", dur: 0.5, vol: 0.05 });
    },
    lamp: function () { tone({ freq: 880, to: 1320, type: "sine", dur: 0.07, vol: 0.06 }); },
    heartbeat: function () {
      tone({ freq: 62, to: 42, type: "sine", dur: 0.16, vol: 0.22 });
      tone({ freq: 54, to: 38, type: "sine", dur: 0.18, vol: 0.15, delay: 0.2 });
    },
    warning: function () {
      tone({ freq: 760, type: "triangle", dur: 0.14, vol: 0.085, hold: 0.04 });
      tone({ freq: 760, type: "triangle", dur: 0.14, vol: 0.085, delay: 0.2, hold: 0.04 });
    },
    install: function () {
      tone({ freq: 180, to: 360, type: "sawtooth", dur: 0.5, vol: 0.12, lp: 900 });
      noise({ freq: 500, to: 2600, filter: "bandpass", dur: 0.6, vol: 0.07, delay: 0.1 });
    },
    beacon: function () {
      [261.63, 329.63, 392.0, 523.25, 659.25, 783.99, 1046.5].forEach(function (f, i) {
        tone({ freq: f, type: "triangle", dur: 0.5, vol: 0.12, delay: i * 0.13 });
        tone({ freq: f * 2, type: "sine", dur: 0.4, vol: 0.045, delay: i * 0.13 + 0.02 });
      });
      tone({ freq: 130.81, type: "sine", dur: 2.4, vol: 0.1, delay: 0.2, attack: 0.3 });
      noise({ freq: 1200, to: 5200, filter: "bandpass", dur: 1.8, vol: 0.035, delay: 0.4, attack: 0.5 });
    },
    rescue: function () {
      [392, 523.25, 659.25, 783.99].forEach(function (f, i) {
        tone({ freq: f, type: "triangle", dur: 0.7, vol: 0.11, delay: i * 0.16 });
      });
    },
    die: function () {
      tone({ freq: 220, to: 48, type: "sine", dur: 1.4, vol: 0.2, attack: 0.04 });
      noise({ freq: 600, to: 120, filter: "lowpass", dur: 1.3, vol: 0.15 });
    },
    splash: function () {
      noise({ freq: 900, to: 380, filter: "lowpass", dur: 0.6, vol: 0.12, attack: 0.02 });
    },
    radio: function () {
      noise({ freq: 1900, to: 1200, filter: "bandpass", q: 1.6, dur: 0.14, vol: 0.07, allowPaused: true });
      tone({ freq: 880, type: "triangle", dur: 0.1, vol: 0.08, allowPaused: true });
      tone({ freq: 1320, type: "sine", dur: 0.14, vol: 0.07, delay: 0.09, allowPaused: true });
    },
    radioOff: function () {
      noise({ freq: 1200, to: 600, filter: "bandpass", q: 1.4, dur: 0.12, vol: 0.05, allowPaused: true });
      tone({ freq: 520, to: 380, type: "sine", dur: 0.1, vol: 0.05, allowPaused: true });
    },
    eat: function () {
      noise({ freq: 620, to: 320, filter: "bandpass", dur: 0.16, vol: 0.09 });
      tone({ freq: 240, to: 320, type: "triangle", dur: 0.12, vol: 0.07, delay: 0.14 });
    },
    drink: function () {
      [0, 0.09, 0.18].forEach(function (d, i) { tone({ freq: 380 + i * 90, to: 620 + i * 80, type: "sine", dur: 0.1, vol: 0.07, delay: d }); });
    },
    heal: function () {
      [392, 523, 659, 784].forEach(function (f, i) { tone({ freq: f, type: "sine", dur: 0.32, vol: 0.085, delay: i * 0.09 }); });
    },
    unlock: function () {
      [523.25, 659.25, 783.99, 1046.5].forEach(function (f, i) { tone({ freq: f, type: "triangle", dur: 0.34, vol: 0.1, delay: i * 0.1 }); });
      noise({ freq: 2200, to: 5200, filter: "bandpass", dur: 0.36, vol: 0.035, delay: 0.1 });
    },
    build: function () {
      [0, 0.1, 0.2].forEach(function (d, i) { tone({ freq: 180 + i * 40, to: 300 + i * 50, type: "square", dur: 0.09, vol: 0.06, lp: 900, delay: d }); });
      noise({ freq: 1500, to: 2600, filter: "bandpass", dur: 0.32, vol: 0.05, delay: 0.06 });
    },
    vehicle: function () {
      tone({ freq: 110, to: 220, type: "sawtooth", dur: 0.4, vol: 0.09, lp: 700 });
      noise({ freq: 300, to: 900, filter: "lowpass", dur: 0.4, vol: 0.07, delay: 0.05 });
    },
    alarm: function () {
      [0, 0.26, 0.52].forEach(function (d) { tone({ freq: 520, to: 860, type: "sawtooth", dur: 0.2, vol: 0.09, lp: 2200, delay: d, allowPaused: true }); });
    },
    roar: function () {
      tone({ freq: 64, to: 38, type: "sawtooth", dur: 1.1, vol: 0.22, lp: 240 });
      tone({ freq: 96, to: 52, type: "sawtooth", dur: 1.0, vol: 0.12, lp: 320, delay: 0.08 });
      noise({ freq: 260, to: 90, filter: "lowpass", dur: 1.2, vol: 0.2 });
    },
    launch: function () {
      noise({ freq: 180, to: 900, filter: "lowpass", dur: 4.6, vol: 0.26, attack: 0.5 });
      tone({ freq: 46, to: 90, type: "sawtooth", dur: 4.4, vol: 0.14, lp: 300, attack: 0.4 });
      noise({ freq: 1400, to: 3400, filter: "bandpass", dur: 2.4, vol: 0.06, delay: 0.8, attack: 0.5 });
    },
    cure: function () {
      [262, 330, 392, 523, 659, 784].forEach(function (f, i) { tone({ freq: f, type: "sine", dur: 0.7, vol: 0.09, delay: i * 0.11, attack: 0.04 }); });
      noise({ freq: 4200, to: 1800, filter: "bandpass", dur: 1.0, vol: 0.03, delay: 0.2, attack: 0.3 });
    }
  };

  function sfx(name, opts) {
    if (!ctx) return;
    var fn = SFX[name];
    if (fn) safe(function () { fn(opts || {}); });
  }
  A.sfx = sfx;

  A.getChordName = function () { return ["Am", "Fmaj7", "Cadd9", "Gmaj7"][chordIndex] || "Am"; };

  window.DDAudio = A;
})();
