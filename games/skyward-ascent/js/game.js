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
    falls: 0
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

  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.23, 0.36, 4, 10), ivory);
  torso.position.y = 0.97;
  model.add(torso);

  const chest = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6), eyeMat);
  chest.position.set(0, 1.02, 0.235);
  chest.scale.set(1, 1, 0.5);
  model.add(chest);

  const sash = new THREE.Mesh(new THREE.TorusGeometry(0.235, 0.055, 6, 14), orange);
  sash.rotation.x = Math.PI / 2;
  sash.position.y = 1.24;
  model.add(sash);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.29, 14, 10), ivory);
  head.position.y = 1.53;
  model.add(head);

  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.31, 0.13, 0.09), dark);
  visor.position.set(0, 1.55, 0.24);
  visor.rotation.x = -0.08;
  model.add(visor);

  const eyes = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.045, 0.02), eyeMat);
  eyes.position.set(0, 1.56, 0.291);
  model.add(eyes);

  const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.26, 5), dark);
  ant.position.set(0.13, 1.83, -0.02);
  ant.rotation.z = -0.18;
  model.add(ant);
  const antTip = new THREE.Mesh(new THREE.SphereGeometry(0.045, 6, 5), eyeMat);
  antTip.position.set(0.155, 1.96, -0.02);
  model.add(antTip);

  const pack = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.34, 0.2), navy);
  pack.position.set(0, 1.03, -0.27);
  model.add(pack);
  const tankMat = new THREE.MeshStandardMaterial({ color: 0x435c72, roughness: 0.35, metalness: 0.55 });
  for (const sx of [-1, 1]) {
    const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.24, 7), tankMat);
    tank.position.set(sx * 0.11, 1.12, -0.35);
    model.add(tank);
  }

  const jets = [];
  for (const sx of [-1, 1]) {
    const jet = new THREE.Sprite(jetMat);
    jet.position.set(sx * 0.11, 0.94, -0.36);
    jet.scale.set(0.5, 0.5, 1);
    jet.material = jetMat.clone();
    jet.visible = false;
    model.add(jet);
    jets.push(jet);
  }

  const arms = [];
  for (const sx of [-1, 1]) {
    const pivot = new THREE.Group();
    pivot.position.set(sx * 0.29, 1.16, 0);
    const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.075, 0.28, 3, 7), ivory);
    arm.position.y = -0.18;
    pivot.add(arm);
    const glove = new THREE.Mesh(new THREE.SphereGeometry(0.085, 7, 6), orange);
    glove.position.y = -0.36;
    pivot.add(glove);
    model.add(pivot);
    arms.push(pivot);
  }

  const legs = [];
  for (const sx of [-1, 1]) {
    const pivot = new THREE.Group();
    pivot.position.set(sx * 0.12, 0.62, 0);
    const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.08, 0.3, 3, 7), navy);
    leg.position.y = -0.22;
    pivot.add(leg);
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.1, 0.24), dark);
    foot.position.set(0, -0.44, 0.05);
    pivot.add(foot);
    model.add(pivot);
    legs.push(pivot);
  }

  const cape = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.52, 1, 3), new THREE.MeshStandardMaterial({
    color: 0xf28c3c, side: THREE.DoubleSide, roughness: 0.8
  }));
  cape.position.set(0, 1.0, -0.4);
  cape.rotation.x = 0.12;
  model.add(cape);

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
      sfx.doubleJump();
      burst(player.pos.x, player.pos.y + 0.7, player.pos.z, 0x9df3ff, 14);
      return true;
    }
    return false;
  }

  function updatePlayer(dt) {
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

    /* facing and walk animation */
    const hspeed = Math.hypot(player.vel.x, player.vel.z);
    if (hspeed > 0.6) {
      player.facing = smoothAngle(player.facing, Math.atan2(player.vel.x, player.vel.z), 1 - Math.exp(-12 * dt));
    }
    player.walkPhase += hspeed * dt * 2.1;
    const walk = Math.sin(player.walkPhase);
    const moveAmt = clamp(hspeed / SPEED, 0, 1);

    {
      if (player.grounded) {
        legs[0].rotation.x = walk * 0.62 * moveAmt;
        legs[1].rotation.x = -walk * 0.62 * moveAmt;
        arms[0].rotation.x = -walk * 0.5 * moveAmt;
        arms[1].rotation.x = walk * 0.5 * moveAmt;
        arms[0].rotation.z = 0.08;
        arms[1].rotation.z = -0.08;
      } else {
        legs[0].rotation.x += (0.55 - legs[0].rotation.x) * 0.2;
        legs[1].rotation.x += (-0.25 - legs[1].rotation.x) * 0.2;
        arms[0].rotation.x += (-1.7 - arms[0].rotation.x) * 0.16;
        arms[1].rotation.x += (-1.7 - arms[1].rotation.x) * 0.16;
        arms[0].rotation.z = 0.5;
        arms[1].rotation.z = -0.5;
      }
    }

    const bob = player.grounded ? Math.abs(walk) * 0.045 * moveAmt : 0;
    rig.position.set(player.pos.x, player.pos.y + bob, player.pos.z);
    rig.rotation.y = player.facing;

    cape.rotation.x = 0.12 + clamp(hspeed / SPEED, 0, 1) * 0.35 + (player.grounded ? 0 : 0.35);
    cape.rotation.z = Math.sin(player.walkPhase * 0.8) * 0.08 * moveAmt;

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
