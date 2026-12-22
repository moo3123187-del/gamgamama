/* Ironwake — synthesized music and sound effects (Web Audio, no audio files). */
(function () {
  "use strict";
  var IW = window.IW = window.IW || {};
  var A = {};
  var ctx = null, master = null, musicGain = null, sfxGain = null, comp = null, noiseBuf = null;
  var muted = false;
  try { muted = localStorage.getItem("ug.mute") === "true"; } catch (e) {}
  var active = true, playing = "none", pending = "none";
  var step = 0, nextTime = 0, timer = null;
  var TRACKS = {
    title: { bpm: 86, bass: [0, -1, -1, -1, 0, -1, -1, -1, 3, -1, -1, -1, 2, -1, -1, -1], kick: [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0], snare: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], hat: [0, 1, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0], lead: [1, -1, -1, -1, -1, -1, -1, -1, 4, -1, -1, -1, -1, -1, -1, -1], root: 41.2, scale: [0, 3, 5, 7, 10, 12, 15, 17, 19, 22], heavy: false, mood: 0.5 },
    level1: { bpm: 126, bass: [0, -1, 0, 0, -1, 0, 0, 3, 0, -1, 0, 0, -1, 5, 3, 5], kick: [1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 0, 0], snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0], hat: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 1], lead: [0, -1, -1, 3, -1, -1, 5, -1, -1, 7, -1, -1, 5, -1, 3, -1], root: 49.0, scale: [0, 1, 3, 5, 7, 8, 10, 12, 13, 15], heavy: false, mood: 0.7 },
    level2: { bpm: 132, bass: [0, 0, -1, 0, 0, 2, -1, 0, 0, 0, -1, 0, 3, 2, -1, 5], kick: [1, 0, 0, 1, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 0, 0], snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 1], hat: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1], lead: [-1, -1, 7, -1, 8, -1, -1, 5, -1, -1, 7, -1, 10, -1, 8, 7], root: 36.7, scale: [0, 2, 3, 5, 7, 9, 10, 12, 14, 15], heavy: false, mood: 0.6 },
    boss: { bpm: 148, bass: [0, 0, 0, 0, 1, 1, 0, 0, 0, 0, 3, 3, 0, 0, 5, 4], kick: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 1], snare: [0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 1, 0, 1, 0], hat: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1], lead: [0, -1, 3, -1, 4, -1, 3, -1, 0, -1, 5, 4, 3, -1, 4, -1], root: 38.9, scale: [0, 1, 3, 5, 6, 8, 10, 12, 13, 15], heavy: true, mood: 1.0 },
    ep3: { bpm: 142, bass: [0, 0, 3, 0, 0, 0, 5, 0, 0, 0, 3, 0, 6, 5, 3, 2], kick: [1, 0, 0, 1, 1, 0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 0], snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 1], hat: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1], lead: [0, -1, 4, -1, 7, -1, 6, -1, 5, -1, 4, -1, 3, 4, 5, -1], root: 34.65, scale: [0, 1, 2, 4, 5, 7, 8, 10, 12, 13], heavy: true, mood: 0.95 },
    ep4: { bpm: 118, bass: [0, 0, 0, 2, 0, 0, 4, 0, 0, 0, 5, 0, 4, 2, 0, 0], kick: [1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 0, 0], snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0], hat: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0], lead: [7, -1, 5, -1, 4, -1, 2, -1, 0, -1, 2, -1, 4, 5, 7, -1], root: 32.7, scale: [0, 1, 3, 5, 7, 8, 10, 12, 14, 15], heavy: false, mood: 0.55 }
  };

  function readMute() { try { muted = localStorage.getItem("ug.mute") === "true"; } catch (e) {} }
  function applyMute() {
    if (master && ctx) master.gain.setTargetAtTime(muted ? 0 : 0.85, ctx.currentTime, 0.02);
    var btns = document.querySelectorAll("[data-mute]");
    for (var i = 0; i < btns.length; i++) {
      btns[i].textContent = muted ? "×" : "♪";
      btns[i].title = muted ? "Sound is off (click to turn on)" : "Sound is on (click to mute)";
      btns[i].setAttribute("aria-label", btns[i].title);
      btns[i].setAttribute("aria-pressed", String(muted));
    }
  }
  A.isMuted = function () { return muted; };
  A.setMuted = function (m) {
    muted = !!m;
    try { localStorage.setItem("ug.mute", JSON.stringify(muted)); } catch (e) {}
    try { if (window.__arcadeAudio && window.__arcadeAudio.setMuted) window.__arcadeAudio.setMuted(muted); } catch (e) {}
    applyMute();
  };
  A.toggleMute = function () { A.setMuted(!muted); return muted; };
  A.syncButtons = function () { readMute(); applyMute(); };

  function init() {
    if (ctx) return ctx;
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    try {
      ctx = new AC();
      comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -18; comp.knee.value = 22; comp.ratio.value = 5; comp.attack.value = 0.004; comp.release.value = 0.18;
      master = ctx.createGain(); master.gain.value = muted ? 0 : 0.85;
      musicGain = ctx.createGain(); musicGain.gain.value = 0.36;
      sfxGain = ctx.createGain(); sfxGain.gain.value = 0.8;
      musicGain.connect(master); sfxGain.connect(master);
      master.connect(comp); comp.connect(ctx.destination);
      var len = Math.floor(ctx.sampleRate * 1.0), buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0);
      for (var i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      noiseBuf = buf;
      applyMute();
      if (!timer) timer = setInterval(schedule, 45);
    } catch (e) { ctx = null; }
    return ctx;
  }
  A.unlock = function () {
    init();
    if (ctx && ctx.state !== "running") { try { ctx.resume(); } catch (e) {} }
    if (pending !== "none" && playing === "none") startTrack(pending);
    return ctx;
  };
  A.state = function () { return ctx ? ctx.state : "none"; };
  A.ctx = function () { return ctx; };

  function freq(root, semis) { return root * Math.pow(2, semis / 12); }
  function scaleNote(tr, idx) {
    if (idx < 0) return null;
    var sc = tr.scale, oct = Math.floor(idx / sc.length), n = sc[idx % sc.length];
    return freq(tr.root * 2, n + oct * 12);
  }

  function envGain(t, vol, att, dur, hold) {
    var g = ctx.createGain();
    var peak = Math.max(0.0001, vol);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(peak, t + att);
    g.gain.setValueAtTime(peak, t + att + (hold || 0));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    return g;
  }
  function osc(type, f0, f1, t, dur, vol, dest, filt, hold, detune) {
    if (!ctx) return;
    var o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f0, t);
    if (f1 && f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(8, f1), t + dur);
    if (detune) o.detune.value = detune;
    var g = envGain(t, vol, 0.006, dur, hold);
    var node = o;
    if (filt) {
      var bq = ctx.createBiquadFilter(); bq.type = filt.type || "lowpass"; bq.frequency.setValueAtTime(filt.f0 || 1200, t);
      if (filt.f1) bq.frequency.exponentialRampToValueAtTime(Math.max(40, filt.f1), t + dur);
      bq.Q.value = filt.q == null ? 1 : filt.q;
      o.connect(bq); node = bq;
    }
    node.connect(g); g.connect(dest || sfxGain);
    o.start(t); o.stop(t + dur + 0.03);
  }
  function noise(t, dur, vol, dest, ftype, f0, f1, q) {
    if (!ctx || !noiseBuf) return;
    var s = ctx.createBufferSource(); s.buffer = noiseBuf; s.loop = true;
    var bq = ctx.createBiquadFilter(); bq.type = ftype || "highpass"; bq.frequency.setValueAtTime(f0 || 1000, t);
    if (f1) bq.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur);
    bq.Q.value = q == null ? 0.9 : q;
    var g = envGain(t, vol, 0.003, dur, 0);
    s.connect(bq); bq.connect(g); g.connect(dest || sfxGain);
    s.start(t, Math.random() * 0.6); s.stop(t + dur + 0.02);
  }

  /* ---------------- music ---------------- */
  function startTrack(name) {
    playing = name; step = 0;
    if (ctx) nextTime = ctx.currentTime + 0.08;
  }
  A.music = function (name) {
    pending = name || "none";
    if (!ctx || ctx.state !== "running") return;
    if (pending === "none") { playing = "none"; return; }
    startTrack(pending);
  };
  A.setActive = function (on) {
    active = !!on;
    if (active && ctx && pending !== "none") startTrack(pending);
  };
  function schedule() {
    if (!ctx || ctx.state !== "running" || !active) return;
    if (playing === "none") { if (pending !== "none") startTrack(pending); return; }
    var tr = TRACKS[playing]; if (!tr) return;
    if (nextTime < ctx.currentTime - 0.4) nextTime = ctx.currentTime + 0.06;
    var spb = 60 / tr.bpm / 4;
    while (nextTime < ctx.currentTime + 0.14) {
      playStep(tr, step, nextTime);
      step = (step + 1) % 16;
      nextTime += spb;
    }
  }
  function playStep(tr, s, t) {
    var mg = musicGain, b = tr.bass[s], l = tr.lead[s];
    if (tr.kick[s]) {
      osc("sine", 128, 40, t, 0.16, 0.42, mg);
      noise(t, 0.025, 0.12, mg, "lowpass", 240, 100, 0.7);
    }
    if (tr.snare[s]) {
      noise(t, 0.12, 0.2, mg, "bandpass", 1900, 900, 1.1);
      osc("triangle", 185, 105, t, 0.1, 0.16, mg);
    }
    if (tr.hat[s]) noise(t, s % 2 ? 0.025 : 0.045, s % 2 ? 0.055 : 0.085, mg, "highpass", 6800, 7800, 0.8);
    if (b >= 0) {
      var bf = scaleNote(tr, b) * 0.5;
      osc(tr.heavy ? "sawtooth" : "square", bf, bf, t, 0.18, tr.heavy ? 0.19 : 0.14, mg, { type: "lowpass", f0: 520, f1: 360, q: 3.5 });
      osc("triangle", bf * 0.5, bf * 0.5, t, 0.2, 0.14, mg);
    }
    if (l >= 0) {
      var lf = scaleNote(tr, l) * 2;
      if (playing === "title") {
        osc("sine", lf, lf, t, 1.4, 0.12, mg);
        osc("sine", lf * 2.01, lf * 2, t, 1.0, 0.035, mg);
      } else if (playing === "level2") {
        osc("triangle", lf, lf, t, 0.24, 0.09, mg, { type: "lowpass", f0: 2400, f1: 900, q: 2 });
        osc("square", lf * 0.5, lf * 0.5, t, 0.22, 0.045, mg, { type: "lowpass", f0: 1400, q: 1 });
      } else if (playing === "ep3") {
        osc("sawtooth", lf, lf, t, 0.18, 0.065, mg, { type: "lowpass", f0: 2900, f1: 1100, q: 2.4 });
        osc("square", lf * 1.5, lf * 1.5, t + 0.05, 0.12, 0.03, mg, { type: "bandpass", f0: 1900, q: 2.2 });
      } else if (playing === "ep4") {
        osc("triangle", lf, lf, t, 0.32, 0.07, mg, { type: "bandpass", f0: 1100, f1: 2200, q: 1.8 });
        osc("sine", lf * 2.01, lf * 1.5, t + 0.08, 0.24, 0.04, mg);
      } else {
        osc("sawtooth", lf, lf, t, playing === "boss" ? 0.2 : 0.16, playing === "boss" ? 0.075 : 0.06, mg, { type: "lowpass", f0: playing === "boss" ? 3300 : 2300, f1: 1200, q: 2.5 });
      }
    }
    // sparse pad every bar
    if (s === 0) {
      var pf = freq(tr.root, tr.mood > 0.65 ? 7 : 3) * 0.5;
      if (playing === "title" || playing === "level2") {
        osc("sawtooth", pf, pf, t, 1.9, 0.028, mg, { type: "lowpass", f0: 360, f1: 520, q: 0.8 }, 0, -7);
        osc("sawtooth", pf * 1.004, pf * 1.004, t, 1.9, 0.028, mg, { type: "lowpass", f0: 360, f1: 520, q: 0.8 }, 0, 7);
      }
    }
    // boss alarm accents
    if (playing === "boss" && (s === 6 || s === 14)) osc("sawtooth", 392, 311, t, 0.22, 0.05, mg, { type: "bandpass", f0: 1300, q: 2.2 });
  }

  /* ---------------- sound effects ---------------- */
  var sfxFn = {
    railFire: function (t) { osc("sawtooth", 1400, 220, t, 0.24, 0.16, sfxGain, { type: "bandpass", f0: 2400, f1: 700, q: 2.4 }); osc("square", 420, 90, t, 0.2, 0.1, sfxGain, { type: "lowpass", f0: 1600, q: 1.4 }); noise(t, 0.22, 0.16, sfxGain, "highpass", 3600, 1400, 0.8); },
    cryoFire: function (t) { noise(t, 0.09, 0.16, sfxGain, "highpass", 2600, 4200, 0.7); osc("sine", 880, 620, t, 0.08, 0.05); },
    arcFire: function (t) { osc("sawtooth", 1500, 340, t, 0.18, 0.1, sfxGain, { type: "bandpass", f0: 2800, f1: 1200, q: 3 }); noise(t, 0.16, 0.13, sfxGain, "bandpass", 3200, 1600, 1.4); },
    cryoBoom: function (t) { noise(t, 0.4, 0.34, sfxGain, "bandpass", 1500, 220, 0.9); osc("sine", 220, 46, t, 0.32, 0.3); osc("triangle", 1300, 420, t, 0.22, 0.07); },
    jumpPad: function (t) { osc("sine", 180, 760, t, 0.24, 0.16); osc("triangle", 360, 1200, t + 0.03, 0.18, 0.06); noise(t, 0.14, 0.1, sfxGain, "bandpass", 1900, 3200, 1.6); },
    ui: function (t) { osc("square", 560, 760, t, 0.055, 0.07); },
    uiBack: function (t) { osc("square", 420, 280, t, 0.06, 0.06); },
    pistol: function (t) {
      noise(t, 0.09, 0.34, sfxGain, "bandpass", 1400, 500, 0.8);
      osc("sawtooth", 520, 110, t, 0.11, 0.26); osc("sine", 150, 55, t, 0.13, 0.28);
    },
    shotgun: function (t) {
      noise(t, 0.24, 0.5, sfxGain, "lowpass", 3400, 260, 0.9);
      osc("square", 190, 48, t, 0.2, 0.32); osc("sine", 95, 38, t, 0.24, 0.34);
      noise(t + 0.34, 0.05, 0.2, sfxGain, "bandpass", 1900, 900, 2.5);
      noise(t + 0.43, 0.06, 0.22, sfxGain, "bandpass", 1200, 700, 2.5);
    },
    repeater: function (t) {
      noise(t, 0.045, 0.2, sfxGain, "highpass", 900, 2400, 0.7);
      osc("sawtooth", 300, 120, t, 0.065, 0.16); osc("square", 680, 220, t, 0.045, 0.08);
    },
    spinup: function (t) { noise(t, 0.34, 0.08, sfxGain, "bandpass", 500, 2600, 2); osc("sawtooth", 90, 260, t, 0.34, 0.05); },
    empty: function (t) { osc("square", 150, 110, t, 0.035, 0.08); noise(t, 0.025, 0.08, sfxGain, "highpass", 2600, 2000, 1); },
    switch: function (t) { noise(t, 0.035, 0.16, sfxGain, "bandpass", 1700, 900, 2); osc("square", 250, 180, t, 0.04, 0.06); noise(t + 0.07, 0.04, 0.14, sfxGain, "bandpass", 1200, 700, 2); },
    hit: function (t) { noise(t, 0.055, 0.28, sfxGain, "bandpass", 900, 380, 1.2); osc("sine", 170, 80, t, 0.09, 0.18); },
    kill: function (t) {
      noise(t, 0.24, 0.3, sfxGain, "bandpass", 900, 180, 0.9);
      osc("sawtooth", 210, 42, t, 0.32, 0.18, sfxGain, { type: "lowpass", f0: 1500, f1: 300, q: 1.5 });
    },
    gib: function (t) {
      noise(t, 0.22, 0.34, sfxGain, "bandpass", 720, 190, 1.2);
      noise(t + 0.04, 0.16, 0.22, sfxGain, "bandpass", 1500, 480, 1.8);
      osc("sawtooth", 170, 48, t, 0.26, 0.2, sfxGain, { type: "lowpass", f0: 620, q: 1.3 });
    },
    hurt: function (t) { osc("sawtooth", 150, 64, t, 0.22, 0.26, sfxGain, { type: "lowpass", f0: 800, f1: 250, q: 1 }); noise(t, 0.12, 0.2, sfxGain, "lowpass", 900, 300, 0.8); },
    pickupHealth: function (t) { osc("sine", 392, 392, t, 0.1, 0.14); osc("sine", 523, 523, t + 0.08, 0.1, 0.14); osc("sine", 659, 659, t + 0.16, 0.16, 0.14); },
    pickupArmor: function (t) { osc("triangle", 720, 900, t, 0.08, 0.12); osc("triangle", 1080, 1250, t + 0.06, 0.14, 0.09); noise(t, 0.04, 0.08, sfxGain, "highpass", 3800, 5000, 1); },
    pickupAmmo: function (t) { noise(t, 0.03, 0.16, sfxGain, "bandpass", 1900, 900, 2); osc("square", 220, 180, t + 0.02, 0.05, 0.07); },
    weaponSwitch: function (t) { noise(t, 0.045, 0.18, sfxGain, "bandpass", 1500, 900, 2.2); osc("square", 190, 140, t + 0.03, 0.06, 0.07); },
    step: function (t) { noise(t, 0.05, 0.055, sfxGain, "lowpass", 300, 120, 0.8); osc("sine", 70, 42, t, 0.07, 0.06); },
    jump: function (t) { noise(t, 0.08, 0.07, sfxGain, "bandpass", 500, 900, 1); },
    wave: function (t) {
      osc("sawtooth", 196, 196, t, 0.26, 0.1, sfxGain, { type: "lowpass", f0: 900, q: 1.5 });
      osc("sawtooth", 233, 233, t + 0.26, 0.34, 0.1, sfxGain, { type: "lowpass", f0: 1100, q: 1.5 });
      noise(t, 0.1, 0.06, sfxGain, "bandpass", 1300, 700, 1);
    },
    waveClear: function (t) { [392, 523, 659].forEach(function (f, i) { osc("triangle", f, f, t + i * 0.085, 0.22, 0.11); }); },
    gate: function (t) {
      osc("sine", 76, 44, t, 0.5, 0.32); noise(t, 0.36, 0.22, sfxGain, "bandpass", 380, 120, 1.2);
      osc("triangle", 293, 440, t + 0.24, 0.4, 0.08); osc("sine", 587, 880, t + 0.3, 0.5, 0.05);
    },
    portal: function (t) { osc("sine", 196, 784, t, 0.5, 0.14); osc("triangle", 294, 1176, t + 0.05, 0.55, 0.08); noise(t, 0.5, 0.09, sfxGain, "bandpass", 430, 2900, 2); },
    orbFire: function (t) { osc("sawtooth", 520, 170, t, 0.2, 0.09, sfxGain, { type: "bandpass", f0: 900, f1: 360, q: 2.5 }); noise(t, 0.14, 0.08, sfxGain, "bandpass", 1600, 700, 2); },
    orbHit: function (t) { noise(t, 0.14, 0.22, sfxGain, "bandpass", 700, 240, 1.2); osc("sine", 150, 60, t, 0.16, 0.2); },
    bruteTele: function (t) { noise(t, 0.6, 0.16, sfxGain, "bandpass", 180, 620, 1.8); osc("sawtooth", 70, 120, t, 0.6, 0.14, sfxGain, { type: "lowpass", f0: 480, q: 1.5 }); },
    bruteCharge: function (t) { noise(t, 0.5, 0.22, sfxGain, "lowpass", 1400, 400, 0.8); osc("sawtooth", 110, 70, t, 0.5, 0.16, sfxGain, { type: "lowpass", f0: 700, q: 1.2 }); },
    bruteStun: function (t) { osc("triangle", 330, 190, t, 0.35, 0.14); noise(t, 0.12, 0.18, sfxGain, "bandpass", 2000, 900, 2); },
    bossRoar: function (t) {
      osc("sawtooth", 88, 42, t, 1.15, 0.26, sfxGain, { type: "lowpass", f0: 520, f1: 180, q: 2.5 }, 0.4, -8);
      osc("sawtooth", 92, 45, t, 1.15, 0.26, sfxGain, { type: "lowpass", f0: 520, f1: 180, q: 2.5 }, 0.4, 8);
      noise(t, 1.1, 0.22, sfxGain, "bandpass", 380, 130, 1.4);
    },
    bossSlam: function (t) { osc("sine", 110, 26, t, 0.7, 0.42); noise(t, 0.55, 0.36, sfxGain, "lowpass", 900, 110, 0.8); },
    bossVolley: function (t) { osc("sawtooth", 260, 130, t, 0.28, 0.12, sfxGain, { type: "bandpass", f0: 1200, q: 2 }); noise(t, 0.2, 0.12, sfxGain, "bandpass", 1500, 700, 1.5); },
    bossCoreHit: function (t) { osc("triangle", 980, 1300, t, 0.1, 0.12); osc("triangle", 1300, 1740, t + 0.07, 0.14, 0.09); noise(t, 0.05, 0.14, sfxGain, "bandpass", 2400, 1400, 2.5); },
    levelClear: function (t) {
      [262, 330, 392, 523, 659, 784].forEach(function (f, i) { osc("square", f, f, t + i * 0.11, 0.2, 0.075, sfxGain, { type: "lowpass", f0: 2200, q: 1 }); osc("triangle", f / 2, f / 2, t + i * 0.11, 0.24, 0.09); });
      noise(t, 0.6, 0.07, sfxGain, "highpass", 4000, 6000, 0.8);
    },
    victory: function (t) {
      [196, 262, 330, 392, 523, 659, 784, 1046].forEach(function (f, i) { osc("sawtooth", f, f, t + i * 0.13, 0.36, 0.07, sfxGain, { type: "lowpass", f0: 2600, f1: 1000, q: 1.4 }); osc("triangle", f / 2, f / 2, t + i * 0.13, 0.42, 0.12); });
    },
    death: function (t) { osc("sawtooth", 220, 38, t, 1.15, 0.26, sfxGain, { type: "lowpass", f0: 1500, f1: 160, q: 1.6 }); noise(t, 0.9, 0.22, sfxGain, "lowpass", 1200, 130, 0.9); },
    deny: function (t) { osc("square", 140, 110, t, 0.12, 0.08); osc("square", 120, 90, t + 0.12, 0.12, 0.07); },
    huskTell: function (t) { noise(t, 0.14, 0.1, sfxGain, "bandpass", 420, 260, 2.2); osc("sawtooth", 110, 180, t, 0.2, 0.09, sfxGain, { type: "lowpass", f0: 700, f1: 1200, q: 1.5 }); },
    spitTell: function (t) { osc("triangle", 330, 760, t, 0.42, 0.08, sfxGain, { type: "bandpass", f0: 900, f1: 1900, q: 2 }); osc("sine", 660, 1200, t + 0.05, 0.36, 0.045); },
    whoosh: function (t) { noise(t, 0.16, 0.14, sfxGain, "bandpass", 1300, 420, 1.4); },
    bossTele: function (t) { osc("sawtooth", 70, 130, t, 0.82, 0.14, sfxGain, { type: "lowpass", f0: 480, f1: 900, q: 1.6 }); noise(t, 0.8, 0.09, sfxGain, "bandpass", 220, 640, 1.6); },
    levelStart: function (t) {
      noise(t, 0.55, 0.16, sfxGain, "lowpass", 900, 180, 0.9);
      osc("sine", 82, 42, t, 0.6, 0.3);
      osc("sawtooth", 110, 220, t + 0.22, 0.5, 0.09, sfxGain, { type: "lowpass", f0: 1300, q: 1.6 });
      osc("square", 440, 880, t + 0.52, 0.16, 0.07, sfxGain, { type: "lowpass", f0: 2200, q: 1 });
    },
    bossIntro: function (t) {
      osc("sawtooth", 62, 34, t, 1.5, 0.3, sfxGain, { type: "lowpass", f0: 420, f1: 140, q: 2.4 }, 0.35, -9);
      osc("sawtooth", 66, 36, t, 1.5, 0.3, sfxGain, { type: "lowpass", f0: 420, f1: 140, q: 2.4 }, 0.35, 9);
      noise(t, 1.4, 0.24, sfxGain, "bandpass", 300, 90, 1.3);
      osc("sine", 46, 24, t + 1.1, 0.7, 0.42);
      noise(t + 1.1, 0.5, 0.3, sfxGain, "lowpass", 700, 100, 0.8);
    },
    barrelHit: function (t) { noise(t, 0.05, 0.2, sfxGain, "bandpass", 1600, 700, 2.2); osc("square", 220, 150, t, 0.06, 0.1); },
    explosion: function (t) {
      noise(t, 0.85, 0.55, sfxGain, "lowpass", 2200, 70, 0.8);
      osc("sine", 120, 24, t, 0.75, 0.5);
      osc("sawtooth", 90, 28, t, 0.5, 0.22, sfxGain, { type: "lowpass", f0: 800, f1: 120, q: 1.2 });
      noise(t + 0.06, 0.5, 0.2, sfxGain, "bandpass", 900, 200, 0.8);
    },
    secret: function (t) { [523, 659, 784, 1046].forEach(function (f, i) { osc("triangle", f, f, t + i * 0.07, 0.2, 0.1); }); },
    gauntlet: function (t) { noise(t, 0.09, 0.16, sfxGain, "bandpass", 900, 320, 1.4); osc("sine", 150, 60, t, 0.12, 0.18); },
    gauntletHit: function (t) { noise(t, 0.12, 0.3, sfxGain, "lowpass", 1300, 260, 1.1); osc("square", 130, 50, t, 0.13, 0.22); },
    ripper: function (t) { noise(t, 0.085, 0.13, sfxGain, "bandpass", 1500 + Math.random() * 500, 700, 2.2); osc("sawtooth", 74 + Math.random() * 14, 92, t, 0.09, 0.1, sfxGain, { type: "lowpass", f0: 820, q: 2 }); },
    ripperHit: function (t) { noise(t, 0.12, 0.3, sfxGain, "bandpass", 1100, 300, 1.2); osc("sawtooth", 170, 64, t, 0.14, 0.18, sfxGain, { type: "lowpass", f0: 900, q: 1.4 }); },
    twin: function (t) {
      noise(t, 0.3, 0.56, sfxGain, "lowpass", 3600, 240, 0.9);
      osc("square", 170, 44, t, 0.24, 0.34); osc("sine", 86, 34, t, 0.3, 0.36);
      noise(t + 0.05, 0.16, 0.24, sfxGain, "lowpass", 2200, 500, 0.9);
      noise(t + 0.46, 0.06, 0.18, sfxGain, "bandpass", 1400, 800, 2.4);
    },
    rocketFire: function (t) { noise(t, 0.4, 0.3, sfxGain, "bandpass", 1300, 280, 1.1); osc("sawtooth", 260, 70, t, 0.38, 0.2, sfxGain, { type: "lowpass", f0: 1400, f1: 300, q: 1.4 }); },
    rocketBoom: function (t) {
      noise(t, 0.8, 0.58, sfxGain, "lowpass", 2400, 64, 0.8); osc("sine", 112, 22, t, 0.7, 0.52);
      osc("sawtooth", 84, 26, t, 0.5, 0.22, sfxGain, { type: "lowpass", f0: 900, f1: 110, q: 1.2 }); noise(t + 0.05, 0.5, 0.2, sfxGain, "bandpass", 1000, 220, 0.8);
    },
    plasmaFire: function (t) { osc("sawtooth", 940, 300, t, 0.13, 0.13, sfxGain, { type: "bandpass", f0: 1700, f1: 800, q: 3 }); noise(t, 0.07, 0.11, sfxGain, "highpass", 2400, 4200, 1); },
    plasmaHit: function (t) { noise(t, 0.1, 0.2, sfxGain, "bandpass", 2100, 700, 2); osc("triangle", 520, 180, t, 0.1, 0.13); },
    sunfireFire: function (t) { osc("sawtooth", 120, 880, t, 0.42, 0.22, sfxGain, { type: "bandpass", f0: 600, f1: 2800, q: 2.4 }); noise(t, 0.5, 0.24, sfxGain, "bandpass", 400, 2600, 1.6); osc("sine", 60, 30, t + 0.4, 0.4, 0.4); },
    bfgBoom: function (t) {
      noise(t, 1.1, 0.6, sfxGain, "lowpass", 2800, 54, 0.8); osc("sine", 96, 20, t, 0.9, 0.56);
      osc("sawtooth", 700, 60, t, 0.6, 0.22, sfxGain, { type: "lowpass", f0: 2400, f1: 200, q: 1.6 });
      [523, 784, 1046, 1568].forEach(function (f, i) { osc("triangle", f, f * 0.5, t + i * 0.05, 0.5, 0.09); });
    },
    enemyShot: function (t) { noise(t, 0.07, 0.2, sfxGain, "bandpass", 1200, 520, 1.1); osc("square", 300, 110, t, 0.07, 0.1); },
    enemyShotgun: function (t) { noise(t, 0.2, 0.34, sfxGain, "lowpass", 2400, 280, 0.9); osc("square", 170, 52, t, 0.16, 0.2); },
    impCast: function (t) { osc("sawtooth", 420, 180, t, 0.24, 0.12, sfxGain, { type: "bandpass", f0: 1000, f1: 480, q: 2.4 }); noise(t, 0.18, 0.09, sfxGain, "bandpass", 1400, 600, 2); },
    knightCast: function (t) { osc("sawtooth", 180, 86, t, 0.5, 0.18, sfxGain, { type: "lowpass", f0: 700, f1: 300, q: 1.8 }); noise(t, 0.36, 0.14, sfxGain, "bandpass", 560, 240, 1.4); },
    gazerCast: function (t) { osc("triangle", 660, 1320, t, 0.26, 0.09, sfxGain, { type: "bandpass", f0: 1300, f1: 2300, q: 2.2 }); osc("sine", 880, 330, t + 0.08, 0.24, 0.07); },
    mortarFire: function (t) { noise(t, 0.24, 0.28, sfxGain, "lowpass", 1200, 240, 0.9); osc("sine", 130, 48, t, 0.3, 0.3); },
    skullChatter: function (t) { for (var i = 0; i < 4; i++) osc("square", 900 + i * 60, 620, t + i * 0.045, 0.035, 0.06, sfxGain, { type: "highpass", f0: 700, q: 1 }); },
    houndGrowl: function (t) { osc("sawtooth", 96, 62, t, 0.42, 0.16, sfxGain, { type: "lowpass", f0: 460, f1: 220, q: 2 }); noise(t, 0.36, 0.11, sfxGain, "bandpass", 320, 160, 1.6); },
    gunnerSpin: function (t) { noise(t, 0.5, 0.1, sfxGain, "bandpass", 480, 2400, 2); osc("sawtooth", 84, 230, t, 0.5, 0.07); },
    doorOpen: function (t) { noise(t, 0.32, 0.2, sfxGain, "bandpass", 420, 170, 1.2); osc("sine", 92, 48, t, 0.36, 0.22); osc("square", 180, 240, t + 0.24, 0.08, 0.06); },
    doorLocked: function (t) { osc("square", 150, 120, t, 0.09, 0.1); osc("square", 120, 96, t + 0.11, 0.12, 0.09); noise(t, 0.05, 0.08, sfxGain, "bandpass", 900, 500, 2); },
    keyPickup: function (t) { [660, 880, 1320].forEach(function (f, i) { osc("triangle", f, f, t + i * 0.07, 0.16, 0.12); }); },
    weaponPickup: function (t) { noise(t, 0.06, 0.18, sfxGain, "bandpass", 1700, 800, 2.2); osc("square", 240, 200, t + 0.03, 0.06, 0.08); osc("sawtooth", 330, 660, t + 0.1, 0.2, 0.09, sfxGain, { type: "lowpass", f0: 1800, q: 1.4 }); },
    powerup: function (t) { osc("sawtooth", 220, 880, t, 0.4, 0.14, sfxGain, { type: "bandpass", f0: 800, f1: 2400, q: 2 }); osc("triangle", 440, 1320, t + 0.1, 0.4, 0.1); },
    supercharge: function (t) { [392, 523, 659, 1046].forEach(function (f, i) { osc("sine", f, f, t + i * 0.06, 0.3, 0.13); }); noise(t, 0.4, 0.07, sfxGain, "highpass", 3800, 6200, 0.8); },
    armorHit: function (t) { noise(t, 0.06, 0.14, sfxGain, "bandpass", 2400, 1400, 2.6); osc("triangle", 640, 420, t, 0.08, 0.07); },
    invuln: function (t) { osc("square", 330, 660, t, 0.3, 0.08, sfxGain, { type: "bandpass", f0: 1500, q: 2 }); osc("sine", 990, 990, t + 0.05, 0.4, 0.08); },
    hazmat: function (t) { noise(t, 0.28, 0.12, sfxGain, "bandpass", 900, 1700, 1.8); osc("triangle", 280, 380, t, 0.3, 0.1); },
    berserk: function (t) { osc("sawtooth", 110, 320, t, 0.34, 0.2, sfxGain, { type: "lowpass", f0: 900, f1: 1800, q: 2 }); noise(t, 0.3, 0.14, sfxGain, "bandpass", 700, 1300, 1.4); },
    mapToggle: function (t) { osc("square", 520, 620, t, 0.04, 0.06); },
    storyAdvance: function (t) { osc("sawtooth", 98, 74, t, 0.5, 0.1, sfxGain, { type: "lowpass", f0: 500, q: 1.4 }); noise(t, 0.45, 0.07, sfxGain, "bandpass", 360, 180, 1.1); }
  };
  A.sfx = function (name) {
    if (!ctx || ctx.state !== "running" || muted || !active) return;
    var fn = sfxFn[name] || sfxFn[name === "weaponSwitch" ? "switch" : ""];
    if (!fn) return;
    try { fn(ctx.currentTime + 0.005); } catch (e) {}
  };
  A.pump = function () { /* place holder so old call sites never fail */ };
  window.addEventListener("storage", function (e) { if (e.key === "ug.mute") { readMute(); applyMute(); } });
  document.addEventListener("visibilitychange", function () { A.setActive(!document.hidden); });
  applyMute();
  IW.Audio = A;
})();
