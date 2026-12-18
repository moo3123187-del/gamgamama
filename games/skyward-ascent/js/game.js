/* Skyward Ascent — game loop, climber, camera, title flight, input, HUD. */
(function () {
  "use strict";
  const THREE = window.THREE;
  const LEVEL = window.LEVEL;
  const FX = window.FX;

  const app = document.getElementById("app");
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(58, window.innerWidth / window.innerHeight, 0.08, 900);

  const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: "high-performance", alpha: false });
  renderer.setPixelRatio(1);
  renderer.setSize(window.innerWidth, window.innerHeight);
  if ("outputColorSpace" in renderer && THREE.SRGBColorSpace) renderer.outputColorSpace = THREE.SRGBColorSpace;
  else if ("outputEncoding" in renderer && THREE.sRGBEncoding) renderer.outputEncoding = THREE.sRGBEncoding;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  app.appendChild(renderer.domElement);

  /* Software WebGL (SwiftShader / llvmpipe) is fill-bound at full 720p. Render the 3D
     scene at a lower internal resolution there and let the browser scale the canvas up;
     real GPUs keep full resolution. ?res=0.8 overrides the scale. */
  let softwareGL = false;
  try {
    const gl = renderer.getContext();
    const dbg = gl.getExtension("WEBGL_debug_renderer_info");
    const rname = String(dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER) || "");
    softwareGL = /swiftshader|llvmpipe|softpipe|software|basic render/i.test(rname);
  } catch (e) { softwareGL = false; }
  let resScale = softwareGL ? 0.62 : 1;
  try {
    const qp = new URLSearchParams(window.location.search).get("res");
    if (qp) resScale = clamp(parseFloat(qp) || 1, 0.4, 2);
  } catch (e) {}

  const level = LEVEL.build(scene);
  const sfx = new FX.Sound();
  const dust = new FX.Particles(340, THREE.NormalBlending);
  const sparks = new FX.Particles(420, THREE.AdditiveBlending);
  scene.add(dust.points);
  scene.add(sparks.points);

  /* ---------------------------------------------------------------- tuning */
  const GRAVITY = 30;
  const JUMP = 15;
  const AIR_JUMP = 14;
  const SPEED = 9;
  const SPAWN = new THREE.Vector3(0, 0.02, 0);

  const player = {
    pos: new THREE.Vector3(0, 0.02, 0),
    vel: new THREE.Vector3(),
    radius: 0.36,
    grounded: true,
    standing: level.platforms[0],
    jumpsUsed: 0,
    coyote: 0.1,
    jumpQueue: 0,
    jumpCut: false,
    jumpAge: 0,
    facing: 0.85,
    walkPhase: 0,
    stepPhase: 0,
    checkpoint: new THREE.Vector3(0, 0.1, 0),
    checkpointIndex: 0,
    falls: 0,
    landT: 0,
    spinT: 0,
    spinMax: 0.44,
    airT: 0
  };

  /* ---------------------------------------------------------------- rig */
  const rig = new THREE.Group();
  const model = new THREE.Group();
  rig.add(model);
  scene.add(rig);

  const M = {
    glint: new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3, metalness: 0.0 }),
    cloth: new THREE.MeshStandardMaterial({ color: 0xf2e4c8, roughness: 0.84, metalness: 0.02 }),
    clothShade: new THREE.MeshStandardMaterial({ color: 0xdccaa9, roughness: 0.86, metalness: 0.02 }),
    vest: new THREE.MeshStandardMaterial({ color: 0x1f95ab, roughness: 0.68, metalness: 0.06 }),
    vestDark: new THREE.MeshStandardMaterial({ color: 0x15758a, roughness: 0.72, metalness: 0.06 }),
    scarf: new THREE.MeshStandardMaterial({ color: 0xff7b38, roughness: 0.78, metalness: 0.02, side: THREE.DoubleSide }),
    leather: new THREE.MeshStandardMaterial({ color: 0x80522f, roughness: 0.74, metalness: 0.04 }),
    leatherDark: new THREE.MeshStandardMaterial({ color: 0x4d3322, roughness: 0.8, metalness: 0.04 }),
    indigo: new THREE.MeshStandardMaterial({ color: 0x2b3e62, roughness: 0.82, metalness: 0.02 }),
    skin: new THREE.MeshStandardMaterial({ color: 0xdca27a, roughness: 0.72, metalness: 0.0 }),
    hair: new THREE.MeshStandardMaterial({ color: 0x35221a, roughness: 0.86, metalness: 0.0 }),
    brass: new THREE.MeshStandardMaterial({ color: 0xd9a94b, roughness: 0.32, metalness: 0.72 }),
    steel: new THREE.MeshStandardMaterial({ color: 0xcfd8de, roughness: 0.3, metalness: 0.65 }),
    wood: new THREE.MeshStandardMaterial({ color: 0x8a5f3c, roughness: 0.8, metalness: 0.02 }),
    eye: new THREE.MeshStandardMaterial({ color: 0x9df3ff, emissive: 0x4adcff, emissiveIntensity: 2.0, roughness: 0.3 }),
    eyeDark: new THREE.MeshStandardMaterial({ color: 0x1a222c, roughness: 0.4 }),
    glow: new THREE.MeshBasicMaterial({ color: 0xb6f9ff })
  };
  /* rigid character parts are merged per moving group into one vertex-coloured mesh */
  const MC = {
    cloth: 0xf2e4c8, clothShade: 0xdccaa9, vest: 0x1f95ab, vestDark: 0x15758a, scarf: 0xff7b38,
    leather: 0x80522f, leatherDark: 0x4d3322, indigo: 0x2b3e62, skin: 0xdca27a, hair: 0x35221a,
    brass: 0xd9a94b, steel: 0xcfd8de, wood: 0x8a5f3c, glint: 0xffffff, eyeDark: 0x1a222c
  };
  for (const mk in MC) M[mk].userData.c = MC[mk];

  const merges = new Map();
  const _mm = new THREE.Matrix4(), _mq = new THREE.Quaternion(), _me = new THREE.Euler();
  const _mp = new THREE.Vector3(), _ms = new THREE.Vector3();
  function mergeInto(parent, geo, color, x, y, z, rx, ry, rz, sx, sy, sz) {
    let acc = merges.get(parent);
    if (!acc) { acc = { pos: [], nrm: [], col: [] }; merges.set(parent, acc); }
    const g = geo.index ? geo.toNonIndexed() : geo;
    const p = g.attributes.position, n = g.attributes.normal;
    if (!p || !n) return;
    _mp.set(x || 0, y || 0, z || 0);
    _me.set(rx || 0, ry || 0, rz || 0);
    _mq.setFromEuler(_me);
    _ms.set(sx == null ? 1 : sx, sy == null ? 1 : sy, sz == null ? 1 : sz);
    _mm.compose(_mp, _mq, _ms);
    const nm = new THREE.Matrix3().getNormalMatrix(_mm);
    const c = color && color.isColor ? color : new THREE.Color(color);
    const v = new THREE.Vector3(), nn = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i).applyMatrix4(_mm);
      nn.fromBufferAttribute(n, i).applyMatrix3(nm).normalize();
      acc.pos.push(v.x, v.y, v.z);
      acc.nrm.push(nn.x, nn.y, nn.z);
      acc.col.push(c.r, c.g, c.b);
    }
  }
  function flushMerges() {
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.64, metalness: 0.1, side: THREE.DoubleSide });
    merges.forEach(function (acc, parent) {
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.Float32BufferAttribute(acc.pos, 3));
      g.setAttribute("normal", new THREE.Float32BufferAttribute(acc.nrm, 3));
      g.setAttribute("color", new THREE.Float32BufferAttribute(acc.col, 3));
      g.computeBoundingSphere();
      parent.add(new THREE.Mesh(g, mat));
    });
    merges.clear();
  }

  function loft(rings, radial, arc0, arc1) {
    radial = radial || 14;
    const closed = arc0 == null;
    const a0 = closed ? 0 : arc0, a1 = closed ? Math.PI * 2 : arc1;
    const pos = [], uv = [], idx = [];
    const cols = closed ? radial + 1 : radial + 1;
    for (let r = 0; r < rings.length; r++) {
      const ring = rings[r];
      for (let i = 0; i <= radial; i++) {
        const a = a0 + (a1 - a0) * (i / radial);
        let y = ring.y;
        if (ring.wave) y += Math.sin(a * 3 + (ring.wavePh || 0)) * ring.wave;
        pos.push((ring.dx || 0) + Math.cos(a) * ring.rx, y, (ring.dz || 0) + Math.sin(a) * ring.rz);
        uv.push(i / radial, r / Math.max(1, rings.length - 1));
      }
    }
    for (let r = 0; r < rings.length - 1; r++) {
      for (let i = 0; i < radial; i++) {
        const a = r * cols + i, b = a + cols;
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
    const g = new THREE.ExtrudeGeometry(s, {
      depth: d, bevelEnabled: true, bevelThickness: Math.min(0.02, d * 0.18), bevelSize: Math.min(0.02, w * 0.09),
      bevelSegments: 1, curveSegments: 3
    });
    g.translate(0, 0, -d / 2);
    return g;
  }
  function blob(r, detail, jit, sy, seed) {
    const g = new THREE.IcosahedronGeometry(r, detail || 0);
    if (jit) {
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
        const h = Math.sin(Math.round(x * 1000) * 0.17 + Math.round(y * 1000) * 0.31 + Math.round(z * 1000) * 0.23 + (seed || 0)) * 43758.5453;
        const k = 1 + ((h - Math.floor(h)) - 0.5) * 2 * jit;
        p.setXYZ(i, x * k, y * k * (sy || 1), z * k);
      }
      g.computeVertexNormals();
    }
    return g;
  }
  function addPart(parent, geo, mat, x, y, z, rx, ry, rz, sx, sy, sz) {
    if (mat && mat.userData && mat.userData.c != null) {
      mergeInto(parent, geo, mat.userData.c, x, y, z, rx, ry, rz, sx, sy, sz);
      return null;
    }
    const m = new THREE.Mesh(geo, mat);
    if (x || y || z) m.position.set(x || 0, y || 0, z || 0);
    if (rx || ry || rz) m.rotation.set(rx || 0, ry || 0, rz || 0);
    if (sx != null) m.scale.set(sx, sy == null ? sx : sy, sz == null ? sx : sz);
    parent.add(m);
    return m;
  }
  function tubeMesh(parent, pts, radii, mat, sides) {
    const g = SkyTube(pts, radii, sides || 6);
    return addPart(parent, g, mat);
  }
  /* tube along a list of Vector3 points (smooth) */
  function SkyTube(pts, radii, sides) {
    const rings = [];
    let prevN = null;
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i];
      const t = new THREE.Vector3();
      if (i === 0) t.subVectors(pts[1], pts[0]);
      else if (i === pts.length - 1) t.subVectors(pts[i], pts[i - 1]);
      else t.subVectors(pts[i + 1], pts[i - 1]);
      t.normalize();
      let nrm;
      if (!prevN) { nrm = new THREE.Vector3(1, 0, 0); if (Math.abs(t.x) > 0.85) nrm.set(0, 0, 1); nrm.crossVectors(t, nrm).normalize(); }
      else nrm = prevN.clone().sub(t.clone().multiplyScalar(prevN.dot(t))).normalize();
      prevN = nrm;
      const bin = new THREE.Vector3().crossVectors(t, nrm).normalize();
      const rad = Array.isArray(radii) ? radii[i] : radii;
      const ring = [];
      for (let k = 0; k < sides; k++) {
        const a = (k / sides) * Math.PI * 2;
        ring.push([
          p.x + (nrm.x * Math.cos(a) + bin.x * Math.sin(a)) * rad,
          p.y + (nrm.y * Math.cos(a) + bin.y * Math.sin(a)) * rad,
          p.z + (nrm.z * Math.cos(a) + bin.z * Math.sin(a)) * rad
        ]);
      }
      rings.push(ring);
    }
    return window.LEVELKIT.loft(rings, { capBottom: true, capTop: true, flip: true });
  }

  /* ------------------------------------------------------------ climber
     A sky-courier in a cream tunic, teal vest, indigo trousers, leather boots
     and bracers, brass-rimmed goggles, a fluttering orange scarf and half-cape,
     a pack with bedroll and a wind staff strapped across the back. */
  const body = new THREE.Group();
  model.add(body);

  /* tunic torso */
  addPart(body, loft([
    { y: 0.86, rx: 0.19, rz: 0.145 }, { y: 0.94, rx: 0.205, rz: 0.152 }, { y: 1.06, rx: 0.198, rz: 0.146 },
    { y: 1.2, rx: 0.232, rz: 0.16 }, { y: 1.33, rx: 0.262, rz: 0.172 }, { y: 1.42, rx: 0.228, rz: 0.15 },
    { y: 1.48, rx: 0.13, rz: 0.11 }, { y: 1.52, rx: 0.085, rz: 0.08 }
  ], 16), M.cloth);
  /* teal vest (slightly larger shell) with cream opening + brass buttons */
  addPart(body, loft([
    { y: 1.02, rx: 0.215, rz: 0.16 }, { y: 1.12, rx: 0.228, rz: 0.166 }, { y: 1.26, rx: 0.252, rz: 0.176 },
    { y: 1.37, rx: 0.268, rz: 0.18 }, { y: 1.44, rx: 0.222, rz: 0.152 }
  ], 16), M.vest);
  addPart(body, loft([
    { y: 1.03, rx: 0.085, rz: 0.035, dz: 0.146 }, { y: 1.16, rx: 0.095, rz: 0.04, dz: 0.158 },
    { y: 1.32, rx: 0.09, rz: 0.036, dz: 0.168 }, { y: 1.43, rx: 0.05, rz: 0.026, dz: 0.152 }
  ], 10), M.cloth);
  for (let i = 0; i < 3; i++) addPart(body, new THREE.SphereGeometry(0.022, 8, 6), M.brass, 0.05, 1.12 + i * 0.105, 0.175 + i * 0.006);
  /* short shoulder mantle in darker teal */
  addPart(body, loft([
    { y: 1.4, rx: 0.28, rz: 0.185, wave: 0.02 }, { y: 1.45, rx: 0.25, rz: 0.165 }, { y: 1.5, rx: 0.13, rz: 0.11 }
  ], 16), M.vestDark);
  /* tunic skirt with a wavy hem */
  addPart(body, loft([
    { y: 0.66, rx: 0.305, rz: 0.225, wave: 0.035, wavePh: 0.4 }, { y: 0.78, rx: 0.262, rz: 0.198, wave: 0.015 },
    { y: 0.9, rx: 0.212, rz: 0.158 }
  ], 16), M.clothShade);
  /* belt, buckle, hip pouch */
  addPart(body, loft([
    { y: 0.885, rx: 0.214, rz: 0.162 }, { y: 0.905, rx: 0.224, rz: 0.17 }, { y: 0.95, rx: 0.214, rz: 0.162 }
  ], 16), M.leatherDark);
  addPart(body, roundedBox(0.095, 0.075, 0.04, 0.018), M.brass, 0, 0.918, 0.172);
  addPart(body, roundedBox(0.15, 0.17, 0.1, 0.04), M.leather, 0.19, 0.86, 0.07, 0, 0.4, -0.1);
  addPart(body, roundedBox(0.16, 0.05, 0.11, 0.02), M.leatherDark, 0.19, 0.93, 0.07, 0, 0.4, -0.1);
  /* satchel on the left hip and its cross strap */
  addPart(body, roundedBox(0.24, 0.24, 0.13, 0.05), M.leather, -0.2, 0.91, -0.1, 0.08, -0.35, 0.08);
  addPart(body, roundedBox(0.25, 0.09, 0.14, 0.03), M.leatherDark, -0.2, 1.0, -0.1, 0.08, -0.35, 0.08);
  addPart(body, new THREE.SphereGeometry(0.024, 8, 6), M.brass, -0.235, 0.98, -0.04);
  tubeMesh(body, [new THREE.Vector3(-0.235, 0.97, 0.04), new THREE.Vector3(-0.06, 1.24, 0.175), new THREE.Vector3(0.17, 1.44, 0.1), new THREE.Vector3(0.23, 1.42, -0.08)], [0.03, 0.032, 0.032, 0.03], M.leatherDark, 6);
  tubeMesh(body, [new THREE.Vector3(-0.235, 0.97, -0.16), new THREE.Vector3(-0.05, 1.24, -0.17), new THREE.Vector3(0.17, 1.42, -0.13)], [0.03, 0.03, 0.028], M.leatherDark, 6);

  /* scarf collar */
  addPart(body, loft([
    { y: 1.44, rx: 0.145, rz: 0.125 }, { y: 1.496, rx: 0.185, rz: 0.155 }, { y: 1.55, rx: 0.15, rz: 0.13 }
  ], 16), M.scarf);
  addPart(body, loft([
    { y: 1.5, rx: 0.14, rz: 0.12, dz: -0.02 }, { y: 1.56, rx: 0.12, rz: 0.1, dz: -0.03 }
  ], 14), M.scarf);

  /* head */
  const headG = new THREE.Group();
  headG.position.set(0, 1.5, 0);
  body.add(headG);
  addPart(headG, loft([
    { y: 0.0, rx: 0.062, rz: 0.066 }, { y: 0.045, rx: 0.118, rz: 0.122 }, { y: 0.11, rx: 0.152, rz: 0.155 },
    { y: 0.19, rx: 0.166, rz: 0.17, dz: -0.006 }, { y: 0.27, rx: 0.15, rz: 0.158, dz: -0.012 },
    { y: 0.325, rx: 0.085, rz: 0.09, dz: -0.01 }, { y: 0.345, rx: 0.02, rz: 0.02 }
  ], 16), M.skin);
  addPart(headG, blob(0.026, 0, 0, 1.1), M.skin, 0, 0.135, 0.168, 0, 0, 0, 1, 1.25, 1);
  for (const sx of [-1, 1]) {
    addPart(headG, blob(0.034, 0, 0, 1.25), M.skin, sx * 0.163, 0.14, -0.005);
    addPart(headG, blob(0.017, 0, 0, 1.2), M.eyeDark, sx * 0.064, 0.152, 0.15, 0, 0, 0, 1, 1.25, 0.6);
    addPart(headG, blob(0.007, 0, 0, 1), M.glint, sx * 0.058, 0.158, 0.163);
  }
  /* hair: cap, fringe, quiff and back tuft */
  addPart(headG, loft([
    { y: 0.17, rx: 0.172, rz: 0.176, dz: -0.024 }, { y: 0.25, rx: 0.168, rz: 0.172, dz: -0.02 },
    { y: 0.32, rx: 0.135, rz: 0.14, dz: -0.016 }, { y: 0.365, rx: 0.045, rz: 0.05, dz: -0.012 }
  ], 14), M.hair);
  addPart(headG, blob(0.075, 0, 0.22, 0.8, 2), M.hair, 0.05, 0.3, 0.115, 0.2, 0, -0.3, 1.15, 0.8, 1);
  addPart(headG, blob(0.068, 0, 0.22, 0.8, 3), M.hair, -0.085, 0.29, 0.09, 0.1, 0, 0.35, 1.1, 0.85, 1);
  addPart(headG, blob(0.06, 0, 0.2, 0.9, 4), M.hair, 0.01, 0.36, 0.05, -0.35, 0, 0.1, 1, 0.9, 1.25);
  addPart(headG, blob(0.07, 0, 0.2, 1.1, 5), M.hair, 0, 0.2, -0.155, 0.25, 0, 0, 1.25, 1.1, 0.9);
  addPart(headG, blob(0.05, 0, 0.2, 1.2, 6), M.hair, 0.155, 0.2, -0.04, 0, 0, 0, 0.65, 1.2, 1);
  addPart(headG, blob(0.05, 0, 0.2, 1.2, 7), M.hair, -0.155, 0.2, -0.04, 0, 0, 0, 0.65, 1.2, 1);
  /* brass goggles resting on the forehead */
  addPart(headG, loft([
    { y: 0.212, rx: 0.176, rz: 0.179, dz: -0.01 }, { y: 0.236, rx: 0.18, rz: 0.184, dz: -0.012 }, { y: 0.26, rx: 0.172, rz: 0.178, dz: -0.01 }
  ], 16), M.leatherDark);
  for (const sx of [-1, 1]) {
    const lens = addPart(headG, new THREE.TorusGeometry(0.048, 0.018, 8, 16), M.brass, sx * 0.074, 0.262, 0.148, -0.32, 0, 0);
    addPart(headG, new THREE.CircleGeometry(0.044, 14), M.eye, sx * 0.074, 0.266, 0.142, -0.32, 0, 0);
  }

  /* arms */
  const arms = [], elbows = [];
  for (const sx of [-1, 1]) {
    const pivot = new THREE.Group();
    pivot.position.set(sx * 0.3, 1.36, 0);
    body.add(pivot);
    /* shoulder pad (leather on the left, cloth on the right) */
    addPart(pivot, loft([
      { y: -0.075, rx: 0.095, rz: 0.11 }, { y: 0.02, rx: 0.145, rz: 0.142 }, { y: 0.095, rx: 0.125, rz: 0.125 }, { y: 0.14, rx: 0.05, rz: 0.06 }
    ], 12), sx < 0 ? M.leather : M.vest, sx * 0.012, 0, 0);
    if (sx < 0) addPart(pivot, loft([
      { y: -0.055, rx: 0.125, rz: 0.13 }, { y: -0.025, rx: 0.146, rz: 0.148 }, { y: 0.008, rx: 0.138, rz: 0.14 }
    ], 12), M.brass, sx * 0.012, 0, 0);
    /* sleeve */
    addPart(pivot, loft([
      { y: -0.27, rx: 0.068, rz: 0.072 }, { y: -0.18, rx: 0.078, rz: 0.082 }, { y: -0.04, rx: 0.09, rz: 0.094 }, { y: 0.02, rx: 0.088, rz: 0.092 }
    ], 12, 0, Math.PI * 2, 0), M.cloth);
    addPart(pivot, loft([
      { y: -0.262, rx: 0.078, rz: 0.082 }, { y: -0.225, rx: 0.086, rz: 0.09 }, { y: -0.19, rx: 0.076, rz: 0.08 }
    ], 12), M.clothShade);
    const elbow = new THREE.Group();
    elbow.position.set(0, -0.265, 0);
    pivot.add(elbow);
    /* elbow joint + leather bracer + brass band + glove */
    addPart(elbow, blob(0.062, 1, 0.04), M.cloth, 0, 0, 0, 0, 0, 0, 1, 1.05, 1.05);
    addPart(elbow, loft([
      { y: -0.27, rx: 0.058, rz: 0.064 }, { y: -0.19, rx: 0.07, rz: 0.074 }, { y: -0.06, rx: 0.08, rz: 0.084 }, { y: -0.015, rx: 0.07, rz: 0.074 }
    ], 12), M.leather);
    addPart(elbow, loft([
      { y: -0.225, rx: 0.064, rz: 0.069 }, { y: -0.2, rx: 0.082, rz: 0.086 }, { y: -0.17, rx: 0.074, rz: 0.078 }
    ], 12), M.brass);
    addPart(elbow, loft([
      { y: -0.385, rx: 0.026, rz: 0.032 }, { y: -0.35, rx: 0.062, rz: 0.07 }, { y: -0.305, rx: 0.074, rz: 0.08 }, { y: -0.262, rx: 0.062, rz: 0.067 }
    ], 12), M.leatherDark);
    /* thumb */
    addPart(elbow, blob(0.026, 0, 0, 1.3), M.leatherDark, sx * -0.045, -0.33, 0.035, 0, 0, sx * 0.5);
    arms.push(pivot); elbows.push(elbow);
  }

  /* legs */
  const legs = [], knees = [];
  for (const sx of [-1, 1]) {
    const pivot = new THREE.Group();
    pivot.position.set(sx * 0.125, 0.93, 0);
    body.add(pivot);
    addPart(pivot, loft([
      { y: -0.4, rx: 0.085, rz: 0.092 }, { y: -0.28, rx: 0.098, rz: 0.105 }, { y: -0.12, rx: 0.115, rz: 0.122 }, { y: 0.03, rx: 0.108, rz: 0.112 }
    ], 14), M.indigo);
    const knee = new THREE.Group();
    knee.position.set(0, -0.4, 0);
    pivot.add(knee);
    addPart(knee, blob(0.074, 1, 0.04), M.indigo, 0, 0, 0.008, 0, 0, 0, 1, 1.05, 1.05);
    /* shin with cloth wraps */
    addPart(knee, loft([
      { y: -0.42, rx: 0.062, rz: 0.07 }, { y: -0.3, rx: 0.076, rz: 0.082 }, { y: -0.12, rx: 0.088, rz: 0.094 }, { y: 0.02, rx: 0.08, rz: 0.086 }
    ], 14), M.indigo);
    addPart(knee, loft([
      { y: -0.29, rx: 0.078, rz: 0.085 }, { y: -0.25, rx: 0.09, rz: 0.095 }, { y: -0.21, rx: 0.08, rz: 0.086 }
    ], 14), M.cloth);
    addPart(knee, loft([
      { y: -0.17, rx: 0.074, rz: 0.082 }, { y: -0.13, rx: 0.088, rz: 0.094 }, { y: -0.09, rx: 0.08, rz: 0.086 }
    ], 14), M.cloth);
    /* boot shaft, folded cuff, foot and sole */
    addPart(knee, loft([
      { y: -0.53, rx: 0.07, rz: 0.08, dz: 0.012 }, { y: -0.46, rx: 0.084, rz: 0.09, dz: 0.008 }, { y: -0.39, rx: 0.082, rz: 0.088, dz: 0.004 }, { y: -0.34, rx: 0.076, rz: 0.082 }
    ], 14), M.leather);
    addPart(knee, loft([
      { y: -0.37, rx: 0.084, rz: 0.09 }, { y: -0.335, rx: 0.104, rz: 0.108 }, { y: -0.3, rx: 0.088, rz: 0.092 }
    ], 14), M.leatherDark);
    addPart(knee, roundedBox(0.168, 0.115, 0.36, 0.055), M.leather, 0, -0.482, 0.085, 0.06, 0, 0);
    addPart(knee, blob(0.085, 1, 0.05, 0.75), M.leather, 0, -0.47, 0.215, 0, 0, 0, 1.0, 0.86, 1.05);
    addPart(knee, roundedBox(0.178, 0.04, 0.385, 0.018), M.leatherDark, 0, -0.528, 0.085, 0.02, 0, 0);
    legs.push(pivot); knees.push(knee);
  }

  /* pack: leather satchel-back, flap, bedroll and a wind staff on the back */
  addPart(body, roundedBox(0.34, 0.36, 0.17, 0.07), M.leather, 0, 1.23, -0.25);
  addPart(body, roundedBox(0.36, 0.12, 0.19, 0.05), M.leatherDark, 0, 1.38, -0.255);
  addPart(body, roundedBox(0.1, 0.09, 0.03, 0.02), M.brass, 0, 1.29, -0.345);
  const roll = addPart(body, lathe([[0.001, -0.21], [0.07, -0.21], [0.088, -0.17], [0.088, 0.17], [0.07, 0.21], [0.001, 0.21]], 12), M.cloth, 0, 1.47, -0.255, 0, 0, Math.PI / 2);
  for (const bx of [-0.11, 0.11]) addPart(body, new THREE.TorusGeometry(0.092, 0.018, 6, 14), M.leatherDark, bx, 1.47, -0.255, 0, Math.PI / 2, 0);
  /* wind staff diagonally on the back */
  const staff = new THREE.Group();
  staff.position.set(0, 1.18, -0.35);
  staff.rotation.z = -0.52;
  body.add(staff);
  addPart(staff, lathe([[0.022, -0.55], [0.027, -0.2], [0.027, 0.4], [0.02, 0.56]], 8), M.wood);
  for (const by of [-0.3, 0.32]) addPart(staff, lathe([[0.034, by - 0.03], [0.04, by], [0.034, by + 0.03]], 8), M.brass);
  addPart(staff, lathe([[0.001, 0.54], [0.045, 0.58], [0.07, 0.66], [0.04, 0.76], [0.001, 0.82]], 9), M.brass);
  addPart(staff, blob(0.075, 0, 0, 1.6), M.glow, 0, 0.86, 0, 0, 0, 0, 1, 1, 1);
  addPart(staff, new THREE.TorusGeometry(0.085, 0.014, 6, 16), M.wood, 0, 0.7, 0, Math.PI / 2, 0, 0);
  /* tiny hanging ribbon on the staff */
  const charmGeo = new THREE.PlaneGeometry(0.07, 0.3, 1, 4);
  charmGeo.translate(0, -0.15, 0);
  addPart(staff, charmGeo, M.scarf, 0.07, 0.52, 0, 0.2, 0, 0.5);

  /* collapse every rigid part built so far into one mesh per moving group */
  flushMerges();

  /* half-cape with teal gradient and ember hem */
  const capeGeo = new THREE.PlaneGeometry(0.6, 0.8, 4, 8);
  capeGeo.translate(0, -0.4, 0);
  {
    const p = capeGeo.attributes.position;
    const cols = new Float32Array(p.count * 3);
    const cTop = new THREE.Color(0x1b6f84), cMid = new THREE.Color(0x2a9db2), cHem = new THREE.Color(0xff8a3c);
    for (let i = 0; i < p.count; i++) {
      const t = -p.getY(i) / 0.8;
      const c = t > 0.86 ? cHem : cTop.clone().lerp(cMid, t * 1.1);
      cols[i * 3] = c.r; cols[i * 3 + 1] = c.g; cols[i * 3 + 2] = c.b;
      p.setX(i, p.getX(i) * (0.72 + t * 0.42));
    }
    capeGeo.setAttribute("color", new THREE.BufferAttribute(cols, 3));
    capeGeo.computeVertexNormals();
  }
  const capeMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, metalness: 0.02, side: THREE.DoubleSide });
  const cape = new THREE.Mesh(capeGeo, capeMat);
  cape.position.set(0, 1.42, -0.2);
  cape.rotation.x = 0.14;
  body.add(cape);

  /* two long orange scarf tails */
  function makeTail(w, len, phase) {
    const g = new THREE.PlaneGeometry(w, len, 2, 10);
    g.translate(0, -len, 0);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const t = -p.getY(i) / len;
      p.setX(i, p.getX(i) * (0.62 + Math.sin(t * Math.PI) * 0.55) * (1 - t * 0.45));
    }
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, M.scarf);
    m.position.set(0, 0, 0);
    m.userData = { len: len, phase: phase, w: w };
    return m;
  }
  const scarfRoot = new THREE.Group();
  scarfRoot.position.set(0, 1.49, -0.15);
  body.add(scarfRoot);
  const tails = [makeTail(0.2, 1.22, 0.0), makeTail(0.17, 0.92, 1.7)];
  tails[0].position.set(-0.07, 0, 0);
  tails[1].position.set(0.09, -0.01, -0.02);
  scarfRoot.add(tails[0]);
  scarfRoot.add(tails[1]);

  /* boot wind glows + double-jump ring (world-space under the rig) */
  const bootTex = FX.glowTexture("rgba(170,250,255,0.95)", "rgba(60,180,255,0)");
  const jets = [];
  for (const sx of [-1, 1]) {
    const jet = new THREE.Sprite(new THREE.SpriteMaterial({
      map: bootTex, color: 0x9df3ff, transparent: true, opacity: 0.8, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false
    }));
    jet.position.set(sx * 0.125, 0.08, 0);
    jet.visible = false;
    rig.add(jet);
    jets.push(jet);
  }
  const spinRing = new THREE.Mesh(new THREE.RingGeometry(0.34, 0.5, 28), new THREE.MeshBasicMaterial({
    color: 0xaef6ff, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false
  }));
  spinRing.rotation.x = -Math.PI / 2;
  spinRing.position.y = 0.55;
  rig.add(spinRing);

  const shadowMat = new THREE.MeshBasicMaterial({ color: 0x0a1522, transparent: true, opacity: 0.24, depthWrite: false });
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(0.54, 18), shadowMat);
  shadow.rotation.x = -Math.PI / 2;
  scene.add(shadow);

  /* ---------------------------------------------------------------- state */
  const state = {
    started: false,
    won: false,
    phase: "title",
    time: 0,
    shards: 0,
    best: 0,
    intro: true,
    introT: 0,
    winT: 0,
    winShown: false,
    skipIntro: false,
    camYaw: -2.36,
    camPitch: 0.3,
    camDist: 10.5,
    camDistTarget: 10.5,
    camTarget: new THREE.Vector3(0, 1.25, 0),
    camPos: new THREE.Vector3(),
    shake: 0,
    fovKick: 0,
    titleFov: 52
  };

  try { state.best = parseFloat(localStorage.getItem("skyward.best.v1") || "0") || 0; } catch (e) { state.best = 0; }

  const ui = {
    timer: document.getElementById("timer"),
    best: document.getElementById("best"),
    menuBest: document.getElementById("menuBest"),
    objective: document.getElementById("objective"),
    shards: document.getElementById("shardBar"),
    toast: document.getElementById("toast"),
    hint: document.getElementById("hint"),
    start: document.getElementById("start"),
    win: document.getElementById("win"),
    fade: document.getElementById("fade"),
    cine: document.getElementById("cine"),
    hud: document.getElementById("hud"),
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
    const label = state.best > 0 ? fmt(state.best) : "—";
    ui.best.textContent = state.best > 0 ? "Best " + label : "Best —";
    if (ui.menuBest) ui.menuBest.textContent = label;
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
    if (state.started && !state.won) {
      player.jumpQueue = 0.14;
      unlockAudio();
      return;
    }
    if (state.phase === "intro" && state.introT > 0.3) skipIntro();
  }
  function releaseJump() {
    /* a held jump cuts to a shorter hop; quick taps keep the full arc, and the
       air jump always keeps its full height so double jumps stay reliable */
    if (player.jumpCut && !player.grounded && player.vel.y > 4.5 && player.jumpAge > 0.1) {
      player.vel.y *= 0.7;
    }
    player.jumpCut = false;
  }

  window.addEventListener("keydown", function (e) {
    const tag = (e.target && e.target.tagName) || "";
    if (tag === "INPUT" || tag === "TEXTAREA") return;
    if (["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].indexOf(e.code) !== -1) e.preventDefault();
    if (e.repeat) return;
    keys[e.code] = true;
    unlockAudio();
    if (e.code === "Space") queueJump();
    if (e.code === "Escape" && state.phase === "intro") skipIntro();
    if (e.code === "KeyR") respawn(true);
    if (e.code === "Enter" && !state.started) {
      if (state.phase === "title") startGame();
      else if (state.phase === "intro") skipIntro();
      else if (state.won && state.winShown) startGame();
    }
  });
  window.addEventListener("keyup", function (e) {
    keys[e.code] = false;
    if (e.code === "Space" || e.code === "ArrowUp" || e.code === "KeyW") releaseJump();
  });
  window.addEventListener("blur", function () {
    for (const k in keys) keys[k] = false;
    joyX = joyY = 0;
    if (ui.knob) ui.knob.style.transform = "";
  });

  const canvas = renderer.domElement;
  canvas.addEventListener("pointerdown", function (e) {
    unlockAudio();
    if (state.phase === "intro" && state.introT > 0.3) { skipIntro(); return; }
    if (e.pointerType === "touch") {
      if (e.clientX < window.innerWidth * 0.45) return;
      if (lookPointer !== null) return;
      lookPointer = e.pointerId;
      lookX = e.clientX; lookY = e.clientY;
    } else {
      if (dragPointer !== null) return;
      dragPointer = e.pointerId;
      dragX = e.clientX; dragY = e.clientY;
      canvas.classList.add("dragging");
    }
    if (canvas.setPointerCapture) { try { canvas.setPointerCapture(e.pointerId); } catch (err) {} }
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
    if (e.pointerId === dragPointer) { dragPointer = null; canvas.classList.remove("dragging"); }
    if (e.pointerId === lookPointer) lookPointer = null;
  }
  canvas.addEventListener("pointerup", endPointer);
  canvas.addEventListener("pointercancel", endPointer);
  canvas.addEventListener("contextmenu", function (e) { e.preventDefault(); });
  canvas.addEventListener("wheel", function (e) {
    e.preventDefault();
    state.camDistTarget = clamp(state.camDistTarget + Math.sign(e.deltaY) * 0.9, 5.5, 17);
  }, { passive: false });

  if (ui.stick) {
    let stickPointer = null;
    const stickRect = function () { return ui.stick.getBoundingClientRect(); };
    ui.stick.addEventListener("pointerdown", function (e) {
      e.preventDefault();
      if (stickPointer !== null) return;
      stickPointer = e.pointerId;
      unlockAudio();
      if (ui.stick.setPointerCapture) { try { ui.stick.setPointerCapture(e.pointerId); } catch (err) {} }
      moveStick(e);
    });
    function moveStick(e) {
      if (e.pointerId !== stickPointer) return;
      const r = stickRect();
      const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      let dx = (e.clientX - cx) / (r.width * 0.42);
      let dy = (e.clientY - cy) / (r.height * 0.42);
      const len = Math.hypot(dx, dy);
      if (len > 1) { dx /= len; dy /= len; }
      joyX = Math.abs(dx) < 0.12 ? 0 : dx;
      joyY = Math.abs(dy) < 0.12 ? 0 : dy;
      ui.knob.style.transform = "translate(" + dx * r.width * 0.3 + "px," + dy * r.height * 0.3 + "px)";
    }
    ui.stick.addEventListener("pointermove", function (e) { e.preventDefault(); moveStick(e); });
    function endStick(e) {
      if (e.pointerId !== stickPointer) return;
      stickPointer = null; joyX = joyY = 0;
      ui.knob.style.transform = "";
    }
    ui.stick.addEventListener("pointerup", endStick);
    ui.stick.addEventListener("pointercancel", endStick);
  }

  const jumpBtn = document.getElementById("jumpBtn");
  if (jumpBtn) {
    jumpBtn.addEventListener("pointerdown", function (e) { e.preventDefault(); queueJump(); jumpBtn.classList.add("down"); });
    jumpBtn.addEventListener("pointerup", function () { jumpBtn.classList.remove("down"); releaseJump(); });
    jumpBtn.addEventListener("pointercancel", function () { jumpBtn.classList.remove("down"); releaseJump(); });
  }

  if (isTouch && ui.touch) {
    ui.touch.classList.remove("hidden");
    ui.hint.classList.add("gone");
  }

  /* ---------------------------------------------------------------- helpers */
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function smoothAngle(a, b, t) {
    const d = Math.atan2(Math.sin(b - a), Math.cos(b - a));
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
      n: 10 + Math.floor(power * 4), color: 0xe3ecf1, spread: 1.8 + power * 1.4, up: 0.8,
      size: 0.17, life: 0.55, gravity: 2.0, alpha: 0.55, jitter: 0.32
    });
  }
  function jumpDust() {
    dust.emit(player.pos.x, player.pos.y + 0.05, player.pos.z, {
      n: 7, color: 0xe8f1f6, spread: 1.1, up: 0.7, size: 0.13, life: 0.4, gravity: 2, alpha: 0.5
    });
  }
  function footPuff(x, y, z) {
    dust.emit(x, y + 0.05, z, { n: 2, color: 0xe8f1f6, spread: 0.5, up: 0.35, size: 0.1, life: 0.32, gravity: 1.4, alpha: 0.4 });
  }
  function burst(x, y, z, color, n) {
    sparks.emit(x, y, z, {
      n: n, color: color, spread: 3.2, up: 2.2, size: 0.2, life: 0.85, gravity: 5.5, drag: 1.6, alpha: 1
    });
  }
  function windBurst(x, y, z, color, n) {
    sparks.emit(x, y, z, {
      n: n, color: color, spread: 4.4, up: 0.5, size: 0.17, life: 0.6, gravity: 0.4, drag: 2.4, alpha: 0.95, jitter: 0.4
    });
  }

  /* ---------------------------------------------------------------- motion */
  function onLand(p, vy) {
    const power = clamp((vy * -1) / 16, 0, 1);
    player.landT = 0.2 + power * 0.1;
    landDust(power);
    if (vy < -6) { sfx.land(power); if (power > 0.55) state.shake = Math.max(state.shake, power * 0.5); }
    if (p.safe && p.index >= player.checkpointIndex && p.top >= player.checkpoint.y - 0.6) {
      const fresh = p.index > player.checkpointIndex;
      player.checkpoint.set(p.x, p.top + 0.05, p.z);
      player.checkpointIndex = p.index;
      if (fresh && p.index > 0) {
        sfx.checkpoint();
        burst(p.x, p.top + 0.3, p.z, 0xffd27a, 12);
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
      player.jumpCut = true;
      player.jumpAge = 0;
      sfx.jump();
      jumpDust();
      return true;
    }
    if (player.jumpsUsed < 2) {
      player.vel.y = AIR_JUMP;
      player.jumpsUsed = 2;
      player.jumpQueue = 0;
      player.jumpCut = false;
      player.spinT = player.spinMax;
      state.fovKick = 1;
      sfx.doubleJump();
      windBurst(player.pos.x, player.pos.y + 0.5, player.pos.z, 0x9df3ff, 18);
      burst(player.pos.x, player.pos.y + 0.6, player.pos.z, 0xffffff, 8);
      return true;
    }
    return false;
  }

  function updatePlayer(dt) {
    player.landT = Math.max(0, player.landT - dt);
    player.spinT = Math.max(0, player.spinT - dt);
    if (player.grounded && player.standing && player.standing.moving) {
      player.pos.x += player.standing.dx;
      player.pos.z += player.standing.dz;
    }

    const inputOn = state.started && !state.won;
    const ix = inputOn ? ((keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0)) : 0;
    const iz = inputOn ? ((keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0)) : 0;
    const jx = inputOn ? joyX : 0, jy = inputOn ? joyY : 0;
    const fwdX = -Math.sin(state.camYaw), fwdZ = -Math.cos(state.camYaw);
    const rightX = Math.cos(state.camYaw), rightZ = -Math.sin(state.camYaw);
    let mx = fwdX * iz + rightX * ix - fwdX * jy + rightX * jx;
    let mz = fwdZ * iz + rightZ * ix - fwdZ * jy + rightZ * jx;
    const len = Math.hypot(mx, mz);
    if (len > 1) { mx /= len; mz /= len; }

    const accel = player.grounded ? 16 : 7;
    const k = 1 - Math.exp(-accel * dt);
    player.vel.x += (mx * SPEED - player.vel.x) * k;
    player.vel.z += (mz * SPEED - player.vel.z) * k;

    if (player.grounded) player.coyote = 0.12;
    else player.coyote -= dt;
    if (player.jumpQueue > 0) {
      player.jumpQueue -= dt;
      if (tryJump()) player.jumpQueue = 0;
    }

    player.vel.y -= GRAVITY * dt;
    if (player.vel.y < -56) player.vel.y = -56;
    if (!player.grounded) player.jumpAge += dt;

    player.pos.x += player.vel.x * dt;
    player.pos.z += player.vel.z * dt;
    const prevFeet = player.pos.y;
    player.pos.y += player.vel.y * dt;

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
      player.coyote = 0.12;
      player.jumpCut = false;
      if (wasAir) { onLand(land, impact); if (player.spinT > 0) player.spinT = 0; }
    } else if (player.grounded && player.standing) {
      if (contains(player.standing, player.pos.x, player.pos.z, 0.1)) {
        player.pos.y = player.standing.top;
        player.vel.y = 0;
      } else {
        player.grounded = false;
        player.standing = null;
      }
    }
    if (!player.grounded) player.airT += dt; else player.airT = 0;

    /* facing, run cycle and footsteps */
    const hspeed = Math.hypot(player.vel.x, player.vel.z);
    if (hspeed > 0.6) {
      player.facing = smoothAngle(player.facing, Math.atan2(player.vel.x, player.vel.z), 1 - Math.exp(-13 * dt));
    }
    const prevStep = Math.floor(player.walkPhase / Math.PI);
    player.walkPhase += hspeed * dt * 2.15;
    if (player.grounded && hspeed > 2.4 && Math.floor(player.walkPhase / Math.PI) !== prevStep) {
      footPuff(player.pos.x, player.pos.y, player.pos.z);
      sfx.step();
    }
    const walk = Math.sin(player.walkPhase);
    const moveAmt = clamp(hspeed / SPEED, 0, 1);
    const tNow = performance.now() / 1000;
    const landK = clamp(player.landT / 0.3, 0, 1);
    const airK = player.grounded ? 0 : 1;
    const rise = clamp(player.vel.y / JUMP, -1, 1);
    const ease = 1 - Math.exp(-dt * 14);
    const blend = (obj, prop, target, rate) => { obj.rotation[prop] += (target - obj.rotation[prop]) * (rate == null ? ease : rate); };

    if (player.grounded) {
      const stride = 0.76 * moveAmt;
      blend(legs[0], "x", -walk * stride - landK * 0.42);
      blend(legs[1], "x", walk * stride - landK * 0.42);
      blend(knees[0], "x", (Math.max(0, -walk) * 1.1 + 0.08) * moveAmt + landK * 0.92);
      blend(knees[1], "x", (Math.max(0, walk) * 1.1 + 0.08) * moveAmt + landK * 0.92);
      blend(arms[0], "x", walk * 0.66 * moveAmt + 0.05 + landK * 0.3 + Math.sin(tNow * 1.6) * 0.03);
      blend(arms[1], "x", -walk * 0.66 * moveAmt + 0.05 + landK * 0.3 + Math.sin(tNow * 1.6 + 1) * 0.03);
      blend(arms[0], "z", 0.1 + Math.sin(tNow * 1.8) * 0.02);
      blend(arms[1], "z", -0.1 - Math.sin(tNow * 1.8 + 0.7) * 0.02);
      blend(elbows[0], "x", -0.34 - 0.5 * moveAmt);
      blend(elbows[1], "x", -0.34 - 0.5 * moveAmt);
      const bounce = Math.abs(Math.sin(player.walkPhase)) * 0.055 * moveAmt;
      body.position.y = -landK * 0.14 + bounce + Math.sin(tNow * 1.8) * 0.008;
      body.rotation.x = 0.13 * moveAmt - landK * 0.16;
      body.rotation.z = Math.sin(player.walkPhase) * 0.04 * moveAmt;
      body.rotation.y = Math.sin(player.walkPhase) * 0.09 * moveAmt;
      body.scale.set(1 + landK * 0.1, 1 - landK * 0.16, 1 + landK * 0.1);
      headG.rotation.x = -0.06 * moveAmt + landK * 0.12 + Math.sin(tNow * 0.9) * 0.02;
      headG.rotation.y = Math.sin(tNow * 0.55) * 0.14 * (1 - moveAmt) - Math.sin(player.walkPhase) * 0.05 * moveAmt;
      rig.position.y = player.pos.y;
    } else {
      blend(legs[0], "x", -0.92 + rise * 0.18, 1 - Math.exp(-dt * 11));
      blend(legs[1], "x", 0.34 - rise * 0.12, 1 - Math.exp(-dt * 11));
      blend(knees[0], "x", 1.2 - rise * 0.1, 1 - Math.exp(-dt * 11));
      blend(knees[1], "x", 0.6 + rise * 0.1, 1 - Math.exp(-dt * 11));
      blend(arms[0], "x", rise > 0 ? -2.2 : -1.25, 1 - Math.exp(-dt * 10));
      blend(arms[1], "x", rise > 0 ? -2.6 : -0.9, 1 - Math.exp(-dt * 10));
      blend(arms[0], "z", 0.34);
      blend(arms[1], "z", -0.34);
      blend(elbows[0], "x", -0.45);
      blend(elbows[1], "x", -0.62);
      body.position.y = 0;
      body.rotation.x = -rise * 0.12;
      body.rotation.z = 0;
      body.rotation.y = 0;
      body.scale.set(1 - rise * 0.03, 1 + clamp(player.vel.y * 0.006, -0.04, 0.08), 1 - rise * 0.03);
      headG.rotation.x = -rise * 0.14;
      headG.rotation.y = 0;
      rig.position.y = player.pos.y + (airK && player.spinT <= 0 ? Math.abs(Math.sin(tNow * 2)) * 0.02 : 0);
    }

    if (state.won) {
      const hop = Math.abs(Math.sin(tNow * 4.2)) * 0.11;
      body.position.y = hop;
      arms[0].rotation.x += (-2.7 - arms[0].rotation.x) * ease;
      arms[1].rotation.x += (-2.7 - arms[1].rotation.x) * ease;
      arms[0].rotation.z += (0.55 - arms[0].rotation.z) * ease;
      arms[1].rotation.z += (-0.55 - arms[1].rotation.z) * ease;
      elbows[0].rotation.x += (-0.15 - elbows[0].rotation.x) * ease;
      elbows[1].rotation.x += (-0.15 - elbows[1].rotation.x) * ease;
      headG.rotation.x = -0.18;
    }

    rig.position.x = player.pos.x;
    rig.position.z = player.pos.z;
    const spinP = player.spinT > 0 ? 1 - player.spinT / player.spinMax : 0;
    const spinEase = spinP * spinP * (3 - 2 * spinP);
    rig.rotation.y = player.facing + (player.spinT > 0 ? spinEase * Math.PI * 2 : 0);
    rig.rotation.z = 0;

    /* half-cape ripple */
    cape.rotation.x = 0.16 + moveAmt * 0.42 + airK * 0.42 + landK * 0.16 + rise * -0.1;
    cape.rotation.z = Math.sin(player.walkPhase * 0.8 + tNow * 1.3) * 0.08 * moveAmt + Math.sin(tNow * 1.1) * 0.025;
    const cpa = cape.geometry.attributes.position;
    for (let i = 0; i < cpa.count; i++) {
      const vy = cpa.getY(i), vx = cpa.getX(i);
      const w = Math.min(1, -vy / 0.8);
      cpa.setZ(i, Math.sin(tNow * (3.6 + moveAmt * 3.2 + airK * 2.4) + vy * 7.8 + vx * 3.1) * (0.07 + moveAmt * 0.03 + airK * 0.04) * w + w * w * 0.08);
    }
    cpa.needsUpdate = true;

    /* scarf tails */
    scarfRoot.rotation.x = 0.36 + moveAmt * 0.52 + airK * 0.55 + rise * -0.16 + Math.sin(tNow * 2.2) * 0.045;
    scarfRoot.rotation.z = Math.sin(tNow * 1.7) * 0.06 + Math.sin(player.walkPhase) * 0.09 * moveAmt;
    for (let ti2 = 0; ti2 < tails.length; ti2++) {
      const tail = tails[ti2];
      const tp = tail.geometry.attributes.position;
      const tlen = tail.userData.len, tph = tail.userData.phase;
      for (let i = 0; i < tp.count; i++) {
        const y = tp.getY(i);
        const w = Math.min(1, -y / tlen);
        tp.setZ(i, Math.sin(tNow * (4.4 + moveAmt * 2.8 + airK * 2.8) + y * 6.2 + tph) * (0.1 + moveAmt * 0.05 + airK * 0.05) * w + w * w * 0.16);
      }
      tp.needsUpdate = true;
    }

    /* boot wind glows + twirl ring */
    const thrust = player.grounded ? 0 : clamp(0.45 + player.vel.y * 0.035, 0.18, 1);
    for (let i = 0; i < jets.length; i++) {
      const j = jets[i];
      j.visible = !player.grounded;
      const s = 0.34 + thrust * 0.58 + Math.sin(tNow * 22 + i * 2) * 0.05;
      j.scale.set(s, s * (1.15 + thrust), 1);
      j.material.opacity = 0.5 + thrust * 0.42;
      j.position.x = (i ? 1 : -1) * 0.125;
      j.position.y = 0.1 - (1 - rise) * 0.04;
    }
    if (player.spinT > 0) {
      spinRing.material.opacity = (1 - spinP) * 0.85;
      spinRing.scale.setScalar(0.75 + spinP * 2.6);
      spinRing.rotation.z += dt * 6;
    } else {
      spinRing.material.opacity = 0;
    }

    /* blob shadow */
    const gp = groundBelow();
    if (gp) {
      shadow.visible = true;
      shadow.position.set(player.pos.x, gp.top + 0.035, player.pos.z);
      const h = clamp(1 - (player.pos.y - gp.top) / 14, 0.15, 1);
      const sc = 0.8 + (1 - h) * 0.85;
      shadow.scale.set(sc, sc, 1);
      shadowMat.opacity = 0.26 * h;
    } else {
      shadow.visible = false;
    }

    if (player.pos.y < -26) {
      player.falls++;
      sfx.fall();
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
      if (dx * dx + dy * dy + dz * dz < 1.8 * 1.8) {
        s.taken = true;
        s.group.visible = false;
        state.shards++;
        pips[state.shards - 1].classList.add("on");
        burst(s.group.position.x, s.group.position.y, s.group.position.z, 0x9df3ff, 34);
        burst(s.group.position.x, s.group.position.y, s.group.position.z, 0xffd27a, 14);
        sfx.shard(state.shards);
        state.fovKick = Math.max(state.fovKick, 0.6);
        state.shake = Math.max(state.shake, 0.25);
        toast("Shard " + state.shards + " / 8", false, 1.6);
        if (level.setShards) level.setShards(state.shards);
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
  const introFrom = new THREE.Vector3();
  const introLook = new THREE.Vector3();
  const winFrom = new THREE.Vector3();
  const winLook = new THREE.Vector3();
  const tmpV = new THREE.Vector3();
  const INTRO_DUR = 2.6;
  const WIN_PANEL_T = 1.55;
  let loopTime = 0;

  function chaseCamera(target, outPos) {
    const cp = Math.cos(state.camPitch), sp = Math.sin(state.camPitch);
    let d = state.camDist;
    for (let tries = 0; tries < 7; tries++) {
      outPos.set(target.x + Math.sin(state.camYaw) * cp * d, target.y + sp * d, target.z + Math.cos(state.camYaw) * cp * d);
      if (!camBlocked(outPos.x, outPos.y, outPos.z)) break;
      d *= 0.74;
      if (d < 3.6) {
        outPos.set(target.x + Math.sin(state.camYaw) * cp * 3.6, target.y + sp * 3.6, target.z + Math.cos(state.camYaw) * cp * 3.6);
        break;
      }
    }
    return outPos;
  }

  function updateCamera(dt) {
    const phase = state.phase;
    let targetFov = 58;

    if (!state.started && !state.won && phase === "title") {
      /* hero shot: the climber on the trail, gate, island rim, waterfall and cloud sea */
      const a = loopTime;
      const drift = Math.sin(a * 0.16);
      if (camera.aspect < 0.85) {
        /* portrait: frame the climber and gate tightly above the menu panel */
        camDesired.set(-2.35 + drift * 0.4, 2.3 + Math.sin(a * 0.12) * 0.1, -5.55 - Math.abs(drift) * 0.2);
        camLook.set(1.35 + Math.sin(a * 0.1) * 0.35, 1.9 + Math.sin(a * 0.14) * 0.15, 2.3);
        targetFov = 62;
      } else {
        camDesired.set(-6.4 + drift * 0.8, 3.25 + Math.sin(a * 0.12) * 0.12, -7.5 - Math.abs(drift) * 0.3);
        camLook.set(4.4 + Math.sin(a * 0.1) * 0.7, 2.85 + Math.sin(a * 0.14) * 0.18, 2.5);
        targetFov = 54;
      }
      camera.position.lerp(camDesired, 1 - Math.exp(-2.2 * dt));
      tmpV.copy(camLook);
      camera.lookAt(tmpV);
    } else if (!state.started && !state.won) {
      /* intro swoop: swing from the title shot up and around to the chase cam */
      const k = clamp(state.introT / INTRO_DUR, 0, 1);
      const e = k * k * (3 - 2 * k);
      const e2 = e * e * (3 - 2 * e);
      /* cubic bezier from title pose to chase pose with a high sweeper control point */
      const endT = tmpV.set(0, 1.25, 0);
      const endP = chaseCamera(endT, new THREE.Vector3());
      const p0 = introFrom;
      const p1x = p0.x - 1.5, p1y = 6.4, p1z = p0.z + 1.6;
      const p2x = endP.x - 1.6, p2y = endP.y + 3.2, p2z = endP.z + 1.2;
      const u = 1 - e2;
      const px = u * u * u * p0.x + 3 * u * u * e2 * p1x + 3 * u * e2 * e2 * p2x + e2 * e2 * e2 * endP.x;
      const py = u * u * u * p0.y + 3 * u * u * e2 * p1y + 3 * u * e2 * e2 * p2y + e2 * e2 * e2 * endP.y;
      const pz = u * u * u * p0.z + 3 * u * u * e2 * p1z + 3 * u * e2 * e2 * p2z + e2 * e2 * e2 * endP.z;
      camera.position.set(px, py, pz);
      const lx = introLook.x + (0 - introLook.x) * e2;
      const ly = introLook.y + (1.35 - introLook.y) * e2;
      const lz = introLook.z + (0 - introLook.z) * e2;
      camera.lookAt(lx, ly, lz);
      targetFov = 52 + e * 6;
    } else if (state.won) {
      /* summit cinematic: slow orbit of the waking beacon */
      const b = level.beacon;
      const k = clamp(state.winT / 2.2, 0, 1);
      const e = 1 - Math.pow(1 - k, 3);
      const a = 0.55 + state.winT * 0.24;
      const radius = 11 + Math.sin(state.winT * 0.5) * 1.2;
      camDesired.set(b.x + Math.sin(a) * radius, b.y + 6.2 + Math.sin(state.winT * 0.4) * 1.1, b.z + Math.cos(a) * radius);
      camera.position.lerpVectors(winFrom, camDesired, e);
      tmpV.set(b.x, b.y + 4.3, b.z);
      winLook.lerp(tmpV, 1 - Math.exp(-3 * dt));
      camera.lookAt(winLook);
      targetFov = 56 - e * 2;
    } else {
      camLook.set(player.pos.x, player.pos.y + 1.25, player.pos.z);
      state.camTarget.lerp(camLook, 1 - Math.exp(-11 * dt));
      state.camDist += (state.camDistTarget - state.camDist) * (1 - Math.exp(-7 * dt));
      chaseCamera(state.camTarget, camDesired);
      camera.position.lerp(camDesired, 1 - Math.exp(-14 * dt));
      camera.lookAt(state.camTarget);
      targetFov = 58 + state.fovKick * 3.2;
    }

    state.fovKick = Math.max(0, state.fovKick - dt * 3.2);
    camera.fov += (targetFov - camera.fov) * (1 - Math.exp(-6 * dt));
    camera.updateProjectionMatrix();

    if (state.shake > 0.001) {
      state.shake = Math.max(0, state.shake - dt * 2.6);
      camera.position.x += (Math.random() - 0.5) * state.shake * 0.32;
      camera.position.y += (Math.random() - 0.5) * state.shake * 0.28;
    }
  }

  /* ---------------------------------------------------------------- flow */
  function resetRun() {
    state.shards = 0;
    state.time = 0;
    state.won = false;
    state.started = true;
    state.intro = false;
    state.phase = "play";
    state.introT = 0;
    state.winT = 0;
    state.winShown = false;
    state.camYaw = -2.36;
    state.camPitch = 0.3;
    state.camDist = 10.5;
    state.camDistTarget = 10.5;
    state.camTarget.set(0, 1.25, 0);
    state.fovKick = 0;
    state.shake = 0;

    player.pos.set(0, 0.02, 0);
    player.vel.set(0, 0, 0);
    player.grounded = true;
    player.standing = level.platforms[0];
    player.checkpoint.set(0, 0.1, 0);
    player.checkpointIndex = 0;
    player.jumpsUsed = 0;
    player.jumpsAllowed = 2;
    player.falls = 0;
    player.facing = 0.85;
    player.landT = 0;
    player.spinT = 0;
    player.walkPhase = 0;
    player.jumpQueue = 0;
    player.jumpCut = false;

    for (let i = 0; i < level.shards.length; i++) {
      const s = level.shards[i];
      s.taken = false;
      s.group.visible = true;
    }
    level.setBeaconUnlocked(false);
    if (level.setShards) level.setShards(0);
    for (let i = 0; i < pips.length; i++) pips[i].classList.remove("on");
    ui.objective.textContent = "Gather the eight sky shards";
    ui.win.classList.add("hidden");
    ui.hint.classList.remove("gone");
    if (isTouch) ui.hint.classList.add("gone");
  }

  function startGame() {
    if (state.phase === "intro") { skipIntro(); return; }
    if (state.started && !state.won) return;
    unlockAudio();
    const wasTitle = state.phase === "title";
    if (wasTitle) {
      introFrom.copy(camera.position);
      introLook.copy(camLook);
    } else {
      introFrom.copy(camera.position);
      introLook.set(0, 1.35, 0);
    }
    resetRun();
    state.started = false;
    state.intro = true;
    state.phase = "intro";
    state.introT = 0;
    state.skipIntro = false;
    player.pos.set(0, 0.02, 0);
    player.vel.set(0, 0, 0);
    player.grounded = true;
    player.standing = level.platforms[0];
    player.facing = 0.85;
    ui.start.classList.add("hidden");
    ui.win.classList.add("hidden");
    ui.hud.classList.add("hidden");
    ui.cine.classList.remove("skip");
    ui.cine.classList.add("on");
    document.body.classList.remove("in-title");
    sfx.click();
    sfx.whoosh();
    sfx.startAmbient();
  }

  function skipIntro() {
    if (state.phase !== "intro") return;
    state.skipIntro = true;
    state.introT = Math.max(state.introT, INTRO_DUR - 0.34);
    ui.cine.classList.add("skip");
  }

  function endIntro() {
    state.phase = "play";
    state.started = true;
    state.intro = false;
    state.introT = INTRO_DUR;
    ui.cine.classList.remove("on", "skip");
    ui.hud.classList.remove("hidden");
    if (isTouch && ui.touch) ui.touch.classList.remove("hidden");
    ui.hint.classList.remove("gone");
    if (isTouch) ui.hint.classList.add("gone");
    setTimeout(function () { ui.hint.classList.add("gone"); }, 9000);
    camDesired.set(0, 1.25, 0);
    camLook.set(0, 1.35, 0);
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
    player.spinT = 0;
    state.camTarget.set(cp.x, cp.y + 1.25, cp.z);
    ui.fade.classList.add("on");
    setTimeout(function () { ui.fade.classList.remove("on"); }, 180);
    sfx.respawn();
    dust.emit(cp.x, cp.y + 0.1, cp.z, { n: 14, color: 0xe8f2f8, spread: 1.8, up: 1.2, size: 0.15, life: 0.5, gravity: 2 });
    if (!manual) toast("Back to the last island", true, 1.5);
  }

  function winGame() {
    if (state.won) return;
    state.won = true;
    state.started = false;
    state.phase = "win";
    state.winT = 0;
    state.winShown = false;
    state.fovKick = 0.8;
    state.shake = 0.7;
    winFrom.copy(camera.position);
    winLook.set(level.beacon.x, level.beacon.y + 3.6, level.beacon.z);
    player.facing = Math.atan2(level.beacon.x - player.pos.x, level.beacon.z - player.pos.z);
    level.setBeaconUnlocked(true);
    sfx.win();
    sfx.finalBeam();
    const b = level.beacon;
    burst(b.x, b.y + 3.6, b.z, 0x9df3ff, 50);
    burst(b.x, b.y + 3.6, b.z, 0xffd27a, 26);
    windBurst(b.x, b.y + 1.2, b.z, 0x9df3ff, 40);
    if (state.best === 0 || state.time < state.best) {
      state.best = state.time;
      try { localStorage.setItem("skyward.best.v1", String(state.time)); } catch (e) {}
    }
    refreshBest();
    ui.winTime.textContent = fmt(state.time);
    ui.winShards.textContent = state.shards + " / 8";
    ui.winBest.textContent = fmt(state.best);
    ui.hint.classList.add("gone");
    if (ui.touch) ui.touch.classList.add("hidden");
  }

  document.getElementById("startBtn").addEventListener("click", function (e) { e.stopPropagation(); startGame(); });
  document.getElementById("againBtn").addEventListener("click", function () {
    ui.win.classList.add("hidden");
    startGame();
  });
  ui.mute.addEventListener("click", function () {
    sfx.muted = !sfx.muted;
    ui.mute.textContent = sfx.muted ? "🔇" : "🔊";
    ui.mute.classList.toggle("off", sfx.muted);
    if (!sfx.muted) { sfx.ensure(); sfx.click(); sfx.startAmbient(); }
  });

  /* ---------------------------------------------------------------- resize */
  function resize() {
    const w = window.innerWidth, h = window.innerHeight;
    renderer.setPixelRatio(resScale);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    const scale = h * 0.5 / Math.tan((camera.fov * Math.PI) / 360) * resScale;
    dust.setScale(scale);
    sparks.setScale(scale);
  }
  window.addEventListener("resize", resize);
  resize();

  /* ---------------------------------------------------------------- loop */
  let last = performance.now();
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
    loopTime += dt;

    /* a test or script may set state.started directly: adopt the play phase */
    if (state.started && state.phase !== "play" && !state.won) {
      state.phase = "play";
      state.intro = false;
      ui.start.classList.add("hidden");
      ui.cine.classList.remove("on", "skip");
      ui.hud.classList.remove("hidden");
      document.body.classList.remove("in-title");
    }

    level.update(dt, loopTime);

    if (state.phase === "play" || state.won) {
      if (!state.won) {
        updatePlayer(dt);
        if (state.phase === "play") checkPickups();
      } else {
        player.vel.x = 0;
        player.vel.z = 0;
        updatePlayer(dt);
      }
    } else {
      /* title and intro: idle breathing, scarf and cape flutter on the spot */
      player.vel.x = 0; player.vel.z = 0; player.jumpQueue = 0;
      updatePlayer(dt);
    }

    if (state.phase === "intro") {
      state.introT += dt;
      if (state.introT >= INTRO_DUR) endIntro();
    } else if (state.phase === "win") {
      state.winT += dt;
      if (!state.winShown && state.winT >= WIN_PANEL_T) {
        state.winShown = true;
        ui.win.classList.remove("hidden");
      }
      if (Math.random() < 0.35) {
        const b = level.beacon;
        sparks.emit(
          b.x + (Math.random() - 0.5) * 3.2, b.y + 2 + Math.random() * 5, b.z + (Math.random() - 0.5) * 3.2,
          { n: 2, color: Math.random() < 0.5 ? 0x9df3ff : 0xffd27a, spread: 1.2, up: 2.2, size: 0.18, life: 1.5, gravity: -0.6, alpha: 0.95 }
        );
      }
    }

    updateCamera(dt);
    dust.update(dt);
    sparks.update(dt);
    updateHud(dt);

    /* sparkling beacon while awake */
    if (level.beacon && level.beacon.unlocked && !state.won && Math.random() < 0.14) {
      sparks.emit(
        level.beacon.x + (Math.random() - 0.5) * 2.2, level.beacon.y + 3.4 + (Math.random() - 0.5) * 2.4, level.beacon.z + (Math.random() - 0.5) * 2.2,
        { n: 1, color: 0x9df3ff, spread: 0.4, up: 1.2, size: 0.18, life: 1.4, gravity: -0.4, alpha: 0.9 }
      );
    }

    sfx.updateAmbient(dt, {
      speed: state.started ? Math.hypot(player.vel.x, player.vel.z) : 0,
      air: !player.grounded,
      height: player.pos.y
    });

    renderer.render(scene, camera);
  }

  /* first frame: title hero camera */
  state.phase = "title";
  state.intro = true;
  state.started = false;
  player.pos.set(0, 0.02, 0);
  player.grounded = true;
  player.standing = level.platforms[0];
  player.facing = 0.85;
  if (camera.aspect < 0.85) {
    camera.position.set(-2.35, 2.3, -5.55);
    camLook.set(1.35, 1.9, 2.3);
    camera.fov = 62;
  } else {
    camera.position.set(-6.4, 3.25, -7.5);
    camLook.set(4.4, 2.85, 2.5);
    camera.fov = 54;
  }
  camera.lookAt(camLook);
  state.camTarget.set(0, 1.25, 0);

  document.addEventListener("visibilitychange", function () { last = performance.now(); });

  window.__skyward = {
    state: state, player: player, level: level, camera: camera, renderer: renderer,
    start: startGame, skipIntro: skipIntro, win: winGame, respawn: respawn,
    teleport: function (x, y, z) { player.pos.set(x, y, z); player.vel.set(0, 0, 0); player.grounded = false; player.standing = null; state.camTarget.set(x, y + 1.25, z); },
    giveShards: function (n) {
      const want = clamp(n == null ? 8 : n, 0, 8);
      for (let i = 0; i < level.shards.length; i++) {
        const s = level.shards[i];
        if (i < want && !s.taken) { s.taken = true; s.group.visible = false; state.shards = i + 1; pips[i].classList.add("on"); }
      }
      if (level.setShards) level.setShards(state.shards);
      if (state.shards >= 8) { level.setBeaconUnlocked(true); ui.objective.textContent = "The beacon wakes — climb to the summit"; }
    }
  };
  requestAnimationFrame(frame);
})();
