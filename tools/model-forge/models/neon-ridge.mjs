/* Neon Ridge — models built with Model Forge.
 *
 * Outputs, written to games/neon-ridge/models/:
 *   hoverbike.glb  hero hover bike (forward is -Z, origin at bike centre)
 *   block.glb      barrier block (origin at ground centre)
 *   bar.glb        jump barrier bar (origin at ground centre)
 *   gate.glb       boost gate arch (origin at ground centre)
 *   orb.glb        energy orb (origin at orb centre)
 *   crag.glb       faceted rock crag (origin at base centre, +Y up)
 *
 * Every shape starts from Forge primitives and is shaped with loft / lathe /
 * extrudeShape plus bevel, inset, subdivide, smooth and mirror.
 */

/* Scene.add only copies `parts` when a `mesh` key is also present in this engine build. */
function addParts(s, def) {
  if (def.parts && def.parts.length && !def.mesh) def.mesh = def.parts[0].mesh;
  return s.add(def);
}

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* squircle ring in the XY plane at depth z (superellipse cross-section) */
function xyRing(z, cy, rx, ry, n, cx, power) {
  const pts = [];
  const p = power || 2.7;
  const e = 2 / p;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const c = Math.cos(a), s = Math.sin(a);
    const x = Math.sign(c) * Math.pow(Math.abs(c), e) * rx;
    const y = Math.sign(s) * Math.pow(Math.abs(s), e) * ry;
    pts.push([(cx || 0) + x, cy + y, z]);
  }
  return pts;
}

/* ring in the YZ plane at x (used for canard wings) */
function yzRing(x, cy, cz, ry, rz, n) {
  const pts = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    pts.push([x, cy + Math.sin(a) * ry, cz + Math.cos(a) * rz]);
  }
  return pts;
}

/* hexagonal plate outline in 2D (CCW) */
function hexPts(r) {
  const pts = [];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
    pts.push([Math.cos(a) * r, Math.sin(a) * r]);
  }
  return pts;
}

/* ====================================================================== */
/*  HOVER BIKE                                                            */
/* ====================================================================== */

function buildHoverbike(F, writeGLB) {
  const s = new F.Scene();
  s.smoothAngle = 0.78;
  s.material("pearl", { color: [0.90, 0.95, 1.0], metalness: 0.55, roughness: 0.22, emissive: [0.05, 0.11, 0.2], emissiveStrength: 0.5 });
  s.material("carbon", { color: [0.055, 0.035, 0.12], metalness: 0.65, roughness: 0.38, emissive: [0.05, 0.02, 0.1], emissiveStrength: 0.4 });
  s.material("glass", { color: [0.02, 0.04, 0.09], metalness: 0.6, roughness: 0.1, emissive: [0.03, 0.16, 0.3], emissiveStrength: 0.55 });
  s.material("cyan", { color: [0.1, 0.85, 1.0], metalness: 0.2, roughness: 0.3, emissive: [0.12, 0.85, 1.0], emissiveStrength: 1.9 });
  s.material("magenta", { color: [1.0, 0.18, 0.58], metalness: 0.2, roughness: 0.3, emissive: [1.0, 0.14, 0.52], emissiveStrength: 1.8 });
  s.material("lamp", { color: [0.92, 1.0, 1.0], metalness: 0.1, roughness: 0.2, emissive: [0.8, 0.98, 1.0], emissiveStrength: 2.0 });

  const N = 10; /* hull ring points */
  /* hull keys: [z, centreY, rx, ry] */
  const HK = [
    [-1.56, 0.02, 0.0, 0.0],
    [-1.40, 0.03, 0.17, 0.075],
    [-1.12, 0.055, 0.30, 0.125],
    [-0.72, 0.08, 0.41, 0.17],
    [-0.20, 0.10, 0.47, 0.215],
    [0.32, 0.11, 0.47, 0.225],
    [0.78, 0.115, 0.40, 0.19],
    [1.12, 0.125, 0.27, 0.125],
    [1.27, 0.125, 0.0, 0.0]
  ];
  function hullAt(z) {
    if (z <= HK[0][0]) return { cy: HK[0][1], rx: HK[0][2], ry: HK[0][3] };
    for (let i = 1; i < HK.length; i++) {
      if (z <= HK[i][0]) {
        const a = HK[i - 1], b = HK[i], t = (z - a[0]) / (b[0] - a[0]);
        return { cy: a[1] + (b[1] - a[1]) * t, rx: a[2] + (b[2] - a[2]) * t, ry: a[3] + (b[3] - a[3]) * t };
      }
    }
    const l = HK[HK.length - 1];
    return { cy: l[1], rx: l[2], ry: l[3] };
  }

  /* ---- hull: lofted squircle sections from nose pole to tail pole ---- */
  const hullRings = [];
  for (let i = 0; i < HK.length; i++) {
    const k = HK[i];
    if (k[2] < 1e-4) hullRings.push([0, k[1], k[0]]);
    else hullRings.push(xyRing(k[0], k[1], k[2], k[3], N, 0, 2.9));
  }
  const hull = F.loft(hullRings, { close: true });
  /* gentle relax rounds the shoulders while the 10-sided sections stay light */
  F.smooth(hull, 1, 0.06);
  const hullSmooth = hull;

  /* ---- underbody belly (dark carbon keel) ---- */
  const bellyRings = [
    [0, -0.155, -1.28],
    xyRing(-1.02, -0.05, 0.25, 0.075, 8, 0, 2.6),
    xyRing(-0.42, -0.085, 0.355, 0.10, 8, 0, 2.6),
    xyRing(0.30, -0.085, 0.355, 0.10, 8, 0, 2.6),
    xyRing(0.90, -0.065, 0.27, 0.08, 8, 0, 2.6),
    [0, -0.06, 1.14]
  ];
  const belly = F.loft(bellyRings, { close: true });

  /* ---- canopy: teardrop glass bubble ---- */
  const canopyRings = [
    [0, 0.30, -0.64],
    xyRing(-0.46, 0.31, 0.17, 0.085, 8, 0, 2.4),
    xyRing(-0.18, 0.34, 0.255, 0.17, 8, 0, 2.4),
    xyRing(0.10, 0.35, 0.265, 0.18, 8, 0, 2.4),
    xyRing(0.34, 0.33, 0.21, 0.12, 8, 0, 2.4),
    [0, 0.30, 0.47]
  ];
  const canopy = F.loft(canopyRings, { close: true });

  /* ---- seat pad behind the canopy ---- */
  const seat = F.loft([
    xyRing(0.44, 0.325, 0.12, 0.035, 8, 0, 3),
    xyRing(0.62, 0.33, 0.20, 0.052, 8, 0, 3),
    xyRing(0.86, 0.33, 0.21, 0.055, 8, 0, 3),
    xyRing(1.02, 0.32, 0.15, 0.04, 8, 0, 3)
  ], { close: true, capStart: true, capEnd: true });

  /* ---- central glow stripe: nose blade + tail stripe following the hull ---- */
  function stripe(z0, z1, ry) {
    const rings = [];
    const steps = 5;
    for (let i = 0; i <= steps; i++) {
      const z = z0 + (z1 - z0) * (i / steps);
      const h = hullAt(z);
      const f = Math.sin(Math.PI * i / steps); /* taper at both ends */
      const rx = 0.018 + 0.045 * Math.pow(f, 0.6);
      const ryy = 0.008 + ry * Math.pow(f, 0.6);
      rings.push(xyRing(z, h.cy + h.ry - 0.012 + ryy * 0.55, rx, ryy, 6, 0, 2.2));
    }
    return F.loft(rings, { close: true, capStart: true, capEnd: true });
  }
  const stripeNose = stripe(-1.34, -0.66, 0.026);
  const stripeTail = stripe(0.52, 1.14, 0.03);

  /* ---- side stabiliser pods + glowing outer strips ---- */
  function pod(side) {
    const sx = side; /* -1 left, +1 right */
    const rings = [
      [sx * 0.51, 0.04, -0.74],
      xyRing(-0.50, 0.045, 0.105, 0.085, 8, sx * 0.57, 2.5),
      xyRing(0.05, 0.055, 0.125, 0.105, 8, sx * 0.61, 2.5),
      xyRing(0.60, 0.06, 0.12, 0.10, 8, sx * 0.61, 2.5),
      xyRing(0.98, 0.075, 0.085, 0.07, 8, sx * 0.57, 2.5),
      [sx * 0.52, 0.085, 1.14]
    ];
    return F.loft(rings, { close: true });
  }
  function podGlow(side) {
    const sx = side;
    const rings = [];
    for (let i = 0; i <= 4; i++) {
      const z = -0.40 + (1.22 * i) / 4;
      const f = Math.sin(Math.PI * i / 4);
      const cx = sx * (0.57 + 0.04 * Math.min(1, Math.abs(z - 0.2) / 0.7));
      rings.push(xyRing(z, 0.065, 0.014 + 0.02 * f, 0.024 + 0.024 * f, 5, sx * (cx + 0.118 + 0.01 * f), 2.2));
    }
    return F.loft(rings, { close: true, capStart: true, capEnd: true });
  }
  const podL = pod(-1), podR = pod(1);
  const podGlowL = podGlow(-1), podGlowR = podGlow(1);

  /* ---- canard winglets near the nose ---- */
  function canard(side) {
    const sx = side;
    const rings = [
      yzRing(sx * 0.36, 0.03, -0.44, 0.034, 0.32, 6),
      yzRing(sx * 0.54, 0.036, -0.40, 0.03, 0.27, 6),
      yzRing(sx * 0.72, 0.044, -0.35, 0.018, 0.15, 6),
      [sx * 0.86, 0.05, -0.31]
    ];
    return F.loft(rings, { close: true, capStart: true });
  }
  const canardL = canard(-1), canardR = canard(1);

  /* ---- under-body glow skids ---- */
  function skid(side) {
    const sx = side * 0.245;
    return F.loft([
      [sx, -0.155, -0.62],
      xyRing(-0.42, -0.175, 0.03, 0.04, 6, sx, 2.4),
      xyRing(0.10, -0.185, 0.036, 0.048, 6, sx, 2.4),
      xyRing(0.62, -0.175, 0.03, 0.04, 6, sx, 2.4),
      [sx, -0.16, 1.0]
    ], { close: true });
  }
  const skidL = skid(-1), skidR = skid(1);

  /* ---- twin thruster nozzle housings (lathed, then rotated to point along Z) ---- */
  function nozzle() {
    const prof = [
      [0.155, -0.21], [0.195, -0.15], [0.208, -0.02], [0.19, 0.10],
      [0.14, 0.185], [0.085, 0.205], [0.125, 0.09], [0.11, -0.16]
    ];
    const m = F.lathe(prof, 10, { capStart: true, capEnd: true });
    F.transform(m, { r: [Math.PI / 2, 0, 0] });
    return m;
  }
  function nozzleRim() {
    const m = F.torus(0.172, 0.034, 6, 8);
    F.transform(m, { r: [Math.PI / 2, 0, 0] });
    return m;
  }
  function thrusterCore() {
    /* local to the thruster node (origin at nozzle centre); glows out of the back */
    const m = F.lathe([[0, 0.30], [0.075, 0.278], [0.12, 0.225], [0.122, 0.17], [0, 0.13]], 9);
    F.transform(m, { r: [Math.PI / 2, 0, 0] });
    return m;
  }
  const NZ_L = [-0.295, 0.115, 1.075], NZ_R = [0.295, 0.115, 1.075];
  const nozzleL = nozzle(), nozzleR = nozzle();
  F.transform(nozzleL, { t: NZ_L });
  F.transform(nozzleR, { t: NZ_R });
  const rimL = nozzleRim(), rimR = nozzleRim();
  F.transform(rimL, { t: [NZ_L[0], NZ_L[1], NZ_L[2] + 0.205] });
  F.transform(rimR, { t: [NZ_R[0], NZ_R[1], NZ_R[2] + 0.205] });

  /* ---- headlight lens and pod running lights (lathed domes aimed at -Z) ---- */
  function lens(r, depth) {
    const m = F.lathe([[0, depth], [r * 0.72, depth * 0.66], [r, 0], [r * 0.78, -depth * 0.4]], 8);
    F.transform(m, { r: [-Math.PI / 2, 0, 0] });
    return m;
  }
  const headlight = lens(0.075, 0.06);
  F.transform(headlight, { t: [0, 0.052, -1.50] });
  const runL = lens(0.045, 0.04), runR = lens(0.045, 0.04);
  F.transform(runL, { t: [-0.545, 0.062, -0.66] });
  F.transform(runR, { t: [0.545, 0.062, -0.66] });

  /* ---- clip-on handlebar grips behind the canopy ---- */
  function grip(side) {
    const sx = side;
    const stem = F.lathe([[0.03, -0.14], [0.038, -0.02], [0.03, 0.06]], 6);
    F.transform(stem, { t: [sx * 0.33, 0.255, 0.39], r: [0.25, 0, sx * -0.55] });
    const bar = F.lathe([[0.012, 0.08], [0.036, 0.07], [0.038, -0.02], [0.03, -0.065]], 8);
    F.transform(bar, { r: [Math.PI / 2, 0, 0], t: [sx * 0.405, 0.335, 0.405] });
    const ring = F.torus(0.04, 0.011, 5, 7);
    F.transform(ring, { r: [Math.PI / 2, 0, 0], t: [sx * 0.405, 0.335, 0.352] });
    return { stem, bar, ring };
  }
  const gL = grip(-1), gR = grip(1);

  /* ---- swept tail fins as child nodes (pivot at the fin root) ---- */
  function finMesh() {
    const pts = [[-0.30, 0.0], [0.22, 0.0], [0.42, 0.13], [0.52, 0.35], [0.37, 0.41], [0.12, 0.21], [-0.22, 0.06]];
    const m = F.extrudeShape(pts, 0.05);
    F.transform(m, { r: [0, -Math.PI / 2, 0] });
    return m;
  }
  function finTip() {
    const pts = [[0.26, 0.25], [0.49, 0.33], [0.39, 0.405], [0.20, 0.29]];
    const m = F.extrudeShape(pts, 0.064);
    F.transform(m, { r: [0, -Math.PI / 2, 0] });
    return m;
  }
  const FIN_L = [-0.30, 0.175, 0.70], FIN_R = [0.30, 0.175, 0.70];
  const FIN_LEAN = 0.30;

  /* ---- node hierarchy ---- */
  addParts(s, {
    name: "chassis", material: "pearl", parts: [
      { mesh: hullSmooth, material: "pearl" },
      { mesh: canardL, material: "pearl" },
      { mesh: canardR, material: "pearl" },
      { mesh: belly, material: "carbon" },
      { mesh: seat, material: "carbon" },
      { mesh: podL, material: "carbon" },
      { mesh: podR, material: "carbon" },
      { mesh: nozzleL, material: "carbon" },
      { mesh: nozzleR, material: "carbon" },
      { mesh: gL.stem, material: "carbon" },
      { mesh: gR.stem, material: "carbon" },
      { mesh: gL.bar, material: "carbon" },
      { mesh: gR.bar, material: "carbon" },
      { mesh: canopy, material: "glass" },
      { mesh: podGlowL, material: "cyan" },
      { mesh: podGlowR, material: "cyan" },
      { mesh: skidL, material: "cyan" },
      { mesh: skidR, material: "cyan" },
      { mesh: runL, material: "cyan" },
      { mesh: runR, material: "cyan" },
      { mesh: stripeNose, material: "magenta" },
      { mesh: stripeTail, material: "magenta" },
      { mesh: rimL, material: "magenta" },
      { mesh: rimR, material: "magenta" },
      { mesh: gL.ring, material: "magenta" },
      { mesh: gR.ring, material: "magenta" },
      { mesh: headlight, material: "lamp" }
    ]
  });
  addParts(s, { name: "finL", parent: "chassis", position: FIN_L, rotation: [0, 0, FIN_LEAN], parts: [{ mesh: finMesh(), material: "pearl" }, { mesh: finTip(), material: "magenta" }] });
  addParts(s, { name: "finR", parent: "chassis", position: FIN_R, rotation: [0, 0, -FIN_LEAN], parts: [{ mesh: finMesh(), material: "pearl" }, { mesh: finTip(), material: "magenta" }] });
  addParts(s, { name: "thrusterL", parent: "chassis", position: NZ_L, parts: [{ mesh: thrusterCore(), material: "cyan" }] });
  addParts(s, { name: "thrusterR", parent: "chassis", position: NZ_R, parts: [{ mesh: thrusterCore(), material: "cyan" }] });

  /* ---- actions ---- */
  s.action("Idle", [
    { node: "chassis", path: "translation", keys: [[0, [0, 0, 0]], [0.7, [0, 0.038, 0]], [1.3, [0, 0.006, 0]], [1.85, [0, -0.012, 0]], [2.5, [0, 0, 0]]] },
    { node: "chassis", path: "rotation", keys: [[0, [0, 0, 0]], [0.8, [0.022, 0.012, 0.016]], [1.7, [-0.012, -0.01, -0.016]], [2.5, [0, 0, 0]]] },
    { node: "finL", path: "rotation", keys: [[0, [0, 0, FIN_LEAN]], [1.25, [0, 0.05, FIN_LEAN + 0.115]], [2.5, [0, 0, FIN_LEAN]]] },
    { node: "finR", path: "rotation", keys: [[0, [0, 0, -FIN_LEAN]], [1.25, [0, -0.05, -FIN_LEAN - 0.115]], [2.5, [0, 0, -FIN_LEAN]]] },
    { node: "thrusterL", path: "scale", keys: [[0, [1, 1, 1]], [0.55, [1.09, 0.86, 1.09]], [1.15, [1, 1, 1]], [1.8, [0.94, 1.07, 0.94]], [2.5, [1, 1, 1]]] },
    { node: "thrusterR", path: "scale", keys: [[0, [1, 1, 1]], [0.55, [1.09, 0.86, 1.09]], [1.15, [1, 1, 1]], [1.8, [0.94, 1.07, 0.94]], [2.5, [1, 1, 1]]] }
  ]);
  s.action("Ride", [
    { node: "chassis", path: "translation", keys: [[0, [0, 0, 0]], [0.18, [0, 0.024, 0]], [0.36, [0, 0.005, 0]], [0.54, [0, 0.028, 0]], [0.72, [0, 0, 0]]] },
    { node: "chassis", path: "rotation", keys: [[0, [0, 0, -0.026]], [0.18, [-0.02, 0.012, 0.02]], [0.36, [0.026, -0.012, 0.028]], [0.54, [-0.016, 0.008, -0.016]], [0.72, [0, 0, -0.026]]] },
    { node: "finL", path: "rotation", keys: [[0, [0, 0, FIN_LEAN + 0.07]], [0.24, [0, 0.04, FIN_LEAN + 0.17]], [0.5, [0, -0.02, FIN_LEAN + 0.05]], [0.72, [0, 0, FIN_LEAN + 0.07]]] },
    { node: "finR", path: "rotation", keys: [[0, [0, 0, -FIN_LEAN - 0.07]], [0.24, [0, -0.04, -FIN_LEAN - 0.17]], [0.5, [0, 0.02, -FIN_LEAN - 0.05]], [0.72, [0, 0, -FIN_LEAN - 0.07]]] },
    { node: "thrusterL", path: "scale", keys: [[0, [1, 0.82, 1]], [0.18, [1.14, 1.1, 1.14]], [0.36, [0.95, 0.86, 0.95]], [0.54, [1.16, 1.14, 1.16]], [0.72, [1, 0.82, 1]]] },
    { node: "thrusterR", path: "scale", keys: [[0, [1, 0.82, 1]], [0.18, [1.14, 1.1, 1.14]], [0.36, [0.95, 0.86, 0.95]], [0.54, [1.16, 1.14, 1.16]], [0.72, [1, 0.82, 1]]] }
  ]);

  writeGLB("games/neon-ridge/models/hoverbike.glb", s);
}

/* ====================================================================== */
/*  BARRIER BLOCK                                                         */
/* ====================================================================== */

function buildBlock(F, writeGLB) {
  const s = new F.Scene();
  s.smoothAngle = 0.62;
  s.material("blockArmor", { color: [0.10, 0.045, 0.20], metalness: 0.5, roughness: 0.42, emissive: [0.22, 0.04, 0.18], emissiveStrength: 0.5 });
  s.material("blockDark", { color: [0.035, 0.025, 0.07], metalness: 0.55, roughness: 0.52 });
  s.material("blockTrim", { color: [1.0, 0.18, 0.58], metalness: 0.25, roughness: 0.35, emissive: [1.0, 0.16, 0.54], emissiveStrength: 1.45 });
  s.material("blockGlow", { color: [1.0, 0.5, 0.76], metalness: 0.1, roughness: 0.25, emissive: [1.0, 0.3, 0.62], emissiveStrength: 1.9 });

  /* main body: chamfered, then the front and back faces are recessed into panels */
  const body = F.box(2.3, 2.86, 1.34);
  F.bevel(body, 0.11);
  F.inset(body, [0, 1], 0.22, { depth: -0.065 });
  F.transform(body, { t: [0, 1.5, 0] });

  /* cap + plinth */
  const cap = F.box(2.4, 0.2, 1.46);
  F.bevel(cap, 0.075);
  F.transform(cap, { t: [0, 3.0, 0] });
  const plinth = F.box(2.56, 0.2, 1.62);
  F.bevel(plinth, 0.06);
  F.transform(plinth, { t: [0, 0.1, 0] });

  /* corner guard ribs on the chamfered shoulders */
  const ribL = F.box(0.16, 2.3, 1.24);
  F.bevel(ribL, 0.05);
  F.transform(ribL, { t: [-1.12, 1.55, 0] });

  /* hex vents front and back: glowing frame, dark core, three bright slats */
  const trimParts = [cap];
  const darkParts = [plinth, ribL.clone ? ribL : ribL];
  const glowParts = [];
  for (const side of [1, -1]) {
    const z = side * 0.675;
    const frame = F.extrudeShape(hexPts(0.42), 0.07);
    F.transform(frame, { t: [0, 1.66, z] });
    trimParts.push(frame);
    const plate = F.extrudeShape(hexPts(0.31), 0.09);
    F.transform(plate, { t: [0, 1.66, z + side * 0.004] });
    darkParts.push(plate);
    for (let k = -1; k <= 1; k++) {
      const slat = F.box(0.32, 0.04, 0.035);
      F.transform(slat, { t: [0, 1.66 + k * 0.115, z + side * 0.052] });
      glowParts.push(slat);
    }
    /* hazard bars above and below the vent */
    for (const yy of [2.42, 2.24]) {
      const bar = F.box(1.1, 0.06, 0.05);
      F.transform(bar, { t: [(yy === 2.42 ? -22 : 22) * 0.01, yy, z + side * 0.012], r: [0, side > 0 ? 0 : Math.PI, side * 0.42] });
      trimParts.push(bar);
    }
    /* side chevron markers low on the panel */
    for (const xx of [-0.78, 0.78]) {
      const dot = F.extrudeShape(hexPts(0.11), 0.05);
      F.transform(dot, { t: [xx, 1.0, z + side * 0.01] });
      trimParts.push(dot);
    }
  }

  /* small side vents on the left and right faces */
  for (const sx of [-1, 1]) {
    for (let k = 0; k < 3; k++) {
      const slot = F.box(0.045, 0.11, 0.62);
      F.transform(slot, { t: [sx * 1.16, 1.35 + k * 0.2, 0] });
      darkParts.push(slot);
    }
  }

  /* light bars near the top of the front and back panels (node 'light' pulses) */
  const lightBarF = F.box(1.86, 0.06, 0.05);
  F.transform(lightBarF, { t: [0, 2.74, 0.69] });
  const lightBarB = F.box(1.86, 0.06, 0.05);
  F.transform(lightBarB, { t: [0, 2.74, -0.69] });

  addParts(s, {
    name: "block_body", parts: [
      { mesh: body, material: "blockArmor" },
      { mesh: F.merge(trimParts), material: "blockTrim" },
      { mesh: F.merge(darkParts), material: "blockDark" },
      { mesh: F.merge(glowParts), material: "blockGlow" }
    ]
  });
  addParts(s, { name: "light", parts: [{ mesh: F.merge([lightBarF, lightBarB]), material: "blockGlow" }] });

  s.action("Pulse", [
    { node: "light", path: "scale", keys: [[0, [1, 1, 1]], [0.45, [0.78, 0.8, 1]], [0.95, [1.08, 1.35, 1]], [1.6, [1, 1, 1]]] }
  ]);
  writeGLB("games/neon-ridge/models/block.glb", s);
}

/* ====================================================================== */
/*  JUMP BARRIER BAR                                                      */
/* ====================================================================== */

function buildBar(F, writeGLB) {
  const s = new F.Scene();
  s.smoothAngle = 0.62;
  s.material("barMetal", { color: [0.15, 0.055, 0.22], metalness: 0.6, roughness: 0.34, emissive: [0.28, 0.09, 0.12], emissiveStrength: 0.5 });
  s.material("barDark", { color: [0.035, 0.028, 0.065], metalness: 0.55, roughness: 0.5 });
  s.material("barGlow", { color: [1.0, 0.7, 0.28], metalness: 0.15, roughness: 0.3, emissive: [1.0, 0.64, 0.2], emissiveStrength: 1.5 });

  /* main rounded beam with recessed front and back panels */
  const beam = F.box(12.1, 0.46, 0.62);
  F.bevel(beam, 0.09);
  F.inset(beam, [0, 1], 0.17, { depth: -0.055 });
  F.transform(beam, { t: [0, 0.65, 0] });

  /* top glowing rail */
  const rail = F.box(12.14, 0.075, 0.8);
  F.bevel(rail, 0.03);
  F.transform(rail, { t: [0, 0.925, 0] });

  /* under rail */
  const under = F.box(12.06, 0.1, 0.5);
  F.bevel(under, 0.035);
  F.transform(under, { t: [0, 0.41, 0] });

  /* chevron arrows on both faces */
  const glowParts = [rail];
  const tri = [[-0.48, -0.17], [0.48, -0.17], [0, 0.27]];
  for (let i = 0; i < 5; i++) {
    const x = -4.8 + i * 2.4;
    const front = F.extrudeShape(tri, 0.075);
    F.transform(front, { t: [x, 0.65, -0.335] });
    glowParts.push(front);
    const back = F.extrudeShape(tri, 0.075);
    F.transform(back, { t: [x, 0.65, 0.335], r: [0, Math.PI, 0] });
    glowParts.push(back);
  }

  /* hydraulic end stanchions */
  const metalParts = [beam];
  const darkParts = [under];
  const footProf = [[0.42, 0], [0.42, 0.08], [0.26, 0.2], [0.19, 0.36], [0.26, 0.5], [0.16, 0.58], [0, 0.6]];
  const collarProf = [[0.3, 0], [0.32, 0.03], [0.32, 0.1], [0.3, 0.13]];
  for (const sx of [-1, 1]) {
    const foot = F.lathe(footProf, 8);
    F.transform(foot, { t: [sx * 5.82, 0, 0] });
    metalParts.push(foot);
    const pad = F.lathe([[0.5, 0], [0.52, 0.03], [0.5, 0.075], [0, 0.09]], 8);
    F.transform(pad, { t: [sx * 5.82, 0, 0] });
    darkParts.push(pad);
    /* end cap on the beam */
    const cap = F.lathe(collarProf, 8);
    F.transform(cap, { r: [0, 0, Math.PI / 2], t: [sx * 5.93, 0.65, 0] });
    darkParts.push(cap);
  }

  addParts(s, {
    name: "bar_body", parts: [
      { mesh: F.merge(metalParts), material: "barMetal" },
      { mesh: F.merge(darkParts), material: "barDark" },
      { mesh: F.merge(glowParts), material: "barGlow" }
    ]
  });
  writeGLB("games/neon-ridge/models/bar.glb", s);
}

/* ====================================================================== */
/*  BOOST GATE                                                            */
/* ====================================================================== */

function archXform(F, m) {
  F.transform(m, { r: [-Math.PI / 2, 0, 0] });   /* arc stands up in XY */
  F.transform(m, { s: [1.33, 0.92, 1] });
  F.transform(m, { t: [0, 1.5, 0] });
  return m;
}

function buildGate(F, writeGLB) {
  const s = new F.Scene();
  s.smoothAngle = 0.7;
  s.material("gateMetal", { color: [0.04, 0.16, 0.22], metalness: 0.65, roughness: 0.3, emissive: [0.03, 0.28, 0.36], emissiveStrength: 0.5 });
  s.material("gateDark", { color: [0.03, 0.05, 0.10], metalness: 0.5, roughness: 0.55 });
  s.material("gateGlow", { color: [0.1, 0.82, 0.95], metalness: 0.1, roughness: 0.3, emissive: [0.12, 0.86, 1.0], emissiveStrength: 1.8 });

  /* main arch: half torus */
  const arch = F.torus(4.6, 0.155, 8, 24, Math.PI);
  archXform(F, arch);

  /* glowing collars spaced along the arch */
  const collars = [];
  for (let k = 0; k < 6; k++) {
    const phi = (k + 0.5) * (Math.PI / 6) - 0.045;
    const c = F.torus(4.6, 0.225, 6, 2, 0.09);
    F.transform(c, { r: [0, -phi, 0] });
    archXform(F, c);
    collars.push(c);
  }

  /* posts with lathed base, shaft and capital */
  const metalParts = [arch];
  const darkParts = [];
  const postProf = [[0.34, 0], [0.34, 0.1], [0.25, 0.17], [0.2, 0.3], [0.185, 1.05], [0.24, 1.25], [0.285, 1.48], [0.16, 1.6], [0, 1.62]];
  for (const sx of [-1, 1]) {
    const post = F.lathe(postProf, 8);
    F.transform(post, { t: [sx * 6.12, 0, 0] });
    metalParts.push(post);
    const plinth = F.box(0.92, 0.16, 0.92);
    F.bevel(plinth, 0.05);
    F.transform(plinth, { t: [sx * 6.12, 0.08, 0] });
    darkParts.push(plinth);
    const finial = F.lathe([[0.16, 0], [0.19, 0.05], [0.08, 0.2], [0, 0.4]], 6);
    F.transform(finial, { t: [sx * 6.12, 1.6, 0] });
    metalParts.push(finial);
  }

  /* coil rings around the posts and beacon crystal at the arch crown (animated nodes) */
  const coil = F.torus(0.255, 0.05, 6, 8);
  const coilL = F.clone(coil), coilR = F.clone(coil);
  const beacon = F.lathe([[0, -0.2], [0.12, -0.04], [0.15, 0.06], [0.07, 0.28], [0, 0.46]], 6);

  addParts(s, {
    name: "gate_body", parts: [
      { mesh: F.merge(metalParts), material: "gateMetal" },
      { mesh: F.merge(collars), material: "gateGlow" },
      { mesh: F.merge(darkParts), material: "gateDark" }
    ]
  });
  addParts(s, { name: "coilL", position: [-6.12, 1.08, 0], parts: [{ mesh: coilL, material: "gateGlow" }] });
  addParts(s, { name: "coilR", position: [6.12, 1.08, 0], parts: [{ mesh: coilR, material: "gateGlow" }] });
  addParts(s, { name: "beacon", position: [0, 5.96, 0], parts: [{ mesh: beacon, material: "gateGlow" }] });

  s.action("Idle", [
    { node: "beacon", path: "rotation", keys: [[0, [0, 0, 0]], [2.4, [0, 6.2832, 0]]] },
    { node: "coilL", path: "scale", keys: [[0, [1, 1, 1]], [0.6, [1.16, 1, 1.16]], [1.2, [1, 1, 1]]] },
    { node: "coilR", path: "scale", keys: [[0, [1.16, 1, 1.16]], [0.6, [1, 1, 1]], [1.2, [1.16, 1, 1.16]]] }
  ]);
  writeGLB("games/neon-ridge/models/gate.glb", s);
}

/* ====================================================================== */
/*  ENERGY ORB                                                            */
/* ====================================================================== */

function buildOrb(F, writeGLB) {
  const s = new F.Scene();
  s.smoothAngle = 0.65;
  s.material("orbGold", { color: [1.0, 0.74, 0.3], metalness: 0.3, roughness: 0.2, emissive: [1.0, 0.62, 0.16], emissiveStrength: 1.8, flat: true });
  s.material("orbCage", { color: [0.25, 0.82, 1.0], metalness: 0.6, roughness: 0.25, emissive: [0.16, 0.74, 1.0], emissiveStrength: 1.5 });

  /* faceted crystal: hexagonal bipyramid with a waist ring */
  const core = F.lathe([[0, -0.28], [0.085, -0.15], [0.16, -0.03], [0.175, 0.015], [0.10, 0.14], [0, 0.31]], 6);
  /* two open gimbal rings (split cage) */
  const ringA = F.torus(0.31, 0.027, 6, 10, Math.PI * 1.38);
  F.transform(ringA, { r: [0.5, 0, 0.25] });
  const ringB = F.torus(0.275, 0.024, 6, 10, Math.PI * 1.22);
  F.transform(ringB, { r: [Math.PI / 2 + 0.35, 0, -0.4] });

  /* tiny orbiting studs */
  const stud = F.lathe([[0, -0.045], [0.045, 0], [0, 0.045]], 5);
  const studA = F.clone(stud), studB = F.clone(stud);
  F.transform(studA, { t: [0.31, 0, 0] });
  F.transform(studB, { t: [-0.275, 0, 0] });

  addParts(s, { name: "core", parts: [{ mesh: core, material: "orbGold" }] });
  addParts(s, { name: "ringA", parts: [{ mesh: F.merge([ringA, studA]), material: "orbCage" }] });
  addParts(s, { name: "ringB", parts: [{ mesh: F.merge([ringB, studB]), material: "orbCage" }] });

  s.action("Spin", [
    { node: "ringA", path: "rotation", keys: [[0, [0, 0, 0]], [1.2, [0, 6.2832, 0]]] },
    { node: "ringB", path: "rotation", keys: [[0, [0, 0, 0]], [1.2, [-6.2832, 6.2832, 0]]] },
    { node: "core", path: "rotation", keys: [[0, [0, 0, 0]], [1.2, [0, 3.1416, 0]]] }
  ]);
  writeGLB("games/neon-ridge/models/orb.glb", s);
}

/* ====================================================================== */
/*  CRAG (mountain)                                                       */
/* ====================================================================== */

function buildCrag(F, writeGLB) {
  const s = new F.Scene();
  /* one material keeps a crag to a single draw call (40 mountains share it) */
  s.material("rock", { color: [0.135, 0.075, 0.25], metalness: 0.05, roughness: 0.92, emissive: [0.05, 0.02, 0.11], emissiveStrength: 0.5, flat: true });

  const rnd = mulberry32(7319);
  function spire(cx, cz, sections, sides, seed) {
    const r = mulberry32(seed);
    const rings = [];
    for (let i = 0; i < sections.length; i++) {
      const sec = sections[i]; /* [y, rx, rz, ox, oz] */
      if (sec[1] < 1e-4) { rings.push([cx + sec[3], sec[0], cz + sec[4]]); continue; }
      const pts = [];
      for (let k = 0; k < sides; k++) {
        const a = (k / sides) * Math.PI * 2 + (i % 2 ? 0.16 : 0);
        const j = 0.86 + r() * 0.26;
        const yj = i === 0 ? 0 : (r() - 0.5) * 0.16;
        pts.push([cx + sec[3] + Math.cos(a) * sec[1] * j, sec[0] + yj, cz + sec[4] + Math.sin(a) * sec[2] * j]);
      }
      rings.push(pts);
    }
    return F.loft(rings, { close: true });
  }

  /* main spire: 7.1 tall, base 3 wide (kept low-poly: 40 crags share the mesh) */
  const main = spire(0, 0, [
    [0.0, 1.5, 1.25, 0, 0],
    [1.35, 1.36, 1.14, 0.06, 0.03],
    [2.8, 1.04, 0.88, -0.09, 0.05],
    [4.25, 0.66, 0.58, 0.07, -0.04],
    [5.55, 0.34, 0.31, -0.04, 0.03],
    [6.45, 0.14, 0.13, 0.02, 0.0],
    [7.1, 0.0, 0.0, 0.16, -0.05]
  ], 7, 5121);

  /* shoulder spire */
  const shoulder = spire(0.95, -0.25, [
    [0.0, 0.74, 0.66, 0, 0],
    [1.7, 0.55, 0.5, 0.04, 0.03],
    [3.0, 0.34, 0.3, -0.04, -0.02],
    [4.25, 0.0, 0.0, 0.08, -0.02]
  ], 5, 8842);

  /* low outcrop on the other side */
  const outcrop = spire(-0.95, 0.35, [
    [0.0, 0.66, 0.58, 0, 0],
    [1.1, 0.46, 0.4, -0.03, 0.02],
    [2.3, 0.0, 0.0, 0.1, 0.02]
  ], 5, 3391);

  addParts(s, { name: "crag", parts: [
    { mesh: F.merge([main, shoulder, outcrop]), material: "rock" }
  ] });
  writeGLB("games/neon-ridge/models/crag.glb", s);
}

export default function build(ctx) {
  const { Forge: F, writeGLB } = ctx;
  buildHoverbike(F, writeGLB);
  buildBlock(F, writeGLB);
  buildBar(F, writeGLB);
  buildGate(F, writeGLB);
  buildOrb(F, writeGLB);
  buildCrag(F, writeGLB);
}
