/* Terrafall — small shared helpers.
   Everything here is original code written for this arcade. */

export const TILE = 16;
export const WORLD_W = 1050;
export const WORLD_H = 300;
export const SAVE_KEY = "terrafall.save.v1";
export const SETTINGS_KEY = "terrafall.settings.v1";

export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (t) => t * t * (3 - 2 * t);
export const sign = (v) => (v < 0 ? -1 : v > 0 ? 1 : 0);
export const pad2 = (n) => String(n).padStart(2, "0");

export function aabb(ax, ay, aw, ah, bx, by, bw, bh) {
  return ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;
}

export function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

export function dist2(ax, ay, bx, by) {
  const dx = ax - bx, dy = ay - by;
  return dx * dx + dy * dy;
}

/* Deterministic random numbers: the same seed always makes the same world. */
export function mulberry32(a) {
  let t = a >>> 0;
  return function () {
    t = (t + 0x6d2b79f5) >>> 0;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r;
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

export function hash2(x, y, seed) {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(seed | 0, 69069);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/* Value noise. Cheap, smooth and good enough for terrain and clouds. */
export function noise2(x, y, seed = 1) {
  const xi = Math.floor(x), yi = Math.floor(y);
  const xf = smooth(x - xi), yf = smooth(y - yi);
  const a = hash2(xi, yi, seed);
  const b = hash2(xi + 1, yi, seed);
  const c = hash2(xi, yi + 1, seed);
  const d = hash2(xi + 1, yi + 1, seed);
  return lerp(lerp(a, b, xf), lerp(c, d, xf), yf);
}

export function fbm(x, y, seed = 1, octaves = 4, lac = 2, gain = 0.5) {
  let sum = 0, amp = 1, norm = 0, fx = x, fy = y;
  for (let i = 0; i < octaves; i++) {
    sum += noise2(fx, fy, seed + i * 131) * amp;
    norm += amp;
    amp *= gain;
    fx *= lac;
    fy *= lac;
  }
  return sum / norm;
}

export function randInt(rng, a, b) {
  return a + Math.floor(rng() * (b - a + 1));
}

export function pick(rng, arr) {
  return arr[Math.floor(rng() * arr.length) % arr.length];
}

export function shuffle(rng, arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function readJSON(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch (e) {
    return fallback;
  }
}

export function writeJSON(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch (e) {
    return false;
  }
}

export function removeKey(key) {
  try { localStorage.removeItem(key); } catch (e) {}
}

export function isTouchDevice() {
  return "ontouchstart" in window || (navigator.maxTouchPoints || 0) > 0;
}

export function escapeHTML(s) {
  return String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function roman(n) {
  return ["0", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X"][n] || String(n);
}

export function mmss(sec) {
  sec = Math.max(0, Math.floor(sec));
  return Math.floor(sec / 60) + ":" + pad2(sec % 60);
}

/* A tiny event bus so game, UI and network stay separate. */
export class Emitter {
  constructor() { this.map = new Map(); }
  on(name, fn) {
    if (!this.map.has(name)) this.map.set(name, new Set());
    this.map.get(name).add(fn);
    return () => this.map.get(name).delete(fn);
  }
  emit(name, data) {
    const set = this.map.get(name);
    if (!set) return;
    for (const fn of [...set]) {
      try { fn(data); } catch (e) { console.error(e); }
    }
  }
}

/* Procedural sound. No audio files: every tone is made in the browser.
   The arcade mute guard wraps AudioContext, so muting still works. */
const SFX = {
  dig:       { f: 90,  d: 0.06, type: "square", v: 0.035, slide: -25, noise: 0.03 },
  break:     { f: 140, d: 0.09, type: "triangle", v: 0.05, slide: -70, noise: 0.05 },
  place:     { f: 180, d: 0.06, type: "square", v: 0.04, slide: 40, noise: 0.02 },
  swing:     { f: 420, d: 0.08, type: "sawtooth", v: 0.020, slide: -190, noise: 0.02 },
  bow:       { f: 700, d: 0.09, type: "triangle", v: 0.035, slide: -300, noise: 0.01 },
  magic:     { f: 500, d: 0.18, type: "sine", v: 0.05, slide: 420, noise: 0 },
  hit:       { f: 200, d: 0.07, type: "square", v: 0.05, slide: -80, noise: 0.05 },
  hurt:      { f: 150, d: 0.18, type: "sawtooth", v: 0.07, slide: -90, noise: 0.04 },
  pickup:    { f: 760, d: 0.08, type: "sine", v: 0.04, slide: 260, noise: 0 },
  coin:      { f: 980, d: 0.10, type: "triangle", v: 0.035, slide: 170, noise: 0 },
  craft:     { f: 300, d: 0.16, type: "triangle", v: 0.05, slide: 180, noise: 0.01 },
  jump:      { f: 330, d: 0.10, type: "sine", v: 0.035, slide: 150, noise: 0 },
  die:       { f: 240, d: 0.55, type: "sawtooth", v: 0.07, slide: -190, noise: 0.02 },
  boss:      { f: 70,  d: 0.9,  type: "sawtooth", v: 0.10, slide: -22, noise: 0.05 },
  roar:      { f: 110, d: 0.5,  type: "square", v: 0.06, slide: -55, noise: 0.10 },
  explode:   { f: 90,  d: 0.45, type: "triangle", v: 0.10, slide: -65, noise: 0.16 },
  open:      { f: 360, d: 0.12, type: "sine", v: 0.04, slide: 120, noise: 0 },
  click:     { f: 520, d: 0.04, type: "square", v: 0.02, slide: 40, noise: 0 },
  heal:      { f: 440, d: 0.34, type: "sine", v: 0.05, slide: 330, noise: 0 },
  splash:    { f: 220, d: 0.18, type: "sine", v: 0.04, slide: -110, noise: 0.08 },
  quest:     { f: 440, d: 0.5,  type: "triangle", v: 0.055, slide: 220, noise: 0 },
  rain:      { f: 600, d: 0.2,  type: "sine", v: 0.01, slide: 0, noise: 0.01 },
};

const MUSIC = {
  day:     { root: 220.0, notes: [0, 4, 7, 11, 7, 4, 2, 7], step: 0.34, wave: "triangle", gain: 0.020 },
  night:   { root: 164.8, notes: [0, 3, 7, 10, 12, 7, 3, 0], step: 0.44, wave: "sine", gain: 0.022 },
  deep:    { root: 110.0, notes: [0, 5, 7, 0, 12, 7, 5, 3], step: 0.50, wave: "triangle", gain: 0.024 },
  ash:     { root: 123.5, notes: [0, 1, 7, 6, 12, 6, 7, 1], step: 0.42, wave: "sawtooth", gain: 0.014 },
  boss:    { root: 146.8, notes: [0, 6, 7, 6, 11, 12, 7, 6], step: 0.22, wave: "square", gain: 0.022 },
  menu:    { root: 196.0, notes: [0, 7, 12, 7, 4, 9, 12, 9], step: 0.52, wave: "sine", gain: 0.018 },
  ending:  { root: 261.6, notes: [0, 4, 7, 12, 16, 12, 7, 4], step: 0.5, wave: "triangle", gain: 0.024 },
};

export class AudioSys {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.musicGain = null;
    this.muted = readJSON("ug.mute", false) === true;
    this.mode = null;
    this.timer = null;
    this.step = 0;
    this.ready = false;
  }

  ensure() {
    if (this.ctx) {
      if (this.ctx.state === "suspended") this.ctx.resume().catch(() => {});
      return this.ctx;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    try {
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.9;
      this.master.connect(this.ctx.destination);
      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = 0.9;
      this.musicGain.connect(this.master);
      this.ready = true;
      if (this.ctx.state === "suspended") this.ctx.resume().catch(() => {});
    } catch (e) {
      this.ctx = null;
    }
    return this.ctx;
  }

  setMuted(m) {
    this.muted = !!m;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.9;
    if (!this.muted && this.ctx && this.ctx.state === "suspended") this.ctx.resume().catch(() => {});
    writeJSON("ug.mute", this.muted);
  }

  toggleMute() {
    this.setMuted(!this.muted);
    return this.muted;
  }

  env(gainNode, t, attack, hold, release, vol) {
    const g = gainNode.gain;
    g.setValueAtTime(0.0001, t);
    g.exponentialRampToValueAtTime(Math.max(0.0002, vol), t + attack);
    g.setValueAtTime(Math.max(0.0002, vol), t + attack + hold);
    g.exponentialRampToValueAtTime(0.0001, t + attack + hold + release);
  }

  tone(freq, dur, type, vol, slide = 0, delay = 0, dest) {
    const ctx = this.ensure();
    if (!ctx || this.muted) return;
    const t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(20, freq), t0);
    if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(20, freq + slide), t0 + dur);
    this.env(g, t0, 0.006, dur * 0.35, dur * 0.65, vol);
    osc.connect(g).connect(dest || this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.04);
  }

  noise(dur, vol, freq = 900, delay = 0, dest) {
    const ctx = this.ensure();
    if (!ctx || this.muted) return;
    const t0 = ctx.currentTime + delay;
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      last = last * 0.4 + white * 0.6;
      d[i] = last;
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.value = freq;
    filter.Q.value = 0.8;
    const g = ctx.createGain();
    this.env(g, t0, 0.005, dur * 0.2, dur * 0.8, vol);
    src.connect(filter).connect(g).connect(dest || this.master);
    src.start(t0);
  }

  sfx(name) {
    if (this.muted) return;
    const s = SFX[name] || SFX.click;
    if (s.noise) this.noise(s.d, s.v * 0.8, name === "explode" ? 240 : 1200);
    this.tone(s.f, s.d, s.type, s.v, s.slide);
  }

  /* A very small generative loop: no files, different mood per place. */
  music(mode) {
    if (mode === this.mode && this.timer) return;
    this.mode = mode;
    if (this.timer) { clearInterval(this.timer); this.timer = null; }
    if (!mode || !MUSIC[mode]) return;
    const cfg = MUSIC[mode];
    this.step = 0;
    const tick = () => {
      if (this.muted || document.hidden) return;
      const ctx = this.ensure();
      if (!ctx) return;
      const t = ctx.currentTime;
      const n = cfg.notes[this.step % cfg.notes.length];
      const freq = cfg.root * Math.pow(2, n / 12);
      this.tone(freq, cfg.step * 1.8, cfg.wave, cfg.gain, 0, 0, this.musicGain);
      if (this.step % 4 === 0) {
        this.tone(cfg.root / 2, cfg.step * 3.4, "sine", cfg.gain * 0.9, 0, 0, this.musicGain);
      }
      if (this.step % 8 === 3) {
        this.tone(freq * 2, cfg.step * 0.7, "sine", cfg.gain * 0.5, 0, cfg.step * 0.4, this.musicGain);
      }
      this.step++;
    };
    tick();
    this.timer = setInterval(tick, cfg.step * 1000);
  }

  stopMusic() {
    this.mode = null;
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
  }
}

export const audio = new AudioSys();
