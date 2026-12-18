/* Neon Ridge — an original 3D endless hover-runner for this arcade.
   Built with the arcade's local three.js. No external art, fonts or audio. */
(function () {
  "use strict";

  var T = window.THREE;
  var $ = function (id) { return document.getElementById(id); };
  var canvas = $("c");
  if (!T) {
    document.body.innerHTML = '<div class="screen"><div class="box"><h2>This game needs WebGL.</h2><p class="tag">Please open it in a newer browser.</p></div></div>';
    return;
  }

  /* ---------------- renderer ---------------- */
  var renderer;
  try {
    renderer = new T.WebGLRenderer({ canvas: canvas, antialias: false, powerPreference: "high-performance" });
  } catch (err) {
    document.body.innerHTML = '<div class="screen"><div class="box"><h2>This game needs WebGL.</h2><p class="tag">Please open it in a newer browser.</p></div></div>';
    return;
  }
  renderer.setPixelRatio(1);
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  if ("outputColorSpace" in renderer && T.SRGBColorSpace) renderer.outputColorSpace = T.SRGBColorSpace;
  else if (T.sRGBEncoding) renderer.outputEncoding = T.sRGBEncoding;
  renderer.setClearColor(0x07010d, 1);

  var scene = new T.Scene();
  scene.fog = new T.Fog(0x24093f, 55, 205);

  var camera = new T.PerspectiveCamera(72, window.innerWidth / window.innerHeight, 0.1, 500);
  camera.position.set(0, 3.0, 7.15);

  var hemi = new T.HemisphereLight(0x8fa8ff, 0x240031, 1.05);
  scene.add(hemi);
  var keyLight = new T.DirectionalLight(0xff6ac1, 1.35);
  keyLight.position.set(-8, 12, 6);
  scene.add(keyLight);
  var rimLight = new T.DirectionalLight(0x2ff3ff, 0.9);
  rimLight.position.set(7, 6, -10);
  scene.add(rimLight);

  /* Light rig for ModelForgeRuntime.bakeLit: the same hemisphere and key lights, in
     linear colour space, so far background props can draw with baked vertex shading. */
  function forgeRig() {
    function lin(c, k) { return [c.r * k, c.g * k, c.b * k]; }
    function dirOf(l) { var v = l.position.clone().normalize(); return { dir: [v.x, v.y, v.z], color: lin(l.color, l.intensity) }; }
    return {
      ambient: [0, 0, 0],
      hemiSky: lin(hemi.color, hemi.intensity),
      hemiGround: lin(hemi.groundColor, hemi.intensity),
      dirs: [dirOf(keyLight), dirOf(rimLight)]
    };
  }

  /* ---------------- sky ---------------- */
  var sky = new T.Mesh(new T.SphereGeometry(320, 32, 16), new T.ShaderMaterial({
    side: T.BackSide, depthWrite: false, fog: false,
    uniforms: {
      topCol: { value: new T.Color(0x050a24) },
      midCol: { value: new T.Color(0x2c0d55) },
      lowCol: { value: new T.Color(0xff2d6a) }
    },
    vertexShader: "varying float vh; void main(){ vh = normalize(position).y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: "uniform vec3 topCol; uniform vec3 midCol; uniform vec3 lowCol; varying float vh;" +
      "void main(){ float h = clamp(vh * 0.5 + 0.5, 0.0, 1.0);" +
      " vec3 c = mix(lowCol, midCol, smoothstep(0.46, 0.60, h));" +
      " c = mix(c, topCol, smoothstep(0.58, 0.94, h));" +
      " gl_FragColor = vec4(c, 1.0); }"
  }));
  sky.frustumCulled = false;
  scene.add(sky);

  function makeSunTexture() {
    var c = document.createElement("canvas");
    c.width = c.height = 256;
    var g = c.getContext("2d");
    var grad = g.createRadialGradient(128, 128, 8, 128, 128, 124);
    grad.addColorStop(0, "#fffbe0");
    grad.addColorStop(0.34, "#ffd166");
    grad.addColorStop(0.62, "#ff4f9a");
    grad.addColorStop(0.86, "rgba(255,45,149,0.45)");
    grad.addColorStop(1, "rgba(255,45,149,0)");
    g.fillStyle = grad;
    g.fillRect(0, 0, 256, 256);
    g.globalCompositeOperation = "destination-out";
    for (var i = 0; i < 9; i++) {
      var y = 118 + i * 13;
      g.fillRect(0, y, 256, 3 + i * 1.15);
    }
    var tex = new T.CanvasTexture(c);
    if (T.SRGBColorSpace) tex.colorSpace = T.SRGBColorSpace;
    return tex;
  }
  var sun = new T.Sprite(new T.SpriteMaterial({
    map: makeSunTexture(), transparent: true, depthWrite: false,
    blending: T.AdditiveBlending, opacity: 0.95, fog: false
  }));
  sun.scale.set(86, 86, 1);
  sun.position.set(-4, 24, -268);
  scene.add(sun);

  var starGeo = new T.BufferGeometry();
  var starArr = new Float32Array(420 * 3);
  for (var si = 0; si < 420; si++) {
    var a = Math.random() * Math.PI * 2;
    var r = 220 + Math.random() * 80;
    starArr[si * 3] = Math.cos(a) * r;
    starArr[si * 3 + 1] = 24 + Math.random() * 200;
    starArr[si * 3 + 2] = Math.sin(a) * r - 40;
  }
  starGeo.setAttribute("position", new T.BufferAttribute(starArr, 3));
  var stars = new T.Points(starGeo, new T.PointsMaterial({
    color: 0xbfe9ff, size: 1.5, sizeAttenuation: true, transparent: true,
    opacity: 0.8, depthWrite: false, fog: false
  }));
  stars.frustumCulled = false;
  scene.add(stars);

  /* ---------------- ridge mountains ---------------- */
  var mountMats = [
    new T.MeshBasicMaterial({ color: 0x1c0b38, fog: true }),
    new T.MeshBasicMaterial({ color: 0x271248, fog: true }),
    new T.MeshBasicMaterial({ color: 0x140826, fog: true })
  ];
  var mountGeo = new T.ConeGeometry(1, 1, 4, 1);
  var mountains = [];
  /* 34 crags fill the ridge without extra overdraw; the old cone path used 40. */
  for (var mi = 0; mi < 34; mi++) {
    var mh = 12 + Math.random() * 30;
    var mw = 8 + Math.random() * 18;
    var mg = new T.Group();
    mg.position.set((Math.random() < 0.5 ? -1 : 1) * (40 + Math.random() * 38), -2.5, 30 - Math.random() * 330);
    mg.rotation.y = Math.random() * Math.PI;
    /* fallback silhouette until the Forge crag model arrives */
    var cone = new T.Mesh(mountGeo, mountMats[mi % mountMats.length]);
    cone.scale.set(mw, mh, mw);
    cone.position.y = mh * 0.5;
    mg.add(cone);
    mg.userData = { h: mh, w: mw, cone: cone, crag: null };
    scene.add(mg);
    mountains.push(mg);
  }

  var floor = new T.Mesh(
    new T.PlaneGeometry(520, 470),
    new T.MeshBasicMaterial({ color: 0x07010f, fog: true })
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, -0.08, -205);
  scene.add(floor);

  /* ---------------- track ---------------- */
  function makeGridTexture() {
    var c = document.createElement("canvas");
    c.width = c.height = 256;
    var g = c.getContext("2d");
    g.fillStyle = "#0a0320";
    g.fillRect(0, 0, 256, 256);
    var vg = g.createLinearGradient(0, 0, 256, 0);
    vg.addColorStop(0, "rgba(47,243,255,0.10)");
    vg.addColorStop(0.5, "rgba(0,0,0,0)");
    vg.addColorStop(1, "rgba(255,45,149,0.10)");
    g.fillStyle = vg;
    g.fillRect(0, 0, 256, 256);
    g.strokeStyle = "rgba(47,243,255,0.62)";
    g.lineWidth = 2;
    for (var i = 0; i <= 256; i += 64) {
      g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 256); g.stroke();
      g.beginPath(); g.moveTo(0, i); g.lineTo(256, i); g.stroke();
    }
    g.strokeStyle = "rgba(255,45,149,0.8)";
    g.lineWidth = 5;
    g.beginPath(); g.moveTo(1, 0); g.lineTo(1, 256); g.stroke();
    var tex = new T.CanvasTexture(c);
    tex.wrapS = tex.wrapT = T.RepeatWrapping;
    tex.repeat.set(2, 42);
    tex.anisotropy = 4;
    if (T.SRGBColorSpace) tex.colorSpace = T.SRGBColorSpace;
    return tex;
  }
  var gridTex = makeGridTexture();
  var track = new T.Mesh(
    new T.PlaneGeometry(13, 420),
    new T.MeshBasicMaterial({ map: gridTex, color: 0xffffff, fog: true })
  );
  track.rotation.x = -Math.PI / 2;
  track.position.set(0, 0, -195);
  scene.add(track);

  var railMat = new T.MeshStandardMaterial({
    color: 0x2a0d4a, emissive: 0xff2d95, emissiveIntensity: 1.6, roughness: 0.4
  });
  var railL = new T.Mesh(new T.BoxGeometry(0.22, 0.5, 420), railMat);
  railL.position.set(-6.45, 0.12, -195);
  scene.add(railL);
  var railR = railL.clone();
  railR.position.x = 6.45;
  scene.add(railR);

  var edgeMat = new T.MeshBasicMaterial({ color: 0x2ff3ff, transparent: true, opacity: 0.55, fog: true });
  var edgeL = new T.Mesh(new T.PlaneGeometry(0.08, 420), edgeMat);
  edgeL.rotation.x = -Math.PI / 2;
  edgeL.position.set(-5.95, 0.02, -195);
  scene.add(edgeL);
  var edgeR = edgeL.clone();
  edgeR.position.x = 5.95;
  scene.add(edgeR);

  var laneMat = new T.MeshBasicMaterial({
    color: 0x2ff3ff, transparent: true, opacity: 0.30, depthWrite: false,
    blending: T.AdditiveBlending, fog: true
  });
  var laneL = new T.Mesh(new T.PlaneGeometry(0.07, 420), laneMat);
  laneL.rotation.x = -Math.PI / 2;
  laneL.position.set(-1.5, 0.018, -195);
  scene.add(laneL);
  var laneR = laneL.clone();
  laneR.position.x = 1.5;
  scene.add(laneR);

  /* ---------------- glow texture ---------------- */
  function glowTexture(inner, mid) {
    var c = document.createElement("canvas");
    c.width = c.height = 128;
    var g = c.getContext("2d");
    var grd = g.createRadialGradient(64, 64, 1, 64, 64, 62);
    grd.addColorStop(0, inner);
    grd.addColorStop(0.35, mid);
    grd.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = grd;
    g.fillRect(0, 0, 128, 128);
    var tex = new T.CanvasTexture(c);
    if (T.SRGBColorSpace) tex.colorSpace = T.SRGBColorSpace;
    return tex;
  }
  var cyanGlow = glowTexture("rgba(220,255,255,1)", "rgba(47,243,255,0.55)");
  var pinkGlow = glowTexture("rgba(255,230,245,1)", "rgba(255,45,149,0.6)");
  var goldGlow = glowTexture("rgba(255,255,230,1)", "rgba(255,209,102,0.6)");

  /* ---------------- bike ---------------- */
  var mWhite = new T.MeshStandardMaterial({ color: 0xeaf7ff, metalness: 0.55, roughness: 0.28, emissive: 0x142c44, emissiveIntensity: 0.5 });
  var mDark = new T.MeshStandardMaterial({ color: 0x120a24, metalness: 0.7, roughness: 0.35 });
  var mCyan = new T.MeshStandardMaterial({ color: 0x1bd7ff, emissive: 0x2ff3ff, emissiveIntensity: 2.2, roughness: 0.3 });
  var mPink = new T.MeshStandardMaterial({ color: 0xff2d95, emissive: 0xff2d95, emissiveIntensity: 2.4, roughness: 0.3 });

  var bike = new T.Group();
  /* primitive stand-ins; hidden once the Forge hover bike model has loaded */
  var bikeFallback = new T.Group();
  bike.add(bikeFallback);
  var hull = new T.Mesh(new T.BoxGeometry(1.12, 0.26, 2.35), mWhite);
  hull.position.y = 0.1;
  bikeFallback.add(hull);
  var belly = new T.Mesh(new T.BoxGeometry(0.78, 0.16, 1.9), mDark);
  belly.position.set(0, -0.08, 0.05);
  bikeFallback.add(belly);
  var nose = new T.Mesh(new T.BoxGeometry(0.72, 0.16, 0.7), mPink);
  nose.position.set(0, 0.1, -1.34);
  bikeFallback.add(nose);
  var canopy = new T.Mesh(new T.BoxGeometry(0.46, 0.26, 0.8), mDark);
  canopy.position.set(0, 0.3, 0.2);
  bikeFallback.add(canopy);
  var podL = new T.Mesh(new T.BoxGeometry(0.13, 0.16, 1.75), mCyan);
  podL.position.set(-0.63, 0.03, 0.02);
  bikeFallback.add(podL);
  var podR = podL.clone();
  podR.position.x = 0.63;
  bikeFallback.add(podR);
  var tailBar = new T.Mesh(new T.BoxGeometry(1.16, 0.13, 0.16), mPink);
  tailBar.position.set(0, 0.18, 1.2);
  bikeFallback.add(tailBar);
  var engineL = new T.Mesh(new T.CylinderGeometry(0.11, 0.11, 0.16, 10), mCyan);
  engineL.rotation.x = Math.PI / 2;
  engineL.position.set(-0.3, 0.12, 1.16);
  bikeFallback.add(engineL);
  var engineR = engineL.clone();
  engineR.position.x = 0.3;
  bikeFallback.add(engineR);
  var headlight = new T.Mesh(new T.SphereGeometry(0.09, 10, 8), new T.MeshBasicMaterial({ color: 0xf2ffff }));
  headlight.position.set(0, 0.14, -1.7);
  bikeFallback.add(headlight);

  var hover = new T.Mesh(new T.PlaneGeometry(2.5, 3.4), new T.MeshBasicMaterial({
    map: cyanGlow, transparent: true, opacity: 0.55, blending: T.AdditiveBlending,
    depthWrite: false, color: 0x2ff3ff
  }));
  hover.rotation.x = -Math.PI / 2;
  hover.position.y = -0.62;
  bike.add(hover);

  var bikeLight = new T.PointLight(0x2ff3ff, 1.4, 10, 2);
  bikeLight.position.set(0, 0.5, 0);
  bike.add(bikeLight);

  var bikeShadow = new T.Mesh(new T.PlaneGeometry(1.8, 2.9), new T.MeshBasicMaterial({
    map: glowTexture("rgba(0,0,0,0.75)", "rgba(0,0,0,0.35)"), transparent: true,
    opacity: 0.55, depthWrite: false
  }));
  bikeShadow.rotation.x = -Math.PI / 2;
  bikeShadow.position.y = 0.012;
  scene.add(bikeShadow);

  bike.position.set(0, 0.78, 0);
  bike.scale.setScalar(1.18);
  scene.add(bike);

  var trailGroup = new T.Group();
  scene.add(trailGroup);
  var trails = [];
  var trailColors = [0x2ff3ff, 0xff2d95];
  for (var ti = 0; ti < 2; ti++) {
    var tr = new T.Mesh(new T.PlaneGeometry(0.16, 9), new T.MeshBasicMaterial({
      color: trailColors[ti], transparent: true, opacity: 0.5,
      blending: T.AdditiveBlending, depthWrite: false, fog: true
    }));
    tr.rotation.x = -Math.PI / 2;
    tr.position.set((ti === 0 ? -1 : 1) * 0.55, 0.03, 4.6);
    trailGroup.add(tr);
    trails.push(tr);
  }

  /* ---------------- particles ---------------- */
  var P_MAX = 190;
  var pPos = new Float32Array(P_MAX * 3);
  var pCol = new Float32Array(P_MAX * 3);
  var pVel = new Float32Array(P_MAX * 3);
  var pLife = new Float32Array(P_MAX);
  var pMax = new Float32Array(P_MAX);
  var pBase = [];
  for (var pi = 0; pi < P_MAX; pi++) {
    pPos[pi * 3 + 1] = -999;
    pBase.push(new T.Color(0x2ff3ff));
  }
  var pGeo = new T.BufferGeometry();
  pGeo.setAttribute("position", new T.BufferAttribute(pPos, 3));
  pGeo.setAttribute("color", new T.BufferAttribute(pCol, 3));
  var pMat = new T.PointsMaterial({
    size: 0.36, vertexColors: true, transparent: true, opacity: 0.95,
    blending: T.AdditiveBlending, depthWrite: false, sizeAttenuation: true
  });
  var particles = new T.Points(pGeo, pMat);
  particles.frustumCulled = false;
  scene.add(particles);

  function burst(x, y, z, count, color, power) {
    var col = new T.Color(color);
    var made = 0;
    for (var i = 0; i < P_MAX && made < count; i++) {
      if (pLife[i] > 0) continue;
      pLife[i] = 0.45 + Math.random() * 0.5;
      pMax[i] = pLife[i];
      pPos[i * 3] = x + (Math.random() - 0.5) * 0.5;
      pPos[i * 3 + 1] = y + (Math.random() - 0.5) * 0.4;
      pPos[i * 3 + 2] = z + (Math.random() - 0.5) * 0.5;
      pVel[i * 3] = (Math.random() - 0.5) * power;
      pVel[i * 3 + 1] = Math.random() * power * 0.8;
      pVel[i * 3 + 2] = (Math.random() - 0.5) * power;
      pCol[i * 3] = col.r; pCol[i * 3 + 1] = col.g; pCol[i * 3 + 2] = col.b;
      pBase[i].copy(col);
      made++;
    }
    pGeo.attributes.color.needsUpdate = true;
  }

  function updateParticles(dt) {
    var any = false;
    for (var i = 0; i < P_MAX; i++) {
      if (pLife[i] <= 0) continue;
      any = true;
      pLife[i] -= dt;
      if (pLife[i] <= 0) { pPos[i * 3 + 1] = -999; continue; }
      pVel[i * 3 + 1] -= 9 * dt;
      pPos[i * 3] += pVel[i * 3] * dt;
      pPos[i * 3 + 1] += pVel[i * 3 + 1] * dt;
      pPos[i * 3 + 2] += pVel[i * 3 + 2] * dt;
      var f = pLife[i] / pMax[i];
      pCol[i * 3] = pBase[i].r * f;
      pCol[i * 3 + 1] = pBase[i].g * f;
      pCol[i * 3 + 2] = pBase[i].b * f;
    }
    if (any) {
      pGeo.attributes.position.needsUpdate = true;
      pGeo.attributes.color.needsUpdate = true;
    }
  }

  /* speed streaks */
  var STREAKS = 64;
  var sPos = new Float32Array(STREAKS * 6);
  var sLen = new Float32Array(STREAKS);
  for (var si2 = 0; si2 < STREAKS; si2++) {
    var sx = (Math.random() < 0.5 ? -1 : 1) * (6 + Math.random() * 22);
    var sy = 0.3 + Math.random() * 8;
    var sz = 10 - Math.random() * 230;
    sLen[si2] = 2 + Math.random() * 5;
    sPos[si2 * 6] = sx; sPos[si2 * 6 + 1] = sy; sPos[si2 * 6 + 2] = sz;
    sPos[si2 * 6 + 3] = sx; sPos[si2 * 6 + 4] = sy; sPos[si2 * 6 + 5] = sz + sLen[si2];
  }
  var sGeo = new T.BufferGeometry();
  sGeo.setAttribute("position", new T.BufferAttribute(sPos, 3));
  var streaks = new T.LineSegments(sGeo, new T.LineBasicMaterial({
    color: 0x2ff3ff, transparent: true, opacity: 0.38,
    blending: T.AdditiveBlending, depthWrite: false, fog: true
  }));
  streaks.frustumCulled = false;
  scene.add(streaks);

  /* ---------------- obstacle pools ---------------- */
  var barMat = new T.MeshStandardMaterial({ color: 0x2a0d2e, emissive: 0xff8a00, emissiveIntensity: 1.1, roughness: 0.5 });
  var barTopMat = new T.MeshStandardMaterial({ color: 0xffd166, emissive: 0xffd166, emissiveIntensity: 1.8, roughness: 0.4 });
  var blockMat = new T.MeshStandardMaterial({ color: 0x1a0a30, emissive: 0xff2d95, emissiveIntensity: 0.55, roughness: 0.45, metalness: 0.3 });
  var blockCapMat = new T.MeshStandardMaterial({ color: 0xff2d95, emissive: 0xff2d95, emissiveIntensity: 1.8, roughness: 0.4 });
  var linePink = new T.LineBasicMaterial({ color: 0xff8ac4, transparent: true, opacity: 0.85 });
  var gateMat = new T.MeshStandardMaterial({ color: 0x0d3b4a, emissive: 0x2ff3ff, emissiveIntensity: 2.3, roughness: 0.35, metalness: 0.4 });
  var orbMat = new T.MeshStandardMaterial({ color: 0xffe9a8, emissive: 0xffd166, emissiveIntensity: 2.3, roughness: 0.3 });
  var orbGlowMat = new T.SpriteMaterial({ map: goldGlow, transparent: true, opacity: 0.8, blending: T.AdditiveBlending, depthWrite: false, color: 0xffd166 });

  var barriers = [], blocks = [], gates = [], orbs = [];
  var active = [];

  function makeBar() {
    var g = new T.Group();
    var body = new T.Mesh(new T.BoxGeometry(12.1, 0.55, 0.75), barMat);
    body.position.y = 0.62;
    g.add(body);
    var cap = new T.Mesh(new T.BoxGeometry(12.1, 0.08, 0.8), barTopMat);
    cap.position.y = 0.93;
    g.add(cap);
    for (var i = -1; i <= 1; i++) {
      var chev = new T.Mesh(new T.BoxGeometry(1.5, 0.14, 0.2), barTopMat);
      chev.position.set(i * 3.2, 0.62, -0.42);
      g.add(chev);
    }
    g.visible = false;
    scene.add(g);
    barriers.push(g);
  }
  for (var bi = 0; bi < 10; bi++) makeBar();

  function makeBlock() {
    var g = new T.Group();
    var body = new T.Mesh(new T.BoxGeometry(2.45, 3.1, 1.5), blockMat);
    body.position.y = 1.55;
    g.add(body);
    var cap = new T.Mesh(new T.BoxGeometry(2.55, 0.13, 1.6), blockCapMat);
    cap.position.y = 3.12;
    g.add(cap);
    var edges = new T.LineSegments(new T.EdgesGeometry(new T.BoxGeometry(2.45, 3.1, 1.5)), linePink);
    edges.position.y = 1.55;
    g.add(edges);
    var slot = new T.Mesh(new T.BoxGeometry(0.7, 0.7, 0.12), blockCapMat);
    slot.position.set(0, 1.7, 0.8);
    g.add(slot);
    g.visible = false;
    scene.add(g);
    blocks.push(g);
  }
  for (var li = 0; li < 16; li++) makeBlock();

  function makeGate() {
    var g = new T.Group();
    var arch = new T.Mesh(new T.TorusGeometry(4.6, 0.14, 8, 34, Math.PI), gateMat);
    arch.scale.set(1.33, 0.92, 1);
    arch.position.y = 1.5;
    g.add(arch);
    var postGeo = new T.BoxGeometry(0.24, 1.6, 0.24);
    var pl = new T.Mesh(postGeo, gateMat);
    pl.position.set(-6.12, 0.8, 0);
    g.add(pl);
    var pr = new T.Mesh(postGeo, gateMat);
    pr.position.set(6.12, 0.8, 0);
    g.add(pr);
    var glow = new T.Sprite(new T.SpriteMaterial({
      map: cyanGlow, transparent: true, opacity: 0.35, blending: T.AdditiveBlending,
      depthWrite: false, color: 0x2ff3ff
    }));
    glow.scale.set(9, 7, 1);
    glow.position.y = 2.2;
    g.add(glow);
    g.userData = { fallback: [arch, pl, pr], glow: glow };
    g.visible = false;
    scene.add(g);
    gates.push(g);
  }
  for (var gi = 0; gi < 6; gi++) makeGate();

  function makeOrb() {
    var g = new T.Group();
    var core = new T.Mesh(new T.OctahedronGeometry(0.3, 0), orbMat);
    g.add(core);
    var gl = new T.Sprite(orbGlowMat);
    gl.scale.set(1.9, 1.9, 1);
    g.add(gl);
    g.userData = { fallback: [core], glow: gl };
    g.visible = false;
    scene.add(g);
    orbs.push(g);
  }
  for (var oi = 0; oi < 46; oi++) makeOrb();

  /* ---------------- Model Forge models ----------------
     GLB files built by tools/model-forge/models/neon-ridge.mjs.
     The primitive stand-ins above stay visible if a load fails. */
  var MFR = window.ModelForgeRuntime;
  var bikeLoaded = false, bikeModel = null, bikePlayer = null, cragModel = null;
  var cragInst = null, cragLocal = null;

  function loadForgeModel(file, onReady) {
    if (!MFR || !MFR.load) return;
    MFR.load("models/" + file + ".glb", T).then(onReady).catch(function () { /* keep fallback */ });
  }

  function attachModel(pool, model, kind) {
    for (var i = 0; i < pool.length; i++) {
      var g = pool[i];
      if (g.userData.model) continue;
      var fb = g.userData.fallback || (g.userData.fallback = g.children.slice());
      for (var c = 0; c < fb.length; c++) fb[c].visible = false;
      var inst = model.group.clone(true);
      inst.name = kind + "_model_" + i;
      g.add(inst);
      g.userData.model = inst;
      if (kind === "orb") {
        g.userData.ringA = inst.getObjectByName("ringA");
        g.userData.ringB = inst.getObjectByName("ringB");
        g.userData.coreNode = inst.getObjectByName("core");
      } else if (kind === "block") {
        g.userData.light = inst.getObjectByName("light");
      } else if (kind === "gate") {
        g.userData.beacon = inst.getObjectByName("beacon");
        g.userData.coilL = inst.getObjectByName("coilL");
        g.userData.coilR = inst.getObjectByName("coilR");
      }
    }
  }

  /* All crags share one InstancedMesh: one draw call instead of 34. */
  var _cragM = new T.Matrix4(), _cragQ = new T.Quaternion(), _cragP = new T.Vector3(), _cragS = new T.Vector3(), _cragUp = new T.Vector3(0, 1, 0);
  function updateCragInstances() {
    if (!cragInst) return;
    for (var i = 0; i < mountains.length; i++) {
      var mg = mountains[i], xf = mg.userData.cragXform;
      _cragP.copy(mg.position);
      _cragQ.setFromAxisAngle(_cragUp, xf.rotY);
      _cragS.set(xf.sx, xf.sy, xf.sz);
      _cragM.compose(_cragP, _cragQ, _cragS);
      if (cragLocal) _cragM.multiply(cragLocal);
      cragInst.setMatrixAt(i, _cragM);
    }
    cragInst.instanceMatrix.needsUpdate = true;
  }
  function mountCrags(model) {
    if (cragInst) return;
    model.group.updateMatrixWorld(true);
    var src = null;
    model.group.traverse(function (o) { if (!src && o.isMesh) src = o; });
    if (!src) return;
    cragLocal = src.matrixWorld.clone();
    cragInst = new T.InstancedMesh(src.geometry, src.material, mountains.length);
    cragInst.frustumCulled = false;
    /* Background fill: draw after other opaque objects so the early depth test rejects
       crag pixels hidden by the floor and track (one instanced sort key sits at the origin). */
    cragInst.renderOrder = 2;
    cragInst.name = "crag_instances";
    scene.add(cragInst);
    for (var i = 0; i < mountains.length; i++) {
      var mg = mountains[i], h = mg.userData.h, w = mg.userData.w;
      /* 0.92 footprint: the shoulder spire makes the crag silhouette a little wider than the
         old cone, so trim it to stay inside the cone's screen fill. */
      mg.userData.cragXform = { rotY: Math.random() * Math.PI * 2, sx: (w / 1.5) * 0.92, sy: (h / 7.2) * 0.96, sz: (w / 1.5) * (0.82 + Math.random() * 0.34) * 0.92 };
      mg.userData.cone.visible = false;
      mg.userData.crag = cragInst;
    }
    updateCragInstances();
  }

  /* All Forge models, the hero hover bike included, bake the light rig into their vertex
     colours and draw with MeshBasicMaterial. PBR Standard shading on the bike alone cost
     about 2.3 ms per frame in software WebGL (SwiftShader). */
  function loadBakedModel(file, onReady) {
    loadForgeModel(file, function (model) {
      if (MFR.bakeLit) MFR.bakeLit(model, T, forgeRig());
      onReady(model);
    });
  }
  loadBakedModel("hoverbike", function (model) {
    bikeModel = model;
    bikePlayer = MFR.player(model, T);
    model.group.name = "hoverbike_model";
    bike.add(model.group);
    bikeFallback.visible = false;
    bikeLoaded = true;
    bikePlayer.play(S.mode === "playing" ? "Ride" : "Idle");
  });
  loadBakedModel("block", function (model) { attachModel(blocks, model, "block"); });
  loadBakedModel("bar", function (model) { attachModel(barriers, model, "bar"); });
  loadBakedModel("gate", function (model) { attachModel(gates, model, "gate"); });
  loadBakedModel("orb", function (model) { attachModel(orbs, model, "orb"); });
  loadForgeModel("crag", function (model) {
    cragModel = model;
    /* 40 large background crags: bake the light rig into vertex colours and draw with
       MeshBasicMaterial. Per-fragment PBR over the whole mountain range is the most
       expensive fill in this scene under software WebGL (SwiftShader). */
    if (MFR.bakeLit) MFR.bakeLit(model, T, forgeRig());
    mountCrags(model);
  });

  function pickFree(pool) {
    for (var i = 0; i < pool.length; i++) if (!pool[i].visible) return pool[i];
    return null;
  }

  /* ---------------- game state ---------------- */
  var S = {
    mode: "menu",
    speed: 8,
    dist: 0,
    score: 0,
    energy: 0,
    shield: false,
    lane: 0,
    laneX: 0,
    jumpY: 0,
    vy: 0,
    onGround: true,
    boost: 0,
    invuln: 0,
    shake: 0,
    time: 0,
    deadT: 0,
    spawnAcc: 0,
    gap: 46,
    orbsGot: 0,
    gatesPassed: 0,
    milestone: 0,
    best: 0
  };
  try { S.best = Number(localStorage.getItem("neon-ridge.best") || 0) || 0; } catch (e) {}

  var hudDist = $("dist"), hudScore = $("score"), hudSpeed = $("speed");
  var energyEl = $("energy"), shieldTag = $("shieldTag");
  var toastEl = $("toast"), toastTimer = 0;
  var menu = $("menu"), over = $("over"), pauseScr = $("pause"), hud = $("hud"), touchEl = $("touch");

  function fmt(n) { return String(Math.floor(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ","); }
  function showToast(text, good) {
    toastEl.textContent = text;
    toastEl.className = "show" + (good ? " good" : "");
    toastTimer = 1.8;
  }
  function updateMuteBtn() {
    var muted = window.__arcadeAudio ? window.__arcadeAudio.muted : false;
    ["muteBtn", "menuMute"].forEach(function (id) {
      var el = $(id);
      if (!el) return;
      el.textContent = muted ? "🔇" : "🔊";
      el.setAttribute("aria-label", muted ? "Unmute sound" : "Mute sound");
    });
  }
  function toggleMute() {
    var muted = !(window.__arcadeAudio ? window.__arcadeAudio.muted : false);
    if (window.__arcadeAudio) window.__arcadeAudio.setMuted(muted);
    try { localStorage.setItem("ug.mute", String(muted)); } catch (e) {}
    updateMuteBtn();
    if (!muted) { ensureAudio(); }
  }
  $("menuBest").textContent = fmt(S.best);

  /* ---------------- audio ---------------- */
  var AC = null, master = null, engine = null, arpNext = 0, arpStep = 0;
  function ensureAudio() {
    if (AC) { try { if (AC.state === "suspended") AC.resume(); } catch (e) {} return; }
    var Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    try {
      AC = new Ctx();
      master = AC.createGain();
      master.gain.value = 0.55;
      master.connect(AC.destination);
    } catch (e) { AC = null; }
  }
  function startEngine() {
    if (!AC || engine) return;
    try {
      var g = AC.createGain();
      g.gain.value = 0.0001;
      var f = AC.createBiquadFilter();
      f.type = "lowpass"; f.frequency.value = 420; f.Q.value = 5;
      var o1 = AC.createOscillator(); o1.type = "sawtooth"; o1.frequency.value = 54;
      var o2 = AC.createOscillator(); o2.type = "square"; o2.frequency.value = 55; o2.detune.value = -16;
      o1.connect(f); o2.connect(f); f.connect(g); g.connect(master);
      o1.start(); o2.start();
      g.gain.setTargetAtTime(0.045, AC.currentTime, 0.4);
      engine = { g: g, f: f, o1: o1, o2: o2 };
    } catch (e) { engine = null; }
  }
  function stopEngine() {
    if (!engine || !AC) return;
    var e = engine;
    engine = null;
    try {
      e.g.gain.setTargetAtTime(0.0001, AC.currentTime, 0.06);
      setTimeout(function () { try { e.o1.stop(); e.o2.stop(); } catch (x) {} }, 350);
    } catch (x) {}
  }
  function tone(f1, f2, dur, type, vol) {
    if (!AC) return;
    try {
      var o = AC.createOscillator(), g = AC.createGain();
      o.type = type || "sine";
      o.frequency.setValueAtTime(f1, AC.currentTime);
      if (f2) o.frequency.exponentialRampToValueAtTime(Math.max(30, f2), AC.currentTime + dur);
      g.gain.setValueAtTime(vol || 0.06, AC.currentTime);
      g.gain.exponentialRampToValueAtTime(0.0001, AC.currentTime + dur);
      o.connect(g); g.connect(master);
      o.start(); o.stop(AC.currentTime + dur + 0.03);
    } catch (e) {}
  }
  function noiseHit(dur, vol, cutoff) {
    if (!AC) return;
    try {
      var len = Math.floor(AC.sampleRate * dur);
      var buf = AC.createBuffer(1, len, AC.sampleRate);
      var d = buf.getChannelData(0);
      for (var i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
      var src = AC.createBufferSource(); src.buffer = buf;
      var f = AC.createBiquadFilter(); f.type = "lowpass"; f.frequency.value = cutoff || 900;
      var g = AC.createGain(); g.gain.value = vol || 0.25; g.gain.exponentialRampToValueAtTime(0.0001, AC.currentTime + dur);
      src.connect(f); f.connect(g); g.connect(master);
      src.start();
    } catch (e) {}
  }
  function updateAudio(dt) {
    if (!AC) return;
    if (engine) {
      var eff = S.speed * (S.boost > 0 ? 1.3 : 1);
      var freq = 46 + eff * 1.9 + (S.boost > 0 ? 26 : 0);
      try {
        engine.o1.frequency.setTargetAtTime(freq, AC.currentTime, 0.08);
        engine.o2.frequency.setTargetAtTime(freq * 1.01, AC.currentTime, 0.08);
        engine.f.frequency.setTargetAtTime(300 + eff * 12, AC.currentTime, 0.1);
      } catch (e) {}
    }
    if (S.mode === "playing") {
      if (AC.currentTime > arpNext) {
        arpNext = AC.currentTime + 0.27;
        var scale = [0, 3, 5, 7, 10, 12, 15, 19, 15, 12, 10, 7, 5, 3];
        var n = scale[arpStep++ % scale.length];
        tone(110 * Math.pow(2, n / 12), 110 * Math.pow(2, n / 12), 0.17, "triangle", 0.02);
      }
    }
  }
  updateMuteBtn();
  $("muteBtn").addEventListener("click", toggleMute);
  $("menuMute").addEventListener("click", toggleMute);

  /* ---------------- spawn ---------------- */
  function randLane() { return [-1, 0, 1][Math.floor(Math.random() * 3)]; }

  function spawnBarRow(z) {
    var g = pickFree(barriers);
    if (!g) return;
    g.position.set(0, 0, z);
    g.visible = true;
    active.push({ type: "bar", obj: g, lane: 0, used: false });
  }
  function spawnBlockRow(z) {
    var two = Math.random() < 0.42;
    var gap = randLane();
    var lanes = two ? [-1, 0, 1].filter(function (l) { return l !== gap; }) : [randLane()];
    for (var i = 0; i < lanes.length; i++) {
      var g = pickFree(blocks);
      if (!g) return;
      g.position.set(lanes[i] * 3, 0, z);
      g.visible = true;
      active.push({ type: "block", obj: g, lane: lanes[i], used: false });
    }
  }
  function spawnGateRow(z) {
    var g = pickFree(gates);
    if (!g) return;
    g.position.set(0, 0, z);
    g.visible = true;
    active.push({ type: "gate", obj: g, lane: 0, used: false });
  }
  function spawnOrbRow(z, fixedLane) {
    var lane = fixedLane === undefined ? randLane() : fixedLane;
    var count = 4 + Math.floor(Math.random() * 3);
    for (var i = 0; i < count; i++) {
      var g = pickFree(orbs);
      if (!g) return;
      g.position.set(lane * 3, 1.05, z - i * 2.4);
      g.visible = true;
      active.push({ type: "orb", obj: g, lane: lane, used: false });
    }
  }
  function spawnRow() {
    var z = -150;
    var r = Math.random();
    if (r < 0.17) spawnGateRow(z);
    else if (r < 0.44) spawnBarRow(z);
    else if (r < 0.78) spawnBlockRow(z);
    else spawnOrbRow(z);
  }

  function clearWorld() {
    for (var i = 0; i < active.length; i++) active[i].obj.visible = false;
    active.length = 0;
    for (var b = 0; b < barriers.length; b++) barriers[b].visible = false;
    for (var l = 0; l < blocks.length; l++) blocks[l].visible = false;
    for (var g = 0; g < gates.length; g++) gates[g].visible = false;
    for (var o = 0; o < orbs.length; o++) orbs[o].visible = false;
  }

  /* ---------------- actions ---------------- */
  function laneTo(dir) {
    if (S.mode !== "playing") return;
    var next = S.lane + dir;
    if (next < -1 || next > 1) return;
    S.lane = next;
    noiseHit(0.07, 0.08, 2400);
  }
  function doJump() {
    if (S.mode !== "playing" || !S.onGround) return;
    S.vy = 11.4;
    S.onGround = false;
    S.jumpY = Math.max(S.jumpY, 0.001);
    tone(240, 420, 0.12, "triangle", 0.05);
    burst(S.laneX, 0.2, 0.4, 7, 0x2ff3ff, 3);
  }
  function passGate(o) {
    if (o.used) return;
    o.used = true;
    S.boost = 1.25;
    S.gatesPassed++;
    S.score += 150;
    showToast("BOOST", true);
    tone(280, 980, 0.32, "sawtooth", 0.09);
    noiseHit(0.3, 0.12, 2600);
    burst(S.laneX, 0.9, 0, 18, 0x2ff3ff, 6);
  }
  function collectOrb(o) {
    o.used = true;
    o.obj.visible = false;
    S.orbsGot++;
    S.score += 50;
    S.energy = Math.min(100, S.energy + 10);
    tone(880, 1320, 0.1, "sine", 0.05);
    burst(o.obj.position.x, o.obj.position.y, o.obj.position.z, 6, 0xffd166, 2.4);
    if (S.energy >= 100 && !S.shield) {
      S.energy = 0;
      S.shield = true;
      showToast("SHIELD UP", true);
      tone(440, 1100, 0.28, "triangle", 0.07);
    }
  }
  function crash() {
    if (S.mode !== "playing" || S.invuln > 0) return;
    if (S.shield) {
      S.shield = false;
      S.invuln = 1.3;
      S.shake = 0.8;
      showToast("SHIELD BROKEN");
      noiseHit(0.3, 0.3, 700);
      burst(S.laneX, 1, 0, 26, 0x2ff3ff, 7);
      return;
    }
    S.mode = "dead";
    S.deadT = 0;
    S.vy = 4.5;
    S.shake = 1.4;
    S.boost = 0;
    stopEngine();
    noiseHit(0.55, 0.45, 650);
    tone(180, 40, 0.5, "sawtooth", 0.12);
    burst(S.laneX, 1, 0, 34, 0xff2d95, 9);
    burst(S.laneX, 1, 0, 18, 0xffd166, 6);
    S.best = Math.max(S.best, Math.floor(S.dist));
    try { localStorage.setItem("neon-ridge.best", String(S.best)); } catch (e) {}
    setTimeout(function () {
      if (S.mode !== "dead") return;
      $("finalDist").textContent = fmt(S.dist);
      $("finalScore").textContent = fmt(S.score + Math.floor(S.dist * 10));
      $("bestScore").textContent = fmt(S.best);
      $("menuBest").textContent = fmt(S.best);
      over.classList.remove("hidden");
    }, 750);
  }

  /* ---------------- reset / start ---------------- */
  function startRun() {
    ensureAudio();
    clearWorld();
    S.mode = "playing";
    S.speed = 17;
    S.dist = 0;
    S.score = 0;
    S.energy = 0;
    S.shield = false;
    S.lane = 0;
    S.laneX = 0;
    S.jumpY = 0;
    S.vy = 0;
    S.onGround = true;
    S.boost = 0;
    S.invuln = 0;
    S.shake = 0;
    S.deadT = 0;
    S.spawnAcc = 0;
    S.gap = 46;
    S.orbsGot = 0;
    S.gatesPassed = 0;
    S.milestone = 0;
    S.spawnAcc = 0;
    bike.rotation.set(0, 0, 0);
    bike.position.set(0, 0.78, 0);
    spawnGateRow(-88);
    spawnOrbRow(-46, 0);
    menu.classList.add("hidden");
    over.classList.add("hidden");
    pauseScr.classList.add("hidden");
    hud.classList.remove("hidden");
    if (isTouch) touchEl.classList.remove("hidden");
    startEngine();
    showToast("RIDE", true);
    arpNext = 0;
  }
  $("startBtn").addEventListener("click", startRun);
  $("againBtn").addEventListener("click", startRun);
  $("resumeBtn").addEventListener("click", function () { togglePause(false); });

  function togglePause(force) {
    if (S.mode === "playing" || force === false) {
      S.mode = "paused";
      pauseScr.classList.remove("hidden");
      if (engine) { try { engine.g.gain.setTargetAtTime(0.0001, AC.currentTime, 0.05); } catch (e) {} }
    } else if (S.mode === "paused") {
      S.mode = "playing";
      pauseScr.classList.add("hidden");
      if (engine && AC) { try { engine.g.gain.setTargetAtTime(0.04, AC.currentTime, 0.1); } catch (e) {} }
    }
  }
  $("pauseBtn").addEventListener("click", function () { if (S.mode === "playing") togglePause(); });
  document.addEventListener("visibilitychange", function () {
    if (document.hidden && S.mode === "playing") togglePause();
  });

  /* ---------------- input ---------------- */
  var isTouch = ("ontouchstart" in window) || (window.matchMedia && window.matchMedia("(pointer: coarse)").matches);
  if (isTouch) document.body.classList.add("has-touch");

  window.addEventListener("keydown", function (e) {
    var k = e.key;
    if (k === "ArrowLeft" || k === "a" || k === "A") { laneTo(-1); e.preventDefault(); }
    else if (k === "ArrowRight" || k === "d" || k === "D") { laneTo(1); e.preventDefault(); }
    else if (k === " " || k === "ArrowUp" || k === "w" || k === "W") { doJump(); e.preventDefault(); }
    else if (k === "p" || k === "P" || k === "Escape") { togglePause(); }
    else if (k === "Enter") {
      if (S.mode === "menu" || S.mode === "dead") startRun();
    }
  }, { passive: false });

  var swiped = null;
  canvas.addEventListener("pointerdown", function (e) {
    swiped = { x: e.clientX, y: e.clientY, t: performance.now() };
  });
  canvas.addEventListener("pointerup", function (e) {
    if (!swiped) return;
    var dx = e.clientX - swiped.x, dy = e.clientY - swiped.y;
    var dtms = performance.now() - swiped.t;
    swiped = null;
    if (S.mode !== "playing") return;
    if (Math.abs(dx) > Math.abs(dy) && Math.abs(dx) > 30) laneTo(dx > 0 ? 1 : -1);
    else if (dy < -26 || (Math.abs(dx) < 12 && Math.abs(dy) < 12 && dtms < 320)) doJump();
  });
  canvas.addEventListener("contextmenu", function (e) { e.preventDefault(); });

  function bindHold(el, fn) {
    el.addEventListener("pointerdown", function (e) { e.preventDefault(); e.stopPropagation(); fn(); });
  }
  bindHold($("leftBtn"), function () { laneTo(-1); });
  bindHold($("rightBtn"), function () { laneTo(1); });
  bindHold($("jumpBtn"), doJump);

  window.addEventListener("resize", function () {
    renderer.setSize(window.innerWidth, window.innerHeight, false);
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
  });

  /* ---------------- update ---------------- */
  function update(dt) {
    S.time += dt;
    if (toastTimer > 0) {
      toastTimer -= dt;
      if (toastTimer <= 0) toastEl.className = "";
    }

    var playing = S.mode === "playing";
    var baseSpeed = playing ? Math.min(44, 17 + S.dist * 0.022) : 7;
    var eff = baseSpeed * (S.boost > 0 ? 1.32 : 1);
    if (playing) S.speed = baseSpeed;
    if (S.boost > 0) S.boost -= dt;
    if (S.invuln > 0) S.invuln -= dt;
    if (S.shake > 0) S.shake = Math.max(0, S.shake - dt * 2.4);

    /* lane and jump */
    S.laneX += (S.lane * 3 - S.laneX) * Math.min(1, dt * 15);
    if (!S.onGround || S.jumpY > 0) {
      S.vy -= 31 * dt;
      S.jumpY += S.vy * dt;
      if (S.jumpY <= 0) { S.jumpY = 0; S.vy = 0; S.onGround = true; }
    }

    /* scene motion */
    var move = eff * dt;
    if (playing) {
      S.dist += move * 0.55;
      S.spawnAcc += move;
      S.gap = Math.max(34, 50 - eff * 0.3);
      if (S.spawnAcc >= S.gap) { S.spawnAcc = 0; spawnRow(); }
    } else if (S.mode === "menu") {
      /* slow idle scroll */
    }
    gridTex.offset.y = (gridTex.offset.y + move / 10.5) % 1;

    /* bike visual */
    var bob = S.mode === "menu" ? Math.sin(S.time * 2) * 0.05 : Math.sin(S.time * 9) * 0.025;
    bike.position.set(S.laneX, 0.78 + S.jumpY + bob, 0);
    var laneVel = (S.lane * 3 - S.laneX);
    bike.rotation.z = laneVel * 0.24;
    bike.rotation.y = -laneVel * 0.06;
    bike.rotation.x = (playing ? 0 : 0) + (S.mode === "dead" ? Math.min(1.5, S.deadT * 2.5) : 0);
    hover.material.opacity = 0.42 + Math.sin(S.time * 7) * 0.08 + (S.boost > 0 ? 0.18 : 0);
    bike.visible = S.invuln > 0 ? (Math.sin(S.time * 30) > -0.25) : true;
    hover.scale.set(1 + Math.sin(S.time * 5) * 0.06, 1 + Math.sin(S.time * 5.3) * 0.06, 1);
    bikeShadow.position.set(S.laneX, 0.014, 0);
    var sh = 1 - Math.min(0.65, S.jumpY * 0.3);
    bikeShadow.scale.set(sh, sh, 1);
    bikeShadow.material.opacity = 0.5 * sh;

    /* Forge hover bike animation: Idle on menus and wrecks, Ride while racing */
    if (bikePlayer) {
      var wantClip = playing ? "Ride" : "Idle";
      var clipRate = playing ? (0.8 + Math.min(1, eff / 44) * 0.6) * (S.boost > 0 ? 1.25 : 1) : (S.mode === "dead" ? 0.6 : 1);
      bikePlayer.play(wantClip, { timeScale: clipRate });
      bikePlayer.update(dt);
    }

    trails[0].position.x = -0.55 + (S.laneX * 0.92) * 0.15;
    trails[1].position.x = 0.55 + (S.laneX * 0.92) * 0.15;
    var trailLen = Math.min(1.4, 0.7 + eff * 0.012);
    trails[0].scale.y = trailLen;
    trails[1].scale.y = trailLen;
    trails[0].material.opacity = 0.25 + (S.boost > 0 ? 0.4 : 0.12);
    trails[1].material.opacity = 0.25 + (S.boost > 0 ? 0.4 : 0.12);

    /* streaks */
    var sp = sGeo.attributes.position.array;
    for (var i = 0; i < STREAKS; i++) {
      var dz = (playing ? eff * 2.4 : 10) * dt;
      sp[i * 6 + 2] += dz;
      sp[i * 6 + 5] += dz;
      if (sp[i * 6 + 2] > 13) {
        var nx = (Math.random() < 0.5 ? -1 : 1) * (6 + Math.random() * 22);
        var ny = 0.3 + Math.random() * 8;
        sp[i * 6] = nx; sp[i * 6 + 1] = ny; sp[i * 6 + 2] = -215 - Math.random() * 40;
        sp[i * 6 + 3] = nx; sp[i * 6 + 4] = ny; sp[i * 6 + 5] = sp[i * 6 + 2] + sLen[i];
      }
    }
    sGeo.attributes.position.needsUpdate = true;

    /* mountains scroll and recycle */
    for (var mi2 = 0; mi2 < mountains.length; mi2++) {
      var mm = mountains[mi2];
      mm.position.z += move * 0.9;
      if (mm.position.z > 45) {
        mm.position.z -= 335;
        mm.position.x = (Math.random() < 0.5 ? -1 : 1) * (20 + Math.random() * 30);
      }
    }
    if (cragInst) updateCragInstances();

    /* obstacles */
    for (var oi2 = active.length - 1; oi2 >= 0; oi2--) {
      var o = active[oi2];
      o.obj.position.z += move;
      var z = o.obj.position.z;
      if (z > 16) {
        o.obj.visible = false;
        active.splice(oi2, 1);
        continue;
      }
      var ud = o.obj.userData;
      if (o.type === "block" && ud.light) {
        ud.light.scale.x = 0.86 + Math.sin(S.time * 5 + o.obj.position.x) * 0.14;
      } else if (o.type === "gate" && ud.beacon && z < 40 && z > -110) {
        ud.beacon.rotation.y += dt * 1.6;
        if (ud.coilL && ud.coilR) {
          var cpl = 1 + Math.sin(S.time * 5.4) * 0.12;
          ud.coilL.scale.set(cpl, 1, cpl);
          ud.coilR.scale.set(2 - cpl, 1, 2 - cpl);
        }
      }
      if (o.type === "orb" && !o.used && playing) {
        o.obj.rotation.y += dt * 3;
        if (ud.ringA) {
          ud.ringA.rotation.y += dt * 2.2;
          ud.ringB.rotation.x -= dt * 1.6;
          if (ud.coreNode) {
            ud.coreNode.rotation.y -= dt * 1.1;
            var pl = 1 + Math.sin(S.time * 7 + z) * 0.07;
            ud.coreNode.scale.set(pl, pl, pl);
          }
        }
        var gy = o.obj.position.y + Math.sin(S.time * 3 + z) * 0.12;
        o.obj.position.y = gy;
        if (Math.abs(z) < 1.4 && Math.abs(S.laneX - o.lane * 3) < 1.2 && S.jumpY < 2.2) {
          collectOrb(o);
          active.splice(oi2, 1);
        }
      } else if (o.type === "gate" && !o.used && playing) {
        if (z > -1.2 && z < 1.4) passGate(o);
      } else if (playing && (o.type === "bar" || o.type === "block")) {
        if (Math.abs(z) < 1.15) {
          if (o.type === "bar") {
            if (S.jumpY < 1.2) { crash(); }
          } else {
            if (Math.abs(S.laneX - o.lane * 3) < 1.55 && S.jumpY < 3.05) crash();
          }
        }
      }
    }

    /* particles */
    updateParticles(dt);

    if (playing) {
      if (S.dist - S.milestone >= 250) {
        S.milestone = Math.floor(S.dist / 250) * 250;
        showToast(S.milestone + " m", true);
      }
      if (Math.random() < dt * 8) {
        burst(S.laneX + (Math.random() - 0.5) * 1.4, 0.5 + Math.random() * 0.4, 1.3, 1, 0x2ff3ff, 1.4);
      }
    }

    if (S.mode === "dead") {
      S.deadT += dt;
      S.speed = Math.max(0, S.speed - dt * 26);
    }

    /* camera */
    var k = Math.min(1, dt * 7);
    camera.position.x += (S.laneX * 0.45 - camera.position.x) * k;
    camera.position.y += ((2.95 + S.jumpY * 0.2) - camera.position.y) * k;
    var fovTarget = 72 + Math.max(0, S.speed - 17) * 0.45 + (S.boost > 0 ? 7 : 0);
    camera.fov += (fovTarget - camera.fov) * Math.min(1, dt * 4);
    camera.updateProjectionMatrix();
    camera.lookAt(S.laneX * 0.55, 1.35 + S.jumpY * 0.3, -9);
    if (S.shake > 0.001) {
      var shk = S.shake * S.shake;
      camera.position.x += (Math.random() - 0.5) * shk * 0.8;
      camera.position.y += (Math.random() - 0.5) * shk * 0.6;
      camera.rotation.z += (Math.random() - 0.5) * shk * 0.05;
    }
    sky.position.copy(camera.position);

    /* sound */
    updateAudio(dt);

    /* HUD */
    if (playing || S.mode === "dead") {
      hudDist.textContent = fmt(S.dist);
      hudScore.textContent = fmt(S.score + Math.floor(S.dist * 10));
      hudSpeed.textContent = String(Math.round(eff * 9));
    }
    energyEl.style.width = Math.min(100, S.energy) + "%";
    shieldTag.classList.toggle("hidden", !S.shield);
  }

  /* ---------------- loop ---------------- */
  var last = performance.now();
  function frame(now) {
    var dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (S.mode !== "paused") update(dt);
    renderer.render(scene, camera);
    requestAnimationFrame(frame);
  }

  /* debug hook for smoke tests */
  window.__neonRidge = {
    state: S,
    active: active,
    start: startRun,
    jump: doJump,
    lane: laneTo,
    pause: togglePause,
    crash: crash,
    spawnBarRow: spawnBarRow,
    spawnBlockRow: spawnBlockRow,
    spawnGateRow: spawnGateRow,
    spawnOrbRow: spawnOrbRow,
    bikeLoaded: function () { return bikeLoaded; },
    bikeClip: function () { return bikePlayer ? bikePlayer.current() : ""; },
    bikeModelGroup: function () { return bikeModel ? bikeModel.group : null; },
    obstaclesLoaded: function () {
      return { bar: !!barriers[0].userData.model, block: !!blocks[0].userData.model, gate: !!gates[0].userData.model, orb: !!orbs[0].userData.model, crag: !!mountains[0].userData.crag };
    }
  };

  /* idle menu scene */
  bike.position.set(0, 0.78, 0);
  requestAnimationFrame(function (t) { last = t; frame(t); });
})();
