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
  function ringZ(rx, ry, z, cy, segs) {
    const out = []; segs = segs || 9;
    for (let k = 0; k < segs; k++) { const a = k / segs * TAU; out.push([Math.cos(a) * rx, (cy || 0) + Math.sin(a) * ry, z]); }
    return out;
  }
  /* 2D ellipse ring in the XZ plane at height y (for lofts along Y). */
  function ringY(rx, rz, y, cx, cz, segs) {
    const out = []; segs = segs || 9;
    for (let k = 0; k < segs; k++) { const a = k / segs * TAU; out.push([(cx || 0) + Math.cos(a) * rx, y, (cz || 0) + Math.sin(a) * rz]); }
    return out;
  }
  function lathe(profile, segs, opts) { return F.lathe(profile, segs, opts); }
  /* Lathe a profile [[r, z], ...] around the Z axis (profile runs along Z). */
  function latheZ(profile, segs, opts) {
    return F.transform(F.lathe(profile, segs || 9, opts), { r: [Math.PI / 2, 0, 0] });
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
    return F.transform(F.uvSphere(1, 8, 5), { s: [r, r * 0.8, r * 0.5] });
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
    gunmetal: { color: [0.42, 0.5, 0.6], metalness: 0.9, roughness: 0.28 },
    steel: { color: [0.62, 0.66, 0.72], metalness: 0.85, roughness: 0.32 },
    polymer: { color: [0.07, 0.09, 0.12], metalness: 0.1, roughness: 0.82 },
    brass: { color: [0.72, 0.52, 0.22], metalness: 0.9, roughness: 0.3 },
    cyan: { color: [0.14, 0.55, 0.72], emissive: [0.16, 0.72, 1], emissiveStrength: 1.45, roughness: 0.3, metalness: 0.2 },
    navy: { color: [0.14, 0.21, 0.34], metalness: 0.62, roughness: 0.42 },
    plate: { color: [0.52, 0.55, 0.6], metalness: 0.28, roughness: 0.6 },
    orange: { color: [0.9, 0.36, 0.1], emissive: [1, 0.38, 0.08], emissiveStrength: 1.7, roughness: 0.35 },
    iron: { color: [0.21, 0.23, 0.29], metalness: 0.62, roughness: 0.5 },
    stone: { color: [0.45, 0.45, 0.5], metalness: 0.06, roughness: 0.9 },
    stoneLight: { color: [0.6, 0.6, 0.64], metalness: 0.06, roughness: 0.84 },
    stoneDark: { color: [0.2, 0.21, 0.25], metalness: 0.1, roughness: 0.95 },
    coreGlow: { color: [0.9, 0.35, 0.1], emissive: [1, 0.4, 0.1], emissiveStrength: 1.7, roughness: 0.25 },
    crystal: { color: [0.12, 0.62, 0.8], emissive: [0.16, 0.66, 0.95], emissiveStrength: 1.15, roughness: 0.18, metalness: 0.25, flat: true },
    halo: { color: [0.28, 0.78, 0.95], emissive: [0.25, 0.8, 1], emissiveStrength: 1.35, roughness: 0.3 },
    flame: { color: [1, 0.5, 0.12], emissive: [1, 0.4, 0.07], emissiveStrength: 1.9, roughness: 0.5 },
    flameHot: { color: [1, 0.85, 0.4], emissive: [1, 0.74, 0.25], emissiveStrength: 2.2, roughness: 0.5 },
    heal: { color: [0.1, 0.62, 0.36], emissive: [0.16, 0.9, 0.45], emissiveStrength: 1.35, roughness: 0.2, metalness: 0.2, flat: true },
    rapid: { color: [0.88, 0.5, 0.1], emissive: [1, 0.58, 0.16], emissiveStrength: 1.45, roughness: 0.22, metalness: 0.2, flat: true }
  };

  /* ================================================================ weapon */
  function buildWeapon() {
    const s = new F.Scene();
    mat(s, M);
    const p = [];
    /* receiver group */
    part(p, "gunmetal", at(bb(0.07, 0.07, 0.3, 0.012), 0, 0.045, -0.06));
    part(p, "gunmetal", at(bb(0.034, 0.014, 0.3, 0.004), 0, 0.085, -0.07));
    for (let i = 0; i < 10; i++) part(p, "gunmetal", at(bb(0.05, 0.011, 0.018, 0.003), 0, 0.097, -0.2 + i * 0.028));
    /* handguard shroud + cooling bands */
    part(p, "gunmetal", at(latheZ([[0.034, -0.115], [0.044, -0.1], [0.044, 0.1], [0.034, 0.115]], 8), 0, 0.045, -0.3));
    for (let i = 0; i < 3; i++) {
      const band = rot(F.torus(0.047, 0.007, 6, 8), Math.PI / 2, 0, 0);
      part(p, "brass", at(band, 0, 0.045, -0.22 - i * 0.08));
    }
    part(p, "cyan", at(bb(0.02, 0.008, 0.12, 0.003), 0, 0.083, -0.3));
    /* side vents (dark inset panels) */
    for (const sideSign of [-1, 1]) {
      part(p, "polymer", at(bb(0.008, 0.03, 0.11, 0.003), sideSign * 0.039, 0.05, -0.3));
      part(p, "polymer", at(bb(0.008, 0.022, 0.14, 0.003), sideSign * 0.036, 0.05, -0.06));
    }
    /* barrel + muzzle brake */
    part(p, "gunmetal", at(latheZ([[0, -0.165], [0.024, -0.16], [0.02, -0.145], [0.02, -0.08], [0.025, -0.075], [0.025, 0.115], [0.02, 0.12]], 9), 0, 0.045, -0.42));
    part(p, "gunmetal", at(latheZ([[0.02, 0], [0.042, 0.006], [0.042, 0.024], [0.03, 0.028], [0.042, 0.033], [0.042, 0.052], [0.032, 0.062], [0.022, 0.062], [0.022, 0.0]], 9), 0, 0.045, -0.63));
    /* lower receiver, magwell, grip, stock */
    part(p, "polymer", at(bb(0.062, 0.055, 0.2, 0.01), 0, -0.012, -0.01));
    part(p, "polymer", rot(at(bb(0.05, 0.08, 0.06, 0.009), 0, -0.048, -0.07), -0.14, 0, 0));
    part(p, "brass", at(bb(0.052, 0.014, 0.064, 0.004), 0, -0.086, -0.075));
    part(p, "polymer", rot(at(bb(0.04, 0.125, 0.052, 0.011), 0, -0.078, 0.055), -0.3, 0, 0));
    part(p, "polymer", at(bb(0.018, 0.008, 0.06, 0.003), 0, -0.047, 0.0));
    part(p, "brass", rot(at(bb(0.01, 0.032, 0.008, 0.002), 0, -0.038, -0.006), 0.25, 0, 0));
    part(p, "gunmetal", at(latheZ([[0.016, 0], [0.02, 0.01], [0.02, 0.11], [0.016, 0.12]], 8), 0, 0.028, 0.07));
    part(p, "polymer", at(bb(0.05, 0.085, 0.03, 0.01), 0, 0.02, 0.175));
    part(p, "polymer", at(bb(0.042, 0.03, 0.1, 0.008), 0, 0.062, 0.11));
    /* sight: posts, top bar, holo ring, glowing dot */
    for (const sgn of [-1, 1]) part(p, "gunmetal", at(bb(0.01, 0.052, 0.022, 0.003), sgn * 0.027, 0.124, -0.08));
    part(p, "gunmetal", at(bb(0.064, 0.012, 0.026, 0.004), 0, 0.152, -0.08));
    part(p, "gunmetal", at(rot(F.torus(0.022, 0.005, 6, 11), Math.PI / 2, 0, 0), 0, 0.124, -0.075));
    part(p, "cyan", at(latheZ([[0, 0], [0.014, 0.001], [0.014, 0.004], [0, 0.005]], 8), 0, 0.124, -0.078));
    /* side pins */
    for (const sgn of [-1, 1]) for (const pz of [-0.11, 0.01]) {
      const pin = rot(F.lathe([[0, 0], [0.009, 0.001], [0.009, 0.006], [0, 0.007]], 8), 0, 0, sgn * Math.PI / 2);
      part(p, "brass", at(pin, sgn * 0.033, 0.048, pz));
    }
    /* energy cell: merged into sway (it has no animation of its own) */
    part(p, "brass", at(latheZ([[0, 0], [0.03, 0.004], [0.033, 0.014], [0.028, 0.02], [0.028, 0.07], [0.033, 0.076], [0.03, 0.086], [0, 0.09]], 8), 0, -0.058, -0.08));
    part(p, "cyan", at(latheZ([[0.033, 0.018], [0.033, 0.072]], 8, { capStart: false, capEnd: false }), 0, -0.058, -0.08));
    s.add({ name: "sway", parts: p });

    s.action("Idle", [
      { node: "sway", path: "translation", keys: [[0, [0, 0, 0]], [0.6, [0.002, 0.004, 0.001]], [1.2, [0, -0.001, 0.002]], [1.8, [-0.002, 0.003, -0.001]], [2.4, [0, 0, 0]]] },
      { node: "sway", path: "rotation", keys: [[0, [0, 0, 0]], [0.6, [0.008, 0.008, -0.006]], [1.2, [0.014, 0.012, -0.012]], [1.8, [0.006, -0.006, -0.004]], [2.4, [0, 0, 0]]] }
    ]);
    s.action("Fire", [
      { node: "sway", path: "translation", keys: [[0, [0, 0, 0]], [0.035, [0, 0.007, 0.06]], [0.08, [0, 0.011, 0.045]], [0.14, [0, 0.003, 0.008]], [0.22, [0, 0, 0]]] },
      { node: "sway", path: "rotation", keys: [[0, [0, 0, 0]], [0.035, [0.1, 0.012, 0]], [0.09, [0.06, 0.006, -0.012]], [0.16, [0.012, 0, -0.004]], [0.22, [0, 0, 0]]] }
    ]);
    s.action("Reload", [
      { node: "sway", path: "translation", keys: [[0, [0, 0, 0]], [0.24, [-0.01, -0.05, 0.012]], [0.5, [-0.012, -0.062, 0.02]], [0.7, [0, -0.006, 0]], [0.8, [0, 0, 0]]] },
      { node: "sway", path: "rotation", keys: [[0, [0, 0, 0]], [0.24, [0.3, 0.06, 0.4]], [0.5, [0.36, 0.06, 0.46]], [0.72, [0.05, 0.01, 0.05]], [0.8, [0, 0, 0]]] }
    ]);
    finish(s, "games/stonewatch/models/weapon.glb");
  }

  /* ================================================================ drone */
  function buildDrone() {
    const s = new F.Scene();
    mat(s, M);
    const p = [];
    /* top carapace: lofted shell from nose to tail */
    const top = F.loft([
      [0, 0.02, -0.84],
      ringZ(0.3, 0.17, -0.71, 0.03, 9),
      ringZ(0.58, 0.31, -0.45, 0.02, 9),
      ringZ(0.77, 0.42, -0.1, 0.02, 9),
      ringZ(0.74, 0.38, 0.25, 0.04, 9),
      ringZ(0.5, 0.26, 0.5, 0.06, 9),
      ringZ(0.24, 0.14, 0.63, 0.08, 9),
      [0, 0.09, 0.67]
    ]);
    part(p, "plate", top);
    /* lower chassis */
    const low = F.loft([
      [0, -0.1, -0.72],
      ringZ(0.26, 0.14, -0.56, -0.13, 9),
      ringZ(0.5, 0.24, -0.2, -0.19, 9),
      ringZ(0.55, 0.26, 0.15, -0.21, 9),
      ringZ(0.36, 0.18, 0.45, -0.17, 9),
      [0, -0.15, 0.57]
    ]);
    part(p, "navy", low);
    /* centre ridge spine */
    part(p, "navy", at(bb(0.16, 0.1, 0.85, 0.035), 0, 0.42, 0.02));
    part(p, "cyan", at(bb(0.06, 0.035, 0.4, 0.012), 0, 0.475, -0.06));
    /* layered side armour plates */
    const plateShape = side([[0.42, -0.1], [0.32, 0.15], [-0.1, 0.26], [-0.42, 0.15], [-0.5, -0.06], [-0.22, -0.22], [0.2, -0.2]], 0.085, 0.025);
    const plateInner = side([[0.26, -0.04], [0.2, 0.1], [-0.08, 0.17], [-0.28, 0.08], [-0.3, -0.05], [-0.1, -0.14], [0.12, -0.12]], 0.04, 0.012);
    for (const sgn of [-1, 1]) {
      part(p, "plate", at(rot(F.clone(plateShape), 0, 0, sgn * -0.24), sgn * 0.72, -0.02, -0.04));
      part(p, "navy", at(rot(F.clone(plateInner), 0, 0, sgn * -0.24), sgn * 0.79, -0.02, -0.04));
      part(p, "navy", at(rot(bb(0.07, 0.14, 0.52, 0.025), 0, 0, sgn * -0.2), sgn * 0.6, -0.24, 0.05));
      /* upper wing fin */
      part(p, "plate", at(rot(side([[0.12, 0], [-0.02, 0.3], [-0.34, 0.32], [-0.24, 0.0]], 0.04, 0.012), 0, 0, sgn * -0.3), sgn * 0.36, 0.3, 0.12));
      /* thruster pods + glow nozzles */
      part(p, "navy", at(latheZ([[0.06, 0], [0.1, 0.02], [0.1, 0.2], [0.125, 0.22], [0.095, 0.24], [0.07, 0.24]], 8), sgn * 0.42, 0.0, 0.44));
      part(p, "orange", at(latheZ([[0, 0], [0.08, 0.004], [0.08, 0.012], [0, 0.016]], 8), sgn * 0.42, 0.0, 0.655));
      /* antennae */
      part(p, "navy", at(rot(latheZ([[0.014, 0], [0.01, 0.16], [0.005, 0.3], [0, 0.34]], 6), -0.35, 0, 0), sgn * 0.13, 0.36, -0.08));
    }
    /* eye sockets + lenses: one big centre eye, two angled side eyes */
    const eyeCasing = latheZ([[0.16, -0.04], [0.165, 0.02], [0.13, 0.07], [0.09, 0.085]], 8);
    part(p, "navy", at(eyeCasing, 0, 0.11, -0.74));
    part(p, "cyan", at(lens(0.13), 0, 0.11, -0.775));
    part(p, "orange", at(lens(0.062), 0, 0.11, -0.8));
    for (const sgn of [-1, 1]) {
      part(p, "navy", at(rot(latheZ([[0.11, -0.03], [0.115, 0.02], [0.09, 0.055], [0.06, 0.065]], 9), 0, sgn * 0.42, 0), sgn * 0.33, 0.06, -0.58));
      part(p, "cyan", at(rot(lens(0.09), 0, sgn * 0.42, 0), sgn * 0.34, 0.06, -0.6));
      part(p, "orange", at(rot(lens(0.044), 0, sgn * 0.42, 0), sgn * 0.345, 0.06, -0.615));
    }
    /* under-slung sensor pod */
    part(p, "navy", at(latheZ([[0, 0], [0.14, 0.03], [0.18, 0.1], [0.16, 0.2], [0, 0.24]], 8), 0, -0.3, -0.12));
    part(p, "orange", at(latheZ([[0, 0], [0.07, 0.004], [0.07, 0.012], [0, 0.016]], 8), 0, -0.4, 0.08));
    s.add({ name: "body", parts: p });

    /* orbital ring: torus plus three glowing runner nodes */
    const rp = [];
    part(rp, "cyan", F.torus(0.98, 0.042, 5, 18));
    for (let k = 0; k < 3; k++) {
      const a = k / 3 * TAU + 0.4;
      part(rp, "cyan", at(rot(bb(0.12, 0.07, 0.2, 0.025), 0, -a, 0), Math.cos(a) * 0.98, 0, Math.sin(a) * 0.98));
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

  /* ================================================================ brute */
  function buildBrute() {
    const s = new F.Scene();
    mat(s, M);

    /* ---- legs + hips (static, world coords, origin at feet) ---- */
    const legs = [];
    for (const sgn of [-1, 1]) {
      const x = sgn * 0.66;
      part(legs, "iron", at(bb(0.62, 0.36, 0.96, 0.09), x, 0.18, 0.1));
      part(legs, "stone", at(rot(bb(0.56, 0.2, 0.36, 0.06), 0.16, 0, 0), x, 0.2, 0.52));
      part(legs, "iron", at(bb(0.64, 0.08, 1.0, 0.02), x, 0.05, 0.1));
      const shin = F.loft([
        ringY(0.28, 0.32, 0.3, x, 0.04, 8),
        ringY(0.3, 0.34, 0.72, x, 0.02, 8),
        ringY(0.37, 0.39, 1.1, x, 0.0, 8),
        ringY(0.34, 0.36, 1.46, x, 0.0, 8)
      ], { capStart: true, capEnd: true });
      part(legs, "iron", shin);
      part(legs, "stone", at(rot(bb(0.46, 0.32, 0.24, 0.075), -0.18, 0, 0), x, 0.84, 0.34));
      part(legs, "stone", at(rot(bb(0.52, 0.5, 0.26, 0.08), 0.1, 0, sgn * -0.05), x, 1.28, 0.3));
      part(legs, "iron", at(bb(0.1, 0.5, 0.1, 0.03), x + sgn * 0.28, 0.85, 0.3));
    }
    part(legs, "iron", at(bb(1.42, 0.44, 0.74, 0.1), 0, 1.62, 0));
    for (const sgn of [-1, 1]) part(legs, "stone", at(rot(bb(0.32, 0.52, 0.66, 0.09), 0, 0, sgn * 0.18), sgn * 0.8, 1.68, 0.02));
    part(legs, "stone", at(bb(0.44, 0.46, 0.18, 0.06), 0, 1.5, 0.4));
    part(legs, "brass", at(bb(1.46, 0.09, 0.78, 0.025), 0, 1.84, 0));
    remap(legs, { brass: "iron" });
    s.add({ name: "legs", parts: legs });

    /* ---- torso (pivot at waist y = 1.62) ---- */
    const tp = [];
    const torso = F.loft([
      ringY(0.72, 0.5, 0.0, 0, 0, 9),
      ringY(0.88, 0.57, 0.35, 0, 0, 9),
      ringY(1.1, 0.63, 0.76, 0, 0, 9),
      ringY(1.22, 0.58, 1.06, 0, 0, 9),
      ringY(0.86, 0.46, 1.28, 0, 0, 9),
      ringY(0.5, 0.34, 1.4, 0, 0, 9),
      [0, 1.47, 0]
    ]);
    part(tp, "iron", torso);
    part(tp, "iron", at(bb(1.92, 0.24, 0.62, 0.09), 0, 1.2, 0.0));
    const chest = side([[-0.5, 1.22], [0.5, 1.22], [0.86, 0.92], [0.76, 0.44], [0.32, 0.24], [0, 0.19], [-0.32, 0.24], [-0.76, 0.44], [-0.86, 0.92]], 0.16, 0.04);
    part(tp, "stone", at(chest, 0, 0, 0.5));
    const chest2 = side([[-0.36, 1.06], [0.36, 1.06], [0.6, 0.86], [0.52, 0.52], [0.2, 0.36], [-0.2, 0.36], [-0.52, 0.52], [-0.6, 0.86]], 0.08, 0.02);
    part(tp, "stone", at(chest2, 0, 0, 0.61));
    /* back plates + spines */
    part(tp, "stone", at(bb(1.3, 0.8, 0.2, 0.07), 0, 0.86, -0.5));
    for (const sp of [[0, 1.3, -0.42, 0.7, -0.5], [0.42, 1.05, -0.5, 0.5, -0.65], [-0.42, 1.05, -0.5, 0.5, -0.65], [0, 0.72, -0.56, 0.42, -0.85]]) {
      part(tp, "stoneLight", at(rot(F.lathe([[0.17, 0], [0.14, 0.24], [0.07, 0.5], [0, 0.66]], 8), sp[4], 0, 0), sp[0], sp[1], sp[2]));
    }
    part(tp, "iron", at(F.torus(0.5, 0.09, 6, 8), 0, 1.38, 0.05));
    remap(tp, { stoneLight: "stone" });
    s.add({ name: "torso", parts: tp, position: [0, 1.62, 0] });

    /* ---- chest core (child of torso) ---- */
    const cp = [];
    part(cp, "coreGlow", latheZ([[0, -0.16], [0.19, -0.07], [0.22, 0.05], [0.11, 0.19], [0, 0.27]], 6));
    part(cp, "brass", at(rot(F.torus(0.27, 0.045, 6, 8), Math.PI / 2, 0, 0), 0, 0, 0.04));
    remap(cp, { brass: "iron" });
    s.add({ name: "core", parts: cp, parent: "torso", position: [0, 0.78, 0.66] });

    /* ---- head (child of torso) ---- */
    const hp = [];
    const helm = F.loft([
      ringY(0.4, 0.38, 0.0, 0, 0, 9),
      ringY(0.5, 0.46, 0.22, 0, 0.02, 9),
      ringY(0.44, 0.42, 0.46, 0, 0.02, 9),
      ringY(0.24, 0.24, 0.62, 0, 0.02, 9),
      [0, 0.71, 0.02]
    ], { capStart: true, capEnd: false });
    part(hp, "iron", helm);
    part(hp, "stone", at(rot(bb(0.68, 0.17, 0.2, 0.055), 0.12, 0, 0), 0, 0.42, 0.4));
    part(hp, "stone", at(bb(0.42, 0.18, 0.32, 0.06), 0, 0.08, 0.3));
    part(hp, "orange", at(lens(0.075), -0.2, 0.31, 0.46));
    part(hp, "orange", at(lens(0.075), 0.2, 0.31, 0.46));
    for (const sgn of [-1, 1]) {
      const horn = F.loft([
        ringY(0.14, 0.14, 0.42, sgn * 0.4, 0.06, 8),
        ringY(0.13, 0.13, 0.62, sgn * 0.55, 0.15, 8),
        ringY(0.1, 0.1, 0.82, sgn * 0.67, 0.26, 8),
        ringY(0.065, 0.065, 1.0, sgn * 0.75, 0.37, 8),
        ringY(0.025, 0.025, 1.14, sgn * 0.79, 0.46, 8)
      ], { capStart: true, capEnd: true });
      part(hp, "stoneLight", horn);
    }
    remap(hp, { stoneLight: "stone" });
    s.add({ name: "head", parts: hp, parent: "torso", position: [0, 1.46, 0.16] });

    /* ---- arms (children of torso, pivot at shoulders) ---- */
    for (const sgn of [-1, 1]) {
      const ap = [], name = sgn < 0 ? "armL" : "armR";
      part(ap, "stone", at(rot(bb(0.64, 0.5, 0.8, 0.13), 0, 0, sgn * 0.15), sgn * 0.2, 0.14, 0));
      part(ap, "stone", at(rot(bb(0.5, 0.28, 0.62, 0.08), 0, 0, sgn * 0.34), sgn * 0.34, 0.35, 0));
      part(ap, "iron", at(rot(bb(0.68, 0.11, 0.84, 0.04), 0, 0, sgn * 0.12), sgn * 0.16, -0.12, 0));
      part(ap, "iron", at(latheZ([[0.14, 0], [0.3, 0.03], [0.34, 0.1], [0.3, 0.2]], 8), sgn * 0.3, 0.06, 0.1));
      const upper = F.loft([
        ringY(0.27, 0.28, -0.12, sgn * 0.26, 0, 8),
        ringY(0.25, 0.26, -0.5, sgn * 0.28, 0, 8),
        ringY(0.23, 0.24, -0.86, sgn * 0.3, 0, 8)
      ], { capStart: true, capEnd: true });
      part(ap, "iron", upper);
      part(ap, "stone", at(F.torus(0.25, 0.075, 6, 9), sgn * 0.3, -0.9, 0));
      const fore = F.loft([
        ringY(0.24, 0.25, -0.92, sgn * 0.3, 0, 8),
        ringY(0.33, 0.34, -1.18, sgn * 0.31, 0.02, 8),
        ringY(0.35, 0.36, -1.46, sgn * 0.31, 0.02, 8)
      ], { capStart: true, capEnd: true });
      part(ap, "iron", fore);
      part(ap, "stone", at(rot(bb(0.4, 0.36, 0.52, 0.09), 0.05, 0, sgn * 0.05), sgn * 0.32, -1.24, 0.08));
      part(ap, "iron", at(bb(0.5, 0.44, 0.56, 0.12), sgn * 0.31, -1.68, 0.04));
      for (let k = -1; k <= 1; k++) part(ap, "stone", at(bb(0.12, 0.15, 0.14, 0.035), sgn * 0.31 + k * 0.15, -1.62, 0.32));
      remap(ap, { iron: "stone" });
      s.add({ name, parts: ap, parent: "torso", position: [sgn * 1.14, 1.0, 0.06] });
    }

    s.action("Idle", [
      { node: "torso", path: "translation", keys: [[0, [0, 0, 0]], [1.3, [0, 0.05, 0.012]], [2.6, [0, 0, 0]]] },
      { node: "torso", path: "rotation", keys: [[0, [0, 0, 0]], [1.3, [0.028, 0, 0.022]], [2.6, [0, 0, 0]]] },
      { node: "armL", path: "rotation", keys: [[0, [0, 0, 0]], [1.3, [0.055, 0, 0.035]], [2.6, [0, 0, 0]]] },
      { node: "armR", path: "rotation", keys: [[0, [0, 0, 0]], [1.3, [-0.05, 0, -0.035]], [2.6, [0, 0, 0]]] },
      { node: "head", path: "rotation", keys: [[0, [0, 0, 0]], [0.9, [-0.035, 0.08, 0]], [1.9, [0.01, -0.06, 0]], [2.6, [0, 0, 0]]] }
    ]);
    s.action("Walk", [
      { node: "torso", path: "translation", keys: [[0, [0, -0.05, 0]], [0.225, [0, 0.055, 0]], [0.45, [0, -0.05, 0]], [0.675, [0, 0.055, 0]], [0.9, [0, -0.05, 0]]] },
      { node: "torso", path: "rotation", keys: [[0, [0.045, 0.05, -0.065]], [0.45, [0.045, -0.05, 0.065]], [0.9, [0.045, 0.05, -0.065]]] },
      { node: "armL", path: "rotation", keys: [[0, [0.4, 0, 0]], [0.45, [-0.4, 0, 0]], [0.9, [0.4, 0, 0]]] },
      { node: "armR", path: "rotation", keys: [[0, [-0.4, 0, 0]], [0.45, [0.4, 0, 0]], [0.9, [-0.4, 0, 0]]] },
      { node: "head", path: "rotation", keys: [[0, [0, -0.04, 0.02]], [0.45, [0, 0.04, -0.02]], [0.9, [0, -0.04, 0.02]]] }
    ]);
    s.action("Slam", [
      { node: "torso", path: "rotation", keys: [[0, [0, 0, 0]], [0.3, [-0.24, 0.1, 0]], [0.38, [-0.27, 0.1, 0]], [0.52, [0.36, -0.08, 0]], [0.62, [0.32, -0.06, 0]], [0.82, [0.12, 0, 0]], [1.1, [0, 0, 0]]] },
      { node: "torso", path: "translation", keys: [[0, [0, 0, 0]], [0.3, [0, 0.08, -0.08]], [0.38, [0, 0.09, -0.09]], [0.52, [0, -0.2, 0.16]], [0.66, [0, -0.12, 0.1]], [0.86, [0, 0.02, 0]], [1.1, [0, 0, 0]]] },
      { node: "armL", path: "rotation", keys: [[0, [0, 0, 0]], [0.3, [-2.1, 0.1, 0.28]], [0.38, [-2.26, 0.1, 0.32]], [0.52, [-0.52, 0, -0.04]], [0.64, [-0.42, 0, -0.02]], [0.86, [-0.08, 0, 0]], [1.1, [0, 0, 0]]] },
      { node: "armR", path: "rotation", keys: [[0, [0, 0, 0]], [0.3, [-2.1, -0.1, -0.28]], [0.38, [-2.26, -0.1, -0.32]], [0.52, [-0.52, 0, 0.04]], [0.64, [-0.42, 0, 0.02]], [0.86, [-0.08, 0, 0]], [1.1, [0, 0, 0]]] },
      { node: "head", path: "rotation", keys: [[0, [0, 0, 0]], [0.3, [-0.18, 0, 0]], [0.52, [0.22, 0, 0]], [0.8, [0.04, 0, 0]], [1.1, [0, 0, 0]]] }
    ]);
    finish(s, "games/stonewatch/models/brute.glb");
  }

  /* ================================================================ pillar */
  function buildPillar() {
    const s = new F.Scene();
    mat(s, M);
    const p = [];
    const shaft = F.lathe([
      [0, 0], [1.36, 0], [1.38, 0.22], [1.26, 0.44], [1.08, 0.62], [1.02, 1.0],
      [0.96, 2.2], [0.99, 3.6], [0.95, 5.0], [0.99, 6.3], [1.08, 6.62], [1.3, 6.9],
      [1.34, 7.18], [1.14, 7.3], [0.5, 7.42], [0, 7.5]
    ], 8, { capStart: false, capEnd: false });
    F.transform(shaft, { r: [0, Math.PI / 8, 0] });
    part(p, "stone", shaft);
    /* stepped base plates on four sides */
    for (let k = 0; k < 4; k++) {
      const a = k * Math.PI / 2;
      part(p, "stoneDark", at(rot(bb(1.1, 0.34, 0.22, 0.05), 0, a, 0), Math.sin(a) * 1.12, 0.34, Math.cos(a) * 1.12));
      part(p, "stone", at(rot(bb(0.8, 2.0, 0.16, 0.05), 0, a, 0), Math.sin(a) * 0.98, 3.3, Math.cos(a) * 0.98));
      part(p, "stoneDark", at(rot(bb(0.5, 1.5, 0.1, 0.035), 0, a, 0), Math.sin(a) * 1.04, 3.3, Math.cos(a) * 1.04));
      part(p, "stone", at(rot(bb(0.66, 0.4, 0.3, 0.07), 0, a, 0), Math.sin(a) * 1.22, 7.16, Math.cos(a) * 1.22));
      part(p, "stone", at(rot(bb(0.7, 0.7, 0.26, 0.08), 0, a + Math.PI / 4, 0), Math.sin(a + Math.PI / 4) * 1.12, 7.36, Math.cos(a + Math.PI / 4) * 1.12));
    }
    /* broken crown blocks + top cap */
    part(p, "stone", at(lathe([[0, 0], [0.52, 0.04], [0.44, 0.26], [0.2, 0.38], [0, 0.42]], 8), 0, 7.44, 0));
    part(p, "stoneDark", at(F.torus(1.0, 0.07, 5, 8), 0, 1.2, 0));
    part(p, "stoneDark", at(F.torus(0.98, 0.07, 5, 8), 0, 6.42, 0));
    remap(p, { stoneDark: "stone", stoneLight: "stone" });
    s.add({ name: "pillar", parts: p });
    /* glowing rune inlays on four sides (child node for pulsing) */
    const rp = [];
    for (let k = 0; k < 4; k++) {
      const a = k * Math.PI / 2;
      rp.push({ mesh: at(rot(bb(0.16, 1.2, 0.08, 0.025), 0, a, 0), Math.sin(a) * 1.06, 5.45, Math.cos(a) * 1.06), material: "cyan" });
      rp.push({ mesh: at(rot(bb(0.42, 0.12, 0.08, 0.025), 0, a, 0), Math.sin(a) * 1.06, 5.95, Math.cos(a) * 1.06), material: "cyan" });
    }
    s.add({ name: "rune", parts: rp });
    /* No clip: the game keeps pillar runes static (the clip would never play). */
    finish(s, "games/stonewatch/models/pillar.glb");
  }

  /* ================================================================ brazier */
  function buildBrazier() {
    const s = new F.Scene();
    mat(s, M);
    const p = [];
    /* tripod legs + ring brace + bowl */
    for (let k = 0; k < 3; k++) {
      const a = k / 3 * TAU + 0.3;
      const leg = bb(0.11, 1.7, 0.11, 0.03);
      F.transform(leg, { r: [0, -a, -0.24] });
      part(p, "stoneDark", at(leg, Math.sin(a) * 0.46, 0.8, Math.cos(a) * 0.46));
      part(p, "stoneDark", at(rot(bb(0.22, 0.1, 0.3, 0.03), 0, a, 0), Math.sin(a) * 0.68, 0.05, Math.cos(a) * 0.68));
      part(p, "stoneDark", at(rot(bb(0.12, 0.2, 0.12, 0.03), 0, a + 0.6, 0), Math.sin(a) * 0.36, 1.6, Math.cos(a) * 0.36));
    }
    part(p, "stoneDark", at(F.torus(0.36, 0.036, 5, 8), 0, 0.72, 0));
    const bowl = F.lathe([
      [0, 1.5], [0.2, 1.5], [0.42, 1.63], [0.6, 1.84], [0.64, 1.95], [0.55, 1.95],
      [0.5, 1.86], [0.34, 1.7], [0, 1.66]
    ], 9, { capStart: false, capEnd: false });
    part(p, "stoneDark", bowl);
    part(p, "brass", at(F.torus(0.615, 0.032, 5, 11), 0, 1.89, 0));
    part(p, "brass", at(F.torus(0.44, 0.028, 5, 8), 0, 1.64, 0));
    remap(p, { brass: "stoneDark" });
    s.add({ name: "brazier", parts: p });

    /* layered flame (animated node) */
    const fp = [];
    const flameOuter = F.loft([
      ringY(0.34, 0.34, 0, 0, 0, 8),
      ringY(0.3, 0.3, 0.24, 0.04, 0.02, 8),
      ringY(0.19, 0.2, 0.5, 0.12, 0.04, 8),
      ringY(0.085, 0.095, 0.76, 0.24, 0.06, 8),
      [0.3, 1.02, 0.1]
    ], { capStart: true, capEnd: false });
    part(fp, "flame", at(flameOuter, 0, 1.92, 0));
    const flameCore = F.loft([
      ringY(0.2, 0.2, 0, 0, 0, 8),
      ringY(0.17, 0.17, 0.16, 0.03, 0.02, 8),
      ringY(0.1, 0.1, 0.38, 0.1, 0.04, 8),
      [0.14, 0.6, 0.06]
    ], { capStart: true, capEnd: false });
    part(fp, "flameHot", at(flameCore, 0, 1.94, 0));
    for (const sgn of [-1, 1]) {
      const tongue = F.loft([
        ringY(0.12, 0.1, 0, 0, 0, 8),
        ringY(0.08, 0.07, 0.2, sgn * 0.06, 0.02, 8),
        [sgn * 0.17, 0.46, 0.08]
      ], { capStart: true, capEnd: false });
      part(fp, "flame", at(tongue, sgn * 0.15, 1.95, 0.02));
    }
    remap(fp, { flameHot: "flame" });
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
    /* pedestal */
    const pp = [];
    const ped = F.lathe([
      [0, 0], [2.62, 0], [2.72, 0.24], [2.5, 0.52], [2.12, 0.62], [1.78, 0.86],
      [1.32, 1.0], [1.08, 1.28], [0.92, 1.42], [0.62, 1.5], [0, 1.52]
    ], 9, { capStart: false, capEnd: false });
    part(pp, "stone", ped);
    part(pp, "brass", at(F.torus(2.5, 0.07, 6, 18), 0, 0.5, 0));
    part(pp, "stoneDark", at(F.torus(1.34, 0.09, 6, 16), 0, 1.0, 0));
    part(pp, "stoneLight", at(F.torus(0.82, 0.11, 6, 14), 0, 1.42, 0));
    for (let k = 0; k < 6; k++) {
      const a = k / 6 * TAU + 0.2;
      const fin = side([[0.42, 0], [0.3, 0.72], [-0.12, 1.02], [-0.38, 0.5], [-0.44, 0]], 0.2, 0.06);
      F.transform(fin, { r: [0, a + Math.PI / 2, 0] });
      part(pp, "stoneLight", at(fin, Math.sin(a) * 1.6, 0.55, Math.cos(a) * 1.6));
      part(pp, "brass", at(rot(bb(0.16, 0.24, 0.16, 0.04), 0, a, 0), Math.sin(a) * 2.18, 0.3, Math.cos(a) * 2.18));
    }
    remap(pp, { stoneDark: "stone", stoneLight: "stone" });
    s.add({ name: "pedestal", parts: pp });

    /* floating crystal cluster */
    const cp = [];
    const main = F.lathe([[0, -1.08], [0.34, -0.52], [0.5, 0.02], [0.42, 0.46], [0.2, 0.9], [0, 1.22]], 6);
    part(cp, "crystal", main);
    const shard = F.lathe([[0, -0.52], [0.2, -0.22], [0.24, 0.04], [0.16, 0.34], [0, 0.56]], 5);
    for (const sh of [[0.44, 0.1, 0.22, 0.36, 0.2], [-0.4, -0.06, 0.3, -0.3, -0.25], [0.08, 0.12, -0.44, 0.28, -0.38], [-0.2, -0.2, -0.36, -0.42, 0.1]]) {
      part(cp, "crystal", at(rot(F.clone(shard), sh[3], 0, sh[4]), sh[0], sh[1], sh[2]));
    }
    s.add({ name: "crystal", parts: cp, position: [0, 2.95, 0] });

    /* halo rings */
    const makeHalo = (R, r, withRunners) => {
      const parts = [{ mesh: F.torus(R, r, 6, 18), material: "halo" }];
      if (withRunners) for (let k = 0; k < 4; k++) {
        const a = k / 4 * TAU;
        parts.push({ mesh: at(rot(bb(0.12, 0.1, 0.22, 0.03), 0, -a, 0), Math.cos(a) * R, 0, Math.sin(a) * R), material: "halo" });
      }
      return parts;
    };
    s.add({ name: "haloA", parts: makeHalo(1.78, 0.048, true), position: [0, 2.95, 0], rotation: [Math.PI / 2, 0, 0] });
    s.add({ name: "haloB", parts: makeHalo(1.38, 0.038, false), position: [0, 2.95, 0] });

    s.action("Idle", [
      { node: "crystal", path: "translation", keys: [[0, [0, 2.95, 0]], [1, [0, 3.08, 0]], [2, [0, 2.9, 0]], [3, [0, 3.02, 0]], [4, [0, 2.95, 0]]] },
      { node: "crystal", path: "rotation", keys: spin(1, 4, 1) },
      { node: "haloA", path: "rotation", keys: spin(1, 4, 2, [Math.PI / 2, 0, 0]) },
      { node: "haloB", path: "rotation", keys: spin(-2, 4, 1, [1.1, 0.4, 0]) }
    ]);
    finish(s, "games/stonewatch/models/core.glb");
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
    part(p, "brass", at(F.torus(0.3, 0.03, 5, 8), 0, -0.14, 0));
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
  buildBrute();
  buildPillar();
  buildBrazier();
  buildCore();
  buildHeal();
  buildRapid();
}
