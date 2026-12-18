/* Ironwake — original multi-part enemy models, built from extruded, lathed and
   lofted shapes. Every creature is an articulated rig, not a stack of cubes. */
(function () {
  "use strict";
  var IW = window.IW = window.IW || {};
  var T = IW.Tex, THREE = window.THREE;
  var EM = IW.EnemyModels = {};

  var geos = {}, g = {};
  function GG(key, make) { return geos[key] || (geos[key] = make()); }
  function ext(key, pts, depth, bevel) {
    return GG(key, function () {
      var s = new THREE.Shape();
      for (var i = 0; i < pts.length; i++) { if (i) s.lineTo(pts[i][0], pts[i][1]); else s.moveTo(pts[i][0], pts[i][1]); }
      s.closePath();
      var b = bevel == null ? 0.03 : bevel;
      var g = new THREE.ExtrudeGeometry(s, { depth: depth, bevelEnabled: b > 0, bevelSize: b, bevelThickness: b, bevelSegments: 1, steps: 1 });
      g.translate(0, 0, -depth / 2); g.computeVertexNormals(); return g;
    });
  }
  function lat(key, pts, seg) {
    return GG(key, function () { return new THREE.LatheGeometry(pts.map(function (p) { return new THREE.Vector2(p[0], p[1]); }), seg || 10); });
  }
  function limb(key, rTop, rBot, len, seg) {
    return GG(key, function () { var g = new THREE.CylinderGeometry(rTop, rBot, len, seg || 6, 1); g.translate(0, -len / 2, 0); return g; });
  }
  function cone(key, r, len, seg) { return GG(key, function () { return new THREE.ConeGeometry(r, len, seg || 5, 1); }); }
  function ball(key, r, ws, hs) { return GG(key, function () { return new THREE.SphereGeometry(r, ws || 8, hs || 6); }); }
  function tor(key, r, t, rs, ts, arc) { return GG(key, function () { return new THREE.TorusGeometry(r, t, rs || 5, ts || 12, arc || Math.PI * 2); }); }
  function disc(key, r, seg) { return GG(key, function () { return new THREE.CircleGeometry(r, seg || 14); }); }

  function mk(parent, geo, mat, x, y, z, rx, ry, rz, sx, sy, sz) {
    var m = new THREE.Mesh(geo, mat);
    m.position.set(x || 0, y || 0, z || 0);
    m.rotation.set(rx || 0, ry || 0, rz || 0);
    if (sx != null) m.scale.set(sx, sy == null ? sx : sy, sz == null ? sx : sz);
    parent.add(m); return m;
  }
  function grp(parent, x, y, z) { var g = new THREE.Group(); g.position.set(x || 0, y || 0, z || 0); if (parent) parent.add(g); return g; }

  function makeMats(clones, emitters) {
    var mats = {}, flash = [];
    for (var name in clones) {
      if (!Object.prototype.hasOwnProperty.call(clones, name)) continue;
      var c = clones[name];
      var m = T.cloneMat(T.mat(c[0], c[1] || null));
      m.userData = { baseE: T.getEmissive(m), baseI: m.emissiveIntensity || 0 };
      mats[name] = m; flash.push(m);
    }
    for (var en in emitters) {
      if (!Object.prototype.hasOwnProperty.call(emitters, en)) continue;
      var e = emitters[en];
      var em = T.std({ color: e[1] || 0x000000, emissive: e[0], emissiveIntensity: e[2] == null ? 2 : e[2], roughness: 0.4, metalness: 0.1 });
      em.userData = { baseE: T.getEmissive(em), baseI: em.emissiveIntensity, alwaysGlow: true };
      mats[en] = em;
    }
    return { mats: mats, flash: flash };
  }
  function disposeSet(set) {
    var seen = [];
    for (var k in set.mats) if (Object.prototype.hasOwnProperty.call(set.mats, k)) {
      var m = set.mats[k]; if (seen.indexOf(m) === -1) { seen.push(m); m.dispose(); }
    }
    for (var i = 0; i < set.flash.length; i++) set.flash[i].dispose();
  }

  /* ------------------------------------------------------------------ HUSK */
  function buildHusk() {
    var ms = makeMats(
      { hide: ["hideAsh", { emissive: 0x3a1206, emissiveIntensity: 0.35 }], bone: ["ivory", { color: 0xb9ac8d }], dark: ["gunMetal", { color: 0x3a3330 }] },
      { eye: [0xff8a2a, 0xffc070, 2.5], seam: [0xff5a14, 0xff8a2a, 1.5] }
    );
    var M = ms.mats;
    var root = g.makeRoot(), rig = grp(root, 0, 0, 0);
    var P = { root: root, rig: rig, mats: M, set: ms, flashMats: ms.flash };
    // legs
    ["L", "R"].forEach(function (sd, i) {
      var s = i === 0 ? -1 : 1;
      var hip = grp(rig, s * 0.24, 0.88, 0), knee = grp(hip, 0, -0.4, 0.02);
      mk(hip, limb("huskThigh", 0.17, 0.12, 0.42, 7), M.hide, 0, 0.02, 0, -0.28, 0, 0);
      mk(hip, ext("huskThighPlate", [[-0.1, 0.1], [0.1, 0.1], [0.13, -0.08], [0.04, -0.2], [-0.08, -0.12]], 0.2, 0.03), M.dark, s * 0.06, -0.16, 0.05, 0, 0, s * 0.2);
      mk(knee, limb("huskShin", 0.115, 0.085, 0.4, 7), M.hide, 0, 0.02, 0, 0.5, 0, 0);
      mk(knee, ext("huskShinGuard", [[-0.07, 0.12], [0.07, 0.12], [0.09, -0.1], [0.0, -0.2], [-0.09, -0.1]], 0.16, 0.025), M.dark, 0, -0.2, 0.07, 0.5, 0, 0);
      mk(knee, ext("huskFoot", [[-0.09, 0.04], [0.09, 0.04], [0.15, -0.08], [0.09, -0.03], [-0.07, -0.03]], 0.2, 0.025), M.bone, 0, -0.38, 0.07, 1.35, 0, 0);
      mk(knee, ext("huskToeClaw", [[-0.03, 0.03], [0.03, 0.03], [0.0, -0.12]], 0.07, 0.015), M.bone, 0.05, -0.44, 0.2, 1.35, 0, 0);
      P["hip" + sd] = hip; P["knee" + sd] = knee;
    });
    // tattered waist wrap breaks up the silhouette
    mk(rig, ext("huskSkirt", [[-0.34, 0.12], [0.34, 0.12], [0.42, -0.16], [0.22, -0.34], [0.06, -0.2], [-0.1, -0.36], [-0.3, -0.18], [-0.42, -0.12]], 0.46, 0.04), M.dark, 0, 0.98, 0.02);
    // hunched torso
    var spine = grp(rig, 0, 1.13, 0.03); spine.rotation.x = 0.16; P.spine = spine;
    mk(spine, ext("huskTorso", [[-0.3, -0.42], [0.3, -0.42], [0.44, -0.22], [0.5, 0.12], [0.42, 0.38], [0.2, 0.5], [-0.2, 0.5], [-0.42, 0.36], [-0.5, 0.1], [-0.4, -0.18]], 0.46, 0.07), M.hide, 0, 0, 0);
    // charred chest plate with a molten furnace crack down the middle
    mk(spine, ext("huskChestPlate", [[-0.26, 0.3], [0.26, 0.3], [0.34, 0.06], [0.2, -0.2], [0.0, -0.3], [-0.2, -0.2], [-0.34, 0.06]], 0.14, 0.035), M.dark, 0, 0.06, 0.26);
    mk(spine, ext("huskChestGlow", [[-0.07, 0.14], [0.07, 0.14], [0.11, 0.0], [0.0, -0.16], [-0.11, 0.0]], 0.05, 0.012), M.seam, 0, 0.06, 0.335);
    [-1, 1].forEach(function (s) {
      mk(spine, ext("huskSeam", [[-0.025, 0.16], [0.025, 0.16], [0.02, -0.16], [-0.02, -0.16]], 0.04, 0.008), M.seam, s * 0.17, 0.06, 0.33, 0, 0, s * -0.35);
    });
    // rib bones on the flanks (smaller, layered)
    [-1, 1].forEach(function (s) {
      for (var r = 0; r < 3; r++) {
        mk(spine, ext("huskRib", [[-0.11, 0.035], [0.11, 0.035], [0.08, -0.03], [0.0, -0.055], [-0.08, -0.03]], 0.07, 0.016), M.bone, s * 0.3, 0.14 - r * 0.13, 0.17, 0, s * 0.5, s * -0.25);
      }
    });
    // glowing spine embers on the back
    for (var b = 0; b < 4; b++) mk(spine, ext("huskBackEmber", [[-0.05, 0.04], [0.05, 0.04], [0.03, -0.04], [-0.03, -0.04]], 0.05, 0.012), M.seam, 0, 0.3 - b * 0.17, -0.25, 0, 0, 0);
    // shoulder knobs + arms
    ["L", "R"].forEach(function (sd, i) {
      var s = i === 0 ? -1 : 1;
      var arm = grp(spine, s * 0.54, 0.28, 0.02), elbow = grp(arm, 0, -0.46, 0.02);
      mk(arm, lat("huskPauldron", [[0.1, -0.08], [0.23, -0.02], [0.25, 0.14], [0.13, 0.22], [0.0, 0.2]], 8), M.dark, 0, 0.02, 0);
      mk(arm, cone("huskShoulderSpike", 0.085, 0.42, 6), M.bone, s * 0.12, 0.2, -0.04, -0.2, 0, s * -0.85);
      mk(arm, cone("huskShoulderSpike2", 0.06, 0.28, 5), M.bone, s * 0.2, 0.1, 0.02, 0, 0, s * -1.15);
      mk(arm, limb("huskUpper", 0.15, 0.11, 0.48, 7), M.hide, 0, 0, 0);
      mk(arm, ext("huskArmSeam", [[-0.02, 0.14], [0.02, 0.14], [0.018, -0.14], [-0.018, -0.14]], 0.03, 0.006), M.seam, s * 0.11, -0.22, 0.03);
      mk(elbow, limb("huskFore", 0.11, 0.15, 0.5, 7), M.hide, 0, 0, 0);
      mk(elbow, ext("huskBracer", [[-0.13, 0.14], [0.13, 0.14], [0.16, -0.06], [0.08, -0.22], [-0.08, -0.22], [-0.16, -0.06]], 0.2, 0.03), M.dark, 0, -0.26, 0.02);
      mk(elbow, ext("huskBlade", [[-0.11, 0.03], [0.11, 0.03], [0.09, -0.2], [0.02, -0.42], [-0.05, -0.24], [-0.1, -0.1]], 0.09, 0.025), M.bone, 0, -0.46, 0.03);
      mk(elbow, ext("huskClaw", [[-0.025, 0.02], [0.025, 0.02], [0.0, -0.16]], 0.05, 0.012), M.bone, s * 0.06, -0.44, 0.09, 0.2, 0, s * -0.25);
      P["arm" + sd] = arm; P["elbow" + sd] = elbow;
    });
    // head
    var head = grp(spine, 0, 0.52, 0.3); head.rotation.x = -0.1; P.head = head;
    mk(head, limb("huskNeck", 0.12, 0.15, 0.16, 7), M.hide, 0, -0.1, -0.06);
    mk(head, ext("huskSkull", [[-0.18, -0.14], [0.18, -0.14], [0.23, 0.0], [0.16, 0.18], [0.0, 0.25], [-0.16, 0.18], [-0.23, 0.02]], 0.32, 0.055), M.hide, 0, 0, 0);
    mk(head, ext("huskBrow", [[-0.2, 0.1], [0.2, 0.1], [0.15, 0.02], [-0.15, 0.02]], 0.1, 0.02), M.dark, 0, 0.06, 0.16);
    mk(head, ext("huskJaw", [[-0.13, 0.05], [0.13, 0.05], [0.09, -0.06], [0.0, -0.1], [-0.09, -0.06]], 0.2, 0.02), M.bone, 0, -0.18, 0.07);
    for (var tt = -2; tt <= 2; tt++) mk(head, cone("huskTooth", 0.022, 0.09, 4), M.bone, tt * 0.045, -0.13, 0.16, Math.PI, 0, 0);
    [-1, 1].forEach(function (s) {
      mk(head, cone("huskTusk", 0.04, 0.17, 5), M.bone, s * 0.12, -0.2, 0.18, -1.25, 0, s * 0.15);
      mk(head, cone("huskHorn", 0.08, 0.52, 6), M.bone, s * 0.22, 0.2, -0.06, -0.5, 0, s * -0.78);
      mk(head, ext("huskEye", [[-0.075, -0.026], [0.075, -0.026], [0.075, 0.026], [-0.075, 0.026]], 0.04, 0.01), M.eye, s * 0.1, 0.035, 0.19, 0, 0, s * -0.32);
    });
    P.root.scale.setScalar(1);
    var dispose = function () { disposeSet(ms); };
    return { kind: "husk", parts: P, root: root, dispose: dispose, eyeMats: [M.eye] };
  }

  /* ---------------------------------------------------------------- SPITTER */
  function buildSpitter() {
    var ms = makeMats({ sac: ["spitterSac", { emissive: 0x3a5a14, emissiveIntensity: 0.5 }], dark: ["gunMetal", { color: 0x3f4430 }], bone: ["ivory"] }, { iris: [0xb8ff4a, 0xc8ff5a, 2.0], pupil: [0x101408, 0x000000, 0] });
    // iris is an emitter; pupil should not glow, build separate flat material below
    ms.mats.pupil = new THREE.MeshBasicMaterial({ color: 0x0b0f08 }); ms.mats.pupil.userData = { baseE: 0, baseI: 0, alwaysGlow: true };
    var M = ms.mats;
    var root = g.makeRoot(), rig = grp(root, 0, 1.55, 0);
    var P = { root: root, rig: rig, mats: M, set: ms, flashMats: ms.flash };
    var body = grp(rig, 0, 0.15, 0); P.body = body;
    mk(body, lat("spitSac", [[0.08, -0.72], [0.3, -0.58], [0.52, -0.28], [0.59, 0.08], [0.52, 0.42], [0.34, 0.68], [0.12, 0.82]], 11), M.sac, 0, 0, 0);
    mk(body, tor("spitSocket", 0.27, 0.075, 6, 14), M.dark, 0, 0.08, 0.55);
    var eye = grp(body, 0, 0.08, 0.56); P.eye = eye;
    mk(eye, ball("spitEyeball", 0.21, 10, 8), M.bone, 0, 0, 0.04, 0, 0, 0, 1, 1, 0.75);
    mk(eye, disc("spitIris", 0.12, 12), M.iris, 0, 0, 0.205);
    mk(eye, ext("spitPupil", [[-0.032, -0.1], [0.032, -0.1], [0.032, 0.1], [-0.032, 0.1]], 0.02, 0.006), M.pupil, 0, 0, 0.22);
    // crown spikes
    for (var i = 0; i < 3; i++) {
      var a = (i - 1) * 0.52;
      mk(body, cone("spitCrown", 0.13, 0.66, 5), M.sac, Math.sin(a) * 0.26, 0.82 + Math.cos(a) * 0.08, -0.03, -0.25, 0, -a * 0.8);
    }
    // side fins
    [-1, 1].forEach(function (s) {
      var f = grp(body, s * 0.46, 0.16, 0.0); P["fin" + (s < 0 ? "L" : "R")] = f;
      mk(f, ext("spitFin", [[0, 0.12], [0.5, 0.3], [0.82, 0.04], [0.64, -0.3], [0.34, -0.24], [0.05, -0.14]], 0.07, 0.025), M.sac, 0, 0, 0, 0, 0, 0, s, 1, 1);
      mk(f, cone("spitFinTip", 0.06, 0.24, 5), M.bone, s * 0.5, 0.24, 0, 0, 0, s * -0.7);
    });
    // hanging tentacles
    P.tents = [];
    [[-0.24, -0.36, 0.12], [0.24, -0.36, 0.12], [-0.16, -0.42, -0.16], [0.16, -0.42, -0.16]].forEach(function (p, j) {
      var t = grp(body, p[0], p[1], p[2]); P.tents.push(t);
      mk(t, limb("spitTent" + (j % 2), 0.085, 0.02, 0.5 + (j % 2) * 0.16, 5), M.sac, 0, 0, 0, 0, 0, 0);
    });
    P.muzzle = new THREE.Object3D(); P.muzzle.position.set(0, -0.35, 0.4); body.add(P.muzzle);
    return { kind: "spitter", parts: P, root: root, dispose: function () { ms.mats.pupil.dispose(); disableExtra(ms); disposeSet(ms); }, eyeMats: [M.iris] };
  }
  function disableExtra(ms) { ms.mats.pupil.disposed = true; }
  // guard disposal against non-standard materials
  var _oldDispose = disposeSet;
  disposeSet = function (set) {
    var seen = [];
    for (var k in set.mats) if (Object.prototype.hasOwnProperty.call(set.mats, k)) {
      var m = set.mats[k]; if (seen.indexOf(m) === -1) { seen.push(m); try { if (!m.disposed) m.dispose(); } catch (e) {} }
    }
    for (var i = 0; i < set.flash.length; i++) if (seen.indexOf(set.flash[i]) === -1) set.flash[i].dispose();
  };

  /* ----------------------------------------------------------------- BRUTE */
  function buildBrute() {
    var ms = makeMats({ plate: ["brutePlate"], dark: ["gunMetal", { color: 0x4f4a45 }], brass: ["brass"] }, { eye: [0xff7a22, 0xffb050, 2.3], core: [0xff6a1a, 0xffb050, 2.0], seam: [0xff5a14, 0xff9a3a, 1.4] });
    var M = ms.mats;
    var root = g.makeRoot(), rig = grp(root, 0, 0, 0);
    var P = { root: root, rig: rig, mats: M, set: ms, flashMats: ms.flash };
    ["L", "R"].forEach(function (sd, i) {
      var s = i === 0 ? -1 : 1;
      var hip = grp(rig, s * 0.48, 0.86, 0), knee = grp(hip, 0, -0.42, 0.02);
      mk(hip, limb("bruteThigh", 0.27, 0.22, 0.46, 6), M.plate, 0, 0, 0);
      mk(hip, ext("bruteLegSeam", [[-0.035, 0.14], [0.035, 0.14], [0.03, -0.14], [-0.03, -0.14]], 0.05, 0.012), M.seam, 0, -0.22, 0.24);
      mk(knee, limb("bruteShin", 0.22, 0.27, 0.42, 6), M.plate, 0, 0, 0);
      mk(knee, ext("bruteShinSeam", [[-0.03, 0.12], [0.03, 0.12], [0.025, -0.12], [-0.025, -0.12]], 0.05, 0.01), M.seam, 0, -0.2, 0.27);
      mk(knee, ext("bruteFoot", [[-0.22, 0.12], [0.22, 0.12], [0.3, -0.12], [-0.18, -0.12]], 0.44, 0.045), M.dark, 0, -0.38, 0.12, 1.25, 0, 0);
      P["hip" + sd] = hip; P["knee" + sd] = knee;
    });
    var spine = grp(rig, 0, 1.72, 0); P.spine = spine;
    mk(spine, ext("bruteTorso", [[-0.68, -0.6], [0.68, -0.6], [0.9, -0.24], [1.0, 0.32], [0.72, 0.68], [0.22, 0.82], [-0.22, 0.82], [-0.72, 0.68], [-1.0, 0.32], [-0.9, -0.24]], 0.94, 0.1), M.plate, 0, 0, 0);
    // furnace chest: dark iron frame, glowing mouth, two grate bars (in front of the torso face)
    mk(spine, tor("bruteFrame", 0.4, 0.11, 6, 14), M.dark, 0, 0.06, 0.6);
    mk(spine, disc("bruteMouth", 0.37, 16), M.core, 0, 0.06, 0.6);
    [-0.16, 0.16].forEach(function (x) { mk(spine, ext("bruteBar", [[-0.04, 0.34], [0.04, 0.34], [0.04, -0.34], [-0.04, -0.34]], 0.05, 0.012), M.dark, x, 0.06, 0.645); });
    mk(spine, ext("bruteMouthLip", [[-0.42, 0.06], [0.42, 0.06], [0.34, -0.08], [-0.34, -0.08]], 0.1, 0.02), M.dark, 0, -0.36, 0.6);
    mk(spine, ext("bruteBelly", [[-0.44, 0.16], [0.44, 0.16], [0.36, -0.16], [0, -0.28], [-0.36, -0.16]], 0.16, 0.04), M.dark, 0, -0.55, 0.38);
    // shoulder towers
    [-1, 1].forEach(function (s) {
      mk(spine, lat("brutePauldron", [[0.24, -0.12], [0.52, 0.04], [0.58, 0.34], [0.42, 0.56], [0.16, 0.6], [0.0, 0.5]], 8), M.plate, s * 1.0, 0.38, 0);
      mk(spine, cone("bruteSpike", 0.15, 0.55, 5), M.brass, s * 1.14, 0.88, -0.05, 0, 0, s * -0.45);
      for (var vs = 0; vs < 3; vs++) mk(spine, ext("bruteVent", [[-0.12, 0.035], [0.12, 0.035], [0.1, -0.035], [-0.1, -0.035]], 0.06, 0.012), M.seam, s * 1.18, 0.5 - vs * 0.13, 0.42, 0, s * 0.5, 0);
    });
    // head (pushed forward so it clears the chest face)
    var head = grp(spine, 0, 1.04, 0.6); P.head = head;
    mk(head, ext("bruteHelm", [[-0.26, -0.24], [0.26, -0.24], [0.31, 0.04], [0.18, 0.32], [0, 0.42], [-0.18, 0.32], [-0.31, 0.04]], 0.36, 0.055), M.plate, 0, 0, 0);
    mk(head, ext("bruteBrow", [[-0.3, 0.09], [0.3, 0.09], [0.24, -0.02], [-0.24, -0.02]], 0.14, 0.02), M.dark, 0, 0.08, 0.2);
    [-1, 1].forEach(function (s) {
      mk(head, ext("bruteEye", [[-0.075, -0.032], [0.075, -0.032], [0.075, 0.032], [-0.075, 0.032]], 0.04, 0.01), M.eye, s * 0.125, -0.02, 0.225, 0, 0, s * -0.24);
      mk(head, cone("bruteHorn", 0.1, 0.55, 5), M.brass, s * 0.28, 0.28, -0.06, -0.35, 0, s * -0.8);
    });
    // heavy arms
    ["L", "R"].forEach(function (sd, i) {
      var s = i === 0 ? -1 : 1;
      var arm = grp(spine, s * 1.04, 0.38, 0.02), elbow = grp(arm, 0, -0.68, 0.02);
      mk(arm, limb("bruteUpper", 0.31, 0.25, 0.7, 7), M.plate, 0, 0, 0);
      mk(elbow, limb("bruteFore", 0.26, 0.36, 0.78, 7), M.plate, 0, 0, 0);
      mk(elbow, lat("bruteFist", [[0.2, -0.38], [0.42, -0.34], [0.48, -0.12], [0.44, 0.08], [0.24, 0.14], [0.1, 0.04]], 8), M.dark, 0, -0.78, 0.02);
      mk(elbow, cone("bruteKnuck", 0.11, 0.32, 5), M.brass, 0, -1.0, 0.28, 1.0, 0, 0);
      P["arm" + sd] = arm; P["elbow" + sd] = elbow;
    });
    // exhaust stacks
    [-1, 1].forEach(function (s) {
      mk(spine, lat("bruteStack", [[0.16, 0], [0.18, 0.1], [0.13, 0.55], [0.2, 0.72], [0.16, 0.78]], 7), M.dark, s * 0.52, 0.62, -0.45);
      mk(spine, ball("bruteStackGlow", 0.13, 6, 4), M.core, s * 0.52, 1.42, -0.45);
    });
    P.core = M.core; P.eye = M.eye;
    return { kind: "brute", parts: P, root: root, dispose: function () { disposeSet(ms); }, eyeMats: [M.eye, M.core] };
  }

  /* ------------------------------------------------------------------ BOSS */
  function buildBoss() {
    var ms = makeMats({ iron: ["bossIron"], dark: ["gunMetal", { color: 0x54504a }], brass: ["brass"], bone: ["ivory"] }, { eye: [0xff8a26, 0xffc060, 2.4], core: [0xff7a1e, 0xffd070, 2.4], seam: [0xff6a1a, 0xffb050, 1.6] });
    var M = ms.mats;
    var root = g.makeRoot(), rig = grp(root, 0, 0, 0);
    var P = { root: root, rig: rig, mats: M, set: ms, flashMats: ms.flash };
    // legs (pillars)
    ["L", "R"].forEach(function (sd, i) {
      var s = i === 0 ? -1 : 1;
      var hip = grp(rig, s * 0.82, 1.52, 0), knee = grp(hip, 0, -0.76, 0.04);
      mk(hip, limb("bossThigh", 0.46, 0.38, 0.8, 7), M.iron, 0, 0, 0);
      mk(hip, ext("bossLegSeam", [[-0.05, 0.24], [0.05, 0.24], [0.045, -0.24], [-0.045, -0.24]], 0.07, 0.015), M.seam, 0, -0.4, 0.4);
      mk(knee, limb("bossShin", 0.38, 0.48, 0.7, 7), M.iron, 0, 0, 0);
      mk(knee, ext("bossShinSeam", [[-0.045, 0.2], [0.045, 0.2], [0.04, -0.2], [-0.04, -0.2]], 0.07, 0.012), M.seam, 0, -0.34, 0.46);
      mk(knee, ext("bossFoot", [[-0.4, 0.24], [0.4, 0.24], [0.58, -0.2], [-0.32, -0.2]], 0.8, 0.07), M.dark, 0, -0.62, 0.2, 1.3, 0, 0);
      mk(knee, ext("bossToe", [[-0.2, 0.05], [0.2, 0.05], [0.12, -0.16], [-0.12, -0.16]], 0.5, 0.03), M.brass, 0, -0.78, 0.72, 0, 0, 0);
      P["hip" + sd] = hip; P["knee" + sd] = knee;
    });
    // waist skirt
    var spine = grp(rig, 0, 2.74, 0); P.spine = spine;
    mk(spine, ext("bossWaist", [[-0.86, 0.2], [0.86, 0.2], [1.02, -0.3], [0.56, -0.52], [-0.56, -0.52], [-1.02, -0.3]], 1.2, 0.08), M.iron, 0, -0.64, 0);
    // massive furnace torso
    mk(spine, ext("bossTorso", [[-1.04, -0.86], [1.04, -0.86], [1.42, -0.38], [1.56, 0.34], [1.18, 0.86], [0.36, 1.02], [-0.36, 1.02], [-1.18, 0.86], [-1.56, 0.34], [-1.42, -0.38]], 1.34, 0.13), M.iron, 0, 0, 0);
    mk(spine, ext("bossChestPlate", [[-0.9, 0.42], [0.9, 0.42], [0.72, 0.62], [-0.72, 0.62]], 0.2, 0.04), M.brass, 0, 0, 0.62);
    // furnace mouth + core + sliding grille
    mk(spine, tor("bossMouthFrame", 0.64, 0.14, 6, 16), M.dark, 0, 0.06, 0.8);
    var mouthGlow = mk(spine, disc("bossMouthGlow", 0.58, 16), M.core, 0, 0.06, 0.815); P.mouthGlow = mouthGlow;
    var coreGrp = grp(spine, 0, 0.06, 0.86); P.coreGrp = coreGrp;
    mk(coreGrp, lat("bossCore", [[0.0, -0.3], [0.2, -0.2], [0.29, 0.0], [0.2, 0.22], [0.0, 0.32]], 8), M.core, 0, 0, 0, Math.PI / 2, 0, 0);
    mk(coreGrp, tor("bossCoreRing", 0.39, 0.055, 5, 14), M.brass, 0, 0, 0);
    // sliding furnace grilles
    var gl = grp(spine, 0, 0.06, 0.9), gr = grp(spine, 0, 0.06, 0.9); P.grilleL = gl; P.grilleR = gr;
    mk(gl, ext("bossGrilleL", [[-0.56, 0.56], [0.02, 0.56], [0.02, -0.56], [-0.56, -0.56]], 0.07, 0.02), M.dark, 0, 0, 0);
    mk(gr, ext("bossGrilleR", [[-0.02, 0.56], [0.56, 0.56], [0.56, -0.56], [-0.02, -0.56]], 0.07, 0.02), M.dark, 0, 0, 0);
    [-0.34, 0, 0.34].forEach(function (x) {
      mk(gl, ext("bossBarL", [[-0.04, 0.46], [0.04, 0.46], [0.04, -0.46], [-0.04, -0.46]], 0.05, 0.012), M.brass, x, 0, 0.055);
      mk(gr, ext("bossBarR", [[-0.04, 0.46], [0.04, 0.46], [0.04, -0.46], [-0.04, -0.46]], 0.05, 0.012), M.brass, x, 0, 0.055);
    });
    // shoulder towers / chimneys
    [-1, 1].forEach(function (s) {
      mk(spine, lat("bossShoulder", [[0.42, -0.25], [0.84, 0.0], [0.9, 0.5], [0.66, 0.9], [0.34, 1.0], [0.16, 0.82]], 9), M.iron, s * 1.58, 0.58, 0);
      mk(spine, lat("bossChimney", [[0.22, 0], [0.27, 0.16], [0.19, 0.8], [0.3, 1.05], [0.24, 1.14]], 7), M.dark, s * 1.44, 1.36, -0.34);
      mk(spine, cone("bossShoulderHorn", 0.18, 0.95, 5), M.brass, s * 1.98, 1.26, -0.05, -0.1, 0, s * -0.62);
      for (var bv = 0; bv < 3; bv++) mk(spine, ext("bossVent", [[-0.2, 0.05], [0.2, 0.05], [0.16, -0.05], [-0.16, -0.05]], 0.08, 0.015), M.seam, s * 1.86, 0.74 - bv * 0.19, 0.62, 0, s * 0.55, 0);
    });
    // back furnace ring
    mk(spine, tor("bossHalo", 1.24, 0.11, 6, 20, Math.PI * 1.3), M.brass, 0, 0.75, -0.66, 0, 0, -Math.PI * 0.15);
    // head
    var head = grp(spine, 0, 1.42, 0.34); P.head = head;
    mk(head, ext("bossHead", [[-0.42, -0.38], [0.42, -0.38], [0.52, 0.02], [0.36, 0.44], [0.08, 0.64], [-0.08, 0.64], [-0.36, 0.44], [-0.52, 0.02]], 0.56, 0.08), M.iron, 0, 0, 0);
    mk(head, ext("bossVisor", [[-0.46, 0.1], [0.46, 0.1], [0.34, -0.08], [-0.34, -0.08]], 0.2, 0.035), M.dark, 0, 0.02, 0.3);
    mk(head, ext("bossMaw", [[-0.3, -0.14], [0.3, -0.14], [0.22, -0.34], [0.0, -0.42], [-0.22, -0.34]], 0.22, 0.035), M.brass, 0, -0.2, 0.28);
    [-1, 1].forEach(function (s) {
      mk(head, ext("bossEye", [[-0.1, -0.04], [0.1, -0.04], [0.1, 0.04], [-0.1, 0.04]], 0.06, 0.012), M.eye, s * 0.21, 0.03, 0.375, 0, 0, s * -0.22);
      mk(head, cone("bossHorn", 0.16, 1.05, 6), M.brass, s * 0.45, 0.52, -0.08, -0.25, 0, s * -0.82);
    });
    // crown spikes
    mk(head, cone("bossCrown", 0.1, 0.5, 5), M.brass, 0, 0.78, 0.06, 0.08, 0, 0);
    // arms
    ["L", "R"].forEach(function (sd, i) {
      var s = i === 0 ? -1 : 1;
      var arm = grp(spine, s * 1.62, 0.56, 0.03), elbow = grp(arm, 0, -1.0, 0.04);
      mk(arm, limb("bossUpper", 0.44, 0.36, 1.04, 8), M.iron, 0, 0, 0);
      mk(arm, ext("bossArmSeam", [[-0.055, 0.3], [0.055, 0.3], [0.05, -0.3], [-0.05, -0.3]], 0.07, 0.015), M.seam, s * 0.4, -0.5, 0.06, 0, 0, s * -0.12);
      mk(elbow, limb("bossFore", 0.36, 0.52, 1.24, 8), M.iron, 0, 0, 0);
      mk(elbow, ext("bossForeSeam", [[-0.05, 0.34], [0.05, 0.34], [0.045, -0.34], [-0.045, -0.34]], 0.07, 0.015), M.seam, s * 0.44, -0.6, 0.06, 0, 0, s * -0.1);
      mk(elbow, lat("bossFist", [[0.3, -0.6], [0.64, -0.52], [0.72, -0.18], [0.64, 0.14], [0.36, 0.24], [0.16, 0.08]], 9), M.dark, 0, -1.26, 0.03);
      mk(elbow, tor("bossCuff", 0.52, 0.075, 5, 12), M.brass, 0, -1.02, 0, Math.PI / 2, 0, 0);
      mk(elbow, cone("bossKnuck", 0.16, 0.42, 5), M.brass, 0, -1.56, 0.42, 1.05, 0, 0);
      P["arm" + sd] = arm; P["elbow" + sd] = elbow;
    });
    P.core = M.core; P.eye = M.eye; P.muzzle = new THREE.Object3D(); P.muzzle.position.set(0, 0.2, 1.0); spine.add(P.muzzle);
    P.emitters = [];
    for (var e = 0; e < 2; e++) {
      var sp = T.sprite(e ? 0xff8a30 : 0xffb050, 1.6, 0.6); sp.position.set(e ? 1.44 : -1.44, 5.0, -0.34); sp.material.userData = { owned: true };
      root.add(sp); P.emitters.push(sp);
    }
    return { kind: "boss", parts: P, root: root, dispose: function () { for (var i = 0; i < P.emitters.length; i++) P.emitters[i].material.dispose(); disposeSet(ms); }, eyeMats: [M.eye, M.core] };
  }

  function makeRoot() { var r = new THREE.Group(); return r; }
  g.makeRoot = makeRoot;

  EM.build = function (type) {
    var m = type === "spitter" ? buildSpitter() : type === "brute" ? buildBrute() : type === "boss" ? buildBoss() : buildHusk();
    var skip = (m.parts && m.parts.mouthGlow) ? [m.parts.mouthGlow] : [];
    var merged = T.mergeRigid(m.root, skip);
    if (merged.length) {
      var oldDispose = m.dispose;
      m.dispose = function () {
        if (oldDispose) oldDispose();
        for (var i = 0; i < merged.length; i++) merged[i].dispose();
      };
    }
    return m;
  };
  /* Expose a few geometry helpers for other modules (pickups, pools). */
  EM.helpers = { mk: mk, grp: grp, ext: ext, lat: lat, limb: limb, cone: cone, ball: ball, tor: tor, disc: disc };
})();
