/* Tidelock Forge — model pack loader, geometry decode and PBR materials.
   The kit models live in models/tidelock.bin + models/tidelock.json (see tools/tidelock-pack.py).
   Each triangle is 3 x int16 xyz + 1 palette byte. Decode makes one non-indexed
   BufferGeometry per model with position, flat normal, vertex colour, aGlow
   (emissive flag) and box-projected UVs for the detail normal map. */
(function () {
  "use strict";
  var THREE = window.THREE;
  var ML = {};
  ML.geoms = {};
  ML.defs = {};
  ML.meta = null;

  /* ---------- procedural tileable detail textures ---------- */
  function makeDetail() {
    var S = 256;
    // Tileable height field: integer-frequency waves + hash pits, then wrap blur.
    var h = new Float32Array(S * S);
    var seed = 1337;
    function rnd() { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }
    var waves = [];
    for (var i = 0; i < 10; i++) {
      waves.push({ fx: Math.round(1 + rnd() * 9) * (rnd() < 0.5 ? 1 : -1), fy: Math.round(1 + rnd() * 9) * (rnd() < 0.5 ? 1 : -1),
        ph: rnd() * 6.283, amp: 0.4 / (1 + i * 0.5) });
    }
    // sparse pits for a forged / pitted metal feel
    var pits = [];
    for (var p = 0; p < 90; p++) pits.push([rnd() * S, rnd() * S, 0.6 + rnd() * 2.2, 0.6 + rnd() * 1.3]);
    for (var y = 0; y < S; y++) {
      for (var x = 0; x < S; x++) {
        var u = x / S * 6.2831853, v = y / S * 6.2831853;
        var val = 0;
        for (var w = 0; w < waves.length; w++) {
          var q = waves[w];
          val += Math.sin(u * q.fx + v * q.fy + q.ph) * q.amp;
        }
        h[y * S + x] = val;
      }
    }
    for (var pi = 0; pi < pits.length; pi++) {
      var px = pits[pi][0], py = pits[pi][1], pr = pits[pi][2], pd = pits[pi][3];
      for (var oy = -4; oy <= 4; oy++) for (var ox = -4; ox <= 4; ox++) {
        var d = Math.sqrt(ox * ox + oy * oy);
        if (d > pr) continue;
        var X = ((Math.round(px) + ox) % S + S) % S, Y = ((Math.round(py) + oy) % S + S) % S;
        h[Y * S + X] -= pd * (1 - d / pr) * (1 - d / pr);
      }
    }
    // normal map from the height field
    var nc = document.createElement("canvas"); nc.width = nc.height = S;
    var ng = nc.getContext("2d"); var nimg = ng.createImageData(S, S);
    var rc = document.createElement("canvas"); rc.width = rc.height = S;
    var rg = rc.getContext("2d"); var rimg = rg.createImageData(S, S);
    for (var yy = 0; yy < S; yy++) for (var xx = 0; xx < S; xx++) {
      var xm = (xx - 1 + S) % S, xp = (xx + 1) % S, ym = (yy - 1 + S) % S, yp = (yy + 1) % S;
      var dx = (h[yy * S + xp] - h[yy * S + xm]) * 1.35;
      var dy = (h[yp * S + xx] - h[ym * S + xx]) * 1.35;
      var len = Math.sqrt(dx * dx + dy * dy + 1);
      var idx = (yy * S + xx) * 4;
      nimg.data[idx] = Math.round((-dx / len * 0.5 + 0.5) * 255);
      nimg.data[idx + 1] = Math.round((-dy / len * 0.5 + 0.5) * 255);
      nimg.data[idx + 2] = Math.round((1 / len * 0.5 + 0.5) * 255);
      nimg.data[idx + 3] = 255;
      var rough = 190 + Math.max(-38, Math.min(52, h[yy * S + xx] * 46));
      rimg.data[idx] = rimg.data[idx + 1] = rimg.data[idx + 2] = Math.max(0, Math.min(255, rough));
      rimg.data[idx + 3] = 255;
    }
    ng.putImageData(nimg, 0, 0); rg.putImageData(rimg, 0, 0);
    function tex(canvas, srgb) {
      var t = new THREE.CanvasTexture(canvas);
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
      t.anisotropy = 4;
      return t;
    }
    // second, larger-format grunge texture for terrain
    return { normal: tex(nc, false), rough: tex(rc, false) };
  }

  /* ---------- software-GL material: unlit vertex colours + per-vertex sun term + glow + flash ---------- */
  ML.makeSoftMaterial = function (opts) {
    opts = opts || {};
    var o = { vertexColors: true, fog: opts.fog !== false };
    if (opts.color) o.color = new THREE.Color(opts.color);
    if (opts.side != null) o.side = opts.side;
    if (opts.transparent) { o.transparent = true; o.opacity = opts.opacity != null ? opts.opacity : 1; }
    var m = new THREE.MeshBasicMaterial(o);
    var glow = opts.glow != null ? opts.glow : 2.6;
    m.userData.uGlow = glow;
    m.userData.uFlash = 0;
    m.onBeforeCompile = function (sh) {
      sh.uniforms.uGlow = { value: m.userData.uGlow };
      sh.uniforms.uFlash = { value: m.userData.uFlash || 0 };
      sh.uniforms.uFlashCol = { value: new THREE.Color(1.0, 0.78, 0.5) };
      sh.uniforms.uSunDir = { value: new THREE.Vector3(0.32, 0.86, 0.38).normalize() };
      var nExpr = opts.worldSpace ? "normal" : "mat3(modelMatrix) * normal";
      sh.vertexShader = "attribute float aGlow;\nvarying float vGlow;\nvarying float vLit;\nuniform vec3 uSunDir;\n" +
        sh.vertexShader.replace("#include <begin_vertex>",
          "#include <begin_vertex>\n  vGlow = aGlow;\n  vec3 tlNw = normalize(" + nExpr + ");\n  vLit = 0.70 + 0.55 * max(dot(tlNw, uSunDir), 0.0) + 0.16 * max(-tlNw.y, 0.0);");
      sh.fragmentShader = "varying float vGlow;\nvarying float vLit;\nuniform float uGlow;\nuniform float uFlash;\nuniform vec3 uFlashCol;\n" +
        sh.fragmentShader.replace("outgoingLight = diffuseColor.rgb;",
          "outgoingLight = diffuseColor.rgb * vLit + diffuseColor.rgb * vGlow * uGlow * 0.5 + uFlashCol * uFlash;");
      m.userData.shader = sh;
    };
    m.customProgramCacheKey = function () { return opts.worldSpace ? "tl-soft-ws-v1" : "tl-soft-v1"; };
    return m;
  };
  /* ---------- patched standard material (vertex colour + glow + hit flash) ---------- */
  ML.makeMaterial = function (opts) {
    if (window.TL_SOFT) return ML.makeSoftMaterial(opts || {});
    opts = opts || {};
    var o = {
      vertexColors: true,
      roughness: opts.roughness != null ? opts.roughness : 0.74,
      metalness: opts.metalness != null ? opts.metalness : 0.16,
      flatShading: opts.flatShading !== false,
      normalMap: opts.normalMap === undefined ? (ML.tex && ML.tex.normal) : opts.normalMap,
      normalScale: new THREE.Vector2(opts.normalScale != null ? opts.normalScale : 0.42, opts.normalScale != null ? opts.normalScale : 0.42),
      roughnessMap: opts.roughnessMap === undefined ? (ML.tex && ML.tex.rough) : opts.roughnessMap,
      fog: opts.fog !== false
    };
    if (opts.color) o.color = new THREE.Color(opts.color);
    if (opts.emissive) o.emissive = new THREE.Color(opts.emissive);
    var m = new THREE.MeshStandardMaterial(o);
    var glow = opts.glow != null ? opts.glow : 2.6;
    m.userData.uGlow = glow;
    m.userData.uFlash = 0;
    m.onBeforeCompile = function (sh) {
      sh.uniforms.uGlow = { value: m.userData.uGlow };
      sh.uniforms.uFlash = { value: m.userData.uFlash || 0 };
      sh.uniforms.uFlashCol = { value: new THREE.Color(1.0, 0.78, 0.5) };
      sh.vertexShader = "attribute float aGlow;\nvarying float vGlow;\n" +
        sh.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n  vGlow = aGlow;");
      sh.fragmentShader = "varying float vGlow;\nuniform float uGlow;\nuniform float uFlash;\nuniform vec3 uFlashCol;\n" +
        sh.fragmentShader.replace("#include <emissivemap_fragment>",
          "#include <emissivemap_fragment>\n  totalEmissiveRadiance += diffuseColor.rgb * vGlow * uGlow + uFlashCol * uFlash;");
      m.userData.shader = sh;
    };
    m.customProgramCacheKey = function () { return "tl-std-v1"; };
    return m;
  };

  ML.setFlash = function (mat, v) {
    mat.userData.uFlash = v;
    if (mat.userData.shader) mat.userData.shader.uniforms.uFlash.value = v;
  };
  ML.setGlow = function (mat, v) {
    mat.userData.uGlow = v;
    if (mat.userData.shader) mat.userData.shader.uniforms.uGlow.value = v;
  };

  function s2l(c) { return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); }

  /* ---------- decode one model from the pack ---------- */
  ML.decode = function (def, buffer) {
    var tris = def.tris, n = tris * 3;
    var pos = new Float32Array(n * 3);
    var nrm = new Int8Array(n * 3);
    var col = new Float32Array(n * 3);   // linear floats
    var glow = new Uint8Array(n);
    var uv = new Uint16Array(n * 2);
    var dv = new DataView(buffer, def.off, tris * 19);
    var mn = def.min, rng = [def.max[0] - def.min[0], def.max[1] - def.min[1], def.max[2] - def.min[2]];
    var pal = def.pal;
    var UVS = 0.24;
    var k, o, base, b3;
    for (var t = 0; t < tris; t++) {
      var pi = dv.getUint8(t * 19 + 18);
      var pc = pal[pi];
      var cr = s2l(pc[0] / 255), cg = s2l(pc[1] / 255), cb = s2l(pc[2] / 255);
      base = t * 3; b3 = base * 3;
      var ax = 0, ay = 0, az = 0, bx = 0, by = 0, bz = 0, cx = 0, cy = 0, cz = 0;
      for (k = 0; k < 3; k++) {
        o = t * 19 + k * 6;
        var X = mn[0] + (dv.getInt16(o, true) + 32767) / 65534 * rng[0];
        var Y = mn[1] + (dv.getInt16(o + 2, true) + 32767) / 65534 * rng[1];
        var Z = mn[2] + (dv.getInt16(o + 4, true) + 32767) / 65534 * rng[2];
        pos[b3 + k * 3] = X; pos[b3 + k * 3 + 1] = Y; pos[b3 + k * 3 + 2] = Z;
        col[b3 + k * 3] = cr; col[b3 + k * 3 + 1] = cg; col[b3 + k * 3 + 2] = cb;
        glow[base + k] = pc[3];
        if (k === 0) { ax = X; ay = Y; az = Z; } else if (k === 1) { bx = X; by = Y; bz = Z; } else { cx = X; cy = Y; cz = Z; }
      }
      var ux = bx - ax, uy = by - ay, uz = bz - az, vx = cx - ax, vy = cy - ay, vz = cz - az;
      var nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      var ln = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
      nx /= ln; ny /= ln; nz /= ln;
      var inx = Math.round(nx * 127), iny = Math.round(ny * 127), inz = Math.round(nz * 127);
      var anx = Math.abs(nx), any = Math.abs(ny), anz = Math.abs(nz);
      var r;
      for (k = 0; k < 3; k++) {
        nrm[b3 + k * 3] = inx; nrm[b3 + k * 3 + 1] = iny; nrm[b3 + k * 3 + 2] = inz;
        var px = pos[b3 + k * 3], py = pos[b3 + k * 3 + 1], pz = pos[b3 + k * 3 + 2];
        var u, v;
        if (any >= anx && any >= anz) { u = px * UVS; v = pz * UVS; }
        else if (anx >= anz) { u = pz * UVS; v = py * UVS; }
        else { u = px * UVS; v = py * UVS; }
        u = u - Math.floor(u); v = v - Math.floor(v);
        uv[(base + k) * 2] = u * 65535; uv[(base + k) * 2 + 1] = v * 65535;
      }
    }
    var g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    g.setAttribute("normal", new THREE.BufferAttribute(nrm, 3, true));
    g.setAttribute("color", new THREE.BufferAttribute(col, 3, true));
    g.setAttribute("aGlow", new THREE.BufferAttribute(glow, 1, true));
    g.setAttribute("uv", new THREE.BufferAttribute(uv, 2, true));
    g.boundingBox = new THREE.Box3(new THREE.Vector3(def.min[0], def.min[1], def.min[2]), new THREE.Vector3(def.max[0], def.max[1], def.max[2]));
    g.boundingSphere = new THREE.Sphere();
    g.boundingBox.getBoundingSphere(g.boundingSphere);
    return g;
  };

  /* ---------- load the pack ---------- */
  ML.load = function (base, onProgress) {
    onProgress = onProgress || function () {};
    return fetch(base + "tidelock.json").then(function (r) {
      if (!r.ok) throw new Error("models json " + r.status);
      return r.json();
    }).then(function (meta) {
      ML.meta = meta;
      onProgress(0.12);
      return fetch(base + "tidelock.bin").then(function (r) {
        if (!r.ok) throw new Error("models bin " + r.status);
        var total = +(r.headers.get("Content-Length") || 0);
        if (r.body && r.body.getReader && total) {
          var reader = r.body.getReader(); var chunks = []; var got = 0;
          function pump() {
            return reader.read().then(function (res) {
              if (res.done) {
                var out = new Uint8Array(got); var at = 0;
                for (var i = 0; i < chunks.length; i++) { out.set(chunks[i], at); at += chunks[i].length; }
                return out.buffer;
              }
              chunks.push(res.value); got += res.value.length;
              onProgress(0.12 + 0.6 * Math.min(1, got / total));
              return pump();
            });
          }
          return pump();
        }
        return r.arrayBuffer();
      });
    }).then(function (buf) {
      ML.tex = makeDetail();
      ML.mat = ML.makeMaterial({});
      var names = Object.keys(ML.meta.models);
      for (var i = 0; i < names.length; i++) {
        var nm = names[i], def = ML.meta.models[nm];
        ML.defs[nm] = def;
        ML.geoms[nm] = ML.decode(def, buf);
      }
      onProgress(1);
      return ML;
    });
  };

  ML.size = function (name) {
    var d = ML.defs[name];
    if (!d) return [1, 1, 1];
    return [d.max[0] - d.min[0], d.max[1] - d.min[1], d.max[2] - d.min[2]];
  };

  /* Make a mesh for a model. opts: { mat, cast, receive, scale, glow, ownMat } */
  ML.mesh = function (name, opts) {
    opts = opts || {};
    var mat = opts.mat || ML.mat;
    if (opts.ownMat) mat = ML.makeMaterial({ glow: opts.glow != null ? opts.glow : 2.6 });
    var mesh = new THREE.Mesh(ML.geoms[name], mat);
    mesh.castShadow = opts.cast !== false;
    mesh.receiveShadow = opts.receive !== false;
    mesh.matrixAutoUpdate = true;
    if (opts.scale != null) mesh.scale.setScalar(opts.scale);
    return mesh;
  };

  window.TLModels = ML;
})();
