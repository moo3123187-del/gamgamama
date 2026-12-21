/* Crownbreakers — synthesized music and sound effects. No audio files. */
(function () {
  "use strict";
  var AC = window.AudioContext || window.webkitAudioContext;
  var ctx = null, master = null, musicBus = null, sfxBus = null, noiseBuf = null;
  var muted = false;
  try { muted = localStorage.getItem("ug.mute") === "true"; } catch (e) {}
  var paused = false, trackName = null, timer = null, step = 0, nextTime = 0;
  var TRACKS = {
    title: {
      bpm: 100, root: 62, vol: 0.15,
      chords: [[0, 4, 7], [5, 9, 12], [3, 7, 10], [7, 11, 14]],
      melody: [12, null, 7, 9, 12, null, 7, null, 9, null, 5, 7, 9, null, 4, null, 7, null, 4, 5, 7, null, 9, null, 11, null, 7, 4, 7, null, null, null],
      bass: [0, null, 0, 7, 0, null, 7, null, 5, null, 5, 12, 5, null, 12, null, 3, null, 3, 10, 3, null, 10, null, 7, null, 7, 4, 7, null, 4, null],
      drums: "k...h...s...h...k...h...s...h.k...h...s...h...k...h...s.h.h..."
    },
    map: {
      bpm: 88, root: 60, vol: 0.13,
      chords: [[0, 4, 7], [5, 9, 12], [3, 7, 10], [7, 11, 14]],
      melody: [7, null, null, 9, 12, null, 9, null, 5, null, null, 7, 9, null, 7, null, 4, null, null, 5, 7, null, 5, null, 11, null, 7, null, 4, null, null, null],
      bass: [0, null, null, 7, null, null, 0, null, 5, null, null, 12, null, null, 5, null, 3, null, null, 10, null, null, 3, null, 7, null, null, 4, null, null, 7, null],
      drums: "k.......h.......s.......h...h...k.......h.......s.......h......."
    },
    stage0: {
      bpm: 118, root: 62, vol: 0.15,
      chords: [[0, 4, 7], [7, 11, 14], [5, 9, 12], [0, 4, 7]],
      melody: [12, null, 7, 12, 9, null, 7, 9, 14, null, 11, 14, 12, null, 9, null, 12, null, 9, 12, 14, null, 12, 9, 7, null, 9, 11, 12, null, 7, null],
      bass: [0, 0, null, 0, 7, null, 0, null, 7, 7, null, 7, 14, null, 7, null, 5, 5, null, 5, 12, null, 5, null, 0, 0, null, 0, 7, null, 12, null],
      drums: "k.h.s.h.k.h.s.h.k.h.s.h.k.k.s.h."
    },
    stage1: {
      bpm: 108, root: 57, vol: 0.15,
      chords: [[0, 3, 7], [5, 8, 12], [3, 7, 10], [7, 10, 14]],
      melody: [12, null, 15, 12, 10, null, 7, null, 12, null, 10, 7, 5, null, 7, null, 10, null, 12, 15, 17, null, 15, null, 12, null, 10, 7, 10, null, 7, null],
      bass: [0, null, 0, 0, 7, null, 0, null, 5, null, 5, 5, 12, null, 5, null, 3, null, 3, 3, 10, null, 3, null, 7, null, 7, 10, 7, null, 3, null],
      drums: "k...h.h.s...h...k...h.h.s...h.h.k...h.h.s...h...k...h.h.s.h.h.h."
    },
    stage2: {
      bpm: 126, root: 55, vol: 0.15,
      chords: [[0, 3, 7], [7, 10, 14], [5, 8, 12], [0, 3, 7]],
      melody: [12, 12, null, 10, 12, null, 15, 12, 14, null, 12, 10, 7, null, 10, 12, 17, null, 15, 14, 12, null, 10, 12, 15, null, 12, 10, 7, null, 5, 7],
      bass: [0, 0, 7, 0, 0, 7, 0, null, 7, 7, 14, 7, 7, 14, 7, null, 5, 5, 12, 5, 5, 12, 5, null, 0, 0, 7, 0, 10, 7, 0, null],
      drums: "k.h.s.hhk.h.s.h.k.h.s.hhk.k.s.hh"
    },
    stage3: {
      bpm: 132, root: 53, vol: 0.15,
      chords: [[0, 3, 7], [8, 12, 15], [5, 8, 12], [7, 10, 14]],
      melody: [12, null, 12, 15, 17, null, 15, 12, 20, null, 17, 15, 12, null, 10, 12, 17, null, 15, 12, 10, null, 8, 10, 15, null, 12, 10, 7, null, 10, 12],
      bass: [0, 0, 0, 7, 0, 0, 7, 0, 8, 8, 8, 15, 8, 8, 15, 8, 5, 5, 5, 12, 5, 5, 12, 5, 7, 7, 7, 14, 7, 10, 12, 14],
      drums: "k.hks.hhk.hks.hhk.hks.hhk.kks.hh"
    },
    boss: {
      bpm: 144, root: 50, vol: 0.17,
      chords: [[0, 3, 7], [0, 3, 7], [8, 12, 15], [7, 10, 14]],
      melody: [12, 12, 15, 12, 17, null, 15, 12, 18, null, 17, 15, 12, 15, 12, null, 20, 20, 17, 15, 12, null, 15, 17, 18, null, 17, 15, 14, 12, 10, 12],
      bass: [0, 0, 12, 0, 0, 12, 0, 0, 0, 0, 12, 0, 7, 0, 12, 0, 8, 8, 20, 8, 8, 20, 8, 8, 7, 7, 19, 7, 10, 12, 14, 15],
      drums: "k.hks.hhk.hks.hhk.hks.hhk.kks.hhk.hks.hhk.hks.hhk.hks.hhk.kks.hh"
    }
  };
  /* New campaign tracks: compact generated melodies over hand-picked chords. */
  function genTrack(bpm, root, chords, seed, drums, vol) {
    var s = (seed >>> 0) || 1, r = function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
    var sc = [0, 2, 4, 7, 9, 12, 14, 16, 19, 12, 7, 5], mel = [], bass = [];
    for (var i = 0; i < 32; i++) {
      mel.push(r() < 0.3 ? null : sc[Math.floor(r() * sc.length)]);
      if (i % 2 === 0) bass.push(r() < 0.2 ? null : i % 8 === 0 ? 0 : i % 8 === 4 ? 7 : r() < 0.5 ? 12 : 0);
      else bass.push(r() < 0.75 ? null : 7);
    }
    return { bpm: bpm, root: root, vol: vol || 0.15, chords: chords, melody: mel, bass: bass, drums: drums };
  }
  TRACKS.forest = genTrack(112, 64, [[0, 4, 7], [5, 9, 12], [7, 11, 14], [2, 5, 9]], 7, "k.h.s.h.k.h.s.h.k.k.s.h.k.h.s.h.");
  TRACKS.swamp = genTrack(102, 56, [[0, 3, 7], [8, 12, 15], [5, 8, 12], [7, 10, 14]], 21, "k...h..hs...h...k...h..hs...h.h.");
  TRACKS.dunes = genTrack(122, 58, [[0, 4, 7], [7, 11, 14], [8, 12, 15], [0, 4, 7]], 33, "k.h.s.h.k.h.s.hhk.h.s.h.k.k.s.h.");
  TRACKS.frost = genTrack(96, 61, [[0, 3, 7], [5, 8, 12], [3, 7, 10], [10, 14, 17]], 44, "k.......h...s...k.......h...s.h.");
  TRACKS.forge = genTrack(138, 48, [[0, 3, 7], [0, 3, 7], [8, 12, 15], [7, 10, 14]], 55, "k.hks.hhk.hks.hhk.hks.hhk.kks.hh");
  TRACKS.sky = genTrack(124, 60, [[0, 4, 7], [9, 12, 16], [5, 9, 12], [7, 11, 14]], 66, "k.h.s.h.k.h.s.hhk.h.s.h.k.h.s.hh");
  TRACKS.spire = genTrack(110, 54, [[0, 3, 7], [8, 12, 15], [10, 14, 17], [7, 10, 14]], 77, "k.h.s.h.k.h.s.h.k.k.s.h.k.hks.hh");
  TRACKS.arena = genTrack(140, 57, [[0, 4, 7], [7, 11, 14], [5, 9, 12], [0, 4, 7]], 88, "k.hks.hhk.hks.hhk.hks.hhk.kks.hh");
  TRACKS.wizard = genTrack(150, 49, [[0, 3, 7], [8, 12, 15], [5, 8, 12], [7, 10, 14]], 99, "k.hks.hhk.hks.hhk.hks.hhk.kks.hhk.hks.hhk.hks.hhk.hks.hhk.kks.hh");
  TRACKS.victory = genTrack(104, 65, [[0, 4, 7], [5, 9, 12], [7, 11, 14], [0, 4, 7]], 111, "k...h...s...h...k...h...s.h.h...");
  /* Expansion tracks: the grotto, the foundry, the night garden, the aurora and the horde. */
  TRACKS.grotto = genTrack(108, 55, [[0, 3, 7], [5, 8, 12], [8, 12, 15], [7, 10, 14]], 123, "k...h...s...h.k...h..hs...h.h.");
  TRACKS.foundry = genTrack(144, 50, [[0, 3, 7], [5, 8, 12], [7, 10, 14], [0, 3, 7]], 134, "k.hks.hhk.hks.hhk.hks.hhk.kks.hhk");
  TRACKS.garden = genTrack(100, 62, [[0, 3, 7], [8, 12, 15], [5, 8, 12], [10, 14, 17]], 145, "k.....h...s...h.k.....h..hs...h.");
  TRACKS.aurora = genTrack(116, 60, [[0, 4, 7], [7, 11, 14], [5, 9, 12], [2, 5, 9]], 156, "k..h..s..h..s.h.k..h..s..h..s.h.");
  TRACKS.horde = genTrack(152, 52, [[0, 3, 7], [8, 12, 15], [10, 14, 17], [7, 10, 14]], 167, "k.hks.hhk.hks.hhk.hks.hhk.kks.hhk.hks.hhk.hks.hhk.hks.hhk.kks.hhk");
  function midi(n) { return 440 * Math.pow(2, (n - 69) / 12); }
  function ensure() {
    if (ctx || !AC) return !!ctx;
    try {
      ctx = new AC();
      master = ctx.createGain(); master.gain.value = muted ? 0 : 0.8; master.connect(ctx.destination);
      musicBus = ctx.createGain(); musicBus.gain.value = 0.9; musicBus.connect(master);
      sfxBus = ctx.createGain(); sfxBus.gain.value = 0.95; sfxBus.connect(master);
      var len = Math.floor(ctx.sampleRate * 1.2), buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0);
      for (var i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      noiseBuf = buf;
      if (window.__arcadeAudio && typeof window.__arcadeAudio.setMuted === "function") {
        try { window.__arcadeAudio.setMuted(muted); } catch (e) {}
      }
      if (ctx.state === "suspended" && !muted) { try { ctx.resume(); } catch (e) {} }
      if (timer === null) timer = setInterval(schedule, 55);
      if (trackName) startTrack(trackName);
    } catch (e) { ctx = null; }
    return !!ctx;
  }
  function resume() {
    if (!ensure()) return;
    if (ctx.state === "suspended" && !muted) { try { ctx.resume(); } catch (e) {} }
  }
  function setMuted(on, save) {
    muted = !!on;
    if (master && ctx) { try { master.gain.setTargetAtTime(muted ? 0 : 0.8, ctx.currentTime, 0.02); } catch (e) { master.gain.value = muted ? 0 : 0.8; } }
    if (window.__arcadeAudio && typeof window.__arcadeAudio.setMuted === "function") {
      try { window.__arcadeAudio.setMuted(muted); } catch (e) {}
    }
    if (save !== false) { try { localStorage.setItem("ug.mute", muted ? "true" : "false"); } catch (e) {} }
    return muted;
  }
  /* ---------- synth primitives ---------- */
  function envGain(t0, a, d, peak, sustain) {
    var g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(peak, t0 + a);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0001, sustain == null ? 0.0001 : sustain), t0 + a + d);
    return g;
  }
  function tone(freq, t0, dur, type, vol, slideTo, filterFreq, dest) {
    if (!ctx) return;
    try {
      var o = ctx.createOscillator(), g = ctx.createGain();
      o.type = type || "triangle";
      o.frequency.setValueAtTime(Math.max(20, freq), t0);
      if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(vol, t0 + Math.min(0.015, dur * 0.25));
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      if (filterFreq) {
        var f = ctx.createBiquadFilter(); f.type = "lowpass"; f.frequency.setValueAtTime(filterFreq, t0);
        o.connect(f); f.connect(g);
      } else o.connect(g);
      g.connect(dest || sfxBus);
      o.start(t0); o.stop(t0 + dur + 0.03);
    } catch (e) {}
  }
  function noise(t0, dur, vol, type, freq, q, slideTo, dest) {
    if (!ctx || !noiseBuf) return;
    try {
      var s = ctx.createBufferSource(); s.buffer = noiseBuf;
      var f = ctx.createBiquadFilter(); f.type = type || "bandpass"; f.frequency.setValueAtTime(freq || 1200, t0); f.Q.value = q || 0.8;
      if (slideTo) f.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t0 + dur);
      var g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t0); g.gain.linearRampToValueAtTime(vol, t0 + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      s.connect(f); f.connect(g); g.connect(dest || sfxBus);
      s.start(t0, Math.random() * 0.5); s.stop(t0 + dur + 0.03);
    } catch (e) {}
  }
  /* ---------- music scheduler ---------- */
  function startTrack(name) {
    trackName = name; step = 0;
    if (ctx) nextTime = ctx.currentTime + 0.08;
  }
  function setMusic(name) {
    if (trackName === name) { if (ctx && !paused) startTrack(name); return; }
    trackName = name;
    if (ctx) nextTime = ctx.currentTime + 0.08;
    step = 0;
  }
  function pauseMusic() {
    paused = true;
    if (musicBus && ctx) { try { musicBus.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.03); } catch (e) {} }
  }
  function resumeMusic() {
    paused = false;
    if (musicBus && ctx) { try { musicBus.gain.setTargetAtTime(0.9, ctx.currentTime, 0.05); } catch (e) {} }
    if (ctx) nextTime = ctx.currentTime + 0.08;
  }
  function schedule() {
    if (!ctx || paused || !trackName || ctx.state !== "running" || muted) return;
    var tr = TRACKS[trackName]; if (!tr) return;
    var stepDur = 60 / tr.bpm / 2;
    if (nextTime < ctx.currentTime - 0.25) nextTime = ctx.currentTime + 0.05;
    while (nextTime < ctx.currentTime + 0.14) {
      var s = step % 32, bar = Math.floor(s / 8), chord = tr.chords[bar % tr.chords.length];
      var t = nextTime;
      if (s % 8 === 0) {
        for (var c = 0; c < 3; c++) {
          var f = midi(tr.root + chord[c]);
          tone(f, t, stepDur * 7.6, "triangle", 0.035 * tr.vol / 0.15, null, 1400, musicBus);
          tone(f * 2, t, stepDur * 7.2, "sine", 0.018 * tr.vol / 0.15, null, 2200, musicBus);
        }
      }
      var m = tr.melody[s];
      if (m != null) {
        var mf = midi(tr.root + chord[0] + m);
        tone(mf, t, stepDur * 1.7, "triangle", 0.11 * tr.vol / 0.15, null, 2600, musicBus);
        tone(mf * 2, t, stepDur * 0.9, "sine", 0.035 * tr.vol / 0.15, null, 3200, musicBus);
      }
      var b = tr.bass[s];
      if (b != null) {
        var bf = midi(tr.root - 24 + chord[0] + b);
        tone(bf, t, stepDur * 1.6, "sawtooth", 0.13 * tr.vol / 0.15, null, 420, musicBus);
        tone(bf, t, stepDur * 1.4, "triangle", 0.09 * tr.vol / 0.15, null, 300, musicBus);
      }
      var d = tr.drums[s % tr.drums.length];
      if (d === "k") { tone(120, t, 0.16, "sine", 0.22 * tr.vol / 0.15, 42, null, musicBus); noise(t, 0.03, 0.06, "lowpass", 300, 0.6, null, musicBus); }
      else if (d === "s") { noise(t, 0.11, 0.12 * tr.vol / 0.15, "bandpass", 1700, 0.7, null, musicBus); tone(190, t, 0.07, "triangle", 0.06, 120, null, musicBus); }
      else if (d === "h") { noise(t, 0.035, 0.055 * tr.vol / 0.15, "highpass", 6500, 0.7, null, musicBus); }
      nextTime += stepDur; step++;
    }
  }
  /* ---------- sound effects ---------- */
  function sfx(name, opt) {
    if (!ctx || muted) return;
    if (ctx.state === "suspended") { try { ctx.resume(); } catch (e) {} }
    var t = ctx.currentTime + 0.005, p = (opt && opt.pitch) || 1;
    try {
      switch (name) {
        case "click": tone(620 * p, t, 0.06, "square", 0.08, 760 * p, 2200); break;
        case "confirm": tone(520, t, 0.08, "triangle", 0.12, 780, 2600); tone(780, t + 0.07, 0.12, "triangle", 0.1, 1040, 3000); break;
        case "deny": tone(160, t, 0.16, "square", 0.08, 110, 700); break;
        case "swing": noise(t, 0.13, 0.16, "bandpass", 1300, 1.2, 380); break;
        case "swing2": noise(t, 0.16, 0.2, "bandpass", 900, 1.0, 240); tone(220, t, 0.1, "sawtooth", 0.05, 120, 800); break;
        case "hit": noise(t, 0.09, 0.22, "bandpass", 900, 0.8, 300); tone(150 * p, t, 0.12, "sine", 0.26, 55, null); break;
        case "heavy": noise(t, 0.18, 0.3, "lowpass", 700, 0.7, 160); tone(110, t, 0.24, "sine", 0.34, 38, null); tone(70, t + 0.02, 0.2, "triangle", 0.16, 30, null); break;
        case "clang": tone(980, t, 0.16, "triangle", 0.12, 760, 5000); tone(1460, t, 0.12, "square", 0.05, 1100, 5000); noise(t, 0.05, 0.1, "highpass", 4200, 1); break;
        case "guard": tone(420, t, 0.1, "square", 0.08, 300, 1400); noise(t, 0.06, 0.12, "bandpass", 1800, 1.2); break;
        case "coin": tone(1320 * p, t, 0.07, "sine", 0.12, 1320 * p, null); tone(1760 * p, t + 0.055, 0.12, "sine", 0.12, 1760 * p, null); break;
        case "gem": tone(880, t, 0.08, "triangle", 0.11); tone(1108, t + 0.06, 0.08, "triangle", 0.11); tone(1318, t + 0.12, 0.16, "triangle", 0.12); break;
        case "heal": tone(440, t, 0.14, "sine", 0.12, 660, null); tone(660, t + 0.11, 0.2, "sine", 0.11, 880, null); break;
        case "mana": tone(620, t, 0.1, "sine", 0.1, 930, null); tone(930, t + 0.08, 0.14, "triangle", 0.07, 1240, null); break;
        case "jump": tone(260, t, 0.13, "square", 0.07, 540, 1800); break;
        case "land": noise(t, 0.08, 0.12, "lowpass", 420, 0.7); break;
        case "dodge": noise(t, 0.2, 0.16, "bandpass", 700, 0.9, 2200); break;
        case "hurt": tone(190, t, 0.2, "sawtooth", 0.16, 85, 900); noise(t, 0.12, 0.16, "bandpass", 700, 0.8, 250); break;
        case "enemyDie": tone(320, t, 0.16, "square", 0.09, 110, 1400); noise(t, 0.16, 0.14, "bandpass", 1000, 0.8, 300); break;
        case "bossHurt": tone(140, t, 0.14, "sawtooth", 0.14, 90, 700); noise(t, 0.1, 0.14, "bandpass", 600, 0.8); break;
        case "bossRoar": tone(95, t, 0.7, "sawtooth", 0.22, 52, 650); tone(140, t + 0.05, 0.6, "square", 0.08, 70, 500); noise(t, 0.65, 0.16, "lowpass", 500, 0.8, 180); break;
        case "arrow": noise(t, 0.12, 0.12, "highpass", 2600, 0.9, 900); tone(900, t, 0.09, "triangle", 0.05, 480, 2400); break;
        case "magic": tone(440, t, 0.12, "triangle", 0.12, 880, 3000); tone(660, t + 0.07, 0.16, "sine", 0.12, 1320, 3600); noise(t, 0.3, 0.1, "bandpass", 1800, 1.2, 4200); break;
        case "explode": noise(t, 0.42, 0.3, "lowpass", 900, 0.7, 120); tone(90, t, 0.4, "sine", 0.32, 32, null); break;
        case "levelup": [523, 659, 784, 1046].forEach(function (f, i) { tone(f, t + i * 0.075, 0.22, "triangle", 0.11, null, 3200); }); break;
        case "fanfare": [523, 659, 784, 1046, 1318].forEach(function (f, i) { tone(f, t + i * 0.11, 0.34, "triangle", 0.13, null, 3400); tone(f / 2, t + i * 0.11, 0.3, "square", 0.04, null, 1200); }); break;
        case "stage": [392, 523, 659, 784].forEach(function (f, i) { tone(f, t + i * 0.09, 0.3, "triangle", 0.12, null, 3000); }); break;
        case "warp": tone(220, t, 0.25, "sine", 0.1, 880, 2400); noise(t, 0.25, 0.08, "bandpass", 900, 1.4, 3000); break;
        case "intro": [392, 523, 659, 880].forEach(function (f, i) { tone(f, t + i * 0.12, 0.42, "triangle", 0.12, null, 3200); tone(f / 2, t + i * 0.12, 0.36, "sine", 0.1, null, 900); }); noise(t + 0.5, 0.5, 0.1, "bandpass", 2400, 0.8, 5200); break;
        case "bossCard": tone(65, t, 1.0, "sawtooth", 0.24, 46, 480); tone(98, t + 0.06, 0.9, "square", 0.08, 68, 420); tone(130, t + 0.12, 0.8, "sawtooth", 0.1, 88, 520); noise(t, 0.9, 0.16, "lowpass", 420, 0.8, 160); break;
        case "combo": tone(660 * p, t, 0.08, "triangle", 0.11, 990 * p, 3200); tone(990 * p, t + 0.06, 0.14, "triangle", 0.09, 1320 * p, 3600); break;
        case "potion": tone(300, t, 0.08, "sine", 0.13, 520, null); tone(520, t + 0.08, 0.1, "sine", 0.11, 760, null); tone(760, t + 0.16, 0.14, "triangle", 0.08, 980, null); noise(t + 0.02, 0.2, 0.05, "bandpass", 1500, 1.6, 2600); break;
        case "cheer": [523, 659, 784, 1046].forEach(function (f, i) { tone(f, t + i * 0.055, 0.2, "triangle", 0.08, null, 3400); }); break;
        case "skip": tone(480, t, 0.07, "triangle", 0.09, 720, 2600); break;
        case "block": noise(t, 0.08, 0.2, "lowpass", 600, 0.8, 300); tone(180, t, 0.12, "square", 0.12, 120, 900); break;
        case "parry": tone(880, t, 0.1, "triangle", 0.16, 1320, 5000); tone(1320, t + 0.05, 0.18, "triangle", 0.12, 1760, 5200); noise(t, 0.08, 0.14, "highpass", 3800, 1); break;
        case "throw": noise(t, 0.2, 0.2, "bandpass", 800, 0.9, 2400); tone(240, t, 0.18, "sawtooth", 0.08, 480, 1400); break;
        case "revive": [392, 523, 659, 784, 1046].forEach(function (f, i) { tone(f, t + i * 0.07, 0.26, "triangle", 0.12, null, 3400); }); noise(t, 0.5, 0.08, "bandpass", 2000, 1.2, 4200); break;
        case "buy": tone(880, t, 0.06, "triangle", 0.12); tone(1174, t + 0.06, 0.1, "triangle", 0.12); tone(1568, t + 0.12, 0.16, "triangle", 0.1); break;
        case "equip": tone(520, t, 0.08, "square", 0.07, 700, 2200); noise(t, 0.05, 0.08, "bandpass", 2000, 1.4); break;
        case "fire": noise(t, 0.3, 0.2, "bandpass", 700, 0.7, 2400); tone(180, t, 0.25, "sawtooth", 0.1, 70, 900); break;
        case "ice": tone(1560, t, 0.12, "triangle", 0.09, 2100, 6000); tone(2100, t + 0.06, 0.16, "sine", 0.07, 2600, 6000); noise(t, 0.14, 0.08, "highpass", 5000, 1.2); break;
        case "zap": noise(t, 0.12, 0.2, "highpass", 3000, 0.8, 1400); tone(900, t, 0.1, "sawtooth", 0.09, 180, 3200); break;
        case "poison": tone(300, t, 0.18, "sine", 0.11, 180, 900); noise(t, 0.22, 0.08, "bandpass", 900, 1.6, 380); break;
        case "ult": tone(65, t, 0.9, "sawtooth", 0.22, 40, 500); noise(t, 0.9, 0.2, "lowpass", 1200, 0.7, 160); [262, 392, 523, 784].forEach(function (f, i) { tone(f, t + 0.1 + i * 0.09, 0.5, "triangle", 0.1, null, 3200); }); break;
        case "pet": tone(1040, t, 0.07, "sine", 0.08, 1320, null); tone(1320, t + 0.06, 0.1, "sine", 0.07, 1560, null); break;
        case "princess": [659, 784, 988, 1318].forEach(function (f, i) { tone(f, t + i * 0.1, 0.4, "triangle", 0.12, null, 3600); tone(f / 2, t + i * 0.1, 0.3, "sine", 0.08, null, 1200); }); break;
        case "page": noise(t, 0.12, 0.1, "bandpass", 2600, 1.1, 1200); break;
        case "spellcast": tone(340, t, 0.16, "triangle", 0.11, 680, 2600); noise(t, 0.2, 0.08, "bandpass", 1800, 1.2, 4000); break;
      }
    } catch (e) {}
  }
  window.CBAudio = {
    init: ensure, resume: resume, sfx: sfx, setMusic: setMusic, pauseMusic: pauseMusic, resumeMusic: resumeMusic,
    setMuted: setMuted, isMuted: function () { return muted; }, ensure: ensure,
    get ctx() { return ctx; }, get track() { return trackName; }
  };
})();
