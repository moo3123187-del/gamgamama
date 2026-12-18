/* Skyward Ascent — effects: soft dust, glowing sparks and a small synth. */
(function () {
  "use strict";
  const THREE = window.THREE;
  const FX = {};

  FX.glowTexture = function (core, edge) {
    const size = 128;
    const c = document.createElement("canvas");
    c.width = c.height = size;
    const g = c.getContext("2d");
    const grad = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    grad.addColorStop(0, core);
    grad.addColorStop(0.32, core);
    grad.addColorStop(1, edge || "rgba(80,200,255,0)");
    g.fillStyle = grad;
    g.fillRect(0, 0, size, size);
    const tex = new THREE.CanvasTexture(c);
    if ("colorSpace" in tex && THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  };

  class Particles {
    constructor(max, blending) {
      this.max = max;
      this.count = 0;
      this.p = new Float32Array(max * 3);
      this.v = new Float32Array(max * 3);
      this.c = new Float32Array(max * 3);
      this.a = new Float32Array(max);
      this.s = new Float32Array(max);
      this.life = new Float32Array(max);
      this.life0 = new Float32Array(max);
      this.grav = new Float32Array(max);
      this.drag = new Float32Array(max);
      this.geo = new THREE.BufferGeometry();
      this.geo.setAttribute("position", new THREE.BufferAttribute(this.p, 3));
      this.geo.setAttribute("aColor", new THREE.BufferAttribute(this.c, 3));
      this.geo.setAttribute("aAlpha", new THREE.BufferAttribute(this.a, 1));
      this.geo.setAttribute("aSize", new THREE.BufferAttribute(this.s, 1));
      this.geo.setDrawRange(0, 0);
      this.mat = new THREE.ShaderMaterial({
        uniforms: { uScale: { value: 500 } },
        vertexShader: [
          "attribute float aAlpha; attribute float aSize; attribute vec3 aColor;",
          "uniform float uScale;",
          "varying float vA; varying vec3 vC;",
          "void main() {",
          "  vA = aAlpha; vC = aColor;",
          "  vec4 mv = modelViewMatrix * vec4(position, 1.0);",
          "  gl_PointSize = clamp(aSize * uScale / max(-mv.z, 0.2), 1.0, 72.0);",
          "  gl_Position = projectionMatrix * mv;",
          "}"
        ].join("\n"),
        fragmentShader: [
          "varying float vA; varying vec3 vC;",
          "void main() {",
          "  vec2 d = gl_PointCoord - vec2(0.5);",
          "  float r = length(d) * 2.0;",
          "  if (r > 1.0) discard;",
          "  float a = vA * smoothstep(1.0, 0.15, r);",
          "  gl_FragColor = vec4(vC, a);",
          "}"
        ].join("\n"),
        transparent: true,
        depthWrite: false,
        blending: blending
      });
      this.points = new THREE.Points(this.geo, this.mat);
      this.points.frustumCulled = false;
      this.points.renderOrder = 5;
      this.color = new THREE.Color();
    }

    setScale(px) { this.mat.uniforms.uScale.value = px; }

    emit(x, y, z, opts) {
      const o = opts || {};
      const n = Math.min(o.n || 8, this.max - this.count);
      const spread = o.spread == null ? 1 : o.spread;
      const up = o.up == null ? 1.5 : o.up;
      const size = o.size == null ? 0.18 : o.size;
      const life = o.life == null ? 0.7 : o.life;
      const grav = o.gravity == null ? 3 : o.gravity;
      const drag = o.drag == null ? 1.2 : o.drag;
      this.color.set(o.color == null ? 0xd8e8f4 : o.color);
      for (let k = 0; k < n; k++) {
        const i = this.count++;
        const j = i * 3;
        this.p[j] = x + (Math.random() - 0.5) * (o.jitter || 0.2);
        this.p[j + 1] = y + (Math.random() - 0.5) * (o.jitter || 0.2);
        this.p[j + 2] = z + (Math.random() - 0.5) * (o.jitter || 0.2);
        const ang = Math.random() * Math.PI * 2;
        const sp = Math.random() * spread;
        this.v[j] = Math.cos(ang) * sp + (o.vx || 0);
        this.v[j + 1] = up * (0.35 + Math.random()) + (o.vy || 0);
        this.v[j + 2] = Math.sin(ang) * sp + (o.vz || 0);
        this.c[j] = this.color.r;
        this.c[j + 1] = this.color.g;
        this.c[j + 2] = this.color.b;
        this.s[i] = size * (0.6 + Math.random() * 0.8);
        this.a[i] = o.alpha == null ? 1 : o.alpha;
        this.life[i] = this.life0[i] = life * (0.7 + Math.random() * 0.6);
        this.grav[i] = grav;
        this.drag[i] = drag;
      }
    }

    update(dt) {
      let w = 0;
      const p = this.p, v = this.v, c = this.c, a = this.a, s = this.s;
      for (let i = 0; i < this.count; i++) {
        const l = this.life[i] - dt;
        if (l <= 0) continue;
        const j = i * 3, wj = w * 3;
        const d = Math.max(0, 1 - this.drag[i] * dt);
        v[j] *= d; v[j + 2] *= d;
        v[j + 1] -= this.grav[i] * dt;
        p[j] += v[j] * dt; p[j + 1] += v[j + 1] * dt; p[j + 2] += v[j + 2] * dt;
        if (w !== i) {
          p[wj] = p[j]; p[wj + 1] = p[j + 1]; p[wj + 2] = p[j + 2];
          v[wj] = v[j]; v[wj + 1] = v[j + 1]; v[wj + 2] = v[j + 2];
          c[wj] = c[j]; c[wj + 1] = c[j + 1]; c[wj + 2] = c[j + 2];
          a[w] = a[i]; s[w] = s[i];
          this.grav[w] = this.grav[i]; this.drag[w] = this.drag[i];
        }
        this.life[w] = l;
        this.life0[w] = this.life0[i];
        a[w] = (l / this.life0[i]) * (0.42 + 0.58 * Math.min(1, l * 4));
        w++;
      }
      this.count = w;
      this.geo.setDrawRange(0, w);
      this.geo.attributes.position.needsUpdate = true;
      this.geo.attributes.aColor.needsUpdate = true;
      this.geo.attributes.aAlpha.needsUpdate = true;
      this.geo.attributes.aSize.needsUpdate = true;
    }
  }

  FX.Particles = Particles;

  class Sound {
    constructor() {
      this.ctx = null;
      this.noiseBuf = null;
      this.muted = false;
      this.music = { on: false, next: 0, step: 0 };
      this.wind = null;
    }
    get off() {
      if (this.muted) return true;
      const g = window.__arcadeAudio;
      return !!(g && g.muted);
    }
    ensure() {
      if (this.off) return null;
      if (!this.ctx) {
        const C = window.AudioContext || window.webkitAudioContext;
        if (!C) return null;
        try { this.ctx = new C(); } catch (e) { return null; }
      }
      if (this.ctx.state === "suspended") {
        const p = this.ctx.resume();
        if (p && p.catch) p.catch(function () {});
      }
      return this.ctx;
    }
    tone(f0, f1, dur, type, vol, delay) {
      const ctx = this.ensure();
      if (!ctx) return;
      const t = ctx.currentTime + (delay || 0);
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type || "sine";
      osc.frequency.setValueAtTime(Math.max(20, f0), t);
      if (f1 && f1 !== f0) osc.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol || 0.05), t + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + dur + 0.02);
    }
    noise(dur, vol, freq) {
      const ctx = this.ensure();
      if (!ctx) return;
      if (!this.noiseBuf) {
        const n = Math.floor(ctx.sampleRate * 0.3);
        this.noiseBuf = ctx.createBuffer(1, n, ctx.sampleRate);
        const d = this.noiseBuf.getChannelData(0);
        for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
      }
      const t = ctx.currentTime;
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuf;
      const filter = ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.setValueAtTime(freq || 600, t);
      filter.frequency.exponentialRampToValueAtTime(120, t + dur);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(vol || 0.06, t);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      src.connect(filter).connect(gain).connect(ctx.destination);
      src.start(t);
      src.stop(t + dur + 0.02);
    }
    click() { this.tone(660, 660, 0.06, "square", 0.028); }
    jump() { this.tone(300, 640, 0.12, "triangle", 0.05); }
    doubleJump() { this.tone(520, 1040, 0.16, "triangle", 0.055); this.tone(780, 1560, 0.12, "sine", 0.02, 0.03); }
    land(power) { this.noise(0.12 + (power || 0) * 0.06, 0.05, 420); }
    step() { this.noise(0.05, 0.012, 900); }
    shard(n) {
      const base = 660 * Math.pow(1.06, n || 0);
      this.tone(base, base, 0.16, "sine", 0.06);
      this.tone(base * 1.5, base * 1.5, 0.22, "sine", 0.045, 0.06);
      this.tone(base * 2, base * 2, 0.3, "triangle", 0.02, 0.12);
    }
    checkpoint() { this.tone(523, 523, 0.14, "sine", 0.04); this.tone(784, 784, 0.22, "sine", 0.035, 0.08); }
    unlock() {
      [523, 659, 784, 1047].forEach((f, i) => this.tone(f, f, 0.32, "triangle", 0.045, i * 0.09));
    }
    win() {
      [523, 659, 784, 1047, 1319].forEach((f, i) => this.tone(f, f, 0.5, "triangle", 0.05, i * 0.11));
      this.tone(262, 262, 1.2, "sine", 0.03, 0.1);
    }
    fall() { this.tone(320, 110, 0.38, "sawtooth", 0.035); }
    respawn() { this.tone(220, 540, 0.22, "sine", 0.035); }
    whoosh() { this.noise(0.55, 0.065, 1300); this.tone(180, 540, 0.5, "sine", 0.03); }
    highFive() { this.tone(392, 392, 0.12, "triangle", 0.04); this.tone(587, 587, 0.2, "triangle", 0.035, 0.07); }
    finalBeam() {
      [130.8, 196, 261.6, 392, 523.2, 659.2].forEach((f, i) => this.tone(f, f, 1.8, i < 2 ? "sine" : "triangle", 0.05 - i * 0.004, i * 0.07));
    }
    pad(freq, dur, vol, type, attack) {
      const ctx = this.ensure();
      if (!ctx) return;
      try {
        const t = ctx.currentTime;
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(vol, t + (attack || 0.5));
        g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        g.connect(ctx.destination);
        for (let i = 0; i < 2; i++) {
          const o = ctx.createOscillator();
          o.type = type || "sine";
          o.frequency.value = freq * (i ? 1.006 : 1);
          o.connect(g);
          o.start(t);
          o.stop(t + dur + 0.05);
        }
      } catch (e) {}
    }
    startAmbient() {
      const ctx = this.ensure();
      if (!ctx || this.music.on) return;
      this.music.on = true;
      try {
        const len = Math.floor(ctx.sampleRate * 2.4);
        const buf = ctx.createBuffer(1, len, ctx.sampleRate);
        const d = buf.getChannelData(0);
        let last = 0;
        for (let i = 0; i < len; i++) {
          last = last * 0.955 + (Math.random() * 2 - 1) * 0.045;
          d[i] = last * 3.4;
        }
        const src = ctx.createBufferSource();
        src.buffer = buf;
        src.loop = true;
        const f = ctx.createBiquadFilter();
        f.type = "bandpass";
        f.frequency.value = 460;
        f.Q.value = 0.6;
        const g = ctx.createGain();
        g.gain.value = 0;
        src.connect(f); f.connect(g); g.connect(ctx.destination);
        src.start();
        this.wind = { gain: g, filter: f, src: src };
      } catch (e) {}
    }
    /* Call every frame: wind noise follows speed and height, a soft pad and
       sparse bells play a slow four-chord loop. */
    updateAmbient(dt, info) {
      if (this.off) {
        if (this.wind) { try { this.wind.gain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.2); } catch (e) {} }
        return;
      }
      if (!this.music.on) this.startAmbient();
      const ctx = this.ctx;
      if (!ctx) return;
      const t = ctx.currentTime;
      try {
        if (this.wind) {
          const w = Math.min(0.05, 0.011 + (info.speed || 0) * 0.0016 + (info.air ? 0.015 : 0) + (info.height || 0) * 0.00022);
          this.wind.gain.gain.setTargetAtTime(w, t, 0.35);
          this.wind.filter.frequency.setTargetAtTime(340 + (info.speed || 0) * 24 + (info.air ? 190 : 0), t, 0.3);
        }
      } catch (e) {}
      if (t < this.music.next) return;
      const chords = [
        [220, 277.18, 329.63, 440],
        [174.61, 220, 261.63, 329.63],
        [196, 246.94, 293.66, 392],
        [164.81, 196, 246.94, 329.63]
      ];
      const bar = Math.floor(this.music.step / 8) % chords.length;
      const chord = chords[bar];
      const beat = this.music.step % 8;
      if (beat === 0) {
        for (let i = 0; i < chord.length; i++) this.pad(chord[i], 4.6, 0.022 / (1 + i * 0.35), "sine", i === 0 ? 0.6 : 2.6);
      }
      const notes = [0, 2, 1, 3, 2, 1, 3, 2];
      const base = chord[notes[beat]] * (beat % 4 === 3 ? 2 : 1) * 2;
      this.tone(base, base, 0.5, "triangle", (info.height || 0) > 42 ? 0.013 : 0.009);
      this.music.step++;
      this.music.next = t + 0.62;
    }
  }
  FX.Sound = Sound;

  window.FX = FX;
})();
