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
    pos: new THREE.Vector3(0, 2.7, 0), shootCd: 2, slamCd: 4, phase: 0, player: null, actT: 0
  };

  // ---------------------------------------------------------------- three
  var scene, camera, renderer;
  var droneMesh, eyeMesh, droneRing, boltMesh, dummy = new THREE.Object3D();
  var tmpV = new THREE.Vector3(), tmpV2 = new THREE.Vector3();
  var crystal, ringA, ringB, beaconLight, moon;
  var flames = [], brazierGlows = [], dust, stars, weapon, muzzle;
  var ambLight = null, hemiLight = null, dirLight = null;
  var healGeo, rapidGeo, healMat, rapidMat, shockGeo, tracerGeo;
  var weaponKick = 0, muzzleFlash = 0;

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
    function lin(c, k) { return [c.r * k, c.g * k, c.b * k]; }
    var d = dirLight.position.clone().normalize();
    return {
      ambient: lin(ambLight.color, ambLight.intensity),
      hemiSky: lin(hemiLight.color, hemiLight.intensity),
      hemiGround: lin(hemiLight.groundColor, hemiLight.intensity),
      dirs: [{ dir: [d.x, d.y, d.z], color: lin(dirLight.color, dirLight.intensity) }]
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
  function updateBrazierFlames(t) {
    if (!brazierFlameInst) return;
    var n = brazierFlameSlots.length;
    for (var i = 0; i < n; i++) {
      var s = brazierFlameSlots[i], ph = i * 1.7;
      _bfP.set(s.x, 0, s.z);
      _bfQ.setFromAxisAngle(_bfUp, i * 1.1);
      _bfSc.set(1, 1, 1);
      _bfM.compose(_bfP, _bfQ, _bfSc);
      _bfM.multiply(brazierFlameLocal);
      var k = 1 + Math.sin(t * 5.2 + ph) * 0.1;
      _bfP.set(0, 0, 0);
      _bfE.set(0, t * 0.8 + ph, -0.05 + Math.sin(t * 3.1 + ph) * 0.06);
      _bfQ.setFromEuler(_bfE);
      _bfSc.set(1 - (k - 1) * 0.5, k, 1 - (k - 1) * 0.5);
      _bfS.compose(_bfP, _bfQ, _bfSc);
      _bfM.multiply(_bfS);
      brazierFlameInst.setMatrixAt(i, _bfM);
    }
    brazierFlameInst.instanceMatrix.needsUpdate = true;
  }

  function initThree() {
    renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(1);
    renderer.setSize(window.innerWidth, window.innerHeight, false);
    if ('outputColorSpace' in renderer && THREE.SRGBColorSpace) renderer.outputColorSpace = THREE.SRGBColorSpace;
    if ('toneMapping' in renderer) { renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.3; }

    scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0a1220);
    scene.fog = new THREE.Fog(0x0a1220, 18, 54);

    camera = new THREE.PerspectiveCamera(74, window.innerWidth / window.innerHeight, 0.05, 140);
    camera.rotation.order = 'YXZ';
    camera.position.copy(playerPos);
    scene.add(camera);

    ambLight = new THREE.AmbientLight(0x4a5f7a, 1.15);
    scene.add(ambLight);
    hemiLight = new THREE.HemisphereLight(0x7d9ac0, 0x171b22, 1.15);
    scene.add(hemiLight);
    dirLight = new THREE.DirectionalLight(0xaec6ff, 0.85);
    dirLight.position.set(-18, 30, 12);
    scene.add(dirLight);
  }

  function shade(hex, amt) {
    var n = parseInt(hex.slice(1), 16);
    var r = clamp(((n >> 16) & 255) + amt, 0, 255);
    var g = clamp(((n >> 8) & 255) + amt, 0, 255);
    var b = clamp((n & 255) + amt, 0, 255);
    return 'rgb(' + r + ',' + g + ',' + b + ')';
  }

  function stoneTexture(base, dark, light, rx, ry) {
    var c = document.createElement('canvas');
    c.width = c.height = 256;
    var g = c.getContext('2d');
    g.fillStyle = base;
    g.fillRect(0, 0, 256, 256);
    var N = 6, cell = 256 / N;
    for (var y = 0; y < N; y++) {
      for (var x = 0; x < N; x++) {
        var off = (y % 2) ? cell / 2 : 0;
        var px = (x * cell + off) % 256;
        g.fillStyle = shade(base, Math.floor((Math.random() - 0.5) * 26));
        g.fillRect(px + 1.5, y * cell + 1.5, cell - 3, cell - 3);
        for (var i = 0; i < 9; i++) {
          g.fillStyle = Math.random() < 0.5 ? dark : light;
          g.globalAlpha = 0.14 + Math.random() * 0.22;
          g.fillRect(px + Math.random() * cell, y * cell + Math.random() * cell, 1 + Math.random() * 3, 1 + Math.random() * 2);
        }
        g.globalAlpha = 1;
      }
    }
    g.strokeStyle = dark;
    g.globalAlpha = 0.45;
    g.lineWidth = 1.1;
    for (var k = 0; k < 14; k++) {
      var cx = Math.random() * 256, cy = Math.random() * 256;
      g.beginPath(); g.moveTo(cx, cy);
      for (var s = 0; s < 5; s++) { cx += (Math.random() - 0.5) * 28; cy += (Math.random() - 0.5) * 28; g.lineTo(cx, cy); }
      g.stroke();
    }
    g.globalAlpha = 1;
    var t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(rx, ry);
    if ('colorSpace' in t && THREE.SRGBColorSpace) t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }

  function buildArena() {
    var stoneMat = new THREE.MeshStandardMaterial({ roughness: 0.96, metalness: 0.04 });

    // floor
    var floorTex = stoneTexture('#5b6470', '#343b45', '#8b949f', 5, 5);
    var floor = new THREE.Mesh(
      new THREE.CircleGeometry(26.4, 64),
      new THREE.MeshStandardMaterial({ map: floorTex, roughness: 1, metalness: 0.04 })
    );
    floor.rotation.x = -Math.PI / 2;
    scene.add(floor);

    // wall (seen from inside)
    var wallTex = stoneTexture('#4a525e', '#2a3039', '#6f7a87', 14, 3);
    var wall = new THREE.Mesh(
      new THREE.CylinderGeometry(26.4, 26.4, 9.5, 48, 1, true),
      new THREE.MeshStandardMaterial({ map: wallTex, roughness: 1, side: THREE.BackSide })
    );
    wall.position.y = 4.75;
    scene.add(wall);

    // rune ring on the floor
    var runeMat = new THREE.MeshBasicMaterial({ color: 0x65e7ff, transparent: true, opacity: 0.22, side: THREE.DoubleSide });
    var rune = new THREE.Mesh(new THREE.RingGeometry(3.5, 3.78, 56), runeMat);
    rune.rotation.x = -Math.PI / 2;
    rune.position.y = 0.02;
    scene.add(rune);
    var rune2 = new THREE.Mesh(new THREE.RingGeometry(4.3, 4.42, 56), runeMat.clone());
    rune2.material.opacity = 0.11;
    rune2.rotation.x = -Math.PI / 2;
    rune2.position.y = 0.02;
    scene.add(rune2);

    // pillars (Model Forge pillar.glb replaces these fallback blocks when it loads)
    var pillarGeo = new THREE.BoxGeometry(1.9, 7.2, 1.9);
    for (var i = 0; i < 10; i++) {
      var a = (i / 10) * Math.PI * 2 + 0.31;
      var pfb = new THREE.Group();
      var p = new THREE.Mesh(pillarGeo, stoneMat.clone());
      p.material.color.setHex(i % 2 ? 0x8b939f : 0x7b838f);
      p.position.set(Math.cos(a) * 23.6, 3.6, Math.sin(a) * 23.6);
      p.rotation.y = -a;
      pfb.add(p);
      var cap = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.35, 2.4), stoneMat.clone());
      cap.material.color.setHex(0x8b929d);
      cap.position.set(p.position.x, 7.3, p.position.z);
      cap.rotation.y = p.rotation.y;
      pfb.add(cap);
      var runeStrip = new THREE.Mesh(
        new THREE.BoxGeometry(0.12, 1.1, 0.12),
        new THREE.MeshBasicMaterial({ color: 0x2a8fa8, transparent: true, opacity: 0.75 })
      );
      var inward = new THREE.Vector3(-p.position.x, 0, -p.position.z).normalize().multiplyScalar(1.02);
      runeStrip.position.set(p.position.x + inward.x, 5.6, p.position.z + inward.z);
      pfb.add(runeStrip);
      scene.add(pfb);
      pillarSlots.push({ x: p.position.x, z: p.position.z, rotY: p.rotation.y, fallback: pfb });
    }

    // braziers (fallback primitives until brazier.glb loads)
    /* Warm glow sprites replace the four brazier point lights: the lights forced the PBR
       shader of every lit surface to loop over five point lights each fragment. */
    var glowCanvas = document.createElement('canvas');
    glowCanvas.width = glowCanvas.height = 64;
    var ggc = glowCanvas.getContext('2d');
    var ggrad = ggc.createRadialGradient(32, 32, 2, 32, 32, 31);
    ggrad.addColorStop(0, 'rgba(255,188,104,0.95)');
    ggrad.addColorStop(0.4, 'rgba(255,128,48,0.42)');
    ggrad.addColorStop(1, 'rgba(255,90,20,0)');
    ggc.fillStyle = ggrad;
    ggc.fillRect(0, 0, 64, 64);
    var brazierGlowTex = new THREE.CanvasTexture(glowCanvas);
    if ('colorSpace' in brazierGlowTex && THREE.SRGBColorSpace) brazierGlowTex.colorSpace = THREE.SRGBColorSpace;
    var postGeo = new THREE.CylinderGeometry(0.16, 0.22, 1.7, 8);
    var bowlGeo = new THREE.CylinderGeometry(0.52, 0.34, 0.42, 10);
    var flameGeo = new THREE.ConeGeometry(0.34, 1.0, 8);
    for (var b = 0; b < 6; b++) {
      var ang = (b / 6) * Math.PI * 2 + 0.5;
      var bx = Math.cos(ang) * 20.6, bz = Math.sin(ang) * 20.6;
      var bfb = new THREE.Group();
      var post = new THREE.Mesh(postGeo, stoneMat.clone());
      post.material.color.setHex(0x4a505a);
      post.position.set(bx, 0.85, bz);
      bfb.add(post);
      var bowl = new THREE.Mesh(bowlGeo, stoneMat.clone());
      bowl.material.color.setHex(0x5c626d);
      bowl.position.set(bx, 1.8, bz);
      bfb.add(bowl);
      var flame = new THREE.Mesh(flameGeo, new THREE.MeshBasicMaterial({ color: 0xff9a3c, transparent: true, opacity: 0.92 }));
      flame.position.set(bx, 2.45, bz);
      bfb.add(flame);
      scene.add(bfb);
      flames.push({ mesh: flame, phase: Math.random() * 6.28 });
      brazierSlots.push({ x: bx, z: bz, fallback: bfb });
      var glow = new THREE.Sprite(new THREE.SpriteMaterial({
        map: brazierGlowTex, color: 0xffb060, transparent: true, opacity: 0.55,
        blending: THREE.AdditiveBlending, depthWrite: false
      }));
      glow.position.set(bx, 2.55, bz);
      glow.scale.set(4.0, 4.0, 1);
      glow.userData.phase = b * 1.7;
      scene.add(glow);
      brazierGlows.push(glow);
    }

    // beacon (fallback primitives until core.glb loads)
    beaconFallback = new THREE.Group();
    scene.add(beaconFallback);
    var base = new THREE.Mesh(
      new THREE.CylinderGeometry(2.4, 2.75, 0.8, 10),
      new THREE.MeshStandardMaterial({ color: 0x59606c, roughness: 0.9, flatShading: true })
    );
    base.position.y = 0.4;
    beaconFallback.add(base);
    var stem = new THREE.Mesh(
      new THREE.CylinderGeometry(0.95, 1.2, 1.5, 8),
      new THREE.MeshStandardMaterial({ color: 0x4a515d, roughness: 0.9, flatShading: true })
    );
    stem.position.y = 1.55;
    beaconFallback.add(stem);
    crystal = new THREE.Mesh(
      new THREE.OctahedronGeometry(1.05, 0),
      new THREE.MeshStandardMaterial({
        color: 0x156776, emissive: 0x35d9ee, emissiveIntensity: 1.35,
        roughness: 0.25, metalness: 0.25, flatShading: true
      })
    );
    crystal.position.y = 2.95;
    beaconFallback.add(crystal);
    var ringMat = new THREE.MeshBasicMaterial({ color: 0x8df5ff, transparent: true, opacity: 0.68 });
    ringA = new THREE.Mesh(new THREE.TorusGeometry(1.75, 0.045, 6, 44), ringMat);
    ringA.position.y = 2.95;
    ringA.rotation.x = Math.PI / 2;
    beaconFallback.add(ringA);
    ringB = new THREE.Mesh(new THREE.TorusGeometry(1.35, 0.035, 6, 40), ringMat.clone());
    ringB.position.y = 2.95;
    ringB.rotation.set(1.1, 0.4, 0);
    beaconFallback.add(ringB);
    beaconLight = new THREE.PointLight(0x63e6ff, 4.4, 30, 1.4);
    beaconLight.position.set(0, 3.2, 0);
    scene.add(beaconLight);

    // stars and moon
    var starGeo = new THREE.BufferGeometry();
    var starPos = new Float32Array(520 * 3);
    for (var s2 = 0; s2 < 520; s2++) {
      var theta = Math.random() * Math.PI * 2;
      var phi = Math.random() * Math.PI * 0.44;
      var rad = 78;
      starPos[s2 * 3] = Math.cos(theta) * Math.sin(phi + 0.12) * rad;
      starPos[s2 * 3 + 1] = Math.cos(phi) * rad * 0.9 + 6;
      starPos[s2 * 3 + 2] = Math.sin(theta) * Math.sin(phi + 0.12) * rad;
    }
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    stars = new THREE.Points(starGeo, new THREE.PointsMaterial({
      color: 0xa9c8e6, size: 0.32, sizeAttenuation: true, transparent: true, opacity: 0.85, fog: false
    }));
    scene.add(stars);

    var moonCanvas = document.createElement('canvas');
    moonCanvas.width = moonCanvas.height = 128;
    var mg = moonCanvas.getContext('2d');
    var mrad = mg.createRadialGradient(56, 52, 8, 64, 64, 62);
    mrad.addColorStop(0, '#f4f8ff');
    mrad.addColorStop(0.72, '#d3e0f2');
    mrad.addColorStop(1, '#aebfd8');
    mg.fillStyle = mrad;
    mg.beginPath(); mg.arc(64, 64, 60, 0, Math.PI * 2); mg.fill();
    mg.fillStyle = 'rgba(130,150,180,0.35)';
    [[46, 44, 10], [80, 52, 7], [62, 82, 12], [88, 90, 5], [40, 78, 6]].forEach(function (cr) {
      mg.beginPath(); mg.arc(cr[0], cr[1], cr[2], 0, Math.PI * 2); mg.fill();
    });
    var moonTex = new THREE.CanvasTexture(moonCanvas);
    if ('colorSpace' in moonTex && THREE.SRGBColorSpace) moonTex.colorSpace = THREE.SRGBColorSpace;
    moon = new THREE.Mesh(
      new THREE.CircleGeometry(3.4, 32),
      new THREE.MeshBasicMaterial({ map: moonTex, fog: false, transparent: true, opacity: 0.95 })
    );
    moon.position.set(-42, 38, -62);
    scene.add(moon);

    // floating dust
    var dustGeo = new THREE.BufferGeometry();
    var dustPos = new Float32Array(220 * 3);
    for (var d = 0; d < 220; d++) {
      dustPos[d * 3] = rand(-23, 23);
      dustPos[d * 3 + 1] = rand(0.4, 8.5);
      dustPos[d * 3 + 2] = rand(-23, 23);
    }
    dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
    dust = new THREE.Points(dustGeo, new THREE.PointsMaterial({
      color: 0xa8d4e8, size: 0.065, sizeAttenuation: true, transparent: true, opacity: 0.5, fog: true
    }));
    scene.add(dust);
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
    muzzle = new THREE.Mesh(
      new THREE.SphereGeometry(0.09, 8, 6),
      new THREE.MeshBasicMaterial({ color: 0xcafcff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    muzzle.position.set(0, 0.01, -0.46);
    weapon.add(muzzle);
    var grip = new THREE.Mesh(
      new THREE.BoxGeometry(0.07, 0.16, 0.08),
      new THREE.MeshStandardMaterial({ color: 0x38485c, roughness: 0.8, emissive: 0x0a1622, emissiveIntensity: 0.8 })
    );
    grip.position.set(0, -0.11, 0.05);
    grip.rotation.x = -0.25;
    weaponBase.add(grip);
    weapon.scale.setScalar(0.66);
    weapon.position.set(0.32, -0.265, -0.8);
    weapon.rotation.set(0.03, -0.06, 0.02);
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
    for (var di = 0; di < drones.length; di++) if (drones[di].obj) scene.remove(drones[di].obj);
    drones = [];
    bolts = [];
    tracers.forEach(function (t) { t.life = 0; t.mesh.visible = false; });
    shocks.forEach(function (s) { s.life = 0; s.mesh.visible = false; });
    pickups.forEach(function (p) { scene.remove(p.mesh); });
    pickups = [];
    brute.alive = false;
    brute.hp = 0;
    brute.group.visible = false;
    brute.actT = 0;
    bruteClip = '';
    if (brutePlayer) brutePlayer.play('Idle', { restart: true });
    bossWrap.classList.add('hidden');
    dmgsEl.innerHTML = '';
    beaconBarEl.classList.remove('low');
    if (stickKnob) stickKnob.style.transform = '';
    if (stickBase) stickBase.classList.remove('on');
    if (droneMesh) syncDrones();
    if (boltMesh) syncBolts();
    setWeaponClip('Idle');
    updateHud();
  }

  function startGame() {
    Sfx.init();
    resetRun();
    state = 'playing';
    menuEl.classList.add('hidden');
    pauseEl.classList.add('hidden');
    overEl.classList.add('hidden');
    winEl.classList.add('hidden');
    hudEl.classList.remove('hidden');
    touchEl.classList.toggle('hidden', !isTouch);
    hintEl.textContent = isTouch ? 'Drag to look · Hold FIRE to shoot' : 'Click the arena to aim · Esc pauses';
    hintEl.classList.remove('gone');
    hintEl.style.opacity = '';
    setTimeout(function () { hintEl.classList.add('gone'); }, 6000);
    if (!isTouch) requestLock();
    banner('WAVE 1', 'HOLD THE BEACON');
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
    /* drone.glb faces -Z */
    if (d.obj) d.obj.rotation.set(0, Math.atan2(-(playerPos.x - d.pos.x), -(playerPos.z - d.pos.z)), 0);
  }

  function spawnBrute() {
    brute.alive = true;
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

    if (target) {
      hitmarker();
      Sfx.hit();
      var dmg = 14;
      damageNumber(end, dmg, '');
      if (isBrute) damageBrute(dmg);
      else damageDrone(target, dmg);
    }
  }

  function damageDrone(d, n) {
    if (!d.alive) return;
    d.hp -= n;
    d.flash = 1;
    if (d.hp <= 0) killDrone(d, true);
  }

  function killDrone(d, scored) {
    if (!d.alive) return;
    d.alive = false;
    if (d.obj) { scene.remove(d.obj); d.obj = null; d.player = null; }
    spawnShock(d.pos.clone(), 4.2, 0xffc45c);
    Sfx.kill();
    if (scored) {
      score += 120;
      saveBest();
    }
  }

  function damageBrute(n) {
    if (!brute.alive) return;
    brute.hp -= n;
    if (brute.hp <= 0) {
      brute.alive = false;
      brute.hp = 0;
      brute.group.visible = false;
      bossWrap.classList.add('hidden');
      score += 2600;
      spawnShock(brute.pos.clone(), 12, 0xffb054);
      screenFlash();
      shake = Math.min(1, shake + 0.8);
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
    var speed = 1.55;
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
    var coreK = 0.78 + Math.sin(elapsed * 5) * 0.22;
    for (var ci = 0; ci < bruteCoreMats.length; ci++) bruteCoreMats[ci].color.setRGB(coreK, coreK, coreK);

    brute.shootCd -= dt;
    if (brute.shootCd <= 0) {
      var base = new THREE.Vector3().subVectors(playerPos, brute.pos).normalize();
      for (var k = -1; k <= 1; k++) {
        var d = base.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), k * 0.14);
        var from = brute.pos.clone().addScaledVector(d, 1.6);
        bolts.push({ pos: from, vel: d.multiplyScalar(9.5), dmg: 10, life: 4.5 });
      }
      brute.shootCd = rand(2.3, 3.4);
      Sfx.alarm();
    }

    brute.slamCd -= dt;
    if (brute.slamCd <= 0 && dist < 11) {
      brute.slamCd = 5.2;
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
      weapon.visible = state === 'playing';
      weapon.position.z = -0.8 + weaponKick * 0.05;
      weapon.position.y = -0.24 + Math.sin(walkPhase) * 0.006;
      weapon.rotation.x = 0.03 + weaponKick * 0.06;
      if (weaponPlayer) {
        weaponPlayer.update(dt);
        if (weaponClipT > 0) {
          weaponClipT -= dt;
          if (weaponClipT <= 0) { weaponClipT = 0; weaponPlayer.play('Idle'); weaponClip = 'Idle'; }
        }
      }
    }
    if (muzzle) muzzle.material.opacity = muzzleFlash;
    if (rapid > 0) rapid = Math.max(0, rapid - dt);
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

  function updateHud() {
    setText(hpTxt, String(Math.max(0, Math.ceil(playerHp))));
    hpFill.style.width = clamp(playerHp, 0, 100) + '%';
    setText(beaconTxt, String(Math.max(0, Math.ceil(beaconHp))));
    beaconFill.style.width = clamp(beaconHp, 0, 100) + '%';
    beaconBarEl.classList.toggle('low', beaconHp < 40);
    setText(scoreEl, String(score));
    setText(ammoEl, String(ammo));
    setText(waveLabel, 'WAVE ' + Math.max(1, wave));
    dashFill.style.width = clamp(1 - dashCd / DASH_COOL, 0, 1) * 100 + '%';
    if (rapid > 0) {
      rapidTag.classList.remove('hidden');
      setText(rapidTxt, String(Math.ceil(rapid)));
    } else {
      rapidTag.classList.add('hidden');
    }
    if (reloading > 0) {
      reloadBarEl.classList.add('on');
      reloadFill.style.width = clamp(1 - reloading / RELOAD_TIME, 0, 1) * 100 + '%';
    } else {
      reloadBarEl.classList.remove('on');
    }
    if (brute.alive) {
      bossWrap.classList.remove('hidden');
    } else {
      bossWrap.classList.add('hidden');
    }
  }

  // ---------------------------------------------------------------- input
  function onKeyDown(e) {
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
  document.addEventListener('pointerlockchange', function () {
    locked = document.pointerLockElement === canvas;
    if (locked) lockFallback = false;
    if (!locked && state === 'playing' && !isTouch) pauseGame();
  });
  canvas.addEventListener('pointerlockerror', function () {
    lockFallback = true;
    hintEl.textContent = 'Drag to aim · Hold click to shoot';
    hintEl.classList.remove('gone');
    hintEl.style.opacity = '';
  });
  canvas.addEventListener('click', function () {
    if (state === 'playing' && !isTouch && !locked) requestLock();
  });
  canvas.addEventListener('contextmenu', function (e) { e.preventDefault(); });
  window.addEventListener('blur', function () { keys = Object.create(null); firing = false; });
  window.addEventListener('resize', function () {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight, false);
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
  $('startBtn').addEventListener('click', function () { startGame(); });
  $('resumeBtn').addEventListener('click', function () { resumeGame(); });
  $('pauseRestart').addEventListener('click', function () { startGame(); });
  $('overRestart').addEventListener('click', function () { startGame(); });
  $('winRestart').addEventListener('click', function () { startGame(); });
  menuBest.textContent = String(best);
  bestLabel.textContent = 'BEST ' + best;

  // ---------------------------------------------------------------- ambient
  function updateAmbient(dt) {
    if (crystal) {
      crystal.rotation.y += dt * 0.65;
      crystal.rotation.x = Math.sin(elapsed * 0.7) * 0.08;
      var pulse = 1 + Math.sin(elapsed * 2.2) * 0.04;
      crystal.scale.setScalar(pulse);
    }
    if (ringA) ringA.rotation.z += dt * 0.5;
    if (ringB) {
      ringB.rotation.x += dt * 0.8;
      ringB.rotation.y += dt * 0.4;
    }
    if (beaconLight) beaconLight.intensity = 2.4 + Math.sin(elapsed * 2.6) * 0.35;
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
      var gs = 4.0 + Math.sin(elapsed * 6.1 + gl.userData.phase) * 0.25;
      gl.scale.set(gs, gs, 1);
    }
    for (var fi = 0; fi < forgeTick.length; fi++) forgeTick[fi].update(dt);
    if (dust) dust.rotation.y += dt * 0.018;
    if (stars) stars.rotation.y += dt * 0.004;
    if (moon) moon.lookAt(camera.position);
  }

  function animate(now) {
    requestAnimationFrame(animate);
    var dt = Math.min(0.05, (now - (animate._last || now)) / 1000);
    animate._last = now;
    elapsed += dt;

    if (state === 'playing') {
      update(dt);
    } else {
      if (weapon) weapon.visible = false;
      camera.position.set(Math.cos(elapsed * 0.1) * 14.5, 5.6, Math.sin(elapsed * 0.1) * 14.5);
      camera.lookAt(0, 2.5, 0);
      if (Math.abs(camera.fov - 60) > 0.2) {
        camera.fov = 60;
        camera.updateProjectionMatrix();
      }
      if (state === 'menu' || state === 'over' || state === 'win') {
        // a slow look around the arena behind the panel
        camera.rotation.z = 0;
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
    muzzle.position.set(0, 0.045, -0.68);
    muzzle.scale.setScalar(2.3);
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
    var flameMesh = null, bodyMesh = null;
    tpl.group.traverse(function (o) {
      if (!o.isMesh) return;
      var p = o, isFlame = false;
      while (p) { if (p.name === 'flame') { isFlame = true; break; } p = p.parent; }
      if (isFlame) flameMesh = o; else if (!bodyMesh) bodyMesh = o;
    });
    var n = brazierSlots.length, m4 = new THREE.Matrix4(), sm = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), sc = new THREE.Vector3(1, 1, 1), up = new THREE.Vector3(0, 1, 0);
    if (bodyMesh) {
      brazierInst = new THREE.InstancedMesh(bodyMesh.geometry, bodyMesh.material, n);
      brazierInst.frustumCulled = false;
      brazierInst.name = 'brazier_inst';
      for (var i = 0; i < n; i++) {
        var s = brazierSlots[i];
        q.setFromAxisAngle(up, i * 1.1);
        p.set(s.x, 0, s.z);
        sm.compose(p, q, sc);
        m4.multiplyMatrices(sm, bodyMesh.matrixWorld);
        brazierInst.setMatrixAt(i, m4);
      }
      brazierInst.instanceMatrix.needsUpdate = true;
      scene.add(brazierInst);
    }
    if (flameMesh) {
      brazierFlameLocal = flameMesh.matrixWorld.clone();
      brazierFlameSlots = brazierSlots;
      brazierFlameInst = new THREE.InstancedMesh(flameMesh.geometry, flameMesh.material, n);
      brazierFlameInst.frustumCulled = false;
      brazierFlameInst.name = 'brazier_flame_inst';
      scene.add(brazierFlameInst);
      updateBrazierFlames(0);
    }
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
    loadForge('core', 'core.glb', onCoreModel);
    loadForge('heal', 'heal.glb');
    loadForge('rapid', 'rapid.glb');
  }

  /* ---------------- test / debug API ---------------- */
  window.__stonewatch = {
    start: startGame, pause: pauseGame, resume: resumeGame,
    spawnDrone: spawnDrone, spawnBrute: spawnBrute, spawnPickup: spawnPickup,
    fire: fireShot, reload: startReload, models: forgeLoaded,
    info: function () {
      return {
        state: state,
        loaded: Object.keys(forgeLoaded),
        weaponClip: weaponClip, weaponLoaded: !!weaponModel,
        drones: drones.length, droneModels: drones.filter(function (d) { return !!d.obj; }).length,
        brute: brute.alive, bruteClip: bruteClip, bruteModel: !!brutePlayer,
        forgeTick: forgeTick.length, pillars: pillarSlots.length, braziers: brazierSlots.length,
        coreModel: !!(beaconFallback && !beaconFallback.visible), score: score, wave: wave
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
