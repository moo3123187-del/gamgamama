/* Model Forge Studio — an original, Blender-style modeling workspace.
 * Viewport: three.js preview of Model Forge meshes. Export writes real binary glTF (.glb).
 */
(function () {
  "use strict";

  var F = window.ModelForge, R = window.ModelForgeRuntime, T = window.THREE;
  var $ = function (id) { return document.getElementById(id); };
  if (!F || !R || !T) {
    document.body.innerHTML = "<div style='padding:24px;color:#ddd'>Model Forge Studio needs WebGL and its local libraries.</div>";
    return;
  }

  var DEG = Math.PI / 180;
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function fmt(v) { return String(Math.round(v * 100) / 100); }
  function hexToRgb(hex) {
    var n = parseInt(String(hex).replace("#", ""), 16);
    if (isNaN(n)) return [0.8, 0.8, 0.8];
    return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
  }
  function rgbToHex(c) {
    function h(v) { var s = Math.round(clamp(v, 0, 1) * 255).toString(16); return s.length < 2 ? "0" + s : s; }
    return "#" + h(c[0]) + h(c[1]) + h(c[2]);
  }

  /* ---------------- three.js scene ---------------- */

  var canvas = $("view"), viewportEl = $("viewport");
  var renderer = new T.WebGLRenderer({ canvas: canvas, antialias: true, alpha: false, powerPreference: "high-performance" });
  renderer.setPixelRatio(1);
  renderer.setClearColor(0x35353b, 1);
  if (T.sRGBEncoding) renderer.outputEncoding = T.sRGBEncoding;

  var scene = new T.Scene();
  scene.fog = new T.Fog(0x35353b, 16, 42);
  var camera = new T.PerspectiveCamera(42, 1, 0.05, 200);

  scene.add(new T.HemisphereLight(0xe6eeff, 0x2a2a30, 0.8));
  var keyLight = new T.DirectionalLight(0xffffff, 1.2); keyLight.position.set(4.5, 7.5, 5); scene.add(keyLight);
  var fillLight = new T.DirectionalLight(0x8fb4ff, 0.45); fillLight.position.set(-6, 3, -5); scene.add(fillLight);
  var rimLight = new T.DirectionalLight(0xffc890, 0.4); rimLight.position.set(0, 2.5, -7); scene.add(rimLight);

  var grid = new T.GridHelper(24, 24, 0x60606c, 0x45454d);
  grid.position.y = 0.002; scene.add(grid);
  function axisLine(b, color) {
    var g = new T.BufferGeometry().setFromPoints([new T.Vector3(0, 0.004, 0), new T.Vector3(b[0], b[1], b[2])]);
    scene.add(new T.Line(g, new T.LineBasicMaterial({ color: color })));
  }
  axisLine([2.4, 0.004, 0], 0xd9574a);
  axisLine([0, 2.4, 0.004], 0x6bbf59);
  axisLine([0, 0.004, 2.4], 0x4f7fd0);

  var cam = { theta: 0.66, phi: 1.12, radius: 7.6, target: new T.Vector3(0, 0.95, 0) };
  function updateCamera() {
    var sp = Math.sin(cam.phi), cp = Math.cos(cam.phi);
    camera.position.set(
      cam.target.x + cam.radius * sp * Math.sin(cam.theta),
      cam.target.y + cam.radius * cp,
      cam.target.z + cam.radius * sp * Math.cos(cam.theta)
    );
    camera.lookAt(cam.target);
  }
  updateCamera();

  /* ---------------- state ---------------- */

  var objects = [], selectedId = null, nextId = 1, undoStack = [];
  var helper = null, importedPreview = null;
  var time = 0, duration = 2.4, playing = false, playLast = 0;
  var syncing = false;
  var toastTimer = null;

  function byId(id) { for (var i = 0; i < objects.length; i++) if (objects[i].id === id) return objects[i]; return null; }
  function uniqueName(base) {
    var name = base, n = 1;
    while (objects.some(function (o) { return o.name === name; })) { n++; name = base + "." + ("00" + n).slice(-3); }
    return name;
  }

  /* ---------------- mesh builders (Blender-style Add menu) ---------------- */

  function buildWing() {
    var sections = [
      { x: 0.0, c: 1.0, y: 0.0, sweep: 0.16 },
      { x: 0.3, c: 0.94, y: 0.035, sweep: 0.24 },
      { x: 0.62, c: 0.78, y: 0.08, sweep: 0.36 },
      { x: 0.88, c: 0.52, y: 0.13, sweep: 0.52 },
      { x: 1.02, c: 0.24, y: 0.165, sweep: 0.66 },
      { x: 1.06, c: 0.06, y: 0.175, sweep: 0.72 }
    ];
    var prof = [[0, -0.55], [0.06, -0.36], [0.085, -0.08], [0.055, 0.24], [0.0, 0.55], [-0.035, 0.26], [-0.045, -0.06], [-0.03, -0.36]];
    var rings = sections.map(function (s) {
      return prof.map(function (p) { return [s.x, s.y + p[0] * s.c, s.sweep + p[1] * s.c]; });
    });
    var m = F.loft(rings, { close: true, capStart: false, capEnd: true });
    F.mirrorX(m);
    F.smooth(m, 1, 0.26);
    return m;
  }

  /* Two-part totem: a beveled stone plinth with a lathed glowing crystal above it.
     Stored as parts (no single mesh) and exported as a parts-only node. */
  function buildTotemParts() {
    var base = F.box(0.95, 0.24, 0.95);
    F.bevel(base, 0.055);
    F.transform(base, { t: [0, 0.12, 0] });
    var stem = F.lathe([[0.34, 0], [0.36, 0.05], [0.24, 0.14], [0.19, 0.3], [0.27, 0.4], [0.25, 0.46], [0, 0.46]], 14);
    F.transform(stem, { t: [0, 0.24, 0] });
    var baseMesh = F.merge([base, stem]);
    var crystal = F.lathe([[0, -0.46], [0.17, -0.22], [0.25, 0.02], [0.19, 0.28], [0.09, 0.44], [0, 0.52]], 6);
    F.transform(crystal, { t: [0, 1.2, 0] });
    return [
      { mesh: baseMesh, material: { color: [0.46, 0.47, 0.52], metalness: 0.08, roughness: 0.85, emissive: [0, 0, 0], emissiveStrength: 0, flat: false } },
      { mesh: crystal, material: { color: [0.12, 0.62, 0.8], metalness: 0.25, roughness: 0.2, emissive: [0.16, 0.72, 1.0], emissiveStrength: 1.4, flat: true } }
    ];
  }

  var TYPE_INFO = {
    box: { label: "Cube", y: 0.5, mat: { color: [0.68, 0.7, 0.75], metalness: 0.35, roughness: 0.38 }, build: function () { var m = F.box(1, 1, 1); F.bevel(m, 0.06); return m; } },
    sphere: { label: "Sphere", y: 0.55, mat: { color: [0.3, 0.52, 0.82], metalness: 0.45, roughness: 0.32 }, build: function () { return F.uvSphere(0.55, 18, 12); } },
    cylinder: { label: "Cylinder", y: 0.5, mat: { color: [0.8, 0.52, 0.28], metalness: 0.55, roughness: 0.35 }, build: function () { var m = F.cylinder(0.4, 0.45, 1.0, 18); F.bevel(m, 0.035); return m; } },
    cone: { label: "Cone", y: 0.5, mat: { color: [0.56, 0.43, 0.82], metalness: 0.3, roughness: 0.4 }, build: function () { return F.cone(0.5, 1.0, 18); } },
    torus: { label: "Torus", y: 0.3, mat: { color: [0.27, 0.68, 0.64], metalness: 0.7, roughness: 0.26 }, build: function () { return F.torus(0.46, 0.15, 12, 28); } },
    vase: {
      label: "Vase", y: 0.0, mat: { color: [0.78, 0.4, 0.28], metalness: 0.1, roughness: 0.42 },
      build: function () {
        return F.lathe([[0.15, 0.0], [0.22, 0.02], [0.36, 0.12], [0.44, 0.3], [0.4, 0.48], [0.3, 0.62], [0.2, 0.7], [0.19, 0.8], [0.26, 0.86], [0.235, 0.885], [0.185, 0.865], [0.165, 0.78], [0.0, 0.78]], 20, { capStart: true, capEnd: false });
      }
    },
    wing: { label: "Wing", y: 0.0, mat: { color: [0.34, 0.54, 0.84], metalness: 0.72, roughness: 0.28 }, build: buildWing },
    totem: { label: "Totem", y: 0.0, mat: { color: [0.46, 0.47, 0.52], metalness: 0.08, roughness: 0.85 }, buildParts: buildTotemParts }
  };

  function cloneMatDef(m) {
    return {
      color: m.color.slice(), metalness: m.metalness, roughness: m.roughness,
      emissive: (m.emissive || [0, 0, 0]).slice(), emissiveStrength: m.emissiveStrength || 0, flat: !!m.flat
    };
  }
  function isMulti(o) { return !!(o.parts && o.parts.length); }
  function meshList(o) { return isMulti(o) ? o.parts.map(function (p) { return p.mesh; }) : [o.mesh]; }
  function totalVerts(o) { return meshList(o).reduce(function (n, m) { return n + m.verts.length; }, 0); }
  function totalFaces(o) { return meshList(o).reduce(function (n, m) { return n + m.faces.length; }, 0); }
  function totalTris(o) {
    if (isMulti(o)) return o.parts.reduce(function (n, p) { return n + (p.tris || 0); }, 0);
    return (o.obj3d && o.obj3d.geometry && o.obj3d.geometry.userData.tris) || 0;
  }
  function disposeObject3d(obj) {
    if (!obj) return;
    obj.traverse(function (n) {
      if (n.geometry) n.geometry.dispose();
      if (n.material && n.material.dispose) n.material.dispose();
    });
  }

  function createObject(type, opts) {
    opts = opts || {};
    var info = TYPE_INFO[type];
    if (!info) return null;
    var o = {
      id: nextId++, type: type,
      name: uniqueName(opts.name || info.label),
      mesh: null, parts: null,
      material: {
        color: info.mat.color.slice(), metalness: info.mat.metalness, roughness: info.mat.roughness,
        emissive: [0, 0, 0], emissiveStrength: 0, flat: false
      },
      position: (opts.position || [0, info.y, 0]).slice(),
      rotation: (opts.rotation || [0, 0, 0]).slice(),
      scale: (opts.scale || [1, 1, 1]).slice(),
      keys: [], obj3d: null
    };
    if (info.buildParts) {
      var parts = opts.parts || info.buildParts();
      o.parts = parts.map(function (p) { return { mesh: p.mesh, material: cloneMatDef(p.material), tris: 0 }; });
      o.material = o.parts[0].material;
    } else {
      o.mesh = opts.mesh || info.build();
    }
    if (opts.material) {
      for (var k in opts.material) {
        if (!opts.material.hasOwnProperty(k)) continue;
        o.material[k] = Array.isArray(opts.material[k]) ? opts.material[k].slice() : opts.material[k];
      }
    }
    objects.push(o);
    rebuildObject(o);
    return o;
  }

  /* ---------------- preview geometry & material ---------------- */

  function buildPreviewGeometry(mesh, flat) {
    F.recalc(mesh);
    var allN = F.computeNormals(mesh, flat ? 0.001 : 0.7);
    var pos = [], nor = [], ci = 0, tris = 0, fi, k, t, q;
    for (fi = 0; fi < mesh.faces.length; fi++) {
      var f = mesh.faces[fi], fn = allN.slice(ci, ci + f.length);
      ci += f.length;
      for (t = 1; t < f.length - 1; t++) {
        var corners = [0, t, t + 1];
        for (q = 0; q < 3; q++) {
          var v = mesh.verts[f[corners[q]]], n = fn[corners[q]];
          pos.push(v[0], v[1], v[2]);
          nor.push(n[0], n[1], n[2]);
        }
        tris++;
      }
    }
    var geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
    geo.setAttribute("normal", new T.Float32BufferAttribute(nor, 3));
    geo.computeBoundingSphere();
    geo.computeBoundingBox();
    geo.userData.tris = tris;
    return geo;
  }

  function applyMatDef(m, d) {
    m.color.setRGB(d.color[0], d.color[1], d.color[2]);
    m.metalness = d.metalness;
    m.roughness = d.roughness;
    m.emissive.setRGB(d.emissive[0], d.emissive[1], d.emissive[2]);
    m.emissiveIntensity = Math.max(0, d.emissiveStrength);
    m.needsUpdate = true;
  }

  function applyMaterial(o) {
    if (isMulti(o)) {
      for (var i = 0; i < o.parts.length; i++) {
        var child = o.obj3d.children[i];
        if (child && child.material) applyMatDef(child.material, o.parts[i].material);
      }
      return;
    }
    applyMatDef(o.obj3d.material, o.material);
  }

  function syncTransform(o) {
    var ob = o.obj3d;
    ob.position.set(o.position[0], o.position[1], o.position[2]);
    ob.rotation.set(o.rotation[0], o.rotation[1], o.rotation[2]);
    ob.scale.set(o.scale[0], o.scale[1], o.scale[2]);
    ob.updateMatrixWorld(true);
  }

  function rebuildObject(o) {
    if (isMulti(o)) {
      if (!o.obj3d) {
        o.obj3d = new T.Group();
        o.obj3d.userData.studioId = o.id;
        o.obj3d.name = o.name;
        scene.add(o.obj3d);
      }
      for (var i = 0; i < o.parts.length; i++) {
        var part = o.parts[i];
        var pgeo = buildPreviewGeometry(part.mesh, part.material.flat);
        part.tris = pgeo.userData.tris || 0;
        var child = o.obj3d.children[i];
        if (!child) {
          child = new T.Mesh(pgeo, new T.MeshStandardMaterial({ color: 0xcccccc, metalness: 0.1, roughness: 0.5 }));
          child.userData.studioId = o.id;
          child.userData.partIndex = i;
          child.name = o.name + "_part" + i;
          o.obj3d.add(child);
        } else {
          child.geometry.dispose();
          child.geometry = pgeo;
        }
      }
      applyMaterial(o);
      syncTransform(o);
      return;
    }
    var geo = buildPreviewGeometry(o.mesh, o.material.flat);
    if (!o.obj3d) {
      var mat = new T.MeshStandardMaterial({ color: 0xcccccc, metalness: 0.1, roughness: 0.5 });
      o.obj3d = new T.Mesh(geo, mat);
      o.obj3d.userData.studioId = o.id;
      o.obj3d.name = o.name;
      scene.add(o.obj3d);
    } else {
      o.obj3d.geometry.dispose();
      o.obj3d.geometry = geo;
    }
    applyMaterial(o);
    syncTransform(o);
  }

  /* ---------------- status / toast ---------------- */

  function setStatus(msg, isErr) {
    var el = $("vpToast");
    el.textContent = msg;
    el.classList.remove("hide");
    el.classList.toggle("err", !!isErr);
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.add("hide"); }, isErr ? 3600 : 2600);
  }

  /* ---------------- selection, outliner, properties ---------------- */

  function updateHelper() {
    if (helper) { scene.remove(helper); if (helper.geometry) helper.geometry.dispose(); if (helper.material) helper.material.dispose(); helper = null; }
    var o = byId(selectedId);
    if (!o) return;
    helper = new T.BoxHelper(o.obj3d, 0xffa028);
    helper.material.depthTest = false;
    helper.material.transparent = true;
    helper.renderOrder = 999;
    helper.update();
    scene.add(helper);
  }

  function renderOutliner() {
    var el = $("outliner");
    el.innerHTML = "";
    $("objCount").textContent = objects.length;
    if (!objects.length) {
      var empty = document.createElement("div");
      empty.className = "empty";
      empty.style.padding = "8px 8px";
      empty.textContent = "Scene is empty. Use Add to create an object.";
      el.appendChild(empty);
    }
    objects.forEach(function (o) {
      var row = document.createElement("div");
      row.className = "orow" + (o.id === selectedId ? " active" : "");
      row.dataset.id = String(o.id);
      var dot = document.createElement("span"); dot.className = "otype"; dot.style.background = rgbToHex(o.material.color); row.appendChild(dot);
      var nm = document.createElement("span"); nm.className = "oname"; nm.textContent = o.name; row.appendChild(nm);
      var meta = document.createElement("span"); meta.className = "ometa"; meta.textContent = isMulti(o) ? o.parts.length + " parts · " + totalVerts(o) + "v" : o.mesh.verts.length + "v"; row.appendChild(meta);
      var del = document.createElement("button"); del.className = "odel"; del.title = "Delete " + o.name; del.textContent = "×";
      del.addEventListener("click", function (e) { e.stopPropagation(); deleteObject(o.id); });
      row.appendChild(del);
      row.addEventListener("click", function () { select(o.id); });
      el.appendChild(row);
    });
  }

  function updateInfoBar() {
    var o = byId(selectedId);
    $("infoSel").textContent = o ? o.name : "No selection";
    if (o) {
      $("infoStats").textContent = (isMulti(o) ? o.parts.length + " parts · " : "") + totalVerts(o) + " verts · " + totalFaces(o) + " faces · " + totalTris(o) + " tris";
    } else {
      $("infoStats").textContent = "—";
    }
    $("infoTime").textContent = "t = " + time.toFixed(2) + " s";
  }

  function syncProps() {
    var o = byId(selectedId);
    $("noSel").style.display = o ? "none" : "block";
    $("propsBody").style.display = o ? "block" : "none";
    $("propSub").textContent = o ? o.name + (isMulti(o) ? " · " + o.parts.length + " parts" : "") : "—";
    if (!o) return;
    syncing = true;
    if ($("partsRow")) {
      $("partsRow").style.display = isMulti(o) ? "flex" : "none";
      $("partsCount").textContent = isMulti(o) ? String(o.parts.length) : "1";
    }
    $("pName").value = o.name;
    $("pPosX").value = fmt(o.position[0]); $("pPosY").value = fmt(o.position[1]); $("pPosZ").value = fmt(o.position[2]);
    $("pRotX").value = fmt(o.rotation[0] / DEG); $("pRotY").value = fmt(o.rotation[1] / DEG); $("pRotZ").value = fmt(o.rotation[2] / DEG);
    $("pSclX").value = fmt(o.scale[0]); $("pSclY").value = fmt(o.scale[1]); $("pSclZ").value = fmt(o.scale[2]);
    $("mColor").value = rgbToHex(o.material.color);
    $("mMetal").value = o.material.metalness; $("mMetalVal").textContent = o.material.metalness.toFixed(2);
    $("mRough").value = o.material.roughness; $("mRoughVal").textContent = o.material.roughness.toFixed(2);
    $("mEmis").value = rgbToHex(o.material.emissive);
    $("mEmisStr").value = o.material.emissiveStrength; $("mEmisStrVal").textContent = o.material.emissiveStrength.toFixed(2);
    $("mFlat").checked = !!o.material.flat;
    $("statVerts").textContent = totalVerts(o) + " verts";
    $("statFaces").textContent = totalFaces(o) + " faces";
    $("statTris").textContent = totalTris(o) + " tris";
    syncing = false;
  }

  function select(id) {
    selectedId = id == null ? null : id;
    renderOutliner();
    syncProps();
    updateHelper();
    updateInfoBar();
  }

  function deleteObject(id) {
    var o = byId(id);
    if (!o) return false;
    if (helper) { scene.remove(helper); helper = null; }
    scene.remove(o.obj3d);
    disposeObject3d(o.obj3d);
    objects = objects.filter(function (x) { return x.id !== id; });
    if (selectedId === id) selectedId = objects.length ? objects[objects.length - 1].id : null;
    select(selectedId);
    updateTimelineUI();
    setStatus("Deleted " + o.name);
    return true;
  }

  /* ---------------- edit operators & undo ---------------- */

  function snapshotObject(o) {
    if (isMulti(o)) {
      return { id: o.id, name: o.name, parts: o.parts.map(function (p) { return { mesh: F.clone(p.mesh), material: cloneMatDef(p.material) }; }) };
    }
    return { id: o.id, name: o.name, mesh: F.clone(o.mesh) };
  }
  function restoreSnapshot(o, snap) {
    if (snap.parts) {
      o.parts = snap.parts.map(function (p) { return { mesh: F.clone(p.mesh), material: cloneMatDef(p.material), tris: 0 }; });
      o.mesh = null;
      o.material = o.parts[0].material;
    } else {
      o.mesh = F.clone(snap.mesh);
    }
  }
  function pushUndo(o) {
    undoStack.push(snapshotObject(o));
    if (undoStack.length > 40) undoStack.shift();
  }

  var OPS = {
    bevel: function (m) { F.bevel(m, 0.025); },
    inset: function (m) { F.inset(m, m.faces.map(function (_, i) { return i; }), 0.025); },
    extrude: function (m) {
      var best = -1, bestY = -1;
      for (var i = 0; i < m.faces.length; i++) {
        var n = F.faceNormal(m, m.faces[i]);
        if (n[1] > bestY) { bestY = n[1]; best = i; }
      }
      if (best >= 0) F.extrude(m, [best], [0, 0.28, 0]);
    },
    subdivide: function (m) { F.subdivide(m, 1); },
    smooth: function (m) { F.smooth(m, 2, 0.45); },
    mirror: function (m) { F.mirrorX(m); }
  };
  var OP_LABEL = { bevel: "Bevel", inset: "Inset", extrude: "Extrude Top", subdivide: "Subdivide", smooth: "Smooth", mirror: "Mirror X" };

  function applyOp(name) {
    if (name === "select") { setStatus("Click an object in the viewport or Outliner to select it."); return true; }
    var o = byId(selectedId);
    if (!o) { setStatus("Select an object first.", true); return false; }
    var op = OPS[name];
    if (!op) return false;
    var faces = totalFaces(o);
    if (name === "inset" && faces > 700) { setStatus("Mesh too dense for Inset (" + faces + " faces).", true); return false; }
    if ((name === "subdivide" || name === "mirror") && faces > 2500) { setStatus("Mesh too dense for " + OP_LABEL[name] + " (" + faces + " faces).", true); return false; }
    pushUndo(o);
    var backup = snapshotObject(o);
    try {
      meshList(o).forEach(function (m) { op(m); F.cleanup(m); });
      rebuildObject(o);
    } catch (err) {
      restoreSnapshot(o, backup);
      rebuildObject(o);
      undoStack.pop();
      setStatus(OP_LABEL[name] + " failed: " + (err && err.message ? err.message : err), true);
      return false;
    }
    if (helper) helper.update();
    syncProps(); renderOutliner(); updateInfoBar(); updateTimelineUI();
    setStatus(OP_LABEL[name] + " applied to " + o.name + " — " + totalVerts(o) + " verts, " + totalFaces(o) + " faces");
    return true;
  }

  function undo() {
    var snap = undoStack.pop();
    if (!snap) { setStatus("Nothing to undo."); return false; }
    var o = byId(snap.id);
    if (!o) return false;
    restoreSnapshot(o, snap);
    rebuildObject(o);
    if (helper) helper.update();
    syncProps(); renderOutliner(); updateInfoBar(); updateTimelineUI();
    setStatus("Undid last edit on " + o.name);
    return true;
  }

  /* ---------------- timeline, keyframes, playback ---------------- */

  function lerpKey(o, a, b, u) {
    for (var i = 0; i < 3; i++) {
      o.position[i] = a.pos[i] + (b.pos[i] - a.pos[i]) * u;
      o.rotation[i] = a.rot[i] + (b.rot[i] - a.rot[i]) * u;
      o.scale[i] = a.scale[i] + (b.scale[i] - a.scale[i]) * u;
    }
    syncTransform(o);
  }

  function applyClipAt(t) {
    objects.forEach(function (o) {
      if (!o.keys.length) return;
      var ks = o.keys, a = ks[0], b = ks[ks.length - 1], i;
      if (t <= a.t) { lerpKey(o, a, a, 0); return; }
      if (t >= b.t) { lerpKey(o, b, b, 0); return; }
      for (i = 0; i < ks.length - 1; i++) {
        if (t >= ks[i].t && t <= ks[i + 1].t) {
          var span = Math.max(1e-6, ks[i + 1].t - ks[i].t);
          lerpKey(o, ks[i], ks[i + 1], (t - ks[i].t) / span);
          return;
        }
      }
    });
  }

  function totalKeys() { return objects.reduce(function (n, o) { return n + o.keys.length; }, 0); }

  function updateTimeUI() {
    $("timeNow").textContent = time.toFixed(2);
    $("timeRange").value = String(Math.min(duration, Math.max(0, time)));
    $("infoTime").textContent = "t = " + time.toFixed(2) + " s";
  }

  function updateTimelineUI() {
    var total = totalKeys();
    $("clipKeys").textContent = total + " key" + (total === 1 ? "" : "s");
    $("clipAction").style.borderColor = total ? "#4772b3" : "";
    var marks = $("keyMarks");
    marks.innerHTML = "";
    var o = byId(selectedId);
    if (o) {
      o.keys.forEach(function (k) {
        var i = document.createElement("i");
        i.style.left = clamp((k.t / duration) * 100, 0, 100) + "%";
        marks.appendChild(i);
      });
    }
    $("timeRange").max = String(duration);
  }

  function setTime(t) {
    time = clamp(Number(t) || 0, 0, duration);
    applyClipAt(time);
    updateTimeUI();
    if (selectedId != null) syncProps();
    if (helper) helper.update();
  }

  function insertKeyframe() {
    var o = byId(selectedId);
    if (!o) { setStatus("Select an object first.", true); return false; }
    if (playing) pause();
    var t = Math.round(time * 100) / 100;
    var key = { t: t, pos: o.position.slice(), rot: o.rotation.slice(), scale: o.scale.slice() };
    var found = -1;
    for (var i = 0; i < o.keys.length; i++) if (Math.abs(o.keys[i].t - t) < 1e-4) { found = i; break; }
    if (found >= 0) o.keys[found] = key;
    else { o.keys.push(key); o.keys.sort(function (a, b) { return a.t - b.t; }); }
    updateTimelineUI();
    syncProps();
    setStatus("Keyframe inserted for " + o.name + " at " + t.toFixed(2) + " s");
    return true;
  }

  function play() {
    playing = true;
    playLast = performance.now();
    $("playBtn").textContent = "❚❚";
    $("playBtn").classList.add("on");
  }
  function pause() {
    playing = false;
    $("playBtn").textContent = "▶";
    $("playBtn").classList.remove("on");
  }
  function togglePlay() { if (playing) pause(); else play(); }

  /* ---------------- cameras, picking, pointer controls ---------------- */

  function focusSelected() {
    var o = byId(selectedId);
    if (!o) { cam.target.set(0, 0.9, 0); cam.radius = 7.6; updateCamera(); return; }
    o.obj3d.updateMatrixWorld(true);
    if (o.obj3d.geometry && !o.obj3d.geometry.boundingBox) o.obj3d.geometry.computeBoundingBox();
    var box = new T.Box3().setFromObject(o.obj3d);
    var c = new T.Vector3(), size = new T.Vector3();
    box.getCenter(c); box.getSize(size);
    cam.target.copy(c);
    cam.radius = clamp(size.length() * 1.75, 1.6, 30);
    updateCamera();
  }

  var drag = null;
  canvas.addEventListener("contextmenu", function (e) { e.preventDefault(); });
  canvas.addEventListener("pointerdown", function (e) {
    try { canvas.focus({ preventScroll: true }); } catch (err) { /* ignore */ }
    var mode = (e.button === 2 || e.shiftKey) ? "pan" : (e.button === 0 ? "orbit" : null);
    if (!mode) return;
    drag = { mode: mode, x: e.clientX, y: e.clientY, button: e.button, moved: 0, pointerId: e.pointerId };
    try { canvas.setPointerCapture(e.pointerId); } catch (err2) { /* ignore */ }
    canvas.classList.add("dragging");
    e.preventDefault();
  });
  canvas.addEventListener("pointermove", function (e) {
    if (!drag) return;
    var dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    drag.x = e.clientX; drag.y = e.clientY;
    drag.moved += Math.abs(dx) + Math.abs(dy);
    if (drag.mode === "orbit") {
      cam.theta -= dx * 0.0065;
      cam.phi = clamp(cam.phi - dy * 0.0065, 0.14, Math.PI - 0.14);
    } else {
      var k = cam.radius * 0.0017;
      var right = new T.Vector3().setFromMatrixColumn(camera.matrix, 0);
      var up = new T.Vector3().setFromMatrixColumn(camera.matrix, 1);
      cam.target.addScaledVector(right, -dx * k).addScaledVector(up, dy * k);
    }
    updateCamera();
  });
  function endDrag(e, cancelled) {
    if (!drag) return;
    var d = drag; drag = null;
    canvas.classList.remove("dragging");
    try { canvas.releasePointerCapture(d.pointerId); } catch (err) { /* ignore */ }
    if (!cancelled && d.mode === "orbit" && d.button === 0 && d.moved < 5) raycastSelect(e);
  }
  canvas.addEventListener("pointerup", function (e) { endDrag(e, false); });
  canvas.addEventListener("pointercancel", function (e) { endDrag(e, true); });
  canvas.addEventListener("wheel", function (e) {
    e.preventDefault();
    var dy = e.deltaY;
    if (e.deltaMode === 1) dy *= 16;
    cam.radius = clamp(cam.radius * Math.exp(dy * 0.0012), 1.2, 40);
    updateCamera();
  }, { passive: false });

  var raycaster = new T.Raycaster(), ndc = new T.Vector2();
  function raycastSelect(e) {
    var r = canvas.getBoundingClientRect();
    if (!r.width || !r.height) return;
    ndc.x = ((e.clientX - r.left) / r.width) * 2 - 1;
    ndc.y = -((e.clientY - r.top) / r.height) * 2 + 1;
    raycaster.setFromCamera(ndc, camera);
    var meshes = objects.map(function (o) { return o.obj3d; });
    var hits = raycaster.intersectObjects(meshes, true);
    if (hits.length) {
      var hit = hits[0].object, sid = hit.userData ? hit.userData.studioId : null;
      while (sid == null && hit.parent) { hit = hit.parent; sid = hit.userData ? hit.userData.studioId : null; }
      select(sid);
    } else select(null);
  }

  /* ---------------- export / import / demo ---------------- */

  function safeName(s) { return String(s).replace(/[^A-Za-z0-9_]/g, "_"); }

  function matDefForExport(m) {
    return {
      color: m.color.slice(), metalness: m.metalness, roughness: m.roughness,
      emissive: m.emissive.slice(), emissiveStrength: m.emissiveStrength, flat: !!m.flat
    };
  }

  function buildScene() {
    var s = new F.Scene();
    objects.forEach(function (o) {
      /* Every studio object exports as a parts-only node (no `mesh` key): single-mesh
         objects get one part, multi-part objects (e.g. Totem) get one part per material. */
      var parts;
      if (isMulti(o)) {
        parts = o.parts.map(function (p, i) {
          var pname = "mat_" + o.id + "_" + i + "_" + safeName(o.name);
          s.material(pname, matDefForExport(p.material));
          return { mesh: p.mesh, material: pname };
        });
      } else {
        var mname = "mat_" + o.id + "_" + safeName(o.name);
        s.material(mname, matDefForExport(o.material));
        parts = [{ mesh: o.mesh, material: mname }];
      }
      s.add({
        name: o.name, parts: parts,
        position: o.position.slice(), rotation: o.rotation.slice(), scale: o.scale.slice()
      });
    });
    var tracks = [];
    objects.forEach(function (o) {
      if (!o.keys.length) return;
      tracks.push({ node: o.name, path: "translation", keys: o.keys.map(function (k) { return [k.t, k.pos.slice()]; }) });
      tracks.push({ node: o.name, path: "rotation", keys: o.keys.map(function (k) { return [k.t, k.rot.slice()]; }) });
      tracks.push({ node: o.name, path: "scale", keys: o.keys.map(function (k) { return [k.t, k.scale.slice()]; }) });
    });
    if (tracks.length) s.action("Action", tracks);
    return s;
  }

  function exportArray() {
    if (!objects.length) { setStatus("Nothing to export — add an object first.", true); return null; }
    // Export the rest pose plus keyed transforms; meshes are copied so preview winding is untouched.
    var s = buildScene();
    var bytes = F.exportGLB(s);
    // Restore the transforms that applyClipAt may have changed while scrubbing.
    objects.forEach(function (o) { syncTransform(o); });
    return bytes;
  }

  function exportGLB() {
    var bytes = exportArray();
    if (!bytes) return null;
    try {
      var blob = new Blob([bytes], { type: "model/gltf-binary" });
      var url = URL.createObjectURL(blob);
      var a = document.createElement("a");
      a.href = url; a.download = "model-forge-export.glb";
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { URL.revokeObjectURL(url); }, 2500);
    } catch (err) { /* download is optional */ }
    setStatus("Exported model-forge-export.glb — " + objects.length + " objects · " + totalKeys() + " keys · " + (bytes.length / 1024).toFixed(1) + " KiB");
    return bytes;
  }

  $("importFile").addEventListener("change", function (e) {
    var file = e.target.files && e.target.files[0];
    if (!file) return;
    var reader = new FileReader();
    reader.onload = function () {
      try {
        var model = R.parse(reader.result, T);
        if (importedPreview) { scene.remove(importedPreview); importedPreview = null; }
        importedPreview = model.group;
        importedPreview.position.set(0, 0, 0);
        scene.add(importedPreview);
        setStatus("Imported " + file.name + " — " + model.nodes.length + " nodes, " + model.clips.length + " clips, " + model.materials.length + " materials (preview)");
      } catch (err) {
        setStatus("Import failed: " + (err && err.message ? err.message : err), true);
      }
    };
    reader.onerror = function () { setStatus("Could not read the file.", true); };
    reader.readAsArrayBuffer(file);
    e.target.value = "";
  });

  function loadDemo() {
    if (playing) pause();
    if (helper) { scene.remove(helper); helper = null; }
    objects.forEach(function (o) { scene.remove(o.obj3d); disposeObject3d(o.obj3d); });
    objects = []; undoStack = []; selectedId = null; time = 0; duration = 2.4;
    if (importedPreview) { scene.remove(importedPreview); importedPreview = null; }

    createObject("box", { name: "Pedestal", position: [0, 0.24, 0], scale: [1.5, 0.48, 1.5], material: { color: [0.24, 0.25, 0.29], metalness: 0.15, roughness: 0.82 } });
    var vase = createObject("vase", { name: "Vase", position: [-1.55, 0.48, 0.1], scale: [1.15, 1.15, 1.15] });
    var wing = createObject("wing", {
      name: "Wing", position: [1.55, 1.42, 0.05], rotation: [0, 0.45, 0],
      material: { color: [0.3, 0.5, 0.82], metalness: 0.78, roughness: 0.26, emissive: [0.05, 0.12, 0.3], emissiveStrength: 0.6 }
    });
    vase.keys = [
      { t: 0, pos: [-1.55, 0.48, 0.1], rot: [0, 0, 0], scale: [1.15, 1.15, 1.15] },
      { t: 0.8, pos: [-1.55, 0.56, 0.1], rot: [0, 0.3, 0], scale: [1.15, 1.15, 1.15] },
      { t: 1.6, pos: [-1.55, 0.48, 0.1], rot: [0, 0.6, 0], scale: [1.15, 1.15, 1.15] },
      { t: 2.4, pos: [-1.55, 0.48, 0.1], rot: [0, 0.9, 0], scale: [1.15, 1.15, 1.15] }
    ];
    wing.keys = [
      { t: 0, pos: [1.55, 1.42, 0.05], rot: [0, 0.45, 0], scale: [1, 1, 1] },
      { t: 0.7, pos: [1.55, 1.56, 0.05], rot: [0, 0.45, -0.34], scale: [1, 1, 1] },
      { t: 1.5, pos: [1.55, 1.38, 0.05], rot: [0, 0.45, 0.14], scale: [1, 1, 1] },
      { t: 2.4, pos: [1.55, 1.42, 0.05], rot: [0, 0.45, 0], scale: [1, 1, 1] }
    ];
    $("durInput").value = String(duration);
    cam.target.set(0, 0.95, 0); cam.theta = 0.66; cam.phi = 1.12; cam.radius = 7.6; updateCamera();
    applyClipAt(0);
    select(wing.id);
    updateTimeUI(); updateTimelineUI();
    setStatus("Demo scene loaded — pedestal, lathed vase and lofted wing with a flap clip");
  }

  function addObject(type) {
    var info = TYPE_INFO[type];
    if (!info) return null;
    var slots = [[0, 0, 0], [1.85, 0, 0.25], [-1.85, 0, 0.15], [0, 0, 1.9], [1.85, 0, -1.6], [-1.85, 0, -1.6]];
    var slot = objects.length ? slots[objects.length % slots.length] : [0, 0, 0];
    var o = createObject(type, { position: [slot[0], info.y, slot[2]] });
    select(o.id);
    updateTimelineUI(); updateInfoBar();
    setStatus(info.label + " added — " + (isMulti(o) ? o.parts.length + " parts, " : "") + totalVerts(o) + " verts, " + totalFaces(o) + " faces");
    return o.id;
  }

  /* ---------------- UI wiring ---------------- */

  Array.prototype.forEach.call(document.querySelectorAll("[data-add]"), function (btn) {
    btn.addEventListener("click", function () { addObject(btn.getAttribute("data-add")); });
  });
  Array.prototype.forEach.call(document.querySelectorAll("[data-op]"), function (btn) {
    btn.addEventListener("click", function () {
      var op = btn.getAttribute("data-op");
      if (op !== "select") {
        btn.classList.add("flash");
        setTimeout(function () { btn.classList.remove("flash"); }, 180);
      }
      applyOp(op);
    });
  });
  $("undoBtn").addEventListener("click", undo);
  $("demoBtn").addEventListener("click", loadDemo);
  $("exportBtn").addEventListener("click", exportGLB);
  $("playBtn").addEventListener("click", togglePlay);
  $("keyBtn").addEventListener("click", insertKeyframe);
  $("clipAction").addEventListener("click", function () {
    if (!totalKeys()) { setStatus("No keyframes yet — select an object and press Insert Keyframe.", true); return; }
    play();
  });
  $("timeRange").addEventListener("input", function () { setTime(parseFloat($("timeRange").value)); });
  $("durInput").addEventListener("change", function () {
    var v = parseFloat($("durInput").value);
    if (isNaN(v)) { $("durInput").value = String(duration); return; }
    duration = clamp(v, 0.5, 20);
    $("durInput").value = String(duration);
    if (time > duration) time = duration;
    setTime(time);
    updateTimelineUI();
  });
  document.addEventListener("click", function (e) {
    var b = e.target && e.target.closest ? e.target.closest("button") : null;
    if (b) b.blur();
  });

  $("pName").addEventListener("change", function () {
    if (syncing) return;
    var o = byId(selectedId);
    if (!o) return;
    var v = $("pName").value.trim();
    if (!v || v === o.name) { $("pName").value = o.name; return; }
    if (objects.some(function (x) { return x !== o && x.name === v; })) { setStatus("That name is already used.", true); $("pName").value = o.name; return; }
    o.name = v; o.obj3d.name = v;
    renderOutliner(); syncProps(); updateInfoBar();
    setStatus("Renamed to " + v);
  });

  function bindTransform(id, fn) {
    $(id).addEventListener("input", function () {
      if (syncing) return;
      var o = byId(selectedId);
      if (!o) return;
      var v = parseFloat($(id).value);
      if (isNaN(v)) return;
      fn(o, v);
      syncTransform(o);
      if (helper) helper.update();
      updateInfoBar();
    });
  }
  bindTransform("pPosX", function (o, v) { o.position[0] = v; });
  bindTransform("pPosY", function (o, v) { o.position[1] = v; });
  bindTransform("pPosZ", function (o, v) { o.position[2] = v; });
  bindTransform("pRotX", function (o, v) { o.rotation[0] = v * DEG; });
  bindTransform("pRotY", function (o, v) { o.rotation[1] = v * DEG; });
  bindTransform("pRotZ", function (o, v) { o.rotation[2] = v * DEG; });
  bindTransform("pSclX", function (o, v) { o.scale[0] = v || 0.001; });
  bindTransform("pSclY", function (o, v) { o.scale[1] = v || 0.001; });
  bindTransform("pSclZ", function (o, v) { o.scale[2] = v || 0.001; });

  $("mColor").addEventListener("input", function () {
    var o = byId(selectedId); if (!o) return;
    o.material.color = hexToRgb($("mColor").value);
    applyMaterial(o); renderOutliner();
  });
  $("mEmis").addEventListener("input", function () {
    var o = byId(selectedId); if (!o) return;
    o.material.emissive = hexToRgb($("mEmis").value);
    if (o.material.emissiveStrength === 0) { o.material.emissiveStrength = 1.2; }
    applyMaterial(o); syncProps();
  });
  $("mMetal").addEventListener("input", function () {
    var o = byId(selectedId); if (!o) return;
    o.material.metalness = parseFloat($("mMetal").value);
    $("mMetalVal").textContent = o.material.metalness.toFixed(2);
    applyMaterial(o);
  });
  $("mRough").addEventListener("input", function () {
    var o = byId(selectedId); if (!o) return;
    o.material.roughness = parseFloat($("mRough").value);
    $("mRoughVal").textContent = o.material.roughness.toFixed(2);
    applyMaterial(o);
  });
  $("mEmisStr").addEventListener("input", function () {
    var o = byId(selectedId); if (!o) return;
    o.material.emissiveStrength = parseFloat($("mEmisStr").value);
    $("mEmisStrVal").textContent = o.material.emissiveStrength.toFixed(2);
    applyMaterial(o);
  });
  $("mFlat").addEventListener("change", function () {
    var o = byId(selectedId); if (!o) return;
    o.material.flat = $("mFlat").checked;
    rebuildObject(o);
    syncProps();
    if (helper) helper.update();
  });

  window.addEventListener("keydown", function (e) {
    var t = e.target, tag = t && t.tagName ? t.tagName : "";
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || (t && t.isContentEditable)) return;
    if (e.code === "Space") { e.preventDefault(); togglePlay(); }
    else if (e.key === "f" || e.key === "F") { focusSelected(); }
    else if (e.key === "k" || e.key === "K") { insertKeyframe(); }
    else if (e.key === "Delete" || e.key === "Backspace") { if (selectedId != null) { e.preventDefault(); deleteObject(selectedId); } }
    else if ((e.ctrlKey || e.metaKey) && (e.key === "z" || e.key === "Z")) { e.preventDefault(); undo(); }
  });

  function resizeRenderer() {
    var w = viewportEl.clientWidth, h = viewportEl.clientHeight;
    if (!w || !h) return;
    if (canvas.width !== w || canvas.height !== h) {
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    }
  }
  window.addEventListener("resize", resizeRenderer);

  /* ---------------- render loop ---------------- */

  function tick(now) {
    resizeRenderer();
    if (playing) {
      var dt = Math.min(0.05, Math.max(0, (now - playLast) / 1000));
      playLast = now;
      time += dt;
      if (time >= duration) time = time % duration;
      applyClipAt(time);
      updateTimeUI();
      if (selectedId != null) syncProps();
    }
    if (helper) helper.update();
    renderer.render(scene, camera);
    requestAnimationFrame(tick);
  }

  /* ---------------- debug API & boot ---------------- */

  window.__studio = {
    addObject: addObject,
    select: function (id) { select(id); },
    deleteSelected: function () { return selectedId != null ? deleteObject(selectedId) : false; },
    applyOp: applyOp,
    undo: undo,
    setMaterial: function (patch) {
      var o = byId(selectedId); if (!o || !patch) return false;
      var rebuild = false;
      if (patch.color) o.material.color = Array.isArray(patch.color) ? patch.color.slice() : hexToRgb(patch.color);
      if (patch.metalness !== undefined) o.material.metalness = clamp(Number(patch.metalness), 0, 1);
      if (patch.roughness !== undefined) o.material.roughness = clamp(Number(patch.roughness), 0, 1);
      if (patch.emissive) o.material.emissive = Array.isArray(patch.emissive) ? patch.emissive.slice() : hexToRgb(patch.emissive);
      if (patch.emissiveStrength !== undefined) o.material.emissiveStrength = Math.max(0, Number(patch.emissiveStrength));
      if (patch.flat !== undefined && !!patch.flat !== !!o.material.flat) { o.material.flat = !!patch.flat; rebuild = true; }
      if (rebuild) rebuildObject(o); else applyMaterial(o);
      syncProps(); renderOutliner();
      return true;
    },
    setTransform: function (patch) {
      var o = byId(selectedId); if (!o || !patch) return false;
      if (patch.position) { for (var i = 0; i < 3; i++) if (patch.position[i] !== undefined) o.position[i] = Number(patch.position[i]); }
      if (patch.rotation) { for (var j = 0; j < 3; j++) if (patch.rotation[j] !== undefined) o.rotation[j] = Number(patch.rotation[j]); }
      if (patch.rotationDeg) { for (var k = 0; k < 3; k++) if (patch.rotationDeg[k] !== undefined) o.rotation[k] = Number(patch.rotationDeg[k]) * DEG; }
      if (patch.scale) { for (var m = 0; m < 3; m++) if (patch.scale[m] !== undefined) o.scale[m] = Number(patch.scale[m]); }
      syncTransform(o); syncProps(); if (helper) helper.update();
      return true;
    },
    insertKeyframe: insertKeyframe,
    setTime: setTime,
    setDuration: function (d) { $("durInput").value = String(d); $("durInput").dispatchEvent(new Event("change")); },
    play: play, pause: pause,
    focusSelected: focusSelected,
    exportArray: function () { return exportArray(); },
    exportBytes: function () { var b = exportArray(); return b ? b.length : 0; },
    camera: cam,
    state: function () {
      var o = byId(selectedId);
      return {
        objects: objects.map(function (x) { return { name: x.name, type: x.type, parts: isMulti(x) ? x.parts.length : 1, verts: totalVerts(x), faces: totalFaces(x), tris: totalTris(x), keys: x.keys.length, pos: x.position.slice(), rot: x.rotation.slice(), mat: { color: x.material.color.slice(), metalness: x.material.metalness, roughness: x.material.roughness } }; }),
        selected: o ? o.name : null,
        time: time, duration: duration, playing: playing,
        clip: { name: "Action", keys: totalKeys() },
        camera: { theta: cam.theta, phi: cam.phi, radius: cam.radius, target: [cam.target.x, cam.target.y, cam.target.z] },
        undo: undoStack.length
      };
    }
  };

  resizeRenderer();
  loadDemo();
  requestAnimationFrame(tick);
})();
