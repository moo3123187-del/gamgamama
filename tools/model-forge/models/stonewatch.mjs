/* Stonewatch models, built with Model Forge (tools/model-forge/README.md).
 * Run: node tools/model-forge/build-assets.mjs stonewatch
 *
 * Conventions:
 *  - weapon.glb: forward -Z, origin at grip. Root node "sway" holds every part (animated).
 *  - drone.glb:  forward -Z, origin at body centre. Nodes "body" and "ring".
 *  - brute.glb:  faces +Z (matches the game's rotation.y = atan2(dx, dz)), origin at feet centre.
 *  - pillar.glb, brazier.glb, core.glb, heal.glb, rapid.glb: origin on the ground (pickups centred).
 */
export default function ({ Forge: F, writeGLB }) {
  const TAU = Math.PI * 2;

  /* ---------------- shared helpers ---------------- */
  function mat(s, defs) {
    for (const k in defs) s.material(k, defs[k]);
  }
  function bb(w, h, d, amt) {
    const m = F.box(w, h, d);
    if (amt) F.bevel(m, amt);
    return m;
  }
  function at(m, x, y, z) { F.transform(m, { t: [x, y, z] }); return m; }
  function rot(m, x, y, z) { F.transform(m, { r: [x, y, z] }); return m; }
  function copy(m, x, y, z, rx, ry, rz) {
    const c = F.clone(m);
    if (rx || ry || rz) F.transform(c, { r: [rx || 0, ry || 0, rz || 0] });
    if (x || y || z) F.transform(c, { t: [x || 0, y || 0, z || 0] });
    return c;
  }
  /* 2D ellipse ring in the XY plane at depth z (for lofts along Z). */
  function ringZ(rx, ry, z, cy, segs, cx) {
    const out = []; segs = segs || 7; cx = cx || 0;
    for (let k = 0; k < segs; k++) { const a = k / segs * TAU; out.push([cx + Math.cos(a) * rx, (cy || 0) + Math.sin(a) * ry, z]); }
    return out;
  }
  /* 2D ellipse ring in the XZ plane at height y (for lofts along Y). */
  function ringY(rx, rz, y, cx, cz, segs) {
    const out = []; segs = segs || 7;
    for (let k = 0; k < segs; k++) { const a = k / segs * TAU; out.push([(cx || 0) + Math.cos(a) * rx, y, (cz || 0) + Math.sin(a) * rz]); }
    return out;
  }
  function lathe(profile, segs, opts) { return F.lathe(profile, segs, opts); }
  /* Lathe a profile [[r, z], ...] around the Z axis (profile runs along Z). */
  function latheZ(profile, segs, opts) {
    return F.transform(F.lathe(profile, segs || 7, opts), { r: [Math.PI / 2, 0, 0] });
  }
  /* Side profile [[forward, up], ...] extruded across X (thickness centred). +forward = -Z. */
  function side(pts, thick, amt) {
    const m = F.extrudeShape(pts, thick);
    if (amt) F.bevel(m, amt);
    F.transform(m, { r: [0, Math.PI / 2, 0] });
    return m;
  }
  /* Squashed lathed dome used for glowing lenses. */
  function lens(r) {
    return F.transform(F.uvSphere(1, 6, 4), { s: [r, r * 0.8, r * 0.5] });
  }
  function part(list, material, mesh) { list.push({ mesh, material }); return mesh; }
  /* Remap part materials so each node uses fewer primitives (fewer draw calls). */
  function remap(list, map) {
    for (const it of list) if (map[it.material]) it.material = map[it.material];
    return list;
  }
  /* Drop unused palette materials, then export. */
  function finish(s, file) {
    const used = {};
    for (const n of s.nodes) for (const p of n.parts) used[p.material || "default"] = true;
    for (const k of Object.keys(s.materials)) if (!used[k]) delete s.materials[k];
    writeGLB(file, s);
  }
  /* Seamless full-turn rotation keys around one Euler axis (extra = base Euler). */
  function spin(turns, dur, axis, extra) {
    const steps = Math.max(4, Math.ceil(Math.abs(turns) * 4));
    const keys = [];
    for (let i = 0; i <= steps; i++) {
      const e = [0, 0, 0];
      e[axis] = turns * TAU * i / steps;
      if (extra) for (let a = 0; a < 3; a++) e[a] += extra[a];
      keys.push([dur * i / steps, e]);
    }
    return keys;
  }

  const M = {
    gunmetal: { color: [0.36, 0.44, 0.56], metalness: 0.88, roughness: 0.3 },
    steel: { color: [0.64, 0.69, 0.77], metalness: 0.85, roughness: 0.28 },
    polymer: { color: [0.06, 0.075, 0.1], metalness: 0.1, roughness: 0.82 },
    leather: { color: [0.26, 0.16, 0.09], metalness: 0.04, roughness: 0.85 },
    cloth: { color: [0.065, 0.085, 0.125], metalness: 0.0, roughness: 0.95 },
    brass: { color: [0.78, 0.56, 0.22], metalness: 0.9, roughness: 0.3 },
    cyan: { color: [0.14, 0.55, 0.72], emissive: [0.16, 0.72, 1], emissiveStrength: 1.45, roughness: 0.3, metalness: 0.2 },
    navy: { color: [0.14, 0.21, 0.34], metalness: 0.62, roughness: 0.42 },
    plate: { color: [0.52, 0.55, 0.6], metalness: 0.28, roughness: 0.6 },
    orange: { color: [0.9, 0.36, 0.1], emissive: [1, 0.38, 0.08], emissiveStrength: 1.7, roughness: 0.35 },
    iron: { color: [0.21, 0.23, 0.29], metalness: 0.62, roughness: 0.5 },
    stone: { color: [0.5, 0.52, 0.58], metalness: 0.06, roughness: 0.9 },
    stoneLight: { color: [0.64, 0.66, 0.72], metalness: 0.06, roughness: 0.84 },
    stoneDark: { color: [0.24, 0.26, 0.32], metalness: 0.1, roughness: 0.95 },
    coreGlow: { color: [0.9, 0.35, 0.1], emissive: [1, 0.4, 0.1], emissiveStrength: 1.7, roughness: 0.25 },
    crystal: { color: [0.18, 0.68, 0.92], emissive: [0.1, 0.5, 0.85], emissiveStrength: 0.55, roughness: 0.18, metalness: 0.25, flat: true },
    halo: { color: [0.3, 0.8, 0.98], emissive: [0.2, 0.7, 1], emissiveStrength: 0.85, roughness: 0.3 },
    flame: { color: [1, 0.46, 0.1], emissive: [1, 0.36, 0.05], emissiveStrength: 1.25, roughness: 0.5 },
    flameHot: { color: [1, 0.8, 0.35], emissive: [1, 0.66, 0.2], emissiveStrength: 1.5, roughness: 0.5 },
    heal: { color: [0.1, 0.62, 0.36], emissive: [0.16, 0.9, 0.45], emissiveStrength: 1.35, roughness: 0.2, metalness: 0.2, flat: true },
    rapid: { color: [0.88, 0.5, 0.1], emissive: [1, 0.58, 0.16], emissiveStrength: 1.45, roughness: 0.22, metalness: 0.2, flat: true }
  };

  /* ================================================================ weapon */
  function buildWeapon() {
    const s = new F.Scene();
    mat(s, M);
    const p = [];
    const bx = (w, h, d, a, mm, x, y, z, rx, ry, rz) => {
      const m = bb(w, h, d, a);
      if (rx || ry || rz) rot(m, rx || 0, ry || 0, rz || 0);
      at(m, x || 0, y || 0, z || 0);
      part(p, mm, m);
    };
    const lz = (profile, segs, mm, x, y, z) => { part(p, mm, at(latheZ(profile, segs), x || 0, y || 0, z || 0)); };
    const ring = (R, r, mm, x, y, z, rx, ry, rz) => {
      const m = F.torus(R, r, 5, 12);
      if (rx || ry || rz) rot(m, rx || 0, ry || 0, rz || 0);
      part(p, mm, at(m, x || 0, y || 0, z || 0));
    };

    /* ---- receiver stack ---- */
    bx(0.09, 0.082, 0.34, 0.014, "gunmetal", 0, 0.064, -0.055);
    bx(0.074, 0.062, 0.21, 0.012, "gunmetal", 0, 0.004, 0.005);
    bx(0.06, 0.03, 0.36, 0.008, "polymer", 0, 0.025, -0.08);
    /* top rail with teeth */
    bx(0.05, 0.02, 0.44, 0.006, "steel", 0, 0.115, -0.1);
    for (let i = 0; i < 7; i++) bx(0.056, 0.008, 0.022, 0, "gunmetal", 0, 0.129, -0.26 + i * 0.052);
    /* side rune channels, panels and rivets */
    for (const sg of [-1, 1]) {
      bx(0.012, 0.014, 0.2, 0.002, "cyan", sg * 0.047, 0.07, -0.09);
      bx(0.008, 0.03, 0.26, 0, "brass", sg * 0.044, 0.03, -0.01);
      for (const z of [-0.15, 0.06]) {
        const pin = rot(F.lathe([[0, 0], [0.011, 0.001], [0.011, 0.007], [0, 0.008]], 6), 0, 0, sg * Math.PI / 2);
        part(p, "brass", at(pin, sg * 0.044, 0.058, z));
      }
      const hex = rot(F.lathe([[0, 0], [0.03, 0.001], [0.03, 0.008], [0, 0.009]], 6), 0, 0, sg * Math.PI / 2);
      part(p, "brass", at(hex, sg * 0.05, 0.094, -0.17));
    }
    /* ejection port + charging bolt (right side) */
    bx(0.014, 0.03, 0.09, 0, "polymer", 0.048, 0.08, -0.02);
    const bolt = rot(F.lathe([[0, 0], [0.012, 0.002], [0.012, 0.022], [0.02, 0.026], [0, 0.03]], 6), 0, 0, Math.PI / 2);
    part(p, "brass", at(bolt, 0.05, 0.083, 0.035));

    /* ---- barrel shroud, rune coils, barrel and muzzle brake ---- */
    lz([[0.038, 0], [0.054, 0.016], [0.054, 0.17], [0.044, 0.19]], 8, "gunmetal", 0, 0.064, -0.27);
    for (const z of [-0.3, -0.36, -0.42]) ring(0.057, 0.008, "brass", 0, 0.064, z, Math.PI / 2, 0, 0);
    for (const z of [-0.33, -0.39]) ring(0.06, 0.006, "cyan", 0, 0.064, z, Math.PI / 2, 0, 0);
    lz([[0.02, 0], [0.023, 0.02], [0.02, 0.23], [0.028, 0.25]], 8, "steel", 0, 0.064, -0.45);
    lz([[0.024, 0], [0.042, 0.012], [0.042, 0.03], [0.028, 0.036], [0.044, 0.042], [0.044, 0.062], [0.032, 0.072], [0, 0.074]], 8, "gunmetal", 0, 0.064, -0.705);
    ring(0.045, 0.007, "brass", 0, 0.064, -0.735, Math.PI / 2, 0, 0);
    /* rune bayonet under the barrel */
    const blade = F.loft([
      ringZ(0.008, 0.036, 0, 0, 4),
      ringZ(0.01, 0.032, -0.16, -0.006, 4),
      ringZ(0.006, 0.024, -0.27, -0.02, 4),
      [0, -0.034, -0.33]
    ], { capStart: true, capEnd: false });
    part(p, "steel", at(blade, 0, 0.03, -0.44));
    bx(0.02, 0.012, 0.11, 0.004, "cyan", 0, 0.03, -0.53);

    /* ---- energy cell, foregrip, grip, trigger ---- */
    lz([[0, 0], [0.03, 0.006], [0.038, 0.02], [0.038, 0.1], [0.032, 0.118], [0, 0.124]], 8, "brass", 0, -0.062, -0.04);
    lz([[0.039, 0.022], [0.039, 0.098]], 8, "cyan", 0, -0.062, -0.04);
    bx(0.036, 0.095, 0.05, 0.012, "polymer", 0, -0.035, -0.31, 0.22, 0, 0);
    bx(0.045, 0.012, 0.06, 0.004, "brass", 0, 0.004, -0.31);
    bx(0.043, 0.14, 0.056, 0.013, "polymer", 0, -0.072, 0.062, -0.3, 0, 0);
    bx(0.047, 0.07, 0.042, 0.011, "leather", 0, -0.088, 0.074, -0.3, 0, 0);
    bx(0.014, 0.012, 0.075, 0.003, "brass", 0, -0.116, 0.01);
    bx(0.01, 0.036, 0.01, 0.003, "brass", 0, -0.06, -0.008, 0.28, 0, 0);
    bx(0.012, 0.05, 0.012, 0.003, "gunmetal", 0, -0.075, -0.032);

    /* ---- stock ---- */
    for (const sg of [-1, 1]) bx(0.018, 0.034, 0.22, 0.007, "gunmetal", sg * 0.03, 0.066, 0.23);
    bx(0.052, 0.05, 0.17, 0.014, "polymer", 0, 0.095, 0.23);
    bx(0.048, 0.016, 0.15, 0.006, "leather", 0, 0.124, 0.23);
    bx(0.066, 0.14, 0.024, 0.011, "polymer", 0, 0.025, 0.352);
    bx(0.07, 0.03, 0.03, 0.008, "brass", 0, -0.035, 0.35);

    /* ---- holo sight + front sight ---- */
    for (const sg of [-1, 1]) bx(0.012, 0.052, 0.03, 0.004, "gunmetal", sg * 0.028, 0.155, -0.06);
    bx(0.07, 0.012, 0.032, 0.004, "gunmetal", 0, 0.184, -0.06);
    ring(0.024, 0.005, "gunmetal", 0, 0.155, -0.062, Math.PI / 2, 0, 0);
    const dot = rot(F.lathe([[0, 0], [0.012, 0.001], [0.012, 0.004], [0, 0.005]], 6), Math.PI / 2, 0, 0);
    part(p, "cyan", at(dot, 0, 0.155, -0.06));
    bx(0.014, 0.05, 0.024, 0.005, "gunmetal", 0, 0.155, -0.42);
    bx(0.01, 0.012, 0.028, 0.003, "cyan", 0, 0.186, -0.42);

    /* ---- gloved arms: right hand on the grip, left hand on the foregrip ---- */
    const glove = (w, h, d, a, x, y, z, rx, ry, rz) => bx(w, h, d, a, "leather", x, y, z, rx, ry, rz);
    glove(0.062, 0.092, 0.08, 0.02, 0.006, -0.088, 0.072);
    glove(0.06, 0.022, 0.03, 0.008, 0.002, -0.05, 0.03);
    glove(0.06, 0.022, 0.03, 0.008, 0.002, -0.072, 0.028);
    glove(0.058, 0.022, 0.03, 0.008, 0.002, -0.094, 0.026);
    glove(0.054, 0.02, 0.028, 0.008, 0.002, -0.114, 0.026);
    glove(0.02, 0.026, 0.064, 0.008, -0.032, -0.052, 0.068, 0, 0, 0.35);
    bx(0.02, 0.064, 0.075, 0.007, "brass", 0.042, -0.084, 0.072);
    const foreR = F.loft([
      ringZ(0.04, 0.036, 0, 0, 7), ringZ(0.046, 0.04, 0.07, 0, 7),
      ringZ(0.052, 0.046, 0.17, 0, 7), ringZ(0.066, 0.056, 0.34, 0, 7), ringZ(0.072, 0.06, 0.46, 0, 7)
    ], { capStart: true, capEnd: true });
    rot(foreR, 0.74, 0.42, 0);
    part(p, "cloth", at(foreR, 0.006, -0.1, 0.08));
    const bracR = F.loft([ringZ(0.047, 0.042, 0.015, 0, 7), ringZ(0.06, 0.052, 0.06, 0, 7), ringZ(0.063, 0.055, 0.15, 0, 7)], { capStart: true, capEnd: true });
    rot(bracR, 0.74, 0.42, 0);
    part(p, "leather", at(bracR, 0.006, -0.1, 0.08));
    const bracRune = bb(0.016, 0.012, 0.09, 0.004);
    rot(bracRune, 0.74, 0.42, 0);
    part(p, "cyan", at(bracRune, 0.006, -0.05, 0.15));

    glove(0.066, 0.05, 0.09, 0.018, -0.012, -0.075, -0.3);
    for (let i = 0; i < 4; i++) glove(0.022, 0.062, 0.02, 0.007, -0.044, -0.034, -0.338 + i * 0.022, 0, 0, -0.16);
    glove(0.022, 0.056, 0.02, 0.007, 0.02, -0.036, -0.312, 0, 0, 0.16);
    const foreL = F.loft([
      ringZ(0.038, 0.034, 0, 0, 7), ringZ(0.044, 0.038, 0.07, 0, 7),
      ringZ(0.05, 0.044, 0.19, 0, 7), ringZ(0.064, 0.054, 0.36, 0, 7), ringZ(0.07, 0.058, 0.5, 0, 7)
    ], { capStart: true, capEnd: true });
    rot(foreL, 0.56, -0.4, 0);
    part(p, "cloth", at(foreL, -0.012, -0.085, -0.3));
    const bracL = F.loft([ringZ(0.047, 0.042, 0.015, 0, 7), ringZ(0.062, 0.054, 0.065, 0, 7), ringZ(0.066, 0.057, 0.17, 0, 7)], { capStart: true, capEnd: true });
    rot(bracL, 0.56, -0.4, 0);
    part(p, "leather", at(bracL, -0.012, -0.085, -0.3));
    const lrune = bb(0.016, 0.012, 0.1, 0.004);
    rot(lrune, 0.56, -0.4, 0);
    part(p, "cyan", at(lrune, -0.012, -0.033, -0.22));

    s.add({ name: "sway", parts: p });

    s.action("Idle", [
      { node: "sway", path: "translation", keys: [[0, [0, 0, 0]], [0.6, [0.002, 0.004, 0.001]], [1.2, [0, -0.001, 0.002]], [1.8, [-0.002, 0.003, -0.001]], [2.4, [0, 0, 0]]] },
      { node: "sway", path: "rotation", keys: [[0, [0, 0, 0]], [0.6, [0.008, 0.008, -0.006]], [1.2, [0.014, 0.012, -0.012]], [1.8, [0.006, -0.006, -0.004]], [2.4, [0, 0, 0]]] }
    ]);
    s.action("Fire", [
      { node: "sway", path: "translation", keys: [[0, [0, 0, 0]], [0.035, [0, 0.009, 0.075]], [0.08, [0, 0.014, 0.052]], [0.14, [0, 0.004, 0.01]], [0.24, [0, 0, 0]]] },
      { node: "sway", path: "rotation", keys: [[0, [0, 0, 0]], [0.035, [0.13, 0.014, 0]], [0.09, [0.075, 0.008, -0.016]], [0.16, [0.016, 0, -0.005]], [0.24, [0, 0, 0]]] }
    ]);
    s.action("Reload", [
      { node: "sway", path: "translation", keys: [[0, [0, 0, 0]], [0.22, [-0.012, -0.055, 0.014]], [0.52, [-0.016, -0.075, 0.024]], [0.72, [0, -0.008, 0]], [0.85, [0, 0, 0]]] },
      { node: "sway", path: "rotation", keys: [[0, [0, 0, 0]], [0.22, [0.34, 0.07, 0.44]], [0.52, [0.42, 0.08, 0.52]], [0.72, [0.06, 0.012, 0.06]], [0.85, [0, 0, 0]]] }
    ]);
    finish(s, "games/stonewatch/models/weapon.glb");
  }

  /* ================================================================ drone */
  function buildDrone() {
    const s = new F.Scene();
    mat(s, M);
    const p = [];
    /* upper carapace shell: lofted stone dome from brow to tail */
    const top = F.loft([
      [0, 0.1, -0.8],
      ringZ(0.26, 0.16, -0.68, 0.08, 7),
      ringZ(0.52, 0.3, -0.44, 0.08, 7),
      ringZ(0.74, 0.42, -0.1, 0.06, 7),
      ringZ(0.7, 0.38, 0.26, 0.08, 7),
      ringZ(0.48, 0.26, 0.52, 0.12, 7),
      ringZ(0.2, 0.12, 0.64, 0.16, 7),
      [0, 0.18, 0.68]
    ]);
    part(p, "stone", top);
    /* lower hull and jaw (dark stone) */
    const low = F.loft([
      [0, -0.14, -0.66],
      ringZ(0.28, 0.14, -0.5, -0.14, 7),
      ringZ(0.48, 0.22, -0.16, -0.2, 7),
      ringZ(0.5, 0.22, 0.16, -0.16, 7),
      ringZ(0.34, 0.14, 0.44, -0.12, 7),
      [0, -0.08, 0.54]
    ]);
    part(p, "stoneDark", low);
    /* carved brow mask, brow ridge and chin guard */
    part(p, "stoneDark", at(rot(bb(0.58, 0.32, 0.14, 0.05), -0.22, 0, 0), 0, 0.04, -0.69));
    part(p, "stone", at(rot(bb(0.7, 0.1, 0.2, 0.036), -0.34, 0, 0), 0, 0.21, -0.59));
    part(p, "stoneDark", at(rot(bb(0.44, 0.15, 0.18, 0.045), 0.18, 0, 0), 0, -0.17, -0.61));
    /* centre eye socket with an ember lens */
    part(p, "iron", at(latheZ([[0.22, -0.02], [0.23, 0.04], [0.185, 0.1], [0.1, 0.12]], 8), 0, 0.035, -0.75));
    part(p, "orange", at(lens(0.16), 0, 0.035, -0.785));
    part(p, "orange", at(lens(0.085), 0, 0.035, -0.82));
    /* glowing jaw vents under the eye */
    for (const vx of [-0.16, 0, 0.16]) part(p, "orange", at(bb(0.07, 0.05, 0.06, 0.012), vx, -0.15, -0.7));
    for (const sg of [-1, 1]) {
      /* angled side sensors */
      part(p, "iron", at(rot(latheZ([[0.1, -0.02], [0.105, 0.02], [0.08, 0.055], [0.05, 0.065]], 6), 0, sg * 0.45, 0), sg * 0.33, 0.075, -0.59));
      part(p, "orange", at(rot(lens(0.075), 0, sg * 0.45, 0), sg * 0.345, 0.075, -0.615));
      /* curved stone mandibles */
      part(p, "stone", F.loft([
        ringZ(0.1, 0.09, -0.4, -0.1, 6, sg * 0.42),
        ringZ(0.085, 0.075, -0.56, -0.16, 6, sg * 0.41),
        ringZ(0.055, 0.05, -0.74, -0.2, 6, sg * 0.31),
        ringZ(0.022, 0.022, -0.9, -0.17, 6, sg * 0.18),
        [sg * 0.1, -0.14, -0.95]
      ], { capStart: true, capEnd: true }));
      /* swept wing blades on armoured roots */
      part(p, "iron", at(rot(bb(0.16, 0.16, 0.46, 0.045), 0, sg * -0.15, 0), sg * 0.63, 0.06, 0.06));
      const wing1 = side([[0.18, 0.0], [0.02, 0.32], [-0.4, 0.38], [-0.54, 0.2], [-0.28, 0.04]], 0.07, 0.02);
      part(p, "stone", at(rot(wing1, 0, 0, sg * -0.3), sg * 0.48, 0.34, 0.2));
      const wing2 = side([[0.12, 0.0], [-0.02, 0.24], [-0.34, 0.26], [-0.38, 0.09], [-0.18, 0.0]], 0.05, 0.014);
      part(p, "stoneDark", at(rot(wing2, 0, 0, sg * -0.66), sg * 0.74, 0.12, 0.16));
      /* layered flank armour plates */
      part(p, "stoneDark", at(rot(bb(0.06, 0.22, 0.5, 0.03), 0, 0, sg * -0.2), sg * 0.66, -0.12, 0.06));
      part(p, "stone", at(rot(bb(0.08, 0.13, 0.3, 0.03), 0, 0, sg * -0.2), sg * 0.7, 0.02, -0.02));
      /* swept-back horns */
      part(p, "stoneDark", F.loft([
        ringZ(0.06, 0.06, 0.3, 0.36, 5, sg * 0.23),
        ringZ(0.05, 0.05, 0.48, 0.49, 5, sg * 0.28),
        ringZ(0.032, 0.032, 0.68, 0.64, 5, sg * 0.31),
        ringZ(0.012, 0.012, 0.84, 0.78, 5, sg * 0.31),
        [sg * 0.29, 0.88, 0.9]
      ], { capStart: true, capEnd: true }));
    }
    /* thruster pods: two flank pods and a taller centre engine */
    for (const tp of [[-0.34, -0.03, 0.44, 1], [0.34, -0.03, 0.44, 1], [0, 0.1, 0.55, 1.15]]) {
      const tx = tp[0], ty = tp[1], tz = tp[2], tr = tp[3];
      part(p, "iron", at(latheZ([[0.07 * tr, 0], [0.11 * tr, 0.03], [0.11 * tr, 0.2 * tr], [0.14 * tr, 0.23 * tr], [0.1 * tr, 0.26 * tr], [0.075 * tr, 0.26 * tr]], 7), tx, ty, tz));
      part(p, "orange", at(latheZ([[0, 0], [0.085 * tr, 0.004], [0.085 * tr, 0.012], [0, 0.016]], 7), tx, ty, tz + 0.22 * tr));
    }
    /* dorsal ridge fins and ember rune marks */
    part(p, "stoneDark", at(rot(side([[0.12, 0], [-0.2, 0], [-0.34, 0.3], [-0.06, 0.22]], 0.075, 0.016), 0, 0, 0), 0, 0.4, 0.04));
    part(p, "stoneDark", at(rot(side([[0.08, 0], [-0.16, 0], [-0.26, 0.22], [-0.06, 0.16]], 0.06, 0.014), 0, 0, 0), 0, 0.34, 0.34));
    part(p, "orange", at(bb(0.05, 0.03, 0.26, 0.012), 0, 0.43, 0.1));
    part(p, "orange", at(bb(0.2, 0.03, 0.05, 0.01), 0, 0.42, 0.24));
    for (const sg of [-1, 1]) part(p, "orange", at(rot(bb(0.05, 0.03, 0.18, 0.01), 0, sg * 0.7, 0), sg * 0.16, 0.41, 0.14));
    s.add({ name: "body", parts: p });

    /* orbital ring: glowing torus, rune nodes and four blade shards */
    const rp = [];
    part(rp, "orange", F.torus(0.98, 0.03, 4, 20));
    for (let k = 0; k < 4; k++) {
      const a = k / 4 * TAU + 0.4;
      part(rp, "orange", at(rot(bb(0.1, 0.06, 0.18, 0.018), 0, -a, 0), Math.cos(a) * 0.98, 0, Math.sin(a) * 0.98));
    }
    for (let k = 0; k < 4; k++) {
      const a = k / 4 * TAU + 1.18;
      part(rp, "iron", at(rot(side([[0.05, 0], [-0.06, 0.13], [-0.2, 0.02], [-0.08, -0.05]], 0.035), 0, -a + Math.PI / 2, 0), Math.cos(a) * 0.98, 0.02, Math.sin(a) * 0.98));
    }
    s.add({ name: "ring", parts: rp, rotation: [0.2, 0, 0.09] });

    s.action("Idle", [
      { node: "body", path: "translation", keys: [[0, [0, 0, 0]], [0.5, [0, 0.055, 0]], [1, [0, 0.02, 0]], [1.5, [0, -0.035, 0]], [2, [0, 0, 0]]] },
      { node: "body", path: "rotation", keys: [[0, [0.015, 0, 0]], [1, [-0.03, 0.03, 0.02]], [2, [0.015, 0, 0]]] },
      { node: "ring", path: "rotation", keys: spin(1, 2, 1, [0.2, 0, 0.09]) }
    ]);
    s.action("Attack", [
      { node: "body", path: "translation", keys: [[0, [0, 0, 0]], [0.24, [0, 0.12, 0.16]], [0.34, [0, 0.14, 0.2]], [0.5, [0, -0.06, -0.3]], [0.68, [0, 0.02, -0.08]], [0.9, [0, 0, 0]]] },
      { node: "body", path: "rotation", keys: [[0, [0, 0, 0]], [0.24, [-0.22, 0, 0]], [0.34, [-0.26, 0, 0.06]], [0.5, [0.24, 0, -0.05]], [0.7, [-0.05, 0, 0]], [0.9, [0, 0, 0]]] },
      { node: "ring", path: "rotation", keys: [[0, [0.2, 0, 0.09]], [0.24, [0.32, 1.3, 0.09]], [0.5, [0.1, 4.4, 0.09]], [0.9, [0.2, 2 * TAU, 0.09]]] }
    ]);
    finish(s, "games/stonewatch/models/drone.glb");
  }

  /* ================================================================ brute (hero) */
  function buildBruteHero() {
    const s = new F.Scene();
    mat(s, M);
    const bx = (list, mm, w, h, d, amt, x, y, z, rx, ry, rz) => {
      const m = bb(w, h, d, amt || 0);
      if (rx || ry || rz) rot(m, rx || 0, ry || 0, rz || 0);
      at(m, x || 0, y || 0, z || 0);
      part(list, mm, m);
      return m;
    };
    const spike = (list, mm, r, h, x, y, z, rx, ry, rz) => {
      const m = F.lathe([[0, 0], [r, 0.06 * h], [r * 0.66, 0.45 * h], [r * 0.22, 0.85 * h], [0, h]], 5);
      if (rx || ry || rz) rot(m, rx || 0, ry || 0, rz || 0);
      at(m, x || 0, y || 0, z || 0);
      part(list, mm, m);
    };
    /* ---- legs: one hip-pivoted node each ---- */
    for (const sg of [-1, 1]) {
      const lp = [];
      part(lp, "stoneDark", F.loft([
        ringY(0.42, 0.46, 0, 0, 0, 6), ringY(0.47, 0.5, -0.3, 0, 0.02, 6),
        ringY(0.39, 0.42, -0.66, 0, 0.02, 6), ringY(0.35, 0.38, -0.9, 0, 0.02, 6)
      ], { capStart: true, capEnd: true }));
      bx(lp, "stone", 0.6, 0.36, 0.3, 0.08, 0, -0.86, 0.3, -0.12, 0, 0);
      part(lp, "iron", F.loft([
        ringY(0.33, 0.36, -0.9, 0, 0.02, 6), ringY(0.41, 0.45, -1.16, 0, 0.04, 6),
        ringY(0.48, 0.52, -1.56, 0, 0.03, 6), ringY(0.46, 0.5, -1.76, 0, 0.02, 6)
      ], { capStart: true, capEnd: true }));
      bx(lp, "stone", 0.42, 0.52, 0.16, 0.05, 0, -1.3, 0.46, -0.06, 0, 0);
      bx(lp, "iron", 0.86, 0.3, 1.08, 0.08, 0, -1.88, 0.2);
      bx(lp, "stone", 0.66, 0.2, 0.3, 0.05, 0, -1.94, 0.76);
      bx(lp, "stone", 0.32, 0.5, 0.5, 0.07, sg * 0.12, -0.12, 0.1, 0, 0, sg * -0.14);
      s.add({ name: sg < 0 ? "legL" : "legR", parts: lp, position: [sg * 0.84, 2.06, 0] });
    }

    /* ---- torso: pivot at waist ---- */
    const tp = [];
    part(tp, "iron", F.loft([
      ringY(0.76, 0.54, 0, 0, 0, 7), ringY(0.96, 0.62, 0.28, 0, 0.02, 7),
      ringY(1.18, 0.68, 0.66, 0, 0.02, 7), ringY(1.3, 0.62, 1.0, 0, 0.0, 7),
      ringY(0.94, 0.48, 1.26, 0, -0.02, 7), ringY(0.54, 0.36, 1.38, 0, 0.0, 7)
    ], { capStart: true, capEnd: true }));
    bx(tp, "stone", 0.6, 0.5, 0.24, 0.09, -0.46, 0.98, 0.6, 0, 0.18, 0.02);
    bx(tp, "stone", 0.6, 0.5, 0.24, 0.09, 0.46, 0.98, 0.6, 0, -0.18, -0.02);
    bx(tp, "stoneDark", 1.0, 0.36, 0.2, 0.07, 0, 0.4, 0.56);
    bx(tp, "stone", 0.34, 0.2, 0.26, 0.06, 0, 1.28, 0.56, -0.3, 0, 0);
    bx(tp, "stone", 0.34, 0.2, 0.26, 0.06, 0, 0.52, 0.6, 0.3, 0, 0);
    bx(tp, "stone", 0.22, 0.72, 0.28, 0.07, -0.38, 0.88, 0.58, 0, 0.5, 0.1);
    bx(tp, "stone", 0.22, 0.72, 0.28, 0.07, 0.38, 0.88, 0.58, 0, -0.5, -0.1);
    part(tp, "stoneDark", at(F.lathe([[0.5, 0], [0.62, 0.06], [0.6, 0.18], [0.44, 0.24], [0, 0.26]], 8, { capStart: false, capEnd: false }), 0, 1.36, 0.04));
    /* belt, buckle and tassets */
    bx(tp, "iron", 1.78, 0.2, 0.88, 0.08, 0, 0.08, 0);
    bx(tp, "stone", 0.46, 0.32, 0.18, 0.07, 0, 0.08, 0.5);
    bx(tp, "orange", 0.14, 0.14, 0.06, 0.02, 0, 0.08, 0.58);
    for (const sg of [-1, 1]) bx(tp, "stoneDark", 0.52, 0.52, 0.16, 0.06, sg * 0.72, -0.16, 0.36, 0, sg * 0.35, 0);
    /* back armour and jagged spine crystals */
    bx(tp, "stoneDark", 1.3, 0.86, 0.24, 0.08, 0, 0.9, -0.5);
    spike(tp, "stone", 0.2, 0.86, 0, 1.32, -0.56, -0.55, 0, 0);
    spike(tp, "stone", 0.15, 0.66, -0.44, 1.08, -0.58, -0.8, 0, -0.35);
    spike(tp, "stone", 0.15, 0.66, 0.44, 1.08, -0.58, -0.8, 0, 0.35);
    /* glowing rune cracks */
    bx(tp, "orange", 0.08, 0.26, 0.04, 0.015, -0.18, 0.42, 0.68, 0, 0, 0.3);
    bx(tp, "orange", 0.08, 0.3, 0.04, 0.015, 0.2, 0.44, 0.68, 0, 0, -0.26);
    s.add({ name: "torso", parts: tp, position: [0, 1.94, 0] });

    /* ---- core (child of torso): exposed ember heart in an iron cage ---- */
    const cp = [];
    part(cp, "coreGlow", latheZ([[0, -0.22], [0.18, -0.14], [0.3, 0.02], [0.26, 0.2], [0.12, 0.32], [0, 0.36]], 7));
    part(cp, "iron", at(F.torus(0.36, 0.06, 4, 10), 0, 0, 0.06));
    for (let a = 0; a < 4; a++) {
      const ang = a / 4 * TAU + 0.78;
      bx(cp, "iron", 0.12, 0.5, 0.16, 0, Math.cos(ang) * 0.32, Math.sin(ang) * 0.32, 0.14, 0, 0, -ang + Math.PI / 2);
    }
    s.add({ name: "core", parts: cp, parent: "torso", position: [0, 0.9, 0.6] });

    /* ---- head (child of torso) ---- */
    const hp = [];
    part(hp, "iron", at(F.lathe([[0.3, 0], [0.3, 0.24]], 7), 0, 0.02, 0));
    part(hp, "stone", F.loft([
      ringY(0.4, 0.4, 0.16, 0, 0.02, 7), ringY(0.52, 0.5, 0.36, 0, 0.02, 7),
      ringY(0.46, 0.46, 0.58, 0, 0.02, 7), ringY(0.28, 0.28, 0.74, 0, 0.02, 7), [0, 0.82, 0.02]
    ], { capStart: true, capEnd: false }));
    bx(hp, "stone", 0.92, 0.18, 0.26, 0.06, 0, 0.48, 0.36, 0.14, 0, 0);
    bx(hp, "stoneDark", 0.62, 0.26, 0.36, 0.07, 0, 0.12, 0.34);
    bx(hp, "polymer", 0.74, 0.16, 0.14, 0, 0, 0.4, 0.4);
    part(hp, "orange", at(lens(0.085), -0.23, 0.4, 0.47));
    part(hp, "orange", at(lens(0.085), 0.23, 0.4, 0.47));
    for (const sg of [-1, 1]) {
      const horn = F.loft([
        ringY(0.16, 0.16, 0.5, sg * 0.42, 0.06, 5), ringY(0.145, 0.145, 0.72, sg * 0.58, 0.14, 5),
        ringY(0.11, 0.11, 0.94, sg * 0.72, 0.24, 5), ringY(0.06, 0.06, 1.14, sg * 0.82, 0.34, 5), [sg * 0.86, 0.46, 1.26]
      ], { capStart: true, capEnd: true });
      if (sg < 0) F.transform(horn, { s: [1, 0.62, 0.78] });
      part(hp, "stone", horn);
    }
    spike(hp, "stone", 0.12, 0.42, 0, 0.78, 0.0, 0, 0, 0);
    spike(hp, "stone", 0.1, 0.34, -0.26, 0.76, 0.04, 0, 0, 0.26);
    spike(hp, "stone", 0.1, 0.34, 0.26, 0.76, 0.04, 0, 0, -0.26);
    s.add({ name: "head", parts: hp, parent: "torso", position: [0, 1.44, 0.18] });

    /* ---- arms (children of torso), right one carries a stone maul ---- */
    for (const sg of [-1, 1]) {
      const ap = [], name = sg < 0 ? "armL" : "armR";
      bx(ap, "stone", 0.94, 0.38, 1.04, 0.11, sg * 0.24, 0.26, 0, 0, 0, sg * 0.16);
      bx(ap, "stoneDark", 0.74, 0.3, 0.8, 0.09, sg * 0.34, 0.54, 0, 0, 0, sg * 0.22);
      spike(ap, "stone", 0.18, 0.62, sg * 0.52, 0.56, -0.06, 0, 0, sg * -0.5);
      bx(ap, "orange", 0.26, 0.06, 0.06, 0.015, sg * 0.28, 0.36, 0.5, 0, 0, 0);
      part(ap, "iron", F.loft([
        ringY(0.28, 0.3, -0.2, sg * 0.3, 0, 6), ringY(0.27, 0.29, -0.48, sg * 0.32, 0, 6), ringY(0.25, 0.27, -0.82, sg * 0.34, 0, 6)
      ], { capStart: true, capEnd: true }));
      part(ap, "stoneDark", at(F.torus(0.27, 0.08, 4, 9), sg * 0.34, -0.84, 0));
      part(ap, "iron", F.loft([
        ringY(0.26, 0.28, -0.88, sg * 0.34, 0, 6), ringY(0.36, 0.38, -1.14, sg * 0.35, 0.02, 6), ringY(0.4, 0.42, -1.46, sg * 0.35, 0.02, 6)
      ], { capStart: true, capEnd: true }));
      bx(ap, "stone", 0.36, 0.54, 0.46, 0.08, sg * 0.36, -1.18, 0.14, 0.05, 0, sg * 0.04);
      bx(ap, "orange", 0.2, 0.07, 0.05, 0.015, sg * 0.36, -1.12, 0.39, 0, 0, 0);
      bx(ap, "iron", 0.66, 0.5, 0.68, 0.12, sg * 0.35, -1.66, 0.08);
      bx(ap, "stone", 0.6, 0.2, 0.2, 0.05, sg * 0.35, -1.7, 0.42);
      if (sg > 0) {
        part(ap, "iron", at(F.lathe([[0.075, 0], [0.075, 1.3]], 6), sg * 0.35, -2.3, 0.34));
        bx(ap, "stone", 0.52, 0.7, 1.0, 0.11, sg * 0.35, -2.34, 0.34);
        bx(ap, "stoneDark", 0.36, 0.8, 0.28, 0.07, sg * 0.35, -2.34, 0.86);
        bx(ap, "stoneDark", 0.36, 0.8, 0.28, 0.07, sg * 0.35, -2.34, -0.18);
        bx(ap, "orange", 0.2, 0.1, 0.5, 0.02, sg * 0.61, -2.34, 0.34);
      }
      s.add({ name, parts: ap, parent: "torso", position: [sg * 1.14, 1.08, 0.04] });
    }

    s.action("Idle", [
      { node: "torso", path: "translation", keys: [[0, [0, 0, 0]], [1.3, [0, 0.06, 0.012]], [2.6, [0, 0, 0]]] },
      { node: "torso", path: "rotation", keys: [[0, [0, 0, 0]], [1.3, [0.03, 0, 0.022]], [2.6, [0, 0, 0]]] },
      { node: "armL", path: "rotation", keys: [[0, [0, 0, 0]], [1.3, [0.06, 0, 0.04]], [2.6, [0, 0, 0]]] },
      { node: "armR", path: "rotation", keys: [[0, [0, 0, 0]], [1.3, [-0.05, 0, -0.035]], [2.6, [0, 0, 0]]] },
      { node: "head", path: "rotation", keys: [[0, [0, 0, 0]], [0.9, [-0.04, 0.1, 0]], [1.9, [0.02, -0.08, 0]], [2.6, [0, 0, 0]]] },
      { node: "core", path: "rotation", keys: spin(1, 4, 1) }
    ]);
    s.action("Walk", [
      { node: "torso", path: "translation", keys: [[0, [0, -0.07, 0]], [0.3, [0, 0.05, 0]], [0.6, [0, -0.07, 0]], [0.9, [0, 0.05, 0]], [1.2, [0, -0.07, 0]]] },
      { node: "torso", path: "rotation", keys: [[0, [0.05, 0.07, -0.07]], [0.6, [0.05, -0.07, 0.07]], [1.2, [0.05, 0.07, -0.07]]] },
      { node: "legL", path: "rotation", keys: [[0, [0, 0, 0]], [0.3, [-0.42, 0, 0]], [0.6, [0, 0, 0]], [0.9, [0.42, 0, 0]], [1.2, [0, 0, 0]]] },
      { node: "legR", path: "rotation", keys: [[0, [0, 0, 0]], [0.3, [0.42, 0, 0]], [0.6, [0, 0, 0]], [0.9, [-0.42, 0, 0]], [1.2, [0, 0, 0]]] },
      { node: "armL", path: "rotation", keys: [[0, [0.42, 0, 0]], [0.6, [-0.42, 0, 0]], [1.2, [0.42, 0, 0]]] },
      { node: "armR", path: "rotation", keys: [[0, [-0.26, 0, 0]], [0.6, [0.16, 0, 0]], [1.2, [-0.26, 0, 0]]] },
      { node: "head", path: "rotation", keys: [[0, [0, -0.05, 0.03]], [0.6, [0, 0.05, -0.03]], [1.2, [0, -0.05, 0.03]]] },
      { node: "core", path: "rotation", keys: spin(1, 1.2, 1) }
    ]);
    s.action("Slam", [
      { node: "torso", path: "rotation", keys: [[0, [0, 0, 0]], [0.32, [-0.28, 0.12, 0]], [0.4, [-0.32, 0.12, 0]], [0.56, [0.42, -0.06, 0]], [0.68, [0.34, -0.04, 0]], [0.88, [0.12, 0, 0]], [1.15, [0, 0, 0]]] },
      { node: "torso", path: "translation", keys: [[0, [0, 0, 0]], [0.32, [0, 0.12, -0.12]], [0.4, [0, 0.14, -0.14]], [0.56, [0, -0.24, 0.2]], [0.7, [0, -0.14, 0.12]], [0.9, [0, 0.02, 0]], [1.15, [0, 0, 0]]] },
      { node: "armL", path: "rotation", keys: [[0, [0, 0, 0]], [0.32, [-2.15, 0.12, 0.28]], [0.4, [-2.3, 0.12, 0.32]], [0.56, [-0.5, 0, -0.04]], [0.68, [-0.4, 0, -0.02]], [0.9, [-0.08, 0, 0]], [1.15, [0, 0, 0]]] },
      { node: "armR", path: "rotation", keys: [[0, [0, 0, 0]], [0.32, [-2.15, -0.12, -0.28]], [0.4, [-2.3, -0.12, -0.32]], [0.56, [-0.5, 0, 0.04]], [0.68, [-0.4, 0, 0.02]], [0.9, [-0.08, 0, 0]], [1.15, [0, 0, 0]]] },
      { node: "legL", path: "rotation", keys: [[0, [0, 0, 0]], [0.32, [0, 0, 0]], [0.56, [-0.36, 0, 0]], [0.9, [-0.1, 0, 0]], [1.15, [0, 0, 0]]] },
      { node: "legR", path: "rotation", keys: [[0, [0, 0, 0]], [0.32, [0.16, 0, 0]], [0.56, [0.3, 0, 0]], [0.9, [0.08, 0, 0]], [1.15, [0, 0, 0]]] },
      { node: "head", path: "rotation", keys: [[0, [0, 0, 0]], [0.32, [-0.2, 0, 0]], [0.56, [0.24, 0, 0]], [0.86, [0.05, 0, 0]], [1.15, [0, 0, 0]]] },
      { node: "core", path: "rotation", keys: spin(2, 1.15, 1) }
    ]);
    finish(s, "games/stonewatch/models/brute.glb");
  }

  /* ================================================================ pillar */
  function buildPillar() {
    const s = new F.Scene();
    mat(s, M);
    const p = [];
    /* ten-sided shaft with stepped base, entasis and a lotus capital */
    const shaft = F.lathe([
      [0, 0], [1.5, 0], [1.54, 0.2], [1.36, 0.44], [1.14, 0.62], [1.0, 0.86],
      [0.96, 1.1], [0.9, 2.2], [0.94, 3.3], [0.9, 4.4], [0.98, 5.78], [1.04, 6.2],
      [1.26, 6.56], [1.54, 6.86], [1.5, 7.1], [1.2, 7.2], [1.2, 7.9], [0, 7.9]
    ], 10, { capStart: false, capEnd: false });
    F.transform(shaft, { r: [0, Math.PI / 10, 0] });
    part(p, "stone", shaft);
    /* base slabs, corner ribs and capital brackets */
    for (let k = 0; k < 4; k++) {
      const a = k * Math.PI / 2 + Math.PI / 4;
      const sx = Math.sin(a), cz = Math.cos(a);
      part(p, "stoneDark", at(rot(bb(1.18, 0.3, 0.3), 0, a, 0), sx * 1.28, 0.16, cz * 1.28));
      part(p, "stoneDark", at(rot(bb(0.86, 1.7, 0.14), 0, a, 0), sx * 0.98, 3.2, cz * 0.98));
      part(p, "stone", at(rot(bb(0.7, 0.42, 0.34), 0, a, 0), sx * 1.34, 6.92, cz * 1.34));
      part(p, "stoneDark", at(rot(bb(0.3, 0.62, 0.12), 0, a, 0), sx * 1.12, 7.55, cz * 1.12));
    }
    for (let k = 0; k < 4; k++) {
      const a = k * Math.PI / 2;
      part(p, "stoneDark", at(rot(bb(0.3, 2.9, 0.12), 0, a, 0), Math.sin(a) * 0.98, 3.0, Math.cos(a) * 0.98));
    }
    /* cap + carved bands */
    part(p, "stone", at(lathe([[0, 0], [0.56, 0.04], [0.48, 0.3], [0.26, 0.42], [0, 0.46]], 6), 0, 7.88, 0));
    part(p, "stoneDark", at(F.torus(0.97, 0.085, 4, 10), 0, 1.2, 0));
    part(p, "stoneDark", at(F.torus(0.94, 0.075, 4, 10), 0, 6.3, 0));
    s.add({ name: "pillar", parts: p });
    /* glowing rune inlays on four sides */
    const rp = [];
    for (let k = 0; k < 4; k++) {
      const a = k * Math.PI / 2;
      const sx = Math.sin(a), cz = Math.cos(a);
      rp.push({ mesh: at(rot(bb(0.18, 0.9, 0.08), 0, a, 0), sx * 1.02, 5.3, cz * 1.02), material: "cyan" });
      rp.push({ mesh: at(rot(rot(bb(0.3, 0.3, 0.08), 0, a, 0), 0, 0, Math.PI / 4), sx * 1.02, 5.95, cz * 1.02), material: "cyan" });
      rp.push({ mesh: at(rot(bb(0.5, 0.1, 0.08), 0, a, 0), sx * 1.05, 4.86, cz * 1.05), material: "cyan" });
    }
    s.add({ name: "rune", parts: rp });
    /* No clip: the game keeps pillar runes static. */
    finish(s, "games/stonewatch/models/pillar.glb");
  }

  /* ================================================================ brazier */
  function buildBrazier() {
    const s = new F.Scene();
    mat(s, M);
    const p = [];
    /* three clawed legs, ring brace and a broad stone bowl */
    for (let k = 0; k < 3; k++) {
      const a = k / 3 * TAU + 0.3;
      const sx = Math.sin(a), cz = Math.cos(a);
      const leg = F.loft([
        ringZ(0.09, 0.09, 0, 0, 5, 0), ringZ(0.12, 0.12, 0.55, 0, 5, 0), ringZ(0.08, 0.08, 1.08, 0, 5, 0)
      ], { capStart: true, capEnd: true });
      rot(leg, 0.34, -a, 0);
      part(p, "stoneDark", at(leg, sx * 0.66, 0.02, cz * 0.66));
      part(p, "stoneDark", at(rot(bb(0.28, 0.13, 0.38, 0.03), 0, a, 0), sx * 0.82, 0.065, cz * 0.82));
      part(p, "stone", at(rot(bb(0.15, 0.24, 0.15, 0.02), 0, a + 0.6, 0), sx * 0.42, 1.62, cz * 0.42));
    }
    part(p, "stoneDark", at(F.torus(0.38, 0.042, 4, 8), 0, 0.76, 0));
    const bowl = F.lathe([
      [0, 1.42], [0.2, 1.42], [0.44, 1.56], [0.66, 1.8], [0.75, 1.98], [0.66, 1.98], [0.36, 1.72], [0, 1.66]
    ], 8, { capStart: false, capEnd: false });
    part(p, "stoneDark", bowl);
    part(p, "stone", at(F.torus(0.73, 0.045, 4, 10), 0, 1.92, 0));
    part(p, "stone", at(F.torus(0.42, 0.04, 4, 8), 0, 1.6, 0));
    s.add({ name: "brazier", parts: p });

    /* layered flame and ember bed (animated node) */
    const fp = [];
    const flameOuter = F.loft([
      ringY(0.36, 0.36, 0, 0, 0, 7), ringY(0.32, 0.32, 0.26, 0.04, 0.02, 7),
      ringY(0.2, 0.21, 0.56, 0.12, 0.04, 7), ringY(0.09, 0.1, 0.84, 0.26, 0.06, 7), [0.32, 1.14, 0.1]
    ], { capStart: true, capEnd: false });
    part(fp, "flame", at(flameOuter, 0, 1.94, 0));
    const flameCore = F.loft([
      ringY(0.21, 0.21, 0, 0, 0, 6), ringY(0.18, 0.18, 0.18, 0.03, 0.02, 6),
      ringY(0.1, 0.1, 0.42, 0.1, 0.04, 6), [0.15, 0.66, 0.06]
    ], { capStart: true, capEnd: false });
    part(fp, "flameHot", at(flameCore, 0, 1.96, 0));
    for (const sgn of [-1, 1]) {
      const tongue = F.loft([
        ringY(0.13, 0.11, 0, 0, 0, 6), ringY(0.085, 0.075, 0.22, sgn * 0.07, 0.02, 6), [sgn * 0.2, 0.52, 0.09]
      ], { capStart: true, capEnd: false });
      part(fp, "flame", at(tongue, sgn * 0.17, 1.96, 0.02));
    }
    part(fp, "flame", at(lathe([[0, 0], [0.5, 0.02], [0.42, 0.14], [0, 0.2]], 7), 0, 1.8, 0));
    s.add({ name: "flame", parts: fp, position: [0, 0, 0] });
    s.action("Idle", [
      { node: "flame", path: "scale", keys: [[0, [1, 1, 1]], [0.3, [0.94, 1.12, 0.94]], [0.6, [1.04, 0.93, 1.04]], [0.9, [0.97, 1.07, 0.97]], [1.2, [1, 1, 1]]] },
      { node: "flame", path: "rotation", keys: [[0, [0, 0, -0.05]], [0.4, [0.04, 0.4, 0.07]], [0.8, [-0.03, 0.85, -0.06]], [1.2, [0, 0, -0.05]]] }
    ]);
    finish(s, "games/stonewatch/models/brazier.glb");
  }

  /* ================================================================ core */
  function buildCore() {
    const s = new F.Scene();
    mat(s, M);
    /* pedestal: stepped octagonal dais with rune fins and a crystal cradle */
    const pp = [];
    const ped = F.lathe([
      [0, 0], [2.72, 0], [2.82, 0.22], [2.64, 0.46], [2.34, 0.56], [2.12, 0.8],
      [1.72, 0.94], [1.28, 1.04], [1.06, 1.3], [0.92, 1.44], [0.62, 1.52], [0, 1.54]
    ], 8, { capStart: false, capEnd: false });
    part(pp, "stone", ped);
    part(pp, "stoneDark", at(F.torus(2.52, 0.075, 5, 14), 0, 0.48, 0));
    part(pp, "stoneDark", at(F.torus(1.34, 0.095, 5, 12), 0, 1.0, 0));
    part(pp, "brass", at(F.torus(0.84, 0.11, 5, 10), 0, 1.42, 0));
    for (let k = 0; k < 6; k++) {
      const a = k / 6 * TAU + 0.2;
      const fin = side([[0.44, 0], [0.32, 0.76], [-0.14, 1.06], [-0.4, 0.52], [-0.46, 0]], 0.22, 0.04);
      F.transform(fin, { r: [0, a + Math.PI / 2, 0] });
      part(pp, "stoneLight", at(fin, Math.sin(a) * 1.66, 0.52, Math.cos(a) * 1.66));
      part(pp, "brass", at(rot(bb(0.18, 0.26, 0.18, 0.03), 0, a, 0), Math.sin(a) * 2.26, 0.3, Math.cos(a) * 2.26));
      part(pp, "cyan", at(rot(bb(0.1, 0.56, 0.08), 0, a, 0), Math.sin(a) * 1.82, 0.8, Math.cos(a) * 1.82));
    }
    remap(pp, { stoneLight: "stone" });
    s.add({ name: "pedestal", parts: pp });

    /* floating crystal cluster with a glowing heart */
    const cp = [];
    const main = F.lathe([[0, -1.14], [0.3, -0.6], [0.52, 0.0], [0.46, 0.48], [0.22, 0.92], [0, 1.3]], 6);
    part(cp, "crystal", main);
    const shard = F.lathe([[0, -0.58], [0.22, -0.24], [0.27, 0.04], [0.18, 0.38], [0, 0.64]], 5);
    for (const sh of [[0.5, 0.12, 0.24, 0.4, 0.26, 1.0], [-0.44, -0.06, 0.32, -0.32, -0.28, 0.86], [0.08, 0.16, -0.48, 0.3, -0.4, 0.92], [-0.24, -0.24, -0.38, -0.46, 0.14, 0.8], [0.2, -0.5, 0.34, 0.5, 0.5, 0.66], [-0.3, 0.46, 0.1, -0.34, 0.2, 0.6]]) {
      const m = F.clone(shard);
      F.transform(m, { s: [sh[5], sh[5] * 1.05, sh[5]] });
      part(cp, "crystal", at(rot(m, sh[3], 0, sh[4]), sh[0], sh[1], sh[2]));
    }
    part(cp, "halo", at(F.uvSphere(0.36, 7, 5), 0, 0.05, 0));
    s.add({ name: "crystal", parts: cp, position: [0, 2.95, 0] });

    /* halo rings with rune runners and a ring of orbiting shards */
    const makeHalo = (R, r, withRunners) => {
      const parts = [{ mesh: F.torus(R, r, 5, 14), material: "halo" }];
      if (withRunners) for (let k = 0; k < 4; k++) {
        const a = k / 4 * TAU + 0.4;
        parts.push({ mesh: at(rot(bb(0.14, 0.11, 0.26, 0.02), 0, -a, 0), Math.cos(a) * R, 0, Math.sin(a) * R), material: "halo" });
      }
      if (!withRunners) for (let k = 0; k < 3; k++) {
        const a = k / 3 * TAU + 0.2;
        parts.push({ mesh: at(rot(F.lathe([[0, -0.16], [0.08, -0.04], [0.09, 0.04], [0, 0.16]], 5), 0, 0, 0), Math.cos(a) * R, 0, Math.sin(a) * R), material: "halo" });
      }
      return parts;
    };
    s.add({ name: "haloA", parts: makeHalo(1.82, 0.05, true), position: [0, 2.95, 0], rotation: [Math.PI / 2, 0, 0] });
    s.add({ name: "haloB", parts: makeHalo(1.42, 0.04, false), position: [0, 2.95, 0] });
    const sp = [];
    for (let k = 0; k < 4; k++) {
      const a = k / 4 * TAU + 0.4;
      const m = F.lathe([[0, -0.32], [0.1, -0.12], [0.13, 0.03], [0.08, 0.2], [0, 0.36]], 5);
      part(sp, "crystal", at(rot(m, 0.3, 0, 0.4), Math.cos(a) * 2.38, 0, Math.sin(a) * 2.38));
    }
    s.add({ name: "shards", parts: sp, position: [0, 2.95, 0] });

    s.action("Idle", [
      { node: "crystal", path: "translation", keys: [[0, [0, 2.95, 0]], [1, [0, 3.08, 0]], [2, [0, 2.9, 0]], [3, [0, 3.02, 0]], [4, [0, 2.95, 0]]] },
      { node: "crystal", path: "rotation", keys: spin(1, 4, 1) },
      { node: "haloA", path: "rotation", keys: spin(1, 4, 2, [Math.PI / 2, 0, 0]) },
      { node: "haloB", path: "rotation", keys: spin(-2, 4, 1, [1.1, 0.4, 0]) },
      { node: "shards", path: "rotation", keys: spin(-1, 8, 1) }
    ]);
    finish(s, "games/stonewatch/models/core.glb");
  }

  /* ================================================================ statue */
  function buildStatue() {
    const s = new F.Scene();
    mat(s, M);
    /* faces +Z, origin at the plinth base */
    const p = [];
    /* stepped plinth with a carved band */
    part(p, "stone", F.lathe([
      [0, 0], [1.04, 0], [1.08, 0.16], [0.92, 0.3], [0.82, 0.4], [0.8, 0.92], [0.9, 1.04], [0, 1.04]
    ], 8, { capStart: false, capEnd: false }));
    part(p, "stoneDark", at(F.torus(0.86, 0.055, 4, 10), 0, 0.44, 0));
    /* hooded robe body */
    part(p, "stone", F.lathe([
      [0, 1.04], [0.8, 1.04], [0.74, 1.46], [0.66, 1.9], [0.56, 2.42], [0.54, 2.92], [0.66, 3.2], [0.52, 3.34], [0, 3.4]
    ], 8, { capStart: false, capEnd: false }));
    /* layered mantle and deep hood */
    part(p, "stoneDark", F.loft([
      ringY(0.66, 0.5, 3.12, 0, 0.02, 7), ringY(0.58, 0.46, 3.34, 0, 0.04, 7),
      ringY(0.44, 0.42, 3.52, 0, 0.08, 7), ringY(0.33, 0.36, 3.74, 0, 0.14, 7),
      ringY(0.2, 0.24, 3.94, 0, 0.14, 7), ringY(0.06, 0.08, 4.04, 0, 0.1, 7), [0, 0.06, 4.08]
    ], { capStart: true, capEnd: true }));
    part(p, "polymer", at(lens(0.2), 0, 3.74, 0.38));
    /* shoulder stones and cloak panel behind */
    for (const sg of [-1, 1]) part(p, "stoneDark", at(rot(bb(0.44, 0.26, 0.54, 0.08), 0, 0, sg * 0.28), sg * 0.58, 3.18, 0.04));
    part(p, "stoneDark", at(rot(bb(1.18, 2.1, 0.18, 0.06), 0.1, 0, 0), 0, 2.0, -0.62));
    /* arms folded onto a planted greatsword */
    for (const sg of [-1, 1]) {
      part(p, "stone", at(rot(bb(0.28, 0.66, 0.32, 0.06), -0.42, 0, sg * -0.14), sg * 0.56, 2.98, 0.2));
      part(p, "stoneDark", at(rot(bb(0.24, 0.56, 0.28, 0.06), 0.95, 0, sg * -0.62), sg * 0.26, 3.02, 0.46));
      part(p, "stone", at(bb(0.24, 0.24, 0.26, 0.06), sg * 0.1, 3.16, 0.56));
    }
    part(p, "stoneLight", F.loft([
      ringY(0.14, 0.04, 2.78, 0, 0.58, 4), ringY(0.13, 0.035, 2.2, 0, 0.58, 4),
      ringY(0.11, 0.03, 1.6, 0, 0.58, 4), [0, 1.12, 0.58]
    ], { capStart: true, capEnd: false }));
    part(p, "stoneDark", at(bb(0.68, 0.15, 0.2, 0.045), 0, 2.84, 0.58));
    part(p, "stoneDark", at(F.lathe([[0.06, 0], [0.06, 0.34]], 6), 0, 2.9, 0.58));
    part(p, "stone", at(F.lathe([[0, 0], [0.11, 0.04], [0.1, 0.12], [0, 0.16]], 6), 0, 3.24, 0.58));
    remap(p, { stoneLight: "stone" });
    s.add({ name: "statue", parts: p });

    /* glowing eyes, blade rune and plinth sigil (instanced as one node) */
    const rp = [];
    for (const sg of [-1, 1]) rp.push({ mesh: at(bb(0.09, 0.045, 0.05, 0.01), sg * 0.09, 3.75, 0.44), material: "cyan" });
    rp.push({ mesh: at(bb(0.035, 1.0, 0.03, 0.008), 0, 2.0, 0.62), material: "cyan" });
    rp.push({ mesh: at(rot(bb(0.3, 0.3, 0.05, 0.01), 0, 0, Math.PI / 4), 0, 0.68, 0.9), material: "cyan" });
    rp.push({ mesh: at(bb(0.44, 0.07, 0.05, 0.01), 0, 0.52, 0.92), material: "cyan" });
    s.add({ name: "rune", parts: rp });
    finish(s, "games/stonewatch/models/statue.glb");
  }

  /* ================================================================ pickups */
  function buildHeal() {
    const s = new F.Scene();
    mat(s, M);
    const p = [];
    part(p, "heal", F.lathe([[0, -0.44], [0.2, -0.2], [0.3, 0.0], [0.24, 0.22], [0.12, 0.34], [0, 0.42]], 6));
    for (const sh of [[0.2, -0.06, 0.08, 0.26, 0.28], [-0.18, -0.1, -0.1, -0.3, -0.2]]) {
      const m = F.lathe([[0, -0.24], [0.1, -0.08], [0.12, 0.06], [0.07, 0.2], [0, 0.3]], 5);
      part(p, "heal", at(F.transform(m, { r: [sh[3], 0, sh[4]] }), sh[0], sh[1], sh[2]));
    }
    part(p, "brass", at(F.torus(0.3, 0.03, 4, 6), 0, -0.14, 0));
    remap(p, { brass: "heal" });
    s.add({ name: "heal", parts: p });
    s.action("Idle", [{ node: "heal", path: "rotation", keys: spin(1, 2.4, 1) }]);
    finish(s, "games/stonewatch/models/heal.glb");
  }
  function buildRapid() {
    const s = new F.Scene();
    mat(s, M);
    const p = [];
    const shard = F.lathe([[0, -0.5], [0.14, -0.26], [0.19, 0.04], [0.12, 0.32], [0, 0.5]], 5);
    part(p, "rapid", shard);
    part(p, "rapid", at(F.transform(F.clone(shard), { s: [0.62, 0.66, 0.62], r: [0, 0, 0.62] }), 0.2, 0.02, 0.06));
    part(p, "rapid", at(F.transform(F.clone(shard), { s: [0.55, 0.55, 0.55], r: [0.5, 0, -0.6] }), -0.18, -0.02, -0.1));
    part(p, "stoneDark", at(latheZ([[0, 0], [0.26, 0.02], [0.26, 0.07], [0, 0.08]], 6), 0, 0, 0));
    remap(p, { stoneDark: "rapid" });
    s.add({ name: "rapid", parts: p });
    s.action("Idle", [{ node: "rapid", path: "rotation", keys: spin(1, 2.0, 1) }]);
    finish(s, "games/stonewatch/models/rapid.glb");
  }

  buildWeapon();
  buildDrone();
  buildBruteHero();
  buildPillar();
  buildBrazier();
  buildCore();
  buildStatue();
  buildHeal();
  buildRapid();
}
