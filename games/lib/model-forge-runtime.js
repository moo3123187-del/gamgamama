/* Model Forge runtime — loads .glb files made by Model Forge into three.js.
 *
 *   ModelForgeRuntime.load(url, THREE).then(function (model) {
 *     scene.add(model.group);
 *     var player = ModelForgeRuntime.player(model, THREE);
 *     player.play("Idle");
 *     // every frame: player.update(dt);
 *   });
 *
 * It reads binary glTF 2.0 (JSON + BIN chunks): PBR materials (including
 * KHR_materials_emissive_strength), node hierarchy, normals, UVs and animation clips.
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.ModelForgeRuntime = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  function parse(arrayBuffer, T) {
    if (!T) T = typeof window !== "undefined" ? window.THREE : null;
    if (!T) throw new Error("ModelForgeRuntime needs THREE");
    var dv = new DataView(arrayBuffer);
    if (dv.getUint32(0, true) !== 0x46546C67) throw new Error("Not a GLB file");
    var total = dv.getUint32(8, true), off = 12, json = null, bin = null;
    while (off < total) {
      var clen = dv.getUint32(off, true), ctype = dv.getUint32(off + 4, true);
      var body = arrayBuffer.slice(off + 8, off + 8 + clen);
      if (ctype === 0x4E4F534A) json = JSON.parse(new TextDecoder("utf-8").decode(new Uint8Array(body)));
      else if (ctype === 0x004E4942) bin = body;
      off += 8 + clen;
    }
    if (!json) throw new Error("GLB has no JSON chunk");
    var g = json;

    function readAccessor(idx) {
      var acc = g.accessors[idx], view = g.bufferViews[acc.bufferView];
      var comps = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 }[acc.type];
      var base = (view.byteOffset || 0) + (acc.byteOffset || 0);
      var stride = view.byteStride || (comps * (acc.componentType === 5123 ? 2 : acc.componentType === 5125 || acc.componentType === 5126 ? 4 : 1));
      var count = acc.count;
      var Arr = { 5126: Float32Array, 5123: Uint16Array, 5125: Uint32Array, 5121: Uint8Array, 5122: Int16Array }[acc.componentType];
      if (!acc.bufferView && acc.bufferView !== 0) return new Arr(count * comps);
      if (!view.byteStride) return new Arr(bin, base, count * comps);
      var out = new Arr(count * comps);
      for (var i = 0; i < count; i++) {
        var src = new Arr(bin, base + i * stride, comps);
        out.set(src, i * comps);
      }
      return out;
    }

    /* materials */
    var mats = (g.materials || []).map(function (m) {
      var p = m.pbrMetallicRoughness || {};
      var c = p.baseColorFactor || [1, 1, 1, 1];
      var mat = new T.MeshStandardMaterial({
        color: new T.Color(c[0], c[1], c[2]),
        metalness: p.metallicFactor === undefined ? 0 : p.metallicFactor,
        roughness: p.roughnessFactor === undefined ? 0.7 : p.roughnessFactor,
        transparent: m.alphaMode === "BLEND" || c[3] < 1,
        opacity: c[3],
        side: m.doubleSided ? T.DoubleSide : T.FrontSide
      });
      mat.name = m.name || "";
      if (m.emissiveFactor) {
        mat.emissive = new T.Color(m.emissiveFactor[0], m.emissiveFactor[1], m.emissiveFactor[2]);
        var ext = m.extensions && m.extensions.KHR_materials_emissive_strength;
        mat.emissiveIntensity = ext && ext.emissiveStrength !== undefined ? ext.emissiveStrength : 1;
      }
      return mat;
    });

    /* shared geometries per glTF mesh */
    var geoCache = {};
    function getMesh(idx) {
      if (geoCache[idx] !== undefined) return geoCache[idx];
      var gm = g.meshes[idx], group = new T.Group();
      group.name = (gm.name || "mesh") + "_prims";
      for (var i = 0; i < gm.primitives.length; i++) {
        var pr = gm.primitives[i];
        var geo = new T.BufferGeometry();
        var pos = readAccessor(pr.attributes.POSITION);
        geo.setAttribute("position", new T.BufferAttribute(pos, 3));
        if (pr.attributes.NORMAL !== undefined) {
          var nAcc = g.accessors[pr.attributes.NORMAL];
          geo.setAttribute("normal", new T.BufferAttribute(readAccessor(pr.attributes.NORMAL), 3, !!nAcc.normalized));
        }
        if (pr.attributes.TEXCOORD_0 !== undefined) {
          var uAcc = g.accessors[pr.attributes.TEXCOORD_0];
          geo.setAttribute("uv", new T.BufferAttribute(readAccessor(pr.attributes.TEXCOORD_0), 2, !!uAcc.normalized));
        }
        if (pr.indices !== undefined) geo.setIndex(new T.BufferAttribute(readAccessor(pr.indices), 1));
        if (!geo.attributes.normal) geo.computeVertexNormals();
        geo.computeBoundingSphere();
        geo.computeBoundingBox();
        var mesh = new T.Mesh(geo, mats[pr.material] || new T.MeshStandardMaterial({ color: 0xcccccc }));
        mesh.name = (gm.name || "mesh") + "_" + i;
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        group.add(mesh);
      }
      geoCache[idx] = group;
      return group;
    }

    /* nodes */
    var nodes = (g.nodes || []).map(function (n) {
      var obj;
      if (n.mesh !== undefined) {
        var holder = getMesh(n.mesh).clone(true);
        obj = holder;
        obj.name = n.name || ("node" + nodes.length);
      } else {
        obj = new T.Group();
        obj.name = n.name || ("node" + nodes.length);
      }
      if (n.translation) obj.position.fromArray(n.translation);
      if (n.rotation) obj.quaternion.fromArray(n.rotation);
      if (n.scale) obj.scale.fromArray(n.scale);
      obj.userData.forgeNode = true;
      return obj;
    });
    (g.nodes || []).forEach(function (n, i) {
      if (n.children) for (var k = 0; k < n.children.length; k++) nodes[i].add(nodes[n.children[k]]);
    });
    var rootGroup = new T.Group();
    rootGroup.name = "ForgeModel";
    var scene = g.scenes && g.scenes[g.scene || 0] || { nodes: (g.nodes || []).map(function (_, i) { return i; }) };
    var attached = {};
    (g.nodes || []).forEach(function (n) { if (n.children) n.children.forEach(function (c) { attached[c] = true; }); });
    (scene.nodes || []).forEach(function (i) { if (!attached[i]) rootGroup.add(nodes[i]); });

    /* animations */
    var clips = (g.animations || []).map(function (a) {
      var tracks = [], dur = 0;
      for (var c = 0; c < a.channels.length; c++) {
        var ch = a.channels[c], sm = a.samplers[ch.sampler];
        var node = g.nodes[ch.target.node];
        if (!node) continue;
        var times = readAccessor(sm.input), vals = readAccessor(sm.output);
        var tArr = Array.prototype.slice.call(times);
        var vArr = Array.prototype.slice.call(vals);
        if (tArr.length && tArr[tArr.length - 1] > dur) dur = tArr[tArr.length - 1];
        var nm = node.name;
        if (ch.target.path === "translation") tracks.push(new T.VectorKeyframeTrack(nm + ".position", tArr, vArr));
        else if (ch.target.path === "scale") tracks.push(new T.VectorKeyframeTrack(nm + ".scale", tArr, vArr));
        else if (ch.target.path === "rotation") tracks.push(new T.QuaternionKeyframeTrack(nm + ".quaternion", tArr, vArr));
      }
      return new T.AnimationClip(a.name || "Action", dur, tracks);
    });

    return { group: rootGroup, clips: clips, materials: mats, nodes: nodes, json: g };
  }

  function load(url, T) {
    return fetch(url).then(function (r) {
      if (!r.ok) throw new Error("Model load failed: " + url + " (" + r.status + ")");
      return r.arrayBuffer();
    }).then(function (ab) { return parse(ab, T); });
  }

  /* playback helper: blends named clips on one mixer. */
  function player(model, T, opts) {
    opts = opts || {};
    if (!T) T = window.THREE;
    var mixer = new T.AnimationMixer(model.group);
    var clips = {};
    (model.clips || []).forEach(function (c) { clips[c.name] = c; });
    var actions = {}, current = null, currentName = "";
    function play(name, o) {
      o = o || {};
      var clip = clips[name];
      if (!clip) return null;
      if (current && currentName === name && !o.restart) {
        if (o.loop !== undefined && current.loop !== undefined) current.setLoop(o.loop ? T.LoopRepeat : T.LoopOnce, o.repetitions || Infinity);
        if (o.clampWhenFinished !== undefined) current.clampWhenFinished = !!o.clampWhenFinished;
        if (o.timeScale !== undefined) current.timeScale = o.timeScale;
        return current;
      }
      var next = actions[name];
      if (!next) { next = mixer.clipAction(clip); actions[name] = next; }
      next.reset();
      next.setLoop(o.loop === false ? T.LoopOnce : T.LoopRepeat, o.repetitions === undefined ? Infinity : o.repetitions);
      next.clampWhenFinished = !!o.clampWhenFinished;
      next.timeScale = o.timeScale === undefined ? 1 : o.timeScale;
      next.weight = 1;
      next.enabled = true;
      if (o.fade && current) { next.crossFadeFrom(current, o.fade, true); }
      next.play();
      if (current && current !== next && !o.fade) current.stop();
      current = next; currentName = name;
      return next;
    }
    return {
      mixer: mixer, clips: clips, play: play,
      update: function (dt) { mixer.update(dt); },
      stop: function () { if (current) current.stop(); if (mixer.stopAllAction) mixer.stopAllAction(); current = null; currentName = ""; },
      current: function () { return currentName; }
    };
  }

  /* ---- static light baking ----
     bakeLit(model, T, rig, opts) swaps each MeshStandardMaterial (except those rejected by
     opts.skip(mat, mesh)) for a MeshBasicMaterial with the light rig baked into a vertex colour
     attribute. The model keeps its base colour, a roughness/metalness approximation and its
     emissive glow, but draws without the per-fragment light loop. That loop is the main cost of
     PBR models in software renderers (SwiftShader) and with several point lights.
       rig = { ambient: [r,g,b], hemiSky: [r,g,b], hemiGround: [r,g,b],
               dirs: [{ dir: [x,y,z], color: [r,g,b] }] }   // linear colours, dir points to the light */
  function bakeLit(model, T, rig, opts) {
    opts = opts || {};
    rig = rig || {};
    var amb = rig.ambient || [0, 0, 0];
    var hs = rig.hemiSky || [0, 0, 0], hg = rig.hemiGround || [0, 0, 0];
    var dirs = rig.dirs || [];
    var invPi = 1 / Math.PI;
    var VX = 0, VY = 0.28, VZ = 0.96;
    model.group.updateMatrixWorld(true);
    var matMap = {}, geoDone = {}, nMat = new T.Matrix3();
    function bakedMat(mat) {
      if (matMap[mat.uuid]) return matMap[mat.uuid];
      var b = new T.MeshBasicMaterial({
        color: 0xffffff, vertexColors: true, map: mat.map || null,
        transparent: mat.transparent, opacity: mat.opacity,
        side: mat.side, depthWrite: mat.depthWrite, fog: true
      });
      b.name = mat.name;
      matMap[mat.uuid] = b;
      return b;
    }
    function bakeGeometry(mesh, mat) {
      var geo = mesh.geometry, key = geo.uuid + "|" + mat.uuid;
      if (geoDone[key]) return;
      geoDone[key] = true;
      var pos = geo.attributes.position, nor = geo.attributes.normal;
      var colors = new Float32Array(pos.count * 3);
      var cr = mat.color ? mat.color.r : 1, cg = mat.color ? mat.color.g : 1, cb = mat.color ? mat.color.b : 1;
      var er = mat.emissive ? mat.emissive.r : 0, eg = mat.emissive ? mat.emissive.g : 0, eb = mat.emissive ? mat.emissive.b : 0;
      var emI = mat.emissiveIntensity === undefined ? 1 : mat.emissiveIntensity;
      var metal = mat.metalness || 0, rough = mat.roughness === undefined ? 0.7 : mat.roughness;
      var gloss = 6 + (1 - rough) * 90;
      nMat.getNormalMatrix(mesh.matrixWorld);
      var e = nMat.elements;
      for (var i = 0; i < pos.count; i++) {
        var nx = 0, ny = 1, nz = 0;
        if (nor) {
          nx = nor.getX(i); ny = nor.getY(i); nz = nor.getZ(i);
          var tx = e[0] * nx + e[3] * ny + e[6] * nz;
          var ty = e[1] * nx + e[4] * ny + e[7] * nz;
          var tz = e[2] * nx + e[5] * ny + e[8] * nz;
          nx = tx; ny = ty; nz = tz;
          var nl = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
          nx /= nl; ny /= nl; nz /= nl;
        }
        var hy = ny * 0.5 + 0.5;
        var lr = amb[0] + hg[0] + (hs[0] - hg[0]) * hy;
        var lg = amb[1] + hg[1] + (hs[1] - hg[1]) * hy;
        var lb = amb[2] + hg[2] + (hs[2] - hg[2]) * hy;
        var sr = 0, sg = 0, sb = 0;
        for (var d = 0; d < dirs.length; d++) {
          var dir = dirs[d].dir, col = dirs[d].color;
          var dd = nx * dir[0] + ny * dir[1] + nz * dir[2];
          if (dd > 0) { lr += col[0] * dd; lg += col[1] * dd; lb += col[2] * dd; }
          var hx = dir[0] + VX, hy2 = dir[1] + VY, hz = dir[2] + VZ;
          var hl = Math.sqrt(hx * hx + hy2 * hy2 + hz * hz) || 1;
          var ndh = (nx * hx + ny * hy2 + nz * hz) / hl;
          if (ndh > 0) {
            var sp = Math.pow(ndh, gloss) * (0.05 + metal * 0.6) * (0.4 + (1 - rough) * 0.6);
            sr += col[0] * sp; sg += col[1] * sp; sb += col[2] * sp;
          }
        }
        var kd = (1 - metal * 0.8) * invPi;
        var r = cr * (lr * kd + 0.12 * metal) + sr + er * emI;
        var g = cg * (lg * kd + 0.12 * metal) + sg + eg * emI;
        var b = cb * (lb * kd + 0.12 * metal) + sb + eb * emI;
        colors[i * 3] = r > 4 ? 4 : (r < 0 ? 0 : r);
        colors[i * 3 + 1] = g > 4 ? 4 : (g < 0 ? 0 : g);
        colors[i * 3 + 2] = b > 4 ? 4 : (b < 0 ? 0 : b);
      }
      geo.setAttribute("color", new T.BufferAttribute(colors, 3));
    }
    model.group.traverse(function (o) {
      if (!o.isMesh || !o.material || o.material.isMeshBasicMaterial) return;
      var mat = o.material;
      if (!mat.isMeshStandardMaterial) return;
      if (opts.skip && opts.skip(mat, o)) return;
      bakeGeometry(o, mat);
      o.material = bakedMat(mat);
    });
    return model;
  }

  return { parse: parse, load: load, player: player, bakeLit: bakeLit };
});
