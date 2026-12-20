/* Hollowroot — synthesized sound & music. No audio files. */
(function () {
  "use strict";
  const MUTE_KEY = "ug.mute";
  const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;

  const A = {
    ctx: null, master: null, music: null, sfxBus: null, noiseBuf: null,
    muted: false, ready: false, suspended: false, scene: "none", pendingScene: "none",
    step: 0, nextT: 0, bar: 0, dripT: 2.4, enraged: false, volume: 0.78,
    _lastSfx: {}
  };

  try { A.muted = localStorage.getItem(MUTE_KEY) === "true"; } catch (e) {}

  A.init = function () {
    if (this.ctx) return true;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    try {
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : this.volume;
      const comp = this.ctx.createDynamicsCompressor();
      comp.threshold.value = -16; comp.knee.value = 20; comp.ratio.value = 5; comp.attack.value = 0.004; comp.release.value = 0.16;
      this.master.connect(comp); comp.connect(this.ctx.destination);
      this.music = this.ctx.createGain(); this.music.gain.value = 0.5; this.music.connect(this.master);
      this.sfxBus = this.ctx.createGain(); this.sfxBus.gain.value = 0.9; this.sfxBus.connect(this.master);
      // short noise buffer, reused by every percussive sound
      const len = Math.floor(this.ctx.sampleRate * 1.2);
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      this.noiseBuf = buf;
      this.ready = true;
      try { if (window.__arcadeAudio && window.__arcadeAudio.setMuted) window.__arcadeAudio.setMuted(this.muted); } catch (e) {}
      if (this.pendingScene && this.pendingScene !== "none") this.setScene(this.pendingScene);
      return true;
    } catch (e) { this.ctx = null; return false; }
  };

  A.unlock = function () {
    if (!this.init()) return;
    if (this.ctx.state === "suspended" && !this.muted) {
      try { this.ctx.resume(); } catch (e) {}
    }
  };

  A.setMuted = function (m) {
    this.muted = !!m;
    try { localStorage.setItem(MUTE_KEY, this.muted ? "true" : "false"); } catch (e) {}
    if (this.master) this.master.gain.setTargetAtTime(this.muted ? 0 : this.volume, this.ctx.currentTime, 0.02);
    try { if (window.__arcadeAudio && window.__arcadeAudio.setMuted) window.__arcadeAudio.setMuted(this.muted); } catch (e) {}
    if (!this.muted && this.ctx && this.ctx.state === "suspended" && !this.suspended) {
      try { this.ctx.resume(); } catch (e) {}
    }
    return this.muted;
  };

  A.toggleMuted = function () { return this.setMuted(!this.muted); };

  A.suspend = function () {
    this.suspended = true;
    if (this.ctx && this.ctx.state === "running") { try { this.ctx.suspend(); } catch (e) {} }
  };
  A.resume = function () {
    this.suspended = false;
    if (this.ctx && this.ctx.state === "suspended" && !this.muted) { try { this.ctx.resume(); } catch (e) {} }
    if (this.ready) this.nextT = Math.max(this.nextT, this.ctx.currentTime + 0.05);
  };

  A.setScene = function (scene) {
    this.pendingScene = scene;
    if (!this.ctx) return;
    if (scene === this.scene) return;
    this.scene = scene;
    this.step = 0; this.bar = 0;
    this.nextT = this.ctx.currentTime + 0.1;
    this.dripT = 1.6 + Math.random() * 1.4;
  };

  /* ---------------- low level voices ---------------- */
  A._tone = function (t, f0, f1, dur, type, gain, bus, attack, detune) {
    if (!this.ctx) return;
    const o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = type || "sine";
    o.frequency.setValueAtTime(Math.max(20, f0), t);
    if (f1 && f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    if (detune) o.detune.value = detune;
    const a = Math.min(attack == null ? 0.006 : attack, dur * 0.5);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(Math.max(0.0002, gain), t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(bus || this.sfxBus);
    o.start(t); o.stop(t + dur + 0.04);
  };

  A._noise = function (t, dur, gain, f0, f1, type, q, bus) {
    if (!this.ctx || !this.noiseBuf) return;
    const s = this.ctx.createBufferSource(); s.buffer = this.noiseBuf;
    s.loop = true;
    const f = this.ctx.createBiquadFilter(); f.type = type || "bandpass";
    f.frequency.setValueAtTime(f0 || 1200, t);
    if (f1) f.frequency.exponentialRampToValueAtTime(Math.max(40, f1), t + dur);
    f.Q.value = q || 0.9;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(gain, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(bus || this.sfxBus);
    const off = Math.random() * 0.5;
    s.start(t, off); s.stop(t + dur + 0.03);
  };

  /* ---------------- sound effects ---------------- */
  A.sfx = function (name, opt) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime + 0.005;
    const o = opt || {};
    const now = performance.now();
    if (this._lastSfx[name] && now - this._lastSfx[name] < 26) return;
    this._lastSfx[name] = now;
    const b = this.sfxBus;
    switch (name) {
      case "click": this._tone(t, 660, 820, 0.06, "triangle", 0.12, b); break;
      case "swing":
        this._noise(t, 0.14, 0.16, 1800, 520, "bandpass", 1.2, b);
        this._tone(t + 0.01, 280 + Math.random() * 60, 120, 0.1, "triangle", 0.07, b);
        break;
      case "swingHeavy":
        this._noise(t, 0.2, 0.2, 1400, 300, "bandpass", 1.0, b);
        this._tone(t, 190, 70, 0.16, "triangle", 0.11, b);
        break;
      case "hit":
        this._tone(t, 180, 62, 0.13, "square", 0.16, b);
        this._noise(t, 0.11, 0.2, 900, 240, "lowpass", 0.8, b);
        break;
      case "crit":
        this._tone(t, 230, 70, 0.16, "square", 0.18, b);
        this._noise(t, 0.16, 0.24, 1600, 300, "lowpass", 0.8, b);
        this._tone(t + 0.03, 880, 1320, 0.1, "triangle", 0.08, b);
        break;
      case "hurt":
        this._tone(t, 260, 95, 0.24, "sawtooth", 0.15, b);
        this._noise(t, 0.16, 0.18, 500, 180, "lowpass", 0.7, b);
        break;
      case "jump":
        this._tone(t, 260, 520, 0.12, "triangle", 0.1, b);
        break;
      case "land":
        this._tone(t, 120, 55, 0.09, "sine", 0.16, b);
        this._noise(t, 0.07, 0.09, 420, 180, "lowpass", 0.7, b);
        break;
      case "splash":
        this._noise(t, 0.3, 0.18, 900, 260, "bandpass", 0.8, b);
        this._noise(t + 0.04, 0.22, 0.1, 1800, 600, "highpass", 0.7, b);
        break;
      case "swim":
        this._noise(t, 0.16, 0.06, 480, 240, "lowpass", 1.0, b);
        break;
      case "step":
        this._noise(t, 0.045, o.vol || 0.035, o.f || 300, (o.f || 300) * 0.6, "lowpass", 0.8, b);
        break;
      case "mine_wood":
        this._tone(t, 220, 130, 0.075, "triangle", 0.14, b);
        this._noise(t, 0.05, 0.1, 900, 400, "bandpass", 1.6, b);
        break;
      case "mine_stone":
        this._tone(t, 460, 300, 0.06, "square", 0.08, b);
        this._noise(t, 0.055, 0.14, 2400, 900, "bandpass", 2.2, b);
        break;
      case "mine_dirt":
        this._noise(t, 0.07, 0.12, 380, 160, "lowpass", 0.9, b);
        break;
      case "break_wood":
        this._tone(t, 170, 70, 0.16, "triangle", 0.17, b);
        this._noise(t, 0.16, 0.16, 800, 240, "bandpass", 1.0, b);
        break;
      case "break_stone":
        this._tone(t, 140, 55, 0.15, "square", 0.12, b);
        this._noise(t, 0.2, 0.22, 1500, 300, "lowpass", 0.8, b);
        break;
      case "break_dirt":
        this._noise(t, 0.14, 0.16, 420, 130, "lowpass", 0.8, b);
        break;
      case "break_plant":
        this._noise(t, 0.12, 0.12, 2200, 700, "bandpass", 1.2, b);
        break;
      case "place":
        this._tone(t, 190, 120, 0.07, "triangle", 0.15, b);
        this._noise(t, 0.05, 0.1, 520, 240, "lowpass", 0.8, b);
        break;
      case "pickup":
        this._tone(t, 720, 980, 0.08, "triangle", 0.085, b);
        this._tone(t + 0.055, 980, 1320, 0.1, "triangle", 0.07, b);
        break;
      case "craft":
        this._tone(t, 520, 520, 0.09, "triangle", 0.11, b);
        this._tone(t + 0.08, 660, 660, 0.09, "triangle", 0.1, b);
        this._tone(t + 0.16, 880, 880, 0.16, "triangle", 0.1, b);
        this._noise(t + 0.02, 0.08, 0.07, 1800, 600, "bandpass", 1.5, b);
        break;
      case "deny":
        this._tone(t, 180, 140, 0.12, "square", 0.08, b);
        this._tone(t + 0.11, 150, 110, 0.14, "square", 0.07, b);
        break;
      case "enemyDie":
        this._tone(t, 320, 70, 0.2, "sawtooth", 0.1, b);
        this._noise(t, 0.18, 0.13, 900, 200, "lowpass", 0.8, b);
        break;
      case "jumpEnemy":
        this._tone(t, 170, 280, 0.13, "square", 0.05, b);
        break;
      case "bat":
        this._tone(t, 1400, 900, 0.07, "sawtooth", 0.035, b);
        this._tone(t + 0.06, 1500, 1000, 0.06, "sawtooth", 0.03, b);
        break;
      case "bossRoar":
        this._tone(t, 95, 52, 1.0, "sawtooth", 0.22, b);
        this._tone(t + 0.04, 70, 42, 1.1, "square", 0.1, b);
        this._noise(t, 0.9, 0.16, 360, 120, "lowpass", 1.0, b);
        break;
      case "bossSlam":
        this._tone(t, 110, 34, 0.45, "sine", 0.3, b);
        this._noise(t, 0.34, 0.28, 500, 90, "lowpass", 0.8, b);
        this._tone(t, 220, 70, 0.2, "square", 0.08, b);
        break;
      case "bossSpit":
        this._tone(t, 340, 140, 0.28, "sawtooth", 0.09, b);
        this._noise(t, 0.25, 0.1, 1200, 500, "bandpass", 1.0, b);
        break;
      case "bossDie":
        this._tone(t, 130, 38, 1.4, "sawtooth", 0.2, b);
        this._noise(t, 1.2, 0.24, 900, 80, "lowpass", 0.7, b);
        this._tone(t + 0.3, 440, 880, 0.6, "triangle", 0.11, b);
        break;
      case "takeHeart":
        this._tone(t, 392, 392, 0.35, "sine", 0.13, b);
        this._tone(t + 0.12, 587, 587, 0.4, "sine", 0.12, b);
        this._tone(t + 0.24, 784, 784, 0.55, "triangle", 0.11, b);
        break;
      case "heal":
        this._tone(t, 520, 760, 0.22, "sine", 0.1, b);
        this._tone(t + 0.11, 780, 1040, 0.26, "triangle", 0.08, b);
        break;
      case "death":
        this._tone(t, 300, 80, 0.6, "triangle", 0.16, b);
        this._tone(t + 0.1, 220, 60, 0.7, "sine", 0.12, b);
        break;
      case "victory":
        [392, 523, 659, 784, 1047].forEach((f, i) => {
          this._tone(t + i * 0.13, f, f, 0.5 + i * 0.06, i < 2 ? "triangle" : "sine", 0.13, b, 0.015);
        });
        break;
      case "intro":
        this._tone(t, 392, 392, 0.5, "sine", 0.09, b, 0.03);
        this._tone(t + 0.16, 587, 587, 0.55, "triangle", 0.08, b, 0.03);
        this._tone(t + 0.34, 784, 784, 0.7, "sine", 0.07, b, 0.04);
        this._noise(t, 0.5, 0.05, 2400, 900, "bandpass", 0.7, b);
        break;
      case "rest":
        this._tone(t, 523, 523, 0.4, "sine", 0.08, b, 0.04);
        this._tone(t + 0.18, 659, 659, 0.45, "sine", 0.07, b, 0.04);
        this._tone(t + 0.36, 784, 784, 0.6, "triangle", 0.07, b, 0.05);
        this._noise(t, 0.7, 0.045, 700, 1800, "bandpass", 0.6, b);
        break;
      case "combo":
        this._tone(t, 660, 880, 0.12, "triangle", 0.09, b);
        this._tone(t + 0.07, 990, 1320, 0.16, "sine", 0.07, b);
        break;
      case "bossCard":
        this._tone(t, 98, 49, 1.1, "sawtooth", 0.14, b, 0.05);
        this._tone(t + 0.05, 147, 73, 0.9, "triangle", 0.1, b, 0.05);
        this._noise(t, 1.0, 0.12, 320, 90, "lowpass", 0.8, b);
        break;
      case "night":
        this._tone(t, 330, 220, 0.5, "sine", 0.07, b, 0.06);
        this._tone(t + 0.2, 247, 165, 0.6, "triangle", 0.06, b, 0.06);
        break;
      case "bow":
        this._tone(t, 420, 180, 0.13, "triangle", 0.11, b);
        this._noise(t, 0.1, 0.08, 1900, 600, "bandpass", 1.4, b);
        break;
      case "magic":
        this._tone(t, 640, 1180, 0.2, "sine", 0.09, b, 0.01);
        this._tone(t + 0.03, 960, 1560, 0.18, "triangle", 0.05, b, 0.012);
        break;
      case "magicHit":
        this._tone(t, 880, 220, 0.16, "sine", 0.12, b);
        this._noise(t, 0.14, 0.1, 2400, 500, "bandpass", 1.0, b);
        break;
      case "summon":
        this._tone(t, 110, 55, 0.9, "sawtooth", 0.14, b, 0.08);
        this._tone(t + 0.12, 220, 440, 0.6, "triangle", 0.07, b, 0.06);
        this._noise(t, 0.8, 0.1, 300, 1800, "bandpass", 0.9, b);
        break;
      case "npc":
        this._tone(t, 520, 520, 0.08, "triangle", 0.09, b);
        this._tone(t + 0.09, 660, 660, 0.12, "triangle", 0.08, b);
        break;
      case "buy":
        this._tone(t, 980, 1320, 0.08, "triangle", 0.1, b);
        this._tone(t + 0.06, 1320, 1760, 0.14, "sine", 0.07, b);
        break;
      case "equip":
        this._tone(t, 320, 420, 0.08, "triangle", 0.11, b);
        this._noise(t, 0.07, 0.07, 1400, 600, "bandpass", 1.2, b);
        break;
      case "hardmode":
        this._tone(t, 73, 36, 2.2, "sawtooth", 0.2, b, 0.15);
        this._tone(t + 0.1, 146, 73, 1.6, "square", 0.08, b, 0.1);
        this._noise(t, 1.8, 0.18, 240, 70, "lowpass", 0.8, b);
        this._tone(t + 0.9, 330, 660, 1.1, "sine", 0.08, b, 0.06);
        break;
      case "orb":
        this._tone(t, 760, 300, 0.3, "sawtooth", 0.1, b);
        this._noise(t, 0.25, 0.12, 1800, 400, "bandpass", 0.8, b);
        break;
      case "chest":
        this._tone(t, 260, 190, 0.12, "triangle", 0.12, b);
        this._noise(t, 0.1, 0.08, 700, 300, "lowpass", 0.8, b);
        this._tone(t + 0.1, 660, 880, 0.14, "triangle", 0.07, b);
        break;
      case "laser":
        this._tone(t, 1400, 240, 0.34, "sawtooth", 0.1, b);
        this._noise(t, 0.3, 0.08, 3000, 600, "bandpass", 1.4, b);
        break;
      case "bossLunge":
        this._noise(t, 0.3, 0.16, 400, 1600, "bandpass", 0.8, b);
        this._tone(t, 180, 420, 0.28, "sawtooth", 0.08, b);
        break;
      case "rock":
        this._noise(t, 0.22, 0.16, 500, 140, "lowpass", 0.8, b);
        this._tone(t, 120, 60, 0.16, "sine", 0.14, b);
        break;
      case "cast":
        this._noise(t, 0.2, 0.14, 900, 2400, "bandpass", 0.9, b);
        this._tone(t, 220, 480, 0.16, "triangle", 0.07, b);
        break;
      case "bite":
        this._tone(t, 880, 1320, 0.08, "triangle", 0.13, b);
        this._tone(t + 0.08, 1320, 1320, 0.1, "triangle", 0.1, b);
        this._noise(t, 0.16, 0.12, 1600, 500, "bandpass", 1, b);
        break;
      case "catch":
        this._tone(t, 660, 990, 0.1, "triangle", 0.12, b);
        this._tone(t + 0.08, 990, 1480, 0.16, "sine", 0.09, b);
        this._noise(t, 0.14, 0.08, 1200, 600, "bandpass", 1, b);
        break;
      default: this._tone(t, 440, 440, 0.06, "triangle", 0.08, b);
    }
  };

  /* ---------------- music ---------------- */
  /* MIDI helpers: D major pentatonic for the meadow, A dorian for night,
     D minor for the deep caves, and a driving D minor riff for the Warden. */
  const SC = {
    meadow: [62, 64, 66, 69, 71, 74, 76, 78, 81, 83],
    night: [57, 60, 62, 64, 67, 69, 72, 74, 76, 79],
    cave: [50, 53, 55, 57, 60, 62, 65, 67, 69, 72],
    boss: [50, 53, 57, 58, 60, 62, 65, 69, 70, 72]
  };
  const MELODY = {
    meadowA: [0, 2, 4, 3, 2, 1, 2, -1, 4, 6, 5, 4, 2, 3, 2, -1, 0, 2, 4, 5, 7, 6, 5, 4, 2, -1, 1, 2, 0, -1, -1, -1],
    meadowB: [4, 3, 2, 0, 1, 2, 4, -1, 5, 4, 3, 2, 4, 2, 1, -1, 2, 3, 4, 6, 5, 4, 3, 2, 1, 2, 0, -1, 0, -1, -1, -1],
    night: [4, -1, 2, -1, 3, -1, 5, -1, 4, -1, 2, -1, 0, -1, 2, -1, 5, -1, 4, -1, 2, -1, 3, -1, 4, -1, 2, -1, 0, -1, -1, -1],
    cave: [0, -1, -1, 2, -1, -1, 4, -1, -1, 3, -1, 2, -1, -1, 1, -1, 0, -1, -1, 3, -1, -1, 5, -1, -1, 4, -1, 2, -1, 0, -1, -1],
    boss: [0, 0, 2, 0, 4, 3, 2, 1, 0, 0, 2, 0, 5, 4, 3, 2, 0, 0, 2, 0, 4, 3, 5, 4, 6, 5, 4, 3, 2, 1, 0, -1]
  };
  const CHORDS = {
    meadow: [[50, 57, 62, 66], [47, 54, 59, 62], [43, 50, 55, 59], [45, 52, 57, 61]],
    night: [[45, 52, 57, 60], [41, 48, 53, 57], [48, 55, 60, 64], [43, 50, 55, 59]],
    cave: [[38, 45, 50, 53], [36, 43, 48, 52], [41, 48, 53, 57], [38, 45, 50, 53]],
    boss: [[38, 45, 50, 53], [38, 45, 50, 53], [41, 48, 53, 57], [40, 47, 52, 55]]
  };
  const BASS = {
    meadow: [0, 0, 0, 2, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 2, 0],
    night: [0, 0, 0, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 2, 1, 0],
    cave: [0, 0, 0, 0, 1, 1, 0, 0, 2, 2, 2, 2, 3, 3, 1, 0],
    boss: [0, 0, 1, 0, 0, 1, 0, 2, 0, 0, 1, 0, 2, 2, 1, 1]
  };
  const ROOTS = { meadow: [38, 35, 31, 33], night: [33, 29, 36, 31], cave: [26, 24, 29, 26], boss: [26, 26, 29, 28] };

  A._pad = function (t, notes, dur, gain) {
    for (let i = 0; i < notes.length; i++) {
      const f = mtof(notes[i]);
      const o = this.ctx.createOscillator(), g = this.ctx.createGain(), lp = this.ctx.createBiquadFilter();
      lp.type = "lowpass"; lp.frequency.value = 760; lp.Q.value = 0.4;
      o.type = i === 0 ? "triangle" : "sine"; o.frequency.value = f;
      o.detune.value = (i % 2 ? 5 : -5);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(gain, t + 0.55);
      g.gain.setValueAtTime(gain, t + Math.max(0.6, dur - 0.5));
      g.gain.linearRampToValueAtTime(0.0001, t + dur);
      o.connect(lp); lp.connect(g); g.connect(this.music);
      o.start(t); o.stop(t + dur + 0.08);
      if (i === 0) {
        const o2 = this.ctx.createOscillator(), g2 = this.ctx.createGain();
        o2.type = "sine"; o2.frequency.value = f / 2;
        g2.gain.setValueAtTime(0.0001, t); g2.gain.linearRampToValueAtTime(gain * 0.6, t + 0.6);
        g2.gain.setValueAtTime(gain * 0.6, t + Math.max(0.6, dur - 0.5)); g2.gain.linearRampToValueAtTime(0.0001, t + dur);
        o2.connect(g2); g2.connect(this.music); o2.start(t); o2.stop(t + dur + 0.06);
      }
    }
  };

  A._pluck = function (t, f, dur, gain, type) {
    const o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = type || "triangle"; o.frequency.value = f;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(gain, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(this.music);
    o.start(t); o.stop(t + dur + 0.04);
  };

  A._drum = function (t, kind, gain) {
    if (kind === "kick") {
      this._tone(t, 120, 42, 0.19, "sine", gain * 1.4, this.music, 0.002);
      this._noise(t, 0.035, gain * 0.35, 1000, 200, "lowpass", 0.8, this.music);
    } else if (kind === "tom") {
      this._tone(t, 145, 68, 0.17, "sine", gain, this.music, 0.003);
    } else if (kind === "tomHi") {
      this._tone(t, 190, 96, 0.12, "sine", gain, this.music, 0.003);
    } else if (kind === "shaker") {
      this._noise(t, 0.045, gain * 0.4, 5200, 3800, "highpass", 0.8, this.music);
    } else if (kind === "tick") {
      this._noise(t, 0.025, gain * 0.3, 2600, 1800, "bandpass", 1.2, this.music);
    }
  };

  A._scheduleStep = function (t) {
    const sc = this.scene;
    if (!this.ctx || sc === "none") return;
    const step = this.step;
    if (sc === "title" || sc === "overworld" || sc === "victory") {
      const bpm = sc === "title" ? 74 : sc === "victory" ? 82 : 92;
      const sd = 60 / bpm / 2;
      const key = sc === "victory" ? [62, 64, 66, 69, 71, 74, 76, 78, 81, 83] : SC.meadow;
      const mel = sc === "victory" ? MELODY.meadowB : (this.bar % 4 === 3 ? MELODY.meadowB : MELODY.meadowA);
      const mi = mel[step % 32];
      const bar = Math.floor(step / 32) % 4;
      if (mi >= 0) this._pluck(t, mtof(key[mi]), 0.55, 0.078, sc === "victory" ? "sine" : "triangle");
      if (step % 32 === 0) {
        const chord = CHORDS.meadow[bar].map((n) => n + (sc === "victory" ? 2 : 0));
        this._pad(t, chord, sd * 32, sc === "title" ? 0.036 : 0.042);
      }
      if (step % 4 === 0) {
        const bi = BASS.meadow[(step / 4) % 16];
        const root = ROOTS.meadow[Math.floor((step / 8) % 4)];
        this._pluck(t, mtof(root + 12 + (bi === 1 ? 3 : bi === 2 ? 7 : bi === 3 ? 10 : 0)), 0.42, 0.075, "sine");
      }
      if (sc !== "title") {
        if (step % 4 === 2) this._drum(t, "shaker", 0.055);
        if (step % 8 === 0) this._drum(t, "kick", 0.065);
        if (step % 8 === 5) this._drum(t, "tick", 0.055);
        if (step % 16 === 0) this._pluck(t, mtof(key[0] + 12), 0.3, 0.034, "sine");
      }
      if (step % 32 === 31) this.bar++;
    } else if (sc === "night") {
      const sd = 60 / 66 / 2, key = SC.night, mi = MELODY.night[step % 32];
      if (mi >= 0) {
        this._pluck(t, mtof(key[mi]), 0.85, 0.06, "sine");
        this._pluck(t + 0.14, mtof(key[mi] + 12), 0.5, 0.022, "sine");
      }
      if (step % 32 === 0) this._pad(t, CHORDS.night[Math.floor(step / 32) % 4], sd * 32, 0.046);
      if (step % 8 === 0) this._pluck(t, mtof(ROOTS.night[Math.floor(step / 8) % 4] + 12), 0.9, 0.065, "sine");
      if (step % 16 === 4) this._drum(t, "tick", 0.03);
      if (step % 32 === 31) this.bar++;
    } else if (sc === "cave") {
      const sd = 60 / 58 / 2, key = SC.cave, mi = MELODY.cave[step % 32];
      if (mi >= 0) {
        this._pluck(t, mtof(key[mi] + 12), 0.9, 0.05, "sine");
      }
      if (step % 32 === 0) {
        const chord = CHORDS.cave[Math.floor(step / 32) % 4];
        this._pad(t, chord, sd * 32, 0.052);
        this._pluck(t, mtof(ROOTS.cave[Math.floor(step / 32) % 4] ), sd * 28, 0.07, "sine");
      }
      if (step % 32 === 31) this.bar++;
    } else if (sc === "boss") {
      const sd = 60 / (this.enraged ? 142 : 132) / 2;
      const key = SC.boss, mi = MELODY.boss[step % 32];
      if (mi >= 0) this._pluck(t, mtof(key[mi] + 12), 0.17, this.enraged ? 0.085 : 0.07, "sawtooth");
      if (step % 32 === 0) {
        const chord = CHORDS.boss[Math.floor(step / 32) % 4];
        this._pad(t, chord.map((n) => n + 12), sd * 16, 0.038);
      }
      // bass pulse
      if (step % 2 === 0) {
        const p = BASS.boss[((step / 2) % 16)];
        const root = ROOTS.boss[Math.floor((step / 8) % 4)];
        const off = p === 1 ? 3 : p === 2 ? 7 : 0;
        this._pluck(t, mtof(root + 12 + off), 0.22, 0.1, "sawtooth");
      }
      // drums
      if (step % 8 === 0 || step % 16 === 11 || step % 16 === 14) this._drum(t, "kick", 0.15);
      if (step % 8 === 4) this._drum(t, "tom", 0.12);
      if (step % 8 === 7) this._drum(t, "tomHi", 0.08);
      if (step % 2 === 1) this._drum(t, "shaker", 0.04);
      if (this.enraged && step % 4 === 2) this._drum(t, "tomHi", 0.05);
      if (step % 32 === 31) this.bar++;
    }
  };

  A.tick = function () {
    if (!this.ready || !this.ctx || this.suspended || this.muted || this.ctx.state !== "running" || this.scene === "none") return;
    const now = this.ctx.currentTime;
    if (this.nextT < now - 0.4) this.nextT = now + 0.05;
    const bpmMap = { title: 74, overworld: 92, victory: 82, night: 66, cave: 58, boss: this.enraged ? 142 : 132 };
    const sdMap = {};
    let guard = 0;
    while (this.nextT < now + 0.16 && guard++ < 4) {
      if (!sdMap[this.scene]) {
        const bpm = bpmMap[this.scene] || 90;
        sdMap[this.scene] = 60 / bpm / 2;
      }
      const sd = sdMap[this.scene];
      if (this.scene === "boss") {
        // boss step duration changes with enrage; compute per step
      }
      this._scheduleStep(this.nextT);
      this.nextT += this.scene === "cave" ? 60 / 58 / 2 : sd;
      this.step++;
    }
    // gentle cave drips
    if (this.scene === "cave") {
      this.dripT -= 0.016;
      if (this.dripT <= 0) {
        this.dripT = 1.8 + Math.random() * 2.2;
        const f = 900 + Math.random() * 900;
        this._tone(this.ctx.currentTime + 0.02, f, f * 0.55, 0.16, "sine", 0.035, this.music);
      }
    }
  };

  window.HollowAudio = A;
})();
