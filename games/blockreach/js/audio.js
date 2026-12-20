/* Blockreach — synthesized audio. Every sound is made with Web Audio oscillators and noise.
   No audio files. Mute state is shared with the arcade's sound guard. */
(function () {
  "use strict";
  var LS_MUTE = "ug.mute";
  function readMuted() { try { return localStorage.getItem(LS_MUTE) === "true"; } catch (e) { return false; } }
  function rnd(a, b) { return a + Math.random() * (b - a); }

  function AudioSys() {
    this.ctx = null;
    this.master = null;
    this.noiseBuf = null;
    this.muted = readMuted();
    this.padT = 0.25;
    this.pluckT = 0.18;
    this.birdT = 2.2;
    this.seq = 0;
    this.lastPickup = -10;
    this.lastHurt = -10;
  }

  AudioSys.prototype.unlock = function () {
    if (!this.ctx) {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      try {
        this.ctx = new AC();
        this.master = this.ctx.createGain();
        this.master.gain.value = this.muted ? 0 : 0.62;
        this.master.connect(this.ctx.destination);
        this.noiseBuf = this.makeNoise();
      } catch (e) { this.ctx = null; this.master = null; return; }
    }
    if (this.ctx.state === "suspended" && !this.muted) { try { var p = this.ctx.resume(); if (p && p.catch) p.catch(function () {}); } catch (e) {} }
    if (this._rainWanted && !this.rainSrc) this.setRain(true);
  };

  AudioSys.prototype.setMuted = function (m) {
    this.muted = !!m;
    if (this.ctx && this.master) { try { this.master.gain.setTargetAtTime(this.muted ? 0 : 0.62, this.ctx.currentTime, 0.02); } catch (e) { this.master.gain.value = this.muted ? 0 : 0.62; } }
  };

  AudioSys.prototype.makeNoise = function () {
    var len = Math.floor(this.ctx.sampleRate * 1.0);
    var buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    var d = buf.getChannelData(0);
    for (var i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    return buf;
  };

  AudioSys.prototype.live = function () { return !!(this.ctx && !this.muted); };

  AudioSys.prototype.tone = function (freq, dur, type, vol, when, slideTo) {
    if (!this.live()) return;
    var c = this.ctx, t = when == null ? c.currentTime : when;
    if (t < c.currentTime - 0.05) t = c.currentTime;
    try {
      var o = c.createOscillator(), g = c.createGain();
      o.type = type || "sine";
      o.frequency.setValueAtTime(Math.max(20, freq), t);
      if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g); g.connect(this.master);
      o.start(t); o.stop(t + dur + 0.04);
    } catch (e) {}
  };

  AudioSys.prototype.noise = function (dur, vol, filter, freq, q, when, type) {
    if (!this.live() || !this.noiseBuf) return;
    var c = this.ctx, t = when == null ? c.currentTime : when;
    if (t < c.currentTime - 0.05) t = c.currentTime;
    try {
      var s = c.createBufferSource(); s.buffer = this.noiseBuf; s.loop = true;
      var f = c.createBiquadFilter(); f.type = filter || "lowpass"; f.frequency.setValueAtTime(freq || 800, t); f.Q.value = q || 0.8;
      var g = c.createGain(); g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      s.connect(f); f.connect(g); g.connect(this.master);
      s.start(t, Math.random() * 0.4); s.stop(t + dur + 0.04);
    } catch (e) {}
  };

  AudioSys.prototype.pad = function (freq, dur, vol, when, cutoff) {
    if (!this.live()) return;
    var c = this.ctx;
    try {
      var g = c.createGain(), f = c.createBiquadFilter();
      f.type = "lowpass"; f.frequency.value = cutoff || 760; f.Q.value = 0.4;
      g.gain.setValueAtTime(0.0001, when);
      g.gain.linearRampToValueAtTime(vol, when + 0.9);
      g.gain.setValueAtTime(vol, when + Math.max(1.0, dur - 1.3));
      g.gain.exponentialRampToValueAtTime(0.0001, when + dur);
      var types = ["sine", "triangle"];
      for (var i = 0; i < 2; i++) {
        var o = c.createOscillator(); o.type = types[i];
        o.frequency.value = freq * (i === 0 ? 1 : 2.003);
        var og = c.createGain(); og.gain.value = i === 0 ? 0.75 : 0.16;
        o.connect(og); og.connect(g); o.start(when); o.stop(when + dur + 0.05);
      }
      g.connect(f); f.connect(this.master);
    } catch (e) {}
  };

  AudioSys.prototype.pluck = function (freq, vol, when, dur) {
    if (!this.live()) return;
    var c = this.ctx;
    try {
      var o = c.createOscillator(), g = c.createGain();
      o.type = "triangle"; o.frequency.setValueAtTime(freq, when);
      g.gain.setValueAtTime(0.0001, when);
      g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), when + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, when + (dur || 0.55));
      o.connect(g); g.connect(this.master); o.start(when); o.stop(when + (dur || 0.55) + 0.05);
    } catch (e) {}
  };

  AudioSys.prototype.chirp = function (when) {
    if (!this.live()) return;
    var n = 2 + Math.floor(Math.random() * 2);
    for (var i = 0; i < n; i++) {
      var t = when + i * 0.105;
      var a = rnd(1700, 2300), b = rnd(2300, 3000);
      this.tone(a, 0.075, "sine", 0.022, t, b);
    }
  };

  AudioSys.prototype.sfx = function (name, extra) {
    if (!this.live()) return;
    var c = this.ctx, t = c.currentTime;
    switch (name) {
      case "click": this.tone(540, 0.05, "triangle", 0.08, t); break;
      case "select": this.tone(720, 0.045, "sine", 0.06, t, 820); break;
      case "error": this.tone(190, 0.12, "square", 0.045, t, 130); break;
      case "pickup":
        if (t - this.lastPickup < 0.06) break; this.lastPickup = t;
        this.tone(700, 0.065, "sine", 0.075, t, 940); this.tone(1040, 0.09, "sine", 0.055, t + 0.045);
        break;
      case "craft":
        [523.25, 659.25, 783.99, 1046.5].forEach(function (f, i) { this.tone(f, 0.14, "triangle", 0.07, t + i * 0.065); }, this);
        break;
      case "swing": this.noise(0.09, 0.075, "bandpass", 900, 1.2, t); break;
      case "hit": this.noise(0.1, 0.13, "lowpass", 800, 0.8, t); this.tone(170, 0.1, "sawtooth", 0.075, t, 80); break;
      case "hurt":
        if (t - this.lastHurt < 0.12) break; this.lastHurt = t;
        this.tone(160, 0.24, "sawtooth", 0.15, t, 70); this.noise(0.11, 0.1, "lowpass", 520, 0.7, t);
        break;
      case "jump": this.tone(250, 0.13, "sine", 0.065, t, 420); break;
      case "step": this.noise(0.05, 0.035, "lowpass", 380 + (this.seq % 2) * 70, 0.7, t); break;
      case "break_grass": case "break_sand": case "break_snow":
        this.noise(0.12, 0.11, "lowpass", name === "break_sand" ? 1100 : 650, 0.8, t); this.tone(95, 0.09, "sine", 0.075, t, 60); break;
      case "break_stone":
        this.noise(0.11, 0.13, "lowpass", 1500, 1.0, t); this.tone(82, 0.12, "square", 0.055, t, 55); break;
      case "break_wood":
        this.noise(0.11, 0.11, "bandpass", 480, 1.4, t); this.tone(132, 0.1, "triangle", 0.085, t, 85); break;
      case "break_leaves": this.noise(0.14, 0.06, "highpass", 2300, 0.7, t); break;
      case "break_glass":
        this.tone(1520, 0.08, "triangle", 0.065, t); this.tone(2140, 0.12, "sine", 0.045, t + 0.03); this.noise(0.1, 0.07, "highpass", 2500, 0.8, t); break;
      case "place": this.tone(112, 0.09, "triangle", 0.105, t, 74); this.noise(0.065, 0.075, "lowpass", 880, 0.8, t); break;
      case "mobdie": this.tone(260, 0.28, "sawtooth", 0.08, t, 70); this.noise(0.16, 0.07, "lowpass", 600, 0.7, t); break;
      case "gloam": this.tone(310, 0.22, "sine", 0.038, t, 235); break;
      case "husk": this.tone(118, 0.35, "sawtooth", 0.032, t, 82); break;
      case "night": this.tone(196, 0.9, "triangle", 0.07, t); this.tone(146.8, 1.1, "sine", 0.065, t + 0.35); this.tone(110, 1.4, "sine", 0.06, t + 0.8); break;
      case "dawn": [392, 523.25, 659.25, 783.99].forEach(function (f, i) { this.tone(f, 0.6, "sine", 0.055, t + i * 0.14); }, this); break;
      case "death": this.tone(220, 0.5, "sawtooth", 0.09, t, 110); this.tone(164.8, 0.8, "triangle", 0.075, t + 0.3, 82); break;
      case "respawn": [392, 523.25, 659.25].forEach(function (f, i) { this.tone(f, 0.25, "triangle", 0.065, t + i * 0.08); }, this); break;
      case "warn": this.tone(330, 0.15, "square", 0.035, t); this.tone(330, 0.15, "square", 0.035, t + 0.18); break;
      case "eat": this.noise(0.07, 0.09, "bandpass", 900, 1.1, t); this.noise(0.07, 0.08, "bandpass", 700, 1.1, t + 0.11); this.tone(150, 0.06, "sine", 0.05, t + 0.2, 100); break;
      case "explode":
        this.noise(0.85, 0.42, "lowpass", 260, 0.7, t); this.tone(78, 0.7, "sawtooth", 0.24, t, 34); this.noise(0.3, 0.2, "highpass", 1400, 0.6, t); break;
      case "bow": this.tone(640, 0.13, "triangle", 0.07, t, 210); this.noise(0.07, 0.06, "highpass", 1800, 0.7, t); break;
      case "fireball": this.noise(0.32, 0.11, "bandpass", 520, 1.3, t); this.tone(230, 0.3, "sawtooth", 0.065, t, 88); break;
      case "fuse": this.noise(0.85, 0.085, "highpass", 2100, 0.8, t); this.tone(1250, 0.8, "sawtooth", 0.022, t, 1900); break;
      case "portal": this.pad(146.8, 1.8, 0.06, t, 520); this.tone(293.7, 0.9, "sine", 0.05, t, 587.3); this.noise(0.6, 0.05, "bandpass", 420, 2.2, t); break;
      case "portal_enter": this.tone(220, 0.5, "sine", 0.085, t, 880); this.noise(0.5, 0.09, "bandpass", 700, 1.6, t); this.tone(440, 0.4, "triangle", 0.05, t + 0.1, 1320); break;
      case "dragon_roar": this.tone(96, 1.3, "sawtooth", 0.17, t, 46); this.tone(142, 1.1, "square", 0.06, t + 0.05, 70); this.noise(0.9, 0.13, "lowpass", 340, 0.9, t); break;
      case "dragon_hurt": this.tone(190, 0.42, "sawtooth", 0.16, t, 62); this.noise(0.25, 0.12, "bandpass", 480, 1.2, t); break;
      case "dragon_die":
        this.tone(210, 1.9, "sawtooth", 0.2, t, 38); this.tone(140, 1.6, "square", 0.08, t + 0.1, 45); this.noise(1.5, 0.2, "lowpass", 300, 0.8, t);
        this.noise(1.0, 0.3, "lowpass", 180, 0.7, t + 1.1); this.tone(60, 1.2, "sine", 0.2, t + 1.1, 28); break;
      case "teleport": this.tone(980, 0.16, "sine", 0.075, t, 230); this.tone(740, 0.14, "triangle", 0.05, t + 0.07, 180); break;
      case "levelup": [523.25, 659.25, 783.99, 1046.5].forEach(function (f, i) { this.tone(f, 0.2, "triangle", 0.075, t + i * 0.07); }, this); break;
      case "adv": [659.25, 880, 1318.5].forEach(function (f, i) { this.tone(f, 0.26, "sine", 0.065, t + i * 0.085); }, this); break;
      case "chest": this.tone(170, 0.14, "square", 0.045, t, 120); this.noise(0.12, 0.07, "bandpass", 520, 1.6, t); break;
      case "bed": this.pad(261.6, 1.4, 0.04, t, 600); this.tone(392, 0.5, "sine", 0.045, t, 329.6); break;
      case "sheep": this.tone(540, 0.32, "triangle", 0.06, t, 460); this.tone(500, 0.28, "triangle", 0.045, t + 0.24, 430); break;
      case "pig": this.tone(310, 0.1, "square", 0.04, t, 240); this.tone(290, 0.11, "square", 0.04, t + 0.12, 220); break;
      case "cow": this.tone(180, 0.5, "sawtooth", 0.055, t, 118); break;
      case "chicken": this.tone(1420, 0.07, "square", 0.03, t, 980); this.tone(1320, 0.07, "square", 0.03, t + 0.1, 900); this.tone(1500, 0.08, "square", 0.028, t + 0.2, 1050); break;
      case "burn": this.noise(0.2, 0.08, "bandpass", 1400, 0.9, t); this.tone(120, 0.16, "sawtooth", 0.04, t, 70); break;
      case "smelt": this.noise(0.22, 0.07, "lowpass", 640, 0.9, t); this.tone(180, 0.18, "triangle", 0.04, t, 240); break;
      case "crystal": this.tone(1760, 0.22, "sine", 0.07, t, 2637); this.tone(2093, 0.3, "triangle", 0.05, t + 0.05, 3136); this.noise(0.2, 0.06, "highpass", 3000, 0.6, t); break;
      case "win": [392, 523.25, 659.25, 783.99, 1046.5, 1318.5].forEach(function (f, i) { this.tone(f, 0.5, "triangle", 0.085, t + i * 0.13); }, this); break;
      case "trade": this.tone(620, 0.07, "triangle", 0.07, t, 780); this.tone(930, 0.1, "sine", 0.06, t + 0.06); this.noise(0.05, 0.04, "highpass", 2600, 0.7, t); break;
      case "no_trade": this.tone(260, 0.12, "triangle", 0.06, t, 180); break;
      case "enchant": [659.25, 987.77, 1318.5, 1975.5].forEach(function (f, i) { this.tone(f, 0.35, "sine", 0.055, t + i * 0.06); }, this); this.noise(0.4, 0.035, "highpass", 3200, 0.7, t); break;
      case "quaff": this.noise(0.08, 0.07, "bandpass", 700, 1.3, t); this.noise(0.08, 0.06, "bandpass", 520, 1.3, t + 0.12); this.tone(240, 0.16, "sine", 0.06, t + 0.24, 420); break;
      case "cast": this.noise(0.12, 0.06, "bandpass", 1500, 2.2, t); this.tone(880, 0.16, "sine", 0.035, t, 520); break;
      case "splash": this.noise(0.22, 0.13, "lowpass", 1300, 0.8, t); this.tone(240, 0.12, "sine", 0.05, t, 120); break;
      case "bite": this.tone(740, 0.08, "triangle", 0.08, t, 980); this.tone(980, 0.1, "triangle", 0.07, t + 0.09, 760); this.noise(0.14, 0.09, "lowpass", 1100, 0.8, t); break;
      case "catch": [523.25, 783.99, 1046.5].forEach(function (f, i) { this.tone(f, 0.13, "triangle", 0.07, t + i * 0.06); }, this); this.noise(0.14, 0.08, "lowpass", 1500, 0.8, t); break;
      case "lever": this.tone(210, 0.05, "square", 0.06, t, 140); this.noise(0.05, 0.07, "bandpass", 900, 1.8, t); break;
      case "piston": this.noise(0.14, 0.1, "lowpass", 520, 0.9, t); this.tone(92, 0.15, "square", 0.05, t, 62); break;
      case "door": this.tone(140, 0.16, "triangle", 0.07, t, 96); this.noise(0.12, 0.06, "bandpass", 420, 1.5, t); break;
      case "brew": this.tone(330, 0.2, "sine", 0.05, t, 440); this.noise(0.3, 0.05, "bandpass", 900, 1.4, t); this.tone(660, 0.12, "sine", 0.04, t + 0.25); break;
      case "thunder": this.noise(1.4, 0.3, "lowpass", 220, 0.7, t); this.tone(58, 1.1, "sawtooth", 0.12, t + 0.05, 30); break;
      default: break;
    }
  };

  /* Gentle generative music. Called once per frame while the world is live. */
  AudioSys.prototype.updateMusic = function (dt, night, active) {
    if (!active || !this.live() || this.ctx.state !== "running") return;
    this.padT -= dt; this.pluckT -= dt; this.birdT -= dt;
    var c = this.ctx, now = c.currentTime;
    if (this.padT <= 0) {
      this.padT = 2.75;
      var root, chord;
      if (night) {
        root = (this.seq % 2 === 0) ? 110 : 98;
        chord = [1, 1.1892, 1.4983];
      } else {
        var roots = [130.81, 146.83, 174.61, 130.81];
        root = roots[this.seq % roots.length];
        chord = [1, 1.2599, 1.4983, 2];
      }
      for (var i = 0; i < chord.length; i++) this.pad(root * chord[i], 4.4, night ? 0.02 : 0.017, now + 0.02, night ? 480 : 800);
    }
    if (this.pluckT <= 0) {
      this.pluckT = night ? 0.62 : 0.45;
      this.seq++;
      var dayScale = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25];
      var nightScale = [220.0, 246.94, 261.63, 329.63, 392.0, 440.0];
      var arr = night ? nightScale : dayScale;
      var pat = [1, 2, 4, 3, 2, 5, 4, 2, 0, 2, 4, 6, 5, 3, 2, 1];
      var note = arr[pat[(this.seq + (night ? 5 : 0)) % pat.length] % arr.length];
      if (Math.random() < (night ? 0.52 : 0.7)) this.pluck(note * (night ? 0.5 : 1), 0.032, now + 0.02, 0.55);
    }
    if (!night && this.birdT <= 0) { this.birdT = rnd(3.6, 7.4); this.chirp(now + rnd(0, 0.9)); }
  };

  AudioSys.prototype.resetMusic = function () { this.padT = 0.3; this.pluckT = 0.2; this.birdT = 2.4; };

  /* Soft rain bed: one looping noise source through a band-pass, faded in and out. */
  AudioSys.prototype.setRain = function (on) {
    this._rainWanted = !!on;
    if (!this.ctx || !this.noiseBuf || !this.master) return;
    var c = this.ctx, t = c.currentTime;
    try {
      if (on && !this.rainSrc) {
        var src = c.createBufferSource(); src.buffer = this.noiseBuf; src.loop = true;
        var f = c.createBiquadFilter(); f.type = "bandpass"; f.frequency.value = 1500; f.Q.value = 0.35;
        var g = c.createGain(); g.gain.value = 0.0001;
        src.connect(f); f.connect(g); g.connect(this.master);
        src.start(t); this.rainGain = g; this.rainSrc = src;
      }
      if (this.rainGain) this.rainGain.gain.setTargetAtTime(on ? 0.09 : 0.0001, t, 0.35);
    } catch (e) {}
    if (!on && this.rainSrc) {
      var oldSrc = this.rainSrc, oldGain = this.rainGain;
      this.rainSrc = null; this.rainGain = null;
      setTimeout(function () { try { oldSrc.stop(); } catch (e) {} try { oldGain.disconnect(); } catch (e) {} }, 1400);
    }
  };

  window.BRAudio = { create: function () { return new AudioSys(); } };
})();
