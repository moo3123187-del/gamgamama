/* Ironwake — first-person weapon viewmodels (separate view scene, no wall clipping). */
(function () {
  "use strict";
  var IW = window.IW = window.IW || {};
  var T = IW.Tex, THREE = window.THREE;
  var W = IW.Weapons = {};
  W.LIST = [
    { id: "rivet", name: "RIVET", sub: "PULSE PISTOL", ammo: "infinite", basePos: [0.285, -0.245, -0.66], baseRot: [0.025, -0.075, -0.015], scale: 0.6, recoil: 1.0, flashScale: 0.36, fireRate: 0.25, dmg: 18, spread: 0.0025 },
    { id: "breacher", name: "BREACHER", sub: "SCATTERGUN", ammo: "shells", max: 36, basePos: [0.3, -0.285, -0.76], baseRot: [0.035, -0.06, -0.035], scale: 0.58, recoil: 1.65, flashScale: 0.55, fireRate: 0.85, dmg: 12, pellets: 6, spread: 0.065 },
    { id: "vulcan", name: "VULCAN", sub: "ARC REPEATER", ammo: "cells", max: 180, basePos: [0.33, -0.31, -0.56], baseRot: [0.03, -0.075, -0.035], scale: 0.58, recoil: 0.42, flashScale: 0.34, fireRate: 0.075, dmg: 11, spread: 0.018 }
  ];

  function shapeGeo(pts) { var s = new THREE.Shape(); for (var i = 0; i < pts.length; i++) { if (i) s.lineTo(pts[i][0], pts[i][1]); else s.moveTo(pts[i][0], pts[i][1]); } s.closePath(); return s; }
  /* Side profile: shape x = forward distance, y = up; extrusion becomes width along X. */
  function sideGeo(pts, width, bevel) {
    var b = bevel == null ? 0.012 : bevel;
    var g = new THREE.ExtrudeGeometry(shapeGeo(pts), { depth: width, bevelEnabled: b > 0, bevelSize: b, bevelThickness: b, bevelSegments: 1, steps: 1 });
    g.translate(0, 0, -width / 2); g.rotateY(Math.PI / 2); g.computeVertexNormals(); return g;
  }
  /* Lathe profile around the Z axis. Profile y = forward distance from origin. */
  function latheZ(pts, seg) {
    var g = new THREE.LatheGeometry(pts.map(function (p) { return new THREE.Vector2(p[0], p[1]); }), seg || 10);
    g.rotateX(-Math.PI / 2); g.computeVertexNormals(); return g;
  }
  function cylZ(r1, r2, len, seg) {
    var g = new THREE.CylinderGeometry(r1, r2, len, seg || 8, 1);
    g.rotateX(-Math.PI / 2); g.translate(0, 0, -len / 2); return g;
  }
  function tube(pts, r, seg) {
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(function (p) { return new THREE.Vector3(p[0], p[1], p[2]); })), seg || 12, r, 5, false);
  }
  function ms(parent, geo, mat, x, y, z, rx, ry, rz) {
    var m = new THREE.Mesh(geo, mat); m.position.set(x || 0, y || 0, z || 0); m.rotation.set(rx || 0, ry || 0, rz || 0); parent.add(m); return m;
  }
  /* Gloved forearm + hand that holds a weapon. from = elbow end (off screen),
     to = wrist, handAt = palm centre on the grip. side 1 = right hand, -1 = left. */
  function addArm(g, from, to, r1, r2, handAt, opts) {
    opts = opts || {};
    var side = opts.side || 1;
    var a = new THREE.Vector3(from[0], from[1], from[2]), b = new THREE.Vector3(to[0], to[1], to[2]);
    var dir = b.clone().sub(a), len = dir.length();
    var sleeve = new THREE.Mesh(new THREE.CylinderGeometry(r2, r1, len, 8, 1), M.sleeve);
    sleeve.position.copy(a).add(b).multiplyScalar(0.5);
    sleeve.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
    g.add(sleeve);
    // rolled cuff at the wrist
    var cuff = new THREE.Mesh(new THREE.TorusGeometry(r2 * 1.02, r2 * 0.34, 5, 10), M.sleeveTrim);
    cuff.position.copy(b); cuff.quaternion.copy(sleeve.quaternion); cuff.rotateX(Math.PI / 2);
    g.add(cuff);
    // glove back / palm
    var palm = new THREE.Mesh(new THREE.SphereGeometry(1, 8, 6), M.glove);
    palm.position.set(handAt[0] + side * 0.03, handAt[1], handAt[2]);
    palm.scale.set(0.05, 0.068, 0.078);
    g.add(palm);
    // knuckle guard
    var pad = new THREE.Mesh(new THREE.SphereGeometry(1, 7, 5), M.knuckle);
    pad.position.set(handAt[0] + side * 0.055, handAt[1] + 0.03, handAt[2] + 0.015);
    pad.scale.set(0.04, 0.03, 0.055);
    g.add(pad);
    // three fingers wrapped around the front of the grip
    for (var i = 0; i < 3; i++) {
      var f = new THREE.Mesh(new THREE.CapsuleGeometry(0.021, 0.06, 3, 7), M.glove);
      f.position.set(handAt[0] - side * 0.012, handAt[1] + 0.042 - i * 0.036, handAt[2] - 0.062);
      f.rotation.set(0.1, 0, Math.PI / 2 + side * 0.14);
      g.add(f);
    }
    // thumb over the top of the grip
    var th = new THREE.Mesh(new THREE.CapsuleGeometry(0.022, 0.05, 3, 7), M.glove);
    th.position.set(handAt[0] - side * 0.02, handAt[1] + 0.062, handAt[2] - 0.012);
    th.rotation.set(0.95, 0, side * 0.55);
    g.add(th);
  }

  var M = {};
  function initMats() {
    function std(map, color, rough, metal, extra) {
      var o = { map: T.get(map), color: color, roughness: rough, metalness: metal };
      if (extra) for (var k in extra) o[k] = extra[k];
      return T.std(o);
    }
    M.steel = std("gunMetal", 0xd9dde6, 0.34, 0.78);
    M.dark = std("gunMetal", 0x6d7078, 0.5, 0.62);
    M.brass = std("brass", 0xffe4aa, 0.36, 0.82);
    M.grip = std("grip", 0xb09a86, 0.86, 0.08);
    M.wood = std("grip", 0xb98a5e, 0.82, 0.06);
    M.sleeve = T.std({ color: 0x3b332d, roughness: 0.92, metalness: 0.04 });
    M.sleeveTrim = T.std({ color: 0x9a7438, roughness: 0.66, metalness: 0.3 });
    M.glove = T.std({ color: 0x241d1a, roughness: 0.8, metalness: 0.1 });
    M.knuckle = T.std({ color: 0x6e6050, roughness: 0.55, metalness: 0.35 });
    M.red = T.std({ color: 0xc2392a, roughness: 0.55, metalness: 0.1 });
    M.heat = std("energy", 0xffffff, 0.3, 0.25, { emissive: 0xff8a2a, emissiveMap: T.get("energy"), emissiveIntensity: 2.2 });
    M.cool = std("energy", 0xffffff, 0.3, 0.25, { emissive: 0x63e6ff, emissiveMap: T.get("energy"), emissiveIntensity: 2.0 });
    M.flashMat = new THREE.SpriteMaterial({ map: T.get("glow"), color: 0xffd27a, transparent: true, opacity: 0.95, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending });
    M.flashMat2 = new THREE.SpriteMaterial({ map: T.get("glow"), color: 0xff7a2a, transparent: true, opacity: 0.65, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending });
  }
  function addFlash(group, x, y, z, scale) {
    var core = new THREE.Sprite(M.flashMat), halo = new THREE.Sprite(M.flashMat2);
    core.position.set(x, y, z); halo.position.set(x, y, z + 0.01);
    core.scale.setScalar(scale); halo.scale.setScalar(scale * 1.9); core.visible = halo.visible = false;
    group.add(core); group.add(halo);
    return { core: core, halo: halo, scale: scale };
  }

  function buildRivet() {
    var root = new THREE.Group(), g = new THREE.Group(); root.add(g);
    // angular frame + slide
    ms(g, sideGeo([[-0.12, 0.02], [0.34, 0.055], [0.4, 0.105], [0.36, 0.175], [0.14, 0.185], [-0.1, 0.16], [-0.17, 0.1]], 0.1, 0.014), M.steel, 0, 0.05, 0);
    ms(g, sideGeo([[0.02, 0.18], [0.32, 0.19], [0.36, 0.235], [0.16, 0.255], [0.02, 0.225]], 0.078, 0.012), M.dark, 0, 0.045, 0);
    // brass side plate
    ms(g, sideGeo([[-0.02, 0.085], [0.17, 0.095], [0.19, 0.15], [0.05, 0.16], [-0.03, 0.13]], 0.02, 0.004), M.brass, -0.058, 0.052, 0);
    // barrel + brake
    ms(g, latheZ([[0.028, 0], [0.052, 0.0], [0.054, 0.035], [0.04, 0.055], [0.042, 0.24], [0.058, 0.265], [0.058, 0.3], [0.044, 0.3]], 9), M.steel, 0, 0.2, -0.32);
    ms(g, latheZ([[0.038, 0], [0.064, 0], [0.068, 0.045], [0.05, 0.05]], 9), M.brass, 0, 0.2, -0.61);
    // glowing chamber on the visible (left) side
    ms(g, latheZ([[0.0, 0], [0.024, 0], [0.035, 0.02], [0.035, 0.13], [0.024, 0.15], [0.0, 0.15]], 8), M.heat, -0.052, 0.125, -0.115);
    ms(g, latheZ([[0.0, 0], [0.04, 0], [0.045, 0.02], [0.045, 0.03], [0.0, 0.03]], 8), M.brass, -0.052, 0.125, -0.095);
    ms(g, latheZ([[0.0, 0], [0.04, 0], [0.045, 0.02], [0.045, 0.03], [0.0, 0.03]], 8), M.brass, -0.052, 0.125, -0.27);
    // grip + back strap
    ms(g, sideGeo([[-0.08, 0.06], [0.035, 0.06], [0.02, -0.035], [-0.085, -0.275], [-0.23, -0.255], [-0.19, -0.09], [-0.14, 0.02]], 0.092, 0.018), M.grip, 0, 0.045, 0.015);
    ms(g, sideGeo([[-0.19, -0.02], [-0.132, -0.005], [-0.085, -0.245], [-0.17, -0.26]], 0.1, 0.006), M.dark, 0, 0.045, 0.015);
    // trigger guard + trigger
    ms(g, tube([[-0.025, 0.04, 0.0], [-0.035, -0.025, 0.02], [0.005, -0.05, 0.03], [0.055, -0.02, 0.02], [0.072, 0.035, 0.0]], 0.011, 10), M.brass, 0, 0.095, 0);
    ms(g, sideGeo([[-0.01, 0.03], [0.014, 0.03], [0.012, -0.01], [-0.012, -0.035], [-0.022, -0.006]], 0.024, 0.004), M.dark, 0, 0.115, 0.03);
    // rear sight, front sight, glowing indicator
    ms(g, sideGeo([[-0.1, 0.15], [-0.06, 0.16], [-0.06, 0.205], [-0.09, 0.21], [-0.11, 0.18]], 0.06, 0.008), M.dark, 0, 0.09, 0.02);
    ms(g, sideGeo([[0.27, 0.225], [0.31, 0.225], [0.305, 0.275], [0.28, 0.275]], 0.03, 0.006), M.brass, 0, 0.07, 0);
    var ind = ms(g, new THREE.SphereGeometry(0.012, 6, 5), M.heat, -0.036, 0.325, 0.02);
    // hammer nub
    ms(g, sideGeo([[-0.13, 0.12], [-0.09, 0.14], [-0.12, 0.2], [-0.15, 0.19]], 0.05, 0.008), M.dark, 0, 0.06, 0.02);
    // gloved hands: right on the grip, left cupping the grip base
    addArm(g, [0.3, -0.6, 0.46], [0.1, -0.14, 0.19], 0.07, 0.05, [0.0, -0.045, 0.10], { side: 1 });
    addArm(g, [-0.32, -0.64, 0.5], [-0.11, -0.19, 0.15], 0.07, 0.048, [0.0, -0.105, 0.075], { side: -1 });
    var flash = addFlash(g, 0, 0.2, -0.665, 0.46);
    return { root: root, refs: { flash: flash, ind: ind }, muzzle: new THREE.Vector3(0, 0.2, -0.665) };
  }

  function buildBreacher() {
    var root = new THREE.Group(), g = new THREE.Group(); root.add(g);
    // receiver + stock comb
    ms(g, sideGeo([[-0.4, 0.02], [0.02, -0.01], [0.19, 0.055], [0.22, 0.19], [-0.06, 0.235], [-0.31, 0.205], [-0.46, 0.06]], 0.17, 0.028), M.steel, 0, 0.04, 0);
    ms(g, sideGeo([[-0.46, 0.1], [-0.22, 0.13], [-0.12, 0.21], [-0.34, 0.23]], 0.14, 0.022), M.wood, 0, 0.035, 0);
    ms(g, sideGeo([[-0.04, 0.12], [0.17, 0.13], [0.2, 0.2], [0.02, 0.22]], 0.03, 0.006), M.brass, -0.092, 0.045, 0);
    // two fat barrels with flared muzzles
    [-0.058, 0.058].forEach(function (xx, i) {
      var b = new THREE.Group(); b.position.set(xx, 0.16, -0.2); g.add(b);
      ms(b, latheZ([[0.034, 0], [0.057, 0], [0.059, 0.06], [0.05, 0.1], [0.05, 0.68], [0.064, 0.73], [0.072, 0.82], [0.056, 0.85], [0.04, 0.85]], 10), M.steel, 0, 0, 0);
      ms(b, new THREE.TorusGeometry(0.062, 0.016, 6, 12), M.brass, 0, 0, -0.69);
      ms(b, new THREE.TorusGeometry(0.072, 0.014, 6, 12), M.dark, 0, 0, -0.84);
    });
    // barrel clamp + top rib
    ms(g, sideGeo([[0.52, 0.09], [0.64, 0.09], [0.64, 0.23], [0.52, 0.23]], 0.23, 0.018), M.dark, 0, 0.04, 0);
    ms(g, sideGeo([[0.2, 0.245], [0.84, 0.245], [0.82, 0.285], [0.24, 0.29]], 0.05, 0.01), M.dark, 0, 0.04, 0);
    ms(g, sideGeo([[0.8, 0.24], [0.86, 0.24], [0.85, 0.32], [0.81, 0.32]], 0.028, 0.006), M.brass, 0, 0.04, 0);
    // pump fore-end (slides on firing)
    var pump = new THREE.Group(); pump.position.set(0, 0.155, -0.54); g.add(pump);
    ms(pump, sideGeo([[-0.16, 0.09], [0.18, 0.09], [0.24, 0.055], [0.24, -0.07], [0.17, -0.105], [-0.16, -0.105], [-0.22, -0.07], [-0.22, 0.055]], 0.28, 0.035), M.wood, 0, 0, 0);
    for (var i = 0; i < 5; i++) ms(pump, new THREE.BoxGeometry(0.295, 0.022, 0.022), M.grip, 0, 0.0, -0.12 + i * 0.06);
    // shell saddle on the visible left side
    [-0.05, 0.02, 0.09].forEach(function (zz, j) {
      ms(g, latheZ([[0, 0], [0.027, 0], [0.03, 0.012], [0.03, 0.085], [0.026, 0.095], [0, 0.095]], 8), M.red, -0.108, 0.1, -0.12 + zz);
      ms(g, latheZ([[0, 0], [0.032, 0], [0.032, 0.025], [0, 0.025]], 8), M.brass, -0.108, 0.1, -0.125 + zz);
    });
    // grip + trigger guard
    ms(g, sideGeo([[-0.25, 0.05], [-0.13, 0.05], [-0.14, -0.04], [-0.27, -0.24], [-0.39, -0.2], [-0.31, -0.04]], 0.115, 0.022), M.wood, 0, 0.03, 0.015);
    ms(g, tube([[-0.14, 0.04, 0.01], [-0.15, -0.03, 0.03], [-0.09, -0.055, 0.04], [-0.035, -0.02, 0.03], [-0.02, 0.045, 0.0]], 0.014, 10), M.brass, 0, 0.07, 0);
    ms(g, sideGeo([[-0.11, 0.03], [-0.085, 0.03], [-0.085, -0.02], [-0.112, -0.042], [-0.122, -0.005]], 0.03, 0.005), M.dark, 0, 0.07, 0.035);
    // heat glow sight bead at muzzle
    ms(g, new THREE.SphereGeometry(0.014, 6, 5), M.heat, 0, 0.235, 0.56 * 0 + 0.02, 0, 0, 0);
    // right hand on the stock grip, left hand riding the pump fore-end
    addArm(g, [0.32, -0.62, 0.64], [0.11, -0.17, 0.38], 0.07, 0.05, [0.0, -0.06, 0.26], { side: 1 });
    addArm(pump, [-0.32, -0.64, 0.52], [-0.11, -0.19, 0.12], 0.07, 0.048, [0.0, -0.09, 0.02], { side: -1 });
    var flash = addFlash(g, 0, 0.16, -1.06, 0.7);
    return { root: root, refs: { flash: flash, pump: pump, pumpZ: -0.54 }, muzzle: new THREE.Vector3(0, 0.16, -1.06) };
  }

  function buildVulcan() {
    var root = new THREE.Group(), g = new THREE.Group(); root.add(g);
    // main barrel housing
    ms(g, latheZ([[0.0, 0], [0.13, 0], [0.165, 0.05], [0.17, 0.2], [0.14, 0.3], [0.145, 0.38], [0.175, 0.46], [0.16, 0.56], [0.095, 0.62], [0.0, 0.62]], 12), M.steel, 0, 0.065, -0.02);
    // cooling fins
    [-0.1, -0.18, -0.26, -0.34].forEach(function (zz, j) {
      ms(g, new THREE.TorusGeometry(0.176, 0.019, 5, 14), j % 2 ? M.brass : M.dark, 0, 0.065, zz);
    });
    // glowing side coils (visible camera-facing side)
    [-0.11, -0.21, -0.31].forEach(function (zz) { ms(g, new THREE.BoxGeometry(0.025, 0.035, 0.055), M.heat, -0.163, 0.105, zz); });
    // rotating six-barrel cluster
    var spin = new THREE.Group(); spin.position.set(0, 0.065, -0.56); g.add(spin);
    for (var b = 0; b < 6; b++) {
      var a = b / 6 * Math.PI * 2;
      var bx = Math.cos(a) * 0.068, by = Math.sin(a) * 0.068;
      ms(spin, latheZ([[0.0, 0], [0.026, 0], [0.03, 0.03], [0.03, 0.48], [0.036, 0.5], [0.036, 0.53], [0.02, 0.53]], 7), M.dark, bx, by, 0);
    }
    ms(spin, latheZ([[0, 0], [0.036, 0], [0.04, 0.04], [0.04, 0.46], [0.0, 0.46]], 8), M.brass, 0, 0, 0);
    // front shroud + muzzle collar
    ms(g, latheZ([[0.1, 0], [0.135, 0], [0.135, 0.07], [0.115, 0.1], [0.09, 0.1]], 12), M.steel, 0, 0.065, -0.92);
    ms(g, new THREE.TorusGeometry(0.125, 0.022, 6, 14), M.brass, 0, 0.065, -0.995);
    // carry handle
    ms(g, tube([[0, 0.235, -0.1], [0, 0.3, -0.22], [0, 0.3, -0.56], [0, 0.23, -0.7]], 0.024, 14), M.dark, 0, 0.03, 0);
    // big glowing power drum on the left side
    var drum = new THREE.Group(); drum.position.set(-0.2, 0.03, -0.25); drum.rotation.y = Math.PI / 2; g.add(drum);
    ms(drum, latheZ([[0.0, 0], [0.115, 0], [0.135, 0.03], [0.135, 0.22], [0.105, 0.26], [0.0, 0.26]], 12), M.dark, 0, 0, 0);
    ms(drum, new THREE.TorusGeometry(0.136, 0.022, 5, 14), M.brass, 0, 0, -0.045);
    ms(drum, new THREE.TorusGeometry(0.136, 0.022, 5, 14), M.brass, 0, 0, -0.225);
    ms(g, new THREE.CircleGeometry(0.09, 14), M.cool, -0.468, 0.03, -0.25, 0, -Math.PI / 2, 0);
    ms(g, new THREE.TorusGeometry(0.1, 0.02, 5, 14), M.steel, -0.466, 0.03, -0.25, 0, Math.PI / 2, 0);
    // cables
    ms(g, tube([[-0.33, 0.14, -0.21], [-0.24, 0.2, -0.14], [-0.14, 0.19, -0.08]], 0.022, 10), M.heat, 0, 0, 0);
    ms(g, tube([[-0.32, -0.04, -0.27], [-0.25, -0.08, -0.16], [-0.13, -0.06, -0.08]], 0.026, 10), M.dark, 0, 0, 0);
    // grip + trigger housing
    ms(g, sideGeo([[-0.11, 0.02], [0.04, 0.02], [0.03, -0.06], [-0.07, -0.29], [-0.22, -0.27], [-0.17, -0.09], [-0.14, -0.02]], 0.105, 0.02), M.grip, 0, 0.0, 0.02);
    ms(g, sideGeo([[-0.16, 0.02], [0.09, 0.0], [0.12, 0.06], [-0.12, 0.08]], 0.13, 0.02), M.dark, 0, 0.03, 0.02);
    ms(g, tube([[-0.03, -0.025, 0.0], [-0.04, -0.07, 0.02], [-0.01, -0.085, 0.03], [0.02, -0.05, 0.02], [0.025, 0.005, 0.0]], 0.012, 10), M.brass, 0, 0.09, 0);
    // right hand on the grip, left hand supporting the barrel housing
    addArm(g, [0.3, -0.6, 0.46], [0.1, -0.16, 0.2], 0.07, 0.05, [0.0, -0.08, 0.10], { side: 1 });
    addArm(g, [-0.32, -0.64, 0.32], [-0.11, -0.18, -0.18], 0.07, 0.048, [0.0, -0.09, -0.34], { side: -1 });
    var flash = addFlash(g, 0, 0.065, -1.04, 0.42);
    return { root: root, refs: { flash: flash, spin: spin }, muzzle: new THREE.Vector3(0, 0.065, -1.04) };
  }

  W.build = function () {
    initMats();
    var scene = new THREE.Scene();
    var camera = new THREE.PerspectiveCamera(50, 1.5, 0.02, 8);
    var hemi = new THREE.HemisphereLight(0xfff2e0, 0x5a3a2a, 1.5); scene.add(hemi);
    var key = new THREE.DirectionalLight(0xfff4de, 2.3); key.position.set(-1.6, 2.4, 1.8); scene.add(key);
    var rim = new THREE.DirectionalLight(0xff9a4a, 1.15); rim.position.set(1.8, -0.4, -1.4); scene.add(rim);
    var warm = new THREE.PointLight(0xff9a4a, 1.1, 4.5, 1.4); warm.position.set(-0.35, 0.0, -0.7); scene.add(warm);
    var models = [];
    [buildRivet, buildBreacher, buildVulcan].forEach(function (fn, i) {
      var m = fn();
      T.mergeRigid(m.root, m.refs.ind ? [m.refs.ind] : []);
      m.root.visible = i === 0; m.root.scale.setScalar(W.LIST[i].scale || 1); scene.add(m.root);
      models.push({ root: m.root, refs: m.refs, muzzle: m.muzzle, def: W.LIST[i] });
    });
    W.scene = scene; W.camera = camera; W.models = models;
    W.st = { active: 0, recoil: 0, flashT: 0, pumpT: 0, spin: 0, lower: 0, swayX: 0, swayY: 0, t: 0, bob: 0 };
    setWeapon(0, true);
    W.flashLight = new THREE.PointLight(0xffb050, 0, 4.0, 1.5); scene.add(W.flashLight);
    return W;
  };

  function setWeapon(i, instant) {
    var st = W.st;
    st.active = i; st.recoil = 0; st.flashT = 0; st.pumpT = 0;
    W.models.forEach(function (m, j) { m.root.visible = j === i; if (m.refs.flash) { m.refs.flash.core.visible = false; m.refs.flash.halo.visible = false; } });
    st.lower = instant ? 0 : 1;
  }
  W.setWeapon = setWeapon;
  W.activeIndex = function () { return W.st.active; };
  W.fire = function (i) {
    var st = W.st, m = W.models[st.active]; if (!m) return;
    st.recoil = m.def.recoil; st.flashT = 0.052;
    if (m.def.id === "breacher") st.pumpT = 0.62;
    var fl = m.refs.flash;
    fl.core.material.rotation = Math.random() * Math.PI * 2;
    var s = fl.scale * (0.85 + Math.random() * 0.45);
    fl.core.scale.set(s * 1.15, s, 1); fl.halo.scale.set(s * 2.0, s * 2.0, 1);
    fl.core.visible = fl.halo.visible = true;
  };
  W.setAspect = function (aspect) { if (W.camera) { W.camera.aspect = aspect; W.camera.updateProjectionMatrix(); } };
  W.update = function (dt, o) {
    if (!W.st) return;
    var st = W.st, m = W.models[st.active]; if (!m) return;
    o = o || {};
    st.t += dt;
    st.recoil = Math.max(0, st.recoil - dt * 6.8);
    var rec = st.recoil * st.recoil;
    st.flashT -= dt; st.pumpT = Math.max(0, st.pumpT - dt);
    st.lower = Math.max(0, st.lower - dt * 5.2);
    if (o.instantSwitch) st.lower = 0;
    // look sway
    var tx = clamp(-(o.lookDX || 0) * 0.00045, -0.035, 0.035), ty = clamp((o.lookDY || 0) * 0.00045, -0.03, 0.03);
    st.swayX += (tx - st.swayX) * Math.min(1, dt * 9); st.swayY += (ty - st.swayY) * Math.min(1, dt * 9);
    var mv = o.moving ? 1 : 0.15;
    st.bob += dt * (o.bobRate || 7.5) * (o.moving ? 1 : 0.25);
    var bobX = Math.sin(st.bob) * 0.013 * mv, bobY = Math.abs(Math.cos(st.bob)) * 0.012 * mv;
    var breathe = Math.sin(st.t * 1.4) * 0.004;
    var lower = st.lower * st.lower * 0.42;
    var b = m.def.basePos, r = m.def.baseRot;
    m.root.position.set(b[0] + bobX + st.swayX + (o.speedFov || 0) * 0.004, b[1] + bobY + breathe + st.swayY - lower - rec * 0.008, b[2] + rec * 0.07 + (o.rollVis ? 0 : 0));
    m.root.rotation.set(r[0] + rec * 0.115 + st.swayY * 0.9 + st.lower * 0.38, r[1] + st.swayX * 1.4, r[2] + bobX * 1.4 + st.swayX * 0.9 - st.lower * 0.32);
    // flashes
    var fl = m.refs.flash;
    var on = st.flashT > 0;
    fl.core.visible = fl.halo.visible = on;
    if (on) {
      var op = Math.min(1, st.flashT / 0.035); fl.core.material.opacity = 0.95 * op; fl.halo.material.opacity = 0.65 * op;
    }
    W.flashLight.intensity = on ? 2.6 * Math.min(1, st.flashT / 0.035) : 0;
    var wp = m.muzzle; W.flashLight.position.set(m.root.position.x + wp.x, m.root.position.y + wp.y, m.root.position.z + wp.z - 0.1);
    // per weapon animation
    if (m.refs.spin) {
      var sp = o.spin || 0; st.spin += (sp - st.spin) * Math.min(1, dt * 6);
      m.refs.spin.rotation.z -= dt * (1.2 + st.spin * 34);
    }
    if (m.refs.pump) {
      // pump cycle: rapid back, slow forward, after the shot
      var k = 0;
      if (st.pumpT > 0 && st.pumpT < 0.52) { var u = (0.52 - st.pumpT) / 0.3; k = Math.sin(Math.min(1, u) * Math.PI); }
      m.refs.pump.position.z = m.refs.pumpZ + k * 0.105;
    }
    if (m.refs.ind) {
      m.refs.ind.material.emissiveIntensity = 1.8 + Math.sin(st.t * 5) * 0.45 + (on ? 2 : 0);
    }
    if (W.models[0].refs.ind) W.models[0].refs.ind.scale.setScalar(1 + (st.flashT > 0 ? 1 : 0) * 0.35);
    M.heat.emissiveIntensity = 1.8 + (o.spin || 0) * 1.8 + (on ? 1.6 : 0);
  };
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  W.dispose = function () {
    if (W.scene) W.scene.traverse(function (o) { if (o.geometry) o.geometry.dispose(); });
    for (var k in M) if (M[k] && M[k].dispose) M[k].dispose();
    W.models = []; W.st = null;
  };
})();
