/* Stonewatch — an original first-person arena wave shooter.
   Built for this arcade. Uses the local three.js copy, canvas textures and
   Web Audio only. No external art, sounds or names. */
(function () {
  'use strict';

  // ---------------------------------------------------------------- helpers
  var $ = function (id) { return document.getElementById(id); };
  var clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };
  var rand = function (a, b) { return a + Math.random() * (b - a); };
  var pick = function (arr) { return arr[(Math.random() * arr.length) | 0]; };

  var isTouch = window.matchMedia('(pointer: coarse)').matches || ('ontouchstart' in window);
  document.body.classList.toggle('touch', isTouch);

  // ---------------------------------------------------------------- audio
  var Sfx = {
    ctx: null,
    master: null,
    init: function () {
      if (this.ctx) return;
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      try {
        this.ctx = new AC();
        this.master = this.ctx.createGain();
        this.master.gain.value = 0.42;
        this.master.connect(this.ctx.destination);
      } catch (e) { this.ctx = null; }
    },
    ok: function () {
      if (!this.ctx) this.init();
      if (!this.ctx) return false;
      if (this.ctx.state === 'suspended') { try { this.ctx.resume(); } catch (e) {} }
      try { if (window.__arcadeAudio && window.__arcadeAudio.muted) return false; } catch (e) {}
      return true;
    },
    tone: function (type, f0, f1, dur, vol, delay) {
      if (!this.ok()) return;
      var t0 = this.ctx.currentTime + (delay || 0);
      var o = this.ctx.createOscillator();
      var g = this.ctx.createGain();
      o.type = type;
      o.frequency.setValueAtTime(f0, t0);
      if (f1 && f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(24, f1), t0 + dur);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(vol, t0 + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      o.connect(g); g.connect(this.master);
      o.start(t0); o.stop(t0 + dur + 0.03);
    },
    noise: function (dur, vol, freq) {
      if (!this.ok()) return;
      if (!this._buf) {
        var len = Math.floor(this.ctx.sampleRate * 0.4);
        var buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
        var data = buf.getChannelData(0);
        for (var i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
        this._buf = buf;
      }
      var t0 = this.ctx.currentTime;
      var src = this.ctx.createBufferSource();
      src.buffer = this._buf;
      var bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass'; bp.frequency.value = freq || 1200; bp.Q.value = 0.7;
      var g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(vol, t0 + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      src.connect(bp); bp.connect(g); g.connect(this.master);
      src.start(t0); src.stop(t0 + dur + 0.02);
    },
    shoot: function () { this.tone('square', 760, 240, 0.07, 0.09); this.noise(0.05, 0.045, 2200); },
    hit: function () { this.tone('triangle', 1200, 700, 0.04, 0.05); },
    kill: function () { this.tone('sawtooth', 220, 60, 0.22, 0.1); this.noise(0.2, 0.06, 500); },
    hurt: function () { this.tone('sawtooth', 150, 55, 0.28, 0.14); this.noise(0.16, 0.07, 380); },
    dash: function () { this.noise(0.18, 0.08, 900); },
    reload: function () { this.tone('square', 300, 220, 0.05, 0.05); this.tone('square', 420, 320, 0.05, 0.05, 0.12); },
    reloadDone: function () { this.tone('triangle', 520, 780, 0.07, 0.06); },
    wave: function () { this.tone('triangle', 220, 220, 0.18, 0.07); this.tone('triangle', 330, 330, 0.18, 0.07, 0.16); this.tone('triangle', 440, 440, 0.3, 0.08, 0.32); },
    clear: function () { this.tone('triangle', 523, 523, 0.16, 0.06); this.tone('triangle', 659, 659, 0.16, 0.06, 0.14); this.tone('triangle', 784, 784, 0.3, 0.07, 0.28); },
    alarm: function () { this.tone('square', 180, 160, 0.16, 0.07); this.tone('square', 150, 130, 0.18, 0.06, 0.2); },
    intro: function () {
      this.tone('sine', 64, 38, 1.7, 0.11);
      this.noise(1.3, 0.035, 180);
      this.tone('triangle', 146, 220, 0.9, 0.045, 0.7);
      this.tone('triangle', 220, 330, 0.7, 0.05, 1.35);
      this.tone('sine', 880, 1320, 0.35, 0.035, 1.8);
    },
    slam: function () { this.tone('sine', 110, 30, 0.5, 0.2); this.noise(0.4, 0.1, 240); },
    pickup: function () { this.tone('triangle', 660, 990, 0.1, 0.07); },
    win: function () { [523, 659, 784, 1046].forEach(function (f, i) { Sfx.tone('triangle', f, f, 0.5, 0.06, i * 0.16); }); },
    over: function () { [330, 262, 196, 147].forEach(function (f, i) { Sfx.tone('sawtooth', f, f * 0.98, 0.4, 0.06, i * 0.18); }); }
  };

  // ---------------------------------------------------------------- constants
  var ARENA_R = 24.5;
  var EYE = 1.7;
  var MAG = 12;
  var RELOAD_TIME = 1.1;
  var DASH_COOL = 1.5;
  var WAVES = [
    { drones: 4, gap: 1.0 },
    { drones: 6, gap: 0.85 },
    { drones: 8, gap: 0.72 },
    { drones: 10, gap: 0.62 },
    { drones: 4, gap: 0.9, brute: true }
  ];
  var BEST_KEY = 'stonewatch.best.v1';

  // ---------------------------------------------------------------- dom
  var canvas = $('game');
  var hudEl = $('hud');
  var hpTxt = $('hpTxt'), hpFill = $('hpFill'), dashFill = $('dashFill');
  var rapidTag = $('rapidTag'), rapidTxt = $('rapidTxt');
  var beaconTxt = $('beaconTxt'), beaconFill = $('beaconFill');
  var beaconBarEl = document.querySelector('.bar.beacon');
  var waveLabel = $('waveLabel');
  var scoreEl = $('score'), bestLabel = $('bestLabel');
  var bossWrap = $('bossWrap'), bossFill = $('bossFill');
  var ammoEl = $('ammo'), reloadBarEl = $('reloadBar'), reloadFill = reloadBarEl.querySelector('i');
  var bannerEl = $('waveBanner');
  var dmgsEl = $('dmgLayer');
  var hitmarkerEl = $('hitmarker'), flashEl = $('flash');
  var hintEl = $('hint');
  var touchEl = $('touch'), stickZone = $('stickZone'), stickBase = $('stickBase'), stickKnob = $('stickKnob');
  var lookZone = $('lookZone');
  var menuEl = $('menu'), pauseEl = $('pause'), overEl = $('over'), winEl = $('win');
  var overWhy = $('overWhy'), overScore = $('overScore'), overBest = $('overBest'), overWave = $('overWave');
  var winScore = $('winScore'), winBest = $('winBest');
  var menuBest = $('menuBest');
  var introEl = $('intro'), comboWrap = $('comboWrap'), comboEl = $('comboVal'), lowHpEl = $('lowHp');

  // ---------------------------------------------------------------- state
  var state = 'menu';
  var elapsed = 0;
  var best = 0;
  try { best = parseInt(localStorage.getItem(BEST_KEY) || '0', 10) || 0; } catch (e) { best = 0; }

  var score = 0;
  var wave = 0;
  var waveActive = false;
  var waveT = 0;
  var leaked = 0;
  var spawnQueue = [];
  var nextWaveTimer = 0;
  var victoryTimer = 0;
  var playerHp = 100;
  var lastHurt = -99;
  var invuln = 0;
  var rapid = 0;
  var ammo = MAG;
  var reloading = 0;
  var fireCd = 0;
  var firing = false;
  var playerPos = new THREE.Vector3(0, EYE, 9);
  var yaw = 0, pitch = -0.04;
  var keys = Object.create(null);
  var moveX = 0, moveY = 0;
  var dashT = 0, dashCd = 0, walkPhase = 0;
  var shake = 0;
  var locked = false;
  var lockFallback = false;
  var dragLast = null;
  var firePointer = null;
  var beaconHp = 100;

  var drones = [];
  var bolts = [];
  var pickups = [];
  var tracers = [];
  var shocks = [];

  var brute = {
    alive: false, hp: 0, maxHp: 620, group: null, core: null,
    pos: new THREE.Vector3(0, 2.7, 0), shootCd: 2, slamCd: 4, phase: 0, player: null, actT: 0, enraged: false
  };

  // ---------------------------------------------------------------- three
  var scene, camera, renderer;
  var droneMesh, eyeMesh, droneRing, boltMesh, dummy = new THREE.Object3D();
  var tmpV = new THREE.Vector3(), tmpV2 = new THREE.Vector3();
  var crystal, ringA, ringB, beaconLight, moon, moonGlow;
  var skyDome, skyDawnDome = null, skyDawnMat = null, skyU = null, runeRingA = null, runeRingB = null, beaconGlowSprite = null, beam = null, beamMat = null;
  var bannerInst = null, bannerMat = null, bannerCount = 8;
  var towerGlows = [], statueSlots = [], statueInst = null;
  var introT = 0, introOn = false, combo = 0, comboT = 0, dawnT = 0;
  var flames = [], brazierGlows = [], dust, stars, weapon, muzzle;
  var ambLight = null, hemiLight = null, dirLight = null;
  var healGeo, rapidGeo, healMat, rapidMat, shockGeo, tracerGeo;
  var weaponKick = 0, muzzleFlash = 0;
  var weaponBaseX = 0.3, weaponBaseY = -0.285, weaponScale = 0.72;
  var PART_N = 240, pPos = null, pCol = null, pVel = null, pLife = null, pMax = null, pBase = null, pGeo = null, sparks = null;

  /* ---------------- Model Forge models (GLB) ---------------- */
  var MF = window.ModelForgeRuntime || null;
  var forgeModels = {}, forgeLoaded = {}, forgeTick = [];
  var pillarSlots = [], brazierSlots = [];
  var pillarInst = null, brazierInst = null, brazierFlameInst = null, brazierFlameLocal = null, brazierFlameSlots = null;
  var weaponBase = null, weaponModel = null, weaponPlayer = null, weaponClip = '', weaponClipT = 0;
  var beaconFallback = null;
  var bruteFallback = null, brutePlayer = null, bruteClip = '', bruteCoreMats = [];

  /* Light rig for ModelForgeRuntime.bakeLit: the arena ambient, hemisphere and key
     direction in linear colour space. Baked models keep their colour and glow but draw
     without the per-fragment light loop (the main cost with several point lights). */
  function forgeRig() {
    /* Calibrated linear light rig for bakeLit. bakeLit scales diffuse by 1/pi, so these
       values put stone at a readable mid tone under the unlit moonlit arena: a warm key
       from above-right (beacon side) and a cool moon rim from behind-left. */
    return {
      ambient: [0.34, 0.38, 0.5],
      hemiSky: [0.36, 0.46, 0.66],
      hemiGround: [0.2, 0.16, 0.17],
      dirs: [
        { dir: [-0.28, 0.78, 0.56], color: [1.25, 1.0, 0.78] },
        { dir: [0.62, 0.32, -0.72], color: [0.42, 0.56, 0.82] },
        { dir: [0.05, 0.25, -0.97], color: [0.52, 0.58, 0.76] }
      ]
    };
  }
  function loadForge(name, file, onReady) {
    if (!MF || !MF.load) return;
    MF.load('models/' + file, THREE).then(function (model) {
      /* Bake the whole model, core included: the core pulse only scales the baked colour. */
      if (MF.bakeLit) MF.bakeLit(model, THREE, forgeRig());
      forgeModels[name] = model;
      forgeLoaded[name] = true;
      if (onReady) { try { onReady(model); } catch (e) { if (window.console) console.warn('forge ' + name, e); } }
    }).catch(function () { /* fallback primitives stay */ });
  }
  function forgeInstance(name, wantPlayer) {
    var tpl = forgeModels[name];
    if (!tpl) return null;
    var inst = { group: tpl.group.clone(true), player: null };
    if (wantPlayer && MF) inst.player = MF.player({ group: inst.group, clips: tpl.clips }, THREE);
    return inst;
  }
  function addForgeTick(player) { if (player) forgeTick.push(player); return player; }
  /* One InstancedMesh per mesh in a Forge model: N copies cost N*prims draws -> prims draws. */
  function instanceForgeModel(name, slots, rotOf) {
    var tpl = forgeModels[name];
    if (!tpl) return null;
    tpl.group.updateMatrixWorld(true);
    var meshes = [];
    tpl.group.traverse(function (o) { if (o.isMesh) meshes.push(o); });
    var out = [], m4 = new THREE.Matrix4(), sm = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), sc = new THREE.Vector3(1, 1, 1), up = new THREE.Vector3(0, 1, 0);
    for (var m = 0; m < meshes.length; m++) {
      var mesh = meshes[m];
      var im = new THREE.InstancedMesh(mesh.geometry, mesh.material, slots.length);
      im.frustumCulled = false;
      im.name = name + '_inst_' + m;
      for (var i = 0; i < slots.length; i++) {
        var s = slots[i];
        q.setFromAxisAngle(up, rotOf ? rotOf(s, i) : (s.rotY || 0));
        p.set(s.x, 0, s.z);
        sm.compose(p, q, sc);
        m4.multiplyMatrices(sm, mesh.matrixWorld);
        im.setMatrixAt(i, m4);
      }
      im.instanceMatrix.needsUpdate = true;
      scene.add(im);
      out.push(im);
    }
    return out;
  }
  var _bfM = new THREE.Matrix4(), _bfS = new THREE.Matrix4(), _bfQ = new THREE.Quaternion(), _bfP = new THREE.Vector3(), _bfSc = new THREE.Vector3(), _bfUp = new THREE.Vector3(0, 1, 0), _bfE = new THREE.Euler();
  var brazierFlameInsts = [];
  function updateBrazierFlames(t) {
    if (!brazierFlameInsts.length) return;
    var n = brazierSlots.length;
    for (var f = 0; f < brazierFlameInsts.length; f++) {
      var inst = brazierFlameInsts[f].inst, local = brazierFlameInsts[f].local;
      for (var i = 0; i < n; i++) {
        var s = brazierSlots[i], ph = i * 1.7;
        _bfP.set(s.x, 0, s.z);
        _bfQ.setFromAxisAngle(_bfUp, i * 1.1);
        _bfSc.set(1, 1, 1);
        _bfM.compose(_bfP, _bfQ, _bfSc);
        _bfM.multiply(local);
        var k = 1 + Math.sin(t * 5.2 + ph) * 0.1;
        _bfP.set(0, 0, 0);
        _bfE.set(0, t * 0.8 + ph, -0.05 + Math.sin(t * 3.1 + ph) * 0.06);
        _bfQ.setFromEuler(_bfE);
        _bfSc.set(1 - (k - 1) * 0.5, k, 1 - (k - 1) * 0.5);
        _bfS.compose(_bfP, _bfQ, _bfSc);
        _bfM.multiply(_bfS);
        inst.setMatrixAt(i, _bfM);
      }
      inst.instanceMatrix.needsUpdate = true;
    }
  }

  /* Software WebGL (SwiftShader, llvmpipe) is fill-bound: render the 3D scene at a lower
     internal resolution and let CSS upscale it, so the game stays playable without a GPU.
     Real GPUs render at full resolution. Override with ?res=1 or ?res=0.6. */
  function detectSoftwareGL() {
    try {
      var gl = renderer.getContext();
      var ext = gl.getExtension('WEBGL_debug_renderer_info');
      var name = ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
      return /swiftshader|llvmpipe|software|basic render/i.test(String(name));
    } catch (e) { return false; }
  }
  var renderScale = 1;

  function initThree() {
    renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true, powerPreference: 'high-performance' });
    var resParam = /[?&]res=([0-9.]+)/.exec(location.search);
    renderScale = resParam ? clamp(parseFloat(resParam[1]) || 1, 0.3, 1) : (detectSoftwareGL() ? 0.64 : 1);
    renderer.setPixelRatio(renderScale);
    renderer.setSize(window.innerWidth, window.innerHeight, false);
    if ('outputColorSpace' in renderer && THREE.SRGBColorSpace) renderer.outputColorSpace = THREE.SRGBColorSpace;
    if ('toneMapping' in renderer) renderer.toneMapping = THREE.NoToneMapping;

    scene = new THREE.Scene();
    scene.background = new THREE.Color(0x08111f);
    scene.fog = new THREE.Fog(0x13273d, 36, 98);

    camera = new THREE.PerspectiveCamera(74, window.innerWidth / window.innerHeight, 0.05, 180);
    camera.rotation.order = 'YXZ';
    camera.position.copy(playerPos);
    scene.add(camera);
    applyWeaponFit();

    /* Fallback primitives still use PBR, so keep a light rig for them. Models bake
       their own calibrated rig in forgeRig(). */
    ambLight = new THREE.AmbientLight(0x9fb6d8, 1.3);
    scene.add(ambLight);
    hemiLight = new THREE.HemisphereLight(0xb7d2ff, 0x33303c, 1.25);
    scene.add(hemiLight);
    dirLight = new THREE.DirectionalLight(0xffe2c0, 1.25);
    dirLight.position.set(-14, 26, 16);
    scene.add(dirLight);
  }

  /* Keep the first-person weapon fully in frame on narrow portrait screens. */
  function applyWeaponFit() {
    var asp = camera.aspect || 1.6;
    if (asp < 0.8) { weaponBaseX = 0.19; weaponBaseY = -0.27; weaponScale = 0.6; }
    else if (asp < 1.15) { weaponBaseX = 0.25; weaponBaseY = -0.28; weaponScale = 0.66; }
    else { weaponBaseX = 0.3; weaponBaseY = -0.285; weaponScale = 0.72; }
    if (weapon) weapon.scale.setScalar(weaponScale);
  }

  /* ---------------- painted arena geometry helpers ---------------- */
  var arenaPos = [], arenaCol = [];
  var _pc = new THREE.Color(), _pa = new THREE.Color(), _pb = new THREE.Color();
  var _LIGHT_DIR = new THREE.Vector3(-0.4, 0.78, 0.48).normalize();
  var _V3 = new THREE.Vector3();
  function xf(x, y, z, rx, ry, rz, sx, sy, sz) {
    _pe.set(rx || 0, ry || 0, rz || 0);
    _pq.setFromEuler(_pe);
    return new THREE.Matrix4().compose(new THREE.Vector3(x || 0, y || 0, z || 0), _pq, new THREE.Vector3(sx === undefined ? 1 : sx, sy === undefined ? 1 : sy, sz === undefined ? 1 : sz));
  }
  var _pe = new THREE.Euler(), _pq = new THREE.Quaternion();
  /* Paint a geometry with a fake directional + hemisphere light and a height gradient,
     then append it to the arena batch. Basic vertex-colour material, one draw call. */
  function paintGeo(geo, matrix, base, top, opts) {
    opts = opts || {};
    var g = geo.index ? geo.toNonIndexed() : geo.clone();
    var lp = g.attributes.position, minY = 1e9, maxY = -1e9, i;
    var localY = new Float32Array(lp.count);
    for (i = 0; i < lp.count; i++) { var ly = lp.getY(i); localY[i] = ly; if (ly < minY) minY = ly; if (ly > maxY) maxY = ly; }
    if (matrix) g.applyMatrix4(matrix);
    g.computeVertexNormals();
    var pos = g.attributes.position, nor = g.attributes.normal;
    _pa.set(base); _pb.set(top || base);
    var amb = opts.amb === undefined ? 0.4 : opts.amb;
    var gain = opts.gain === undefined ? 0.62 : opts.gain;
    var topK = opts.topK === undefined ? 0.85 : opts.topK;
    var span = Math.max(0.0001, maxY - minY);
    for (i = 0; i < pos.count; i++) {
      var nx = nor.getX(i), ny = nor.getY(i), nz = nor.getZ(i);
      var ndl = Math.max(0, nx * _LIGHT_DIR.x + ny * _LIGHT_DIR.y + nz * _LIGHT_DIR.z);
      var fill = Math.max(0, -nx * _LIGHT_DIR.x - ny * _LIGHT_DIR.y - nz * _LIGHT_DIR.z) * 0.3;
      var hemi = ny * 0.5 + 0.5;
      var h = (localY[i] - minY) / span;
      var light = amb + ndl * gain + fill + hemi * 0.14;
      _pc.copy(_pa).lerp(_pb, Math.min(1, h * topK));
      arenaPos.push(pos.getX(i), pos.getY(i), pos.getZ(i));
      arenaCol.push(_pc.r * light, _pc.g * light, _pc.b * light);
    }
    g.dispose();
  }
  function addPaintedMesh() {
    var geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(arenaPos), 3));
    geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(arenaCol), 3));
    var mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, fog: true }));
    mesh.frustumCulled = false;
    mesh.name = 'arena_static';
    scene.add(mesh);
    arenaPos = []; arenaCol = [];
    return mesh;
  }
  var geoCache = {};
  function boxG(w, h, d) {
    var k = w + ',' + h + ',' + d;
    return geoCache[k] || (geoCache[k] = new THREE.BoxGeometry(w, h, d));
  }
  function makeRnd(seed) {
    var s = seed >>> 0;
    return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  }
  function canvasTex(w, h, draw) {
    var c = document.createElement('canvas'); c.width = w; c.height = h;
    draw(c.getContext('2d'), w, h);
    var t = new THREE.CanvasTexture(c);
    if ('colorSpace' in t && THREE.SRGBColorSpace) t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }
  function glowTexture(inner, mid) {
    return canvasTex(128, 128, function (g) {
      var grd = g.createRadialGradient(64, 64, 1, 64, 64, 62);
      grd.addColorStop(0, inner); grd.addColorStop(0.38, mid); grd.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = grd; g.fillRect(0, 0, 128, 128);
    });
  }

  /* ---------------- arena canvas textures ---------------- */
  function makeFloorTexture() {
    var S = 1024, cx = 512, cy = 512, k = 512 / 26.4;
    return canvasTex(S, S, function (g) {
      var rnd = makeRnd(1337);
      var bg = g.createRadialGradient(cx, cy, 20, cx, cy, 512);
      bg.addColorStop(0, '#4a5a73'); bg.addColorStop(0.45, '#3b4c63'); bg.addColorStop(0.8, '#2e3c51'); bg.addColorStop(1, '#1a2636');
      g.fillStyle = bg; g.fillRect(0, 0, S, S);
      /* concentric flagstone rings */
      var rings = [2.9, 4.0, 5.6, 8.6, 12.4, 16.6, 20.4, 26.4];
      for (var r = 1; r < rings.length; r++) {
        var r0 = rings[r - 1] * k, r1 = rings[r] * k;
        var n = Math.max(8, Math.round((rings[r - 1] + rings[r]) * 0.5 * 1.35));
        var off = (r % 2) * Math.PI / n + rnd() * 0.2;
        for (var i = 0; i < n; i++) {
          var a0 = off + i / n * Math.PI * 2, a1 = off + (i + 1) / n * Math.PI * 2 - 0.012;
          g.beginPath();
          g.arc(cx, cy, r1, a0, a1); g.arc(cx, cy, r0, a1, a0, true); g.closePath();
          var v = Math.round((rnd() - 0.5) * 20);
          var warm = r >= 6 ? 7 : 0;
          g.fillStyle = 'rgb(' + (68 + v + warm) + ',' + Math.round(82 + v + warm * 0.6) + ',' + (104 + v) + ')';
          g.fill();
          g.strokeStyle = 'rgba(12,18,28,0.6)'; g.lineWidth = 2.5; g.stroke();
          g.strokeStyle = 'rgba(200,220,245,0.07)'; g.lineWidth = 1;
          g.beginPath(); g.arc(cx, cy, r1 - 3, a0 + 0.01, a1 - 0.01); g.stroke();
        }
      }
      /* cracks */
      g.strokeStyle = 'rgba(10,14,22,0.5)'; g.lineWidth = 1.6;
      for (var cr = 0; cr < 16; cr++) {
        var ca = rnd() * Math.PI * 2, crr = (6 + rnd() * 18) * k, x = cx + Math.cos(ca) * crr, y = cy + Math.sin(ca) * crr;
        g.beginPath(); g.moveTo(x, y);
        var dir = rnd() * Math.PI * 2;
        for (var s = 0; s < 6; s++) { dir += (rnd() - 0.5) * 1.1; x += Math.cos(dir) * (10 + rnd() * 22); y += Math.sin(dir) * (10 + rnd() * 22); g.lineTo(x, y); }
        g.stroke();
      }
      /* moss and damp stains near the wall */
      for (var m = 0; m < 26; m++) {
        var ma = rnd() * Math.PI * 2, mr = (17 + rnd() * 9) * k;
        var mx = cx + Math.cos(ma) * mr, my = cy + Math.sin(ma) * mr, mrr = 20 + rnd() * 46;
        var mg = g.createRadialGradient(mx, my, 1, mx, my, mrr);
        mg.addColorStop(0, 'rgba(54,92,70,0.34)'); mg.addColorStop(1, 'rgba(54,92,70,0)');
        g.fillStyle = mg; g.beginPath(); g.arc(mx, my, mrr, 0, Math.PI * 2); g.fill();
      }
      /* glowing rune rings and carved glyphs around the beacon */
      g.save();
      g.shadowColor = 'rgba(90,225,255,0.7)'; g.shadowBlur = 8;
      g.strokeStyle = 'rgba(125,236,255,0.5)'; g.lineWidth = 3;
      [3.7, 5.15].forEach(function (m) { g.beginPath(); g.arc(cx, cy, m * k, 0, Math.PI * 2); g.stroke(); });
      g.lineWidth = 2; g.strokeStyle = 'rgba(125,236,255,0.28)';
      [6.3].forEach(function (m) { g.beginPath(); g.arc(cx, cy, m * k, 0, Math.PI * 2); g.stroke(); });
      for (var q = 0; q < 24; q++) {
        var qa = q / 24 * Math.PI * 2;
        g.save(); g.translate(cx + Math.cos(qa) * 5.72 * k, cy + Math.sin(qa) * 5.72 * k); g.rotate(qa + Math.PI / 2);
        g.lineWidth = 2.5; g.strokeStyle = 'rgba(125,236,255,0.42)';
        g.beginPath(); g.moveTo(-8, -12); g.lineTo(8, -12); g.moveTo(8, -12); g.lineTo(0, 12); g.lineTo(-8, -12);
        if (q % 3 === 0) { g.moveTo(-9, 0); g.lineTo(9, 0); }
        g.stroke(); g.restore();
      }
      g.restore();
      /* warm light pools under the six braziers */
      for (var b = 0; b < 6; b++) {
        var ba = b / 6 * Math.PI * 2 + 0.5, bx = cx + Math.cos(ba) * 20.6 * k, by = cy + Math.sin(ba) * 20.6 * k;
        var wg = g.createRadialGradient(bx, by, 4, bx, by, 120);
        wg.addColorStop(0, 'rgba(255,150,64,0.5)'); wg.addColorStop(0.45, 'rgba(255,120,40,0.2)'); wg.addColorStop(1, 'rgba(255,110,30,0)');
        g.fillStyle = wg; g.beginPath(); g.arc(bx, by, 120, 0, Math.PI * 2); g.fill();
      }
      /* cyan halo under the beacon */
      var bc = g.createRadialGradient(cx, cy, 10, cx, cy, 210);
      bc.addColorStop(0, 'rgba(90,220,255,0.16)'); bc.addColorStop(0.5, 'rgba(60,170,220,0.06)'); bc.addColorStop(1, 'rgba(40,140,200,0)');
      g.fillStyle = bc; g.beginPath(); g.arc(cx, cy, 210, 0, Math.PI * 2); g.fill();
      /* edge vignette */
      var vg = g.createRadialGradient(cx, cy, 380, cx, cy, 512);
      vg.addColorStop(0, 'rgba(4,8,16,0)'); vg.addColorStop(1, 'rgba(4,8,16,0.6)');
      g.fillStyle = vg; g.fillRect(0, 0, S, S);
    });
  }
  function makeWallTexture() {
    return canvasTex(1024, 256, function (g, W, H) {
      var rnd = makeRnd(4242);
      g.fillStyle = '#1c2636'; g.fillRect(0, 0, W, H);
      var rows = 7, rh = H / rows, bw = 128;
      for (var r = 0; r < rows; r++) {
        var off = (r % 2) ? bw / 2 : 0;
        for (var x = -bw; x < W + bw; x += bw) {
          var v = Math.round((rnd() - 0.5) * 22), by = r * rh;
          g.fillStyle = 'rgb(' + (62 + v) + ',' + (78 + v) + ',' + (102 + v) + ')';
          g.fillRect(x + off + 2, by + 2, bw - 4, rh - 4);
          g.fillStyle = 'rgba(190,212,240,0.1)'; g.fillRect(x + off + 4, by + 4, bw - 8, 3);
          g.fillStyle = 'rgba(6,10,18,0.28)'; g.fillRect(x + off + 3, by + rh - 6, bw - 6, 4);
          for (var k = 0; k < 5; k++) {
            g.fillStyle = rnd() < 0.5 ? 'rgba(0,0,0,0.12)' : 'rgba(255,255,255,0.05)';
            g.fillRect(x + off + rnd() * bw, by + rnd() * rh, 4 + rnd() * 18, 2 + rnd() * 5);
          }
        }
      }
      /* cornice bands and plinth */
      g.fillStyle = 'rgba(130,150,182,0.4)'; g.fillRect(0, 0, W, 10);
      g.fillStyle = 'rgba(6,10,16,0.5)'; g.fillRect(0, 10, W, 4);
      g.fillStyle = 'rgba(10,16,26,0.62)'; g.fillRect(0, H - 26, W, 26);
      g.fillStyle = 'rgba(125,145,175,0.3)'; g.fillRect(0, H - 30, W, 5);
      /* damp streaks */
      for (var s = 0; s < 26; s++) {
        var sx = rnd() * W, sw = 3 + rnd() * 10, sh = 30 + rnd() * 110;
        var sg = g.createLinearGradient(0, 0, 0, sh);
        sg.addColorStop(0, 'rgba(8,14,24,0.34)'); sg.addColorStop(1, 'rgba(8,14,24,0)');
        g.fillStyle = sg; g.fillRect(sx, 0, sw, sh);
      }
      /* warm brazier wash on the lower wall */
      var wg = g.createLinearGradient(0, H, 0, H - 120);
      wg.addColorStop(0, 'rgba(255,140,60,0.18)'); wg.addColorStop(1, 'rgba(255,140,60,0)');
      g.fillStyle = wg; g.fillRect(0, H - 120, W, 120);
      /* faint cyan rune scratches */
      g.strokeStyle = 'rgba(110,225,255,0.4)'; g.lineWidth = 2;
      for (var q = 0; q < 12; q++) {
        var qx = 40 + rnd() * (W - 80), qy = 40 + rnd() * (H - 100);
        g.beginPath(); g.moveTo(qx, qy); g.lineTo(qx + 14, qy - 18); g.lineTo(qx + 28, qy); g.lineTo(qx + 14, qy + 16); g.closePath(); g.stroke();
      }
    });
  }
  function makeBannerTexture() {
    return canvasTex(128, 256, function (g) {
      g.clearRect(0, 0, 128, 256);
      g.beginPath(); g.moveTo(10, 0); g.lineTo(118, 0); g.lineTo(118, 214); g.lineTo(96, 236); g.lineTo(76, 220); g.lineTo(56, 246); g.lineTo(36, 222); g.lineTo(10, 240); g.closePath();
      var grd = g.createLinearGradient(0, 0, 128, 0);
      grd.addColorStop(0, '#5e1524'); grd.addColorStop(0.3, '#9b2638'); grd.addColorStop(0.55, '#7a1c2d'); grd.addColorStop(0.8, '#a12a3c'); grd.addColorStop(1, '#58121f');
      g.fillStyle = grd; g.fill();
      g.strokeStyle = '#d9a441'; g.lineWidth = 5; g.stroke();
      g.fillStyle = 'rgba(217,164,65,0.9)'; g.fillRect(14, 12, 100, 6); g.fillRect(14, 24, 100, 2);
      g.strokeStyle = '#e8c06a'; g.lineWidth = 4; g.beginPath(); g.arc(64, 92, 34, 0, Math.PI * 2); g.stroke();
      g.save(); g.shadowColor = '#6fe8ff'; g.shadowBlur = 10;
      g.strokeStyle = '#8ff0ff'; g.lineWidth = 4;
      g.beginPath(); g.moveTo(64, 64); g.lineTo(86, 92); g.lineTo(64, 120); g.lineTo(42, 92); g.closePath(); g.stroke();
      g.beginPath(); g.moveTo(64, 78); g.lineTo(64, 106); g.moveTo(52, 92); g.lineTo(76, 92); g.stroke();
      g.restore();
      g.fillStyle = 'rgba(232,192,106,0.85)';
      g.fillRect(32, 150, 64, 4); g.fillRect(44, 164, 40, 3);
      g.save(); g.translate(64, 196); g.rotate(Math.PI / 4); g.fillStyle = 'rgba(111,232,255,0.8)'; g.fillRect(-8, -8, 16, 16); g.restore();
    });
  }
  function buildArena() {
    /* ---------------- sky dome: painted gradient texture, cross-faded to dawn ---------------- */
    function makeSkyTexture(dawn) {
      return canvasTex(32, 512, function (g, W, H) {
        var grd = g.createLinearGradient(0, H, 0, 0);
        if (!dawn) {
          grd.addColorStop(0.0, '#0b1626'); grd.addColorStop(0.42, '#2b5574'); grd.addColorStop(0.5, '#214966');
          grd.addColorStop(0.58, '#173352'); grd.addColorStop(0.68, '#0f233e'); grd.addColorStop(0.82, '#081428'); grd.addColorStop(1.0, '#03081a');
        } else {
          grd.addColorStop(0.0, '#3a2f44'); grd.addColorStop(0.42, '#ffc27a'); grd.addColorStop(0.5, '#ffb072');
          grd.addColorStop(0.58, '#f09478'); grd.addColorStop(0.68, '#bf6c88'); grd.addColorStop(0.82, '#6f5084'); grd.addColorStop(1.0, '#2a3a70');
        }
        g.fillStyle = grd; g.fillRect(0, 0, W, H);
        if (!dawn) {
          for (var i = 0; i < 10; i++) {
            g.fillStyle = 'rgba(130,190,225,' + (0.06 - i * 0.005).toFixed(3) + ')';
            g.fillRect(0, H * 0.5 - 4 - i * 6, W, 3);
          }
        }
      });
    }
    skyDome = new THREE.Mesh(new THREE.SphereGeometry(130, 24, 12), new THREE.MeshBasicMaterial({
      map: makeSkyTexture(false), side: THREE.BackSide, depthWrite: false, fog: false
    }));
    /* Drawn after the opaque scene so the early depth test rejects pixels hidden by the
       floor, walls and props; only visible sky is shaded. */
    skyDome.renderOrder = 5;
    skyDome.frustumCulled = false;
    skyDome.name = 'sky_dome';
    scene.add(skyDome);
    skyDawnMat = new THREE.MeshBasicMaterial({
      map: makeSkyTexture(true), side: THREE.BackSide, depthWrite: false, fog: false, transparent: true, opacity: 0
    });
    skyDawnDome = new THREE.Mesh(new THREE.SphereGeometry(129, 24, 12), skyDawnMat);
    skyDawnDome.renderOrder = 6;
    skyDawnDome.frustumCulled = false;
    skyDawnDome.visible = false;
    skyDawnDome.name = 'sky_dawn';
    scene.add(skyDawnDome);

    /* ---------------- floor ---------------- */
    var floor = new THREE.Mesh(new THREE.CircleGeometry(26.4, 64), new THREE.MeshBasicMaterial({ map: makeFloorTexture(), fog: true }));
    floor.rotation.x = -Math.PI / 2;
    floor.name = 'floor';
    scene.add(floor);

    /* ---------------- wall ---------------- */
    var wallTex = makeWallTexture();
    wallTex.wrapS = THREE.RepeatWrapping; wallTex.repeat.set(8, 1); wallTex.anisotropy = 4;
    var wall = new THREE.Mesh(new THREE.CylinderGeometry(26.4, 26.4, 8.2, 48, 1, true), new THREE.MeshBasicMaterial({ map: wallTex, side: THREE.BackSide, fog: true }));
    wall.position.y = 4.1;
    wall.name = 'wall';
    scene.add(wall);

    /* ---------------- painted static architecture ---------------- */
    /* wall rim lip */
    var rimPts = [new THREE.Vector2(26.3, 7.9), new THREE.Vector2(27.1, 7.95), new THREE.Vector2(27.1, 8.44), new THREE.Vector2(26.8, 8.68), new THREE.Vector2(26.3, 8.68)];
    paintGeo(new THREE.LatheGeometry(rimPts, 48), null, 0x46566e, 0x90a4c2, { topK: 0.9 });
    /* merlons */
    for (var m = 0; m < 36; m++) {
      var ma = m / 36 * Math.PI * 2 + 0.04;
      paintGeo(boxG(1.3, 1.02, 0.74), xf(Math.cos(ma) * 26.68, 9.18, Math.sin(ma) * 26.68, 0, Math.PI / 2 - ma, 0), 0x4d5d77, 0x95a9c6, { topK: 1 });
    }
    /* buttress ribs behind the ten pillars */
    for (var b = 0; b < 10; b++) {
      var ba = b / 10 * Math.PI * 2 + 0.31;
      paintGeo(boxG(1.5, 8.1, 0.95), xf(Math.cos(ba) * 25.98, 4.05, Math.sin(ba) * 25.98, 0, Math.PI / 2 - ba, 0), 0x3f4e66, 0x7d90ab, { topK: 0.9 });
      paintGeo(boxG(2.0, 0.6, 1.25), xf(Math.cos(ba) * 25.82, 7.86, Math.sin(ba) * 25.82, 0, Math.PI / 2 - ba, 0), 0x52617b, 0x95a8c4, {});
    }
    /* corner towers rising over the wall */
    for (var t = 0; t < 4; t++) {
      var ta = Math.PI / 4 + t * Math.PI / 2;
      var tx = Math.cos(ta) * 28.7, tz = Math.sin(ta) * 28.7, try_ = Math.PI / 2 - ta;
      paintGeo(new THREE.CylinderGeometry(2.35, 3.0, 13.4, 10, 1, false), xf(tx, 5.7, tz, 0, try_, 0), 0x43536b, 0x7f94b0, { topK: 0.85 });
      paintGeo(new THREE.CylinderGeometry(3.1, 2.88, 0.82, 10), xf(tx, 12.76, tz, 0, try_, 0), 0x51627d, 0x9cb1cd, {});
      for (var tm = 0; tm < 6; tm++) {
        var tma = tm / 6 * Math.PI * 2 + 0.2;
        paintGeo(boxG(1.0, 0.95, 0.72), xf(tx + Math.cos(tma) * 2.65, 13.58, tz + Math.sin(tma) * 2.65, 0, Math.PI / 2 - tma, 0), 0x4b5b75, 0x99aecb, {});
      }
      paintGeo(new THREE.CylinderGeometry(1.15, 0.85, 0.42, 10), xf(tx, 13.3, tz, 0, try_, 0), 0x3a465b, 0x6e809b, {});
      /* glowing arrow slit on the inward face */
      paintGeo(boxG(0.34, 1.15, 0.14), xf(tx - Math.cos(ta) * 2.46, 10.2, tz - Math.sin(ta) * 2.46, 0, try_, 0), 0x7fe9ff, 0xcaf8ff, { amb: 0.85, gain: 0.5, topK: 0.2 });
      /* pennant pole on alternating towers */
      if (t % 2 === 0) {
        paintGeo(boxG(0.09, 3.2, 0.09), xf(tx, 15.4, tz), 0x2c3648, 0x55657d, { amb: 0.6 });
        paintGeo(boxG(0.06, 0.72, 1.25), xf(tx + Math.cos(tma) * 0.35, 16.5, tz, 0, try_, 0), 0x9b2638, 0xc9485a, { amb: 0.65 });
      }
    }
    /* four great gate arches */
    for (var gt = 0; gt < 4; gt++) {
      var ga = gt * Math.PI / 2;
      var gcx = Math.cos(ga) * 25.62, gcz = Math.sin(ga) * 25.62, gry = Math.PI / 2 - ga;
      (function (gcx, gcz, gry) {
        function G(w, h, d, lx, ly, lz, rz, base, top) {
          var mz = new THREE.Matrix4().makeRotationZ(rz || 0);
          var p = new THREE.Vector3(lx, ly, lz).applyAxisAngle(new THREE.Vector3(0, 1, 0), gry);
          var mm = new THREE.Matrix4().makeRotationY(gry).multiply(mz).setPosition(gcx + p.x, p.y, gcz + p.z);
          paintGeo(boxG(w, h, d), mm, base === undefined ? 0x47576f : base, top === undefined ? 0x90a4c1 : top, {});
        }
        for (var sg = -1; sg <= 1; sg += 2) {
          G(1.25, 6.5, 1.5, sg * 2.42, 3.25, -0.15);
          G(1.72, 0.52, 1.86, sg * 2.42, 6.66, -0.15, 0, 0x566a88, 0xa6bbd7);
          G(1.62, 0.46, 1.76, sg * 2.42, 0.23, -0.15, 0, 0x3e4c63, 0x7e92ad);
        }
        for (var v = 0; v < 9; v++) {
          var va = (v + 0.5) / 9 * Math.PI;
          G(0.74, 1.2, 1.5, Math.cos(va) * 2.42, 5.32 + Math.sin(va) * 2.42 - 0.2, -0.15, Math.PI / 2 - va, 0x4b5c77, 0x96abc8);
        }
        G(0.96, 1.32, 1.68, 0, 8.0, -0.2, 0, 0x5e7293, 0xb2c7e3);
        G(0.3, 0.52, 0.12, 0, 8.0, -1.06, 0, 0x7fe9ff, 0xcaf8ff);
        for (var pb = -2; pb <= 2; pb++) G(0.1, 3.7, 0.1, pb * 0.62, 2.0, -0.5, 0, 0x1c2433, 0x39485e);
        for (var hb = 0; hb < 3; hb++) G(3.0, 0.1, 0.1, 0, 0.92 + hb * 1.14, -0.5, 0, 0x1c2433, 0x39485e);
      })(gcx, gcz, gry);
    }
    /* fallen rubble near the walls */
    var rrnd = makeRnd(9876);
    for (var rb = 0; rb < 16; rb++) {
      var ra = rrnd() * Math.PI * 2, rd = 23.0 + rrnd() * 2.3;
      var rw = 0.5 + rrnd() * 0.85;
      paintGeo(boxG(rw, rw * (0.5 + rrnd() * 0.4), rw * (0.7 + rrnd() * 0.5)), xf(Math.cos(ra) * rd, rw * 0.24, Math.sin(ra) * rd, (rrnd() - 0.5) * 0.5, rrnd() * 6.3, (rrnd() - 0.5) * 0.5), 0x39465b, 0x7a8da8, {});
    }
    addPaintedMesh();

    /* distant mountain ring: pairs of overlapping peaks (fogged silhouettes) */
    var mrnd = makeRnd(2468);
    for (var pk = 0; pk < 16; pk++) {
      var pka = pk / 16 * Math.PI * 2 + mrnd() * 0.2;
      var pr = 58 + mrnd() * 20, ph = 16 + mrnd() * 20, pw = 9 + mrnd() * 9;
      paintGeo(new THREE.ConeGeometry(pw, ph, 5, 1), xf(Math.cos(pka) * pr, ph * 0.5 - 2.5, Math.sin(pka) * pr, 0, mrnd() * 6.3, 0, 1, 1, 0.7 + mrnd() * 0.6), 0x14263c, 0x36536f, { amb: 0.35, gain: 0.55, topK: 0.75 });
      var pka2 = pka + 0.1 + mrnd() * 0.1, ph2 = ph * (0.52 + mrnd() * 0.32), pw2 = pw * (0.62 + mrnd() * 0.3);
      paintGeo(new THREE.ConeGeometry(pw2, ph2, 5, 1), xf(Math.cos(pka2) * (pr - 5), ph2 * 0.5 - 2.5, Math.sin(pka2) * (pr - 5), 0, mrnd() * 6.3, 0, 1, 1, 0.8), 0x162a42, 0x3d5c7a, { amb: 0.35, gain: 0.55, topK: 0.75 });
    }
    addPaintedMesh();

    /* ---------------- stars and moon ---------------- */
    var starGeo = new THREE.BufferGeometry();
    var starPos = new Float32Array(680 * 3);
    for (var s2 = 0; s2 < 680; s2++) {
      var theta = Math.random() * Math.PI * 2;
      var phi = Math.random() * Math.PI * 0.46;
      var rad = 100;
      starPos[s2 * 3] = Math.cos(theta) * Math.sin(phi + 0.1) * rad;
      starPos[s2 * 3 + 1] = Math.cos(phi) * rad * 0.92 + 4;
      starPos[s2 * 3 + 2] = Math.sin(theta) * Math.sin(phi + 0.1) * rad;
    }
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    stars = new THREE.Points(starGeo, new THREE.PointsMaterial({
      color: 0xbfd8f2, size: 0.5, sizeAttenuation: true, transparent: true, opacity: 0.9, fog: false, depthWrite: false
    }));
    stars.renderOrder = -9;
    stars.name = 'stars';
    scene.add(stars);

    var moonCanvas = document.createElement('canvas');
    moonCanvas.width = moonCanvas.height = 128;
    var mg = moonCanvas.getContext('2d');
    var mrad = mg.createRadialGradient(56, 52, 8, 64, 64, 62);
    mrad.addColorStop(0, '#f6faff'); mrad.addColorStop(0.72, '#d3e0f2'); mrad.addColorStop(1, '#aebfd8');
    mg.fillStyle = mrad; mg.beginPath(); mg.arc(64, 64, 60, 0, Math.PI * 2); mg.fill();
    mg.fillStyle = 'rgba(130,150,180,0.35)';
    [[46, 44, 10], [80, 52, 7], [62, 82, 12], [88, 90, 5], [40, 78, 6]].forEach(function (cr) {
      mg.beginPath(); mg.arc(cr[0], cr[1], cr[2], 0, Math.PI * 2); mg.fill();
    });
    var moonTex = new THREE.CanvasTexture(moonCanvas);
    if ('colorSpace' in moonTex && THREE.SRGBColorSpace) moonTex.colorSpace = THREE.SRGBColorSpace;
    moon = new THREE.Mesh(new THREE.CircleGeometry(4.4, 32), new THREE.MeshBasicMaterial({ map: moonTex, fog: false, transparent: true, opacity: 0.97, depthWrite: false }));
    moon.position.set(-48, 44, -76);
    moon.renderOrder = -8;
    moon.name = 'moon';
    scene.add(moon);
    moonGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture('rgba(210,235,255,0.85)', 'rgba(120,170,230,0.35)'), color: 0x9fcfff, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    moonGlow.position.copy(moon.position);
    moonGlow.scale.set(34, 34, 1);
    moonGlow.name = 'moon_glow';
    scene.add(moonGlow);

    /* ---------------- beacon fallback primitives (hidden when core.glb loads) ---------------- */
    beaconFallback = new THREE.Group();
    scene.add(beaconFallback);
    var fbStone = new THREE.MeshStandardMaterial({ color: 0x8a94a6, roughness: 0.9, flatShading: true });
    var base = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 2.75, 0.8, 10), fbStone);
    base.position.y = 0.4; beaconFallback.add(base);
    var stem = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.2, 1.5, 8), fbStone);
    stem.position.y = 1.55; beaconFallback.add(stem);
    crystal = new THREE.Mesh(new THREE.OctahedronGeometry(1.05, 0), new THREE.MeshStandardMaterial({
      color: 0x156776, emissive: 0x35d9ee, emissiveIntensity: 1.35, roughness: 0.25, metalness: 0.25, flatShading: true
    }));
    crystal.position.y = 2.95; beaconFallback.add(crystal);
    var ringMat = new THREE.MeshBasicMaterial({ color: 0x8df5ff, transparent: true, opacity: 0.68 });
    ringA = new THREE.Mesh(new THREE.TorusGeometry(1.75, 0.045, 6, 44), ringMat);
    ringA.position.y = 2.95; ringA.rotation.x = Math.PI / 2; beaconFallback.add(ringA);
    ringB = new THREE.Mesh(new THREE.TorusGeometry(1.35, 0.035, 6, 40), ringMat.clone());
    ringB.position.y = 2.95; ringB.rotation.set(1.1, 0.4, 0); beaconFallback.add(ringB);
    beaconLight = null;

    /* rune rings and beacon glow / beam */
    runeRingA = new THREE.Mesh(new THREE.RingGeometry(4.04, 4.18, 64), new THREE.MeshBasicMaterial({
      color: 0x6fe8ff, transparent: true, opacity: 0.3, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false
    }));
    runeRingA.rotation.x = -Math.PI / 2; runeRingA.position.y = 0.035; runeRingA.name = 'runeRingA'; scene.add(runeRingA);
    runeRingB = new THREE.Mesh(new THREE.RingGeometry(5.52, 5.6, 64), new THREE.MeshBasicMaterial({
      color: 0x6fe8ff, transparent: true, opacity: 0.18, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false
    }));
    runeRingB.rotation.x = -Math.PI / 2; runeRingB.position.y = 0.035; runeRingB.name = 'runeRingB'; scene.add(runeRingB);
    beaconGlowSprite = new THREE.Sprite(new THREE.SpriteMaterial({
      map: glowTexture('rgba(210,250,255,0.9)', 'rgba(80,200,255,0.4)'), color: 0x7fe9ff, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false, fog: false
    }));
    beaconGlowSprite.position.set(0, 3.0, 0); beaconGlowSprite.scale.set(11, 11, 1); beaconGlowSprite.name = 'beacon_glow'; scene.add(beaconGlowSprite);
    beamMat = new THREE.MeshBasicMaterial({ color: 0x6fe8ff, transparent: true, opacity: 0.04, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
    beam = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.95, 28, 10, 1, true), beamMat);
    beam.position.y = 14.2;
    beam.name = 'beam';
    scene.add(beam);

    /* ---------------- pillars (instanced GLB replaces fallbacks) ---------------- */
    var pillarGeo = new THREE.BoxGeometry(1.9, 7.2, 1.9);
    for (var i = 0; i < 10; i++) {
      var pa = (i / 10) * Math.PI * 2 + 0.31;
      var pfb = new THREE.Group();
      var p = new THREE.Mesh(pillarGeo, fbStone);
      p.position.set(Math.cos(pa) * 23.6, 3.6, Math.sin(pa) * 23.6);
      p.rotation.y = -pa;
      pfb.add(p);
      var cap = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.35, 2.4), fbStone);
      cap.position.set(p.position.x, 7.3, p.position.z);
      cap.rotation.y = -pa;
      pfb.add(cap);
      scene.add(pfb);
      pillarSlots.push({ x: p.position.x, z: p.position.z, rotY: Math.PI / 2 - pa, fallback: pfb });
    }

    /* ---------------- guardian statue slots ---------------- */
    for (var su = 0; su < 8; su++) {
      var sa = su / 8 * Math.PI * 2 + Math.PI / 8;
      statueSlots.push({ x: Math.cos(sa) * 24.85, z: Math.sin(sa) * 24.85, rotY: Math.PI / 2 - sa });
    }

    /* ---------------- braziers ---------------- */
    var brazierGlowTex = glowTexture('rgba(255,200,120,0.95)', 'rgba(255,128,48,0.45)');
    var brazierMat = new THREE.MeshStandardMaterial({ color: 0x5d6472, roughness: 0.9, flatShading: true });
    var postGeo = new THREE.CylinderGeometry(0.16, 0.22, 1.7, 8);
    var bowlGeo = new THREE.CylinderGeometry(0.52, 0.34, 0.42, 10);
    var flameGeo = new THREE.ConeGeometry(0.36, 1.1, 8);
    var flameMat = new THREE.MeshBasicMaterial({ color: 0xffa040, transparent: true, opacity: 0.92 });
    for (var b2 = 0; b2 < 6; b2++) {
      var ang = (b2 / 6) * Math.PI * 2 + 0.5;
      var bx = Math.cos(ang) * 20.6, bz = Math.sin(ang) * 20.6;
      var bfb = new THREE.Group();
      var post = new THREE.Mesh(postGeo, brazierMat); post.position.set(bx, 0.85, bz); bfb.add(post);
      var bowl = new THREE.Mesh(bowlGeo, brazierMat); bowl.position.set(bx, 1.8, bz); bfb.add(bowl);
      var flame = new THREE.Mesh(flameGeo, flameMat); flame.position.set(bx, 2.5, bz); bfb.add(flame);
      scene.add(bfb);
      flames.push({ mesh: flame, phase: Math.random() * 6.28 });
      brazierSlots.push({ x: bx, z: bz, fallback: bfb });
      var glow = new THREE.Sprite(new THREE.SpriteMaterial({
        map: brazierGlowTex, color: 0xffb060, transparent: true, opacity: 0.55,
        blending: THREE.AdditiveBlending, depthWrite: false, fog: false
      }));
      glow.position.set(bx, 2.62, bz);
      glow.scale.set(4.6, 4.6, 1);
      glow.userData.phase = b2 * 1.7;
      scene.add(glow);
      brazierGlows.push(glow);
    }
    /* tower-top fire glows */
    var towerGlowTex = glowTexture('rgba(255,190,110,0.9)', 'rgba(255,120,40,0.4)');
    for (var tg = 0; tg < 4; tg++) {
      var tga = Math.PI / 4 + tg * Math.PI / 2;
      var tgx = Math.cos(tga) * 28.7, tgz = Math.sin(tga) * 28.7;
      var tgl = new THREE.Sprite(new THREE.SpriteMaterial({ map: towerGlowTex, color: 0xffa050, transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
      tgl.position.set(tgx, 14.1, tgz);
      tgl.scale.set(6.5, 6.5, 1);
      tgl.userData.phase = tg * 2.1;
      scene.add(tgl);
      towerGlows.push(tgl);
    }

    /* ---------------- hanging banners (instanced, gently swaying) ---------------- */
    var bannerGeo = new THREE.PlaneGeometry(1.55, 3.3);
    bannerGeo.translate(0, -1.65, 0);
    bannerMat = new THREE.MeshBasicMaterial({ map: makeBannerTexture(), transparent: true, alphaTest: 0.45, side: THREE.DoubleSide, fog: true });
    bannerInst = new THREE.InstancedMesh(bannerGeo, bannerMat, bannerCount);
    bannerInst.frustumCulled = false;
    bannerInst.name = 'banners';
    scene.add(bannerInst);
    updateBanners(0);

    /* ---------------- floating dust ---------------- */
    var dustGeo = new THREE.BufferGeometry();
    var dustPos = new Float32Array(240 * 3);
    for (var d = 0; d < 240; d++) {
      dustPos[d * 3] = rand(-24, 24);
      dustPos[d * 3 + 1] = rand(0.4, 9.5);
      dustPos[d * 3 + 2] = rand(-24, 24);
    }
    dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
    dust = new THREE.Points(dustGeo, new THREE.PointsMaterial({
      color: 0xcfe6f7, size: 0.09, sizeAttenuation: true, transparent: true, opacity: 0.55, fog: false, depthWrite: false
    }));
    dust.name = 'dust';
    scene.add(dust);
  }

  var _bd = new THREE.Object3D();
  function updateBanners(t) {
    if (!bannerInst) return;
    for (var i = 0; i < bannerCount; i++) {
      var a = i / bannerCount * Math.PI * 2 + Math.PI / 8;
      _bd.position.set(Math.cos(a) * 25.68, 7.5, Math.sin(a) * 25.68);
      _bd.rotation.set(0, Math.PI / 2 - a, Math.sin(t * 1.3 + i * 1.7) * 0.055);
      _bd.scale.set(1, 1 + Math.sin(t * 1.1 + i) * 0.012, 1);
      _bd.updateMatrix();
      bannerInst.setMatrixAt(i, _bd.matrix);
    }
    bannerInst.instanceMatrix.needsUpdate = true;
  }

  function buildWeapon() {
    weapon = new THREE.Group();
    weaponBase = new THREE.Group();
    weapon.add(weaponBase);
    var body = new THREE.Mesh(
      new THREE.BoxGeometry(0.11, 0.13, 0.4),
      new THREE.MeshStandardMaterial({ color: 0x738ba6, roughness: 0.5, metalness: 0.4, emissive: 0x1d4a63, emissiveIntensity: 1.1 })
    );
    body.position.set(0, 0, -0.1);
    weaponBase.add(body);
    var strip = new THREE.Mesh(
      new THREE.BoxGeometry(0.025, 0.02, 0.3),
      new THREE.MeshBasicMaterial({ color: 0x54dff5 })
    );
    strip.position.set(0, 0.073, -0.12);
    weaponBase.add(strip);
    var tip = new THREE.Mesh(
      new THREE.BoxGeometry(0.08, 0.08, 0.16),
      new THREE.MeshBasicMaterial({ color: 0x66e8ff })
    );
    tip.position.set(0, 0.01, -0.36);
    weaponBase.add(tip);
    muzzle = new THREE.Sprite(new THREE.SpriteMaterial({
      map: canvasTex(128, 128, function (g) {
        g.translate(64, 64);
        g.globalCompositeOperation = 'lighter';
        var rg = g.createRadialGradient(0, 0, 2, 0, 0, 60);
        rg.addColorStop(0, 'rgba(240,255,255,1)'); rg.addColorStop(0.25, 'rgba(140,240,255,0.85)'); rg.addColorStop(1, 'rgba(60,180,255,0)');
        g.fillStyle = rg; g.beginPath(); g.arc(0, 0, 60, 0, Math.PI * 2); g.fill();
        g.fillStyle = 'rgba(200,250,255,0.9)';
        for (var k = 0; k < 5; k++) { g.rotate(Math.PI * 0.4); g.beginPath(); g.moveTo(0, -7); g.lineTo(56, 0); g.lineTo(0, 7); g.closePath(); g.fill(); }
      }),
      color: 0xcafcff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false
    }));
    muzzle.scale.set(0.75, 0.75, 1);
    muzzle.position.set(0, 0.02, -0.55);
    weapon.add(muzzle);
    var grip = new THREE.Mesh(
      new THREE.BoxGeometry(0.07, 0.16, 0.08),
      new THREE.MeshStandardMaterial({ color: 0x38485c, roughness: 0.8, emissive: 0x0a1622, emissiveIntensity: 0.8 })
    );
    grip.position.set(0, -0.11, 0.05);
    grip.rotation.x = -0.25;
    weaponBase.add(grip);
    weapon.scale.setScalar(0.72);
    weapon.position.set(0.3, -0.285, -0.8);
    weapon.rotation.set(0.02, -0.05, 0.02);
    camera.add(weapon);
  }

  function buildPools() {
    // drones
    var droneGeo = new THREE.IcosahedronGeometry(0.8, 0);
    var droneMat = new THREE.MeshStandardMaterial({ color: 0xb6bdc9, emissive: 0x1c2c3c, emissiveIntensity: 0.9, roughness: 0.9, metalness: 0.05, flatShading: true });
    droneMesh = new THREE.InstancedMesh(droneGeo, droneMat, 48);
    droneMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    droneMesh.frustumCulled = false;
    droneMesh.count = 0;
    scene.add(droneMesh);

    var eyeGeo = new THREE.SphereGeometry(0.2, 8, 6);
    eyeMesh = new THREE.InstancedMesh(eyeGeo, new THREE.MeshBasicMaterial({ color: 0xffc45c }), 48);
    eyeMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    eyeMesh.frustumCulled = false;
    eyeMesh.count = 0;
    scene.add(eyeMesh);

    droneRing = new THREE.InstancedMesh(
      new THREE.TorusGeometry(0.98, 0.05, 5, 20),
      new THREE.MeshBasicMaterial({ color: 0xff9a4c }),
      48
    );
    droneRing.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    droneRing.frustumCulled = false;
    droneRing.count = 0;
    scene.add(droneRing);

    // enemy bolts
    boltMesh = new THREE.InstancedMesh(
      new THREE.SphereGeometry(0.18, 6, 5),
      new THREE.MeshBasicMaterial({ color: 0xff7a4d }),
      48
    );
    boltMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    boltMesh.frustumCulled = false;
    boltMesh.count = 0;
    scene.add(boltMesh);

    // tracers
    tracerGeo = new THREE.BoxGeometry(0.035, 0.035, 1);
    for (var i = 0; i < 16; i++) {
      var mat = new THREE.MeshBasicMaterial({
        color: 0x9ffcff, transparent: true, opacity: 0.9,
        blending: THREE.AdditiveBlending, depthWrite: false
      });
      var m = new THREE.Mesh(tracerGeo, mat);
      m.visible = false;
      scene.add(m);
      tracers.push({ mesh: m, life: 0 });
    }

    // shockwaves
    shockGeo = new THREE.RingGeometry(0.5, 0.72, 28);
    for (var s = 0; s < 8; s++) {
      var sm = new THREE.Mesh(shockGeo, new THREE.MeshBasicMaterial({
        color: 0x9ffcff, transparent: true, opacity: 0.8, side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending, depthWrite: false
      }));
      sm.rotation.x = -Math.PI / 2;
      sm.visible = false;
      scene.add(sm);
      shocks.push({ mesh: sm, life: 0, max: 0.4 });
    }

    // pickups
    healGeo = new THREE.OctahedronGeometry(0.36, 0);
    rapidGeo = new THREE.TetrahedronGeometry(0.42, 0);
    healMat = new THREE.MeshStandardMaterial({ color: 0x1d5c3c, emissive: 0x46ff9a, emissiveIntensity: 1.2, flatShading: true });
    rapidMat = new THREE.MeshStandardMaterial({ color: 0x6b4310, emissive: 0xffb054, emissiveIntensity: 1.2, flatShading: true });

    // spark and shard particle pool (one Points draw call)
    pPos = new Float32Array(PART_N * 3);
    pCol = new Float32Array(PART_N * 3);
    pVel = new Float32Array(PART_N * 3);
    pLife = new Float32Array(PART_N);
    pMax = new Float32Array(PART_N);
    pBase = [];
    for (var pi = 0; pi < PART_N; pi++) { pPos[pi * 3 + 1] = -999; pBase.push(new THREE.Color(0x9ffcff)); }
    pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
    pGeo.setAttribute('color', new THREE.BufferAttribute(pCol, 3));
    var sparkTex = canvasTex(32, 32, function (g) {
      var rg = g.createRadialGradient(16, 16, 1, 16, 16, 15);
      rg.addColorStop(0, 'rgba(255,255,255,1)'); rg.addColorStop(0.4, 'rgba(255,255,255,0.7)'); rg.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = rg; g.fillRect(0, 0, 32, 32);
    });
    sparks = new THREE.Points(pGeo, new THREE.PointsMaterial({
      map: sparkTex, size: 0.24, vertexColors: true, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true, fog: false
    }));
    sparks.frustumCulled = false;
    sparks.name = 'sparks';
    scene.add(sparks);
  }

  function buildBrute() {
    var g = new THREE.Group();
    bruteFallback = new THREE.Group();
    g.add(bruteFallback);
    var body = new THREE.Mesh(
      new THREE.IcosahedronGeometry(1.9, 1),
      new THREE.MeshStandardMaterial({ color: 0x94919e, emissive: 0x241c28, emissiveIntensity: 0.7, roughness: 0.92, flatShading: true })
    );
    body.position.y = 2.7;
    bruteFallback.add(body);
    brute.core = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.55, 0),
      new THREE.MeshBasicMaterial({ color: 0xff7a3d })
    );
    brute.core.position.set(0, 2.7, 1.55);
    bruteFallback.add(brute.core);
    var eyeMat = new THREE.MeshBasicMaterial({ color: 0xffb054 });
    for (var s = -1; s <= 1; s += 2) {
      var e = new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 6), eyeMat);
      e.position.set(0.62 * s, 3.15, 1.52);
      bruteFallback.add(e);
      var spike = new THREE.Mesh(
        new THREE.ConeGeometry(0.34, 1.1, 5),
        new THREE.MeshStandardMaterial({ color: 0x767280, emissive: 0x1c1620, emissiveIntensity: 0.5, roughness: 0.95, flatShading: true })
      );
      spike.position.set(1.45 * s, 3.9, 0);
      spike.rotation.z = -0.6 * s;
      bruteFallback.add(spike);
    }
    brute.coreMats = [brute.core.material];
    g.visible = false;
    scene.add(g);
    brute.group = g;
  }

  // ---------------------------------------------------------------- run state
  function saveBest() {
    if (score > best) {
      best = score;
      try { localStorage.setItem(BEST_KEY, String(best)); } catch (e) {}
    }
    menuBest.textContent = String(best);
    bestLabel.textContent = 'BEST ' + best;
  }

  function resetRun() {
    score = 0;
    wave = 0;
    waveActive = false;
    waveT = 0;
    spawnQueue = [];
    nextWaveTimer = 1.3;
    victoryTimer = 0;
    playerHp = 100;
    lastHurt = -99;
    invuln = 0;
    rapid = 0;
    ammo = MAG;
    reloading = 0;
    fireCd = 0;
    firing = false;
    dashT = 0;
    dashCd = 0;
    shake = 0;
    beaconHp = 100;
    playerPos.set(0, EYE, 9);
    yaw = 0;
    pitch = -0.04;
    keys = Object.create(null);
    moveX = moveY = 0;
    combo = 0;
    comboT = 0;
    dawnT = 0;
    introOn = false;
    introT = 0;
    for (var di = 0; di < drones.length; di++) if (drones[di].obj) scene.remove(drones[di].obj);
    drones = [];
    bolts = [];
    tracers.forEach(function (t) { t.life = 0; t.mesh.visible = false; });
    shocks.forEach(function (s) { s.life = 0; s.mesh.visible = false; });
    pickups.forEach(function (p) { scene.remove(p.mesh); });
    pickups = [];
    clearSparks();
    brute.alive = false;
    brute.hp = 0;
    brute.group.visible = false;
    brute.actT = 0;
    brute.phase = 0;
    bruteClip = '';
    if (brutePlayer) brutePlayer.play('Idle', { restart: true });
    bossWrap.classList.add('hidden');
    dmgsEl.innerHTML = '';
    beaconBarEl.classList.remove('low');
    if (lowHpEl) lowHpEl.classList.remove('on');
    if (comboWrap) comboWrap.classList.remove('on');
    if (stickKnob) stickKnob.style.transform = '';
    if (stickBase) stickBase.classList.remove('on');
    if (droneMesh) syncDrones();
    if (boltMesh) syncBolts();
    setWeaponClip('Idle');
    updateHud();
  }

  function showPlayingUi() {
    hudEl.classList.remove('hidden');
    touchEl.classList.toggle('hidden', !isTouch);
    hintEl.textContent = isTouch ? 'Drag to look · Hold FIRE to shoot' : 'Click the arena to aim · Esc pauses';
    hintEl.classList.remove('gone');
    hintEl.style.opacity = '';
    setTimeout(function () { hintEl.classList.add('gone'); }, 6000);
    if (!isTouch) requestLock();
  }

  function startGame(withIntro) {
    Sfx.init();
    resetRun();
    menuEl.classList.add('hidden');
    pauseEl.classList.add('hidden');
    overEl.classList.add('hidden');
    winEl.classList.add('hidden');
    introEl.classList.add('hidden');
    if (withIntro) {
      /* cinematic fly-in from above the wall down to the player's eyes */
      state = 'intro';
      introOn = true;
      introT = 0;
      hudEl.classList.add('hidden');
      touchEl.classList.add('hidden');
      introEl.classList.remove('hidden');
      Sfx.intro();
      updateHud();
      return;
    }
    state = 'playing';
    showPlayingUi();
    banner('WAVE 1', 'HOLD THE BEACON');
    updateHud();
  }

  function endIntro() {
    if (state !== 'intro') return;
    state = 'playing';
    introOn = false;
    introEl.classList.add('hidden');
    showPlayingUi();
    banner('WAVE 1', 'HOLD THE BEACON');
    Sfx.wave();
    updateHud();
  }

  function pauseGame() {
    if (state !== 'playing') return;
    state = 'paused';
    firing = false;
    if (document.pointerLockElement) { try { document.exitPointerLock(); } catch (e) {} }
    pauseEl.classList.remove('hidden');
    touchEl.classList.add('hidden');
  }

  function resumeGame() {
    if (state !== 'paused') return;
    state = 'playing';
    pauseEl.classList.add('hidden');
    touchEl.classList.toggle('hidden', !isTouch);
    if (!isTouch) requestLock();
  }

  function endRun(reason) {
    if (state !== 'playing') return;
    state = 'over';
    firing = false;
    if (document.pointerLockElement) { try { document.exitPointerLock(); } catch (e) {} }
    overWhy.textContent = reason;
    overScore.textContent = String(score);
    overWave.textContent = String(Math.max(1, wave));
    saveBest();
    overBest.textContent = String(best);
    overEl.classList.remove('hidden');
    touchEl.classList.add('hidden');
    Sfx.over();
  }

  function winRun() {
    if (state !== 'playing') return;
    state = 'win';
    firing = false;
    if (document.pointerLockElement) { try { document.exitPointerLock(); } catch (e) {} }
    winScore.textContent = String(score);
    saveBest();
    winBest.textContent = String(best);
    winEl.classList.remove('hidden');
    touchEl.classList.add('hidden');
    Sfx.win();
  }

  function requestLock() {
    if (isTouch) return;
    try {
      var p = canvas.requestPointerLock();
      if (p && p.catch) p.catch(function () {});
    } catch (e) {}
  }

  // ---------------------------------------------------------------- waves
  function banner(title, sub) {
    bannerEl.innerHTML = '<b>' + title + '</b>' + (sub ? '<i>' + sub + '</i>' : '');
    bannerEl.classList.add('show');
    clearTimeout(banner._t);
    banner._t = setTimeout(function () { bannerEl.classList.remove('show'); }, 1900);
  }

  function startWave(n) {
    wave = n;
    waveActive = true;
    waveT = 0;
    leaked = 0;
    spawnQueue = [];
    var plan = WAVES[n - 1] || WAVES[WAVES.length - 1];
    for (var i = 0; i < plan.drones; i++) spawnQueue.push({ t: 0.7 + i * plan.gap, brute: false });
    if (plan.brute) spawnQueue.push({ t: 1.6, brute: true });
    banner('WAVE ' + n, plan.brute ? 'THE BRUTE WAKES' : (n === 1 ? 'HOLD THE BEACON' : 'THEY COME FASTER'));
    Sfx.wave();
  }

  function spawnDrone() {
    if (drones.length >= 40) return;
    var a = Math.random() * Math.PI * 2;
    var r = rand(19.5, 24);
    var y = rand(2.2, 5.6);
    burst(Math.cos(a) * r, y, Math.sin(a) * r, 7, 0xffa050, 2.4, 0.4);
    var d = {
      pos: new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r),
      vel: new THREE.Vector3(),
      hp: 36,
      maxHp: 36,
      phase: Math.random() * 6.28,
      baseY: y,
      shootCd: rand(2.0, 4.5),
      flash: 0,
      alive: true,
      obj: null,
      player: null,
      actT: 0
    };
    drones.push(d);
    ensureDroneObj(d);
  }

  function ensureDroneObj(d) {
    if (d.obj || !forgeModels.drone) return;
    var inst = forgeInstance('drone', true);
    if (!inst) return;
    d.obj = inst.group;
    d.player = inst.player;
    d.actT = 0;
    d.obj.position.copy(d.pos);
    droneFace(d);
    scene.add(d.obj);
    if (d.player) d.player.play('Idle', { timeScale: 0.85 + (d.phase % 1) * 0.35 });
  }

  function droneFace(d) {
    /* drone.glb faces -Z; bank into the sideways drift */
    if (d.obj) {
      var yawTo = Math.atan2(-(playerPos.x - d.pos.x), -(playerPos.z - d.pos.z));
      var vx = d.vel ? d.vel.x : 0, vz = d.vel ? d.vel.z : 0;
      var side = vx * Math.cos(yawTo) - vz * Math.sin(yawTo);
      d.obj.rotation.set(Math.sin(elapsed * 1.7 + d.phase) * 0.05, yawTo, clamp(-side * 0.09, -0.4, 0.4));
    }
  }

  function spawnBrute() {
    brute.alive = true;
    brute.enraged = false;
    brute.hp = brute.maxHp;
    brute.shootCd = 2.4;
    brute.slamCd = 4;
    brute.phase = Math.random() * 6.28;
    var a = Math.random() * Math.PI * 2;
    brute.group.position.set(Math.cos(a) * 19, 0, Math.sin(a) * 19);
    brute.pos.set(brute.group.position.x, 2.7, brute.group.position.z);
    brute.group.visible = true;
    brute.actT = 0;
    bruteClip = '';
    if (brutePlayer) { brutePlayer.play('Idle', { restart: true }); bruteClip = 'Idle'; }
    banner('STONE BRUTE', 'BREAK IT');
    bossWrap.classList.remove('hidden');
    Sfx.alarm();
  }

  function clearWave() {
    waveActive = false;
    var bonus = Math.max(70, 250 + wave * 120 - leaked * 60);
    score += bonus;
    beaconHp = Math.min(100, beaconHp + (leaked ? 7 : 15));
    spawnPickup();
    if (wave >= WAVES.length) {
      victoryTimer = 3.0;
      banner('THE WATCH HOLDS', 'DAWN IS CLOSE');
    } else {
      nextWaveTimer = 3.3;
      banner(leaked ? 'WAVE HELD' : 'WAVE CLEAR', (leaked ? leaked + ' LEAKED · ' : '') + '+' + bonus);
    }
    saveBest();
    Sfx.clear();
  }

  function updateWaves(dt) {
    if (victoryTimer > 0) {
      victoryTimer -= dt;
      if (victoryTimer <= 0) { winRun(); }
      return;
    }
    if (!waveActive) {
      if (nextWaveTimer > 0) {
        nextWaveTimer -= dt;
        if (nextWaveTimer <= 0) startWave(wave + 1);
      }
      return;
    }
    waveT += dt;
    while (spawnQueue.length && spawnQueue[0].t <= waveT) {
      var s = spawnQueue.shift();
      if (s.brute) spawnBrute(); else spawnDrone();
    }
    if (!spawnQueue.length && !drones.length && !brute.alive) clearWave();
  }

  // ---------------------------------------------------------------- effects
  function addTracer(from, to, color) {
    var tr = null;
    for (var i = 0; i < tracers.length; i++) if (tracers[i].life <= 0) { tr = tracers[i]; break; }
    if (!tr) tr = tracers[0];
    var len = from.distanceTo(to);
    tr.mesh.position.copy(from).add(to).multiplyScalar(0.5);
    tr.mesh.lookAt(to);
    tr.mesh.scale.set(1, 1, Math.max(0.05, len));
    tr.mesh.material.color.setHex(color || 0x9ffcff);
    tr.mesh.material.opacity = 0.95;
    tr.mesh.visible = true;
    tr.life = 0.085;
  }

  function spawnShock(pos, scale, color) {
    var s = shocks[0];
    for (var i = 0; i < shocks.length; i++) if (shocks[i].life <= 0) { s = shocks[i]; break; }
    s.mesh.position.copy(pos);
    s.mesh.position.y = Math.max(0.06, pos.y);
    s.mesh.scale.setScalar(1);
    s.mesh.material.color.setHex(color || 0x9ffcff);
    s.mesh.material.opacity = 0.85;
    s.mesh.visible = true;
    s.life = 0.38;
    s.max = 0.38;
    s.scale = scale || 5;
  }

  function burst(x, y, z, count, color, power, up) {
    if (!pGeo) return;
    var col = new THREE.Color(color);
    var made = 0;
    for (var i = 0; i < PART_N && made < count; i++) {
      if (pLife[i] > 0) continue;
      pLife[i] = 0.3 + Math.random() * 0.45;
      pMax[i] = pLife[i];
      pPos[i * 3] = x + (Math.random() - 0.5) * 0.4;
      pPos[i * 3 + 1] = y + (Math.random() - 0.5) * 0.4;
      pPos[i * 3 + 2] = z + (Math.random() - 0.5) * 0.4;
      var sp = power * (0.35 + Math.random() * 0.8);
      var a = Math.random() * Math.PI * 2, e = (Math.random() - 0.25) * 1.2;
      pVel[i * 3] = Math.cos(a) * sp;
      pVel[i * 3 + 1] = (up === undefined ? 0.4 : up) * sp + e;
      pVel[i * 3 + 2] = Math.sin(a) * sp;
      pCol[i * 3] = col.r; pCol[i * 3 + 1] = col.g; pCol[i * 3 + 2] = col.b;
      pBase[i].copy(col);
      made++;
    }
    if (pGeo) pGeo.attributes.color.needsUpdate = true;
  }
  function clearSparks() {
    if (!pLife) return;
    for (var i = 0; i < PART_N; i++) { pLife[i] = 0; pPos[i * 3 + 1] = -999; }
    if (pGeo) pGeo.attributes.position.needsUpdate = true;
  }
  function updateSparks(dt) {
    if (!pGeo) return;
    var any = false;
    for (var i = 0; i < PART_N; i++) {
      if (pLife[i] <= 0) continue;
      any = true;
      pLife[i] -= dt;
      if (pLife[i] <= 0) { pPos[i * 3 + 1] = -999; continue; }
      pVel[i * 3 + 1] -= 7.5 * dt;
      pPos[i * 3] += pVel[i * 3] * dt;
      pPos[i * 3 + 1] += pVel[i * 3 + 1] * dt;
      pPos[i * 3 + 2] += pVel[i * 3 + 2] * dt;
      if (pPos[i * 3 + 1] < 0.05) { pPos[i * 3 + 1] = 0.05; pVel[i * 3 + 1] *= -0.35; pVel[i * 3] *= 0.6; pVel[i * 3 + 2] *= 0.6; }
      var f = pLife[i] / pMax[i];
      pCol[i * 3] = pBase[i].r * f; pCol[i * 3 + 1] = pBase[i].g * f; pCol[i * 3 + 2] = pBase[i].b * f;
    }
    if (any) {
      pGeo.attributes.position.needsUpdate = true;
      pGeo.attributes.color.needsUpdate = true;
    }
  }

  function damageNumber(pos, val, cls) {
    camera.updateMatrixWorld(true);
    var v = pos.clone().project(camera);
    if (v.z > 1 || v.z < -1) return;
    var el = document.createElement('div');
    el.className = 'dmg' + (cls ? ' ' + cls : '');
    el.textContent = val;
    el.style.left = ((v.x * 0.5 + 0.5) * window.innerWidth) + 'px';
    el.style.top = ((-v.y * 0.5 + 0.5) * window.innerHeight) + 'px';
    dmgsEl.appendChild(el);
    // force a frame so the transition runs
    requestAnimationFrame(function () {
      el.style.transform = 'translate(-50%, -190%)';
      el.style.opacity = '0';
    });
    setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 650);
  }

  function hitmarker() {
    hitmarkerEl.classList.add('show');
    clearTimeout(hitmarker._t);
    hitmarker._t = setTimeout(function () { hitmarkerEl.classList.remove('show'); }, 90);
  }

  function screenFlash() {
    flashEl.classList.add('on');
    setTimeout(function () { flashEl.classList.remove('on'); }, 110);
  }

  function spawnPickup() {
    var type = Math.random() < 0.62 ? 'heal' : 'rapid';
    var a = Math.random() * Math.PI * 2, r = rand(3.2, 6.5);
    var mesh, player = null;
    var inst = forgeModels[type] ? forgeInstance(type, true) : null;
    if (inst) {
      mesh = inst.group;
      player = inst.player;
      mesh.scale.setScalar(1.12);
      if (player) player.play('Idle');
    } else {
      mesh = new THREE.Mesh(type === 'heal' ? healGeo : rapidGeo, type === 'heal' ? healMat : rapidMat);
    }
    mesh.position.set(Math.cos(a) * r, 1.1, Math.sin(a) * r);
    scene.add(mesh);
    pickups.push({ mesh: mesh, type: type, phase: Math.random() * 6.28, player: player });
  }

  // ---------------------------------------------------------------- combat
  function raySphere(o, d, c, r) {
    var ox = o.x - c.x, oy = o.y - c.y, oz = o.z - c.z;
    var b = ox * d.x + oy * d.y + oz * d.z;
    var cc = ox * ox + oy * oy + oz * oz - r * r;
    var h = b * b - cc;
    if (h < 0) return -1;
    var t = -b - Math.sqrt(h);
    return t > 0 ? t : -1;
  }

  function rayWall(o, d) {
    var R = 25.9;
    var a = d.x * d.x + d.z * d.z;
    if (a > 0.00001) {
      var b = 2 * (o.x * d.x + o.z * d.z);
      var c = o.x * o.x + o.z * o.z - R * R;
      var disc = b * b - 4 * a * c;
      if (disc > 0) {
        var t = (-b + Math.sqrt(disc)) / (2 * a);
        if (t > 0) return t;
      }
    }
    return 80;
  }

  function startReload() {
    if (state !== 'playing' || reloading > 0 || ammo >= MAG) return;
    reloading = RELOAD_TIME;
    Sfx.reload();
    setWeaponClip('Reload', true, RELOAD_TIME);
  }

  function fireShot() {
    if (state !== 'playing') return;
    if (reloading > 0) return;
    if (ammo <= 0) { startReload(); return; }
    ammo--;
    fireCd = rapid > 0 ? 0.095 : 0.175;
    Sfx.shoot();
    weaponKick = Math.min(1, weaponKick + 0.7);
    muzzleFlash = 1;
    setWeaponClip('Fire', true, 0.22);
    pitch = clamp(pitch + 0.0025, -1.25, 1.25);

    var origin = camera.position.clone();
    var dir = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion);
    var right = new THREE.Vector3(1, 0, 0).applyQuaternion(camera.quaternion);
    var up = new THREE.Vector3(0, 1, 0).applyQuaternion(camera.quaternion);
    dir.addScaledVector(right, (Math.random() - 0.5) * 0.012);
    dir.addScaledVector(up, (Math.random() - 0.5) * 0.012);
    dir.normalize();

    var bestT = 70, target = null, isBrute = false;
    for (var i = 0; i < drones.length; i++) {
      var d = drones[i];
      if (!d.alive) continue;
      var t = raySphere(origin, dir, d.pos, 1.0);
      if (t > 0 && t < bestT) { bestT = t; target = d; isBrute = false; }
    }
    if (brute.alive) {
      var tb = raySphere(origin, dir, brute.pos, 2.5);
      if (tb > 0 && tb < bestT) { bestT = tb; target = brute; isBrute = true; }
    }
    var wallT = rayWall(origin, dir);
    if (wallT < bestT) { bestT = wallT; target = null; isBrute = false; }
    if (dir.y < -0.01) {
      var floorT = (0.08 - origin.y) / dir.y;
      if (floorT > 0 && floorT < bestT) { bestT = floorT; target = null; }
    }

    var end = origin.clone().addScaledVector(dir, bestT);
    var muzzlePos = origin.clone().addScaledVector(dir, 0.42).addScaledVector(right, 0.2).addScaledVector(up, -0.13);
    addTracer(muzzlePos, end, 0x9ffcff);
    if (muzzle) muzzle.material.rotation = Math.random() * Math.PI * 2;
    shake = Math.min(1, shake + 0.05);

    if (target) {
      hitmarker();
      Sfx.hit();
      var dmg = 14;
      damageNumber(end, dmg, '');
      burst(end.x, end.y, end.z, 6, isBrute ? 0xffa040 : 0xffc45c, 3.6, 0.45);
      if (isBrute) damageBrute(dmg);
      else damageDrone(target, dmg);
    } else {
      burst(end.x, end.y, end.z, 4, 0x9fe8ff, 2.2, 0.35);
    }
  }

  function damageDrone(d, n) {
    if (!d.alive) return;
    d.hp -= n;
    d.flash = 1;
    burst(d.pos.x, d.pos.y, d.pos.z, 4, 0xffc45c, 2.8, 0.4);
    if (d.hp <= 0) killDrone(d, true);
  }

  function killDrone(d, scored) {
    if (!d.alive) return;
    d.alive = false;
    if (d.obj) { scene.remove(d.obj); d.obj = null; d.player = null; }
    spawnShock(d.pos.clone(), 4.8, 0xffb050);
    burst(d.pos.x, d.pos.y, d.pos.z, 14, 0xffb050, 4.8, 0.5);
    burst(d.pos.x, d.pos.y, d.pos.z, 6, 0x9fe8ff, 3.2, 0.6);
    Sfx.kill();
    if (scored) {
      combo = Math.min(12, combo + 1);
      comboT = 3.2;
      var mult = 1 + Math.min(4, Math.floor(combo / 2)) * 0.5;
      score += Math.round(120 * mult);
      if (comboWrap) {
        comboEl.textContent = 'x' + mult;
        comboWrap.classList.toggle('on', mult > 1);
      }
      damageNumber(d.pos.clone(), '+' + Math.round(120 * mult), combo >= 4 ? 'crit' : '');
      saveBest();
    }
  }

  function damageBrute(n) {
    if (!brute.alive) return;
    brute.hp -= n;
    burst(brute.pos.x + rand(-0.9, 0.9), brute.pos.y + rand(-0.7, 0.9), brute.pos.z + rand(-0.9, 0.9), 5, 0xffa040, 3.4, 0.5);
    var frac = brute.hp / brute.maxHp;
    if (!brute.enraged && frac <= 0.45 && brute.hp > 0) {
      brute.enraged = true;
      brute.shootCd = 0.8;
      shake = Math.min(1, shake + 0.55);
      banner('BRUTE ENRAGED', 'ITS CORE IS CRACKING');
      spawnShock(brute.pos.clone(), 11, 0xff5a2a);
      burst(brute.pos.x, brute.pos.y, brute.pos.z, 26, 0xff6a2a, 6, 0.6);
      Sfx.alarm();
    }
    if (brute.hp <= 0) {
      brute.alive = false;
      brute.hp = 0;
      brute.group.visible = false;
      bossWrap.classList.add('hidden');
      score += 2600;
      spawnShock(new THREE.Vector3(brute.pos.x, 0.12, brute.pos.z), 15, 0xffb054);
      spawnShock(new THREE.Vector3(brute.pos.x, 0.1, brute.pos.z), 9, 0x9ffcff);
      burst(brute.pos.x, brute.pos.y, brute.pos.z, 52, 0xffb050, 8.5, 0.7);
      burst(brute.pos.x, brute.pos.y, brute.pos.z, 26, 0x9fe8ff, 6.2, 0.8);
      screenFlash();
      shake = Math.min(1, shake + 1);
      Sfx.slam();
      Sfx.kill();
      saveBest();
      banner('BRUTE DOWN', 'CLEAR THE REST');
    }
  }

  function hurtPlayer(n) {
    if (state !== 'playing' || invuln > 0) return;
    playerHp -= n;
    invuln = 0.7;
    lastHurt = elapsed;
    shake = Math.min(1, shake + 0.55);
    screenFlash();
    Sfx.hurt();
    burst(playerPos.x, playerPos.y - 0.3, playerPos.z, 8, 0xff4d5e, 3.2, 0.4);
    if (playerHp <= 0) {
      playerHp = 0;
      endRun('You fell. The watch is lost.');
    }
  }

  function hurtBeacon(n) {
    if (state !== 'playing') return;
    beaconHp -= n;
    shake = Math.min(1, shake + 0.45);
    Sfx.alarm();
    spawnShock(new THREE.Vector3(0, 0.1, 0), 8, 0xff7a4d);
    burst(rand(-1.4, 1.4), 2.8, rand(-1.4, 1.4), 8, 0x9fe8ff, 4.2, 0.6);
    if (beaconHp <= 0) {
      beaconHp = 0;
      endRun('The beacon has fallen.');
    }
  }

  function enemyBolt(from, targetPos, dmg) {
    var dir = new THREE.Vector3().subVectors(targetPos, from);
    if (dir.lengthSq() < 0.001) return;
    dir.normalize();
    bolts.push({
      pos: from.clone(),
      vel: dir.multiplyScalar(10.5),
      dmg: dmg,
      life: 4.2
    });
  }

  function dash() {
    if (state !== 'playing' || dashCd > 0) return;
    dashCd = DASH_COOL;
    dashT = 0.16;
    invuln = Math.max(invuln, 0.24);
    Sfx.dash();
    burst(playerPos.x, 0.3, playerPos.z, 10, 0x6fe8ff, 2.8, 0.25);
    spawnShock(new THREE.Vector3(playerPos.x, 0.08, playerPos.z), 2.6, 0x6fe8ff);
  }

  // ---------------------------------------------------------------- updates
  function updatePlayer(dt) {
    var forward = 0, side = 0;
    if (isTouch) {
      forward = -moveY;
      side = moveX;
    } else {
      forward = (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0);
      side = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0);
    }
    var len = Math.hypot(side, forward);
    if (len > 1) { side /= len; forward /= len; }

    var fwdX = -Math.sin(yaw), fwdZ = -Math.cos(yaw);
    var rightX = Math.cos(yaw), rightZ = -Math.sin(yaw);
    var speed = dashT > 0 ? 21 : 7.3;
    var vx = (fwdX * forward + rightX * side) * speed;
    var vz = (fwdZ * forward + rightZ * side) * speed;

    playerPos.x += vx * dt;
    playerPos.z += vz * dt;

    // keep the player inside the ring and out of the beacon
    var r = Math.hypot(playerPos.x, playerPos.z);
    if (r > 22.4) { playerPos.x *= 22.4 / r; playerPos.z *= 22.4 / r; }
    else if (r < 2.9) {
      if (r < 0.01) { playerPos.x = 0; playerPos.z = 2.9; }
      else { playerPos.x *= 2.9 / r; playerPos.z *= 2.9 / r; }
    }

    if (Math.abs(vx) + Math.abs(vz) > 0.5) walkPhase += dt * 9;
    if (dashT > 0) dashT -= dt;
    if (invuln > 0) invuln -= dt;
    if (shake > 0) shake = Math.max(0, shake - dt * 2.6);

    var bob = Math.sin(walkPhase) * 0.035 * (dashT > 0 ? 0 : 1);
    var sx = (Math.random() - 0.5) * shake * 0.34;
    var sy = (Math.random() - 0.5) * shake * 0.26;
    var sz = (Math.random() - 0.5) * shake * 0.34;
    camera.position.set(playerPos.x + sx, playerPos.y + bob + sy, playerPos.z + sz);
    camera.rotation.set(pitch, yaw, 0);

    var targetFov = dashT > 0 ? 83 : 74;
    if (Math.abs(camera.fov - targetFov) > 0.05) {
      camera.fov += (targetFov - camera.fov) * Math.min(1, dt * 10);
      camera.updateProjectionMatrix();
    }
  }

  function updateDrones(dt) {
    for (var i = 0; i < drones.length; i++) {
      var d = drones[i];
      if (!d.alive) continue;
      if (!d.obj) ensureDroneObj(d);
      if (d.flash > 0) d.flash = Math.max(0, d.flash - dt * 6);

      var dx = -d.pos.x, dz = -d.pos.z;
      var dist = Math.hypot(dx, dz);
      if (dist < 2.9) {
        hurtBeacon(9);
        leaked++;
        spawnShock(new THREE.Vector3(d.pos.x, 0.08, d.pos.z), 3.4, 0xff7a4d);
        killDrone(d, false);
        continue;
      }
      var nx = dx / (dist || 1), nz = dz / (dist || 1);
      var tang = Math.sin(elapsed * 0.8 + d.phase) * 0.65;
      var wantX = nx * 2.7 - nz * tang;
      var wantZ = nz * 2.7 + nx * tang;
      d.vel.x += (wantX - d.vel.x) * Math.min(1, dt * 1.7);
      d.vel.z += (wantZ - d.vel.z) * Math.min(1, dt * 1.7);
      d.pos.x += d.vel.x * dt;
      d.pos.z += d.vel.z * dt;
      d.pos.y = d.baseY + Math.sin(elapsed * 2.1 + d.phase) * 0.42;

      var rr = Math.hypot(d.pos.x, d.pos.z);
      if (rr > 25.4) { d.pos.x *= 25.4 / rr; d.pos.z *= 25.4 / rr; }

      if (d.obj) {
        d.obj.position.copy(d.pos);
        droneFace(d);
        d.obj.scale.setScalar(1 + d.flash * 0.16);
        if (d.player) {
          d.player.update(dt);
          if (d.actT > 0) {
            d.actT -= dt;
            if (d.actT <= 0 && d.player.current() === 'Attack') d.player.play('Idle');
          }
        }
      }

      d.shootCd -= dt;
      if (d.shootCd <= 0 && d.pos.distanceTo(playerPos) < 25) {
        var aim = playerPos.clone();
        aim.y += 0.2;
        aim.x += rand(-0.4, 0.4);
        aim.z += rand(-0.4, 0.4);
        enemyBolt(d.pos, aim, 7);
        burst(d.pos.x, d.pos.y, d.pos.z, 5, 0xff8a4d, 2.4, 0.3);
        if (d.player) { d.player.play('Attack', { loop: false, clampWhenFinished: true, restart: true }); d.actT = 0.9; }
        d.shootCd = rand(2.8, 4.8);
      }
    }
    drones = drones.filter(function (x) { return x.alive; });
    syncDrones();
  }

  function syncDrones() {
    var n = 0;
    for (var i = 0; i < drones.length; i++) {
      var d = drones[i];
      dummy.position.copy(d.pos);
      dummy.rotation.set(d.phase + elapsed * 0.7, d.phase * 2 + elapsed * 1.1, 0);
      dummy.scale.setScalar(1 + d.flash * 0.22);
      dummy.updateMatrix();
      droneMesh.setMatrixAt(n, dummy.matrix);

      tmpV.copy(playerPos).sub(d.pos);
      tmpV.y = 0;
      if (tmpV.lengthSq() < 0.001) tmpV.set(0, 0, 1);
      tmpV.normalize();
      dummy.position.copy(d.pos).addScaledVector(tmpV, 0.64);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.setScalar(0.9 + d.flash * 0.5);
      dummy.updateMatrix();
      eyeMesh.setMatrixAt(n, dummy.matrix);

      dummy.position.copy(d.pos);
      dummy.rotation.set(Math.PI / 2 + Math.sin(elapsed * 1.3 + d.phase) * 0.35, elapsed * 1.6 + d.phase, 0);
      dummy.scale.setScalar(1 + d.flash * 0.2);
      dummy.updateMatrix();
      droneRing.setMatrixAt(n, dummy.matrix);
      n++;
    }
    droneMesh.count = n;
    eyeMesh.count = n;
    droneRing.count = n;
    droneMesh.instanceMatrix.needsUpdate = true;
    eyeMesh.instanceMatrix.needsUpdate = true;
    droneRing.instanceMatrix.needsUpdate = true;
  }

  function updateBrute(dt) {
    if (!brute.alive) return;
    var g = brute.group;
    var bx = g.position.x, bz = g.position.z;
    var dist = Math.hypot(bx, bz);
    var speed = brute.enraged ? 2.15 : 1.55;
    if (dist > 8) {
      g.position.x -= (bx / dist) * speed * dt;
      g.position.z -= (bz / dist) * speed * dt;
    }
    g.position.y = Math.sin(elapsed * 1.3 + brute.phase) * 0.18;
    g.rotation.y = Math.atan2(playerPos.x - g.position.x, playerPos.z - g.position.z);
    g.rotation.z = Math.sin(elapsed * 0.9) * 0.04;
    brute.pos.set(g.position.x, 2.7 + g.position.y, g.position.z);

    if (brutePlayer) {
      brutePlayer.update(dt);
      if (brute.actT > 0) {
        brute.actT -= dt;
        if (brute.actT <= 0) bruteClip = '';
      }
      if (brute.actT <= 0) {
        var wantClip = dist > 8 ? 'Walk' : 'Idle';
        if (bruteClip !== wantClip) { brutePlayer.play(wantClip, { fade: 0.2 }); bruteClip = wantClip; }
      }
    }
    /* Baked coreGlow uses vertex colours, so pulse with a neutral brightness scale. */
    var coreRate = brute.enraged ? 10 : 5;
    var coreK = 0.78 + Math.sin(elapsed * coreRate) * (brute.enraged ? 0.3 : 0.22);
    for (var ci = 0; ci < bruteCoreMats.length; ci++) bruteCoreMats[ci].color.setRGB(coreK * (brute.enraged ? 1.08 : 1), coreK, coreK * (brute.enraged ? 0.86 : 1));

    brute.shootCd -= dt;
    if (brute.shootCd <= 0) {
      var base = new THREE.Vector3().subVectors(playerPos, brute.pos).normalize();
      var nBolts = brute.enraged ? 2 : 1;
      for (var k = -nBolts; k <= nBolts; k++) {
        var d = base.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), k * 0.16);
        var from = brute.pos.clone().addScaledVector(d, 1.6);
        bolts.push({ pos: from, vel: d.multiplyScalar(brute.enraged ? 11.5 : 9.5), dmg: 10, life: 4.5 });
      }
      brute.shootCd = brute.enraged ? rand(1.3, 2.0) : rand(2.3, 3.4);
      Sfx.alarm();
    }

    brute.slamCd -= dt;
    if (brute.slamCd <= 0 && dist < 11) {
      brute.slamCd = brute.enraged ? 3.4 : 5.2;
      if (brutePlayer) { brutePlayer.play('Slam', { loop: false, clampWhenFinished: true, restart: true }); bruteClip = 'Slam'; brute.actT = 1.1; }
      spawnShock(new THREE.Vector3(g.position.x, 0.1, g.position.z), 13, 0xff7a4d);
      shake = Math.min(1, shake + 0.8);
      Sfx.slam();
      hurtBeacon(13);
      if (Math.hypot(playerPos.x - g.position.x, playerPos.z - g.position.z) < 10) hurtPlayer(16);
    }

    bossFill.style.width = clamp(brute.hp / brute.maxHp, 0, 1) * 100 + '%';
  }

  function updateBolts(dt) {
    for (var i = 0; i < bolts.length; i++) {
      var b = bolts[i];
      b.pos.addScaledVector(b.vel, dt);
      b.life -= dt;
      if (b.pos.distanceToSquared(camera.position) < 0.85) {
        hurtPlayer(b.dmg);
        b.life = 0;
        spawnShock(b.pos.clone(), 1.6, 0xff7a4d);
      }
      if (b.pos.y < 0.06) b.life = 0;
      if (Math.hypot(b.pos.x, b.pos.z) > 26.2) b.life = 0;
    }
    bolts = bolts.filter(function (b) { return b.life > 0; });
    syncBolts();
  }

  function syncBolts() {
    var n = 0;
    for (var i = 0; i < bolts.length; i++) {
      var b = bolts[i];
      dummy.position.copy(b.pos);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      boltMesh.setMatrixAt(n++, dummy.matrix);
    }
    boltMesh.count = n;
    boltMesh.instanceMatrix.needsUpdate = true;
  }

  function updatePickups(dt) {
    for (var i = pickups.length - 1; i >= 0; i--) {
      var p = pickups[i];
      p.phase += dt;
      if (p.player) p.player.update(dt);
      p.mesh.position.y = 1.1 + Math.sin(p.phase * 3) * 0.16;
      p.mesh.rotation.y += dt * 1.7;
      p.mesh.rotation.x += dt * 0.6;
      if (Math.hypot(p.mesh.position.x - playerPos.x, p.mesh.position.z - playerPos.z) < 2.4) {
        if (p.type === 'heal') {
          playerHp = Math.min(100, playerHp + 35);
          damageNumber(playerPos.clone().add(new THREE.Vector3(0, 0.8, 0)), '+35', 'heal');
        } else {
          rapid = 10;
          damageNumber(playerPos.clone().add(new THREE.Vector3(0, 0.8, 0)), 'RAPID', 'heal');
        }
        Sfx.pickup();
        scene.remove(p.mesh);
        pickups.splice(i, 1);
      }
    }
  }

  function updateFx(dt) {
    for (var i = 0; i < tracers.length; i++) {
      var t = tracers[i];
      if (t.life > 0) {
        t.life -= dt;
        t.mesh.material.opacity = Math.max(0, t.life / 0.085) * 0.95;
        if (t.life <= 0) t.mesh.visible = false;
      }
    }
    for (var s = 0; s < shocks.length; s++) {
      var sh = shocks[s];
      if (sh.life > 0) {
        sh.life -= dt;
        var k = 1 - Math.max(0, sh.life) / sh.max;
        sh.mesh.scale.setScalar(1 + k * sh.scale);
        sh.mesh.material.opacity = Math.max(0, 1 - k) * 0.85;
        if (sh.life <= 0) sh.mesh.visible = false;
      }
    }
    if (weaponKick > 0) weaponKick = Math.max(0, weaponKick - dt * 7);
    if (muzzleFlash > 0) muzzleFlash = Math.max(0, muzzleFlash - dt * 14);
    if (weapon) {
      weapon.visible = true;
      var strafe = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0) + (isTouch ? moveX : 0);
      var bobX = Math.sin(walkPhase * 0.5) * 0.007 + strafe * 0.014;
      var bobY = Math.abs(Math.sin(walkPhase)) * 0.008;
      weapon.position.x += ((weaponBaseX + bobX) - weapon.position.x) * Math.min(1, dt * 10);
      weapon.position.z = -0.8 + weaponKick * 0.055;
      weapon.position.y += ((weaponBaseY - bobY) - weapon.position.y) * Math.min(1, dt * 12);
      weapon.rotation.x += ((0.02 + weaponKick * 0.08) - weapon.rotation.x) * Math.min(1, dt * 16);
      weapon.rotation.y += ((-0.05 - strafe * 0.02) - weapon.rotation.y) * Math.min(1, dt * 10);
      weapon.rotation.z += ((-strafe * 0.035) - weapon.rotation.z) * Math.min(1, dt * 10);
      if (weaponPlayer) {
        weaponPlayer.update(dt);
        if (weaponClipT > 0) {
          weaponClipT -= dt;
          if (weaponClipT <= 0) { weaponClipT = 0; weaponPlayer.play('Idle'); weaponClip = 'Idle'; }
        }
      }
    }
    if (muzzle) {
      muzzle.material.opacity = muzzleFlash;
      var ms = 0.72 + muzzleFlash * 0.8;
      muzzle.scale.set(ms, ms, 1);
    }
    if (rapid > 0) rapid = Math.max(0, rapid - dt);
    updateSparks(dt);
    if (comboT > 0) {
      comboT -= dt;
      if (comboT <= 0) { combo = 0; if (comboWrap) comboWrap.classList.remove('on'); }
    }
  }

  function update(dt) {
    fireCd = Math.max(0, fireCd - dt);
    dashCd = Math.max(0, dashCd - dt);
    if (reloading > 0) {
      reloading -= dt;
      if (reloading <= 0) {
        reloading = 0;
        ammo = MAG;
        Sfx.reloadDone();
      }
    }
    if (playerHp < 100 && elapsed - lastHurt > 5) {
      playerHp = Math.min(100, playerHp + 5 * dt);
    }

    updatePlayer(dt);
    if (state !== 'playing') return;

    if (firing && fireCd <= 0) {
      if (reloading > 0) { /* wait */ }
      else if (ammo > 0) fireShot();
      else startReload();
    }

    updateWaves(dt);
    updateDrones(dt);
    if (state !== 'playing') return;
    updateBrute(dt);
    updateBolts(dt);
    updatePickups(dt);
    updateFx(dt);
    updateHud();
  }

  // ---------------------------------------------------------------- hud
  function setText(el, v) { if (el && el.textContent !== v) el.textContent = v; }

  function setW(el, pct) {
    if (!el) return;
    var v = (Math.round(clamp(pct, 0, 100) * 2) / 2) + '%';
    if (el._w === v) return;
    el._w = v;
    el.style.width = v;
  }

  function updateHud() {
    setText(hpTxt, String(Math.max(0, Math.ceil(playerHp))));
    setW(hpFill, playerHp);
    setText(beaconTxt, String(Math.max(0, Math.ceil(beaconHp))));
    setW(beaconFill, beaconHp);
    beaconBarEl.classList.toggle('low', beaconHp < 40);
    setText(scoreEl, String(score));
    setText(ammoEl, String(ammo));
    setText(waveLabel, 'WAVE ' + Math.max(1, wave));
    setW(dashFill, (1 - dashCd / DASH_COOL) * 100);
    if (rapid > 0) {
      rapidTag.classList.remove('hidden');
      setText(rapidTxt, String(Math.ceil(rapid)));
    } else {
      rapidTag.classList.add('hidden');
    }
    if (reloading > 0) {
      reloadBarEl.classList.add('on');
      setW(reloadFill, (1 - reloading / RELOAD_TIME) * 100);
    } else {
      reloadBarEl.classList.remove('on');
    }
    if (brute.alive) {
      bossWrap.classList.remove('hidden');
    } else {
      bossWrap.classList.add('hidden');
    }
    if (lowHpEl) lowHpEl.classList.toggle('on', state === 'playing' && playerHp > 0 && playerHp < 36);
  }

  // ---------------------------------------------------------------- input
  function onKeyDown(e) {
    if (state === 'intro') { endIntro(); return; }
    if (e.code === 'KeyR') { startReload(); return; }
    if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') { dash(); return; }
    if (e.code === 'KeyP' && state === 'playing') { pauseGame(); return; }
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].indexOf(e.code) >= 0) e.preventDefault();
    keys[e.code] = true;
  }

  function onKeyUp(e) {
    keys[e.code] = false;
  }

  document.addEventListener('keydown', onKeyDown);
  document.addEventListener('keyup', onKeyUp);
  document.addEventListener('mousedown', function (e) {
    if (state === 'intro') { endIntro(); return; }
    if (state !== 'playing' || isTouch || e.button !== 0) return;
    if (locked) { firing = true; return; }
    if (lockFallback) {
      firing = true;
      dragLast = { x: e.clientX, y: e.clientY };
      return;
    }
    requestLock();
  });
  document.addEventListener('mouseup', function (e) {
    if (e.button === 0) { firing = false; dragLast = null; }
  });
  document.addEventListener('mousemove', function (e) {
    if (state !== 'playing' || isTouch) return;
    if (locked) {
      // Some browsers send one huge delta when the pointer locks. Cap it.
      var mx = clamp(e.movementX || 0, -110, 110);
      var my = clamp(e.movementY || 0, -110, 110);
      yaw -= mx * 0.0022;
      pitch = clamp(pitch - my * 0.0022, -1.25, 1.25);
    } else if (lockFallback && dragLast) {
      yaw -= (e.clientX - dragLast.x) * 0.005;
      pitch = clamp(pitch - (e.clientY - dragLast.y) * 0.005, -1.25, 1.25);
      dragLast.x = e.clientX;
      dragLast.y = e.clientY;
    }
  });
  var hadLock = false;
  document.addEventListener('pointerlockchange', function () {
    var was = locked;
    locked = document.pointerLockElement === canvas;
    if (locked) { lockFallback = false; hadLock = true; }
    /* Only pause when a lock that was actually held is released, not when a lock request
       fails or bounces (which would otherwise pause right after the intro). */
    if (!locked && was && state === 'playing' && !isTouch) pauseGame();
  });
  canvas.addEventListener('pointerlockerror', function () {
    lockFallback = true;
    hintEl.textContent = 'Drag to aim · Hold click to shoot';
    hintEl.classList.remove('gone');
    hintEl.style.opacity = '';
  });
  canvas.addEventListener('click', function () {
    if (state === 'intro') { endIntro(); return; }
    if (state === 'playing' && !isTouch && !locked) requestLock();
  });
  canvas.addEventListener('pointerdown', function () { if (state === 'intro') endIntro(); });
  canvas.addEventListener('contextmenu', function (e) { e.preventDefault(); });
  window.addEventListener('blur', function () { keys = Object.create(null); firing = false; });
  window.addEventListener('resize', function () {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(renderScale);
    renderer.setSize(window.innerWidth, window.innerHeight, false);
    applyWeaponFit();
  });
  document.addEventListener('visibilitychange', function () {
    if (document.hidden && state === 'playing') pauseGame();
  });

  // touch stick
  var stick = { id: null, ox: 0, oy: 0 };
  function stickStart(e) {
    if (state !== 'playing') return;
    e.preventDefault();
    stick.id = e.pointerId;
    var r = stickZone.getBoundingClientRect();
    stick.ox = e.clientX - r.left;
    stick.oy = e.clientY - r.top;
    stickBase.style.left = stick.ox + 'px';
    stickBase.style.top = stick.oy + 'px';
    stickBase.style.bottom = 'auto';
    stickBase.classList.add('on');
    stickKnob.style.transform = 'translate(0px, 0px)';
    try { stickZone.setPointerCapture(e.pointerId); } catch (err) {}
  }
  function stickMove(e) {
    if (stick.id !== e.pointerId) return;
    e.preventDefault();
    var r = stickZone.getBoundingClientRect();
    var dx = e.clientX - r.left - stick.ox;
    var dy = e.clientY - r.top - stick.oy;
    var len = Math.hypot(dx, dy);
    if (len > 42) { dx = dx / len * 42; dy = dy / len * 42; }
    stickKnob.style.transform = 'translate(' + dx + 'px,' + dy + 'px)';
    moveX = dx / 42;
    moveY = dy / 42;
  }
  function stickEnd(e) {
    if (stick.id !== e.pointerId) return;
    stick.id = null;
    moveX = moveY = 0;
    stickBase.classList.remove('on');
    stickKnob.style.transform = 'translate(0px, 0px)';
  }
  stickZone.addEventListener('pointerdown', stickStart);
  stickZone.addEventListener('pointermove', stickMove);
  stickZone.addEventListener('pointerup', stickEnd);
  stickZone.addEventListener('pointercancel', stickEnd);
  stickZone.addEventListener('lostpointercapture', stickEnd);

  // touch look
  var look = { id: null, x: 0, y: 0 };
  lookZone.addEventListener('pointerdown', function (e) {
    if (state !== 'playing') return;
    e.preventDefault();
    look.id = e.pointerId;
    look.x = e.clientX;
    look.y = e.clientY;
    try { lookZone.setPointerCapture(e.pointerId); } catch (err) {}
  });
  lookZone.addEventListener('pointermove', function (e) {
    if (look.id !== e.pointerId) return;
    e.preventDefault();
    var dx = e.clientX - look.x;
    var dy = e.clientY - look.y;
    look.x = e.clientX;
    look.y = e.clientY;
    yaw -= dx * 0.0042;
    pitch = clamp(pitch - dy * 0.0042, -1.25, 1.25);
  });
  function lookEnd(e) { if (look.id === e.pointerId) look.id = null; }
  lookZone.addEventListener('pointerup', lookEnd);
  lookZone.addEventListener('pointercancel', lookEnd);

  // touch buttons
  var fireBtn = $('btnFire'), reloadBtn = $('btnReload'), dashBtn = $('btnDash');
  fireBtn.addEventListener('pointerdown', function (e) { e.preventDefault(); firePointer = e.pointerId; firing = true; });
  function endFire(e) {
    if (firePointer !== null && e.pointerId !== firePointer) return;
    firePointer = null;
    firing = false;
  }
  fireBtn.addEventListener('pointerup', endFire);
  fireBtn.addEventListener('pointercancel', endFire);
  // If the finger lifts outside the button, stop shooting too.
  document.addEventListener('pointerup', endFire);
  document.addEventListener('pointercancel', endFire);
  reloadBtn.addEventListener('pointerdown', function (e) { e.preventDefault(); startReload(); });
  dashBtn.addEventListener('pointerdown', function (e) { e.preventDefault(); dash(); });

  // screens
  $('startBtn').addEventListener('click', function () { startGame(true); });
  $('resumeBtn').addEventListener('click', function () { resumeGame(); });
  $('pauseRestart').addEventListener('click', function () { startGame(true); });
  $('overRestart').addEventListener('click', function () { startGame(true); });
  $('winRestart').addEventListener('click', function () { startGame(true); });
  menuBest.textContent = String(best);
  bestLabel.textContent = 'BEST ' + best;

  // ---------------------------------------------------------------- ambient
  function updateAmbient(dt) {
    if (crystal) {
      crystal.rotation.y += dt * 0.65;
      crystal.rotation.x = Math.sin(elapsed * 0.7) * 0.08;
      crystal.scale.setScalar(1 + Math.sin(elapsed * 2.2) * 0.04);
    }
    if (ringA) ringA.rotation.z += dt * 0.5;
    if (ringB) { ringB.rotation.x += dt * 0.8; ringB.rotation.y += dt * 0.4; }
    var pulse = 0.5 + 0.5 * Math.sin(elapsed * 2.4);
    if (beaconGlowSprite) {
      var bs = 7.2 + pulse * 1.6 + dawnT * 2;
      beaconGlowSprite.scale.set(bs, bs, 1);
      beaconGlowSprite.material.opacity = 0.2 + pulse * 0.1;
    }
    if (runeRingA) runeRingA.material.opacity = 0.1 + pulse * 0.1;
    if (runeRingB) runeRingB.material.opacity = 0.05 + (0.5 + 0.5 * Math.sin(elapsed * 2.4 + 1.4)) * 0.07;
    if (beamMat) beamMat.opacity = 0.02 + pulse * 0.014 + dawnT * 0.035;
    if (skyDawnMat) {
      skyDawnMat.opacity = dawnT;
      skyDawnDome.visible = dawnT > 0.002;
    }
    for (var i = 0; i < flames.length; i++) {
      var f = flames[i];
      var k = 0.9 + Math.sin(elapsed * 9 + f.phase) * 0.16;
      f.mesh.scale.set(0.9 + Math.sin(elapsed * 7 + f.phase) * 0.1, k, 0.9);
      f.mesh.material.opacity = 0.78 + Math.sin(elapsed * 11 + f.phase) * 0.15;
      f.mesh.rotation.y += dt * 1.2;
    }
    updateBrazierFlames(elapsed);
    for (var gi = 0; gi < brazierGlows.length; gi++) {
      var gl = brazierGlows[gi];
      gl.material.opacity = 0.5 + Math.sin(elapsed * 7.3 + gl.userData.phase) * 0.09;
      var gs = 4.5 + Math.sin(elapsed * 6.1 + gl.userData.phase) * 0.3;
      gl.scale.set(gs, gs, 1);
    }
    for (var ti = 0; ti < towerGlows.length; ti++) {
      var tl = towerGlows[ti];
      var tp = Math.sin(elapsed * 6.3 + tl.userData.phase);
      tl.material.opacity = 0.56 + tp * 0.12;
      var ts = 6.2 + tp * 0.5;
      tl.scale.set(ts, ts, 1);
    }
    updateBanners(elapsed);
    for (var fi = 0; fi < forgeTick.length; fi++) forgeTick[fi].update(dt);
    if (dust) dust.rotation.y += dt * 0.02;
    if (stars) stars.rotation.y += dt * 0.004;
    if (moon) moon.lookAt(camera.position);
    if (moonGlow && moon) moonGlow.position.copy(moon.position);
  }

  var _iA = new THREE.Vector3(), _iB = new THREE.Vector3(), _iC = new THREE.Vector3(), _iD = new THREE.Vector3();
  var INTRO_TIME = 2.35;

  /* Starting animation: sweep from high above the south wall down to the player's eyes. */
  function updateIntroCamera(dt) {
    introT += dt;
    var k = clamp(introT / INTRO_TIME, 0, 1);
    var e = k * k * (3 - 2 * k);
    var e2 = e * e;
    _iA.set(16.5, 13.5, 23.5);
    _iB.set(7.5, 6.2, 16.5);
    _iC.set(0, 1.92, 9.45);
    _iD.copy(_iA).lerp(_iB, e).lerp(_iC, e2);
    camera.position.copy(_iD);
    _iA.set(0, 3.8, 0);
    _iB.set(0, 2.2, -6);
    _iD.copy(_iA).lerp(_iB, e * e);
    camera.lookAt(_iD);
    camera.rotation.z = -Math.sin(e * Math.PI) * 0.07;
    var fov = 50 + e * 24;
    if (Math.abs(camera.fov - fov) > 0.05) { camera.fov = fov; camera.updateProjectionMatrix(); }
    if (k >= 1) endIntro();
  }

  function animate(now) {
    requestAnimationFrame(animate);
    var dt = Math.min(0.05, (now - (animate._last || now)) / 1000);
    animate._last = now;
    elapsed += dt;

    if (state === 'playing') {
      update(dt);
      if (victoryTimer > 0) dawnT = Math.min(0.65, dawnT + dt * 0.3);
      else if (dawnT > 0) dawnT = Math.max(0, dawnT - dt * 0.25);
    } else if (state === 'intro') {
      if (weapon) weapon.visible = false;
      updateIntroCamera(dt);
    } else if (state === 'paused') {
      if (weapon) weapon.visible = true;
    } else {
      if (weapon) weapon.visible = false;
      if (state === 'win') {
        dawnT = Math.min(1, dawnT + dt * 0.55);
        var wa = elapsed * 0.07 + 0.4;
        camera.position.set(Math.cos(wa) * 15.5, 4.2, Math.sin(wa) * 15.5);
        camera.lookAt(0, 3.2, 0);
        camera.rotation.z = 0;
        if (Math.abs(camera.fov - 58) > 0.2) { camera.fov = 58; camera.updateProjectionMatrix(); }
      } else {
        var oa = elapsed * 0.085 + 0.62;
        camera.position.set(Math.cos(oa) * 17.4, 5.9 + Math.sin(elapsed * 0.22) * 1.3, Math.sin(oa) * 17.4);
        camera.lookAt(0, 2.9, 0);
        camera.rotation.z = Math.sin(elapsed * 0.14) * 0.015;
        if (Math.abs(camera.fov - 58) > 0.2) { camera.fov = 58; camera.updateProjectionMatrix(); }
        if (state === 'menu' || state === 'over') dawnT = Math.max(0, dawnT - dt * 0.6);
      }
    }

    updateAmbient(dt);
    updateHud();
    renderer.render(scene, camera);
  }

  /* ---------------- Model Forge hooks ---------------- */
  function setWeaponClip(name, once, dur) {
    if (!weaponPlayer) return;
    if (once) {
      weaponPlayer.play(name, { loop: false, clampWhenFinished: true, restart: true });
      weaponClipT = dur || 0.25;
    } else if (weaponClip !== name || weaponClipT > 0) {
      weaponPlayer.play(name, { restart: true });
      weaponClipT = 0;
    }
    weaponClip = name;
  }
  function attachWeaponModel(model) {
    if (weaponBase) weaponBase.visible = false;
    weaponModel = model.group;
    weapon.add(weaponModel);
    muzzle.position.set(0, 0.066, -0.79);
    muzzle.scale.set(0.85, 0.85, 1);
    weaponPlayer = MF.player(model, THREE);
    weaponPlayer.play('Idle');
    weaponClip = 'Idle';
    weaponClipT = 0;
  }
  function onDroneModel() {
    if (droneMesh) droneMesh.visible = false;
    if (eyeMesh) eyeMesh.visible = false;
    if (droneRing) droneRing.visible = false;
    for (var i = 0; i < drones.length; i++) ensureDroneObj(drones[i]);
  }
  function onBruteModel() {
    if (bruteFallback) bruteFallback.visible = false;
    var inst = forgeInstance('brute', true);
    if (!inst) return;
    inst.group.scale.setScalar(1.08);
    brute.group.add(inst.group);
    brutePlayer = inst.player;
    brute.actT = 0;
    bruteClip = '';
    if (inst.player) { inst.player.play('Idle'); bruteClip = 'Idle'; }
    bruteCoreMats = [];
    var coreNode = inst.group.getObjectByName('core');
    if (coreNode) coreNode.traverse(function (o) {
      if (o.isMesh && o.material && /coreGlow/i.test(o.material.name || '')) {
        o.material = o.material.clone();
        bruteCoreMats.push(o.material);
      }
    });
  }
  function onPillarModel() {
    for (var i = 0; i < pillarSlots.length; i++) if (pillarSlots[i].fallback) pillarSlots[i].fallback.visible = false;
    pillarInst = instanceForgeModel('pillar', pillarSlots);
  }
  function onBrazierModel() {
    var tpl = forgeModels['brazier'];
    if (!tpl) return;
    for (var i = 0; i < brazierSlots.length; i++) if (brazierSlots[i].fallback) brazierSlots[i].fallback.visible = false;
    tpl.group.updateMatrixWorld(true);
    var bodyMeshes = [], flameMeshes = [];
    tpl.group.traverse(function (o) {
      if (!o.isMesh) return;
      var p = o, isFlame = false;
      while (p) { if (p.name === 'flame') { isFlame = true; break; } p = p.parent; }
      if (isFlame) flameMeshes.push(o); else bodyMeshes.push(o);
    });
    var n = brazierSlots.length, m4 = new THREE.Matrix4(), sm = new THREE.Matrix4(), q = new THREE.Quaternion(), pv = new THREE.Vector3(), sc = new THREE.Vector3(1, 1, 1), up = new THREE.Vector3(0, 1, 0);
    function makeInst(mesh, name) {
      var im = new THREE.InstancedMesh(mesh.geometry, mesh.material, n);
      im.frustumCulled = false;
      im.name = name;
      for (var i = 0; i < n; i++) {
        var s = brazierSlots[i];
        q.setFromAxisAngle(up, i * 1.1);
        pv.set(s.x, 0, s.z);
        sm.compose(pv, q, sc);
        m4.multiplyMatrices(sm, mesh.matrixWorld);
        im.setMatrixAt(i, m4);
      }
      im.instanceMatrix.needsUpdate = true;
      scene.add(im);
      return im;
    }
    for (var b = 0; b < bodyMeshes.length; b++) brazierInst = makeInst(bodyMeshes[b], 'brazier_inst_' + b);
    brazierFlameInsts = [];
    for (var f = 0; f < flameMeshes.length; f++) {
      var fm = flameMeshes[f];
      var fi = makeInst(fm, 'brazier_flame_inst_' + f);
      fi.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      brazierFlameInsts.push({ inst: fi, local: fm.matrixWorld.clone() });
      if (f === 0) { brazierFlameInst = fi; brazierFlameLocal = fm.matrixWorld.clone(); brazierFlameSlots = brazierSlots; }
    }
    updateBrazierFlames(0);
  }
  function onStatueModel() {
    statueInst = instanceForgeModel('statue', statueSlots);
  }
  function onCoreModel() {
    if (beaconFallback) beaconFallback.visible = false;
    var inst = forgeInstance('core', true);
    if (!inst) return;
    scene.add(inst.group);
    if (inst.player) { inst.player.play('Idle'); addForgeTick(inst.player); }
  }
  function loadForgeModels() {
    loadForge('weapon', 'weapon.glb', attachWeaponModel);
    loadForge('drone', 'drone.glb', onDroneModel);
    loadForge('brute', 'brute.glb', onBruteModel);
    loadForge('pillar', 'pillar.glb', onPillarModel);
    loadForge('brazier', 'brazier.glb', onBrazierModel);
    loadForge('statue', 'statue.glb', onStatueModel);
    loadForge('core', 'core.glb', onCoreModel);
    loadForge('heal', 'heal.glb');
    loadForge('rapid', 'rapid.glb');
  }

  /* ---------------- test / debug API ---------------- */
  window.__stonewatch = {
    start: startGame, pause: pauseGame, resume: resumeGame, win: winRun, end: endRun,
    spawnDrone: spawnDrone, spawnBrute: spawnBrute, spawnPickup: spawnPickup,
    fire: fireShot, reload: startReload, models: forgeLoaded,
    scene: function () { return scene; }, renderer: function () { return renderer; }, camera: function () { return camera; }, weaponGroup: function () { return weapon; },
    info: function () {
      return {
        state: state,
        loaded: Object.keys(forgeLoaded),
        weaponClip: weaponClip, weaponLoaded: !!weaponModel,
        drones: drones.length, droneModels: drones.filter(function (d) { return !!d.obj; }).length,
        brute: brute.alive, bruteClip: bruteClip, bruteModel: !!brutePlayer,
        forgeTick: forgeTick.length, pillars: pillarSlots.length, braziers: brazierSlots.length,
        coreModel: !!(beaconFallback && !beaconFallback.visible), score: score, wave: wave, dawn: +dawnT.toFixed(2), victoryTimer: +victoryTimer.toFixed(2)
      };
    },
    placeDrone: function (x, y, z) {
      spawnDrone();
      var d = drones[drones.length - 1];
      d.pos.set(x, y, z); d.baseY = y; d.shootCd = 999; d.vel.set(0, 0, 0);
      if (d.obj) { d.obj.position.copy(d.pos); d.obj.rotation.set(0, Math.atan2(-(playerPos.x - x), -(playerPos.z - z)), 0); }
      return drones.length;
    },
    placeBrute: function (x, z) {
      if (!brute.alive) spawnBrute();
      brute.group.position.set(x, 0, z);
      brute.slamCd = 999; brute.shootCd = 999;
      return brute.alive;
    },
    slam: function () {
      if (brutePlayer) { brutePlayer.play('Slam', { loop: false, clampWhenFinished: true, restart: true }); bruteClip = 'Slam'; brute.actT = 1.1; }
    },
    droneAttack: function () {
      for (var i = 0; i < drones.length; i++) {
        var d = drones[i];
        if (d.player) { d.player.play('Attack', { loop: false, clampWhenFinished: true, restart: true }); d.actT = 0.9; }
      }
    },
    setView: function (px, py, pz, yawV, pitchV) {
      playerPos.set(px, py, pz); yaw = yawV || 0; pitch = pitchV || 0;
      camera.position.copy(playerPos); camera.rotation.set(pitch, yaw, 0);
    }
  };

    // ---------------------------------------------------------------- boot
  initThree();
  buildArena();
  buildWeapon();
  buildPools();
  buildBrute();
  loadForgeModels();
  resetRun();
  state = 'menu';
  updateHud();
  requestAnimationFrame(animate);
})();
