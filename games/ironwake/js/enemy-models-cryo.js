/* Ironwake — Episode IV bestiary models: rime ghoul, shardling, glass acolyte,
   hailgunner, frost wisp, vault sentinel, and the two glass-winter bosses,
   The Glazier and The Architect. Original models built from the shared helpers. */
(function () {
  "use strict";
  var IW = window.IW = window.IW || {};
  var T = IW.Tex, THREE = window.THREE;
  var EM = IW.EnemyModels, H = EM.helpers;
  function mk(p, geo, mat, x, y, z, rx, ry, rz, sx, sy, sz) { return H.mk(p, geo, mat, x, y, z, rx, ry, rz, sx, sy, sz); }
  function grp(p, x, y, z) { return H.grp(p, x, y, z); }
  function ext(k, pts, d, b) { return H.ext(k, pts, d, b == null ? 0.03 : b); }
  function lat(k, pts, seg) { return H.lat(k, pts, seg || 10); }
  function limb(k, rt, rb, len, seg) { return H.limb(k, rt, rb, len, seg || 6); }
  function cone(k, r, len, seg) { return H.cone(k, r, len, seg || 5); }
  function ball(k, r, ws, hs) { return H.ball(k, r, ws || 8, hs || 6); }
  function tor(k, r, t, rs, ts, arc) { return H.tor(k, r, t, rs || 5, ts || 12, arc || Math.PI * 2); }
  function disc(k, r, seg) { return H.disc(k, r, seg || 14); }
  var octaGeo = null;
  function octa() { if (!octaGeo) octaGeo = new THREE.OctahedronGeometry(1, 0); return octaGeo; }

  function makeMats(clones, emitters) {
    var mats = {}, flash = [], k;
    for (k in clones) {
      if (!Object.prototype.hasOwnProperty.call(clones, k)) continue;
      var c = clones[k];
      var m = T.cloneMat(T.mat(c[0], c[1] || null));
      m.userData = { baseE: T.getEmissive(m), baseI: m.emissiveIntensity || 0 };
      mats[k] = m; flash.push(m);
    }
    for (k in emitters) {
      if (!Object.prototype.hasOwnProperty.call(emitters, k)) continue;
      var e = emitters[k];
      var em = T.std({ color: e[1] || 0x000000, emissive: e[0], emissiveIntensity: e[2] == null ? 2 : e[2], roughness: 0.4, metalness: 0.1 });
      em.userData = { baseE: T.getEmissive(em), baseI: em.emissiveIntensity, alwaysGlow: true };
      mats[k] = em;
    }
    return { mats: mats, flash: flash };
  }
  function disposeSet(set) {
    var seen = [];
    for (var k in set.mats) {
      if (!Object.prototype.hasOwnProperty.call(set.mats, k)) continue;
      var m = set.mats[k];
      if (seen.indexOf(m) === -1) { seen.push(m); try { m.dispose(); } catch (e) {} }
    }
    for (var i = 0; i < set.flash.length; i++) if (seen.indexOf(set.flash[i]) === -1) { try { set.flash[i].dispose(); } catch (e) {} }
  }
  function spriteOnto(parent, color, scale, op, x, y, z) {
    var sp = T.sprite(color, scale, op == null ? 0.6 : op);
    sp.position.set(x || 0, y || 0, z || 0);
    sp.material.userData = { owned: true };
    parent.add(sp);
    return sp;
  }
  function finalize(m) {
    var merged = T.mergeRigid(m.root, m.skip || []);
    if (merged.length) {
      var old = m.dispose;
      m.dispose = function () { if (old) old(); for (var i = 0; i < merged.length; i++) merged[i].dispose(); };
    }
    return m;
  }
  function makeRoot() { return new THREE.Group(); }

  /* ------------------------------------------------------------ RIME GHOUL (fiend rig) */
  function buildGhoul() {
    var k = "ghoul";
    var ms = makeMats(
      { hide: ["hideAsh", { color: 0x6e99ae }], plate: ["brutePlate", { color: 0x9fd6e8 }], bone: ["ivory", { color: 0xe2f8ff }], dark: ["gunMetal", { color: 0x2c3e4c }] },
      { eye: [0x6fdcff, 0xe8fbff, 2.6], seam: [0x48c8f4, 0xb0f0ff, 1.7] }
    );
    var M = ms.mats, root = makeRoot(), rig = grp(root, 0, 0, 0);
    var P = { root: root, rig: rig, mats: M, set: ms, flashMats: ms.flash, model: "fiend" };
    ["L", "R"].forEach(function (sd, i) {
      var s = i === 0 ? -1 : 1;
      var hip = grp(rig, s * 0.25, 0.96, 0), knee = grp(hip, 0, -0.48, 0.02);
      mk(hip, limb(k + "Thigh", 0.17, 0.13, 0.5, 7), M.hide, 0, 0, 0);
      mk(hip, ext(k + "HipIce", [[-0.12, 0.1], [0.12, 0.1], [0.08, -0.14], [0.0, -0.26], [-0.1, -0.08]], 0.2, 0.03), M.plate, s * 0.05, -0.2, 0.05);
      mk(knee, limb(k + "Shin", 0.12, 0.09, 0.48, 7), M.hide, 0, 0, 0);
      mk(knee, ext(k + "ShinIce", [[-0.08, 0.12], [0.08, 0.12], [0.07, -0.14], [0.0, -0.24], [-0.07, -0.12]], 0.16, 0.025), M.plate, 0, -0.24, 0.07);
      mk(knee, cone(k + "FootClaw", 0.07, 0.3, 5), M.bone, 0, -0.5, 0.2, 1.25, 0, 0);
      P["hip" + sd] = hip; P["knee" + sd] = knee;
    });
    mk(rig, ext(k + "Pelvis", [[-0.26, 0.14], [0.26, 0.14], [0.3, -0.04], [0.16, -0.22], [-0.16, -0.22], [-0.3, -0.04]], 0.34, 0.04), M.dark, 0, 0.98, 0);
    var spine = grp(rig, 0, 1.2, 0.02); spine.rotation.x = 0.2; P.spine = spine;
    mk(spine, ext(k + "Torso", [[-0.24, -0.34], [0.24, -0.34], [0.36, -0.12], [0.38, 0.26], [0.2, 0.5], [-0.2, 0.5], [-0.38, 0.26], [-0.36, -0.12]], 0.4, 0.06), M.hide, 0, 0, 0);
    mk(spine, ext(k + "ChestIce", [[-0.22, 0.26], [0.22, 0.26], [0.28, 0.04], [0.14, -0.18], [0, -0.26], [-0.14, -0.18], [-0.28, 0.04]], 0.14, 0.03), M.plate, 0, 0.06, 0.23);
    mk(spine, ext(k + "ChestCore", [[-0.05, 0.14], [0.05, 0.14], [0.07, 0.0], [0, -0.14], [-0.07, 0.0]], 0.05, 0.012), M.seam, 0, 0.06, 0.31);
    [-1, 1].forEach(function (s) {
      for (var r = 0; r < 3; r++) mk(spine, cone(k + "RibIce", 0.045, 0.24, 5), M.bone, s * 0.3, 0.22 - r * 0.12, 0.1, -0.5, 0, s * -0.9);
      mk(spine, cone(k + "BackShard", 0.07, 0.42, 5), M.plate, s * 0.18, 0.36, -0.22, -1.05, 0, s * -0.35);
    });
    var head = grp(spine, 0, 0.56, 0.14); head.rotation.x = -0.1; P.head = head;
    mk(head, ext(k + "Skull", [[-0.2, -0.16], [0.2, -0.16], [0.24, 0.04], [0.14, 0.26], [0, 0.34], [-0.14, 0.26], [-0.24, 0.04]], 0.28, 0.045), M.hide, 0, 0, 0);
    mk(head, ext(k + "Maw", [[-0.14, 0.02], [0.14, 0.02], [0.1, -0.14], [0, -0.2], [-0.1, -0.14]], 0.12, 0.02), M.dark, 0, -0.1, 0.15);
    [-1, 1].forEach(function (s) {
      mk(head, ball(k + "Eye", 0.05, 6, 5), M.eye, s * 0.11, 0.06, 0.15);
      mk(head, cone(k + "Fang", 0.026, 0.14, 4), M.bone, s * 0.08, -0.12, 0.2, Math.PI, 0, 0);
      mk(head, cone(k + "Horn", 0.06, 0.4, 5), M.plate, s * 0.16, 0.24, -0.04, -0.35, 0, s * -0.55);
    });
    ["L", "R"].forEach(function (sd, i) {
      var s = i === 0 ? -1 : 1;
      var arm = grp(spine, s * 0.4, 0.32, 0.02), elbow = grp(arm, 0, -0.5, 0.02);
      mk(arm, limb(k + "ArmUp", 0.13, 0.1, 0.52, 6), M.hide, 0, 0, 0);
      mk(arm, ext(k + "ShoulderIce", [[-0.14, 0.08], [0.14, 0.08], [0.12, -0.14], [0.0, -0.2], [-0.12, -0.14]], 0.24, 0.03), M.plate, s * 0.04, -0.06, 0);
      mk(elbow, limb(k + "Fore", 0.1, 0.07, 0.56, 6), M.hide, 0, 0, 0);
      mk(elbow, ext(k + "Blade", [[-0.04, 0.16], [0.07, 0.06], [0.02, -0.62], [-0.05, -0.46]], 0.05, 0.015), M.bone, s * 0.07, -0.3, 0.05, 0.1, 0, s * 0.12);
      mk(elbow, cone(k + "Finger", 0.035, 0.22, 4), M.bone, 0, -0.56, 0.08, 1.4, 0, s * 0.2);
      P["arm" + sd] = arm; P["elbow" + sd] = elbow;
    });
    P.eye = M.eye; P.core = M.seam;
    return { kind: "ghoul", parts: P, root: root, dispose: function () { disposeSet(ms); }, eyeMats: [M.eye, M.seam] };
  }

  /* ------------------------------------------------------------ SHARDLING (floating skull rig) */
  function buildShard() {
    var k = "shard";
    var ms = makeMats(
      { ice: ["brutePlate", { color: 0x9fe6fa, emissive: 0x1a6f8f, emissiveIntensity: 0.4 }], bone: ["ivory", { color: 0xe8fbff }], dark: ["gunMetal", { color: 0x263c4c }] },
      { eye: [0x8feaff, 0xe8fbff, 2.8], seam: [0x4ad0ff, 0xb8f4ff, 1.8] }
    );
    var M = ms.mats, root = makeRoot(), rig = grp(root, 0, 1.55, 0);
    var P = { root: root, rig: rig, spine: rig, mats: M, set: ms, flashMats: ms.flash, model: "skull" };
    mk(rig, cone(k + "Top", 0.26, 0.66, 6), M.ice, 0, 0.26, 0);
    mk(rig, cone(k + "Bottom", 0.26, 0.6, 6), M.ice, 0, -0.28, 0, Math.PI, 0, 0);
    mk(rig, ball(k + "Core", 0.14, 8, 6), M.eye, 0, 0.02, 0.2, 0, 0, 0, 1, 1.25, 0.65);
    [-1, 1].forEach(function (s) {
      mk(rig, cone(k + "Wing", 0.12, 0.66, 5), M.ice, s * 0.34, 0.04, -0.06, 0, 0, s * -1.05);
      mk(rig, cone(k + "Spike", 0.07, 0.36, 5), M.bone, s * 0.2, -0.2, -0.16, -0.9, 0, s * -0.4);
      mk(rig, ball(k + "Eye", 0.05, 5, 4), M.eye, s * 0.1, 0.04, 0.3);
    });
    var jaw = grp(rig, 0, -0.24, 0.12); P.jaw = jaw;
    mk(jaw, ext(k + "Jaw", [[-0.14, 0.02], [0.14, 0.02], [0.09, -0.1], [0, -0.14], [-0.09, -0.1]], 0.16, 0.025), M.dark, 0, -0.04, 0.1);
    for (var j = -1; j <= 1; j++) mk(jaw, cone(k + "Tooth", 0.028, 0.12, 4), M.bone, j * 0.07, 0.02, 0.2, 0, 0, 0);
    P.flames = [];
    [[0, 0.36, -0.18, 1.35, 0x7fe6ff], [0.16, 0.22, -0.22, 0.9, 0x9fefff], [-0.16, 0.22, -0.22, 0.9, 0x4ad0ff]].forEach(function (f) {
      P.flames.push(spriteOnto(rig, f[4], f[3], 0.65, f[0], f[1], f[2]));
    });
    P.eye = M.eye; P.core = M.seam;
    return { kind: "shard", parts: P, root: root, dispose: function () { for (var i = 0; i < P.flames.length; i++) P.flames[i].material.dispose(); disposeSet(ms); }, eyeMats: [M.eye, M.seam] };
  }

  /* ------------------------------------------------------------ GLASS ACOLYTE (fiend rig) */
  function buildAcolyte() {
    var k = "acolyte";
    var ms = makeMats(
      { robe: ["hideAsh", { color: 0x23384c }], plate: ["brutePlate", { color: 0x8fd4ea }], bone: ["ivory", { color: 0xe8fbff }], dark: ["gunMetal", { color: 0x2a3a48 }] },
      { eye: [0x9feaff, 0xe8fbff, 2.6], seam: [0x56d4f8, 0xc0f4ff, 1.8] }
    );
    var M = ms.mats, root = makeRoot(), rig = grp(root, 0, 0, 0);
    var P = { root: root, rig: rig, mats: M, set: ms, flashMats: ms.flash, model: "fiend" };
    ["L", "R"].forEach(function (sd, i) {
      var s = i === 0 ? -1 : 1;
      var hip = grp(rig, s * 0.2, 0.92, 0), knee = grp(hip, 0, -0.46, 0);
      mk(hip, limb(k + "LegUp", 0.14, 0.11, 0.46, 6), M.robe, 0, 0, 0);
      mk(knee, limb(k + "LegLow", 0.11, 0.09, 0.44, 6), M.dark, 0, 0, 0);
      mk(knee, ext(k + "Shoe", [[-0.1, 0.05], [0.1, 0.05], [0.16, -0.08], [-0.09, -0.06]], 0.2, 0.025), M.dark, 0, -0.42, 0.06, 1.3, 0, 0);
      P["hip" + sd] = hip; P["knee" + sd] = knee;
    });
    mk(rig, lat(k + "Skirt", [[0.34, 0.0], [0.42, 0.3], [0.34, 0.86], [0.28, 1.0], [0.22, 0.9], [0.3, 0.3]], 10), M.robe, 0, 0.42, 0);
    mk(rig, ext(k + "SkirtFront", [[-0.12, 0.26], [0.12, 0.26], [0.16, -0.34], [0, -0.46], [-0.16, -0.34]], 0.06, 0.02), M.plate, 0, 0.74, 0.31);
    mk(rig, ext(k + "SkirtGlow", [[-0.025, 0.2], [0.025, 0.2], [0.02, -0.26], [-0.02, -0.26]], 0.04, 0.01), M.seam, 0, 0.72, 0.35);
    var spine = grp(rig, 0, 1.32, 0); P.spine = spine;
    mk(spine, ext(k + "Torso", [[-0.2, -0.26], [0.2, -0.26], [0.3, -0.1], [0.34, 0.22], [0.2, 0.44], [-0.2, 0.44], [-0.34, 0.22], [-0.3, -0.1]], 0.34, 0.05), M.robe, 0, 0, 0);
    mk(spine, ext(k + "Stole", [[-0.1, 0.3], [0.1, 0.3], [0.08, -0.34], [0, -0.4], [-0.08, -0.34]], 0.05, 0.015), M.plate, 0, 0.18, 0.2);
    [-1, 1].forEach(function (s) {
      mk(spine, lat(k + "Pauldron", [[0.08, -0.06], [0.2, 0.0], [0.24, 0.14], [0.12, 0.22], [0.0, 0.18]], 7), M.plate, s * 0.36, 0.38, 0);
      mk(spine, cone(k + "SpineIce", 0.05, 0.3, 5), M.bone, s * 0.14, 0.3, -0.22, -1.0, 0, s * -0.3);
    });
    var head = grp(spine, 0, 0.62, 0.04); P.head = head;
    mk(head, lat(k + "Hood", [[0.24, 0.0], [0.26, 0.16], [0.2, 0.36], [0.06, 0.46], [0.0, 0.3], [0.1, 0.18], [0.16, 0.04]], 10), M.robe, 0, -0.02, 0);
    mk(head, ext(k + "Face", [[-0.11, 0.1], [0.11, 0.1], [0.09, -0.12], [0, -0.2], [-0.09, -0.12]], 0.16, 0.03), M.dark, 0, 0.0, 0.12);
    [-1, 1].forEach(function (s) {
      mk(head, ball(k + "Eye", 0.04, 6, 5), M.eye, s * 0.06, 0.04, 0.2);
      mk(head, cone(k + "Horn", 0.055, 0.44, 5), M.bone, s * 0.19, 0.3, -0.02, -0.2, 0, s * -0.78);
    });
    ["L", "R"].forEach(function (sd, i) {
      var s = i === 0 ? -1 : 1;
      var arm = grp(spine, s * 0.36, 0.32, 0.02), elbow = grp(arm, 0, -0.5, 0.04);
      mk(arm, limb(k + "Sleeve", 0.15, 0.13, 0.5, 6), M.robe, 0, 0, 0);
      mk(elbow, limb(k + "Cuff", 0.13, 0.16, 0.4, 6), M.robe, 0, 0, 0);
      if (s > 0) {
        mk(elbow, limb(k + "Staff", 0.035, 0.03, 1.9, 6), M.dark, 0.02, -0.34, 0.16, Math.PI, 0, 0);
        mk(elbow, octa(), M.eye, 0.02, 1.42, 0.16, 0, 0, 0, 0.14, 0.2, 0.14);
        mk(elbow, tor(k + "StaffRing", 0.12, 0.025, 5, 10), M.plate, 0.02, 1.24, 0.16, Math.PI / 2, 0, 0);
      } else {
        mk(elbow, ball(k + "Hand", 0.1, 7, 5), M.dark, 0, -0.42, 0.02);
        for (var f2 = 0; f2 < 3; f2++) mk(elbow, cone(k + "Finger", 0.025, 0.18, 4), M.bone, (f2 - 1) * 0.06, -0.52, 0.06, 2.5, 0, 0);
      }
      P["arm" + sd] = arm; P["elbow" + sd] = elbow;
    });
    P.eye = M.eye; P.core = M.seam;
    return { kind: "acolyte", parts: P, root: root, dispose: function () { disposeSet(ms); }, eyeMats: [M.eye, M.seam] };
  }

  /* ------------------------------------------------------------ HAILGUNNER (soldier rig) */
  function buildHailgun() {
    var k = "hailgun", b = 1.28;
    var ms = makeMats(
      { armor: ["brutePlate", { color: 0x7fb6cc }], cloth: ["hideAsh", { color: 0x1e3242 }], metal: ["gunMetal", { color: 0x35505f }], brass: ["brass"], leather: ["grip", { color: 0x4a6a80 }] },
      { eye: [0x9fe8ff, 0xe8fbff, 2.5], seam: [0x56d4f8, 0xc0f4ff, 1.5] }
    );
    var M = ms.mats, root = makeRoot(), rig = grp(root, 0, 0, 0);
    var P = { root: root, rig: rig, mats: M, set: ms, flashMats: ms.flash, model: "soldier" };
    var w = 0.25 * b, hipY = 0.9 * (0.9 + 0.1 * b);
    ["L", "R"].forEach(function (sd, i) {
      var s = i === 0 ? -1 : 1;
      var hip = grp(rig, s * w, hipY, 0), knee = grp(hip, 0, -0.44, 0.02);
      mk(hip, limb(k + "Thigh", 0.17 * b, 0.14 * b, 0.46, 7), M.cloth, 0, 0, 0);
      mk(hip, ext(k + "ThighPlate", [[-0.12, 0.16], [0.12, 0.16], [0.14, -0.1], [0.03, -0.24], [-0.11, -0.12]], 0.21 * b, 0.03), M.armor, s * 0.05, -0.18, 0.06);
      mk(knee, limb(k + "Shin", 0.135 * b, 0.11 * b, 0.44, 7), M.cloth, 0, 0, 0);
      mk(knee, ext(k + "Greave", [[-0.1, 0.16], [0.1, 0.16], [0.11, -0.06], [0.02, -0.22], [-0.09, -0.1]], 0.19 * b, 0.03), M.armor, 0, -0.2, 0.07);
      mk(knee, ext(k + "Boot", [[-0.11, 0.06], [0.11, 0.06], [0.19, -0.09], [0.1, -0.05], [-0.1, -0.04]], 0.24 * b, 0.03), M.leather, 0, -0.42, 0.06, 1.32, 0, 0);
      mk(knee, cone(k + "Cleat", 0.04, 0.14, 5), M.brass, s * 0.1, -0.52, 0.16, 1.3, 0, 0);
      P["hip" + sd] = hip; P["knee" + sd] = knee;
    });
    mk(rig, ext(k + "Belt", [[-0.31 * b, 0.08], [0.31 * b, 0.08], [0.34 * b, -0.08], [-0.34 * b, -0.08]], 0.36 * b, 0.035), M.leather, 0, hipY + 0.1, 0.02);
    [-0.2, 0.2].forEach(function (x) { mk(rig, ext(k + "Pouch", [[-0.08, 0.1], [0.08, 0.1], [0.08, -0.1], [-0.08, -0.1]], 0.12, 0.02), M.leather, x * b, hipY + 0.05, 0.16 * b); });
    var spine = grp(rig, 0, hipY + 0.32, 0); P.spine = spine;
    mk(spine, ext(k + "Torso", [[-0.32 * b, -0.24], [0.32 * b, -0.24], [0.42 * b, -0.04], [0.44 * b, 0.3], [0.34 * b, 0.48], [-0.34 * b, 0.48], [-0.44 * b, 0.3], [-0.42 * b, -0.04]], 0.38 * b, 0.055), M.cloth, 0, 0.2, 0);
    mk(spine, ext(k + "Cuirass", [[-0.34 * b, 0.36], [0.34 * b, 0.36], [0.4 * b, 0.14], [0.26 * b, -0.1], [0, -0.2], [-0.26 * b, -0.1], [-0.4 * b, 0.14]], 0.16 * b, 0.035), M.armor, 0, 0.26, 0.2 * b);
    mk(spine, ext(k + "CuirassGlow", [[-0.05, 0.16], [0.05, 0.16], [0.04, -0.14], [-0.04, -0.14]], 0.05, 0.012), M.seam, 0, 0.26, 0.29 * b);
    [-1, 1].forEach(function (s) {
      mk(spine, lat(k + "Pauldron", [[0.1, -0.05], [0.28 * b, 0.02], [0.32 * b, 0.18], [0.16 * b, 0.28], [0.0, 0.22]], 8), M.armor, s * 0.48 * b, 0.48, 0);
      mk(spine, cone(k + "PauldronSpike", 0.07, 0.34, 5), M.brass, s * 0.6 * b, 0.72, -0.04, -0.2, 0, s * -0.5);
      mk(spine, ext(k + "BackTank", [[-0.1 * b, 0.18], [0.1 * b, 0.18], [0.09 * b, -0.22], [-0.09 * b, -0.22]], 0.14, 0.03), M.metal, s * 0.16 * b, 0.26, -0.28 * b);
      mk(spine, limb(k + "TankCap", 0.06, 0.06, 0.18, 6), M.brass, s * 0.16 * b, 0.52, -0.28 * b, Math.PI, 0, 0);
    });
    var head = grp(spine, 0, 0.82, 0.04); head.rotation.x = -0.06; P.head = head;
    mk(head, limb(k + "Neck", 0.11, 0.14, 0.14, 7), M.cloth, 0, -0.06, -0.02);
    mk(head, ext(k + "Helm", [[-0.22, -0.18], [0.22, -0.18], [0.28, 0.02], [0.21, 0.24], [0.0, 0.32], [-0.21, 0.24], [-0.28, 0.02]], 0.36, 0.06), M.armor, 0, 0.06, 0);
    mk(head, ext(k + "Visor", [[-0.2, 0.05], [0.2, 0.05], [0.15, -0.05], [-0.15, -0.05]], 0.08, 0.015), M.eye, 0, 0.07, 0.19);
    mk(head, ext(k + "Brow", [[-0.24, 0.07], [0.24, 0.07], [0.18, 0.16], [-0.18, 0.16]], 0.11, 0.02), M.metal, 0, 0.15, 0.19);
    mk(head, lat(k + "Breather", [[0.08, 0], [0.12, 0.03], [0.13, 0.1], [0.1, 0.13]], 8), M.metal, 0, -0.14, 0.18, Math.PI / 2, 0, 0);
    [-1, 1].forEach(function (s) { mk(head, cone(k + "Horn", 0.07, 0.32, 5), M.brass, s * 0.24, 0.3, -0.02, -0.3, 0, s * -0.7); });
    [["L", -1], ["R", 1]].forEach(function (pair) {
      var sd = pair[0], s = pair[1];
      var arm = grp(spine, s * 0.5 * b, 0.44, 0.01), elbow = grp(arm, 0, -0.46, 0);
      mk(arm, limb(k + "Upper", 0.15 * b, 0.13 * b, 0.48, 7), M.cloth, 0, 0, 0);
      mk(arm, ext(k + "ArmPlate", [[-0.11, 0.13], [0.11, 0.13], [0.11, -0.15], [0.0, -0.22], [-0.11, -0.13]], 0.2 * b, 0.03), M.armor, s * 0.04, -0.2, 0.04);
      mk(elbow, limb(k + "Fore", 0.12 * b, 0.14 * b, 0.44, 7), M.cloth, 0, 0, 0);
      mk(elbow, ext(k + "Bracer", [[-0.12, 0.15], [0.12, 0.15], [0.14, -0.04], [0.05, -0.2], [-0.1, -0.11]], 0.19 * b, 0.03), M.armor, 0, -0.22, 0.03);
      P["arm" + sd] = arm; P["elbow" + sd] = elbow;
    });
    var gun = grp(P.elbowR, 0, -0.48, 0.12); P.gun = gun;
    mk(gun, ext(k + "CannonBody", [[-0.07, -0.09], [0.07, -0.09], [0.08, 0.08], [-0.06, 0.1]], 0.62, 0.018), M.metal, 0, 0.0, 0.34);
    mk(gun, ball(k + "Drum", 0.15, 9, 7), M.metal, 0, -0.1, 0.34, 0, 0, 0, 1, 0.8, 1);
    [[-0.035, 0.035], [0.035, 0.035], [0, -0.035]].forEach(function (c, j) {
      mk(gun, limb(k + "Barrel" + j, 0.03, 0.036, 0.56, 6), M.metal, c[0], c[1] + 0.02, 0.72, -Math.PI / 2, 0, 0);
      mk(gun, ball(k + "Muzzle" + j, 0.036, 6, 4), M.eye, c[0], c[1] + 0.02, 1.28);
    });
    mk(gun, ext(k + "Stock", [[-0.06, 0.1], [0.06, 0.1], [0.07, -0.07], [-0.05, -0.12]], 0.3, 0.018), M.leather, 0, -0.01, -0.06);
    P.eye = M.eye; P.core = M.seam;
    return { kind: "hailgun", parts: P, root: root, dispose: function () { disposeSet(ms); }, eyeMats: [M.eye, M.seam] };
  }

  /* ------------------------------------------------------------ FROST WISP (gazer rig) */
  function buildWisp() {
    var k = "wisp";
    var ms = makeMats(
      { shard: ["brutePlate", { color: 0x9fe6fa, emissive: 0x1a6f8f, emissiveIntensity: 0.35 }], glass: ["spitterSac", { color: 0x5fa8c8 }], dark: ["gunMetal", { color: 0x2a3e50 }], bone: ["ivory", { color: 0xe8fbff }] },
      { iris: [0x9feaff, 0xe8fbff, 2.6], seam: [0x56d4f8, 0xc0f4ff, 1.8] }
    );
    var M = ms.mats, root = makeRoot(), rig = grp(root, 0, 1.9, 0), body = grp(rig, 0, 0.1, 0);
    var P = { root: root, rig: rig, body: body, spine: rig, mats: M, set: ms, flashMats: ms.flash, model: "gazer" };
    mk(body, lat(k + "Lantern", [[0.06, -0.5], [0.26, -0.42], [0.42, -0.14], [0.42, 0.2], [0.26, 0.44], [0.08, 0.52]], 6), M.glass, 0, 0, -0.08);
    [-0.3, 0, 0.3].forEach(function (y2, i) { mk(body, tor(k + "Band" + i, 0.44 - Math.abs(y2) * 0.3, 0.045, 5, 6), M.shard, 0, y2, -0.08, Math.PI / 2, 0, 0); });
    var eye = grp(body, 0, 0.06, 0.34); P.eye = eye;
    mk(eye, ball(k + "Glow", 0.24, 10, 8), M.glass, 0, 0, 0, 0, 0, 0, 1, 1, 0.7);
    mk(eye, disc(k + "Iris", 0.135, 12), M.iris, 0, 0, 0.2);
    mk(eye, ext(k + "Slit", [[-0.035, -0.12], [0.035, -0.12], [0.035, 0.12], [-0.035, 0.12]], 0.02, 0.005), M.dark, 0, 0, 0.22);
    [-1, 1].forEach(function (s) {
      mk(body, cone(k + "Crown", 0.12, 0.62, 5), M.shard, s * 0.3, 0.62, -0.06, -0.2, 0, s * -0.5);
      var f = grp(body, s * 0.4, 0.04, -0.02); P["fin" + (s < 0 ? "L" : "R")] = f;
      mk(f, ext(k + "Fin", [[0, 0.14], [0.46, 0.24], [0.7, 0.0], [0.5, -0.24], [0.24, -0.2], [0.04, -0.12]], 0.07, 0.02), M.shard, 0, 0, 0, 0, 0, 0, s, 1, 1);
      mk(f, cone(k + "FinTip", 0.05, 0.22, 5), M.bone, s * 0.44, 0.2, 0, 0, 0, s * -0.7);
    });
    P.tents = [];
    [[-0.22, -0.5, 0.08], [0.22, -0.5, 0.08], [-0.14, -0.52, -0.14], [0.14, -0.52, -0.14], [0, -0.54, -0.02]].forEach(function (p, j) {
      var t2 = grp(body, p[0], p[1], p[2]); P.tents.push(t2);
      mk(t2, cone(k + "Icicle" + (j % 2), 0.075, 0.5 + (j % 2) * 0.14, 5), M.shard, 0, -0.2, 0, Math.PI, 0, 0);
    });
    P.eyeGlow = M.iris; P.core = M.seam;
    return { kind: "wisp", parts: P, root: root, dispose: function () { disposeSet(ms); }, eyeMats: [M.iris, M.seam] };
  }

  /* ------------------------------------------------------------ VAULT SENTINEL (mortar rig) */
  function buildSentinel() {
    var k = "sentinel";
    var ms = makeMats(
      { plate: ["brutePlate", { color: 0x86b6ca }], dark: ["gunMetal", { color: 0x2d4656 }], brass: ["brass"], crystal: ["ivory", { color: 0xd8f6ff }], cloth: ["hideAsh", { color: 0x1c3040 }] },
      { eye: [0x9fe8ff, 0xe8fbff, 2.5], core: [0x6fdcff, 0xd8fbff, 2.2], seam: [0x4ad0ff, 0xb8f4ff, 1.5] }
    );
    var M = ms.mats, root = makeRoot(), rig = grp(root, 0, 0, 0);
    var P = { root: root, rig: rig, mats: M, set: ms, flashMats: ms.flash, model: "mortar" };
    ["L", "R"].forEach(function (sd, i) {
      var s = i === 0 ? -1 : 1;
      var hip = grp(rig, s * 0.46, 1.0, 0), knee = grp(hip, 0, -0.46, 0.02);
      mk(hip, limb(k + "Thigh", 0.24, 0.2, 0.5, 6), M.cloth, 0, 0, 0);
      mk(hip, ext(k + "ThighPlate", [[-0.2, 0.2], [0.2, 0.2], [0.24, -0.12], [0.04, -0.3], [-0.2, -0.14]], 0.36, 0.045), M.plate, s * 0.06, -0.22, 0.08);
      mk(knee, limb(k + "Shin", 0.2, 0.26, 0.46, 6), M.plate, 0, 0, 0);
      mk(knee, ext(k + "Foot", [[-0.22, 0.12], [0.22, 0.12], [0.3, -0.12], [-0.18, -0.12]], 0.42, 0.04), M.dark, 0, -0.42, 0.1, 1.25, 0, 0);
      mk(knee, cone(k + "ToeSpike", 0.08, 0.3, 5), M.crystal, 0, -0.46, 0.34, 1.2, 0, 0);
      P["hip" + sd] = hip; P["knee" + sd] = knee;
    });
    var spine = grp(rig, 0, 1.95, 0); P.spine = spine;
    mk(spine, lat(k + "Column", [[0.34, -0.86], [0.52, -0.7], [0.6, -0.1], [0.56, 0.44], [0.4, 0.72], [0.22, 0.8], [0.2, 0.7], [0.3, 0.3], [0.32, -0.3], [0.24, -0.76]], 8), M.plate, 0, 0, 0);
    mk(spine, ext(k + "ChestCrystal", [[-0.1, 0.28], [0.1, 0.28], [0.14, 0.02], [0, -0.3], [-0.14, 0.02]], 0.1, 0.025), M.core, 0, 0.06, 0.54);
    mk(spine, tor(k + "Collar", 0.46, 0.055, 5, 12), M.brass, 0, 0.42, 0, Math.PI / 2, 0, 0);
    [-1, 1].forEach(function (s) {
      for (var vs = 0; vs < 2; vs++) mk(spine, ext(k + "Vent", [[-0.11, 0.04], [0.11, 0.04], [0.09, -0.04], [-0.09, -0.04]], 0.06, 0.012), M.seam, s * 0.42, 0.18 - vs * 0.16, 0.34, 0, s * 0.5, 0);
      mk(spine, cone(k + "BackSpike", 0.09, 0.5, 5), M.crystal, s * 0.26, 0.5, -0.3, -0.95, 0, s * -0.4);
    });
    var pod = grp(spine, 0.62, 0.72, -0.06); P.pod = pod; P.podZ = -0.06;
    mk(pod, lat(k + "MortarTube", [[0.2, 0], [0.26, 0.06], [0.26, 0.44], [0.2, 0.52], [0.16, 0.48], [0.16, 0.08]], 10), M.dark, 0, 0.36, 0.06, 0.5, 0, 0);
    mk(pod, tor(k + "MortarRing", 0.245, 0.04, 5, 14), M.brass, 0, 0.82, 0.16, Math.PI / 2 - 0.5, 0, 0);
    mk(pod, cone(k + "MortarShell", 0.11, 0.3, 6), M.core, 0, 0.86, 0.18, 0.5, 0, 0);
    var head = grp(spine, 0, 0.98, 0.2); P.head = head;
    mk(head, ext(k + "Head", [[-0.2, -0.16], [0.2, -0.16], [0.26, 0.06], [0.14, 0.28], [0, 0.36], [-0.14, 0.28], [-0.26, 0.06]], 0.3, 0.045), M.plate, 0, 0, 0);
    [-1, 1].forEach(function (s) {
      mk(head, ext(k + "Eye", [[-0.065, -0.03], [0.065, -0.03], [0.065, 0.03], [-0.065, 0.03]], 0.04, 0.008), M.eye, s * 0.1, -0.01, 0.19, 0, 0, s * -0.22);
      mk(head, cone(k + "Horn", 0.07, 0.46, 5), M.crystal, s * 0.22, 0.28, -0.04, -0.3, 0, s * -0.72);
    });
    ["L", "R"].forEach(function (sd, i) {
      var s = i === 0 ? -1 : 1;
      var arm = grp(spine, s * 0.7, 0.4, 0.02), elbow = grp(arm, 0, -0.5, 0.02);
      mk(arm, limb(k + "Shoulder", 0.24, 0.2, 0.54, 6), M.plate, 0, 0, 0);
      mk(elbow, limb(k + "Fore", 0.18, 0.2, 0.46, 6), M.dark, 0, 0, 0);
      mk(elbow, lat(k + "Cannon", [[0.14, -0.26], [0.2, -0.2], [0.2, 0.1], [0.14, 0.16]], 8), M.plate, 0, -0.58, 0.06);
      mk(elbow, ball(k + "CannonGlow", 0.1, 6, 5), M.core, 0, -0.74, 0.06);
      P["arm" + sd] = arm; P["elbow" + sd] = elbow;
    });
    P.muzzle = new THREE.Object3D(); P.muzzle.position.set(0.62, 0.8, 0.9); spine.add(P.muzzle);
    P.core = M.core; P.eye = M.eye;
    return { kind: "sentinel", parts: P, root: root, dispose: function () { disposeSet(ms); }, eyeMats: [M.eye, M.core] };
  }

  /* ------------------------------------------------------------ THE GLAZIER (Forgeheart rig, ice variant) */
  function buildGlazier() {
    var k = "glaz";
    var ms = makeMats(
      { iron: ["bossIron", { color: 0x6f93ad }], dark: ["gunMetal", { color: 0x2e4a5e }], brass: ["brass", { color: 0xbfe6f5 }], ice: ["ivory", { color: 0xd8f6ff }], plate: ["brutePlate", { color: 0x8fc4d8 }] },
      { eye: [0x9fe8ff, 0xe8fbff, 2.5], core: [0x6fdcff, 0xd8fbff, 2.5], seam: [0x4ad0ff, 0xb8f4ff, 1.7] }
    );
    var M = ms.mats, root = makeRoot(), rig = grp(root, 0, 0, 0);
    var P = { root: root, rig: rig, mats: M, set: ms, flashMats: ms.flash, model: "boss" };
    ["L", "R"].forEach(function (sd, i) {
      var s = i === 0 ? -1 : 1;
      var hip = grp(rig, s * 0.82, 1.52, 0), knee = grp(hip, 0, -0.76, 0.04);
      mk(hip, limb(k + "Thigh", 0.4, 0.34, 0.8, 7), M.iron, 0, 0, 0);
      mk(hip, ext(k + "ThighSeam", [[-0.05, 0.24], [0.05, 0.24], [0.045, -0.24], [-0.045, -0.24]], 0.07, 0.015), M.seam, 0, -0.4, 0.36);
      mk(hip, cone(k + "KneeCrystal", 0.16, 0.5, 5), M.ice, 0, -0.66, 0.3, 1.2, 0, 0);
      mk(knee, limb(k + "Shin", 0.34, 0.44, 0.7, 7), M.plate, 0, 0, 0);
      mk(knee, ext(k + "ShinSeam", [[-0.045, 0.2], [0.045, 0.2], [0.04, -0.2], [-0.04, -0.2]], 0.07, 0.012), M.seam, 0, -0.34, 0.42);
      mk(knee, ext(k + "Foot", [[-0.38, 0.24], [0.38, 0.24], [0.56, -0.2], [-0.3, -0.2]], 0.78, 0.07), M.dark, 0, -0.62, 0.2, 1.3, 0, 0);
      mk(knee, ext(k + "Toe", [[-0.2, 0.05], [0.2, 0.05], [0.12, -0.16], [-0.12, -0.16]], 0.5, 0.03), M.brass, 0, -0.78, 0.72, 0, 0, 0);
      P["hip" + sd] = hip; P["knee" + sd] = knee;
    });
    var spine = grp(rig, 0, 2.74, 0); P.spine = spine;
    mk(spine, ext(k + "Waist", [[-0.7, 0.2], [0.7, 0.2], [0.86, -0.3], [0.46, -0.52], [-0.46, -0.52], [-0.86, -0.3]], 1.0, 0.08), M.dark, 0, -0.64, 0);
    mk(spine, ext(k + "Torso", [[-0.86, -0.86], [0.86, -0.86], [1.28, -0.34], [1.36, 0.3], [1.0, 0.9], [0.3, 1.06], [-0.3, 1.06], [-1.0, 0.9], [-1.36, 0.3], [-1.28, -0.34]], 1.16, 0.12), M.iron, 0, 0, 0);
    mk(spine, ext(k + "ChestPlate", [[-0.78, 0.42], [0.78, 0.42], [0.62, 0.64], [-0.62, 0.64]], 0.2, 0.04), M.brass, 0, 0, 0.55);
    mk(spine, tor(k + "MouthFrame", 0.58, 0.13, 6, 16), M.dark, 0, 0.04, 0.66);
    var mouthGlow = mk(spine, disc(k + "MouthGlow", 0.52, 16), M.core, 0, 0.04, 0.675); P.mouthGlow = mouthGlow;
    var coreGrp = grp(spine, 0, 0.04, 0.72); P.coreGrp = coreGrp;
    mk(coreGrp, lat(k + "Core", [[0.0, -0.3], [0.2, -0.2], [0.29, 0.0], [0.2, 0.22], [0.0, 0.32]], 8), M.core, 0, 0, 0, Math.PI / 2, 0, 0);
    mk(coreGrp, tor(k + "CoreRing", 0.39, 0.055, 5, 14), M.brass, 0, 0, 0);
    var gl = grp(spine, 0, 0.04, 0.78), gr = grp(spine, 0, 0.04, 0.78); P.grilleL = gl; P.grilleR = gr;
    mk(gl, ext(k + "GrilleL", [[-0.52, 0.52], [0.02, 0.52], [0.02, -0.52], [-0.52, -0.52]], 0.07, 0.02), M.dark, 0, 0, 0);
    mk(gr, ext(k + "GrilleR", [[-0.02, 0.52], [0.52, 0.52], [0.52, -0.52], [-0.02, -0.52]], 0.07, 0.02), M.dark, 0, 0, 0);
    [-0.32, 0, 0.32].forEach(function (x) { mk(gl, ext(k + "BarL", [[-0.04, 0.42], [0.04, 0.42], [0.04, -0.42], [-0.04, -0.42]], 0.05, 0.012), M.brass, x, 0, 0.05); mk(gr, ext(k + "BarR", [[-0.04, 0.42], [0.04, 0.42], [0.04, -0.42], [-0.04, -0.42]], 0.05, 0.012), M.brass, x, 0, 0.05); });
    [-1, 1].forEach(function (s) {
      mk(spine, lat(k + "Shoulder", [[0.36, -0.25], [0.74, 0.0], [0.8, 0.46], [0.58, 0.86], [0.3, 0.94], [0.14, 0.78]], 8), M.iron, s * 1.42, 0.56, 0);
      mk(spine, cone(k + "Shard1", 0.17, 1.1, 5), M.ice, s * 1.46, 1.5, -0.1, -0.15, 0, s * -0.32);
      mk(spine, cone(k + "Shard2", 0.12, 0.8, 5), M.ice, s * 1.78, 1.32, -0.16, -0.3, 0, s * -0.66);
      mk(spine, cone(k + "Shard3", 0.1, 0.62, 5), M.plate, s * 1.18, 1.42, -0.12, 0.1, 0, s * 0.16);
      for (var bv = 0; bv < 3; bv++) mk(spine, ext(k + "Vent", [[-0.18, 0.05], [0.18, 0.05], [0.14, -0.05], [-0.14, -0.05]], 0.08, 0.015), M.seam, s * 1.68, 0.68 - bv * 0.18, 0.56, 0, s * 0.55, 0);
    });
    [-0.9, -0.3, 0.3, 0.9].forEach(function (x, i) { mk(spine, cone(k + "BackShard" + i, 0.16, 1.2 - Math.abs(x) * 0.3, 5), M.ice, x, 0.9 + (1 - Math.abs(x)) * 0.3, -0.78, -0.75, 0, x * 0.3); });
    var head = grp(spine, 0, 1.42, 0.3); P.head = head;
    mk(head, ext(k + "Head", [[-0.36, -0.36], [0.36, -0.36], [0.46, 0.0], [0.3, 0.4], [0.06, 0.56], [-0.06, 0.56], [-0.3, 0.4], [-0.46, 0.0]], 0.5, 0.075), M.iron, 0, 0, 0);
    mk(head, ext(k + "Visor", [[-0.42, 0.1], [0.42, 0.1], [0.3, -0.08], [-0.3, -0.08]], 0.2, 0.035), M.dark, 0, 0.02, 0.27);
    mk(head, ext(k + "Maw", [[-0.26, -0.14], [0.26, -0.14], [0.18, -0.32], [0.0, -0.4], [-0.18, -0.32]], 0.2, 0.035), M.brass, 0, -0.18, 0.25);
    [-1, 1].forEach(function (s) {
      mk(head, ext(k + "Eye", [[-0.09, -0.035], [0.09, -0.035], [0.09, 0.035], [-0.09, 0.035]], 0.06, 0.012), M.eye, s * 0.19, 0.03, 0.34, 0, 0, s * -0.22);
      mk(head, cone(k + "Horn", 0.12, 0.86, 6), M.ice, s * 0.38, 0.48, -0.06, -0.22, 0, s * -0.72);
    });
    mk(head, cone(k + "Crown", 0.12, 0.62, 5), M.ice, 0, 0.74, 0.02, 0.06, 0, 0);
    ["L", "R"].forEach(function (sd, i) {
      var s = i === 0 ? -1 : 1;
      var arm = grp(spine, s * 1.54, 0.56, 0.03), elbow = grp(arm, 0, -1.0, 0.04);
      mk(arm, limb(k + "Upper", 0.4, 0.34, 1.04, 8), M.iron, 0, 0, 0);
      mk(arm, ext(k + "ArmSeam", [[-0.05, 0.3], [0.05, 0.3], [0.045, -0.3], [-0.045, -0.3]], 0.07, 0.015), M.seam, s * 0.36, -0.5, 0.06, 0, 0, s * -0.12);
      mk(elbow, limb(k + "Fore", 0.34, 0.46, 1.24, 8), M.plate, 0, 0, 0);
      mk(elbow, ext(k + "ForeSeam", [[-0.05, 0.34], [0.05, 0.34], [0.045, -0.34], [-0.045, -0.34]], 0.07, 0.015), M.seam, s * 0.4, -0.6, 0.06, 0, 0, s * -0.1);
      mk(elbow, lat(k + "Fist", [[0.26, -0.6], [0.56, -0.52], [0.64, -0.18], [0.56, 0.14], [0.32, 0.24], [0.14, 0.08]], 9), M.dark, 0, -1.26, 0.03);
      mk(elbow, tor(k + "Cuff", 0.46, 0.07, 5, 12), M.brass, 0, -1.02, 0, Math.PI / 2, 0, 0);
      mk(elbow, cone(k + "Blade", 0.16, 0.9, 5), M.ice, 0, -1.72, 0.36, 1.1, 0, 0);
      P["arm" + sd] = arm; P["elbow" + sd] = elbow;
    });
    P.core = M.core; P.eye = M.eye; P.muzzle = new THREE.Object3D(); P.muzzle.position.set(0, 0.2, 1.0); spine.add(P.muzzle);
    P.emitters = [];
    [[-1.44, 5.4, -0.3, 0x7fe6ff], [1.44, 5.4, -0.3, 0x9fefff]].forEach(function (c) {
      P.emitters.push(spriteOnto(root, c[3], 1.8, 0.55, c[0], c[1], c[2]));
    });
    return { kind: "glazier", parts: P, root: root, skip: [mouthGlow], dispose: function () { for (var i = 0; i < P.emitters.length; i++) P.emitters[i].material.dispose(); disposeSet(ms); }, eyeMats: [M.eye, M.core] };
  }

  /* ------------------------------------------------------------ THE ARCHITECT (Overmind rig, ice variant) */
  function buildArchitect() {
    var k = "arch";
    var ms = makeMats(
      { glass: ["spitterSac", { color: 0x9fd0ff, emissive: 0x2a78b4, emissiveIntensity: 0.6 }], carapace: ["bossIron", { color: 0x9fc2d4 }], dark: ["gunMetal", { color: 0x2a4658 }], plate: ["brutePlate", { color: 0x6f9ab0 }], bone: ["ivory", { color: 0xe2f8ff }] },
      { eye: [0x9feaff, 0xe8fbff, 2.6], core: [0x6fdcff, 0xd8fbff, 2.5], brain: [0x8fe6ff, 0xe8fbff, 1.4], seam: [0x4ad0ff, 0xb8f4ff, 1.8] }
    );
    var M = ms.mats, root = makeRoot(), rig = grp(root, 0, 0, 0);
    var P = { root: root, rig: rig, mats: M, set: ms, flashMats: ms.flash, model: "overmind", legs: [], legK: [], legSide: [] };
    var spine = grp(rig, 0, 3.05, 0); P.spine = spine; P.head = spine; P.body = spine;
    mk(spine, ball(k + "GlassBody", 1.0, 12, 9), M.glass, 0, 0.5, 0, 0, 0, 0, 1.55, 1.1, 1.7);
    [[-0.86, 0.5, 0.5, 0.7], [0.86, 0.5, 0.5, 0.7], [-0.7, 0.34, -0.8, 0.62], [0.7, 0.34, -0.8, 0.62], [0, 1.2, -0.15, 0.52]].forEach(function (c, i) {
      mk(spine, cone(k + "Spike" + i, c[3] * 0.5, 1.25, 6), M.bone, c[0], c[1] + 0.5, c[2] - 0.3, c[0] > 0 ? 0.4 : c[0] < 0 ? -0.4 : -1.0, 0, c[0] * -0.2);
    });
    for (var r = 0; r < 3; r++) { var fold = mk(spine, tor(k + "Fold" + r, 1.12 + r * 0.05, 0.07, 5, 18), M.plate, 0, 0.08 + r * 0.44, -0.02, Math.PI / 2, 0, 0); fold.scale.set(1.36, 1.0, 1.44); }
    mk(spine, lat(k + "Carapace", [[0.4, -1.25], [1.15, -1.0], [1.62, -0.42], [1.56, 0.3], [1.0, 0.78], [0.48, 0.86]], 13), M.carapace, 0, 0.25, -0.42, 0, 0, 0, 1.1, 1, 1.02);
    [-1, 1].forEach(function (s) { for (var b = 0; b < 3; b++) mk(spine, cone(k + "Spine", 0.15, 0.86, 6), M.bone, s * 0.68, 1.22 - b * 0.22, -0.9 - b * 0.12, -1.15, 0, s * -0.4); });
    [[-0.6, 0.88, 1.42, 0.19], [0.6, 0.88, 1.42, 0.19], [0, 1.06, 1.56, 0.23]].forEach(function (e2) {
      mk(spine, ball(k + "Eye", e2[3], 8, 6), M.dark, e2[0], e2[1], e2[2]);
      mk(spine, ball(k + "Iris", e2[3] * 0.62, 6, 5), M.eye, e2[0], e2[1], e2[2] + e2[3] * 0.36);
    });
    mk(spine, tor(k + "CoreFrame", 0.62, 0.13, 6, 16), M.dark, 0, 0.18, 1.70);
    var coreGrp = grp(spine, 0, 0.18, 1.76); P.coreGrp = coreGrp;
    var glow = mk(coreGrp, octa(), M.core, 0, 0, 0, 0, 0, 0, 0.42, 0.52, 0.32); P.mouthGlow = glow;
    mk(coreGrp, tor(k + "CoreRing", 0.55, 0.06, 5, 14), M.plate, 0, 0, 0.05);
    [-1, 1].forEach(function (s) {
      for (var i = 0; i < 4; i++) {
        var leg = grp(spine, s * 1.24, -0.16, -1.02 + i * 0.7), knee = grp(leg, s * 1.26, -0.72, 0);
        leg.rotation.z = s * 1.08;
        mk(leg, limb(k + "LegUp", 0.24, 0.16, 1.56, 7), M.carapace, 0, 0, 0);
        mk(leg, cone(k + "LegShard", 0.13, 0.7, 5), M.bone, s * 0.2, -0.5, 0.1, 0, 0, s * -0.55);
        mk(leg, ext(k + "LegPlate", [[-0.15, 0.2], [0.15, 0.2], [0.19, -0.1], [0.04, -0.3], [-0.17, -0.14]], 0.24, 0.03), M.plate, s * 0.1, -0.78, 0.1, 0.3, 0, 0);
        knee.rotation.z = s * -0.34;
        mk(knee, limb(k + "LegLow", 0.17, 0.04, 2.4, 6), M.dark, 0, 0, 0);
        mk(knee, cone(k + "LegTip", 0.1, 0.52, 5), M.bone, 0, -2.44, 0, Math.PI, 0, 0);
        mk(knee, ball(k + "KneeGlow", 0.1, 5, 4), M.seam, 0, 0.02, 0.1);
        P.legs.push(leg); P.legK.push(knee); P.legSide.push(s);
      }
    });
    ["L", "R"].forEach(function (sd, i) {
      var s = i === 0 ? -1 : 1;
      var arm = grp(spine, s * 1.46, 0.05, 0.5), elbow = grp(arm, s * 0.2, -0.5, 0.36);
      mk(arm, limb(k + "ArmUp", 0.3, 0.25, 0.62, 7), M.carapace, 0, 0, 0);
      mk(arm, ball(k + "ArmJoint", 0.28, 8, 6), M.dark, 0, 0, 0);
      mk(elbow, lat(k + "Cannon", [[0.34, 0], [0.42, 0.1], [0.4, 0.5], [0.3, 0.78], [0.36, 0.92], [0.2, 1.02], [0.16, 0.86]], 10), M.dark, 0, 0, 0, Math.PI / 2, 0, 0);
      mk(elbow, tor(k + "CannonRing", 0.4, 0.07, 5, 14), M.plate, 0, 0, -0.62);
      mk(elbow, cone(k + "CannonShard", 0.18, 0.6, 5), M.bone, 0, 0.26, 0.3, 0.5, 0, s * 0.2);
      mk(elbow, ball(k + "CannonMaw", 0.2, 7, 5), M.core, 0, 0, -0.92);
      P["arm" + sd] = arm; P["elbow" + sd] = elbow;
    });
    P.muzzle = new THREE.Object3D(); P.muzzle.position.set(0, 0.2, 1.9); spine.add(P.muzzle);
    P.emitters = [];
    [[-1.5, 4.6, -0.8, 0x8ae8ff], [1.5, 4.6, -0.8, 0x8ae8ff], [0, 5.6, -0.7, 0xd8fbff], [0, 1.6, -1.6, 0x6fd8ff]].forEach(function (c) {
      P.emitters.push(spriteOnto(root, c[3], 2.2, 0.42, c[0], c[1], c[2]));
    });
    P.core = M.core; P.eye = M.eye;
    return { kind: "architect", parts: P, root: root, dispose: function () { for (var i = 0; i < P.emitters.length; i++) P.emitters[i].material.dispose(); disposeSet(ms); }, eyeMats: [M.eye, M.core] };
  }

  /* ------------------------------------------------------------ dispatch */
  var BUILDERS = {
    ghoul: buildGhoul, shard: buildShard, acolyte: buildAcolyte, hailgun: buildHailgun,
    wisp: buildWisp, sentinel: buildSentinel, glazier: buildGlazier, architect: buildArchitect
  };
  var prevBuild = EM.build;
  EM.build = function (type) {
    var fn = BUILDERS[type];
    if (!fn) return prevBuild(type);
    return finalize(fn());
  };
  EM.CRYO_TYPES = Object.keys(BUILDERS);
})();
