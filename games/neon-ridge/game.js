/* Neon Ridge — an original 3D endless hover-runner for this arcade.
   Built with the arcade's local three.js and Model Forge GLBs. No external art, fonts or audio. */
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
  scene.fog = new T.Fog(0x260a44, 58, 225);

  var camera = new T.PerspectiveCamera(70, window.innerWidth / window.innerHeight, 0.1, 700);
  camera.position.set(0, 2.35, 4.9);

  var hemi = new T.HemisphereLight(0x8fa8ff, 0x240031, 1.05);
  scene.add(hemi);
  var keyLight = new T.DirectionalLight(0xff6ac1, 1.35);
  keyLight.position.set(-8, 12, 6);
  scene.add(keyLight);
  var rimLight = new T.DirectionalLight(0x2ff3ff, 0.9);
  rimLight.position.set(7, 6, -10);
  scene.add(rimLight);

  /* Light rig for ModelForgeRuntime.bakeLit: the same hemisphere and key lights, in
     linear colour space, so Forge models draw with baked vertex shading. */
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

  function mulberry32(seed) {
    var a = seed >>> 0;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function canvasTex(w, h, draw) {
    var c = document.createElement("canvas");
    c.width = w; c.height = h;
    draw(c.getContext("2d"), w, h);
    var tex = new T.CanvasTexture(c);
    if (T.SRGBColorSpace) tex.colorSpace = T.SRGBColorSpace;
    return tex;
  }

  /* ---------------- sky ---------------- */
  var sky = new T.Mesh(new T.SphereGeometry(340, 32, 16), new T.ShaderMaterial({
    side: T.BackSide, depthWrite: false, fog: false,
    uniforms: {
      topCol: { value: new T.Color(0x04061c) },
      midCol: { value: new T.Color(0x2c0d55) },
      lowCol: { value: new T.Color(0xff2d6a) }
    },
    vertexShader: "varying float vh; void main(){ vh = normalize(position).y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: "uniform vec3 topCol; uniform vec3 midCol; uniform vec3 lowCol; varying float vh;" +
      "void main(){ float h = clamp(vh * 0.5 + 0.5, 0.0, 1.0);" +
      " vec3 c = mix(lowCol, midCol, smoothstep(0.46, 0.60, h));" +
      " c = mix(c, topCol, smoothstep(0.58, 0.94, h));" +
      " float gl = exp(-pow((h - 0.5) * 13.0, 2.0));" +
      " c += vec3(0.42, 0.14, 0.2) * gl;" +
      " gl_FragColor = vec4(c, 1.0); }"
  }));
  sky.frustumCulled = false;
  scene.add(sky);

  var sunTex = canvasTex(256, 256, function (g) {
    var grad = g.createRadialGradient(128, 128, 8, 128, 128, 124);
    grad.addColorStop(0, "#fffbe0");
    grad.addColorStop(0.32, "#ffd166");
    grad.addColorStop(0.58, "#ff4f9a");
    grad.addColorStop(0.84, "rgba(255,45,149,0.5)");
    grad.addColorStop(1, "rgba(255,45,149,0)");
    g.fillStyle = grad;
    g.fillRect(0, 0, 256, 256);
    g.globalCompositeOperation = "destination-out";
    for (var i = 0; i < 9; i++) {
      var y = 116 + i * 13;
      g.fillRect(0, y, 256, 3 + i * 1.2);
    }
  });
  var sun = new T.Sprite(new T.SpriteMaterial({
    map: sunTex, transparent: true, depthWrite: false,
    blending: T.AdditiveBlending, opacity: 0.95, fog: false
  }));
  sun.scale.set(128, 128, 1);
  sun.position.set(-8, 33, -280);
  scene.add(sun);

  var starArr = new Float32Array(480 * 3);
  for (var si = 0; si < 480; si++) {
    var sa = Math.random() * Math.PI * 2;
    var sr = 230 + Math.random() * 90;
    starArr[si * 3] = Math.cos(sa) * sr;
    starArr[si * 3 + 1] = 26 + Math.random() * 220;
    starArr[si * 3 + 2] = Math.sin(sa) * sr - 40;
  }
  var starGeo = new T.BufferGeometry();
  starGeo.setAttribute("position", new T.BufferAttribute(starArr, 3));
  var stars = new T.Points(starGeo, new T.PointsMaterial({
    color: 0xbfe9ff, size: 1.5, sizeAttenuation: true, transparent: true,
    opacity: 0.8, depthWrite: false, fog: false
  }));
  stars.frustumCulled = false;
  scene.add(stars);

  /* distant synthwave skyline (one textured plane) */
  var skylineTex = canvasTex(1024, 256, function (g) {
    var rnd = mulberry32(991);
    var x = 0;
    while (x < 1024) {
      var w = 18 + rnd() * 46;
      var h = 36 + rnd() * 170;
      g.fillStyle = rnd() < 0.5 ? "#170b34" : "#1e0f42";
      g.fillRect(x, 256 - h, w, h);
      if (rnd() < 0.32) {
        g.fillRect(x + w * 0.5 - 1, 256 - h - 18, 2, 18);
        g.fillStyle = "#ff2d95";
        g.fillRect(x + w * 0.5 - 2, 256 - h - 22, 4, 4);
      }
      for (var wy = 256 - h + 8; wy < 248; wy += 10) {
        for (var wx = x + 4; wx < x + w - 4; wx += 8) {
          if (rnd() < 0.3) {
            var q = rnd();
            g.fillStyle = q < 0.45 ? "rgba(47,243,255,0.85)" : (q < 0.8 ? "rgba(255,45,149,0.8)" : "rgba(255,209,102,0.8)");
            g.fillRect(wx, wy, 3, 4);
          }
        }
      }
      x += w + 2 + rnd() * 10;
    }
  });
  var skyline = new T.Mesh(new T.PlaneGeometry(480, 80), new T.MeshBasicMaterial({
    map: skylineTex, transparent: true, depthWrite: false, fog: false
  }));
  skyline.position.set(0, 29, -238);
  scene.add(skyline);

  /* two silhouette ridge layers behind the play field */
  function makeRidge(z, baseH, amp, color, seed) {
    var rnd = mulberry32(seed);
    var pts = [];
    for (var x = -340; x <= 340; x += 16) {
      var h = baseH + Math.sin(x * 0.045 + seed) * amp * 0.3 + rnd() * amp;
      pts.push([x, h]);
    }
    var pos = [], col = [];
    var c = new T.Color(color);
    for (var i = 0; i < pts.length - 1; i++) {
      var a = pts[i], b = pts[i + 1];
      pos.push(a[0], -8, z, b[0], -8, z, b[0], b[1], z);
      pos.push(a[0], -8, z, b[0], b[1], z, a[0], a[1], z);
      for (var k = 0; k < 6; k++) col.push(c.r, c.g, c.b);
    }
    var geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
    geo.setAttribute("color", new T.Float32BufferAttribute(col, 3));
    var m = new T.Mesh(geo, new T.MeshBasicMaterial({ vertexColors: true, fog: false }));
    m.frustumCulled = false;
    return m;
  }
  scene.add(makeRidge(-256, 14, 26, 0x241050, 7));
  scene.add(makeRidge(-212, 9, 18, 0x180a36, 23));

  /* ---------------- floor and road ---------------- */
  var floorTex = canvasTex(256, 256, function (g) {
    g.fillStyle = "#06010e";
    g.fillRect(0, 0, 256, 256);
    g.strokeStyle = "rgba(139,92,255,0.42)";
    g.lineWidth = 2;
    for (var i = 0; i <= 256; i += 32) {
      g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 256); g.stroke();
      g.beginPath(); g.moveTo(0, i); g.lineTo(256, i); g.stroke();
    }
    g.strokeStyle = "rgba(47,243,255,0.22)";
    g.lineWidth = 3;
    g.strokeRect(0, 0, 256, 256);
  });
  floorTex.wrapS = floorTex.wrapT = T.RepeatWrapping;
  floorTex.repeat.set(26, 24);
  var floor = new T.Mesh(
    new T.PlaneGeometry(520, 470),
    new T.MeshBasicMaterial({ map: floorTex, color: 0xffffff, fog: true })
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, -0.08, -205);
  scene.add(floor);

  var roadTex = canvasTex(512, 1024, function (g) {
    g.fillStyle = "#0a0420";
    g.fillRect(0, 0, 512, 1024);
    for (var i = 0; i < 1400; i++) {
      g.fillStyle = "rgba(" + (110 + Math.random() * 90 | 0) + "," + (80 + Math.random() * 70 | 0) + ",210," + (0.02 + Math.random() * 0.05).toFixed(3) + ")";
      g.fillRect(Math.random() * 512, Math.random() * 1024, 2 + Math.random() * 3, 2 + Math.random() * 3);
    }
    g.strokeStyle = "rgba(139,92,255,0.14)";
    g.lineWidth = 2;
    for (var y = 0; y <= 1024; y += 128) { g.beginPath(); g.moveTo(0, y); g.lineTo(512, y); g.stroke(); }
    /* curbs: alternating cyan / pink kerbs on both sides */
    for (var k = 0; k < 8; k++) {
      g.fillStyle = k % 2 ? "#ff2d95" : "#2ff3ff";
      g.fillRect(0, k * 128, 24, 128);
      g.fillRect(488, k * 128, 24, 128);
    }
    g.fillStyle = "rgba(0,0,0,0.4)";
    g.fillRect(24, 0, 5, 1024);
    g.fillRect(483, 0, 5, 1024);
    g.fillStyle = "rgba(47,243,255,0.9)";
    g.fillRect(44, 0, 5, 1024);
    g.fillStyle = "rgba(255,45,149,0.9)";
    g.fillRect(463, 0, 5, 1024);
    g.fillStyle = "rgba(234,247,255,0.78)";
    for (var d = 0; d < 4; d++) {
      g.fillRect(168, d * 256 + 36, 7, 136);
      g.fillRect(337, d * 256 + 36, 7, 136);
    }
    var gr = g.createLinearGradient(0, 0, 512, 0);
    gr.addColorStop(0, "rgba(47,243,255,0.10)");
    gr.addColorStop(0.5, "rgba(0,0,0,0)");
    gr.addColorStop(1, "rgba(255,45,149,0.10)");
    g.fillStyle = gr;
    g.fillRect(24, 0, 464, 1024);
  });
  roadTex.wrapS = roadTex.wrapT = T.RepeatWrapping;
  roadTex.repeat.set(1, 14);
  roadTex.anisotropy = 4;
  var track = new T.Mesh(
    new T.PlaneGeometry(13, 420),
    new T.MeshBasicMaterial({ map: roadTex, color: 0xffffff, fog: true })
  );
  track.rotation.x = -Math.PI / 2;
  track.position.set(0, 0, -195);
  scene.add(track);

  var railMat = new T.MeshBasicMaterial({ color: 0x3a1668, fog: true });
  var railL = new T.Mesh(new T.BoxGeometry(0.22, 0.42, 420), railMat);
  railL.position.set(-6.72, 0.1, -195);
  scene.add(railL);
  var railR = railL.clone();
  railR.position.x = 6.72;
  scene.add(railR);

  var edgeLMat = new T.MeshBasicMaterial({ color: 0x2ff3ff, transparent: true, opacity: 0.7, fog: true });
  var edgeL = new T.Mesh(new T.PlaneGeometry(0.09, 420), edgeLMat);
  edgeL.rotation.x = -Math.PI / 2;
  edgeL.position.set(-6.36, 0.025, -195);
  scene.add(edgeL);
  var edgeR = new T.Mesh(new T.PlaneGeometry(0.09, 420), new T.MeshBasicMaterial({ color: 0xff2d95, transparent: true, opacity: 0.7, fog: true }));
  edgeR.rotation.x = -Math.PI / 2;
  edgeR.position.set(6.36, 0.025, -195);
  scene.add(edgeR);

  /* ---------------- glow textures ---------------- */
  function glowTexture(inner, mid) {
    return canvasTex(128, 128, function (g) {
      var grd = g.createRadialGradient(64, 64, 1, 64, 64, 62);
      grd.addColorStop(0, inner);
      grd.addColorStop(0.35, mid);
      grd.addColorStop(1, "rgba(0,0,0,0)");
      g.fillStyle = grd;
      g.fillRect(0, 0, 128, 128);
    });
  }
  var cyanGlow = glowTexture("rgba(220,255,255,1)", "rgba(47,243,255,0.55)");
  var pinkGlow = glowTexture("rgba(255,230,245,1)", "rgba(255,45,149,0.6)");
  var goldGlow = glowTexture("rgba(255,255,230,1)", "rgba(255,209,102,0.6)");

  /* ---------------- roadside neon pylons (two instanced meshes) ---------------- */
  var PYLON_N = 52;
  var pylonZ = new Float32Array(PYLON_N), pylonX = new Float32Array(PYLON_N);
  var pylonPosts, pylonLamps;
  (function () {
    var postGeo = new T.BoxGeometry(0.16, 3.4, 0.16);
    var lampGeo = new T.BoxGeometry(0.66, 0.14, 0.34);
    var postMat = new T.MeshBasicMaterial({ color: 0x2a1450, fog: true });
    var lampMat = new T.MeshBasicMaterial({ color: 0xffffff, fog: false });
    pylonPosts = new T.InstancedMesh(postGeo, postMat, PYLON_N);
    pylonLamps = new T.InstancedMesh(lampGeo, lampMat, PYLON_N);
    pylonPosts.frustumCulled = false;
    pylonLamps.frustumCulled = false;
    scene.add(pylonPosts);
    scene.add(pylonLamps);
    var cyan = new T.Color(0x2ff3ff), pink = new T.Color(0xff2d95);
    var d = new T.Object3D();
    for (var i = 0; i < PYLON_N; i++) {
      var side = i % 2 === 0 ? -1 : 1;
      var idx = Math.floor(i / 2);
      pylonX[i] = side * 7.55;
      pylonZ[i] = 27 - idx * 13;
      d.position.set(pylonX[i], 1.7, pylonZ[i]); d.updateMatrix();
      pylonPosts.setMatrixAt(i, d.matrix);
      d.position.set(pylonX[i], 3.5, pylonZ[i]); d.updateMatrix();
      pylonLamps.setMatrixAt(i, d.matrix);
      pylonLamps.setColorAt(i, side < 0 ? cyan : pink);
    }
    pylonLamps.instanceColor.needsUpdate = true;
  })();

  /* ---------------- neon billboards ---------------- */
  function signTex(title, sub, accent, accent2) {
    return canvasTex(512, 256, function (g) {
      g.fillStyle = "#0b0320";
      g.fillRect(0, 0, 512, 256);
      g.fillStyle = "rgba(255,255,255,0.03)";
      for (var y = 0; y < 256; y += 6) g.fillRect(0, y, 512, 2);
      g.strokeStyle = accent;
      g.lineWidth = 8;
      g.shadowColor = accent;
      g.shadowBlur = 18;
      g.strokeRect(10, 10, 492, 236);
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.font = "900 82px Trebuchet MS, Verdana, Arial, sans-serif";
      g.shadowColor = accent;
      g.shadowBlur = 26;
      g.fillStyle = "#ffffff";
      g.fillText(title, 256, 102);
      g.font = "800 38px Trebuchet MS, Verdana, Arial, sans-serif";
      g.shadowColor = accent2;
      g.shadowBlur = 18;
      g.fillStyle = accent2;
      g.fillText(sub, 256, 184);
    });
  }
  var billboards = [];
  function addSign(tex, x, z, w, h, y) {
    var m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map: tex, fog: true }));
    m.position.set(x, y || 5.8, z);
    m.rotation.y = x > 0 ? -0.62 : 0.62;
    scene.add(m);
    billboards.push(m);
  }
  addSign(signTex("NEON", "RIDGE", "#2ff3ff", "#ff2d95"), 14.5, 4, 8.6, 4.3);
  addSign(signTex("RIDE", "THE LIGHT", "#ff2d95", "#2ff3ff"), -14.5, -56, 8.6, 4.3);
  addSign(signTex("SHIELD", "COLLECT ORBS", "#ffd166", "#2ff3ff"), 15, -118, 9, 4.5);
  addSign(signTex("BOOST", "HIT THE GATE", "#2ff3ff", "#ffd166"), -14.5, -178, 8.6, 4.3);

  /* ---------------- crags (instanced) ---------------- */
  var mountains = [];
  function addCrag(near, x, z) {
    var h = near ? 3.2 + Math.random() * 4.2 : 13 + Math.random() * 26;
    var w = near ? 2.2 + Math.random() * 1.8 : 6 + Math.random() * 11;
    mountains.push({
      near: near, x: x, z: z, h: h, w: w,
      rot: Math.random() * Math.PI * 2,
      sx: w / 3.4, sy: h / 7.3,
      sz: near ? (w / 3.4) * (0.7 + Math.random() * 0.5) : (w / 3.4) * (0.8 + Math.random() * 0.4),
      userData: { crag: null }
    });
  }
  for (var mi = 0; mi < 30; mi++) addCrag(false, (Math.random() < 0.5 ? -1 : 1) * (21 + Math.random() * 32), 30 - Math.random() * 360);
  for (var ni = 0; ni < 18; ni++) addCrag(true, (Math.random() < 0.5 ? -1 : 1) * (10.4 + Math.random() * 5.5), 20 - Math.random() * 340);

  var cragInsts = [];
  var _cragM = new T.Matrix4(), _cragM2 = new T.Matrix4(), _cragQ = new T.Quaternion(), _cragP = new T.Vector3(), _cragS = new T.Vector3(), _cragUp = new T.Vector3(0, 1, 0);
  function updateCragInstances() {
    if (!cragInsts.length) return;
    for (var i = 0; i < mountains.length; i++) {
      var c = mountains[i];
      _cragP.set(c.x, -2.5, c.z);
      _cragQ.setFromAxisAngle(_cragUp, c.rot);
      _cragS.set(c.sx, c.sy, c.sz);
      _cragM.compose(_cragP, _cragQ, _cragS);
      for (var k = 0; k < cragInsts.length; k++) {
        _cragM2.multiplyMatrices(_cragM, cragInsts[k].local);
        cragInsts[k].inst.setMatrixAt(i, _cragM2);
      }
    }
    for (var j = 0; j < cragInsts.length; j++) cragInsts[j].inst.instanceMatrix.needsUpdate = true;
  }
  function mountCrags(model) {
    if (cragInsts.length) return;
    model.group.updateMatrixWorld(true);
    var meshes = [];
    model.group.traverse(function (o) { if (o.isMesh) meshes.push(o); });
    if (!meshes.length) return;
    var tints = [new T.Color(0x2ff3ff), new T.Color(0xff2d95), new T.Color(0x9a6bff)];
    for (var m = 0; m < meshes.length; m++) {
      var src = meshes[m];
      var inst = new T.InstancedMesh(src.geometry, src.material, mountains.length);
      inst.frustumCulled = false;
      inst.renderOrder = 2;
      inst.name = "crag_instances_" + (src.material.name || m);
      var isCrystal = /crystal/i.test(src.material.name || "");
      if (isCrystal) {
        for (var ci = 0; ci < mountains.length; ci++) inst.setColorAt(ci, tints[Math.floor(Math.random() * tints.length)]);
        if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
      }
      scene.add(inst);
      cragInsts.push({ inst: inst, local: src.matrixWorld.clone(), crystal: isCrystal });
    }
    for (var j = 0; j < mountains.length; j++) mountains[j].userData.crag = cragInsts[0].inst;
    updateCragInstances();
  }

  /* ---------------- hover bike ---------------- */
  var BIKE_SCALE = 1.4;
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
  var canopyF = new T.Mesh(new T.BoxGeometry(0.46, 0.26, 0.8), mDark);
  canopyF.position.set(0, 0.3, 0.2);
  bikeFallback.add(canopyF);
  var podLF = new T.Mesh(new T.BoxGeometry(0.13, 0.16, 1.75), mCyan);
  podLF.position.set(-0.63, 0.03, 0.02);
  bikeFallback.add(podLF);
  var podRF = podLF.clone();
  podRF.position.x = 0.63;
  bikeFallback.add(podRF);
  var tailBarF = new T.Mesh(new T.BoxGeometry(1.16, 0.13, 0.16), mPink);
  tailBarF.position.set(0, 0.18, 1.2);
  bikeFallback.add(tailBarF);
  var engineLF = new T.Mesh(new T.CylinderGeometry(0.11, 0.11, 0.16, 10), mCyan);
  engineLF.rotation.x = Math.PI / 2;
  engineLF.position.set(-0.3, 0.12, 1.16);
  bikeFallback.add(engineLF);
  var engineRF = engineLF.clone();
  engineRF.position.x = 0.3;
  bikeFallback.add(engineRF);
  var headlightF = new T.Mesh(new T.SphereGeometry(0.09, 10, 8), new T.MeshBasicMaterial({ color: 0xf2ffff }));
  headlightF.position.set(0, 0.14, -1.7);
  bikeFallback.add(headlightF);

  var hover = new T.Mesh(new T.PlaneGeometry(2.9, 3.8), new T.MeshBasicMaterial({
    map: cyanGlow, transparent: true, opacity: 0.55, blending: T.AdditiveBlending,
    depthWrite: false, color: 0x2ff3ff, fog: false
  }));
  hover.rotation.x = -Math.PI / 2;
  hover.position.y = -0.6;
  bike.add(hover);
  var hover2 = new T.Mesh(new T.PlaneGeometry(3.6, 4.6), new T.MeshBasicMaterial({
    map: pinkGlow, transparent: true, opacity: 0.3, blending: T.AdditiveBlending,
    depthWrite: false, color: 0xff2d95, fog: false
  }));
  hover2.rotation.x = -Math.PI / 2;
  hover2.position.y = -0.64;
  bike.add(hover2);

  /* thruster flames */
  var flameGeo = new T.ConeGeometry(0.17, 1.3, 8, 1, true);
  flameGeo.rotateX(Math.PI / 2);
  flameGeo.translate(0, 0, 0.65);
  var flameMat = new T.MeshBasicMaterial({
    color: 0x2ff3ff, transparent: true, opacity: 0.85, blending: T.AdditiveBlending,
    depthWrite: false, fog: false, side: T.DoubleSide
  });
  var flameL = new T.Mesh(flameGeo, flameMat);
  flameL.position.set(-0.295, 0.115, 1.24);
  bike.add(flameL);
  var flameR = new T.Mesh(flameGeo, flameMat);
  flameR.position.set(0.295, 0.115, 1.24);
  bike.add(flameR);

  function addGlowSprite(parent, tex, color, x, y, z, sx, sy, op) {
    var sp = new T.Sprite(new T.SpriteMaterial({
      map: tex, color: color, transparent: true, opacity: op,
      blending: T.AdditiveBlending, depthWrite: false, fog: false
    }));
    sp.position.set(x, y, z);
    sp.scale.set(sx, sy, 1);
    parent.add(sp);
    return sp;
  }
  var thrusterGlowL = addGlowSprite(bike, cyanGlow, 0x2ff3ff, -0.295, 0.115, 1.44, 0.7, 0.7, 0.55);
  var thrusterGlowR = addGlowSprite(bike, cyanGlow, 0x2ff3ff, 0.295, 0.115, 1.44, 0.7, 0.7, 0.55);
  var headGlow = addGlowSprite(bike, cyanGlow, 0xbff8ff, 0, 0.06, -1.62, 0.6, 0.6, 0.55);

  /* shield aura rings */
  var auraMat = new T.MeshBasicMaterial({ color: 0x2ff3ff, transparent: true, opacity: 0.7, blending: T.AdditiveBlending, depthWrite: false, fog: false });
  var aura = new T.Group();
  var aura1 = new T.Mesh(new T.TorusGeometry(1.28, 0.045, 6, 28), auraMat);
  aura1.rotation.x = Math.PI / 2;
  aura1.position.y = 0.12;
  aura.add(aura1);
  var aura2 = new T.Mesh(new T.TorusGeometry(1.06, 0.03, 6, 24), auraMat);
  aura2.rotation.x = Math.PI / 2 + 0.38;
  aura2.position.y = 0.3;
  aura.add(aura2);
  aura.visible = false;
  bike.add(aura);

  var bikeShadow = new T.Mesh(new T.PlaneGeometry(2.1, 3.3), new T.MeshBasicMaterial({
    map: glowTexture("rgba(0,0,0,0.8)", "rgba(0,0,0,0.4)"), transparent: true,
    opacity: 0.55, depthWrite: false
  }));
  bikeShadow.rotation.x = -Math.PI / 2;
  bikeShadow.position.y = 0.012;
  scene.add(bikeShadow);

  bike.position.set(0, 0.78, 0);
  bike.scale.setScalar(BIKE_SCALE);
  scene.add(bike);

  var trailGroup = new T.Group();
  scene.add(trailGroup);
  var trails = [];
  var trailColors = [0x2ff3ff, 0xff2d95];
  for (var ti = 0; ti < 2; ti++) {
    var tr = new T.Mesh(new T.PlaneGeometry(0.2, 9), new T.MeshBasicMaterial({
      color: trailColors[ti], transparent: true, opacity: 0.5,
      blending: T.AdditiveBlending, depthWrite: false, fog: true
    }));
    tr.rotation.x = -Math.PI / 2;
    tr.position.set((ti === 0 ? -1 : 1) * 0.82, 0.03, 5.6);
    trailGroup.add(tr);
    trails.push(tr);
  }

  /* ---------------- particles ---------------- */
  var P_MAX = 220;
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

  /* ambient drifting embers */
  var EMBERS = 80;
  var ePos = new Float32Array(EMBERS * 3);
  var eCol = new Float32Array(EMBERS * 3);
  for (var ei = 0; ei < EMBERS; ei++) {
    ePos[ei * 3] = (Math.random() - 0.5) * 64;
    ePos[ei * 3 + 1] = 0.4 + Math.random() * 15;
    ePos[ei * 3 + 2] = 12 - Math.random() * 150;
    var ecol = Math.random() < 0.55 ? new T.Color(0x2ff3ff) : (Math.random() < 0.6 ? new T.Color(0xff2d95) : new T.Color(0xffd166));
    eCol[ei * 3] = ecol.r; eCol[ei * 3 + 1] = ecol.g; eCol[ei * 3 + 2] = ecol.b;
  }
  var eGeo = new T.BufferGeometry();
  eGeo.setAttribute("position", new T.BufferAttribute(ePos, 3));
  eGeo.setAttribute("color", new T.BufferAttribute(eCol, 3));
  var embers = new T.Points(eGeo, new T.PointsMaterial({
    size: 0.3, vertexColors: true, transparent: true, opacity: 0.8,
    blending: T.AdditiveBlending, depthWrite: false, sizeAttenuation: true, fog: false
  }));
  embers.frustumCulled = false;
  scene.add(embers);

  /* speed streaks */
  var STREAKS = 64;
  var sPos = new Float32Array(STREAKS * 6);
  var sLen = new Float32Array(STREAKS);
  for (var si2 = 0; si2 < STREAKS; si2++) {
    var sx = (Math.random() < 0.5 ? -1 : 1) * (6 + Math.random() * 24);
    var sy = 0.3 + Math.random() * 9;
    var sz = 10 - Math.random() * 230;
    sLen[si2] = 2 + Math.random() * 5;
    sPos[si2 * 6] = sx; sPos[si2 * 6 + 1] = sy; sPos[si2 * 6 + 2] = sz;
    sPos[si2 * 6 + 3] = sx; sPos[si2 * 6 + 4] = sy; sPos[si2 * 6 + 5] = sz + sLen[si2];
  }
  var sGeo = new T.BufferGeometry();
  sGeo.setAttribute("position", new T.BufferAttribute(sPos, 3));
  var streakMat = new T.LineBasicMaterial({
    color: 0x2ff3ff, transparent: true, opacity: 0.38,
    blending: T.AdditiveBlending, depthWrite: false, fog: true
  });
  var streaks = new T.LineSegments(sGeo, streakMat);
  streaks.frustumCulled = false;
  scene.add(streaks);

  /* ---------------- obstacle pools (primitive stand-ins until Forge GLBs load) ---------------- */
  var barMat = new T.MeshStandardMaterial({ color: 0x2a0d2e, emissive: 0xff8a00, emissiveIntensity: 1.1, roughness: 0.5 });
  var barTopMat = new T.MeshStandardMaterial({ color: 0xffd166, emissive: 0xffd166, emissiveIntensity: 1.8, roughness: 0.4 });
  var blockMat = new T.MeshStandardMaterial({ color: 0x1a0a30, emissive: 0xff2d95, emissiveIntensity: 0.55, roughness: 0.45, metalness: 0.3 });
  var blockCapMat = new T.MeshStandardMaterial({ color: 0xff2d95, emissive: 0xff2d95, emissiveIntensity: 1.8, roughness: 0.4 });
  var linePink = new T.LineBasicMaterial({ color: 0xff8ac4, transparent: true, opacity: 0.85 });
  var gateMat = new T.MeshStandardMaterial({ color: 0x0d3b4a, emissive: 0x2ff3ff, emissiveIntensity: 2.3, roughness: 0.35, metalness: 0.4 });
  var orbMat = new T.MeshStandardMaterial({ color: 0xffe9a8, emissive: 0xffd166, emissiveIntensity: 2.3, roughness: 0.3 });
  var orbGlowMat = new T.SpriteMaterial({ map: goldGlow, transparent: true, opacity: 0.8, blending: T.AdditiveBlending, depthWrite: false, color: 0xffd166, fog: false });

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
      depthWrite: false, color: 0x2ff3ff, fog: false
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

  /* ---------------- Model Forge models ---------------- */
  var MFR = window.ModelForgeRuntime;
  var bikeLoaded = false, bikeModel = null, bikePlayer = null;
  var cragModel = null;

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

  /* Every Forge model bakes the light rig into vertex colours and draws with
     MeshBasicMaterial so software WebGL stays fast. */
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
    if (MFR.bakeLit) MFR.bakeLit(model, T, forgeRig());
    mountCrags(model);
  });

  function pickFree(pool) {
    for (var i = 0; i < pool.length; i++) if (!pool[i].visible) return pool[i];
    return null;
  }

  /* ---------------- game state ---------------- */
  var INTRO_DUR = 1.9;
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
    nearMisses: 0,
    milestone: 0,
    best: 0,
    intro: 0,
    introPhase: 0,
    combo: 0,
    comboT: 0,
    nearCool: 0,
    squash: 0,
    newBest: false
  };
  try { S.best = Number(localStorage.getItem("neon-ridge.best") || 0) || 0; } catch (e) {}

  var hudDist = $("dist"), hudScore = $("score"), hudSpeed = $("speed");
  var energyEl = $("energy"), shieldTag = $("shieldTag");
  var comboEl = $("combo"), comboVal = $("comboVal");
  var boostTag = $("boostTag");
  var toastEl = $("toast"), toastTimer = 0;
  var introEl = $("intro"), introTxt = $("introTxt");
  var menu = $("menu"), over = $("over"), pauseScr = $("pause"), hud = $("hud"), touchEl = $("touch");
  var newBestEl = $("newBest");

  function fmt(n) { return String(Math.floor(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ","); }
  function showToast(text, good, dur) {
    toastEl.textContent = text;
    toastEl.className = "show" + (good ? " good" : "");
    toastTimer = dur || 1.8;
  }
  function comboMult() { return Math.min(5, Math.max(1, S.combo)); }
  function updateComboHud(pop) {
    if (S.combo >= 2) {
      comboEl.classList.add("show");
      comboVal.textContent = "x" + comboMult();
      if (pop) {
        comboEl.classList.remove("pop");
        void comboEl.offsetWidth;
        comboEl.classList.add("pop");
      }
    } else {
      comboEl.classList.remove("show");
    }
  }
  function comboTick() {
    S.combo = Math.min(99, S.combo + 1);
    S.comboT = 2.8;
    updateComboHud(true);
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
      if (window.__arcadeAudio && window.__arcadeAudio.muted) master.gain.value = 0;
      master.connect(AC.destination);
      arpNext = 0;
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
    if (S.mode === "playing" && S.intro <= 0) {
      if (AC.currentTime > arpNext) {
        arpNext = AC.currentTime + (S.boost > 0 ? 0.19 : 0.27);
        var scale = [0, 3, 5, 7, 10, 12, 15, 19, 15, 12, 10, 7, 5, 3];
        var n = scale[arpStep % scale.length];
        var f = 110 * Math.pow(2, n / 12);
        tone(f, f, 0.17, "triangle", 0.022);
        if (arpStep % 2 === 0) tone(f / 2, f / 2, 0.24, "sawtooth", 0.014);
        if (arpStep % 4 === 0) noiseHit(0.05, 0.045, 220);
        arpStep++;
      }
    } else if (S.mode === "menu") {
      if (AC.currentTime > arpNext) {
        arpNext = AC.currentTime + 0.62;
        var msc = [0, 7, 12, 15, 12, 7, 3, 10];
        var mn = msc[arpStep % msc.length];
        var mf = 220 * Math.pow(2, mn / 12);
        tone(mf, mf, 0.55, "sine", 0.018);
        tone(mf / 2, mf / 2, 0.7, "triangle", 0.014);
        arpStep++;
      }
    }
  }
  updateMuteBtn();
  $("muteBtn").addEventListener("click", toggleMute);
  $("menuMute").addEventListener("click", toggleMute);

  /* ---------------- spawn ---------------- */
  function randLane() { return [-1, 0, 1][Math.floor(Math.random() * 3)]; }
  var lastRow = { type: "", gapLane: 0 };

  function spawnBarRow(z) {
    var g = pickFree(barriers);
    if (!g) return;
    g.position.set(0, 0, z);
    g.visible = true;
    active.push({ type: "bar", obj: g, lane: 0, used: false, prevZ: z });
  }
  function spawnBlockRow(z, fixedGap) {
    var two = Math.random() < 0.42;
    var gap = fixedGap === undefined ? randLane() : fixedGap;
    var lanes = two ? [-1, 0, 1].filter(function (l) { return l !== gap; }) : [randLane()];
    for (var i = 0; i < lanes.length; i++) {
      var g = pickFree(blocks);
      if (!g) return;
      g.position.set(lanes[i] * 3, 0, z);
      g.visible = true;
      active.push({ type: "block", obj: g, lane: lanes[i], used: false, prevZ: z });
    }
  }
  function spawnGateRow(z) {
    var g = pickFree(gates);
    if (!g) return;
    g.position.set(0, 0, z);
    g.visible = true;
    active.push({ type: "gate", obj: g, lane: 0, used: false, prevZ: z });
  }
  function spawnOrbRow(z, fixedLane) {
    var lane = fixedLane === undefined ? randLane() : fixedLane;
    var count = 4 + Math.floor(Math.random() * 3);
    for (var i = 0; i < count; i++) {
      var g = pickFree(orbs);
      if (!g) return;
      g.position.set(lane * 3, 1.05, z - i * 2.4);
      g.visible = true;
      active.push({ type: "orb", obj: g, lane: lane, used: false, prevZ: g.position.z });
    }
  }
  function spawnRow() {
    var z = -150;
    var r = Math.random();
    var type;
    if (r < 0.16) type = "gate";
    else if (r < 0.42) type = "bar";
    else if (r < 0.76) type = "block";
    else type = "orb";
    /* fairness: never stack two bars, and keep the previous safe lane open on block rows */
    if (type === "bar" && lastRow.type === "bar") type = lastRow.gapLane === 0 ? "block" : "orb";
    if (type === "block") {
      var gap = randLane();
      if (lastRow.type === "block" && Math.random() < 0.65) gap = lastRow.gapLane;
      var two = Math.random() < 0.42;
      if (!two) {
        /* single block: keep it away from the previous row's safe lane when possible */
        var lane = randLane();
        if (lastRow.type === "block" && lane !== lastRow.gapLane) gap = lane;
        spawnBlockRow(z, gap);
        lastRow = { type: "block", gapLane: gap };
      } else {
        spawnBlockRow(z, gap);
        lastRow = { type: "block", gapLane: gap };
      }
    } else if (type === "bar") {
      spawnBarRow(z);
      lastRow = { type: "bar", gapLane: 0 };
    } else if (type === "gate") {
      spawnGateRow(z);
      lastRow = { type: "gate", gapLane: 0 };
    } else {
      var olane = randLane();
      spawnOrbRow(z, olane);
      lastRow = { type: "orb", gapLane: olane };
    }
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
    S.vy = 11.8;
    S.onGround = false;
    S.jumpY = Math.max(S.jumpY, 0.001);
    S.squash = 0.16;
    tone(240, 480, 0.12, "triangle", 0.05);
    burst(S.laneX, 0.2, 0.4, 8, 0x2ff3ff, 3);
  }
  function passGate(o) {
    if (o.used) return;
    o.used = true;
    S.boost = 1.25;
    S.gatesPassed++;
    S.score += 150;
    S.shake = Math.max(S.shake, 0.25);
    showToast("BOOST +150", true, 1.1);
    tone(280, 980, 0.32, "sawtooth", 0.09);
    noiseHit(0.3, 0.12, 2600);
    burst(S.laneX, 0.9, 0, 22, 0x2ff3ff, 6);
  }
  function collectOrb(o) {
    o.used = true;
    o.obj.visible = false;
    S.orbsGot++;
    comboTick();
    var mult = comboMult();
    S.score += 50 * mult;
    S.energy = Math.min(100, S.energy + 10);
    tone(620 + mult * 80, 980 + mult * 110, 0.1, "sine", 0.05);
    burst(o.obj.position.x, o.obj.position.y, o.obj.position.z, 6, 0xffd166, 2.4);
    if (S.energy >= 100 && !S.shield) {
      S.energy = 0;
      S.shield = true;
      showToast("SHIELD UP", true);
      tone(440, 1320, 0.35, "triangle", 0.08);
      tone(660, 1980, 0.3, "sine", 0.05);
      burst(S.laneX, 1.2, 0, 26, 0x2ff3ff, 5);
    }
  }
  function nearMiss() {
    comboTick();
    var gain = 25 * comboMult();
    S.score += gain;
    S.nearMisses++;
    noiseHit(0.12, 0.09, 3400);
    showToast("NEAR MISS +" + gain, true, 0.85);
  }
  function crash() {
    if (S.mode !== "playing" || S.invuln > 0) return;
    if (S.shield) {
      S.shield = false;
      S.invuln = 1.3;
      S.shake = 0.85;
      S.combo = 0;
      updateComboHud(false);
      showToast("SHIELD BROKEN");
      noiseHit(0.3, 0.3, 700);
      tone(300, 80, 0.3, "sawtooth", 0.08);
      burst(S.laneX, 1, 0, 30, 0x2ff3ff, 7);
      return;
    }
    S.mode = "dead";
    S.deadT = 0;
    S.vy = 4.5;
    S.shake = 1.4;
    S.boost = 0;
    S.intro = 0;
    introEl.classList.add("hidden");
    stopEngine();
    noiseHit(0.55, 0.45, 650);
    tone(180, 40, 0.5, "sawtooth", 0.12);
    burst(S.laneX, 1, 0, 36, 0xff2d95, 9);
    burst(S.laneX, 1, 0, 20, 0xffd166, 6);
    var prevBest = S.best;
    S.best = Math.max(S.best, Math.floor(S.dist));
    S.newBest = S.best > prevBest && S.best > 0;
    try { localStorage.setItem("neon-ridge.best", String(S.best)); } catch (e) {}
    setTimeout(function () {
      if (S.mode !== "dead") return;
      $("finalDist").textContent = fmt(S.dist);
      $("finalScore").textContent = fmt(S.score + Math.floor(S.dist * 10));
      $("bestScore").textContent = fmt(S.best);
      $("menuBest").textContent = fmt(S.best);
      newBestEl.classList.toggle("hidden", !S.newBest);
      over.classList.remove("hidden");
    }, 750);
  }

  /* ---------------- intro label ---------------- */
  function showIntroLabel(txt, go) {
    introTxt.textContent = txt;
    introTxt.className = go ? "now" : "";
    introEl.classList.remove("hidden");
    introTxt.style.animation = "none";
    void introTxt.offsetWidth;
    introTxt.style.animation = "";
  }
  function endIntro() {
    introEl.classList.add("hidden");
    showToast("RIDE THE RIDGE", true, 1.1);
    tone(660, 1320, 0.28, "triangle", 0.07);
    burst(S.laneX, 0.4, 1.4, 16, 0x2ff3ff, 4.5);
  }

  /* ---------------- reset / start ---------------- */
  var showcaseOrbs = orbs.slice(0, 4);
  function placeShowcase() {
    var pos = [[3.4, 1.5, -5], [-4.4, 2.1, -9.5], [2.6, 1.15, -15], [-3.8, 1.8, -22]];
    for (var i = 0; i < showcaseOrbs.length; i++) {
      showcaseOrbs[i].position.set(pos[i][0], pos[i][1], pos[i][2]);
      showcaseOrbs[i].visible = true;
    }
  }
  placeShowcase();

  function startRun(skipIntro) {
    skipIntro = skipIntro === true;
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
    S.nearMisses = 0;
    S.milestone = 0;
    S.combo = 0;
    S.comboT = 0;
    S.squash = 0;
    S.newBest = false;
    S.intro = skipIntro ? 0 : INTRO_DUR;
    S.introPhase = 0;
    lastRow = { type: "", gapLane: 0 };
    updateComboHud(false);
    bike.rotation.set(0, 0, 0);
    bike.position.set(0, 0.78, 0);
    spawnGateRow(-88);
    spawnOrbRow(-46, 0);
    menu.classList.add("hidden");
    over.classList.add("hidden");
    pauseScr.classList.add("hidden");
    hud.classList.remove("hidden");
    if (isTouch) touchEl.classList.remove("hidden");
    if (skipIntro) {
      introEl.classList.add("hidden");
      S.intro = 0;
    } else {
      showIntroLabel("READY", false);
    }
    startEngine();
    if (!S.intro) showToast("RIDE", true, 1.0);
    arpNext = 0;
  }
  $("startBtn").addEventListener("click", function () { startRun(false); });
  $("againBtn").addEventListener("click", function () { startRun(false); });
  $("pauseRestart").addEventListener("click", function () { startRun(false); });
  $("resumeBtn").addEventListener("click", function () { togglePause(false); });

  function togglePause(force) {
    if (S.mode === "playing" && (force === undefined || force !== false)) {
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
      if (S.mode === "menu" || S.mode === "dead") startRun(false);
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
  var _dummy = new T.Object3D();
  function update(dt) {
    S.time += dt;
    if (toastTimer > 0) {
      toastTimer -= dt;
      if (toastTimer <= 0) toastEl.className = "";
    }

    var playing = S.mode === "playing";
    var dead = S.mode === "dead";
    var menuMode = S.mode === "menu";
    var introT = 0;
    if (playing && S.intro > 0) {
      S.intro -= dt;
      if (S.intro <= 0) { S.intro = 0; endIntro(); }
      introT = 1 - Math.max(0, S.intro) / INTRO_DUR;
      if (S.introPhase === 0 && introT > 0.52) {
        S.introPhase = 1;
        showIntroLabel("GO!", true);
        tone(520, 1040, 0.3, "triangle", 0.08);
        S.squash = 0.16;
        burst(S.laneX, 0.4, 1.2, 14, 0x2ff3ff, 4.5);
      }
    }

    /* speed */
    var baseSpeed;
    if (playing) {
      if (S.intro > 0) baseSpeed = 9 + (17 - 9) * introT;
      else baseSpeed = Math.min(44, 17 + S.dist * 0.022);
    } else if (dead) {
      baseSpeed = Math.max(0, S.speed);
    } else {
      baseSpeed = 7;
    }
    var eff = baseSpeed * (S.boost > 0 ? 1.32 : 1);
    if (playing && S.intro <= 0) S.speed = baseSpeed;
    if (dead) { S.speed = Math.max(0, S.speed - dt * 22); eff = S.speed * 0.45; }
    if (S.boost > 0) S.boost -= dt;
    if (S.invuln > 0) S.invuln -= dt;
    if (S.shake > 0) S.shake = Math.max(0, S.shake - dt * 2.4);
    if (S.comboT > 0) {
      S.comboT -= dt;
      if (S.comboT <= 0) { S.combo = 0; updateComboHud(false); }
    }
    if (S.nearCool > 0) S.nearCool -= dt;

    /* lane and jump */
    S.laneX += (S.lane * 3 - S.laneX) * Math.min(1, dt * 16);
    var wasGround = S.onGround;
    if (!S.onGround || S.jumpY > 0) {
      S.vy -= 30 * dt;
      S.jumpY += S.vy * dt;
      if (S.jumpY <= 0) { S.jumpY = 0; S.vy = 0; S.onGround = true; }
    }
    if (playing && !wasGround && S.onGround) {
      S.squash = -0.2;
      S.shake = Math.max(S.shake, 0.22);
      noiseHit(0.07, 0.1, 520);
      burst(S.laneX, 0.15, 0.3, 9, 0x8b5cff, 2.4);
    }
    S.squash += (0 - S.squash) * Math.min(1, dt * 9);

    /* scene motion */
    var move = eff * dt;
    if (playing && S.intro <= 0) {
      S.dist += move * 0.55;
      S.spawnAcc += move;
      S.gap = Math.max(34, 50 - (S.speed || 17) * 0.3);
      if (S.spawnAcc >= S.gap) { S.spawnAcc = 0; spawnRow(); }
    }
    roadTex.offset.y = (roadTex.offset.y + move / 30) % 1;
    floorTex.offset.y = (floorTex.offset.y + move / 20) % 1;

    /* bike visual */
    var bob = menuMode ? Math.sin(S.time * 2) * 0.05 : (playing && S.intro <= 0 ? Math.sin(S.time * 9) * 0.025 : 0);
    bike.position.set(S.laneX, 0.78 + S.jumpY + bob, 0);
    var laneVel = (S.lane * 3 - S.laneX);
    var pitch = dead ? Math.min(1.5, S.deadT * 2.5) : (S.onGround ? 0 : S.vy * 0.014);
    bike.rotation.z += (laneVel * 0.17 - bike.rotation.z) * Math.min(1, dt * 10);
    bike.rotation.y += (-laneVel * 0.05 - bike.rotation.y) * Math.min(1, dt * 10);
    bike.rotation.x += (pitch - bike.rotation.x) * Math.min(1, dt * 14);
    bike.scale.set(BIKE_SCALE * (1 - S.squash * 0.5), BIKE_SCALE * (1 + S.squash), BIKE_SCALE * (1 - S.squash * 0.5));
    bike.visible = S.invuln > 0 ? (Math.sin(S.time * 30) > -0.25) : true;

    hover.material.opacity = 0.42 + Math.sin(S.time * 7) * 0.08 + (S.boost > 0 ? 0.18 : 0);
    hover.scale.set(1 + Math.sin(S.time * 5) * 0.06, 1 + Math.sin(S.time * 5.3) * 0.06, 1);
    hover2.material.opacity = 0.24 + Math.sin(S.time * 4.3 + 1) * 0.07 + (S.boost > 0 ? 0.15 : 0);

    var flameLen = (playing ? 0.75 + Math.min(1, eff / 44) * 0.75 : 0.5) + (S.boost > 0 ? 0.9 : 0);
    var flick = 0.9 + Math.sin(S.time * 37) * 0.08 + Math.sin(S.time * 23) * 0.06;
    var fw = 0.9 + (S.boost > 0 ? 0.35 : 0);
    flameL.scale.set(fw, fw, flameLen * flick);
    flameR.scale.set(fw, fw, flameLen * flick);
    flameMat.opacity = 0.5 + Math.min(0.35, eff * 0.008) + (S.boost > 0 ? 0.15 : 0);
    flameMat.color.setHex(S.boost > 0 ? 0xff6ad5 : 0x2ff3ff);
    var tg = (0.66 + Math.sin(S.time * 31) * 0.08) * (S.boost > 0 ? 1.55 : 1) * (playing ? 1 : 0.8);
    thrusterGlowL.scale.set(tg, tg, 1);
    thrusterGlowR.scale.set(tg, tg, 1);
    headGlow.material.opacity = 0.42 + Math.sin(S.time * 6) * 0.08;

    aura.visible = !!S.shield && playing;
    if (aura.visible) {
      aura1.rotation.z += dt * 2.2;
      aura2.rotation.z -= dt * 1.7;
      auraMat.opacity = 0.55 + Math.sin(S.time * 8) * 0.2;
    }

    bikeShadow.position.set(S.laneX, 0.014, 0);
    var sh = 1 - Math.min(0.65, S.jumpY * 0.3);
    bikeShadow.scale.set(sh, sh, 1);
    bikeShadow.material.opacity = 0.5 * sh;

    /* Forge hover bike animation: Idle on menus and wrecks, Ride while racing */
    if (bikePlayer) {
      var wantClip = playing ? "Ride" : "Idle";
      var clipRate = playing ? (0.8 + Math.min(1, eff / 44) * 0.6) * (S.boost > 0 ? 1.25 : 1) : (dead ? 0.5 : 1);
      bikePlayer.play(wantClip, { timeScale: clipRate });
      bikePlayer.update(dt);
    }

    trails[0].position.x = -0.82 + S.laneX * 0.14;
    trails[1].position.x = 0.82 + S.laneX * 0.14;
    var trailLen = Math.min(1.5, 0.7 + eff * 0.012);
    trails[0].scale.y = trailLen;
    trails[1].scale.y = trailLen;
    trails[0].material.opacity = 0.25 + (S.boost > 0 ? 0.42 : 0.12);
    trails[1].material.opacity = 0.25 + (S.boost > 0 ? 0.42 : 0.12);
    trailGroup.position.x = S.laneX * 0.86;

    /* streaks */
    var sp = sGeo.attributes.position.array;
    var sdz = (playing ? eff * 2.6 : 12) * dt;
    for (var i = 0; i < STREAKS; i++) {
      sp[i * 6 + 2] += sdz;
      sp[i * 6 + 5] += sdz;
      if (sp[i * 6 + 2] > 13) {
        var nx = (Math.random() < 0.5 ? -1 : 1) * (6 + Math.random() * 24);
        var ny = 0.3 + Math.random() * 9;
        sp[i * 6] = nx; sp[i * 6 + 1] = ny; sp[i * 6 + 2] = -215 - Math.random() * 45;
        sp[i * 6 + 3] = nx; sp[i * 6 + 4] = ny; sp[i * 6 + 5] = sp[i * 6 + 2] + sLen[i];
      }
    }
    sGeo.attributes.position.needsUpdate = true;
    streakMat.opacity = 0.22 + Math.min(0.34, eff * 0.006) + (S.boost > 0 ? 0.25 : 0);

    /* embers drift with the world */
    var ep = eGeo.attributes.position.array;
    for (var e2 = 0; e2 < EMBERS; e2++) {
      ep[e2 * 3 + 2] += sdz * 1.15;
      ep[e2 * 3 + 1] += Math.sin(S.time * 1.3 + e2) * dt * 0.35;
      if (ep[e2 * 3 + 2] > 14) {
        ep[e2 * 3] = (Math.random() - 0.5) * 64;
        ep[e2 * 3 + 1] = 0.4 + Math.random() * 15;
        ep[e2 * 3 + 2] = -150 - Math.random() * 30;
      }
    }
    eGeo.attributes.position.needsUpdate = true;

    /* pylons scroll and recycle */
    for (var pj = 0; pj < PYLON_N; pj++) {
      pylonZ[pj] += move;
      if (pylonZ[pj] > 28) pylonZ[pj] -= 338;
      _dummy.position.set(pylonX[pj], 1.7, pylonZ[pj]); _dummy.updateMatrix();
      pylonPosts.setMatrixAt(pj, _dummy.matrix);
      _dummy.position.set(pylonX[pj], 3.5, pylonZ[pj]); _dummy.updateMatrix();
      pylonLamps.setMatrixAt(pj, _dummy.matrix);
    }
    pylonPosts.instanceMatrix.needsUpdate = true;
    pylonLamps.instanceMatrix.needsUpdate = true;

    /* billboards scroll and recycle */
    for (var bj = 0; bj < billboards.length; bj++) {
      billboards[bj].position.z += move;
      if (billboards[bj].position.z > 30) billboards[bj].position.z -= 250;
    }

    /* crags scroll and recycle */
    for (var mi2 = 0; mi2 < mountains.length; mi2++) {
      var mm = mountains[mi2];
      mm.z += move * (mm.near ? 1 : 0.84);
      if (mm.near) {
        if (mm.z > 34) {
          mm.z -= 360;
          mm.x = (Math.random() < 0.5 ? -1 : 1) * (10.4 + Math.random() * 5.5);
          mm.rot = Math.random() * Math.PI * 2;
        }
      } else if (mm.z > 48) {
        mm.z -= 385;
        mm.x = (Math.random() < 0.5 ? -1 : 1) * (21 + Math.random() * 32);
        mm.h = 13 + Math.random() * 26;
        mm.w = 6 + Math.random() * 11;
        mm.sx = mm.w / 3.4;
        mm.sy = mm.h / 7.3;
        mm.sz = (mm.w / 3.4) * (0.8 + Math.random() * 0.4);
        mm.rot = Math.random() * Math.PI * 2;
      }
    }
    if (cragInsts.length) updateCragInstances();
    else {
      /* primitive cones until the crag GLB arrives */
      for (var mj = 0; mj < 0; mj++) {}
    }

    /* showcase orbs float around the menu scene */
    if (menuMode) {
      for (var so = 0; so < showcaseOrbs.length; so++) {
        var og = showcaseOrbs[so];
        og.rotation.y += dt * 1.6;
        og.position.y += Math.sin(S.time * 2 + so * 1.7) * dt * 0.5;
        var oud = og.userData;
        if (oud.ringA) { oud.ringA.rotation.y += dt * 1.8; oud.ringB.rotation.x -= dt * 1.3; }
      }
    }

    /* obstacles */
    for (var oi2 = active.length - 1; oi2 >= 0; oi2--) {
      var o = active[oi2];
      var prevZ = o.obj.position.z;
      o.obj.position.z += move;
      var z = o.obj.position.z;
      var crossed = prevZ < 1.3 && z >= -1.3;
      if (z > 16) {
        o.obj.visible = false;
        active.splice(oi2, 1);
        continue;
      }
      var ud = o.obj.userData;
      if (o.type === "block" && ud.light) {
        ud.light.scale.x = 0.86 + Math.sin(S.time * 5 + o.obj.position.x) * 0.14;
      } else if (o.type === "gate") {
        if (ud.beacon) { ud.beacon.rotation.y += dt * 1.6; ud.beacon.position.y = 5.96 + Math.sin(S.time * 3) * 0.08; }
        if (ud.coilL && ud.coilR) {
          var cpl = 1 + Math.sin(S.time * 5.4) * 0.12;
          ud.coilL.scale.set(cpl, 1, cpl);
          ud.coilR.scale.set(2 - cpl, 1, 2 - cpl);
        }
      }
      if (o.type === "orb") {
        if (!o.used) {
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
          o.obj.position.y = 1.05 + Math.sin(S.time * 3 + z) * 0.12;
          if (playing && S.intro <= 0 && crossed) {
            if (Math.abs(S.laneX - o.lane * 3) < 1.25 && S.jumpY < 2.4) {
              collectOrb(o);
              active.splice(oi2, 1);
              continue;
            }
          }
        }
      } else if (o.type === "gate") {
        if (!o.used && playing && S.intro <= 0 && crossed) passGate(o);
      } else if (playing && S.intro <= 0 && crossed) {
        if (o.type === "bar") {
          if (S.jumpY < 1.25) {
            crash();
          } else if (!o.used) {
            o.used = true;
            S.score += 20;
            showToast("CLEAN JUMP +20", true, 0.8);
            tone(520, 760, 0.1, "sine", 0.035);
          }
        } else if (o.type === "block") {
          var d = Math.abs(S.laneX - o.lane * 3);
          if (d < 1.62) {
            crash();
          } else if (d < 3.2 && !o.used) {
            o.used = true;
            if (S.nearCool <= 0) { S.nearCool = 0.35; nearMiss(); }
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
        tone(440, 880, 0.2, "triangle", 0.045);
      }
      if (S.intro <= 0 && Math.random() < dt * 10) {
        burst(S.laneX + (Math.random() - 0.5) * 1.6, 0.5 + Math.random() * 0.4, 1.6, 1, 0x2ff3ff, 1.6);
      }
    }

    if (dead) S.deadT += dt;

    /* camera */
    var portrait = Math.max(0, 1 - camera.aspect);
    var chaseZ = 4.9 + portrait * 4.4 + (S.boost > 0 ? 0.55 : 0);
    var chaseY = 2.35 + portrait * 0.95;
    var chaseFov = 70 + portrait * 12;
    if (menuMode) {
      var wide = camera.aspect >= 1.15;
      var ang = 0.42 + Math.sin(S.time * 0.3) * 0.34;
      var rad = wide ? 6.4 : 8.6;
      camera.position.set(Math.sin(ang) * rad + (wide ? 0.4 : 0), (wide ? 2.0 : 2.7) + Math.sin(S.time * 0.5) * 0.16, Math.cos(ang) * rad + 1.0);
      camera.lookAt(wide ? -3.4 : 0, wide ? 1.25 : 1.35, wide ? -3.2 : -0.6);
      camera.fov = wide ? 58 : 62;
      camera.updateProjectionMatrix();
    } else if (playing && S.intro > 0) {
      var t = introT;
      if (t < 0.5) {
        var u = t / 0.5; u = u * u * (3 - 2 * u);
        camera.position.set(3.0 - 1.7 * u, 0.78 + 0.72 * u, -4.7 + 1.3 * u);
        camera.lookAt(0, 1.08, 0);
      } else {
        var u2 = (t - 0.5) / 0.5; u2 = u2 * u2 * (3 - 2 * u2);
        camera.position.set(1.3 - 1.3 * u2, 1.5 + (chaseY - 1.5) * u2, -3.4 + (chaseZ + 3.4) * u2);
        camera.lookAt(0, 1.08 + 0.2 * u2, -0.1 - 9.9 * u2);
      }
      camera.fov = 62 + (chaseFov - 62) * t;
      camera.updateProjectionMatrix();
    } else {
      var k = Math.min(1, dt * 7);
      camera.position.x += (S.laneX * 0.72 - camera.position.x) * k;
      camera.position.y += ((chaseY + S.jumpY * 0.22) - camera.position.y) * k;
      camera.position.z += (chaseZ - camera.position.z) * k;
      var fovTarget = chaseFov + Math.max(0, S.speed - 17) * 0.5 + (S.boost > 0 ? 8 : 0) + (dead ? -6 : 0);
      camera.fov += (fovTarget - camera.fov) * Math.min(1, dt * 4);
      camera.updateProjectionMatrix();
      camera.lookAt(S.laneX * 0.82, 1.28 + S.jumpY * 0.28, -10);
      if (S.shake > 0.001) {
        var shk = S.shake * S.shake;
        camera.position.x += (Math.random() - 0.5) * shk * 0.8;
        camera.position.y += (Math.random() - 0.5) * shk * 0.6;
        camera.rotation.z += (Math.random() - 0.5) * shk * 0.05;
      }
    }
    sky.position.copy(camera.position);

    /* sound */
    updateAudio(dt);

    /* HUD */
    if (playing || dead) {
      hudDist.textContent = fmt(S.dist);
      hudScore.textContent = fmt(S.score + Math.floor(S.dist * 10));
      hudSpeed.textContent = String(Math.round(eff * 9));
    }
    energyEl.style.width = Math.min(100, S.energy) + "%";
    shieldTag.classList.toggle("hidden", !S.shield);
    boostTag.classList.toggle("hidden", !(S.boost > 0));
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
    scene: scene,
    camera: camera,
    renderer: renderer,
    start: function () { startRun(true); },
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
