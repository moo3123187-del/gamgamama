/* Skyward Ascent — game loop, climber, camera, input, HUD. */
(function () {
  "use strict";
  const THREE = window.THREE;
  const LEVEL = window.LEVEL;
  const FX = window.FX;

  const app = document.getElementById("app");
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(58, window.innerWidth / window.innerHeight, 0.1, 900);

  const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: "high-performance", alpha: false });
  renderer.setPixelRatio(1);
  renderer.setSize(window.innerWidth, window.innerHeight);
  if ("outputColorSpace" in renderer && THREE.SRGBColorSpace) renderer.outputColorSpace = THREE.SRGBColorSpace;
  else if ("outputEncoding" in renderer && THREE.sRGBEncoding) renderer.outputEncoding = THREE.sRGBEncoding;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  app.appendChild(renderer.domElement);

  const level = LEVEL.build(scene);
  const sfx = new FX.Sound();
  const dust = new FX.Particles(320, THREE.NormalBlending);
  const sparks = new FX.Particles(360, THREE.AdditiveBlending);
  scene.add(dust.points);
  scene.add(sparks.points);

  /* ---------------------------------------------------------------- player */
  const GRAVITY = 30;
  const JUMP = 15;
  const AIR_JUMP = 14;
  const SPEED = 9;

  const player = {
    pos: new THREE.Vector3(0, 0.02, 0),
    vel: new THREE.Vector3(),
    radius: 0.36,
    grounded: true,
    standing: level.platforms[0],
    jumpsUsed: 0,
    coyote: 0.1,
    jumpQueue: 0,
    facing: Math.PI,
    walkPhase: 0,
    checkpoint: new THREE.Vector3(0, 0.1, 0),
    checkpointIndex: 0,
    falls: 0,
    landT: 0,
    spinT: 0
  };

  const rig = new THREE.Group();
  const model = new THREE.Group();
  rig.add(model);
  scene.add(rig);

  const ivory = new THREE.MeshStandardMaterial({ color: 0xf1f4f7, roughness: 0.55, metalness: 0.12 });
  const navy = new THREE.MeshStandardMaterial({ color: 0x27384b, roughness: 0.5, metalness: 0.35 });
  const orange = new THREE.MeshStandardMaterial({ color: 0xf28c3c, roughness: 0.6, metalness: 0.08 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x121e29, roughness: 0.45, metalness: 0.4 });
  const eyeMat = new THREE.MeshStandardMaterial({ color: 0x9df3ff, emissive: 0x46d8ff, emissiveIntensity: 2.4, roughness: 0.3 });
  const jetMat = new THREE.SpriteMaterial({
    map: FX.glowTexture("rgba(150,240,255,0.95)", "rgba(60,170,255,0)"),
    color: 0xa9f4ff, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending
  });

  /* ------------------------------------------------------------ climber model
     A lofted, multi-part explorer suit: rings stacked into a shaped torso,
     helmet, visor, limbs, boots, lathed tanks and nozzles, rounded pack
     plates and a cloth cape. No plain box or capsule stands in for a body part. */
  const trimMat = new THREE.MeshStandardMaterial({ color: 0xcfd9e4, roughness: 0.32, metalness: 0.6 });
  const clothMat = new THREE.MeshStandardMaterial({ color: 0xf28c3c, side: THREE.DoubleSide, roughness: 0.82, metalness: 0.04 });
  const tankMat = new THREE.MeshStandardMaterial({ color: 0x435c72, roughness: 0.35, metalness: 0.55 });
  const nozzleMat = new THREE.MeshStandardMaterial({ color: 0x24303c, roughness: 0.4, metalness: 0.6, side: THREE.DoubleSide });

  function loft(rings, radial, arc0, arc1) {
    radial = radial || 16;
    const a0 = arc0 == null ? 0 : arc0, a1 = arc1 == null ? Math.PI * 2 : arc1;
    const pos = [], uv = [], idx = [];
    for (let r = 0; r < rings.length; r++) {
      const ring = rings[r];
      for (let i = 0; i <= radial; i++) {
        const a = a0 + (a1 - a0) * (i / radial);
        pos.push((ring.dx || 0) + Math.cos(a) * ring.rx, ring.y, (ring.dz || 0) + Math.sin(a) * ring.rz);
        uv.push(i / radial, r / Math.max(1, rings.length - 1));
      }
    }
    for (let r = 0; r < rings.length - 1; r++) {
      for (let i = 0; i < radial; i++) {
        const a = r * (radial + 1) + i, b = a + radial + 1;
        idx.push(a, b, a + 1, b, b + 1, a + 1);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  }
  function lathe(profile, segs) {
    const pts = [];
    for (let i = 0; i < profile.length; i++) pts.push(new THREE.Vector2(Math.max(0.001, profile[i][0]), profile[i][1]));
    return new THREE.LatheGeometry(pts, segs || 12);
  }
  function roundedBox(w, h, d, r) {
    const rr = Math.min(r, w * 0.45, h * 0.45);
    const x = -w / 2, y = -h / 2;
    const s = new THREE.Shape();
    s.moveTo(x + rr, y);
    s.lineTo(x + w - rr, y); s.quadraticCurveTo(x + w, y, x + w, y + rr);
    s.lineTo(x + w, y + h - rr); s.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
    s.lineTo(x + rr, y + h); s.quadraticCurveTo(x, y + h, x, y + h - rr);
    s.lineTo(x, y + rr); s.quadraticCurveTo(x, y, x + rr, y);
    const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelThickness: Math.min(0.022, d * 0.2), bevelSize: Math.min(0.022, w * 0.09), bevelSegments: 2, curveSegments: 4 });
    g.translate(0, 0, -d / 2);
    return g;
  }
  function addPart(parent, geo, mat, x, y, z) {
    const m = new THREE.Mesh(geo, mat);
    if (x || y || z) m.position.set(x || 0, y || 0, z || 0);
    parent.add(m);
    return m;
  }

  const body = new THREE.Group();
  model.add(body);

  /* torso: narrow waist, broad chest, sloping shoulders */
  addPart(body, loft([
    { y: 0.8, rx: 0.16, rz: 0.125 }, { y: 0.87, rx: 0.205, rz: 0.15 }, { y: 0.95, rx: 0.195, rz: 0.14 },
    { y: 1.05, rx: 0.205, rz: 0.15 }, { y: 1.17, rx: 0.245, rz: 0.17 }, { y: 1.29, rx: 0.27, rz: 0.175 },
    { y: 1.39, rx: 0.245, rz: 0.155 }, { y: 1.46, rx: 0.155, rz: 0.115 }, { y: 1.5, rx: 0.095, rz: 0.09 }
  ], 20), ivory);
  addPart(body, loft([
    { y: 1.1, rx: 0.12, rz: 0.045, dz: 0.135 }, { y: 1.2, rx: 0.165, rz: 0.05, dz: 0.15 },
    { y: 1.32, rx: 0.185, rz: 0.055, dz: 0.14 }, { y: 1.4, rx: 0.12, rz: 0.04, dz: 0.12 }
  ], 14, -0.4, Math.PI + 0.4), trimMat);
  addPart(body, loft([
    { y: 1.22, rx: 0.025, rz: 0.012, dz: 0.185 }, { y: 1.27, rx: 0.058, rz: 0.024, dz: 0.198 }, { y: 1.32, rx: 0.025, rz: 0.012, dz: 0.185 }
  ], 12), eyeMat);
  /* belt, buckle and hip skirt */
  addPart(body, loft([
    { y: 0.895, rx: 0.212, rz: 0.158 }, { y: 0.93, rx: 0.22, rz: 0.165 }, { y: 0.975, rx: 0.212, rz: 0.158 }
  ], 16), orange);
  addPart(body, roundedBox(0.085, 0.07, 0.035, 0.014), trimMat, 0, 0.935, 0.165);
  addPart(body, loft([
    { y: 0.72, rx: 0.13, rz: 0.11 }, { y: 0.76, rx: 0.205, rz: 0.16 }, { y: 0.84, rx: 0.228, rz: 0.172 }, { y: 0.9, rx: 0.21, rz: 0.155 }
  ], 16), navy);
  /* scarf collar */
  addPart(body, loft([
    { y: 1.44, rx: 0.14, rz: 0.115 }, { y: 1.48, rx: 0.165, rz: 0.135 }, { y: 1.53, rx: 0.14, rz: 0.115 }
  ], 16), orange);

  /* head: helmet shell, wrap-around visor, eye band, ear pods and antenna */
  const headG = new THREE.Group();
  headG.position.set(0, 1.5, 0);
  body.add(headG);
  addPart(headG, loft([
    { y: -0.02, rx: 0.095, rz: 0.095 }, { y: 0.03, rx: 0.155, rz: 0.15 }, { y: 0.1, rx: 0.195, rz: 0.18 },
    { y: 0.19, rx: 0.2, rz: 0.19, dz: -0.008 }, { y: 0.27, rx: 0.17, rz: 0.165, dz: -0.012 },
    { y: 0.33, rx: 0.1, rz: 0.1, dz: -0.01 }, { y: 0.355, rx: 0.03, rz: 0.03, dz: -0.008 }
  ], 20), ivory);
  addPart(headG, loft([
    { y: 0.095, rx: 0.193, rz: 0.186, dz: 0.012 }, { y: 0.135, rx: 0.212, rz: 0.205, dz: 0.016 },
    { y: 0.185, rx: 0.214, rz: 0.207, dz: 0.016 }, { y: 0.22, rx: 0.196, rz: 0.19, dz: 0.012 }
  ], 14, 0.62, Math.PI - 0.62), dark);
  addPart(headG, loft([
    { y: 0.14, rx: 0.19, rz: 0.188, dz: 0.02 }, { y: 0.156, rx: 0.207, rz: 0.202, dz: 0.024 }, { y: 0.172, rx: 0.19, rz: 0.188, dz: 0.02 }
  ], 10, 0.86, Math.PI - 0.86), eyeMat);
  const podGeo = lathe([[0.001, -0.03], [0.05, -0.03], [0.066, -0.014], [0.066, 0.014], [0.05, 0.03], [0.001, 0.03]], 12);
  for (const sx of [-1, 1]) {
    const pod = addPart(headG, podGeo, orange, sx * 0.196, 0.135, 0.0);
    pod.rotation.z = Math.PI / 2;
    const cap = addPart(headG, lathe([[0.001, -0.012], [0.03, -0.012], [0.03, 0.012], [0.001, 0.012]], 10), trimMat, sx * 0.232, 0.135, 0.0);
    cap.rotation.z = Math.PI / 2;
  }
  const ant = addPart(headG, lathe([[0.014, 0], [0.011, 0.08], [0.007, 0.2], [0.003, 0.24]], 8), dark, 0.115, 0.3, -0.05);
  ant.rotation.z = -0.2;
  addPart(headG, lathe([[0.001, -0.04], [0.026, -0.02], [0.036, 0], [0.026, 0.02], [0.001, 0.04]], 10), eyeMat, 0.163, 0.535, -0.05);

  /* arms: pauldron, upper arm, elbow joint, forearm, cuff and glove */
  const arms = [], elbows = [];
  for (const sx of [-1, 1]) {
    const pivot = new THREE.Group();
    pivot.position.set(sx * 0.305, 1.375, 0);
    body.add(pivot);
    addPart(pivot, loft([
      { y: -0.035, rx: 0.105, rz: 0.12 }, { y: 0.02, rx: 0.15, rz: 0.15 }, { y: 0.085, rx: 0.14, rz: 0.14 }, { y: 0.14, rx: 0.075, rz: 0.085 }
    ], 14), ivory, sx * 0.015, 0, 0);
    addPart(pivot, loft([
      { y: -0.05, rx: 0.112, rz: 0.127 }, { y: -0.02, rx: 0.136, rz: 0.14 }, { y: 0.005, rx: 0.142, rz: 0.146 }
    ], 14), orange, sx * 0.015, 0, 0);
    addPart(pivot, loft([
      { y: -0.24, rx: 0.068, rz: 0.072 }, { y: -0.16, rx: 0.075, rz: 0.078 }, { y: -0.04, rx: 0.085, rz: 0.09 }, { y: 0.02, rx: 0.08, rz: 0.085 }
    ], 12), ivory);
    const elbow = new THREE.Group();
    elbow.position.set(0, -0.25, 0);
    pivot.add(elbow);
    addPart(elbow, loft([
      { y: -0.045, rx: 0.06, rz: 0.065 }, { y: 0, rx: 0.075, rz: 0.08 }, { y: 0.045, rx: 0.06, rz: 0.065 }
    ], 12), navy);
    addPart(elbow, loft([
      { y: -0.235, rx: 0.062, rz: 0.066 }, { y: -0.14, rx: 0.07, rz: 0.074 }, { y: -0.05, rx: 0.078, rz: 0.08 }, { y: -0.02, rx: 0.07, rz: 0.072 }
    ], 12), ivory);
    addPart(elbow, loft([
      { y: -0.245, rx: 0.074, rz: 0.078 }, { y: -0.215, rx: 0.088, rz: 0.09 }, { y: -0.185, rx: 0.08, rz: 0.084 }
    ], 12), orange);
    addPart(elbow, loft([
      { y: -0.36, rx: 0.03, rz: 0.036 }, { y: -0.33, rx: 0.066, rz: 0.074 }, { y: -0.285, rx: 0.08, rz: 0.086 }, { y: -0.245, rx: 0.07, rz: 0.075 }
    ], 12), navy);
    arms.push(pivot); elbows.push(elbow);
  }

  /* legs: thigh, knee guard, shin, band and a shaped boot */
  const legs = [], knees = [];
  for (const sx of [-1, 1]) {
    const pivot = new THREE.Group();
    pivot.position.set(sx * 0.125, 0.9, 0);
    body.add(pivot);
    addPart(pivot, loft([
      { y: -0.37, rx: 0.085, rz: 0.092 }, { y: -0.26, rx: 0.102, rz: 0.108 }, { y: -0.1, rx: 0.118, rz: 0.122 }, { y: 0.02, rx: 0.108, rz: 0.112 }
    ], 14), navy);
    const knee = new THREE.Group();
    knee.position.set(0, -0.37, 0);
    pivot.add(knee);
    addPart(knee, loft([
      { y: -0.07, rx: 0.07, rz: 0.055, dz: 0.058 }, { y: -0.015, rx: 0.094, rz: 0.075, dz: 0.064 }, { y: 0.05, rx: 0.075, rz: 0.06, dz: 0.055 }
    ], 12, 0.5, Math.PI - 0.5), ivory);
    addPart(knee, loft([
      { y: -0.36, rx: 0.062, rz: 0.07 }, { y: -0.25, rx: 0.075, rz: 0.082 }, { y: -0.12, rx: 0.09, rz: 0.095 }, { y: 0.01, rx: 0.085, rz: 0.09 }
    ], 14), ivory);
    addPart(knee, loft([
      { y: -0.22, rx: 0.078, rz: 0.085 }, { y: -0.185, rx: 0.092, rz: 0.097 }, { y: -0.15, rx: 0.084, rz: 0.09 }
    ], 14), orange);
    addPart(knee, loft([
      { y: -0.5, rx: 0.056, rz: 0.128, dz: 0.05 }, { y: -0.475, rx: 0.082, rz: 0.152, dz: 0.055 },
      { y: -0.43, rx: 0.088, rz: 0.14, dz: 0.04 }, { y: -0.36, rx: 0.075, rz: 0.095, dz: 0.008 }
    ], 14), dark);
    legs.push(pivot); knees.push(knee);
  }

  /* jetpack: rounded plates, lathed tanks, nozzles and jet sprites */
  addPart(body, roundedBox(0.36, 0.4, 0.16, 0.06), navy, 0, 1.2, -0.225);
  addPart(body, roundedBox(0.3, 0.1, 0.19, 0.04), orange, 0, 1.43, -0.22);
  addPart(body, roundedBox(0.2, 0.06, 0.05, 0.02), trimMat, 0, 1.25, -0.315);
  const tankProfile = [[0.001, -0.17], [0.04, -0.165], [0.058, -0.12], [0.06, 0.0], [0.058, 0.1], [0.045, 0.15], [0.018, 0.175], [0.001, 0.18]];
  const jetNozzle = [[0.03, -0.095], [0.062, -0.088], [0.052, -0.045], [0.034, 0.005]];
  const jets = [];
  for (const sx of [-1, 1]) {
    addPart(body, lathe(tankProfile, 12), tankMat, sx * 0.115, 1.19, -0.335);
    addPart(body, lathe(jetNozzle, 12), nozzleMat, sx * 0.115, 1.03, -0.335);
    const jet = new THREE.Sprite(jetMat);
    jet.position.set(sx * 0.115, 0.93, -0.335);
    jet.scale.set(0.5, 0.5, 1);
    jet.material = jetMat.clone();
    jet.visible = false;
    body.add(jet);
    jets.push(jet);
  }

  /* cape: hangs from the shoulders and ripples in the wind */
  const capeGeo = new THREE.PlaneGeometry(0.52, 0.66, 5, 8);
  capeGeo.translate(0, -0.33, 0);
  const cape = new THREE.Mesh(capeGeo, clothMat);
  cape.position.set(0, 1.43, -0.215);
  cape.rotation.x = 0.12;
  body.add(cape);

  const shadowMat = new THREE.MeshBasicMaterial({ color: 0x0a1522, transparent: true, opacity: 0.22, depthWrite: false });
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(0.52, 18), shadowMat);
  shadow.rotation.x = -Math.PI / 2;
  scene.add(shadow);

  /* ---------------------------------------------------------------- state */
  const state = {
    started: false,
    won: false,
    time: 0,
    shards: 0,
    best: 0,
    intro: true,
    introAngle: 0.6,
    camYaw: -2.36,
    camPitch: 0.3,
    camDist: 10.5,
    camDistTarget: 10.5,
    camTarget: new THREE.Vector3(0, 1, 0),
    camPos: new THREE.Vector3(),
    shake: 0
  };

  try { state.best = parseFloat(localStorage.getItem("skyward.best.v1") || "0") || 0; } catch (e) { state.best = 0; }

  const ui = {
    timer: document.getElementById("timer"),
    best: document.getElementById("best"),
    objective: document.getElementById("objective"),
    shards: document.getElementById("shardBar"),
    toast: document.getElementById("toast"),
    hint: document.getElementById("hint"),
    start: document.getElementById("start"),
    win: document.getElementById("win"),
    fade: document.getElementById("fade"),
    winTime: document.getElementById("winTime"),
    winShards: document.getElementById("winShards"),
    winBest: document.getElementById("winBest"),
    mute: document.getElementById("muteBtn"),
    touch: document.getElementById("touch"),
    stick: document.getElementById("stick"),
    knob: document.getElementById("stickKnob")
  };

  const pips = [];
  for (let i = 0; i < 8; i++) {
    const pip = document.createElement("i");
    ui.shards.appendChild(pip);
    pips.push(pip);
  }

  let toastTimer = 0;
  function toast(text, small, seconds) {
    ui.toast.textContent = text;
    ui.toast.classList.toggle("small", !!small);
    ui.toast.classList.remove("hidden");
    toastTimer = seconds || 2.2;
  }

  function fmt(t) {
    const m = Math.floor(t / 60);
    const s = Math.floor(t % 60);
    const d = Math.floor((t * 10) % 10);
    return m + ":" + (s < 10 ? "0" : "") + s + "." + d;
  }

  function refreshBest() {
    if (state.best > 0) ui.best.textContent = "Best " + fmt(state.best);
    else ui.best.textContent = "Best —";
  }
  refreshBest();

  /* ---------------------------------------------------------------- input */
  const keys = Object.create(null);
  let joyX = 0, joyY = 0;
  let lookPointer = null, lookX = 0, lookY = 0;
  let dragPointer = null, dragX = 0, dragY = 0;
  const isTouch = (navigator.maxTouchPoints > 0 || "ontouchstart" in window) &&
    window.matchMedia && window.matchMedia("(pointer: coarse)").matches;

  function unlockAudio() { sfx.ensure(); }

  function queueJump() {
    if (!state.started || state.won) return;
    player.jumpQueue = 0.14;
    unlockAudio();
  }

  window.addEventListener("keydown", function (e) {
    const tag = (e.target && e.target.tagName) || "";
    if (tag === "INPUT" || tag === "TEXTAREA") return;
    if (["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].indexOf(e.code) !== -1) e.preventDefault();
    if (e.repeat) return;
    keys[e.code] = true;
    unlockAudio();
    if (e.code === "Space") queueJump();
    if (e.code === "KeyR") respawn(true);
    if (e.code === "Enter" && !state.started) startGame();
  });
  window.addEventListener("keyup", function (e) { keys[e.code] = false; });
  window.addEventListener("blur", function () {
    for (const k in keys) keys[k] = false;
    joyX = joyY = 0;
    if (ui.knob) ui.knob.style.transform = "";
  });

  /* mouse look, drag on the canvas */
  const canvas = renderer.domElement;
  canvas.addEventListener("pointerdown", function (e) {
    unlockAudio();
    if (e.pointerType === "touch") {
      if (e.clientX < window.innerWidth * 0.45) return; /* left side is the stick */
      if (lookPointer !== null) return;
      lookPointer = e.pointerId;
      lookX = e.clientX; lookY = e.clientY;
    } else {
      if (dragPointer !== null) return;
      dragPointer = e.pointerId;
      dragX = e.clientX; dragY = e.clientY;
      canvas.classList.add("dragging");
    }
    if (canvas.setPointerCapture) {
      try { canvas.setPointerCapture(e.pointerId); } catch (err) {}
    }
  });
  canvas.addEventListener("pointermove", function (e) {
    if (e.pointerType === "touch") {
      if (e.pointerId !== lookPointer) return;
      state.camYaw -= (e.clientX - lookX) * 0.0055;
      state.camPitch = clamp(state.camPitch + (e.clientY - lookY) * 0.0035, 0.02, 1.05);
      lookX = e.clientX; lookY = e.clientY;
    } else {
      if (e.pointerId !== dragPointer) return;
      state.camYaw -= (e.clientX - dragX) * 0.006;
      state.camPitch = clamp(state.camPitch + (e.clientY - dragY) * 0.004, 0.02, 1.05);
      dragX = e.clientX; dragY = e.clientY;
    }
  });
  function endPointer(e) {
    if (e.pointerId === dragPointer) {
      dragPointer = null;
      canvas.classList.remove("dragging");
    }
    if (e.pointerId === lookPointer) lookPointer = null;
  }
  canvas.addEventListener("pointerup", endPointer);
  canvas.addEventListener("pointercancel", endPointer);
  canvas.addEventListener("contextmenu", function (e) { e.preventDefault(); });
  canvas.addEventListener("wheel", function (e) {
    e.preventDefault();
    state.camDistTarget = clamp(state.camDistTarget + Math.sign(e.deltaY) * 0.9, 5.5, 17);
  }, { passive: false });

  /* on-screen joystick */
  if (ui.stick) {
    let stickPointer = null;
    const stickRect = function () { return ui.stick.getBoundingClientRect(); };
    ui.stick.addEventListener("pointerdown", function (e) {
      e.preventDefault();
      if (stickPointer !== null) return;
      stickPointer = e.pointerId;
      unlockAudio();
      if (ui.stick.setPointerCapture) {
        try { ui.stick.setPointerCapture(e.pointerId); } catch (err) {}
      }
      moveStick(e);
    });
    function moveStick(e) {
      if (e.pointerId !== stickPointer) return;
      const r = stickRect();
      const cx = r.left + r.width / 2;
      const cy = r.top + r.height / 2;
      let dx = (e.clientX - cx) / (r.width * 0.42);
      let dy = (e.clientY - cy) / (r.height * 0.42);
      const len = Math.hypot(dx, dy);
      if (len > 1) { dx /= len; dy /= len; }
      joyX = Math.abs(dx) < 0.12 ? 0 : dx;
      joyY = Math.abs(dy) < 0.12 ? 0 : dy;
      const px = dx * r.width * 0.3;
      const py = dy * r.height * 0.3;
      ui.knob.style.transform = "translate(" + px + "px," + py + "px)";
    }
    ui.stick.addEventListener("pointermove", function (e) { e.preventDefault(); moveStick(e); });
    function endStick(e) {
      if (e.pointerId !== stickPointer) return;
      stickPointer = null;
      joyX = joyY = 0;
      ui.knob.style.transform = "";
    }
    ui.stick.addEventListener("pointerup", endStick);
    ui.stick.addEventListener("pointercancel", endStick);
  }

  const jumpBtn = document.getElementById("jumpBtn");
  if (jumpBtn) {
    jumpBtn.addEventListener("pointerdown", function (e) {
      e.preventDefault();
      queueJump();
      jumpBtn.classList.add("down");
    });
    jumpBtn.addEventListener("pointerup", function () { jumpBtn.classList.remove("down"); });
    jumpBtn.addEventListener("pointercancel", function () { jumpBtn.classList.remove("down"); });
  }

  if (isTouch && ui.touch) {
    ui.touch.classList.remove("hidden");
    ui.hint.classList.add("gone");
  }

  /* ---------------------------------------------------------------- helpers */
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function smoothAngle(a, b, t) {
    let d = Math.atan2(Math.sin(b - a), Math.cos(b - a));
    return a + d * t;
  }
  function contains(p, x, z, pad) {
    if (p.shape === "box") {
      return Math.abs(x - p.x) < p.w * 0.5 - pad && Math.abs(z - p.z) < p.d * 0.5 - pad;
    }
    const dx = x - p.x, dz = z - p.z;
    const rr = Math.max(0.1, p.r - pad);
    return dx * dx + dz * dz < rr * rr;
  }
  function camBlocked(x, y, z) {
    for (let i = 0; i < level.platforms.length; i++) {
      const p = level.platforms[i];
      if (y > p.top + 0.15 || y < p.top - 6) continue;
      if (p.shape === "box") {
        if (Math.abs(x - p.x) < p.w * 0.55 && Math.abs(z - p.z) < p.d * 0.55) return true;
      } else {
        const dx = x - p.x, dz = z - p.z;
        const rr = p.r * 0.9;
        if (dx * dx + dz * dz < rr * rr) return true;
      }
    }
    return false;
  }

  function groundBelow() {
    let best = null;
    for (let i = 0; i < level.platforms.length; i++) {
      const p = level.platforms[i];
      if (p.top > player.pos.y + 0.2) continue;
      if (!contains(p, player.pos.x, player.pos.z, 0.05)) continue;
      if (!best || p.top > best.top) best = p;
    }
    return best;
  }

  /* ---------------------------------------------------------------- effects */
  function landDust(power) {
    dust.emit(player.pos.x, player.pos.y + 0.08, player.pos.z, {
      n: 9 + Math.floor(power * 3), color: 0xdfe8ee, spread: 1.6, up: 0.9,
      size: 0.16, life: 0.55, gravity: 2.2, alpha: 0.55, jitter: 0.3
    });
  }
  function jumpDust() {
    dust.emit(player.pos.x, player.pos.y + 0.05, player.pos.z, {
      n: 7, color: 0xe8f1f6, spread: 1.1, up: 0.7,
      size: 0.13, life: 0.4, gravity: 2, alpha: 0.5
    });
  }
  function burst(x, y, z, color, n) {
    sparks.emit(x, y, z, {
      n: n, color: color, spread: 3.2, up: 2.2, size: 0.2, life: 0.85, gravity: 5.5, drag: 1.6, alpha: 1
    });
  }

  /* ---------------------------------------------------------------- player motion */
  function onLand(p, vy) {
    const power = clamp((vy * -1) / 16, 0, 1);
    player.landT = 0.22 + power * 0.08;
    landDust(power);
    if (vy < -7) sfx.land(power);
    if (p.safe && p.index >= player.checkpointIndex && p.top >= player.checkpoint.y - 0.6) {
      const fresh = p.index > player.checkpointIndex;
      player.checkpoint.set(p.x, p.top + 0.05, p.z);
      player.checkpointIndex = p.index;
      if (fresh && p.index > 0) {
        sfx.checkpoint();
        toast("Checkpoint — island " + p.index, true, 1.4);
      }
    }
  }

  function tryJump() {
    if (player.grounded || player.coyote > 0) {
      player.vel.y = JUMP;
      player.grounded = false;
      player.standing = null;
      player.coyote = 0;
      player.jumpsUsed = 1;
      player.jumpQueue = 0;
      sfx.jump();
      jumpDust();
      return true;
    }
    if (player.jumpsUsed < 2) {
      player.vel.y = AIR_JUMP;
      player.jumpsUsed = 2;
      player.jumpQueue = 0;
      player.spinT = 0.42;
      sfx.doubleJump();
      burst(player.pos.x, player.pos.y + 0.7, player.pos.z, 0x9df3ff, 14);
      return true;
    }
    return false;
  }

  function updatePlayer(dt) {
    player.landT = Math.max(0, player.landT - dt);
    player.spinT = Math.max(0, player.spinT - dt);
    /* carry by moving platform */
    if (player.grounded && player.standing && player.standing.moving) {
      player.pos.x += player.standing.dx;
      player.pos.z += player.standing.dz;
    }

    const ix = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0);
    const iz = (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0);
    const fwdX = -Math.sin(state.camYaw), fwdZ = -Math.cos(state.camYaw);
    const rightX = Math.cos(state.camYaw), rightZ = -Math.sin(state.camYaw);

    let mx = fwdX * iz + rightX * ix - fwdX * joyY + rightX * joyX;
    let mz = fwdZ * iz + rightZ * ix - fwdZ * joyY + rightZ * joyX;
    const len = Math.hypot(mx, mz);
    if (len > 1) { mx /= len; mz /= len; }

    const accel = player.grounded ? 15 : 6.5;
    const k = 1 - Math.exp(-accel * dt);
    player.vel.x += (mx * SPEED - player.vel.x) * k;
    player.vel.z += (mz * SPEED - player.vel.z) * k;

    if (player.grounded) player.coyote = 0.1;
    else player.coyote -= dt;

    player.jumpQueue -= dt;
    if (player.jumpQueue > 0) tryJump();

    /* motion */
    player.vel.y -= GRAVITY * dt;
    if (player.vel.y < -56) player.vel.y = -56;

    player.pos.x += player.vel.x * dt;
    player.pos.z += player.vel.z * dt;
    const prevFeet = player.pos.y;
    player.pos.y += player.vel.y * dt;

    /* land */
    let land = null;
    if (player.vel.y <= 0) {
      for (let i = 0; i < level.platforms.length; i++) {
        const p = level.platforms[i];
        if (!contains(p, player.pos.x, player.pos.z, player.radius)) continue;
        if (prevFeet >= p.top - 0.06 && player.pos.y <= p.top + 0.02) {
          if (!land || p.top > land.top) land = p;
        }
      }
    }
    if (land) {
      const wasAir = !player.grounded;
      const impact = player.vel.y;
      player.pos.y = land.top;
      player.vel.y = 0;
      player.grounded = true;
      player.standing = land;
      player.jumpsUsed = 0;
      player.coyote = 0.1;
      if (wasAir) onLand(land, impact);
    } else if (player.grounded && player.standing) {
      if (contains(player.standing, player.pos.x, player.pos.z, 0.12)) {
        player.pos.y = player.standing.top;
        player.vel.y = 0;
      } else {
        player.grounded = false;
        player.standing = null;
      }
    }

    /* facing, run cycle, air pose, landing squash and cape */
    const hspeed = Math.hypot(player.vel.x, player.vel.z);
    if (hspeed > 0.6) {
      player.facing = smoothAngle(player.facing, Math.atan2(player.vel.x, player.vel.z), 1 - Math.exp(-12 * dt));
    }
    player.walkPhase += hspeed * dt * 2.1;
    const walk = Math.sin(player.walkPhase);
    const moveAmt = clamp(hspeed / SPEED, 0, 1);
    const tNow = performance.now() / 1000;
    const landK = clamp(player.landT / 0.26, 0, 1);
    const airK = player.grounded ? 0 : 1;
    const rise = clamp(player.vel.y / JUMP, -1, 1);
    const ease = 1 - Math.exp(-dt * 14);
    const blend = (obj, prop, target, rate) => { obj.rotation[prop] += (target - obj.rotation[prop]) * (rate == null ? ease : rate); };

    if (player.grounded) {
      /* hips swing opposite, knees fold on the trailing leg, elbows pump */
      const stride = 0.72 * moveAmt;
      blend(legs[0], "x", -walk * stride - landK * 0.35);
      blend(legs[1], "x", walk * stride - landK * 0.35);
      blend(knees[0], "x", (Math.max(0, -walk) * 1.05 + 0.1) * moveAmt + landK * 0.85);
      blend(knees[1], "x", (Math.max(0, walk) * 1.05 + 0.1) * moveAmt + landK * 0.85);
      blend(arms[0], "x", walk * 0.6 * moveAmt + 0.06 + landK * 0.25);
      blend(arms[1], "x", -walk * 0.6 * moveAmt + 0.06 + landK * 0.25);
      blend(arms[0], "z", 0.07 + Math.sin(tNow * 1.8) * 0.015);
      blend(arms[1], "z", -0.07 - Math.sin(tNow * 1.8) * 0.015);
      blend(elbows[0], "x", -0.32 - 0.42 * moveAmt);
      blend(elbows[1], "x", -0.32 - 0.42 * moveAmt);
      body.position.y = -landK * 0.1 + Math.sin(tNow * 1.8) * 0.008;
      body.rotation.x = 0.1 * moveAmt - landK * 0.12;
      body.rotation.z = Math.sin(player.walkPhase) * 0.035 * moveAmt;
      body.scale.set(1 + landK * 0.09, 1 - landK * 0.15, 1 + landK * 0.09);
      headG.rotation.x = -0.04 * moveAmt + landK * 0.1;
      headG.rotation.y = Math.sin(tNow * 0.7) * 0.06 * (1 - moveAmt);
    } else {
      /* jump: reaching arms, tucked legs; double jump: a quick twirl */
      blend(legs[0], "x", -0.85 + rise * 0.15, 1 - Math.exp(-dt * 10));
      blend(legs[1], "x", 0.35 - rise * 0.1, 1 - Math.exp(-dt * 10));
      blend(knees[0], "x", 1.15, 1 - Math.exp(-dt * 10));
      blend(knees[1], "x", 0.55, 1 - Math.exp(-dt * 10));
      blend(arms[0], "x", rise > 0 ? -2.1 : -1.2, 1 - Math.exp(-dt * 9));
      blend(arms[1], "x", rise > 0 ? -2.5 : -0.8, 1 - Math.exp(-dt * 9));
      blend(arms[0], "z", 0.32);
      blend(arms[1], "z", -0.32);
      blend(elbows[0], "x", -0.45);
      blend(elbows[1], "x", -0.6);
      body.position.y = 0;
      body.rotation.x = -rise * 0.1;
      body.rotation.z = 0;
      body.scale.set(1 - rise * 0.03, 1 + clamp(player.vel.y * 0.005, -0.04, 0.07), 1 - rise * 0.03);
      headG.rotation.x = -rise * 0.1;
      headG.rotation.y = 0;
    }

    const bob = player.grounded ? Math.abs(walk) * 0.05 * moveAmt : 0;
    rig.position.set(player.pos.x, player.pos.y + bob, player.pos.z);
    rig.rotation.y = player.facing + (player.spinT > 0 ? (1 - player.spinT / 0.42) * Math.PI * 2 : 0);

    cape.rotation.x = 0.12 + moveAmt * 0.42 + airK * 0.45 + landK * 0.2;
    cape.rotation.z = Math.sin(player.walkPhase * 0.8 + tNow * 1.3) * 0.09 * moveAmt;
    const cpa = cape.geometry.attributes.position;
    for (let i = 0; i < cpa.count; i++) {
      const vy = cpa.getY(i), vx = cpa.getX(i);
      const w = Math.min(1, -vy / 0.66);
      cpa.setZ(i, Math.sin(tNow * (3.4 + moveAmt * 3 + airK * 2) + vy * 8.5 + vx * 3.1) * 0.055 * w + w * w * 0.05);
    }
    cpa.needsUpdate = true;

    /* jet glow */
    const thrust = player.grounded ? 0 : clamp(0.45 + player.vel.y * 0.035, 0.2, 1);
    for (let i = 0; i < jets.length; i++) {
      const j = jets[i];
      j.visible = !player.grounded;
      const s = 0.32 + thrust * 0.5 + Math.sin(player.walkPhase * 7 + i) * 0.05;
      j.scale.set(s, s * (1.2 + thrust), 1);
      j.material.opacity = 0.55 + thrust * 0.4;
    }

    /* shadow */
    const gp = groundBelow();
    if (gp) {
      shadow.visible = true;
      shadow.position.set(player.pos.x, gp.top + 0.03, player.pos.z);
      const h = clamp(1 - (player.pos.y - gp.top) / 14, 0.15, 1);
      const sc = 0.8 + (1 - h) * 0.8;
      shadow.scale.set(sc, sc, 1);
      shadowMat.opacity = 0.24 * h;
    } else {
      shadow.visible = false;
    }

    /* fall out of the world */
    if (player.pos.y < -26) {
      player.falls++;
      respawn(false);
    }
  }

  /* ---------------------------------------------------------------- pickups */
  function checkPickups() {
    for (let i = 0; i < level.shards.length; i++) {
      const s = level.shards[i];
      if (s.taken) continue;
      const dx = s.group.position.x - player.pos.x;
      const dy = s.group.position.y - (player.pos.y + 0.95);
      const dz = s.group.position.z - player.pos.z;
      if (dx * dx + dy * dy + dz * dz < 1.7 * 1.7) {
        s.taken = true;
        s.group.visible = false;
        state.shards++;
        pips[state.shards - 1].classList.add("on");
        burst(s.group.position.x, s.group.position.y, s.group.position.z, 0x9df3ff, 30);
        sfx.shard(state.shards);
        toast("Shard " + state.shards + " / 8", false, 1.6);
        if (state.shards >= 8) {
          level.setBeaconUnlocked(true);
          sfx.unlock();
          ui.objective.textContent = "The beacon wakes — climb to the summit";
          toast("The beacon wakes", false, 2.8);
        }
      }
    }

    if (state.shards >= 8 && level.beacon) {
      const b = level.beacon;
      const dx = player.pos.x - b.x;
      const dz = player.pos.z - b.z;
      if (dx * dx + dz * dz < 2.7 * 2.7 && Math.abs(player.pos.y - b.y) < 3.5) winGame();
    }
  }

  /* ---------------------------------------------------------------- camera */
  const camDesired = new THREE.Vector3();
  const camLook = new THREE.Vector3();

  function updateCamera(dt) {
    if (state.intro) {
      state.introAngle += dt * 0.11;
      const a = state.introAngle;
      camLook.set(0, 47, 0);
      camDesired.set(Math.sin(a) * 96, 45 + Math.sin(a * 0.6) * 5, Math.cos(a) * 96);
      camera.position.lerp(camDesired, 1 - Math.exp(-3 * dt));
      camera.lookAt(camLook);
      return;
    }

    if (state.won) {
      const b = level.beacon;
      state.introAngle += dt * 0.32;
      const a = state.introAngle;
      camLook.set(b.x, b.y + 4, b.z);
      camDesired.set(b.x + Math.sin(a) * 15, b.y + 8 + Math.sin(a * 0.7) * 2, b.z + Math.cos(a) * 15);
      camera.position.lerp(camDesired, 1 - Math.exp(-4 * dt));
      camera.lookAt(camLook);
      return;
    }

    camLook.set(player.pos.x, player.pos.y + 1.25, player.pos.z);
    state.camTarget.lerp(camLook, 1 - Math.exp(-11 * dt));

    state.camDist += (state.camDistTarget - state.camDist) * (1 - Math.exp(-7 * dt));
    const cp = Math.cos(state.camPitch), sp = Math.sin(state.camPitch);
    let d = state.camDist;
    for (let tries = 0; tries < 7; tries++) {
      camDesired.set(
        state.camTarget.x + Math.sin(state.camYaw) * cp * d,
        state.camTarget.y + sp * d,
        state.camTarget.z + Math.cos(state.camYaw) * cp * d
      );
      if (!camBlocked(camDesired.x, camDesired.y, camDesired.z)) break;
      d *= 0.74;
      if (d < 3.6) {
        camDesired.set(
          state.camTarget.x + Math.sin(state.camYaw) * cp * 3.6,
          state.camTarget.y + sp * 3.6,
          state.camTarget.z + Math.cos(state.camYaw) * cp * 3.6
        );
        break;
      }
    }

    camera.position.lerp(camDesired, 1 - Math.exp(-14 * dt));
    camera.lookAt(state.camTarget);

    if (state.shake > 0) {
      state.shake = Math.max(0, state.shake - dt * 2.4);
      camera.position.x += (Math.random() - 0.5) * state.shake * 0.35;
      camera.position.y += (Math.random() - 0.5) * state.shake * 0.35;
    }
  }

  /* ---------------------------------------------------------------- flow */
  function resetRun() {
    state.shards = 0;
    state.time = 0;
    state.won = false;
    state.started = true;
    state.intro = false;
    state.camYaw = -2.36;
    state.camPitch = 0.3;
    state.camDist = 10.5;
    state.camDistTarget = 10.5;
    state.camTarget.set(0, 1.25, 0);

    player.pos.set(0, 1.5, 0);
    player.vel.set(0, 0, 0);
    player.grounded = false;
    player.standing = null;
    player.checkpoint.set(0, 0.1, 0);
    player.checkpointIndex = 0;
    player.jumpsUsed = 0;
    player.falls = 0;
    player.facing = Math.PI;
    player.landT = 0;
    player.spinT = 0;

    for (let i = 0; i < level.shards.length; i++) {
      const s = level.shards[i];
      s.taken = false;
      s.group.visible = true;
    }
    level.setBeaconUnlocked(false);
    for (let i = 0; i < pips.length; i++) pips[i].classList.remove("on");
    ui.objective.textContent = "Gather the eight sky shards";
    ui.win.classList.add("hidden");
    ui.hint.classList.remove("gone");
    if (isTouch) ui.hint.classList.add("gone");
    camera.position.set(0, 8, 14);
    state.camPos.copy(camera.position);
  }

  function startGame() {
    if (state.started && !state.won) return;
    resetRun();
    ui.start.classList.add("hidden");
    sfx.click();
    setTimeout(function () { if (!state.won) ui.hint.classList.add("gone"); }, 9000);
  }

  function respawn(manual) {
    if (!state.started || state.won) return;
    const cp = player.checkpoint;
    player.pos.set(cp.x, cp.y + 0.15, cp.z);
    player.vel.set(0, 0, 0);
    player.grounded = false;
    player.standing = null;
    player.jumpsUsed = 0;
    player.jumpQueue = 0;
    state.camTarget.set(cp.x, cp.y + 1.25, cp.z);

    ui.fade.classList.add("on");
    setTimeout(function () { ui.fade.classList.remove("on"); }, 180);
    sfx.respawn();
    dust.emit(cp.x, cp.y + 0.1, cp.z, {
      n: 14, color: 0xe8f2f8, spread: 1.8, up: 1.2, size: 0.15, life: 0.5, gravity: 2
    });
    if (!manual) toast("Back to the last island", true, 1.5);
  }

  function winGame() {
    if (state.won) return;
    state.won = true;
    state.started = false;
    sfx.win();
    if (state.best === 0 || state.time < state.best) {
      state.best = state.time;
      try { localStorage.setItem("skyward.best.v1", String(state.time)); } catch (e) {}
    }
    refreshBest();
    ui.winTime.textContent = fmt(state.time);
    ui.winShards.textContent = state.shards + " / 8";
    ui.winBest.textContent = fmt(state.best);
    ui.win.classList.remove("hidden");
  }

  document.getElementById("startBtn").addEventListener("click", startGame);
  document.getElementById("againBtn").addEventListener("click", function () {
    resetRun();
    ui.win.classList.add("hidden");
    state.started = true;
    setTimeout(function () { ui.hint.classList.add("gone"); }, 9000);
  });
  ui.mute.addEventListener("click", function () {
    sfx.muted = !sfx.muted;
    ui.mute.textContent = sfx.muted ? "🔇" : "🔊";
    ui.mute.classList.toggle("off", sfx.muted);
    if (!sfx.muted) { sfx.ensure(); sfx.click(); }
  });

  /* ---------------------------------------------------------------- resize */
  function resize() {
    const w = window.innerWidth, h = window.innerHeight;
    renderer.setSize(w, h);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    const scale = h * 0.5 / Math.tan((camera.fov * Math.PI) / 360);
    dust.setScale(scale);
    sparks.setScale(scale);
  }
  window.addEventListener("resize", resize);
  resize();

  /* ---------------------------------------------------------------- loop */
  let last = performance.now();
  let worldTime = 0;
  let hudAcc = 0;

  function updateHud(dt) {
    if (state.started && !state.won) state.time += dt;
    ui.timer.textContent = fmt(state.time);
    if (toastTimer > 0) {
      toastTimer -= dt;
      if (toastTimer <= 0) ui.toast.classList.add("hidden");
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    let dt = (now - last) / 1000;
    last = now;
    if (!(dt > 0)) dt = 0;
    dt = Math.min(dt, 0.05);
    worldTime += dt;

    level.update(dt, worldTime);

    if (state.started && !state.won) {
      updatePlayer(dt);
      checkPickups();
    }

    updateCamera(dt);
    dust.update(dt);
    sparks.update(dt);
    updateHud(dt);

    /* idle sculpture glow: slow boost when the beacon is awake */
    if (level.beacon && level.beacon.unlocked) {
      if (Math.random() < 0.12) {
        sparks.emit(
          level.beacon.x + (Math.random() - 0.5) * 2,
          level.beacon.y + 3.4 + (Math.random() - 0.5) * 2,
          level.beacon.z + (Math.random() - 0.5) * 2,
          { n: 1, color: 0x9df3ff, spread: 0.4, up: 1.2, size: 0.18, life: 1.4, gravity: -0.4, alpha: 0.9 }
        );
      }
    }

    renderer.render(scene, camera);
  }

  /* first-frame camera: show the whole spire */
  camera.position.set(Math.sin(state.introAngle) * 96, 45, Math.cos(state.introAngle) * 96);
  camera.lookAt(0, 47, 0);
  state.camTarget.set(0, 1.25, 0);

  document.addEventListener("visibilitychange", function () {
    last = performance.now();
  });

  window.__skyward = { state: state, player: player, level: level, camera: camera, renderer: renderer };
  requestAnimationFrame(frame);
})();
