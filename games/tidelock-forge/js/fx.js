/* Tidelock Forge — effects and sound: HDR bloom post-processing, GPU particles,
   ground decals, slash arcs, arc bolts, damage popups and a Web Audio synth
   (sound effects, generative music and surf ambience). */
(function () {
  "use strict";
  var THREE = window.THREE;
  var FX = {};
  var TAU = Math.PI * 2;

  /* ================================================================ post */
  var VERT_FS = "varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }";
  var BRIGHT_FS = [
    "varying vec2 vUv; uniform sampler2D tSrc; uniform float uThreshold; uniform float uKnee;",
    "void main(){",
    "  vec3 c = texture2D(tSrc, vUv).rgb;",
    "  float br = max(c.r, max(c.g, c.b));",
    "  float soft = clamp(br - uThreshold + uKnee, 0.0, 2.0 * uKnee);",
    "  soft = soft * soft / (4.0 * uKnee + 1e-4);",
    "  float contrib = max(soft, br - uThreshold) / max(br, 1e-4);",
    "  gl_FragColor = vec4(c * contrib, 1.0);",
    "}"
  ].join("\n");
  var BLUR_FS = [
    "varying vec2 vUv; uniform sampler2D tSrc; uniform vec2 uDir;",
    "void main(){",
    "  vec3 c = texture2D(tSrc, vUv).rgb * 0.2270270270;",
    "  c += texture2D(tSrc, vUv + uDir * 1.3846153846).rgb * 0.3162162162;",
    "  c += texture2D(tSrc, vUv - uDir * 1.3846153846).rgb * 0.3162162162;",
    "  c += texture2D(tSrc, vUv + uDir * 3.2307692308).rgb * 0.0702702703;",
    "  c += texture2D(tSrc, vUv - uDir * 3.2307692308).rgb * 0.0702702703;",
    "  gl_FragColor = vec4(c, 1.0);",
    "}"
  ].join("\n");
  var COPY_FS = [
    "varying vec2 vUv; uniform sampler2D tSrc; uniform vec2 uTexel;",
    "void main(){",
    "  vec3 c = texture2D(tSrc, vUv + uTexel * vec2(-1.0, -1.0)).rgb;",
    "  c += texture2D(tSrc, vUv + uTexel * vec2(1.0, -1.0)).rgb;",
    "  c += texture2D(tSrc, vUv + uTexel * vec2(-1.0, 1.0)).rgb;",
    "  c += texture2D(tSrc, vUv + uTexel * vec2(1.0, 1.0)).rgb;",
    "  gl_FragColor = vec4(c * 0.25, 1.0);",
    "}"
  ].join("\n");
  var COMP_FS = [
    "varying vec2 vUv; uniform sampler2D tScene, tB0, tB1, tB2;",
    "uniform float uBloom, uExposure, uHurt, uFade, uFlash, uVig, uTime, uSat, uW0, uW1, uW2;",
    "vec3 aces(vec3 x){ return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0); }",
    "float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 79.233))) * 43758.5453); }",
    "void main(){",
    "  vec3 c = texture2D(tScene, vUv).rgb;",
    "  vec3 b = texture2D(tB0, vUv).rgb * uW0 + texture2D(tB1, vUv).rgb * uW1 + texture2D(tB2, vUv).rgb * uW2;",
    "  c += b * uBloom;",
    "  c *= uExposure;",
    "  c = aces(c);",
    "  float l = dot(c, vec3(0.2126, 0.7152, 0.0722));",
    "  c = mix(vec3(l), c, uSat);",
    "  float r = length((vUv - 0.5) * vec2(1.12, 1.0));",
    "  c *= 1.0 - uVig * smoothstep(0.34, 1.02, r);",
    "  float edge = smoothstep(0.30, 0.95, r);",
    "  c += vec3(1.0, 0.10, 0.06) * uHurt * edge * edge;",
    "  c = mix(c, vec3(1.0, 0.95, 0.86), clamp(uFlash, 0.0, 1.0) * (0.35 + 0.65 * edge));",
    "  c = max(c, 0.0);",
    "  vec3 lo = c * 12.92; vec3 hi = 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055;",
    "  c = mix(lo, hi, step(vec3(0.0031308), c));",
    "  c += (hash(vUv * vec2(1733.0, 977.0) + floor(uTime * 24.0)) - 0.5) * 0.016;",
    "  c = mix(c, vec3(0.015, 0.022, 0.04), clamp(uFade, 0.0, 1.0));",
    "  gl_FragColor = vec4(c, 1.0);",
    "}"
  ].join("\n");

  var COMP_LITE_FS = [
    "varying vec2 vUv; uniform sampler2D tScene;",
    "uniform float uExposure, uHurt, uFade, uFlash, uVig, uTime, uSat;",
    "vec3 aces(vec3 x){ return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0); }",
    "float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 79.233))) * 43758.5453); }",
    "void main(){",
    "  vec3 c = texture2D(tScene, vUv).rgb;",
    "  c *= uExposure;",
    "  c = aces(c);",
    "  float l = dot(c, vec3(0.2126, 0.7152, 0.0722));",
    "  c = mix(vec3(l), c, uSat);",
    "  float r = length((vUv - 0.5) * vec2(1.12, 1.0));",
    "  c *= 1.0 - uVig * smoothstep(0.34, 1.02, r);",
    "  float edge = smoothstep(0.30, 0.95, r);",
    "  c += vec3(1.0, 0.10, 0.06) * uHurt * edge * edge;",
    "  c = mix(c, vec3(1.0, 0.95, 0.86), clamp(uFlash, 0.0, 1.0) * (0.35 + 0.65 * edge));",
    "  c = max(c, 0.0);",
    "  vec3 lo = c * 12.92; vec3 hi = 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055;",
    "  c = mix(lo, hi, step(vec3(0.0031308), c));",
    "  c += (hash(vUv * vec2(1733.0, 977.0) + floor(uTime * 24.0)) - 0.5) * 0.016;",
    "  c = mix(c, vec3(0.015, 0.022, 0.04), clamp(uFade, 0.0, 1.0));",
    "  gl_FragColor = vec4(c, 1.0);",
    "}"
  ].join("\n");
  function PostFX(renderer, scene, camera) {
    this.renderer = renderer; this.scene = scene; this.camera = camera;
    this.w = 0; this.h = 0; this.level = 3; this.builtLevel = -1;
    this.enabled = false; this.bypass = false; this.noMSAA = false; this.lite = false;
    this.passes = 12; this.disposedTargets = 0; this.disposedAll = 0;
    this.lastSceneCalls = 0; this.lastSceneTris = 0;
    this.u = {
      uBloom: { value: 0.95 }, uExposure: { value: 1.08 }, uHurt: { value: 0 },
      uFade: { value: 0 }, uFlash: { value: 0 }, uVig: { value: 0.42 }, uTime: { value: 0 }, uSat: { value: 1.06 }
    };
    try {
      var caps = renderer.capabilities;
      var gl = renderer.getContext();
      var hf = caps.isWebGL2 && (gl.getExtension("EXT_color_buffer_float") || gl.getExtension("EXT_color_buffer_half_float"));
      this.enabled = !!hf;
    } catch (e) { this.enabled = false; }
    this.fsScene = new THREE.Scene();
    this.fsCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    var g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
    g.setAttribute("uv", new THREE.BufferAttribute(new Float32Array([0, 0, 2, 0, 0, 2]), 2));
    this.fsQuad = new THREE.Mesh(g, null);
    this.fsQuad.frustumCulled = false;
    this.fsScene.add(this.fsQuad);
    function mat(fs, uniforms) {
      return new THREE.ShaderMaterial({ vertexShader: VERT_FS, fragmentShader: fs, uniforms: uniforms, depthTest: false, depthWrite: false });
    }
    this.mBright = mat(BRIGHT_FS, { tSrc: { value: null }, uThreshold: { value: 0.78 }, uKnee: { value: 0.35 } });
    this.mBlur = mat(BLUR_FS, { tSrc: { value: null }, uDir: { value: new THREE.Vector2() } });
    this.mCopy = mat(COPY_FS, { tSrc: { value: null }, uTexel: { value: new THREE.Vector2() } });
    this.mComp = mat(COMP_FS, {
      tScene: { value: null }, tB0: { value: null }, tB1: { value: null }, tB2: { value: null },
      uW0: { value: 0.50 }, uW1: { value: 0.58 }, uW2: { value: 0.66 },
      uBloom: this.u.uBloom, uExposure: this.u.uExposure, uHurt: this.u.uHurt, uFade: this.u.uFade,
      uFlash: this.u.uFlash, uVig: this.u.uVig, uTime: this.u.uTime, uSat: this.u.uSat
    });
    this.mCompLite = mat(COMP_LITE_FS, {
      tScene: { value: null },
      uExposure: this.u.uExposure, uHurt: this.u.uHurt, uFade: this.u.uFade,
      uFlash: this.u.uFlash, uVig: this.u.uVig, uTime: this.u.uTime, uSat: this.u.uSat
    });
    this.applyLevel(this.level);
    var s = renderer.getSize(new THREE.Vector2());
    this.setSize(s.x, s.y);
  }
  /* Quality levels: 3 = full (MSAA + three bloom mips), 2 = two bloom mips and no MSAA,
     1 = half-res bloom only, 0 = direct render (post bypassed). Dropped render targets
     are disposed at once so lower tiers do not keep GPU memory. */
  PostFX.prototype.disposeTargets = function () {
    var ids = ["sceneRT", "b0a", "b0b", "b1a", "b1b", "b2a", "b2b"], n = 0;
    for (var i = 0; i < ids.length; i++) {
      var rt = this[ids[i]];
      if (rt) { rt.dispose(); this[ids[i]] = null; n++; }
    }
    this.sz = null; this.builtLevel = -1;
    this.disposedTargets += n;
    return n;
  };
  PostFX.prototype.applyLevel = function (level, w, h) {
    level = Math.max(0, Math.min(3, level | 0));
    if (this.lite) level = 1;
    var sizeGiven = w != null && h != null;
    if (sizeGiven) { this.w = Math.max(2, w | 0); this.h = Math.max(2, h | 0); }
    var changed = this.level !== level || sizeGiven;
    this.level = level;
    this.noMSAA = level < 3 || this.lite;
    this.bypass = level === 0;
    if (this.mComp) {
      var w = this.mComp.uniforms;
      w.uW0.value = level === 1 ? 0.88 : 0.50;
      w.uW1.value = level === 2 ? 0.66 : level >= 3 ? 0.58 : 0.0;
      w.uW2.value = level >= 3 ? 0.66 : 0.0;
    }
    this.applyRendererMode();
    if (!changed && this.builtLevel === (this.lite ? -2 : level)) return;
    if (level === 0) { this.disposeTargets(); this.passes = 1; return; }
    this.passes = this.lite ? 2 : level === 3 ? 11 : level === 2 ? 8 : 5;
    if ((this.w > 2 || this.h > 2) && (sizeGiven || changed || this.builtLevel !== (this.lite ? -2 : level))) {
      var cw = this.w, ch = this.h;
      this.disposeTargets();
      this.setSize(cw, ch);
    } else if (!changed && this.builtLevel === (this.lite ? -2 : level)) return;
    else this.builtLevel = -1;
  };
  PostFX.prototype.setLevel = function (level, w, h) { this.applyLevel(level, w, h); };
  PostFX.prototype.applyRendererMode = function () {
    var r = this.renderer;
    if (this.enabled && !this.bypass) {
      r.toneMapping = THREE.NoToneMapping;
    } else {
      r.toneMapping = THREE.ACESFilmicToneMapping;
      r.toneMappingExposure = 1.12;
    }
  };
  PostFX.prototype.setSize = function (w, h) {
    w = Math.max(2, w | 0); h = Math.max(2, h | 0);
    if (w === this.w && h === this.h && this.sceneRT && this.builtLevel === (this.lite ? -2 : this.level)) return;
    this.w = w; this.h = h;
    if (!this.enabled || this.level === 0) return;
    this.disposeTargets();
    function rt(w2, h2, opts) {
      var r = new THREE.WebGLRenderTarget(Math.max(1, w2), Math.max(1, h2), Object.assign({
        type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter,
        depthBuffer: false, stencilBuffer: false
      }, opts || {}));
      r.texture.generateMipmaps = false;
      return r;
    }
    var lv = this.level;
    if (this.lite) {
      this.sceneRT = rt(w, h, { depthBuffer: true, samples: 0 });
      this.sz = { w0: 2, h0: 2, w1: 2, h1: 2, w2: 2, h2: 2 };
      this.builtLevel = -2;
      return;
    }
    var samples = (lv >= 3 && this.renderer.capabilities.isWebGL2 && !this.noMSAA) ? 4 : 0;
    this.sceneRT = rt(w, h, { depthBuffer: true, samples: samples });
    var w0 = Math.max(2, w >> 1), h0 = Math.max(2, h >> 1);
    var w1 = Math.max(2, w >> 2), h1 = Math.max(2, h >> 2);
    var w2 = Math.max(2, w >> 3), h2 = Math.max(2, h >> 3);
    if (lv >= 1) { this.b0a = rt(w0, h0); this.b0b = rt(w0, h0); }
    if (lv >= 2) { this.b1a = rt(w1, h1); this.b1b = rt(w1, h1); }
    if (lv >= 3) { this.b2a = rt(w2, h2); this.b2b = rt(w2, h2); }
    this.sz = { w0: w0, h0: h0, w1: w1, h1: h1, w2: w2, h2: h2 };
    this.builtLevel = lv;
  };
  PostFX.prototype.lowQuality = function () { this.applyLevel(2); };
  PostFX.prototype.pass = function (material, target) {
    this.fsQuad.material = material;
    this.renderer.setRenderTarget(target || null);
    this.renderer.render(this.fsScene, this.fsCam);
  };
  PostFX.prototype.render = function (dt) {
    var r = this.renderer;
    this.u.uTime.value += dt;
    if (!this.enabled || this.bypass || this.level === 0 || !this.sceneRT) {
      r.setRenderTarget(null);
      r.render(this.scene, this.camera);
      this.lastSceneCalls = r.info.render.calls; this.lastSceneTris = r.info.render.triangles;
      return;
    }
    r.setRenderTarget(this.sceneRT);
    r.render(this.scene, this.camera);
    this.lastSceneCalls = r.info.render.calls; this.lastSceneTris = r.info.render.triangles;
    if (this.lite) {
      this.mCompLite.uniforms.tScene.value = this.sceneRT.texture;
      this.pass(this.mCompLite, null);
      return;
    }
    var sz = this.sz, lv = this.level;
    // bright pass -> half res
    this.mBright.uniforms.tSrc.value = this.sceneRT.texture;
    this.pass(this.mBright, this.b0a);
    // blur half
    this.mBlur.uniforms.tSrc.value = this.b0a.texture; this.mBlur.uniforms.uDir.value.set(1 / sz.w0, 0); this.pass(this.mBlur, this.b0b);
    this.mBlur.uniforms.tSrc.value = this.b0b.texture; this.mBlur.uniforms.uDir.value.set(0, 1 / sz.h0); this.pass(this.mBlur, this.b0a);
    if (lv >= 2) {
      // downsample + blur quarter
      this.mCopy.uniforms.tSrc.value = this.b0a.texture; this.mCopy.uniforms.uTexel.value.set(1 / sz.w0, 1 / sz.h0); this.pass(this.mCopy, this.b1a);
      this.mBlur.uniforms.tSrc.value = this.b1a.texture; this.mBlur.uniforms.uDir.value.set(1 / sz.w1, 0); this.pass(this.mBlur, this.b1b);
      this.mBlur.uniforms.tSrc.value = this.b1b.texture; this.mBlur.uniforms.uDir.value.set(0, 1 / sz.h1); this.pass(this.mBlur, this.b1a);
    }
    if (lv >= 3) {
      // downsample + blur eighth
      this.mCopy.uniforms.tSrc.value = this.b1a.texture; this.mCopy.uniforms.uTexel.value.set(1 / sz.w1, 1 / sz.h1); this.pass(this.mCopy, this.b2a);
      this.mBlur.uniforms.tSrc.value = this.b2a.texture; this.mBlur.uniforms.uDir.value.set(1 / sz.w2, 0); this.pass(this.mBlur, this.b2b);
      this.mBlur.uniforms.tSrc.value = this.b2b.texture; this.mBlur.uniforms.uDir.value.set(0, 1 / sz.h2); this.pass(this.mBlur, this.b2a);
    }
    // composite to screen
    var m = this.mComp.uniforms;
    m.tScene.value = this.sceneRT.texture; m.tB0.value = this.b0a.texture;
    m.tB1.value = (lv >= 2 && this.b1a) ? this.b1a.texture : this.b0a.texture;
    m.tB2.value = (lv >= 3 && this.b2a) ? this.b2a.texture : this.b0a.texture;
    this.pass(this.mComp, null);
  };
  PostFX.prototype.destroy = function () {
    this.disposedAll += this.disposeTargets();
    var keys = ["mBright", "mBlur", "mCopy", "mComp", "mCompLite"];
    for (var i = 0; i < keys.length; i++) if (this[keys[i]]) this[keys[i]].dispose();
    if (this.fsQuad && this.fsQuad.geometry) this.fsQuad.geometry.dispose();
    this.enabled = false;
  };
  FX.PostFX = PostFX;

  /* ============================================================ textures */
  FX.glowTexture = function (core, edge, size) {
    size = size || 128;
    var c = document.createElement("canvas"); c.width = c.height = size;
    var g = c.getContext("2d");
    var gr = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    gr.addColorStop(0, core || "rgba(255,255,255,1)");
    gr.addColorStop(0.28, core || "rgba(255,255,255,0.85)");
    gr.addColorStop(0.62, edge || "rgba(255,255,255,0.18)");
    gr.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = gr; g.fillRect(0, 0, size, size);
    var t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };
  FX.ringTexture = function () {
    var S = 128; var c = document.createElement("canvas"); c.width = c.height = S;
    var g = c.getContext("2d");
    var gr = g.createRadialGradient(S / 2, S / 2, S * 0.30, S / 2, S / 2, S * 0.5);
    gr.addColorStop(0, "rgba(255,255,255,0)");
    gr.addColorStop(0.62, "rgba(255,255,255,0.05)");
    gr.addColorStop(0.84, "rgba(255,255,255,0.95)");
    gr.addColorStop(0.95, "rgba(255,255,255,0.35)");
    gr.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = gr; g.fillRect(0, 0, S, S);
    var t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };

  /* ============================================================ particles */
  function Particles(max, additive) {
    this.max = max; this.cap = max; this.mul = 1; this.count = 0;
    this.p = new Float32Array(max * 3); this.v = new Float32Array(max * 3);
    this.c = new Float32Array(max * 3); this.a = new Float32Array(max);
    this.s = new Float32Array(max); this.life = new Float32Array(max); this.life0 = new Float32Array(max);
    this.grav = new Float32Array(max); this.drag = new Float32Array(max);
    this.grow = new Float32Array(max);
    this.geo = new THREE.BufferGeometry();
    this.geo.setAttribute("position", new THREE.BufferAttribute(this.p, 3).setUsage(THREE.DynamicDrawUsage));
    this.geo.setAttribute("aColor", new THREE.BufferAttribute(this.c, 3).setUsage(THREE.DynamicDrawUsage));
    this.geo.setAttribute("aAlpha", new THREE.BufferAttribute(this.a, 1).setUsage(THREE.DynamicDrawUsage));
    this.geo.setAttribute("aSize", new THREE.BufferAttribute(this.s, 1).setUsage(THREE.DynamicDrawUsage));
    this.geo.setDrawRange(0, 0);
    this.mat = new THREE.ShaderMaterial({
      uniforms: { uScale: { value: 600 } },
      vertexShader: [
        "attribute float aAlpha; attribute float aSize; attribute vec3 aColor; uniform float uScale;",
        "varying float vA; varying vec3 vC;",
        "void main(){ vA = aAlpha; vC = aColor; vec4 mv = modelViewMatrix * vec4(position, 1.0);",
        " gl_PointSize = clamp(aSize * uScale / max(-mv.z, 0.4), 1.0, 90.0); gl_Position = projectionMatrix * mv; }"
      ].join("\n"),
      fragmentShader: [
        "varying float vA; varying vec3 vC;",
        "void main(){ vec2 d = gl_PointCoord - vec2(0.5); float r = length(d) * 2.0; if (r > 1.0) discard;",
        " float a = vA * smoothstep(1.0, 0.18, r); gl_FragColor = vec4(vC, a); }"
      ].join("\n"),
      transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending
    });
    this.points = new THREE.Points(this.geo, this.mat);
    this.points.frustumCulled = false; this.points.renderOrder = 6;
    this.col = new THREE.Color();
  }
  Particles.prototype.setScale = function (px) { this.mat.uniforms.uScale.value = px; };
  Particles.prototype.setBudget = function (cap, mul) {
    this.cap = Math.max(16, Math.min(this.max, cap | 0));
    this.mul = mul == null ? 1 : Math.max(0, mul);
    if (this.count > this.cap) {
      this.count = this.cap;
      this.geo.setDrawRange(0, this.cap);
      this.geo.attributes.position.needsUpdate = true;
      this.geo.attributes.aAlpha.needsUpdate = true;
    }
  };
  Particles.prototype.emit = function (x, y, z, o) {
    o = o || {};
    var room = this.cap - this.count;
    if (room <= 0) return;
    var req = o.n || 1, n;
    if (req > 1) n = Math.max(1, Math.round(req * this.mul));
    else n = (this.mul < 0.98 && Math.random() > this.mul + 0.25) ? 0 : 1;
    n = Math.min(n, room);
    if (n <= 0) return;
    var spread = o.spread == null ? 0.4 : o.spread;
    var jit = o.jitter == null ? 0.15 : o.jitter;
    var life = o.life == null ? 0.6 : o.life;
    var size = o.size == null ? 0.3 : o.size;
    var a = o.alpha == null ? 1 : o.alpha;
    var col = this.col.set(o.color == null ? 0xffffff : o.color);
    var cr = col.r, cg = col.g, cb = col.b;
    if (o.color2 != null) {
      var c2 = new THREE.Color(o.color2);
      cr = (cr + c2.r) * 0.5; cg = (cg + c2.g) * 0.5; cb = (cb + c2.b) * 0.5;
    }
    for (var k = 0; k < n; k++) {
      var i = this.count++;
      var j = i * 3;
      this.p[j] = x + (Math.random() - 0.5) * jit; this.p[j + 1] = y + (Math.random() - 0.5) * jit; this.p[j + 2] = z + (Math.random() - 0.5) * jit;
      var ang = Math.random() * TAU;
      var sp = Math.random() * spread;
      this.v[j] = Math.cos(ang) * sp + (o.vx || 0);
      this.v[j + 1] = (o.up == null ? 1.2 : o.up) * (0.4 + Math.random() * 0.9) + (o.vy || 0);
      this.v[j + 2] = Math.sin(ang) * sp + (o.vz || 0);
      this.c[j] = cr; this.c[j + 1] = cg; this.c[j + 2] = cb;
      this.s[i] = size * (0.65 + Math.random() * 0.7);
      this.a[i] = a;
      this.life[i] = this.life0[i] = life * (0.75 + Math.random() * 0.5);
      this.grav[i] = o.gravity == null ? 4 : o.gravity;
      this.drag[i] = o.drag == null ? 1.4 : o.drag;
      this.grow[i] = o.grow == null ? 0 : o.grow;
    }
  };
  Particles.prototype.burst = function (x, y, z, n, o) {
    o = o || {};
    var speed = o.speed == null ? 6 : o.speed;
    var self = this;
    for (var k = 0; k < n; k++) {
      var ang = Math.random() * TAU, el = (Math.random() - 0.25) * 1.5;
      var sp = speed * (0.35 + Math.random() * 0.75);
      this.emit(x, y, z, {
        n: 1, spread: 0, jitter: o.jitter == null ? 0.3 : o.jitter, size: o.size == null ? 0.3 : o.size,
        life: o.life == null ? 0.55 : o.life, color: o.color == null ? 0xffffff : o.color,
        alpha: o.alpha == null ? 1 : o.alpha, gravity: o.gravity == null ? 7 : o.gravity,
        drag: o.drag == null ? 1.6 : o.drag, up: o.up == null ? 0.4 : o.up, grow: o.grow,
        vx: Math.cos(ang) * Math.cos(el) * sp, vy: Math.sin(el) * sp + (o.vy || 0), vz: Math.sin(ang) * Math.cos(el) * sp
      });
    }
  };
  Particles.prototype.update = function (dt) {
    var w = 0, p = this.p, v = this.v, a = this.a, s = this.s;
    var lim = Math.min(this.count, this.cap);
    for (var i = 0; i < lim; i++) {
      var l = this.life[i] - dt;
      if (l <= 0) continue;
      var j = i * 3, wj = w * 3;
      var d = Math.max(0, 1 - this.drag[i] * dt);
      v[j] *= d; v[j + 2] *= d; v[j + 1] = v[j + 1] * d - this.grav[i] * dt;
      p[j] += v[j] * dt; p[j + 1] += v[j + 1] * dt; p[j + 2] += v[j + 2] * dt;
      if (w !== i) {
        p[wj] = p[j]; p[wj + 1] = p[j + 1]; p[wj + 2] = p[j + 2];
        v[wj] = v[j]; v[wj + 1] = v[j + 1]; v[wj + 2] = v[j + 2];
        this.c[wj] = this.c[j]; this.c[wj + 1] = this.c[j + 1]; this.c[wj + 2] = this.c[j + 2];
        this.s[w] = s[i]; this.grav[w] = this.grav[i]; this.drag[w] = this.drag[i]; this.life0[w] = this.life0[i]; this.grow[w] = this.grow[i];
      }
      this.life[w] = l;
      var k = l / this.life0[w];
      a[w] = a[w] * (k > 0.6 ? 1 : (k < 0.25 ? k / 0.25 : 1));
      if (this.grow[w]) s[w] += this.grow[w] * dt;
      w++;
    }
    this.count = w;
    this.geo.setDrawRange(0, w);
    this.geo.attributes.position.needsUpdate = true;
    this.geo.attributes.aColor.needsUpdate = true;
    this.geo.attributes.aAlpha.needsUpdate = true;
    this.geo.attributes.aSize.needsUpdate = true;
  };
  Particles.prototype.clear = function () { this.count = 0; this.geo.setDrawRange(0, 0); };
  FX.Particles = Particles;

  /* ================================================================ decals */
  function Decals(scene) {
    this.scene = scene;
    this.rings = []; this.discs = []; this.pillars = [];
    this.texRing = FX.ringTexture();
    this.texDisc = FX.glowTexture("rgba(255,255,255,0.95)", "rgba(255,255,255,0.28)");
    var ringGeo = new THREE.RingGeometry(0.80, 1.0, 64).rotateX(-Math.PI / 2);
    var discGeo = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
    var pilGeo = new THREE.CylinderGeometry(0.35, 1, 1, 20, 1, true).translate(0, 0.5, 0);
    this.ringGeo = ringGeo; this.discGeo = discGeo; this.pilGeo = pilGeo;
    var self = this;
    function mkRing() {
      var m = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false }));
      m.visible = false; m.renderOrder = 3; scene.add(m); return m;
    }
    function mkDisc() {
      var m = new THREE.Mesh(discGeo, new THREE.MeshBasicMaterial({ map: self.texDisc, color: 0xffffff, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false }));
      m.visible = false; m.renderOrder = 2; scene.add(m); return m;
    }
    for (var i = 0; i < 26; i++) this.rings.push({ mesh: mkRing(), on: false, t: 0, life: 1, r0: 1, r1: 1, delay: 0, mode: 0, o0: 1, y: 0 });
    for (var d = 0; d < 14; d++) this.discs.push({ mesh: mkDisc(), on: false, t: 0, life: 1, r: 1, delay: 0, mode: 0, o0: 1, pulse: 0 });
  }
  Decals.prototype.ring = function (o) {
    var it = null;
    for (var i = 0; i < this.rings.length; i++) if (!this.rings[i].on) { it = this.rings[i]; break; }
    if (!it) { it = this.rings[0]; for (var j = 0; j < this.rings.length; j++) if (this.rings[j].t > it.t) it = this.rings[j]; }
    it.on = true; it.t = -(o.delay || 0); it.life = o.life || 0.5; it.r0 = o.r0 != null ? o.r0 : 0.5; it.r1 = o.r1 != null ? o.r1 : 4;
    it.o0 = o.opacity != null ? o.opacity : 1; it.y = o.y != null ? o.y : 0.12;
    it.mode = o.hold ? 1 : 0; it.pulse = o.pulse || 0;
    it.onHit = o.onHit || null; it.hitR = -1;
    var m = it.mesh;
    m.position.set(o.x, it.y, o.z);
    m.material.color.set(o.color != null ? o.color : 0xffffff);
    m.scale.set(it.r0, 1, it.r0);
    m.material.opacity = 0; m.visible = true;
    return it;
  };
  Decals.prototype.disc = function (o) {
    var it = null;
    for (var i = 0; i < this.discs.length; i++) if (!this.discs[i].on) { it = this.discs[i]; break; }
    if (!it) { it = this.discs[0]; for (var j = 0; j < this.discs.length; j++) if (this.discs[j].t > it.t) it = this.discs[j]; }
    it.on = true; it.t = -(o.delay || 0); it.life = o.life || 1; it.r = o.r || 3; it.o0 = o.opacity != null ? o.opacity : 0.5;
    it.mode = o.tele ? 1 : (o.pulse ? 2 : 0); it.pulse = o.pulse || 0; it.warn = o.warn || 0;
    var m = it.mesh;
    m.position.set(o.x, o.y != null ? o.y : 0.1, o.z);
    m.material.color.set(o.color != null ? o.color : 0xffffff);
    m.scale.set(it.r, 1, it.r);
    m.material.opacity = 0; m.visible = true;
    return it;
  };
  Decals.prototype.pillar = function (o) {
    var it = null;
    for (var i = 0; i < this.pillars.length; i++) if (!this.pillars[i].on) { it = this.pillars[i]; break; }
    if (!it) {
      var m = new THREE.Mesh(this.pilGeo, new THREE.ShaderMaterial({
        uniforms: { uColor: { value: new THREE.Color(0xffffff) }, uOp: { value: 0 } },
        vertexShader: "varying vec2 vUv; varying vec3 vN; varying vec3 vV; void main(){ vUv = uv; vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }",
        fragmentShader: "varying vec2 vUv; varying vec3 vN; varying vec3 vV; uniform vec3 uColor; uniform float uOp; void main(){ float f = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 1.3); float a = uOp * (0.22 + 0.78 * f) * mix(0.28, 1.0, vUv.y); gl_FragColor = vec4(uColor, a); }",
        transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide
      }));
      m.visible = false; m.renderOrder = 4; this.scene.add(m);
      it = { mesh: m, on: false, t: 0, life: 1, delay: 0, o0: 1, perm: false };
      this.pillars.push(it);
    }
    it.on = true; it.t = -(o.delay || 0); it.life = o.life || 0.6; it.o0 = o.opacity != null ? o.opacity : 1; it.perm = !!o.perm;
    var mesh = it.mesh;
    mesh.position.set(o.x, o.y != null ? o.y : 0, o.z);
    mesh.scale.set(o.rBottom || 4, o.h || 10, o.rBottom || 4);
    // the geometry is a cone: top radius 0.35, bottom 1 (unit height)
    mesh.material.uniforms.uColor.value.set(o.color != null ? o.color : 0xffffff);
    mesh.material.uniforms.uOp.value = 0; mesh.visible = true;
    return it;
  };
  Decals.prototype.update = function (dt) {
    var i, it, k, m;
    for (i = 0; i < this.rings.length; i++) {
      it = this.rings[i]; if (!it.on) continue;
      it.t += dt; if (it.t < 0) { continue; }
      m = it.mesh;
      if (it.t >= it.life) { it.on = false; m.visible = false; continue; }
      k = it.t / it.life;
      if (it.mode === 1) {
        var o = it.o0 * (0.55 + 0.45 * Math.sin(it.t * 22 + it.pulse));
        m.material.opacity = o * Math.min(1, k * 8) * Math.min(1, (1 - k) * 6);
        m.scale.set(it.r1, 1, it.r1);
      } else {
        var e = 1 - Math.pow(1 - k, 2.4);
        var r = it.r0 + (it.r1 - it.r0) * e;
        m.scale.set(r, 1, r);
        m.material.opacity = it.o0 * Math.pow(1 - k, 1.35) * Math.min(1, it.t * 14);
        if (it.onHit && r > it.hitR) { it.hitR = r; it.onHit(r); }
      }
    }
    for (i = 0; i < this.discs.length; i++) {
      it = this.discs[i]; if (!it.on) continue;
      it.t += dt; if (it.t < 0) continue;
      m = it.mesh;
      if (it.t >= it.life) { it.on = false; m.visible = false; continue; }
      k = it.t / it.life;
      if (it.mode === 1) {
        var pulse = 0.7 + 0.3 * Math.sin(it.t * 18);
        m.material.opacity = it.o0 * (0.25 + 0.75 * k) * pulse;
        m.scale.setScalar(it.r * (0.86 + 0.14 * k));
      } else if (it.mode === 2) {
        m.material.opacity = it.o0 * (0.8 + 0.2 * Math.sin(it.t * 3.2 + it.pulse));
      } else {
        m.material.opacity = it.o0 * Math.sin(Math.min(1, k) * Math.PI);
      }
    }
    for (i = 0; i < this.pillars.length; i++) {
      it = this.pillars[i]; if (!it.on) continue;
      it.t += dt; if (it.t < 0) continue;
      if (!it.perm && it.t >= it.life) { it.on = false; it.mesh.visible = false; continue; }
      var kk = it.perm ? 1 : it.t / it.life;
      var op = it.perm ? it.o0 : it.o0 * Math.sin(Math.min(1, kk) * Math.PI);
      it.mesh.material.uniforms.uOp.value = op;
    }
  };
  Decals.prototype.clear = function () {
    this.rings.forEach(function (it) { it.on = false; it.mesh.visible = false; });
    this.discs.forEach(function (it) { it.on = false; it.mesh.visible = false; });
    this.pillars.forEach(function (it) { it.on = false; it.mesh.visible = false; });
  };
  FX.Decals = Decals;

  /* ================================================================ slashes */
  function Slashes(scene) {
    this.scene = scene; this.pool = [];
    var geo = new THREE.RingGeometry(0.40, 1.0, 30, 1, -0.85, 1.7);
    for (var i = 0; i < 5; i++) {
      var mat = new THREE.ShaderMaterial({
        uniforms: { uColor: { value: new THREE.Color(0xfff3d6) }, uHot: { value: new THREE.Color(0xffb040) }, uOp: { value: 0 } },
        vertexShader: "varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
        fragmentShader: "varying vec2 vP; uniform vec3 uColor; uniform vec3 uHot; uniform float uOp; void main(){ float r = length(vP); float band = smoothstep(0.40, 0.66, r) * (1.0 - smoothstep(0.84, 1.0, r)); float a = band * uOp; float hot = 1.0 - smoothstep(0.58, 0.94, r); vec3 c = mix(uColor, uHot, hot); gl_FragColor = vec4(c * (1.1 + a), a); }",
        transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide
      });
      var pivot = new THREE.Group(); var tilt = new THREE.Group(); var mesh = new THREE.Mesh(geo, mat);
      tilt.rotation.x = -Math.PI / 2; pivot.add(tilt); tilt.add(mesh); pivot.visible = false; scene.add(pivot);
      this.pool.push({ pivot: pivot, mesh: mesh, mat: mat, on: false, t: 0, life: 0.17, dir: 1 });
    }
  }
  Slashes.prototype.slash = function (x, y, z, yaw, range, combo, color) {
    var it = null;
    for (var i = 0; i < this.pool.length; i++) if (!this.pool[i].on) { it = this.pool[i]; break; }
    if (!it) it = this.pool[0];
    it.on = true; it.t = 0; it.life = 0.16 + combo * 0.02; it.dir = combo === 2 ? -1 : 1;
    it.pivot.position.set(x, y + 3.1, z);
    it.pivot.rotation.y = yaw + Math.PI / 2;
    it.pivot.scale.setScalar(range * 1.12);
    it.pivot.visible = true;
    it.mat.uniforms.uColor.value.set(color || (combo === 3 ? 0xffe2a8 : 0xfff3d6));
    it.mat.uniforms.uHot.value.set(combo === 3 ? 0xff7a2a : 0xffb040);
  };
  Slashes.prototype.update = function (dt) {
    for (var i = 0; i < this.pool.length; i++) {
      var it = this.pool[i]; if (!it.on) continue;
      it.t += dt;
      var k = it.t / it.life;
      if (k >= 1) { it.on = false; it.pivot.visible = false; continue; }
      var e = 1 - Math.pow(1 - k, 2.2);
      it.mesh.rotation.z = it.dir * (0.9 - 1.75 * e);
      it.mat.uniforms.uOp.value = Math.sin(Math.min(1, k * 1.25) * Math.PI) * 0.95;
    }
  };
  FX.Slashes = Slashes;

  /* =============================================================== lightning */
  function Bolts(scene) {
    this.pool = [];
    for (var i = 0; i < 10; i++) {
      var g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(12 * 3), 3));
      var m = new THREE.LineBasicMaterial({ color: 0x9fe8ff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
      var line = new THREE.Line(g, m); line.frustumCulled = false; line.visible = false; scene.add(line);
      this.pool.push({ line: line, mat: m, on: false, t: 0, life: 0.16 });
    }
  }
  Bolts.prototype.zap = function (ax, ay, az, bx, by, bz, color, life) {
    var it = null;
    for (var i = 0; i < this.pool.length; i++) if (!this.pool[i].on) { it = this.pool[i]; break; }
    if (!it) it = this.pool[0];
    var pos = it.line.geometry.attributes.position.array;
    var n = 12, dx = bx - ax, dy = by - ay, dz = bz - az, len = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1;
    var amp = Math.min(2.2, len * 0.12);
    for (var k = 0; k < n; k++) {
      var t = k / (n - 1);
      var j = (k === 0 || k === n - 1) ? 0 : (Math.random() - 0.5) * amp;
      pos[k * 3] = ax + dx * t + j * (dz / len);
      pos[k * 3 + 1] = ay + dy * t + j * 0.8;
      pos[k * 3 + 2] = az + dz * t - j * (dx / len);
    }
    it.line.geometry.attributes.position.needsUpdate = true;
    it.mat.color.set(color || 0x9fe8ff);
    it.on = true; it.t = 0; it.life = life || 0.16; it.mat.opacity = 1; it.line.visible = true;
  };
  Bolts.prototype.update = function (dt) {
    for (var i = 0; i < this.pool.length; i++) {
      var it = this.pool[i]; if (!it.on) continue;
      it.t += dt;
      if (it.t >= it.life) { it.on = false; it.line.visible = false; continue; }
      it.mat.opacity = 1 - it.t / it.life;
    }
  };
  FX.Bolts = Bolts;

  /* ================================================================ popups */
  function Popups(layer) {
    this.layer = layer; this.list = []; this.pool = [];
    this.v = new THREE.Vector3();
  }
  Popups.prototype.spawn = function (pos, text, cls, o) {
    o = o || {};
    var el = this.pool.pop();
    if (!el) {
      if (this.list.length >= 30) { this.pool.push(this.list[0].el); this.list.shift(); }
      el = document.createElement("div"); el.className = "pop"; this.layer.appendChild(el);
    }
    el.className = "pop " + (cls || "dmg");
    el.textContent = text;
    this.list.push({ el: el, x: pos.x + (o.dx || 0), y: pos.y + (o.dy || 1.5), z: pos.z + (o.dz || 0), t: 0, life: o.life || 0.85, rise: o.rise || 2.6, show: true });
  };
  Popups.prototype.update = function (dt, camera, w, h) {
    for (var i = this.list.length - 1; i >= 0; i--) {
      var p = this.list[i];
      p.t += dt;
      if (p.t >= p.life) { p.el.style.display = "none"; this.pool.push(p.el); this.list.splice(i, 1); continue; }
      var k = p.t / p.life;
      this.v.set(p.x, p.y + p.rise * (1 - Math.pow(1 - k, 2)), p.z);
      this.v.project(camera);
      if (this.v.z > 1) { p.el.style.display = "none"; continue; }
      var sx = (this.v.x * 0.5 + 0.5) * w, sy = (-this.v.y * 0.5 + 0.5) * h;
      var sc = k < 0.15 ? 0.6 + 0.55 * (k / 0.15) : 1.0;
      p.el.style.display = "block";
      p.el.style.transform = "translate(-50%,-50%) translate(" + sx.toFixed(1) + "px," + sy.toFixed(1) + "px) scale(" + sc.toFixed(2) + ")";
      p.el.style.opacity = String(Math.min(1, (1 - k) * 2.2));
    }
  };
  Popups.prototype.clear = function () {
    for (var i = 0; i < this.list.length; i++) { this.list[i].el.style.display = "none"; this.pool.push(this.list[i].el); }
    this.list.length = 0;
  };
  FX.Popups = Popups;

  /* ================================================================= audio */
  function Audio() {
    this.ctx = null; this.ok = false; this.muted = false; this.mode = "off";
    this.step = 0; this.nextT = 0; this.bpm = 96; this.chord = 0; this.intensity = 0;
    this.sfxVol = 0.9; this.musicVol = 0.5; this.ambVol = 0.42;
    this._last = {};
  }
  Audio.prototype.unlock = function () {
    if (this.ok) { if (this.ctx.state === "suspended" && !this.isMuted()) this.ctx.resume(); return; }
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try {
      this.ctx = new AC();
      var c = this.ctx;
      this.master = c.createGain(); this.master.gain.value = 0.85;
      this.comp = c.createDynamicsCompressor();
      this.comp.threshold.value = -14; this.comp.ratio.value = 5; this.comp.attack.value = 0.003; this.comp.release.value = 0.16;
      this.master.connect(this.comp); this.comp.connect(c.destination);
      this.sfx = c.createGain(); this.sfx.gain.value = this.sfxVol; this.sfx.connect(this.master);
      this.music = c.createGain(); this.music.gain.value = this.musicVol; this.music.connect(this.master);
      this.amb = c.createGain(); this.amb.gain.value = this.ambVol; this.amb.connect(this.master);
      // noise buffer
      var len = c.sampleRate * 2;
      this.nbuf = c.createBuffer(1, len, c.sampleRate);
      var d = this.nbuf.getChannelData(0);
      for (var i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      // underwater ambience: deep pressure rumble with a slow swell
      var src = c.createBufferSource(); src.buffer = this.nbuf; src.loop = true;
      var lp = c.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 190; lp.Q.value = 0.6;
      var hp = c.createBiquadFilter(); hp.type = "highpass"; hp.frequency.value = 24;
      var g = c.createGain(); g.gain.value = 0.46;
      var lfo = c.createOscillator(); lfo.frequency.value = 0.09;
      var lg = c.createGain(); lg.gain.value = 0.16;
      lfo.connect(lg); lg.connect(g.gain);
      var lfo2 = c.createOscillator(); lfo2.frequency.value = 0.055;
      var lg2 = c.createGain(); lg2.gain.value = 70; lfo2.connect(lg2); lg2.connect(lp.frequency);
      src.connect(hp); hp.connect(lp); lp.connect(g); g.connect(this.amb);
      // a thin layer of cold water hiss
      var hiss = c.createBufferSource(); hiss.buffer = this.nbuf; hiss.loop = true;
      var hbp = c.createBiquadFilter(); hbp.type = "bandpass"; hbp.frequency.value = 780; hbp.Q.value = 0.35;
      var hg = c.createGain(); hg.gain.value = 0.022;
      hiss.connect(hbp); hbp.connect(hg); hg.connect(this.amb);
      src.start(); lfo.start(); lfo2.start(); hiss.start();
      this.ok = true;
      this.setMusic(this.mode);
    } catch (e) { this.ok = false; }
  };
  Audio.prototype.isMuted = function () {
    try { if (window.__arcadeAudio && window.__arcadeAudio.muted) return true; } catch (e) {}
    return this.muted;
  };
  Audio.prototype.setMuted = function (on) {
    this.muted = !!on;
    try { localStorage.setItem("ug.mute", this.muted ? "true" : "false"); } catch (e) {}
    try { if (window.__arcadeAudio && typeof window.__arcadeAudio.setMuted === "function") window.__arcadeAudio.setMuted(this.muted); } catch (e) {}
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.85;
    if (!this.muted && this.ctx && this.ctx.state === "suspended") { try { this.ctx.resume(); } catch (e) {} }
  };
  Audio.prototype.tone = function (o) {
    if (!this.ok || this.isMuted()) return;
    var c = this.ctx, t0 = (o.when || 0) + c.currentTime;
    var osc = c.createOscillator(), g = c.createGain();
    osc.type = o.type || "sine";
    osc.frequency.setValueAtTime(o.f0, t0);
    if (o.f1 && o.f1 !== o.f0) osc.frequency.exponentialRampToValueAtTime(Math.max(20, o.f1), t0 + o.dur);
    var vol = Math.max(0.0001, (o.vol == null ? 0.3 : o.vol));
    var atk = o.attack == null ? 0.006 : o.attack;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol, t0 + atk);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + (o.dur || 0.2));
    var node = osc;
    if (o.lp) { var f = c.createBiquadFilter(); f.type = "lowpass"; f.frequency.value = o.lp; f.Q.value = o.q || 0.7; node.connect(f); node = f; }
    node.connect(g); g.connect(o.dest || this.sfx);
    osc.start(t0); osc.stop(t0 + (o.dur || 0.2) + 0.05);
  };
  Audio.prototype.noise = function (o) {
    if (!this.ok || this.isMuted()) return;
    var c = this.ctx, t0 = (o.when || 0) + c.currentTime;
    var src = c.createBufferSource(); src.buffer = this.nbuf; src.loop = true;
    var f = c.createBiquadFilter(); f.type = o.type || "bandpass"; f.Q.value = o.q == null ? 0.8 : o.q;
    f.frequency.setValueAtTime(o.f0 || 800, t0);
    if (o.f1) f.frequency.exponentialRampToValueAtTime(Math.max(30, o.f1), t0 + (o.dur || 0.2));
    var g = c.createGain();
    var vol = Math.max(0.0001, o.vol == null ? 0.3 : o.vol);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol, t0 + (o.attack == null ? 0.004 : o.attack));
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + (o.dur || 0.2));
    src.connect(f); f.connect(g); g.connect(o.dest || this.sfx);
    src.start(t0, Math.random() * 1.2); src.stop(t0 + (o.dur || 0.2) + 0.05);
  };
  Audio.prototype.play = function (name, vol, pitch) {
    if (!this.ok || this.isMuted()) return;
    vol = vol == null ? 1 : vol; pitch = pitch || 1;
    var now = this.ctx.currentTime;
    // avoid stacking identical sounds in the same 18 ms
    if (this._last[name] && now - this._last[name] < 0.018) return;
    this._last[name] = now;
    var t = this.tone.bind(this), n = this.noise.bind(this);
    switch (name) {
      case "click": t({ type: "triangle", f0: 660 * pitch, f1: 880 * pitch, dur: 0.07, vol: 0.12 * vol }); break;
      case "hover": t({ type: "sine", f0: 520 * pitch, dur: 0.04, vol: 0.05 * vol }); break;
      case "deny": t({ type: "square", f0: 160, f1: 110, dur: 0.16, vol: 0.09 * vol, lp: 700 }); break;
      case "slash":
        n({ type: "bandpass", f0: 2400 * pitch, f1: 500 * pitch, dur: 0.16, vol: 0.3 * vol, q: 1.2 });
        t({ type: "sawtooth", f0: 520 * pitch, f1: 190 * pitch, dur: 0.12, vol: 0.1 * vol, lp: 1400 });
        break;
      case "hit":
        n({ type: "lowpass", f0: 1800, f1: 300, dur: 0.12, vol: 0.42 * vol });
        t({ type: "sine", f0: 170 * pitch, f1: 52, dur: 0.16, vol: 0.45 * vol });
        t({ type: "square", f0: 340 * pitch, f1: 130, dur: 0.07, vol: 0.12 * vol, lp: 900 });
        break;
      case "hitHeavy":
        n({ type: "lowpass", f0: 2200, f1: 200, dur: 0.24, vol: 0.55 * vol });
        t({ type: "sine", f0: 130 * pitch, f1: 36, dur: 0.3, vol: 0.6 * vol });
        t({ type: "sawtooth", f0: 260, f1: 70, dur: 0.14, vol: 0.16 * vol, lp: 700 });
        break;
      case "kill":
        t({ type: "square", f0: 420 * pitch, f1: 90, dur: 0.2, vol: 0.16 * vol, lp: 1100 });
        n({ type: "lowpass", f0: 900, f1: 200, dur: 0.22, vol: 0.3 * vol });
        break;
      case "hurt":
        t({ type: "sawtooth", f0: 210, f1: 80, dur: 0.24, vol: 0.3 * vol, lp: 600 });
        n({ type: "lowpass", f0: 600, f1: 150, dur: 0.2, vol: 0.3 * vol });
        break;
      case "jump": t({ type: "sine", f0: 300 * pitch, f1: 620 * pitch, dur: 0.14, vol: 0.16 * vol }); break;
      case "land": n({ type: "lowpass", f0: 500, f1: 120, dur: 0.1, vol: 0.22 * vol }); break;
      case "dash":
        n({ type: "bandpass", f0: 500, f1: 2600, dur: 0.26, vol: 0.34 * vol, q: 0.9 });
        t({ type: "sine", f0: 180, f1: 420, dur: 0.18, vol: 0.12 * vol });
        break;
      case "pulse":
        t({ type: "sine", f0: 140, f1: 34, dur: 0.55, vol: 0.62 * vol });
        t({ type: "triangle", f0: 900, f1: 180, dur: 0.3, vol: 0.2 * vol });
        n({ type: "bandpass", f0: 2600, f1: 380, dur: 0.42, vol: 0.42 * vol, q: 0.8 });
        break;
      case "pickup": t({ type: "triangle", f0: 880 * pitch, dur: 0.07, vol: 0.14 * vol }); t({ type: "triangle", f0: 1320 * pitch, dur: 0.1, vol: 0.13 * vol, when: 0.055 }); break;
      case "heal": t({ type: "sine", f0: 520, f1: 780, dur: 0.22, vol: 0.16 * vol }); t({ type: "sine", f0: 780, f1: 1040, dur: 0.26, vol: 0.12 * vol, when: 0.09 }); break;
      case "build":
        t({ type: "square", f0: 160, f1: 90, dur: 0.12, vol: 0.2 * vol, lp: 700 });
        n({ type: "bandpass", f0: 1400, f1: 600, dur: 0.2, vol: 0.3 * vol, q: 2 });
        t({ type: "triangle", f0: 392, dur: 0.16, vol: 0.16 * vol, when: 0.12 });
        t({ type: "triangle", f0: 587, dur: 0.22, vol: 0.16 * vol, when: 0.2 });
        t({ type: "triangle", f0: 784, dur: 0.32, vol: 0.16 * vol, when: 0.28 });
        break;
      case "zap":
        t({ type: "sawtooth", f0: 1500 * pitch, f1: 180, dur: 0.16, vol: 0.2 * vol, lp: 3200 });
        n({ type: "highpass", f0: 2600, f1: 900, dur: 0.14, vol: 0.26 * vol });
        break;
      case "ember":
        n({ type: "lowpass", f0: 900, f1: 110, dur: 0.6, vol: 0.55 * vol });
        t({ type: "sine", f0: 90, f1: 30, dur: 0.5, vol: 0.55 * vol });
        break;
      case "tidal": n({ type: "bandpass", f0: 320, f1: 1500, dur: 0.55, vol: 0.34 * vol, q: 0.6 }); break;
      case "sun":
        t({ type: "sine", f0: 1318, dur: 0.4, vol: 0.16 * vol }); t({ type: "sine", f0: 1760, dur: 0.5, vol: 0.14 * vol, when: 0.04 });
        n({ type: "highpass", f0: 3000, f1: 6000, dur: 0.3, vol: 0.16 * vol });
        break;
      case "orb":
        t({ type: "sawtooth", f0: 620 * pitch, f1: 260 * pitch, dur: 0.2, vol: 0.16 * vol, lp: 1600 });
        break;
      case "orbHit": n({ type: "bandpass", f0: 1200, f1: 300, dur: 0.18, vol: 0.3 * vol }); t({ type: "sine", f0: 220, f1: 80, dur: 0.16, vol: 0.24 * vol }); break;
      case "roar":
        t({ type: "sawtooth", f0: 96, f1: 44, dur: 1.5, vol: 0.5 * vol, lp: 420, attack: 0.12 });
        t({ type: "sawtooth", f0: 128, f1: 52, dur: 1.3, vol: 0.3 * vol, lp: 520, attack: 0.15 });
        n({ type: "lowpass", f0: 420, f1: 140, dur: 1.4, vol: 0.42 * vol, attack: 0.1 });
        break;
      case "slam":
        t({ type: "sine", f0: 110, f1: 28, dur: 0.6, vol: 0.7 * vol });
        n({ type: "lowpass", f0: 1600, f1: 120, dur: 0.5, vol: 0.6 * vol });
        break;
      case "horn":
        t({ type: "sawtooth", f0: 73.4, dur: 1.4, vol: 0.32 * vol, lp: 520, attack: 0.25 });
        t({ type: "sawtooth", f0: 110, dur: 1.3, vol: 0.2 * vol, lp: 620, attack: 0.3, when: 0.06 });
        t({ type: "triangle", f0: 146.8, dur: 1.2, vol: 0.14 * vol, lp: 900, attack: 0.3, when: 0.12 });
        break;
      case "clear":
        [523.25, 659.25, 783.99, 1046.5].forEach(function (f, i) { t({ type: "triangle", f0: f, dur: 0.5, vol: 0.15 * vol, when: i * 0.09 }); });
        break;
      case "victory":
        [293.66, 369.99, 440, 587.33, 739.99, 880, 1174.66].forEach(function (f, i) { t({ type: "triangle", f0: f, dur: 1.1, vol: 0.17 * vol, when: i * 0.115, lp: 2600 }); });
        n({ type: "highpass", f0: 4000, f1: 7000, dur: 1.2, vol: 0.12 * vol, attack: 0.3 });
        break;
      case "defeat":
        [220, 196, 164.8, 110].forEach(function (f, i) { t({ type: "sawtooth", f0: f, dur: 1.1, vol: 0.18 * vol, when: i * 0.22, lp: 700 }); });
        n({ type: "lowpass", f0: 500, f1: 90, dur: 1.6, vol: 0.3 * vol });
        break;
      case "radio":
        t({ type: "sine", f0: 880 * pitch, dur: 0.07, vol: 0.09 * vol });
        t({ type: "sine", f0: 1320 * pitch, dur: 0.09, vol: 0.08 * vol, when: 0.085 });
        n({ type: "highpass", f0: 2400, dur: 0.08, vol: 0.05 * vol, when: 0.02 });
        break;
      case "story":
        t({ type: "triangle", f0: 392 * pitch, dur: 0.45, vol: 0.16 * vol, lp: 1800, attack: 0.03 });
        t({ type: "sine", f0: 587.33 * pitch, dur: 0.7, vol: 0.12 * vol, when: 0.12, attack: 0.05 });
        break;
      case "ending":
        [261.63, 329.63, 392, 523.25, 659.25].forEach(function (f, i) { t({ type: "triangle", f0: f, dur: 2.2, vol: 0.13 * vol, when: i * 0.06, attack: 0.15, lp: 2400 }); });
        n({ type: "highpass", f0: 3600, f1: 6400, dur: 2.4, vol: 0.1 * vol, attack: 0.4 });
        break;
      case "faunaMoth":
        t({ type: "sine", f0: 1760 * pitch, f1: 2350 * pitch, dur: 0.12, vol: 0.07 * vol });
        t({ type: "sine", f0: 2350 * pitch, f1: 1980 * pitch, dur: 0.1, vol: 0.055 * vol, when: 0.11 });
        break;
      case "faunaBloom":
        t({ type: "sine", f0: 196 * pitch, f1: 147 * pitch, dur: 1.1, vol: 0.14 * vol, attack: 0.2, lp: 600 });
        t({ type: "triangle", f0: 392 * pitch, dur: 0.8, vol: 0.045 * vol, attack: 0.18, when: 0.08 });
        break;
      case "faunaEel":
        t({ type: "sine", f0: 620 * pitch, f1: 980 * pitch, dur: 0.09, vol: 0.07 * vol });
        n({ type: "bandpass", f0: 1400, f1: 600, dur: 0.16, vol: 0.08 * vol, q: 2.2, when: 0.03 });
        t({ type: "sine", f0: 740 * pitch, f1: 560 * pitch, dur: 0.14, vol: 0.05 * vol, when: 0.1 });
        break;
      case "collect":
        t({ type: "sine", f0: 659 * pitch, dur: 0.09, vol: 0.16 * vol });
        t({ type: "triangle", f0: 988 * pitch, dur: 0.12, vol: 0.13 * vol, when: 0.07 });
        n({ type: "highpass", f0: 3400, dur: 0.08, vol: 0.06 * vol });
        break;
      case "scantick":
        t({ type: "sine", f0: 1480 * pitch, f1: 1760 * pitch, dur: 0.07, vol: 0.06 * vol });
        break;
      case "scandone":
        [659.25, 880, 1318.5].forEach(function (f, i) { t({ type: "triangle", f0: f * pitch, dur: 0.34, vol: 0.13 * vol, when: i * 0.075 }); });
        n({ type: "highpass", f0: 4200, f1: 7000, dur: 0.35, vol: 0.06 * vol, attack: 0.08 });
        break;
      case "craft":
        n({ type: "bandpass", f0: 620, f1: 300, dur: 0.18, vol: 0.24 * vol, q: 2.4 });
        t({ type: "sawtooth", f0: 120, f1: 70, dur: 0.16, vol: 0.16 * vol, lp: 520 });
        [392, 587.33, 880].forEach(function (f, i) { t({ type: "triangle", f0: f, dur: 0.38, vol: 0.13 * vol, when: 0.2 + i * 0.085 }); });
        break;
      case "bubble":
        t({ type: "sine", f0: 340 * pitch, f1: 860 * pitch, dur: 0.075, vol: 0.045 * vol, attack: 0.012 });
        break;
      case "alert":
        t({ type: "sine", f0: 118, f1: 72, dur: 0.6, vol: 0.32 * vol, attack: 0.03 });
        t({ type: "sine", f0: 660, f1: 620, dur: 0.32, vol: 0.08 * vol, when: 0.12 });
        n({ type: "lowpass", f0: 380, f1: 140, dur: 0.5, vol: 0.2 * vol });
        break;
      case "bite":
        n({ type: "lowpass", f0: 1500, f1: 240, dur: 0.2, vol: 0.48 * vol });
        t({ type: "sawtooth", f0: 190 * pitch, f1: 64, dur: 0.22, vol: 0.28 * vol, lp: 700 });
        break;
      case "o2warn":
        t({ type: "square", f0: 820, dur: 0.09, vol: 0.075 * vol, lp: 1600 });
        t({ type: "square", f0: 820, dur: 0.09, vol: 0.075 * vol, lp: 1600, when: 0.16 });
        break;
      case "beacon":
        [130.81, 196, 261.63, 329.63, 392, 523.25, 659.25].forEach(function (f, i) { t({ type: i < 2 ? "sawtooth" : "triangle", f0: f, dur: 2.8, vol: 0.12 * vol, when: i * 0.08, attack: 0.18, lp: 2200 }); });
        n({ type: "bandpass", f0: 400, f1: 2400, dur: 1.6, vol: 0.18 * vol, q: 0.6, attack: 0.4 });
        break;
      case "splash":
        n({ type: "bandpass", f0: 800, f1: 220, dur: 0.36, vol: 0.25 * vol, q: 0.7 });
        break;
    }
  };
  Audio.prototype.setMusic = function (mode, intensity) {
    if (this.mode === mode && intensity == null) return;
    this.mode = mode;
    if (intensity != null) this.intensity = intensity;
    if (mode === "title") this.bpm = 58;
    else if (mode === "explore") this.bpm = 66;
    else if (mode === "danger") this.bpm = 86;
    else this.bpm = 70;
    this.step = 0; this.chord = 0;
    this.nextT = this.ok ? this.ctx.currentTime + 0.08 : 0;
  };
  var ACHORDS = [
    { root: 38, notes: [50, 57, 62, 65, 69] },   // Dm9 colour
    { root: 34, notes: [46, 53, 58, 62, 65] },   // Bbmaj7
    { root: 41, notes: [53, 60, 65, 69, 72] },   // Fmaj9
    { root: 36, notes: [48, 55, 60, 64, 67] }    // Cmaj9
  ];
  function mtof(m) { return 440 * Math.pow(2, (m - 69) / 12); }
  Audio.prototype.update = function (dt) {
    if (!this.ok || this.isMuted()) { if (this.ok) this.nextT = this.ctx.currentTime + 0.05; return; }
    var c = this.ctx, now = c.currentTime;
    if (this.mode === "off" || this.mode === "won" || this.mode === "lost") { this.nextT = now + 0.05; return; }
    if (this.nextT < now - 0.5) this.nextT = now + 0.05;
    var stepDur = 60 / this.bpm / 4;
    var guard = 0;
    while (this.nextT < now + 0.26 && guard++ < 16) {
      var s = this.step % 16, bar = Math.floor(this.step / 16);
      var ch = ACHORDS[bar % 4];
      var when = this.nextT - now;
      var mode = this.mode;
      var dest = this.music;
      // slow breathing pad at the start of each bar
      if (s === 0) {
        var padVol = mode === "title" ? 0.09 : mode === "danger" ? 0.105 : 0.085;
        for (var p = 0; p < 3; p++) {
          var f = mtof(ch.notes[p] - (p === 0 ? 12 : 0));
          this.tone({ type: p === 0 ? "sine" : "triangle", f0: f * 0.998, dur: stepDur * 16 * 1.12, vol: padVol * (p === 0 ? 0.9 : 0.62), attack: 0.85, lp: mode === "danger" ? 780 : 1100, q: 0.9, when: when, dest: dest });
        }
        // distant whale-like glide
        var wf = mtof(ch.notes[3] + 12);
        this.tone({ type: "sine", f0: wf, f1: wf * (mode === "danger" ? 0.84 : 1.06), dur: 2.6, vol: 0.055, attack: 0.35, when: when + stepDur * 2, dest: dest });
        if (mode === "danger") {
          this.tone({ type: "sine", f0: mtof(ch.root), dur: stepDur * 6, vol: 0.2, attack: 0.02, when: when, dest: dest });
          this.noise({ type: "lowpass", f0: 190, dur: 0.35, vol: 0.1, when: when, dest: dest });
        }
      }
      // sparse glassy notes
      var arpOn = (mode === "title" && (s === 4 || s === 12)) || (mode === "explore" && (s === 2 || s === 10)) || (mode === "danger" && (s === 2 || s === 6 || s === 10 || s === 14));
      if (arpOn) {
        var pat = [2, 4, 3, 1, 4, 2, 3, 0];
        var note = ch.notes[pat[(s / 2 | 0) % pat.length]] + 12;
        this.tone({ type: "sine", f0: mtof(note), dur: mode === "danger" ? 0.38 : 1.15, vol: mode === "danger" ? 0.06 : 0.075, attack: 0.012, lp: 2600, when: when, dest: dest });
        this.tone({ type: "triangle", f0: mtof(note - 12), dur: 0.75, vol: 0.035, attack: 0.02, when: when + 0.06, dest: dest });
      }
      // danger pulse: low heartbeat and soft swell, no busy drums
      if (mode === "danger") {
        if (s === 0 || s === 8) {
          this.tone({ type: "sine", f0: 96, f1: 44, dur: 0.34, vol: 0.28, attack: 0.006, when: when, dest: dest });
          this.tone({ type: "sine", f0: 84, f1: 40, dur: 0.28, vol: 0.16, attack: 0.006, when: when + stepDur * 1.5, dest: dest });
        }
        if (s === 4 || s === 12) this.noise({ type: "highpass", f0: 4200, dur: 0.12, vol: 0.035, when: when, dest: dest });
      } else if (mode === "explore" && s === 8) {
        this.noise({ type: "bandpass", f0: 260, dur: 0.9, vol: 0.05, q: 0.5, attack: 0.3, when: when, dest: dest });
      }
      this.nextT += stepDur;
      this.step++;
    }
  };
  /* Minecraft-style note block voices: 16 sounds, 25 pitches (F#3 to F#5).
     Each sound is built live from oscillators, filters and noise. */
  Audio.prototype.noteBlock = function (inst, pitch, vol, when) {
    if (!this.ok || this.isMuted()) return false;
    var c = this.ctx, self = this, t0 = (when || 0) + c.currentTime;
    var p = Math.max(0, Math.min(24, Math.round(+pitch || 0)));
    var f = 185 * Math.pow(2, p / 12);
    var v = (vol == null ? 0.9 : vol) * 0.6;
    var dest = this.sfx || this.master;
    var voices = this._nbVoices || (this._nbVoices = []);
    function osc(type, freq, dur, peak, o) {
      o = o || {};
      var nd = c.createOscillator(), g = c.createGain();
      nd.type = type; nd.frequency.setValueAtTime(Math.max(20, freq), t0);
      if (o.f1) nd.frequency.exponentialRampToValueAtTime(Math.max(20, o.f1), t0 + dur);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t0 + (o.atk == null ? 0.004 : o.atk));
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      var tail = nd;
      if (o.lp) {
        var fl = c.createBiquadFilter(); fl.type = "lowpass"; fl.Q.value = o.q == null ? 0.7 : o.q;
        fl.frequency.setValueAtTime(o.lp, t0);
        if (o.lp1) fl.frequency.exponentialRampToValueAtTime(Math.max(40, o.lp1), t0 + dur);
        tail.connect(fl); tail = fl;
      }
      if (o.bp) {
        var fb = c.createBiquadFilter(); fb.type = "bandpass"; fb.Q.value = o.bq == null ? 1.4 : o.bq;
        fb.frequency.setValueAtTime(Math.min(c.sampleRate * 0.45, o.bp), t0);
        tail.connect(fb); tail = fb;
      }
      tail.connect(g); g.connect(dest);
      nd.start(t0); nd.stop(t0 + dur + 0.04);
      voices.push(nd);
      return nd;
    }
    function nz(dur, peak, o) {
      o = o || {};
      var s = c.createBufferSource(); s.buffer = self.nbuf; s.loop = true;
      var flt = c.createBiquadFilter(); flt.type = o.type || "highpass"; flt.Q.value = o.q == null ? 0.8 : o.q;
      flt.frequency.setValueAtTime(Math.min(c.sampleRate * 0.45, o.f0 || 3000), t0);
      if (o.f1) flt.frequency.exponentialRampToValueAtTime(Math.max(30, o.f1), t0 + dur);
      var g = c.createGain();
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t0 + (o.atk == null ? 0.002 : o.atk));
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      s.connect(flt); flt.connect(g); g.connect(dest);
      s.start(t0, Math.random() * 1.4); s.stop(t0 + dur + 0.04);
      voices.push(s);
      return s;
    }
    switch (inst) {
      case "bass":
        osc("triangle", f * 0.5, 0.95, v * 0.85, { lp: 560, lp1: 190, q: 0.9 });
        osc("sawtooth", f * 0.5, 0.55, v * 0.2, { lp: 400, lp1: 150 });
        break;
      case "snare":
        nz(0.16, v * 0.72, { type: "bandpass", f0: 1900 + p * 45, f1: 900, q: 0.9 });
        nz(0.045, v * 0.34, { type: "highpass", f0: 5200 });
        osc("triangle", 190, 0.09, v * 0.3, { f1: 110 });
        break;
      case "hat":
        nz(0.045, v * 0.62, { type: "highpass", f0: 7200 + p * 70 });
        nz(0.012, v * 0.3, { type: "bandpass", f0: 3200, q: 1.5 });
        break;
      case "bell":
        osc("sine", f, 1.7, v * 0.6);
        osc("sine", f * 2, 1.15, v * 0.3);
        osc("sine", f * 2.76, 0.8, v * 0.16);
        osc("sine", f * 5.4, 0.42, v * 0.07);
        break;
      case "flute":
        osc("sine", f, 0.72, v * 0.6, { atk: 0.035 });
        osc("triangle", f * 2, 0.42, v * 0.12, { atk: 0.045 });
        nz(0.5, v * 0.07, { type: "bandpass", f0: Math.min(7000, f * 2.6), q: 2.4, atk: 0.04 });
        break;
      case "chime":
        osc("sine", f * 2, 1.8, v * 0.5, { atk: 0.002 });
        osc("sine", f * 3, 1.3, v * 0.2);
        osc("sine", f * 4.2, 0.9, v * 0.12);
        nz(0.03, v * 0.1, { type: "highpass", f0: 6500 });
        break;
      case "guitar":
        osc("sawtooth", f, 0.78, v * 0.42, { lp: 2800, lp1: 650, q: 1.1 });
        osc("triangle", f, 0.62, v * 0.34);
        nz(0.022, v * 0.14, { type: "bandpass", f0: 2400, q: 1.1 });
        break;
      case "xylophone":
        osc("sine", f * 2, 0.3, v * 0.62, { atk: 0.002 });
        osc("sine", f * 5.4, 0.12, v * 0.2);
        osc("triangle", f * 2, 0.2, v * 0.2);
        nz(0.02, v * 0.12, { type: "bandpass", f0: 3600, q: 1.2 });
        break;
      case "iron_xylophone":
        osc("sine", f, 1.35, v * 0.55, { atk: 0.003 });
        osc("sine", f * 4, 0.62, v * 0.13);
        osc("sine", f * 9.1, 0.3, v * 0.06);
        osc("triangle", f * 2, 0.85, v * 0.1);
        break;
      case "cow_bell":
        osc("square", f, 0.58, v * 0.28, { bp: 1100, bq: 1.7, atk: 0.003 });
        osc("square", f * 1.48, 0.5, v * 0.2, { bp: 1700, bq: 1.7, atk: 0.003 });
        osc("triangle", f, 0.34, v * 0.34, { atk: 0.003 });
        break;
      case "didgeridoo":
        osc("sawtooth", f * 0.5, 0.62, v * 0.42, { atk: 0.045, lp: 950, lp1: 400, q: 3.2 });
        osc("square", f * 0.5, 0.5, v * 0.13, { atk: 0.05, bp: 520, bq: 2.2 });
        nz(0.24, v * 0.07, { type: "bandpass", f0: 620, q: 1.4, atk: 0.04 });
        break;
      case "bit":
        osc("square", f, 0.28, v * 0.36, { lp: 3800 });
        osc("square", f * 2, 0.13, v * 0.1, { lp: 4200 });
        break;
      case "banjo":
        osc("sawtooth", f, 0.36, v * 0.42, { lp: 3400, lp1: 900, bp: 1500, bq: 0.9 });
        osc("square", f, 0.24, v * 0.16, { lp: 1900 });
        nz(0.02, v * 0.12, { type: "bandpass", f0: 2800, q: 1.2 });
        break;
      case "pling":
        osc("sine", f, 1.3, v * 0.58, { atk: 0.004 });
        osc("sine", f * 2, 0.2, v * 0.3, { atk: 0.002 });
        osc("triangle", f * 3, 0.5, v * 0.09);
        break;
      case "skeleton":
        nz(0.11, v * 0.5, { type: "bandpass", f0: 540 + p * 14, f1: 240, q: 1.2 });
        nz(0.028, v * 0.24, { type: "highpass", f0: 2700 });
        osc("sine", 150, 0.1, v * 0.32, { f1: 70 });
        break;
      default: /* harp */
        osc("triangle", f, 1.0, v * 0.66, { lp: 4400, lp1: 1300 });
        osc("sine", f * 2, 0.58, v * 0.17);
        osc("sine", f * 3, 0.3, v * 0.06);
        nz(0.018, v * 0.1, { type: "bandpass", f0: 2800, q: 1.2 });
        break;
    }
    if (voices.length > 180) voices.splice(0, 90);
    return true;
  };
  Audio.prototype.stopNoteBlocks = function () {
    var vs = this._nbVoices;
    if (!vs) return;
    for (var i = 0; i < vs.length; i++) {
      try { vs[i].stop(0); } catch (e) {}
      try { vs[i].disconnect(); } catch (e) {}
    }
    vs.length = 0;
  };
  FX.Audio = Audio;

  window.TLFX = FX;
})();
