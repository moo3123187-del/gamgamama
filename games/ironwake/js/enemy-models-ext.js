/* Ironwake — extra bestiary models for the three-episode campaign, built from
   extruded, lathed and lofted parts on articulated rigs. Adds riflemen,
   troopers, gunners, imps, hounds, spectres, knights, broodlings, floating
   skulls, gazers, mortar brutes, the Warlord and the Overmind. */
(function () {
  "use strict";
  var IW = window.IW = window.IW || {};
  var T = IW.Tex, THREE = window.THREE;
  var EM = IW.EnemyModels;
  var H = EM.helpers;
  function mk(p, geo, mat, x, y, z, rx, ry, rz, sx, sy, sz) { return H.mk(p, geo, mat, x, y, z, rx, ry, rz, sx, sy, sz); }
  function grp(p, x, y, z) { return H.grp(p, x, y, z); }
  function ext(k, pts, d, b) { return H.ext(k, pts, d, b == null ? 0.03 : b); }
  function lat(k, pts, seg) { return H.lat(k, pts, seg || 10); }
  function limb(k, rt, rb, len, seg) { return H.limb(k, rt, rb, len, seg || 6); }
  function cone(k, r, len, seg) { return H.cone(k, r, len, seg || 5); }
  function ball(k, r, ws, hs) { return H.ball(k, r, ws || 8, hs || 6); }
  function tor(k, r, t, rs, ts, arc) { return H.tor(k, r, t, rs || 5, ts || 12, arc || Math.PI * 2); }
  function disc(k, r, seg) { return H.disc(k, r, seg || 14); }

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

  /* ------------------------------------------------------------ SOLDIERS
     Possessed rifleman, ash trooper and iron gunner share one rig. */
  var SOLDIER = {
    rifleman: { armor: 0x53493f, cloth: 0x2b2520, metal: 0x2c2a28, eye: 0xff6a2e, gun: "rifle", bulk: 1.0, height: 1.0 },
    trooper: { armor: 0x465143, cloth: 0x242b20, metal: 0x262a25, eye: 0xff8a3a, gun: "shotgun", bulk: 1.12, height: 1.04 },
    gunner: { armor: 0x60584c, cloth: 0x2c2622, metal: 0x2a2826, eye: 0xff3a22, gun: "chaingun", bulk: 1.34, height: 1.22 }
  };
  function buildSoldier(kind) {
    var o = SOLDIER[kind], b = o.bulk, k = "sold" + kind;
    var ms = makeMats(
      { armor: ["brutePlate", { color: o.armor }], cloth: ["hideAsh", { color: o.cloth }], metal: ["gunMetal", { color: o.metal }], brass: ["brass"], leather: ["grip", { color: 0x6a523e }] },
      { eye: [o.eye, 0xffc890, 2.5], seam: [0xff4a1a, 0xff9a50, 1.4] }
    );
    var M = ms.mats, root = makeRoot(), rig = grp(root, 0, 0, 0);
    var P = { root: root, rig: rig, mats: M, set: ms, flashMats: ms.flash, model: "soldier" };
    var w = 0.24 * b, hipY = 0.9 * (0.9 + 0.1 * b);
    ["L", "R"].forEach(function (sd, i) {
      var s = i === 0 ? -1 : 1;
      var hip = grp(rig, s * w, hipY, 0), knee = grp(hip, 0, -0.44, 0.02);
      mk(hip, limb(k + "Thigh", 0.165 * b, 0.13 * b, 0.45, 7), M.cloth, 0, 0, 0);
      mk(hip, ext(k + "ThighPlate", [[-0.11, 0.16], [0.11, 0.16], [0.13, -0.1], [0.03, -0.22], [-0.1, -0.12]], 0.2 * b, 0.03), M.armor, s * 0.05, -0.18, 0.06);
      mk(knee, limb(k + "Shin", 0.125 * b, 0.1 * b, 0.44, 7), M.cloth, 0, 0, 0);
      mk(knee, ext(k + "Greave", [[-0.09, 0.16], [0.09, 0.16], [0.1, -0.06], [0.02, -0.2], [-0.08, -0.1]], 0.17 * b, 0.025), M.armor, 0, -0.2, 0.07);
      mk(knee, ext(k + "Boot", [[-0.1, 0.05], [0.1, 0.05], [0.17, -0.08], [0.1, -0.04], [-0.09, -0.03]], 0.22 * b, 0.025), M.leather, 0, -0.42, 0.06, 1.32, 0, 0);
      P["hip" + sd] = hip; P["knee" + sd] = knee;
    });
    // belt kit
    mk(rig, ext(k + "Belt", [[-0.3 * b, 0.07], [0.3 * b, 0.07], [0.32 * b, -0.07], [-0.32 * b, -0.07]], 0.34 * b, 0.03), M.leather, 0, hipY + 0.1, 0.02);
    [-0.2, 0.2].forEach(function (x, j) { mk(rig, ext(k + "Pouch", [[-0.07, 0.09], [0.07, 0.09], [0.07, -0.09], [-0.07, -0.09]], 0.11, 0.02), M.leather, x * b, hipY + 0.06, 0.14 * b); });
    var spine = grp(rig, 0, hipY + 0.32, 0); P.spine = spine;
    mk(spine, ext(k + "Torso", [[-0.3 * b, -0.24], [0.3 * b, -0.24], [0.38 * b, -0.04], [0.4 * b, 0.28], [0.3 * b, 0.44], [-0.3 * b, 0.44], [-0.4 * b, 0.28], [-0.38 * b, -0.04]], 0.34 * b, 0.05), M.cloth, 0, 0.2, 0);
    mk(spine, ext(k + "ChestPlate", [[-0.3 * b, 0.32], [0.3 * b, 0.32], [0.36 * b, 0.12], [0.24 * b, -0.1], [0.0, -0.18], [-0.24 * b, -0.1], [-0.36 * b, 0.12]], 0.13 * b, 0.03), M.armor, 0, 0.26, 0.2 * b);
    mk(spine, ext(k + "ChestSeam", [[-0.035, 0.15], [0.035, 0.15], [0.03, -0.13], [-0.03, -0.13]], 0.04, 0.01), M.seam, 0, 0.24, 0.27 * b + 0.02);
    [-1, 1].forEach(function (s) {
      mk(spine, lat(k + "Pad", [[0.08, -0.04], [0.24 * b, 0.02], [0.27 * b, 0.16], [0.14 * b, 0.24], [0.0, 0.2]], 8), M.armor, s * 0.44 * b, 0.46, 0);
      mk(spine, ext(k + "BackPack", [[-0.22 * b, 0.12], [0.22 * b, 0.12], [0.2 * b, -0.3], [-0.2 * b, -0.3]], 0.16, 0.03), M.metal, 0, 0.24, -0.24 * b);
      mk(spine, cone(k + "Tank", 0.07, 0.34, 6), M.brass, s * 0.12 * b, 0.38, -0.3 * b, 0.12, 0, 0);
    });
    // head: helmet + glowing visor + breather
    var head = grp(spine, 0, 0.78, 0.04); head.rotation.x = -0.06; P.head = head;
    mk(head, limb(k + "Neck", 0.1, 0.12, 0.14, 7), M.cloth, 0, -0.06, -0.02);
    mk(head, ext(k + "Helm", [[-0.2, -0.16], [0.2, -0.16], [0.25, 0.02], [0.19, 0.22], [0.0, 0.29], [-0.19, 0.22], [-0.25, 0.02]], 0.32, 0.055), M.armor, 0, 0.06, 0);
    mk(head, ext(k + "Visor", [[-0.18, 0.04], [0.18, 0.04], [0.14, -0.045], [-0.14, -0.045]], 0.07, 0.015), M.eye, 0, 0.07, 0.17);
    mk(head, ext(k + "Brow", [[-0.22, 0.06], [0.22, 0.06], [0.16, 0.14], [-0.16, 0.14]], 0.1, 0.02), M.metal, 0, 0.14, 0.17);
    mk(head, lat(k + "Breather", [[0.07, 0], [0.11, 0.03], [0.12, 0.09], [0.09, 0.12]], 8), M.metal, 0, -0.13, 0.16, Math.PI / 2, 0, 0);
    mk(head, ext(k + "Crest", [[-0.04, 0.0], [0.04, 0.0], [0.02, 0.16], [-0.02, 0.16]], 0.12, 0.02), M.leather, 0, 0.28, -0.02);
    // arms
    [["L", -1], ["R", 1]].forEach(function (pair) {
      var sd = pair[0], s = pair[1];
      var arm = grp(spine, s * 0.44 * b, 0.44, 0.01), elbow = grp(arm, 0, -0.44, 0);
      mk(arm, limb(k + "Upper", 0.13 * b, 0.11 * b, 0.46, 7), M.cloth, 0, 0, 0);
      mk(arm, ext(k + "ArmPlate", [[-0.1, 0.12], [0.1, 0.12], [0.1, -0.14], [0.0, -0.2], [-0.1, -0.12]], 0.18 * b, 0.025), M.armor, s * 0.04, -0.2, 0.04);
      mk(elbow, limb(k + "Fore", 0.1 * b, 0.12 * b, 0.42, 7), M.cloth, 0, 0, 0);
      mk(elbow, ext(k + "Bracer", [[-0.11, 0.14], [0.11, 0.14], [0.13, -0.04], [0.05, -0.18], [-0.09, -0.1]], 0.17 * b, 0.025), M.armor, 0, -0.22, 0.03);
      mk(elbow, ball(k + "Glove", 0.115 * b, 7, 5), M.leather, 0, -0.46, 0.02);
      P["arm" + sd] = arm; P["elbow" + sd] = elbow;
    });
    // weapon in the right hand, pointing forward (+Z)
    var gun = grp(P.elbowR, 0, -0.46, 0.12); P.gun = gun;
    if (o.gun === "rifle") {
      mk(gun, ext(k + "RifleBody", [[-0.045, -0.07], [0.045, -0.07], [0.05, 0.06], [-0.04, 0.07]], 0.56, 0.012), M.metal, 0, 0.0, 0.34);
      mk(gun, limb(k + "RifleBarrel", 0.026, 0.03, 0.44, 6), M.metal, 0, 0.02, 0.88, Math.PI / 2, 0, 0);
      mk(gun, ext(k + "RifleStock", [[-0.05, 0.08], [0.05, 0.08], [0.06, -0.06], [-0.04, -0.1]], 0.26, 0.012), M.leather, 0, -0.01, -0.02);
      mk(gun, ext(k + "RifleMag", [[-0.035, 0.02], [0.035, 0.02], [0.045, -0.2], [-0.015, -0.24]], 0.09, 0.01), M.metal, 0, -0.13, 0.3, 0.22, 0, 0);
      mk(gun, ext(k + "RifleSight", [[-0.02, 0.02], [0.02, 0.02], [0.015, 0.1], [-0.015, 0.1]], 0.16, 0.01), M.brass, 0, 0.12, 0.42);
      mk(gun, ball(k + "RifleTip", 0.022, 5, 4), M.eye, 0, 0.03, 0.9);
    } else if (o.gun === "shotgun") {
      mk(gun, ext(k + "ShotBody", [[-0.055, -0.08], [0.055, -0.08], [0.06, 0.07], [-0.05, 0.08]], 0.5, 0.014), M.metal, 0, 0, 0.32);
      mk(gun, limb(k + "ShotBarrel", 0.042, 0.046, 0.58, 7), M.metal, 0, 0.035, 1.0, Math.PI / 2, 0, 0);
      mk(gun, limb(k + "ShotMag", 0.032, 0.032, 0.44, 6), M.brass, 0, -0.03, 0.9, Math.PI / 2, 0, 0);
      mk(gun, ext(k + "ShotPump", [[-0.075, 0.06], [0.075, 0.06], [0.075, -0.07], [-0.075, -0.07]], 0.24, 0.025), M.leather, 0, -0.02, 0.62);
      mk(gun, ext(k + "ShotStock", [[-0.055, 0.09], [0.055, 0.09], [0.065, -0.06], [-0.045, -0.11]], 0.3, 0.014), M.leather, 0, -0.01, -0.1);
      mk(gun, ball(k + "ShotTip", 0.03, 5, 4), M.eye, 0, 0.035, 1.0);
    } else {
      mk(gun, ext(k + "ChainHousing", [[-0.085, -0.11], [0.085, -0.11], [0.095, 0.1], [-0.075, 0.12]], 0.62, 0.02), M.metal, 0, 0, 0.38);
      for (var br = 0; br < 3; br++) {
        var a = br / 3 * Math.PI * 2;
        mk(gun, limb(k + "ChainBarrel", 0.03, 0.032, 0.62, 6), M.metal, Math.cos(a) * 0.045, Math.sin(a) * 0.045 + 0.01, 1.3, Math.PI / 2, 0, 0);
      }
      mk(gun, tor(k + "ChainClamp", 0.09, 0.024, 5, 12), M.brass, 0, 0.01, 1.02);
      mk(gun, lat(k + "ChainDrum", [[0.0, -0.1], [0.15, -0.08], [0.17, 0.0], [0.15, 0.08], [0.0, 0.1]], 10), M.brass, -0.16, -0.14, 0.34, 0, 0, Math.PI / 2);
      mk(gun, ext(k + "ChainHandle", [[-0.05, 0.08], [0.05, 0.08], [0.05, -0.09], [-0.05, -0.09]], 0.2, 0.02), M.leather, 0, 0.16, 0.12);
      mk(gun, ball(k + "ChainGlow", 0.045, 5, 4), M.seam, 0.06, 0.09, 0.6);
    }
    P.muzzle = new THREE.Object3D();
    if (o.gun === "rifle") P.muzzle.position.set(0, 0.03, 1.05);
    else if (o.gun === "shotgun") P.muzzle.position.set(0, 0.035, 1.12);
    else P.muzzle.position.set(0, 0.01, 1.42);
    gun.add(P.muzzle);
    P.eye = M.eye; P.core = M.seam;
    return { kind: kind, parts: P, root: root, dispose: function () { disposeSet(ms); }, eyeMats: [M.eye, M.seam] };
  }
  /* ------------------------------------------------------------ FIENDS */
  var FIEND = {
    imp: { hide: 0xa8523a, plate: 0x46342a, bone: 0xd8c8a0, eye: 0xffb040, seam: 0xff7a2a, s: 0.92, spikes: 2, pauldron: false, glowHand: true },
    demon: { hide: 0x8a3e30, plate: 0x3a2c26, bone: 0xe0d0b0, eye: 0xff6a2a, seam: 0xff5a1a, s: 1.26, spikes: 4, pauldron: false, glowHand: false },
    spectre: { hide: 0x96a2bc, plate: 0x4a5266, bone: 0xe8eefc, eye: 0x9fe8ff, seam: 0x7ad8ff, s: 1.26, spikes: 4, pauldron: false, glowHand: false },
    knight: { hide: 0x46523c, plate: 0x6e5c3a, bone: 0xe6dcc0, eye: 0xff7a2a, seam: 0xff5a1a, s: 1.7, spikes: 5, pauldron: true, glowHand: false }
  };
  function buildFiend(kind) {
    var o = FIEND[kind], k = "fiend" + kind, sc = o.s;
    var ms = makeMats(
      { hide: ["hideAsh", { color: o.hide }], plate: ["brutePlate", { color: o.plate }], bone: ["ivory", { color: o.bone }], dark: ["gunMetal", { color: 0x352e2a }] },
      { eye: [o.eye, 0xffd8a0, 2.6], seam: [o.seam, 0xffb050, 1.6] }
    );
    var M = ms.mats, root = makeRoot(), rig = grp(root, 0, 0, 0);
    var P = { root: root, rig: rig, mats: M, set: ms, flashMats: ms.flash, model: "fiend" };
    ["L", "R"].forEach(function (sd, i) {
      var s = i === 0 ? -1 : 1;
      var hip = grp(rig, s * 0.27 * sc, 0.9 * sc, 0), knee = grp(hip, 0, -0.44 * sc, 0.02 * sc);
      mk(hip, limb(k + "Thigh", 0.19 * sc, 0.14 * sc, 0.46 * sc, 7), M.hide, 0, 0, 0);
      mk(hip, ext(k + "HipPlate", [[-0.12, 0.14], [0.12, 0.14], [0.15, -0.08], [0.05, -0.22], [-0.1, -0.12]], 0.22 * sc, 0.03), M.plate, s * 0.05, -0.2 * sc, 0.06 * sc);
      mk(knee, limb(k + "Shin", 0.13 * sc, 0.1 * sc, 0.44 * sc, 7), M.hide, 0, 0, 0);
      mk(knee, ext(k + "ShinPlate", [[-0.09, 0.14], [0.09, 0.14], [0.1, -0.1], [0.0, -0.22], [-0.09, -0.1]], 0.19 * sc, 0.028), M.plate, 0, -0.22 * sc, 0.08 * sc);
      mk(knee, ext(k + "Hoof", [[-0.1, 0.05], [0.1, 0.05], [0.17, -0.1], [0.08, -0.05], [-0.08, -0.04]], 0.24 * sc, 0.03), M.bone, 0, -0.42 * sc, 0.08 * sc, 1.3, 0, 0);
      P["hip" + sd] = hip; P["knee" + sd] = knee;
    });
    mk(rig, ext(k + "Loincloth", [[-0.3 * sc, 0.12], [0.3 * sc, 0.12], [0.36 * sc, -0.16], [0.16 * sc, -0.34], [0.0, -0.2], [-0.14 * sc, -0.36], [-0.34 * sc, -0.16]], 0.42 * sc, 0.035), M.plate, 0, 1.0 * sc, 0.02 * sc);
    var spine = grp(rig, 0, 1.14 * sc, 0.03 * sc); spine.rotation.x = 0.16; P.spine = spine;
    mk(spine, ext(k + "Torso", [[-0.28, -0.4], [0.28, -0.4], [0.44, -0.2], [0.5, 0.14], [0.4, 0.4], [0.18, 0.52], [-0.18, 0.52], [-0.4, 0.4], [-0.5, 0.14], [-0.44, -0.2]], 0.46, 0.07), M.hide, 0, 0, 0);
    mk(spine, ext(k + "ChestPlate", [[-0.26, 0.3], [0.26, 0.3], [0.34, 0.06], [0.2, -0.2], [0.0, -0.3], [-0.2, -0.2], [-0.34, 0.06]], 0.15, 0.035), M.plate, 0, 0.06, 0.26);
    mk(spine, ext(k + "ChestGlow", [[-0.06, 0.14], [0.06, 0.14], [0.09, 0.0], [0.0, -0.16], [-0.09, 0.0]], 0.05, 0.012), M.seam, 0, 0.06, 0.335);
    [-1, 1].forEach(function (s) {
      for (var r = 0; r < 3; r++) mk(spine, ext(k + "Rib", [[-0.11, 0.035], [0.11, 0.035], [0.08, -0.03], [0.0, -0.055], [-0.08, -0.03]], 0.07, 0.016), M.bone, s * 0.3, 0.14 - r * 0.13, 0.17, 0, s * 0.5, s * -0.25);
      if (o.spikes) for (var sp = 0; sp < o.spikes; sp++) mk(spine, cone(k + "BackSpike", 0.085, 0.5, 5), M.bone, s * 0.2, 0.5 - sp * 0.2, -0.24, -1.25, 0, s * -0.25);
    });
    mk(spine, ext(k + "SpineRidge", [[-0.06, 0.34], [0.06, 0.34], [0.05, -0.34], [-0.05, -0.34]], 0.08, 0.02), M.bone, 0, 0.1, -0.25);
    ["L", "R"].forEach(function (sd, i) {
      var s = i === 0 ? -1 : 1;
      var arm = grp(spine, s * 0.54, 0.28, 0.02), elbow = grp(arm, 0, -0.46, 0.02);
      mk(arm, lat(k + "Pauldron", [[0.1, -0.08], [0.23, -0.02], [0.25, 0.14], [0.13, 0.22], [0.0, 0.2]], 8), M.plate, 0, 0.02, 0);
      if (o.pauldron) {
        mk(arm, lat(k + "BigPauldron", [[0.24, -0.16], [0.42, -0.02], [0.46, 0.22], [0.3, 0.37], [0.08, 0.33]], 9), M.plate, s * 0.1, 0.1, 0);
        mk(arm, cone(k + "PauldronHorn", 0.1, 0.56, 6), M.bone, s * 0.32, 0.34, -0.02, -0.25, 0, s * -0.72);
      } else {
        mk(arm, cone(k + "ShoulderSpike", 0.08, 0.4, 6), M.bone, s * 0.12, 0.2, -0.04, -0.2, 0, s * -0.85);
      }
      mk(arm, limb(k + "Upper", 0.15, 0.11, 0.48, 7), M.hide, 0, 0, 0);
      mk(arm, ext(k + "ArmSeam", [[-0.02, 0.14], [0.02, 0.14], [0.018, -0.14], [-0.018, -0.14]], 0.03, 0.006), M.seam, s * 0.11, -0.22, 0.03);
      mk(elbow, limb(k + "Fore", 0.11, 0.16, 0.52, 7), M.hide, 0, 0, 0);
      mk(elbow, ext(k + "Bracer", [[-0.13, 0.14], [0.13, 0.14], [0.16, -0.06], [0.08, -0.22], [-0.08, -0.22], [-0.16, -0.06]], 0.21, 0.03), M.plate, 0, -0.26, 0.02);
      mk(elbow, ext(k + "Claw", [[-0.11, 0.03], [0.11, 0.03], [0.09, -0.2], [0.02, -0.48], [-0.05, -0.24], [-0.1, -0.1]], 0.095, 0.025), M.bone, 0, -0.48, 0.03);
      mk(elbow, cone(k + "ClawTip", 0.06, 0.28, 5), M.bone, s * 0.09, -0.62, 0.06, 0.25, 0, s * -0.3);
      if (o.glowHand && s > 0) mk(elbow, ball(k + "FirePalm", 0.14, 7, 5), M.seam, 0, -0.52, 0.04);
      P["arm" + sd] = arm; P["elbow" + sd] = elbow;
    });
    var head = grp(spine, 0, 0.52, 0.3); head.rotation.x = -0.1; P.head = head;
    mk(head, limb(k + "Neck", 0.12, 0.15, 0.16, 7), M.hide, 0, -0.1, -0.06);
    mk(head, ext(k + "Skull", [[-0.18, -0.14], [0.18, -0.14], [0.23, 0.0], [0.16, 0.18], [0.0, 0.25], [-0.16, 0.18], [-0.23, 0.02]], 0.32, 0.055), M.hide, 0, 0, 0);
    mk(head, ext(k + "Brow", [[-0.2, 0.1], [0.2, 0.1], [0.15, 0.02], [-0.15, 0.02]], 0.1, 0.02), M.plate, 0, 0.06, 0.16);
    mk(head, ext(k + "Jaw", [[-0.13, 0.05], [0.13, 0.05], [0.09, -0.06], [0.0, -0.1], [-0.09, -0.06]], 0.2, 0.02), M.bone, 0, -0.18, 0.07);
    for (var tt = -2; tt <= 2; tt++) mk(head, cone(k + "Tooth", 0.022, 0.09, 4), M.bone, tt * 0.045, -0.13, 0.16, Math.PI, 0, 0);
    [-1, 1].forEach(function (s) {
      mk(head, cone(k + "Tusk", 0.04, 0.17, 5), M.bone, s * 0.12, -0.2, 0.18, -1.25, 0, s * 0.15);
      mk(head, cone(k + "Horn", 0.085, 0.56, 6), M.bone, s * 0.22, 0.2, -0.06, -0.5, 0, s * -0.78);
      if (kind === "knight") mk(head, cone(k + "Horn2", 0.07, 0.44, 6), M.bone, s * 0.14, 0.34, -0.12, -0.75, 0, s * -0.4);
      mk(head, ext(k + "Eye", [[-0.075, -0.026], [0.075, -0.026], [0.075, 0.026], [-0.075, 0.026]], 0.04, 0.01), M.eye, s * 0.1, 0.035, 0.19, 0, 0, s * -0.32);
    });
    P.muzzle = new THREE.Object3D(); P.muzzle.position.set(0, -0.46, 0.32); P.elbowR.add(P.muzzle);
    P.eye = M.eye; P.core = M.seam;
    return { kind: kind, parts: P, root: root, dispose: function () { disposeSet(ms); }, eyeMats: [M.eye, M.seam] };
  }
  /* ------------------------------------------------------------ BROODLING */
  function buildBrood() {
    var k = "brood";
    var ms = makeMats({ hide: ["hideAsh", { color: 0x6a3e2e }], plate: ["brutePlate", { color: 0x40322a }], bone: ["ivory", { color: 0xd8c8a8 }], dark: ["gunMetal"] }, { eye: [0xff8a2a, 0xffd070, 2.6], sac: [0xff5a1a, 0xffa040, 1.5] });
    var M = ms.mats, root = makeRoot();
    var body = grp(root, 0, 0.54, 0);
    var P = { root: root, rig: body, spine: body, mats: M, set: ms, flashMats: ms.flash, model: "brood" };
    mk(body, ext(k + "Back", [[-0.26, 0.1], [0.26, 0.1], [0.34, 0.02], [0.26, -0.14], [-0.26, -0.14], [-0.34, 0.02]], 0.62, 0.06), M.hide, 0, 0, -0.05, Math.PI / 2, 0, 0);
    mk(body, ext(k + "Carapace", [[-0.2, 0.16], [0.2, 0.16], [0.27, 0.02], [0.16, -0.1], [-0.16, -0.1], [-0.27, 0.02]], 0.52, 0.04), M.plate, 0, 0.13, -0.05, Math.PI / 2, 0, 0);
    for (var s = 0; s < 3; s++) mk(body, ball(k + "Sac", 0.1, 6, 4), M.sac, 0, 0.2 - s * 0.05, -0.2 + s * 0.2, 0, 0, 0, 1, 0.7, 1);
    [-1, 1].forEach(function (side) { for (var sp = 0; sp < 3; sp++) mk(body, cone(k + "Spike", 0.05, 0.24, 5), M.bone, side * 0.14, 0.22, -0.16 + sp * 0.16, -0.5, 0, side * -0.5); });
    var head = grp(body, 0, 0.04, 0.36); P.head = head;
    mk(head, ext(k + "Head", [[-0.16, -0.1], [0.16, -0.1], [0.2, 0.03], [0.1, 0.14], [-0.1, 0.14], [-0.2, 0.03]], 0.24, 0.04), M.hide, 0, 0, 0);
    mk(head, ext(k + "Brow", [[-0.18, 0.05], [0.18, 0.05], [0.12, 0.01], [-0.12, 0.01]], 0.1, 0.02), M.plate, 0, 0.06, 0.08);
    [-1, 1].forEach(function (side) {
      mk(head, cone(k + "Mandible", 0.04, 0.26, 5), M.bone, side * 0.09, -0.06, 0.2, 1.35, 0, side * 0.35);
      mk(head, ball(k + "Eye", 0.045, 5, 4), M.eye, side * 0.09, 0.04, 0.12);
    });
    P.legs = [];
    [[-0.3, 0.22], [0.3, 0.22], [-0.32, -0.2], [0.32, -0.2]].forEach(function (c, i) {
      var side = i % 2 ? 1 : -1, leg = grp(body, c[0], -0.06, c[1]); P.legs.push(leg);
      mk(leg, limb(k + "LegUp" + i, 0.06, 0.045, 0.3, 5), M.hide, side * 0.12, -0.1, 0, 0, 0, side * -0.9);
      mk(leg, limb(k + "LegLow" + i, 0.045, 0.02, 0.38, 5), M.plate, side * 0.36, -0.24, 0, 0, 0, side * 0.25);
    });
    P.eye = M.eye; P.core = M.sac;
    return { kind: "brood", parts: P, root: root, dispose: function () { disposeSet(ms); }, eyeMats: [M.eye, M.sac] };
  }

  /* ------------------------------------------------------------ EMBER SKULL */
  function buildSkull() {
    var k = "skull";
    var ms = makeMats({ bone: ["ivory", { color: 0xe6dcc4 }], dark: ["gunMetal", { color: 0x2e2824 }], brass: ["brass"] }, { eye: [0xffb040, 0xffe0a0, 2.8], seam: [0xff6a1a, 0xffb050, 1.7] });
    var M = ms.mats, root = makeRoot(), rig = grp(root, 0, 1.55, 0);
    var P = { root: root, rig: rig, spine: rig, mats: M, set: ms, flashMats: ms.flash, model: "skull" };
    mk(rig, ball(k + "Cranium", 0.34, 10, 8), M.bone, 0, 0.05, 0, 0, 0, 0, 1, 0.94, 1.08);
    mk(rig, ext(k + "Brow", [[-0.3, 0.08], [0.3, 0.08], [0.24, 0.16], [-0.24, 0.16]], 0.3, 0.035), M.bone, 0, 0.16, 0.14, 0.25, 0, 0);
    mk(rig, ext(k + "Cheek", [[-0.24, 0.06], [0.24, 0.06], [0.18, -0.12], [0.06, -0.18], [-0.06, -0.18], [-0.18, -0.12]], 0.26, 0.04), M.bone, 0, -0.12, 0.14);
    mk(rig, ext(k + "Nose", [[-0.05, 0.06], [0.05, 0.06], [0.0, -0.06]], 0.06, 0.01), M.dark, 0, -0.06, 0.3);
    [-1, 1].forEach(function (s) {
      mk(rig, ball(k + "Socket", 0.1, 7, 5), M.dark, s * 0.14, 0.06, 0.26, 0, 0, 0, 1, 0.85, 0.5);
      mk(rig, ball(k + "Eye", 0.062, 6, 5), M.eye, s * 0.14, 0.06, 0.31, 0, 0, 0, 1, 1, 0.6);
      mk(rig, cone(k + "Horn", 0.075, 0.46, 6), M.brass, s * 0.25, 0.3, -0.02, -0.45, 0, s * -0.7);
      mk(rig, cone(k + "Fang", 0.03, 0.14, 4), M.bone, s * 0.16, -0.2, 0.26, Math.PI, 0, 0);
    });
    for (var t = -2; t <= 2; t++) mk(rig, cone(k + "Tooth", 0.026, 0.1, 4), M.bone, t * 0.05, -0.2, 0.3, Math.PI, 0, 0);
    var jaw = grp(rig, 0, -0.2, 0.08); P.jaw = jaw;
    mk(jaw, ext(k + "JawBone", [[-0.2, 0.02], [0.2, 0.02], [0.16, -0.1], [0.0, -0.14], [-0.16, -0.1]], 0.24, 0.035), M.bone, 0, -0.04, 0.14);
    for (var j = -2; j <= 2; j++) mk(jaw, cone(k + "JawTooth", 0.024, 0.09, 4), M.bone, j * 0.05, 0.02, 0.26, 0, 0, 0);
    P.flames = [];
    [[0, 0.36, -0.1, 1.5, 0xff7a22], [0.16, 0.3, -0.16, 1.0, 0xffb050], [-0.16, 0.3, -0.16, 1.0, 0xff5a1a], [0, 0.1, -0.34, 1.25, 0xff8a2a]].forEach(function (f) {
      var sp = spriteOnto(rig, f[4], f[3], 0.7, f[0], f[1], f[2]); P.flames.push(sp);
    });
    P.eye = M.eye; P.core = M.seam;
    return { kind: "skull", parts: P, root: root, dispose: function () { for (var i = 0; i < P.flames.length; i++) P.flames[i].material.dispose(); disposeSet(ms); }, eyeMats: [M.eye, M.seam] };
  }

  /* ------------------------------------------------------------ GAZER */
  function buildGazer() {
    var k = "gazer";
    var ms = makeMats({ sac: ["spitterSac", { color: 0x5c3a64 }], plate: ["brutePlate", { color: 0x443a52 }], bone: ["ivory", { color: 0xe8e0d4 }], dark: ["gunMetal", { color: 0x35303a }] }, { iris: [0xff6ad0, 0xffe0f8, 2.5], seam: [0xff4aa0, 0xffa0d8, 1.8] });
    var M = ms.mats;
    M.pupil = new THREE.MeshBasicMaterial({ color: 0x0a0608 });
    var root = makeRoot(), rig = grp(root, 0, 1.9, 0), body = grp(rig, 0, 0.1, 0);
    var P = { root: root, rig: rig, body: body, spine: rig, mats: M, set: ms, flashMats: ms.flash, model: "gazer" };
    mk(body, lat(k + "Sac", [[0.08, -0.62], [0.34, -0.5], [0.56, -0.22], [0.64, 0.12], [0.56, 0.44], [0.36, 0.66], [0.1, 0.74]], 12), M.sac, 0, 0, -0.18);
    mk(body, tor(k + "Socket", 0.4, 0.08, 6, 16), M.dark, 0, 0.08, 0.38);
    var eye = grp(body, 0, 0.08, 0.42); P.eye = eye;
    mk(eye, ball(k + "Eyeball", 0.34, 12, 9), M.bone, 0, 0, 0.02, 0, 0, 0, 1, 1, 0.8);
    mk(eye, disc(k + "Iris", 0.195, 14), M.iris, 0, 0, 0.3);
    mk(eye, ext(k + "Pupil", [[-0.05, -0.16], [0.05, -0.16], [0.05, 0.16], [-0.05, 0.16]], 0.02, 0.006), M.pupil, 0, 0, 0.32);
    // crown of horns + armoured brow
    mk(body, ext(k + "Brow", [[-0.5, 0.14], [0.5, 0.14], [0.36, -0.06], [-0.36, -0.06]], 0.2, 0.04), M.plate, 0, 0.56, 0.2, 0.3, 0, 0);
    for (var i = 0; i < 3; i++) {
      var a = (i - 1) * 0.56;
      mk(body, cone(k + "Crown", 0.14, 0.72, 6), M.plate, Math.sin(a) * 0.3, 0.82 + Math.cos(a) * 0.1, -0.08, -0.3, 0, -a * 0.8);
    }
    // small side eyes
    [-1, 1].forEach(function (s) {
      mk(body, ball(k + "SideEye", 0.17, 8, 6), M.bone, s * 0.5, 0.34, 0.22, 0, 0, 0, 1, 1, 0.85);
      mk(body, disc(k + "SideIris", 0.09, 10), M.iris, s * 0.54, 0.36, 0.36, 0, s * 0.5, 0);
      var f = grp(body, s * 0.52, 0.04, 0.0); P["fin" + (s < 0 ? "L" : "R")] = f;
      mk(f, ext(k + "Fin", [[0, 0.12], [0.5, 0.3], [0.82, 0.04], [0.64, -0.3], [0.34, -0.24], [0.05, -0.14]], 0.08, 0.025), M.sac, 0, 0, 0, 0, 0, 0, s, 1, 1);
      mk(f, cone(k + "FinTip", 0.06, 0.26, 5), M.bone, s * 0.5, 0.24, 0, 0, 0, s * -0.7);
    });
    P.tents = [];
    [[-0.26, -0.44, 0.1], [0.26, -0.44, 0.1], [-0.18, -0.5, -0.16], [0.18, -0.5, -0.16], [0, -0.52, -0.02]].forEach(function (p, j) {
      var t2 = grp(body, p[0], p[1], p[2]); P.tents.push(t2);
      mk(t2, limb(k + "Tent" + (j % 2), 0.095, 0.02, 0.56 + (j % 2) * 0.18, 5), M.sac, 0, 0, 0, 0, 0, 0);
    });
    P.muzzle = new THREE.Object3D(); P.muzzle.position.set(0, -0.28, 0.6); body.add(P.muzzle);
    P.eyeGlow = M.iris; P.core = M.seam;
    return { kind: "gazer", parts: P, root: root, dispose: function () { disposeSet(ms); }, eyeMats: [M.iris, M.seam] };
  }
  /* ------------------------------------------------------------ MORTAR BRUTE */
  function buildMortar() {
    var k = "mortar";
    var ms = makeMats({ plate: ["brutePlate", { color: 0x5e4c3e }], dark: ["gunMetal", { color: 0x3a3632 }], brass: ["brass"], bone: ["ivory", { color: 0xd8ccb4 }] }, { eye: [0xff6a2a, 0xffb050, 2.4], core: [0xff5a1a, 0xffb050, 2.0], seam: [0xff5a14, 0xff9a3a, 1.4] });
    var M = ms.mats, root = makeRoot(), rig = grp(root, 0, 0, 0);
    var P = { root: root, rig: rig, mats: M, set: ms, flashMats: ms.flash, model: "mortar" };
    ["L", "R"].forEach(function (sd, i) {
      var s = i === 0 ? -1 : 1;
      var hip = grp(rig, s * 0.48, 0.86, 0), knee = grp(hip, 0, -0.42, 0.02);
      mk(hip, limb(k + "Thigh", 0.27, 0.22, 0.46, 6), M.plate, 0, 0, 0);
      mk(knee, limb(k + "Shin", 0.22, 0.28, 0.44, 6), M.plate, 0, 0, 0);
      mk(knee, ext(k + "Foot", [[-0.24, 0.12], [0.24, 0.12], [0.32, -0.12], [-0.18, -0.12]], 0.46, 0.045), M.dark, 0, -0.4, 0.12, 1.25, 0, 0);
      P["hip" + sd] = hip; P["knee" + sd] = knee;
    });
    var spine = grp(rig, 0, 1.72, 0); P.spine = spine;
    mk(spine, ext(k + "Torso", [[-0.64, -0.58], [0.64, -0.58], [0.88, -0.22], [0.98, 0.32], [0.7, 0.68], [0.22, 0.82], [-0.22, 0.82], [-0.7, 0.68], [-0.98, 0.32], [-0.88, -0.22]], 0.92, 0.1), M.plate, 0, 0, 0);
    mk(spine, ext(k + "Belly", [[-0.44, 0.18], [0.44, 0.18], [0.36, -0.18], [0, -0.3], [-0.36, -0.18]], 0.18, 0.04), M.dark, 0, -0.52, 0.38);
    [-1, 1].forEach(function (s) { for (var vs = 0; vs < 3; vs++) mk(spine, ext(k + "Vent", [[-0.13, 0.04], [0.13, 0.04], [0.1, -0.04], [-0.1, -0.04]], 0.06, 0.012), M.seam, s * 0.82, 0.36 - vs * 0.16, 0.44, 0, s * 0.42, 0); });
    // shoulder rocket rack on the creature's left shoulder (visible on the right of the model)
    var pod = grp(spine, 0.78, 0.9, -0.1); P.pod = pod; P.podZ = -0.1;
    mk(pod, ext(k + "Rack", [[-0.36, 0.22], [0.36, 0.22], [0.42, -0.14], [0.3, -0.32], [-0.3, -0.32], [-0.42, -0.14]], 1.0, 0.06), M.dark, 0, 0, 0.1, Math.PI / 2, 0, 0);
    [[-0.2, 0.1], [0.2, 0.1], [-0.2, -0.12], [0.2, -0.12]].forEach(function (c, j) {
      mk(pod, lat(k + "Tube" + j, [[0.09, 0], [0.13, 0], [0.13, 0.06], [0.1, 0.08], [0.09, 0.08]], 9), M.brass, c[0], c[1], 0.56, Math.PI / 2, 0, 0);
      mk(pod, lat(k + "TubeIn", [[0.0, 0], [0.085, 0], [0.085, 0.5]], 8), M.dark, c[0], c[1], 0.62, Math.PI / 2, 0, 0);
      mk(pod, cone(k + "RocketTip" + j, 0.07, 0.2, 7), M.core, c[0], c[1], 0.98, Math.PI / 2, 0, 0);
    });
    mk(spine, lat(k + "PauldronL", [[0.24, -0.12], [0.52, 0.04], [0.58, 0.34], [0.42, 0.56], [0.16, 0.6], [0.0, 0.5]], 8), M.plate, -1.0, 0.38, 0);
    mk(spine, cone(k + "SpikeL", 0.15, 0.55, 5), M.bone, -1.14, 0.88, -0.05, 0, 0, 0.45);
    var head = grp(spine, 0, 1.0, 0.46); P.head = head;
    mk(head, ext(k + "Helm", [[-0.26, -0.24], [0.26, -0.24], [0.31, 0.04], [0.18, 0.32], [0, 0.42], [-0.18, 0.32], [-0.31, 0.04]], 0.36, 0.055), M.plate, 0, 0, 0);
    [-1, 1].forEach(function (s) {
      mk(head, ext(k + "Eye", [[-0.075, -0.032], [0.075, -0.032], [0.075, 0.032], [-0.075, 0.032]], 0.04, 0.01), M.eye, s * 0.125, -0.02, 0.225, 0, 0, s * -0.24);
      mk(head, cone(k + "Horn", 0.1, 0.5, 5), M.bone, s * 0.28, 0.28, -0.06, -0.35, 0, s * -0.8);
    });
    ["L", "R"].forEach(function (sd, i) {
      var s = i === 0 ? -1 : 1;
      var arm = grp(spine, s * 1.02, 0.36, 0.02), elbow = grp(arm, 0, -0.64, 0.02);
      mk(arm, limb(k + "Upper", 0.3, 0.25, 0.66, 7), M.plate, 0, 0, 0);
      mk(elbow, limb(k + "Fore", 0.25, 0.34, 0.72, 7), M.plate, 0, 0, 0);
      mk(elbow, lat(k + "Fist", [[0.2, -0.34], [0.4, -0.3], [0.46, -0.1], [0.42, 0.08], [0.22, 0.14], [0.1, 0.04]], 8), M.dark, 0, -0.72, 0.02);
      P["arm" + sd] = arm; P["elbow" + sd] = elbow;
    });
    [-1, 1].forEach(function (s) { mk(spine, lat(k + "Stack", [[0.15, 0], [0.17, 0.1], [0.12, 0.5], [0.18, 0.66], [0.14, 0.72]], 7), M.dark, s * 0.42, 0.5, -0.44); mk(spine, ball(k + "StackGlow", 0.12, 6, 4), M.core, s * 0.42, 1.24, -0.44); });
    P.muzzle = new THREE.Object3D(); P.muzzle.position.set(0.78, 0.9, 1.0); spine.add(P.muzzle);
    P.core = M.core; P.eye = M.eye;
    return { kind: "mortar", parts: P, root: root, dispose: function () { disposeSet(ms); }, eyeMats: [M.eye, M.core] };
  }

  /* ------------------------------------------------------------ THE WARLORD */
  function buildWarlord() {
    var k = "war";
    var ms = makeMats(
      { armor: ["brutePlate", { color: 0x8a4636 }], iron: ["bossIron", { color: 0x8a8480 }], dark: ["gunMetal", { color: 0x322a28 }], brass: ["brass", { color: 0xffc080 }], bone: ["ivory", { color: 0xe0d2b4 }] },
      { eye: [0xff3a1a, 0xffb080, 2.7], core: [0xff5a1e, 0xffd070, 2.3], seam: [0xff4a1a, 0xffb050, 1.8] }
    );
    var M = ms.mats, root = makeRoot(), rig = grp(root, 0, 0, 0);
    var P = { root: root, rig: rig, mats: M, set: ms, flashMats: ms.flash, model: "warlord" };
    ["L", "R"].forEach(function (sd, i) {
      var s = i === 0 ? -1 : 1;
      var hip = grp(rig, s * 0.84, 1.56, 0), knee = grp(hip, 0, -0.78, 0.04);
      mk(hip, limb(k + "Thigh", 0.48, 0.4, 0.82, 7), M.armor, 0, 0, 0);
      mk(hip, ext(k + "ThighSeam", [[-0.05, 0.24], [0.05, 0.24], [0.045, -0.24], [-0.045, -0.24]], 0.07, 0.015), M.seam, 0, -0.4, 0.42);
      mk(knee, limb(k + "Shin", 0.4, 0.52, 0.74, 7), M.armor, 0, 0, 0);
      mk(knee, ext(k + "Greave", [[-0.3, 0.24], [0.3, 0.24], [0.34, -0.1], [0.14, -0.34], [-0.14, -0.34], [-0.34, -0.1]], 0.34, 0.06), M.brass, 0, -0.34, 0.42);
      mk(knee, ext(k + "Hoof", [[-0.42, 0.26], [0.42, 0.26], [0.62, -0.2], [0.3, -0.1], [-0.3, -0.1], [-0.62, -0.2]], 0.84, 0.07), M.dark, 0, -0.66, 0.22, 1.25, 0, 0);
      mk(knee, cone(k + "Toe", 0.2, 0.6, 6), M.bone, 0, -0.86, 0.78, 1.2, 0, 0);
      P["hip" + sd] = hip; P["knee" + sd] = knee;
    });
    var spine = grp(rig, 0, 2.78, 0); P.spine = spine;
    mk(spine, ext(k + "Waist", [[-0.88, 0.22], [0.88, 0.22], [1.04, -0.32], [0.58, -0.56], [-0.58, -0.56], [-1.04, -0.32]], 1.2, 0.08), M.dark, 0, -0.66, 0);
    mk(spine, ext(k + "Torso", [[-1.02, -0.86], [1.02, -0.86], [1.38, -0.38], [1.5, 0.34], [1.12, 0.86], [0.36, 1.0], [-0.36, 1.0], [-1.12, 0.86], [-1.5, 0.34], [-1.38, -0.38]], 1.26, 0.12), M.armor, 0, 0, 0);
    mk(spine, ext(k + "ChestPlate", [[-0.86, 0.42], [0.86, 0.42], [0.68, 0.66], [-0.68, 0.66]], 0.22, 0.045), M.brass, 0, 0, 0.56);
    // furnace heart, behind sliding armour plates (grilleL / grilleR)
    mk(spine, tor(k + "CoreFrame", 0.56, 0.13, 6, 16), M.dark, 0, 0.02, 0.72);
    var mouthGlow = mk(spine, disc(k + "CoreGlow", 0.5, 16), M.core, 0, 0.02, 0.74); P.mouthGlow = mouthGlow;
    var coreGrp = grp(spine, 0, 0.02, 0.78); P.coreGrp = coreGrp;
    mk(coreGrp, lat(k + "Core", [[0.0, -0.28], [0.2, -0.18], [0.28, 0.0], [0.2, 0.2], [0.0, 0.3]], 8), M.core, 0, 0, 0, Math.PI / 2, 0, 0);
    var gl = grp(spine, 0, 0.02, 0.9), gr = grp(spine, 0, 0.02, 0.9); P.grilleL = gl; P.grilleR = gr;
    mk(gl, ext(k + "PlateL", [[-0.56, 0.56], [0.02, 0.56], [0.02, -0.56], [-0.56, -0.56]], 0.08, 0.025), M.armor, 0, 0, 0);
    mk(gr, ext(k + "PlateR", [[-0.02, 0.56], [0.56, 0.56], [0.56, -0.56], [-0.02, -0.56]], 0.08, 0.025), M.armor, 0, 0, 0);
    [-0.3, 0.3].forEach(function (x) { mk(gl, ext(k + "PlateSeamL", [[-0.035, 0.44], [0.035, 0.44], [0.035, -0.44], [-0.035, -0.44]], 0.04, 0.01), M.seam, x, 0, 0.06); mk(gr, ext(k + "PlateSeamR", [[-0.035, 0.44], [0.035, 0.44], [0.035, -0.44], [-0.035, -0.44]], 0.04, 0.01), M.seam, x, 0, 0.06); });
    // back spikes
    [-1, 1].forEach(function (s) { for (var b = 0; b < 3; b++) mk(spine, cone(k + "BackSpike", 0.16, 0.9, 5), M.bone, s * 0.5, 0.62 - b * 0.36, -0.66, -1.1, 0, s * -0.35); });
    // shoulder rocket pods
    P.pods = [];
    [-1, 1].forEach(function (s, pi) {
      mk(spine, lat(k + "Shoulder", [[0.44, -0.28], [0.86, 0.0], [0.92, 0.5], [0.68, 0.9], [0.36, 1.0], [0.18, 0.84]], 9), M.armor, s * 1.52, 0.58, 0);
      var pod = grp(spine, s * 1.78, 1.12, 0.02); P.pods.push(pod);
      mk(pod, ext(k + "PodRack", [[-0.44, 0.4], [0.44, 0.4], [0.5, -0.2], [0.34, -0.42], [-0.34, -0.42], [-0.5, -0.2]], 1.1, 0.07), M.dark, 0, 0, 0.1, Math.PI / 2, 0, 0);
      [[-0.22, 0.2], [0.22, 0.2], [-0.22, -0.2], [0.22, -0.2]].forEach(function (c, j) {
        mk(pod, lat(k + "PodTube" + j, [[0.11, 0], [0.16, 0], [0.16, 0.07], [0.12, 0.1], [0.11, 0.1]], 9), M.brass, c[0], c[1], 0.6, Math.PI / 2, 0, 0);
        mk(pod, lat(k + "PodIn" + j, [[0.0, 0], [0.1, 0], [0.1, 0.56]], 8), M.dark, c[0], c[1], 0.66, Math.PI / 2, 0, 0);
        mk(pod, cone(k + "PodTip" + j, 0.085, 0.24, 7), M.core, c[0], c[1], 1.06, Math.PI / 2, 0, 0);
      });
    });
    // horned skull head
    var head = grp(spine, 0, 1.42, 0.36); P.head = head;
    mk(head, ext(k + "Skull", [[-0.42, -0.38], [0.42, -0.38], [0.52, 0.02], [0.36, 0.44], [0.08, 0.62], [-0.08, 0.62], [-0.36, 0.44], [-0.52, 0.02]], 0.56, 0.08), M.bone, 0, 0, 0);
    mk(head, ext(k + "Visor", [[-0.44, 0.1], [0.44, 0.1], [0.32, -0.08], [-0.32, -0.08]], 0.2, 0.035), M.dark, 0, 0.02, 0.3);
    mk(head, ext(k + "Maw", [[-0.3, -0.12], [0.3, -0.12], [0.22, -0.34], [0.0, -0.44], [-0.22, -0.34]], 0.24, 0.035), M.bone, 0, -0.2, 0.28);
    for (var tt = -2; tt <= 2; tt++) mk(head, cone(k + "Tooth", 0.04, 0.16, 4), M.bone, tt * 0.09, -0.34, 0.32, Math.PI, 0, 0);
    [-1, 1].forEach(function (s) {
      mk(head, ext(k + "Eye", [[-0.1, -0.04], [0.1, -0.04], [0.1, 0.04], [-0.1, 0.04]], 0.06, 0.012), M.eye, s * 0.21, 0.03, 0.375, 0, 0, s * -0.22);
      mk(head, cone(k + "Horn", 0.18, 1.25, 6), M.bone, s * 0.48, 0.5, -0.08, -0.3, 0, s * -0.86);
      mk(head, cone(k + "Horn2", 0.11, 0.7, 6), M.brass, s * 0.34, 0.4, -0.22, -0.7, 0, s * -0.55);
    });
    mk(head, cone(k + "Crest", 0.12, 0.6, 5), M.brass, 0, 0.82, 0.02, 0.1, 0, 0);
    // arms
    ["L", "R"].forEach(function (sd, i) {
      var s = i === 0 ? -1 : 1;
      var arm = grp(spine, s * 1.6, 0.52, 0.03), elbow = grp(arm, 0, -1.0, 0.04);
      mk(arm, limb(k + "Upper", 0.46, 0.38, 1.06, 8), M.armor, 0, 0, 0);
      mk(arm, ext(k + "UpperSeam", [[-0.055, 0.3], [0.055, 0.3], [0.05, -0.3], [-0.05, -0.3]], 0.07, 0.015), M.seam, s * 0.4, -0.5, 0.08, 0, 0, s * -0.12);
      mk(elbow, limb(k + "Fore", 0.38, 0.56, 1.28, 8), M.armor, 0, 0, 0);
      mk(elbow, ext(k + "Bracer", [[-0.46, 0.3], [0.46, 0.3], [0.54, -0.12], [0.24, -0.4], [-0.24, -0.4], [-0.54, -0.12]], 0.34, 0.06), M.brass, 0, -0.72, 0.34);
      mk(elbow, lat(k + "Fist", [[0.3, -0.62], [0.66, -0.54], [0.74, -0.18], [0.66, 0.14], [0.36, 0.24], [0.16, 0.08]], 9), M.dark, 0, -1.3, 0.03);
      mk(elbow, cone(k + "Knuck", 0.16, 0.44, 5), M.bone, 0, -1.6, 0.44, 1.05, 0, 0);
      P["arm" + sd] = arm; P["elbow" + sd] = elbow;
    });
    P.core = M.core; P.eye = M.eye; P.muzzle = new THREE.Object3D(); P.muzzle.position.set(0, 0.6, 1.3); spine.add(P.muzzle);
    P.emitters = [];
    [[-1.78, 4.9, -0.4], [1.78, 4.9, -0.4], [0, 5.6, -0.8]].forEach(function (c, i) {
      var sp = spriteOnto(root, i === 2 ? 0xffb050 : 0xff6a2a, 2.0, 0.5, c[0], c[1], c[2]); P.emitters.push(sp);
    });
    return { kind: "warlord", parts: P, root: root, dispose: function () { for (var i = 0; i < P.emitters.length; i++) P.emitters[i].material.dispose(); disposeSet(ms); }, eyeMats: [M.eye, M.core] };
  }
  /* ------------------------------------------------------------ THE OVERMIND */
  function buildOvermind() {
    var k = "om";
    var ms = makeMats(
      { brain: ["spitterSac", { color: 0xb04a7a, emissive: 0x4a1430, emissiveIntensity: 0.5 }], carapace: ["bossIron", { color: 0x8a8490 }], dark: ["gunMetal", { color: 0x322c36 }], plate: ["brutePlate", { color: 0x54485a }], bone: ["ivory", { color: 0xdcd0c8 }] },
      { eye: [0xff5ad0, 0xffd0f4, 2.6], core: [0x8ae8ff, 0xd0f8ff, 2.4], seam: [0x6ad8ff, 0xb0f0ff, 1.8] }
    );
    var M = ms.mats, root = makeRoot(), rig = grp(root, 0, 0, 0);
    var P = { root: root, rig: rig, mats: M, set: ms, flashMats: ms.flash, model: "overmind", legs: [], legK: [], legSide: [] };
    var spine = grp(rig, 0, 3.05, 0); P.spine = spine; P.head = spine; P.body = spine;
    // pulsing brain mass
    mk(spine, ball(k + "Brain", 1.0, 14, 10), M.brain, 0, 0.5, 0, 0, 0, 0, 1.8, 1.24, 1.95);
    [[-0.78, 0.42, 0.72, 0.72], [0.78, 0.42, 0.72, 0.72], [-0.72, 0.34, -0.78, 0.64], [0.72, 0.34, -0.78, 0.64], [0, 1.15, -0.1, 0.56]].forEach(function (c, i) {
      mk(spine, ball(k + "Lobe" + i, c[3], 9, 7), M.brain, c[0], c[1], c[2], 0, 0, 0, 1.05, 0.9, 1.05);
    });
    for (var r = 0; r < 3; r++) {
      var ring = mk(spine, tor(k + "Fold" + r, 1.18, 0.075, 5, 18), M.plate, 0, 0.08 + r * 0.44, -0.02, Math.PI / 2, 0, 0);
      ring.scale.set(1.42, 1.0, 1.5);
    }
    // armoured carapace + stem
    mk(spine, lat(k + "Carapace", [[0.4, -1.25], [1.2, -1.0], [1.7, -0.42], [1.62, 0.3], [1.05, 0.78], [0.5, 0.86]], 14), M.carapace, 0, 0.25, -0.42, 0, 0, 0, 1.15, 1, 1.05);
    [-1, 1].forEach(function (s) { for (var b = 0; b < 3; b++) mk(spine, cone(k + "Spine", 0.16, 0.8, 6), M.bone, s * 0.7, 1.2 - b * 0.22, -0.9 - b * 0.12, -1.15, 0, s * -0.4); });
    // three eyes and the central core
    [[-0.62, 0.86, 1.48, 0.2], [0.62, 0.86, 1.48, 0.2], [0, 1.05, 1.62, 0.24]].forEach(function (e2) {
      mk(spine, ball(k + "Eye", e2[3], 8, 6), M.dark, e2[0], e2[1], e2[2]);
      mk(spine, ball(k + "Iris", e2[3] * 0.62, 6, 5), M.eye, e2[0], e2[1], e2[2] + e2[3] * 0.36);
    });
    mk(spine, tor(k + "CoreFrame", 0.62, 0.13, 6, 16), M.dark, 0, 0.18, 1.78);
    var coreGrp = grp(spine, 0, 0.18, 1.84); P.coreGrp = coreGrp;
    var glow = mk(coreGrp, ball(k + "Core", 0.45, 12, 9), M.core, 0, 0, 0, 0, 0, 0, 1, 1, 0.7); P.mouthGlow = glow;
    mk(coreGrp, tor(k + "CoreRing", 0.52, 0.06, 5, 14), M.plate, 0, 0, 0.05);
    // eight spider legs
    [-1, 1].forEach(function (s) {
      for (var i = 0; i < 4; i++) {
        var leg = grp(spine, s * 1.28, -0.16, -1.05 + i * 0.72), knee = grp(leg, s * 1.3, -0.74, 0);
        leg.rotation.z = s * 1.08;
        mk(leg, limb(k + "LegUp", 0.26, 0.18, 1.6, 7), M.carapace, 0, 0, 0);
        mk(leg, ext(k + "LegPlate", [[-0.16, 0.2], [0.16, 0.2], [0.2, -0.1], [0.04, -0.3], [-0.18, -0.14]], 0.26, 0.035), M.plate, s * 0.1, -0.78, 0.1, 0.3, 0, 0);
        knee.rotation.z = s * -0.34;
        mk(knee, limb(k + "LegLow", 0.19, 0.04, 2.46, 6), M.dark, 0, 0, 0);
        mk(knee, cone(k + "LegTip", 0.1, 0.46, 5), M.bone, 0, -2.5, 0, Math.PI, 0, 0);
        mk(knee, ball(k + "KneeGlow", 0.11, 5, 4), M.seam, 0, 0.02, 0.1);
        P.legs.push(leg); P.legK.push(knee); P.legSide.push(s);
      }
    });
    // two plasma cannon arms
    ["L", "R"].forEach(function (sd, i) {
      var s = i === 0 ? -1 : 1;
      var arm = grp(spine, s * 1.5, 0.05, 0.5), elbow = grp(arm, s * 0.2, -0.52, 0.36);
      mk(arm, limb(k + "ArmUp", 0.32, 0.27, 0.62, 7), M.carapace, 0, 0, 0);
      mk(arm, ball(k + "ArmJoint", 0.3, 8, 6), M.dark, 0, 0, 0);
      mk(elbow, lat(k + "Cannon", [[0.34, 0], [0.42, 0.1], [0.4, 0.5], [0.3, 0.78], [0.36, 0.92], [0.2, 1.02], [0.16, 0.86]], 11), M.dark, 0, 0, 0, Math.PI / 2, 0, 0);
      mk(elbow, tor(k + "CannonRing", 0.4, 0.07, 5, 14), M.plate, 0, 0, -0.62);
      mk(elbow, ball(k + "CannonMaw", 0.2, 7, 5), M.core, 0, 0, -0.92);
      P["arm" + sd] = arm; P["elbow" + sd] = elbow;
    });
    P.muzzle = new THREE.Object3D(); P.muzzle.position.set(0, 0.2, 1.9); spine.add(P.muzzle);
    P.emitters = [];
    [[-1.5, 4.6, -0.8], [1.5, 4.6, -0.8], [0, 5.6, -0.7], [0, 1.6, -1.6]].forEach(function (c, i) {
      var sp = spriteOnto(root, i === 3 ? 0xff6ad0 : 0x8ae8ff, 2.2, 0.42, c[0], c[1], c[2]); P.emitters.push(sp);
    });
    P.core = M.core; P.eye = M.eye;
    return { kind: "overmind", parts: P, root: root, dispose: function () { for (var i = 0; i < P.emitters.length; i++) P.emitters[i].material.dispose(); disposeSet(ms); }, eyeMats: [M.eye, M.core] };
  }

  /* ------------------------------------------------------------ dispatch */
  var BUILDERS = {
    rifleman: function () { return buildSoldier("rifleman"); },
    trooper: function () { return buildSoldier("trooper"); },
    gunner: function () { return buildSoldier("gunner"); },
    imp: function () { return buildFiend("imp"); },
    demon: function () { return buildFiend("demon"); },
    spectre: function () { return buildFiend("spectre"); },
    knight: function () { return buildFiend("knight"); },
    brood: buildBrood, skull: buildSkull, gazer: buildGazer, mortar: buildMortar,
    warlord: buildWarlord, overmind: buildOvermind
  };
  var baseBuild = EM.build;
  EM.build = function (type) {
    var fn = BUILDERS[type];
    if (!fn) return baseBuild(type);
    return finalize(fn());
  };
  EM.EXT_TYPES = Object.keys(BUILDERS);
})();
