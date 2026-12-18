/* Model Forge — an original, Blender-style 3D modeling engine for this arcade.
 *
 * It runs in Node (tools/model-forge/build-assets.mjs) and in the browser (tools/model-forge/studio.html).
 * It follows Blender's modeling workflow in code:
 *   - editable polygon meshes (vertices + n-gon faces)
 *   - Add primitives: box, plane, circle, uvSphere, cylinder, cone, torus
 *   - Edit operators: extrude, inset, bevel, subdivide, smooth, mirror, weld, loft, lathe (spin), transform
 *   - Principled-style materials: base colour, metallic, roughness, emission
 *   - Object hierarchy with pivots, keyframe actions (translation / rotation / scale)
 *   - Export to binary glTF (.glb) with PBR materials, normals, UVs and animations
 *
 * This is a code-first clone of Blender's core tool set, not a pixel copy of its interface.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.ModelForge = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  var EPS = 1e-6;

  /* ---------------- vector helpers ---------------- */

  function add(a, b) { return [a[0] + b[0], a[1] + b[1], a[2] + b[2]]; }
  function sub(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
  function mul(a, s) { return [a[0] * s, a[1] * s, a[2] * s]; }
  function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
  function cross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
  function len(a) { return Math.sqrt(dot(a, a)); }
  function norm(a) { var l = len(a); return l > EPS ? [a[0] / l, a[1] / l, a[2] / l] : [0, 0, 0]; }

  /* ---------------- mesh basics ---------------- */

  function mesh(verts, faces) { return { verts: verts || [], faces: faces || [] }; }
  function clone(m) {
    return {
      verts: m.verts.map(function (v) { return [v[0], v[1], v[2]]; }),
      faces: m.faces.map(function (f) { return f.slice(); })
    };
  }
  function addVertex(m, p) { m.verts.push([p[0], p[1], p[2]]); return m.verts.length - 1; }
  function addFace(m, idx) { if (idx.length >= 3) m.faces.push(idx.slice()); return m.faces.length - 1; }

  function faceNormal(m, f) {
    var nx = 0, ny = 0, nz = 0, i, a, b;
    for (i = 0; i < f.length; i++) {
      a = m.verts[f[i]]; b = m.verts[f[(i + 1) % f.length]];
      nx += (a[1] - b[1]) * (a[2] + b[2]);
      ny += (a[2] - b[2]) * (a[0] + b[0]);
      nz += (a[0] - b[0]) * (a[1] + b[1]);
    }
    return norm([nx, ny, nz]);
  }
  function faceCenter(m, f) {
    var c = [0, 0, 0], i;
    for (i = 0; i < f.length; i++) { c[0] += m.verts[f[i]][0]; c[1] += m.verts[f[i]][1]; c[2] += m.verts[f[i]][2]; }
    return mul(c, 1 / f.length);
  }
  function edgeKey(a, b) { return a < b ? a + "_" + b : b + "_" + a; }

  /* edge map: key -> [{ f: faceIndex, a: v1, b: v2, i: cornerIndex }] */
  function edgeMap(m, faces) {
    var map = {}, list = faces || m.faces.map(function (_, i) { return i; });
    for (var li = 0; li < list.length; li++) {
      var fi = list[li], f = m.faces[fi];
      for (var k = 0; k < f.length; k++) {
        var a = f[k], b = f[(k + 1) % f.length];
        if (a === b) continue;
        var key = edgeKey(a, b);
        (map[key] = map[key] || []).push({ f: fi, a: a, b: b, i: k });
      }
    }
    return map;
  }

  /* ---------------- transforms ---------------- */

  function rotEuler(p, r) {
    var x = p[0], y = p[1], z = p[2], c, s, t;
    if (r[0]) { c = Math.cos(r[0]); s = Math.sin(r[0]); t = y * c - z * s; z = y * s + z * c; y = t; }
    if (r[1]) { c = Math.cos(r[1]); s = Math.sin(r[1]); t = x * c + z * s; z = -x * s + z * c; x = t; }
    if (r[2]) { c = Math.cos(r[2]); s = Math.sin(r[2]); t = x * c - y * s; y = x * s + y * c; x = t; }
    return [x, y, z];
  }
  function transform(m, opts) {
    opts = opts || {};
    var t = opts.t || [0, 0, 0];
    var r = opts.r || [0, 0, 0];
    var s = opts.s === undefined ? [1, 1, 1] : (typeof opts.s === "number" ? [opts.s, opts.s, opts.s] : opts.s);
    for (var i = 0; i < m.verts.length; i++) {
      var v = m.verts[i];
      v = [v[0] * s[0], v[1] * s[1], v[2] * s[2]];
      if (r[0] || r[1] || r[2]) v = rotEuler(v, r);
      m.verts[i] = [v[0] + t[0], v[1] + t[1], v[2] + t[2]];
    }
    return m;
  }

  /* ---------------- add primitives (start blocks) ---------------- */

  function box(sx, sy, sz) {
    var x = sx / 2, y = sy / 2, z = sz / 2;
    return mesh([
      [-x, -y, -z], [x, -y, -z], [x, y, -z], [-x, y, -z],
      [-x, -y, z], [x, -y, z], [x, y, z], [-x, y, z]
    ], [
      [4, 5, 6, 7], [1, 0, 3, 2], [5, 1, 2, 6], [0, 4, 7, 3], [3, 7, 6, 2], [0, 1, 5, 4]
    ]);
  }
  function plane(w, h, div) {
    div = Math.max(1, div || 1);
    var m = mesh(), ix, iy;
    for (iy = 0; iy <= div; iy++) for (ix = 0; ix <= div; ix++)
      addVertex(m, [(ix / div - 0.5) * w, 0, (iy / div - 0.5) * h]);
    for (iy = 0; iy < div; iy++) for (ix = 0; ix < div; ix++) {
      var a = iy * (div + 1) + ix;
      addFace(m, [a, a + div + 1, a + div + 2, a + 1]);
    }
    return m;
  }
  function circle2D(r, segs) {
    var pts = [], i;
    segs = segs || 16;
    for (i = 0; i < segs; i++) { var a = i / segs * Math.PI * 2; pts.push([Math.cos(a) * r, 0, Math.sin(a) * r]); }
    return pts;
  }

  /* loft: bridge a stack of rings. Each ring is an array of [x,y,z] with the same
     length, or a single point [x,y,z] for a pole (triangle fan). */
  function loft(rings, opts) {
    opts = opts || {};
    var m = mesh(), close = opts.close !== false && opts.close !== undefined ? true : true, loop = !!opts.loop;
    var i, j, k;
    var idx = [];
    for (i = 0; i < rings.length; i++) {
      var ring = rings[i];
      if (typeof ring[0] === "number") idx.push([addVertex(m, ring)]);
      else {
        var row = [];
        for (j = 0; j < ring.length; j++) row.push(addVertex(m, ring[j]));
        idx.push(row);
      }
    }
    function bridge(A, B) {
      var n, i2;
      if (A.length === 1 && B.length === 1) return;
      if (A.length === 1) {
        n = B.length;
        for (i2 = 0; i2 < n; i2++) addFace(m, [A[0], B[i2], B[(i2 + 1) % n]]);
      } else if (B.length === 1) {
        n = A.length;
        for (i2 = 0; i2 < n; i2++) addFace(m, [A[i2], A[(i2 + 1) % n], B[0]]);
      } else {
        n = A.length;
        var wrap = opts.ringOpen ? n - 1 : n;
        for (i2 = 0; i2 < wrap; i2++) addFace(m, [A[i2], A[(i2 + 1) % n], B[(i2 + 1) % n], B[i2]]);
      }
    }
    for (i = 0; i < idx.length - 1; i++) bridge(idx[i], idx[i + 1]);
    if (loop && idx.length > 1) bridge(idx[idx.length - 1], idx[0]);
    if (opts.capStart && idx[0].length > 2) addFace(m, idx[0].slice().reverse());
    if (opts.capEnd && idx[idx.length - 1].length > 2) addFace(m, idx[idx.length - 1].slice());
    recalc(m);
    return m;
  }

  /* lathe (Blender's Screw/Spin): revolve a 2D profile [[radius, y], ...] around Y. */
  function lathe(profile, segs, opts) {
    opts = opts || {};
    segs = segs || 12;
    var rings = [], i, k;
    for (i = 0; i < profile.length; i++) {
      var r = profile[i][0], y = profile[i][1];
      if (r < 1e-5) { rings.push([0, y, 0]); continue; }
      var ring = [];
      for (k = 0; k < segs; k++) { var a = k / segs * Math.PI * 2; ring.push([Math.cos(a) * r, y, Math.sin(a) * r]); }
      rings.push(ring);
    }
    return loft(rings, {
      close: true,
      capStart: opts.capStart !== false && profile[0][0] >= 1e-5,
      capEnd: opts.capEnd !== false && profile[profile.length - 1][0] >= 1e-5
    });
  }

  function uvSphere(r, segs, rings) {
    segs = segs || 12; rings = rings || 8;
    var prof = [], i;
    prof.push([0, -r]);
    for (i = 1; i < rings; i++) {
      var lat = (i / rings - 0.5) * Math.PI;
      prof.push([Math.cos(lat) * r, Math.sin(lat) * r]);
    }
    prof.push([0, r]);
    return lathe(prof, segs, { capStart: false, capEnd: false });
  }
  function cylinder(rTop, rBot, h, segs) {
    return lathe([[rBot, -h / 2], [rTop, h / 2]], segs || 12, { capStart: true, capEnd: true });
  }
  function cone(r, h, segs) {
    return lathe([[r, -h / 2], [0, h / 2]], segs || 12, { capStart: true, capEnd: false });
  }
  function torus(R, r, segs, rings, arc) {
    segs = segs || 8; rings = rings || 16;
    arc = arc === undefined ? Math.PI * 2 : arc;
    var full = Math.abs(arc - Math.PI * 2) < 1e-5;
    var out = [], i, j;
    for (i = 0; i <= rings; i++) {
      var th = i / rings * arc;
      var ring = [];
      for (j = 0; j < segs; j++) {
        var ph = j / segs * Math.PI * 2;
        var rr = R + r * Math.cos(ph);
        ring.push([Math.cos(th) * rr, r * Math.sin(ph), Math.sin(th) * rr]);
      }
      out.push(ring);
    }
    if (full) out.pop();
    return loft(out, { close: true, loop: full, ringOpen: false });
  }
  /* extruded 2D outline. pts are [x,y] pairs (CCW). Extrudes along Z, centered. */
  function extrudeShape(pts, depth, opts) {
    opts = opts || {};
    var rings = [], i, z0 = -depth / 2, z1 = depth / 2;
    var a = [], b = [];
    for (i = 0; i < pts.length; i++) { a.push([pts[i][0], pts[i][1], z0]); b.push([pts[i][0], pts[i][1], z1]); }
    var m = loft([a, b], { close: true, capStart: true, capEnd: true });
    if (opts.recalc !== false) recalc(m);
    return m;
  }

  /* ---------------- orientation ---------------- */

  function recalc(m) {
    var em = edgeMap(m), i, k;
    /* adjacency: face -> [{ key, other }] */
    var adj = {};
    for (var key in em) {
      var list = em[key];
      if (list.length !== 2) continue;
      var A = list[0], B = list[1];
      if (A.f === B.f) continue;
      (adj[A.f] = adj[A.f] || []).push({ key: key, other: B.f });
      (adj[B.f] = adj[B.f] || []).push({ key: key, other: A.f });
    }
    function dirOk(f, key) {
      /* returns true when face f walks the edge in the order a -> b (a = first index in key) */
      var parts = key.split("_"), a = parseInt(parts[0], 10), b = parseInt(parts[1], 10);
      for (var j = 0; j < f.length; j++) if (f[j] === a) return f[(j + 1) % f.length] === b;
      return false;
    }
    var seen = {}, visitedFaces = 0;
    for (i = 0; i < m.faces.length; i++) {
      if (seen[i]) continue;
      var comp = [], queue = [i];
      seen[i] = 1;
      while (queue.length) {
        var f = queue.pop();
        comp.push(f);
        var nbrs = adj[f] || [];
        for (k = 0; k < nbrs.length; k++) {
          var nb = nbrs[k];
          if (seen[nb.other]) continue;
          /* consistent winding: the two faces must walk the shared edge in opposite directions */
          if (dirOk(m.faces[f], nb.key) === dirOk(m.faces[nb.other], nb.key)) m.faces[nb.other].reverse();
          seen[nb.other] = 1;
          queue.push(nb.other);
        }
      }
      /* outward orientation: signed volume of this connected shell must be positive */
      var vol = 0;
      for (k = 0; k < comp.length; k++) {
        var fv = m.faces[comp[k]];
        var v0 = m.verts[fv[0]];
        for (var t = 1; t < fv.length - 1; t++) vol += dot(v0, cross(m.verts[fv[t]], m.verts[fv[t + 1]]));
      }
      if (vol < 0) for (k = 0; k < comp.length; k++) m.faces[comp[k]].reverse();
    }
    return m;
  }

  /* ---------------- edit-mode operators ---------------- */

  /* extrude selected faces along a vector (region extrude + side walls). */
  function extrude(m, faceIdxs, delta) {
    if (typeof faceIdxs === "number") faceIdxs = [faceIdxs];
    var sel = {}, i, k;
    for (i = 0; i < faceIdxs.length; i++) sel[faceIdxs[i]] = true;
    var em = edgeMap(m, faceIdxs);
    var vmap = {}, newVerts = [];
    for (var key in em) {
      var list = em[key];
      if (list.length > 1) continue; /* interior edge of the selection */
      var a = list[0].a, b = list[0].b;
      if (vmap[a] === undefined) { vmap[a] = addVertex(m, add(m.verts[a], delta)); newVerts.push(a); }
      if (vmap[b] === undefined) { vmap[b] = addVertex(m, add(m.verts[b], delta)); newVerts.push(b); }
      addFace(m, [a, b, vmap[b], vmap[a]]);
    }
    for (i = 0; i < faceIdxs.length; i++) {
      var fi = faceIdxs[i], f = m.faces[fi];
      var nf = [];
      for (k = 0; k < f.length; k++) {
        if (vmap[f[k]] === undefined) { vmap[f[k]] = addVertex(m, add(m.verts[f[k]], delta)); newVerts.push(f[k]); }
        nf.push(vmap[f[k]]);
      }
      m.faces[fi] = nf;
    }
    recalc(m);
    return m;
  }

  function insetVerts(m, f, amount, depth) {
    var n = faceNormal(m, f), c = faceCenter(m, f), out = [], i, L = f.length;
    if (len(n) < 0.5) n = [0, 1, 0];
    for (i = 0; i < L; i++) {
      var cur = m.verts[f[i]], prev = m.verts[f[(i + L - 1) % L]], next = m.verts[f[(i + 1) % L]];
      var e1 = norm(sub(prev, cur)), e2 = norm(sub(next, cur));
      var p1 = norm(cross(e1, n)), p2 = norm(cross(e2, n));
      if (dot(p1, sub(c, cur)) < 0) p1 = mul(p1, -1);
      if (dot(p2, sub(c, cur)) < 0) p2 = mul(p2, -1);
      var dir = norm(add(p1, p2));
      if (len(dir) < 0.5) dir = norm(sub(c, cur));
      var sc = amount / Math.max(0.35, dot(dir, p1));
      var pos = add(cur, mul(dir, sc));
      if (depth) pos = add(pos, mul(n, depth));
      out.push(pos);
    }
    return out;
  }

  /* inset selected faces (optionally with depth along the normal). */
  function inset(m, faceIdxs, amount, opts) {
    opts = opts || {};
    if (typeof faceIdxs === "number") faceIdxs = [faceIdxs];
    var depth = opts.depth || 0, i, k;
    for (i = 0; i < faceIdxs.length; i++) {
      var fi = faceIdxs[i], f = m.faces[fi].slice();
      var pos = insetVerts(m, f, amount, depth), inner = [];
      for (k = 0; k < f.length; k++) inner.push(addVertex(m, pos[k]));
      m.faces[fi] = inner;
      for (k = 0; k < f.length; k++) addFace(m, [f[k], f[(k + 1) % f.length], inner[(k + 1) % f.length], inner[k]]);
    }
    recalc(m);
    return m;
  }

  /* correct bevel implementation with corner tracking */
  function bevelMesh(m, amount) {
    if (amount <= 0) return m;
    var edgeMaps = {};
    var origFaces = m.faces.map(function (f) { return f.slice(); });
    var faceN = origFaces.map(function (f) { return faceNormal({ verts: m.verts }, f); });
    var inner = [], origInner = [], i, k;
    for (i = 0; i < origFaces.length; i++) {
      var pos = insetVerts(m, origFaces[i], amount, 0), row = [], omap = [];
      for (k = 0; k < origFaces[i].length; k++) { row.push(addVertex(m, pos[k])); omap.push(origFaces[i][k]); }
      inner.push(row); origInner.push(omap);
    }
    /* inner faces */
    for (i = 0; i < origFaces.length; i++) m.faces[i] = inner[i].slice();

    var incident = {}; /* orig vertex -> [{ f, corner }] */
    for (i = 0; i < origFaces.length; i++) {
      for (k = 0; k < origInner[i].length; k++) {
        var ov = origInner[i][k];
        (incident[ov] = incident[ov] || []).push({ f: i, k: k });
      }
    }
    var em = edgeMap({ faces: origFaces });
    var origEdgeList = [];
    for (i = 0; i < origFaces.length; i++) {
      for (k = 0; k < origFaces[i].length; k++) {
        var a = origFaces[i][k], b = origFaces[i][(k + 1) % origFaces[i].length];
        var key = edgeKey(a, b);
        (edgeMaps[key] = edgeMaps[key] || []).push({ f: i, a: a, b: b, k: k });
        if (a < b) origEdgeList.push([a, b]);
      }
    }
    /* edge quads */
    for (var ei = 0; ei < origEdgeList.length; ei++) {
      var key2 = edgeKey(origEdgeList[ei][0], origEdgeList[ei][1]);
      var list = edgeMaps[key2];
      if (!list || list.length !== 2) continue;
      var A = list[0], B = list[1];
      var ia = inner[A.f].indexOf(inner[A.f][A.k]);
      var ib = inner[A.f][(A.k + 1) % origFaces[A.f].length];
      var ja = inner[B.f][B.k];
      var jb = inner[B.f][(B.k + 1) % origFaces[B.f].length];
      var q = [inner[A.f][A.k], ib, ja, jb];
      var qn = faceNormal(m, q), want = add(faceN[A.f], faceN[B.f]);
      if (dot(qn, want) < 0) q.reverse();
      addFace(m, q);
    }
    /* corner faces */
    for (var vkey in incident) {
      var inc = incident[vkey];
      if (inc.length < 3) continue;
      var vp = m.verts[parseInt(vkey, 10)];
      var vn = [0, 0, 0];
      for (i = 0; i < inc.length; i++) vn = add(vn, faceN[inc[i].f]);
      vn = norm(vn);
      var u = null;
      for (i = 0; i < inc.length && !u; i++) {
        var fc = faceCenter(m, origFaces[inc[i].f]);
        var d = sub(fc, vp);
        d = sub(d, mul(vn, dot(d, vn)));
        if (len(d) > EPS) u = norm(d);
      }
      if (!u) continue;
      var w = cross(vn, u);
      var sorted = inc.slice().sort(function (p, q2) {
        var dp = sub(faceCenter(m, origFaces[p.f]), vp), dq = sub(faceCenter(m, origFaces[q2.f]), vp);
        return Math.atan2(dot(dp, w), dot(dp, u)) - Math.atan2(dot(dq, w), dot(dq, u));
      });
      var poly = sorted.map(function (s) { return inner[s.f][s.k]; });
      var pn = faceNormal(m, poly);
      if (dot(pn, vn) < 0) poly.reverse();
      addFace(m, poly);
    }
    cleanup(m);
    recalc(m);
    return m;
  }
  function cleanup(m) {
    var used = {}, map = {}, nv = [], i, k;
    for (i = 0; i < m.faces.length; i++) for (k = 0; k < m.faces[i].length; k++) used[m.faces[i][k]] = true;
    for (i = 0; i < m.verts.length; i++) if (used[i]) { map[i] = nv.length; nv.push(m.verts[i]); }
    for (i = 0; i < m.faces.length; i++) for (k = 0; k < m.faces[i].length; k++) m.faces[i][k] = map[m.faces[i][k]];
    m.verts = nv;
    return m;
  }

  /* subdivide: quads -> 4 quads, triangles -> 4 triangles, n-gons -> n quads via the centroid */
  function subdivideMesh(m, cuts) {
    cuts = cuts || 1;
    for (var c = 0; c < cuts; c++) {
      var mid = {}, nf = [], i, k;
      function midpoint(a, b) {
        var key = edgeKey(a, b);
        if (mid[key] === undefined) mid[key] = addVertex(m, mul(add(m.verts[a], m.verts[b]), 0.5));
        return mid[key];
      }
      for (i = 0; i < m.faces.length; i++) {
        var f = m.faces[i], n = f.length;
        if (n === 3) {
          var m01 = midpoint(f[0], f[1]), m12 = midpoint(f[1], f[2]), m20 = midpoint(f[2], f[0]);
          nf.push([f[0], m01, m20], [m01, f[1], m12], [m20, m12, f[2]], [m01, m12, m20]);
        } else if (n === 4) {
          var a = midpoint(f[0], f[1]), b = midpoint(f[1], f[2]), d = midpoint(f[2], f[3]), e = midpoint(f[3], f[0]);
          var ctr = addVertex(m, faceCenter(m, f));
          nf.push([f[0], a, ctr, e], [a, f[1], b, ctr], [ctr, b, f[2], d], [e, ctr, d, f[3]]);
        } else {
          var c0 = addVertex(m, faceCenter(m, f)), row = [];
          for (k = 0; k < n; k++) row.push(midpoint(f[k], f[(k + 1) % n]));
          for (k = 0; k < n; k++) nf.push([f[k], row[k], c0, row[(k + n - 1) % n]]);
        }
      }
      m.faces = nf;
    }
    return m;
  }

  /* Laplacian smooth: relax vertices toward the average of their neighbours. */
  function smooth(m, iterations, strength) {
    iterations = iterations || 1;
    strength = strength === undefined ? 0.5 : strength;
    for (var it = 0; it < iterations; it++) {
      var sum = m.verts.map(function () { return [0, 0, 0]; });
      var cnt = m.verts.map(function () { return 0; });
      for (var i = 0; i < m.faces.length; i++) {
        var f = m.faces[i];
        for (var k = 0; k < f.length; k++) {
          var a = f[k], b = f[(k + 1) % f.length];
          sum[a] = add(sum[a], m.verts[b]); cnt[a]++;
          sum[b] = add(sum[b], m.verts[a]); cnt[b]++;
        }
      }
      for (var v = 0; v < m.verts.length; v++) {
        if (!cnt[v]) continue;
        var avg = mul(sum[v], 1 / cnt[v]);
        m.verts[v] = [m.verts[v][0] + (avg[0] - m.verts[v][0]) * strength, m.verts[v][1] + (avg[1] - m.verts[v][1]) * strength, m.verts[v][2] + (avg[2] - m.verts[v][2]) * strength];
      }
    }
    return m;
  }

  /* weld vertices closer than eps. */
  function weld(m, eps) {
    eps = eps || 1e-4;
    var inv = 1 / eps, map = {}, out = [], remap = [];
    for (var i = 0; i < m.verts.length; i++) {
      var v = m.verts[i];
      var key = Math.round(v[0] * inv) + "_" + Math.round(v[1] * inv) + "_" + Math.round(v[2] * inv);
      if (map[key] === undefined) { map[key] = out.length; out.push(v); }
      remap[i] = map[key];
    }
    for (var fi = 0; fi < m.faces.length; fi++) {
      var nf = [];
      for (var k = 0; k < m.faces[fi].length; k++) {
        var r = remap[m.faces[fi][k]];
        if (nf.length === 0 || nf[nf.length - 1] !== r) nf.push(r);
      }
      if (nf.length > 1 && nf[0] === nf[nf.length - 1]) nf.pop();
      m.faces[fi] = nf;
    }
    m.faces = m.faces.filter(function (f) { return f.length >= 3; });
    m.verts = out;
    return m;
  }

  /* mirror across X and merge the seam. */
  function mirrorX(m, weldSeam) {
    var n = m.verts.length, i, k, faces = m.faces.map(function (f) { return f.slice(); });
    for (i = 0; i < n; i++) m.verts.push([-m.verts[i][0], m.verts[i][1], m.verts[i][2]]);
    for (i = 0; i < faces.length; i++) {
      var f = faces[i].map(function (v) { return v + n; }).reverse();
      m.faces.push(f);
    }
    if (weldSeam !== false) weld(m, 1e-4);
    recalc(m);
    return m;
  }

  /* combine meshes into one (geometry only). */
  function merge(list) {
    var out = mesh();
    for (var i = 0; i < list.length; i++) {
      var base = out.verts.length;
      for (var v = 0; v < list[i].verts.length; v++) out.verts.push(list[i].verts[v].slice());
      for (var f = 0; f < list[i].faces.length; f++) out.faces.push(list[i].faces[f].map(function (x) { return x + base; }));
    }
    return out;
  }

  /* ---------------- normals & UV ---------------- */

  function computeNormals(m, smoothAngle) {
    var faceN = m.faces.map(function (_, fi) { return faceNormal(m, m.faces[fi]); });
    var em = edgeMap(m);
    /* corner -> neighbouring faces across smooth edges */
    var cornerFaces = m.faces.map(function () { return []; });
    var cosLimit = Math.cos(smoothAngle === undefined ? 0.7 : smoothAngle);
    for (var key in em) {
      var list = em[key];
      if (list.length !== 2) continue;
      var A = list[0], B = list[1];
      if (dot(faceN[A.f], faceN[B.f]) < cosLimit) continue;
      cornerFaces[A.f].push({ v: A.a, n: faceN[B.f] });
      cornerFaces[A.f].push({ v: A.b, n: faceN[B.f] });
      cornerFaces[B.f].push({ v: B.a, n: faceN[A.f] });
      cornerFaces[B.f].push({ v: B.b, n: faceN[A.f] });
    }
    var out = [];
    for (var fi = 0; fi < m.faces.length; fi++) {
      var f = m.faces[fi], fn = faceN[fi];
      for (var k = 0; k < f.length; k++) {
        var v = f[k], sum = [fn[0], fn[1], fn[2]];
        var extra = cornerFaces[fi];
        for (var e = 0; e < extra.length; e++) if (extra[e].v === v) { sum[0] += extra[e].n[0]; sum[1] += extra[e].n[1]; sum[2] += extra[e].n[2]; }
        out.push(norm(sum));
      }
    }
    return out;
  }
  function boxUV(p) {
    return [p[0] * 0.5, p[2] * 0.5 + p[1] * 0.25];
  }

  /* ---------------- scene, materials, actions ---------------- */

  function materialDef(def) {
    def = def || {};
    return {
      color: def.color || [0.8, 0.8, 0.8],
      metalness: def.metalness === undefined ? 0 : def.metalness,
      roughness: def.roughness === undefined ? 0.6 : def.roughness,
      emissive: def.emissive || [0, 0, 0],
      emissiveStrength: def.emissiveStrength === undefined ? 1 : def.emissiveStrength,
      opacity: def.opacity === undefined ? 1 : def.opacity,
      doubleSided: !!def.doubleSided,
      flat: !!def.flat
    };
  }

  function eulerToQuat(r) {
    var x = r[0] * 0.5, y = r[1] * 0.5, z = r[2] * 0.5;
    var c1 = Math.cos(x), c2 = Math.cos(y), c3 = Math.cos(z), s1 = Math.sin(x), s2 = Math.sin(y), s3 = Math.sin(z);
    return [
      s1 * c2 * c3 + c1 * s2 * s3,
      c1 * s2 * c3 - s1 * c2 * s3,
      c1 * c2 * s3 + s1 * s2 * c3,
      c1 * c2 * c3 - s1 * s2 * s3
    ];
  }

  function Scene() {
    this.materials = {};
    this.nodes = [];
    this.actions = [];
    this.smoothAngle = 0.7;
  }
  Scene.prototype.material = function (name, def) { this.materials[name] = materialDef(def); return name; };
  Scene.prototype.add = function (def) {
    var node = {
      name: def.name || ("node" + this.nodes.length),
      parts: [],
      parent: def.parent || null,
      position: def.position || [0, 0, 0],
      rotation: def.rotation || [0, 0, 0],
      scale: def.scale === undefined ? [1, 1, 1] : (typeof def.scale === "number" ? [def.scale, def.scale, def.scale] : def.scale)
    };
    if (def.parts) {
      node.parts = def.parts.slice();
      for (var i = 0; i < def.parts.length; i++) {
        var mat = def.parts[i].material || "default";
        if (!this.materials[mat]) this.material(mat, {});
      }
    } else if (def.mesh) {
      node.parts.push({ mesh: def.mesh, material: def.material || "default" });
      if (!this.materials[def.material || "default"]) this.material(def.material || "default", {});
    }
    this.nodes.push(node);
    return node;
  };
  Scene.prototype.action = function (name, tracks) {
    var act = { name: name, tracks: [] };
    for (var i = 0; i < tracks.length; i++) {
      var tr = tracks[i];
      var path = tr.path || "translation";
      var keys = [];
      for (var k = 0; k < tr.keys.length; k++) {
        var key = tr.keys[k], t = key[0], val = key[1];
        if (path === "rotation") {
          if (val.length === 3) val = eulerToQuat(val);
        } else if (path !== "scale" && path !== "translation") {
          throw new Error("Unknown action path: " + path);
        }
        keys.push([t, val]);
      }
      act.tracks.push({ node: tr.node, path: path, keys: keys });
    }
    this.actions.push(act);
    return act;
  };

  /* ---------------- glTF binary (.glb) export ---------------- */

  function pad4(n) { return (n + 3) & ~3; }

  function Writer() { this.chunks = []; this.length = 0; }
  Writer.prototype.push = function (typed) {
    var bytes = new Uint8Array(typed.buffer, typed.byteOffset, typed.byteLength);
    var pad = pad4(this.length) - this.length;
    if (pad) { this.chunks.push(new Uint8Array(pad)); this.length += pad; }
    var offset = this.length;
    this.chunks.push(bytes);
    this.length += bytes.length;
    return { offset: offset, length: bytes.length };
  };
  Writer.prototype.bytes = function () {
    var out = new Uint8Array(pad4(this.length)), pos = 0;
    for (var i = 0; i < this.chunks.length; i++) { out.set(this.chunks[i], pos); pos += this.chunks[i].length; }
    return out;
  };

  function exportGLB(scene) {
    if (!scene || !scene.nodes) throw new Error("exportGLB needs a scene");
    var gltf = {
      asset: { version: "2.0", generator: "Model Forge 1.0" },
      scene: 0, scenes: [{ nodes: [] }],
      nodes: [], meshes: [], materials: [], accessors: [], bufferViews: [], buffers: []
    };
    var buf = new Writer(), useEmissiveExt = false;
    var matNames = Object.keys(scene.materials), matIndex = {};
    if (!matNames.length) { scene.material("default", {}); matNames = ["default"]; }

    for (var mi = 0; mi < matNames.length; mi++) {
      var md = scene.materials[matNames[mi]];
      matIndex[matNames[mi]] = gltf.materials.length;
      var gm = { name: matNames[mi], pbrMetallicRoughness: { baseColorFactor: [md.color[0], md.color[1], md.color[2], md.opacity], metallicFactor: md.metalness, roughnessFactor: md.roughness } };
      var maxE = Math.max(md.emissive[0], md.emissive[1], md.emissive[2]);
      if (maxE > 0 && (md.emissiveStrength > 0)) {
        gm.emissiveFactor = [md.emissive[0] / Math.max(1, maxE), md.emissive[1] / Math.max(1, maxE), md.emissive[2] / Math.max(1, maxE)];
        if (maxE * md.emissiveStrength > 1) {
          gm.extensions = { KHR_materials_emissive_strength: { emissiveStrength: maxE * md.emissiveStrength } };
          useEmissiveExt = true;
        } else {
          gm.emissiveFactor = [md.emissive[0] * md.emissiveStrength, md.emissive[1] * md.emissiveStrength, md.emissive[2] * md.emissiveStrength];
        }
      }
      if (md.opacity < 1) gm.alphaMode = "BLEND";
      if (md.doubleSided) gm.doubleSided = true;
      gltf.materials.push(gm);
    }

    function addAccessor(typed, type, componentType, count, minmax, target, normalized) {
      var view = buf.push(typed);
      gltf.bufferViews.push({ buffer: 0, byteOffset: view.offset, byteLength: view.length, target: target });
      var acc = { bufferView: gltf.bufferViews.length - 1, componentType: componentType, count: count, type: type };
      if (normalized) acc.normalized = true;
      if (minmax) { acc.min = minmax.min; acc.max = minmax.max; }
      gltf.accessors.push(acc);
      return gltf.accessors.length - 1;
    }

    function buildPrimitive(m, matName) {
      var md = scene.materials[matName];
      if (!md) md = materialDef({});
      recalc(m);
      var normals = computeNormals(m, md.flat ? 0.01 : scene.smoothAngle);
      var cornerBase = [], nb = 0;
      for (var cb = 0; cb < m.faces.length; cb++) { cornerBase.push(nb); nb += m.faces[cb].length; }
      /* Positions stay float32. Normals are normalised int16 and UVs are normalised uint16
         (KHR_mesh_quantization): 22 bytes per vertex instead of 32, same shading. */
      var pos = [], nor = [], uv = [], idx = [], ci = 0, seen = {}, ring = [];
      for (var fi = 0; fi < m.faces.length; fi++) {
        var f = m.faces[fi], fn = faceNormal(m, f);
        var ax = Math.abs(fn[0]), ay = Math.abs(fn[1]), az = Math.abs(fn[2]);
        ring.length = 0;
        for (var k = 0; k < f.length; k++) {
          var v = m.verts[f[k]], n = normals[cornerBase[fi] + k];
          var u, w;
          if (ax >= ay && ax >= az) { u = v[2]; w = v[1]; }
          else if (ay >= ax && ay >= az) { u = v[0]; w = v[2]; }
          else { u = v[0]; w = v[1]; }
          u *= 0.5; w *= 0.5;
          u -= Math.floor(u); w -= Math.floor(w);
          var nq0 = Math.round(Math.max(-1, Math.min(1, n[0])) * 32767);
          var nq1 = Math.round(Math.max(-1, Math.min(1, n[1])) * 32767);
          var nq2 = Math.round(Math.max(-1, Math.min(1, n[2])) * 32767);
          var uq0 = Math.round(u * 65535), uq1 = Math.round(w * 65535);
          var key = v[0].toFixed(4) + "," + v[1].toFixed(4) + "," + v[2].toFixed(4) + "|" + nq0 + "," + nq1 + "," + nq2 + "|" + uq0 + "," + uq1;
          var vi = seen[key];
          if (vi === undefined) {
            vi = ci; seen[key] = vi; ci++;
            pos.push(v[0], v[1], v[2]);
            nor.push(nq0, nq1, nq2);
            uv.push(uq0, uq1);
          }
          ring.push(vi);
        }
        for (var t = 1; t < f.length - 1; t++) idx.push(ring[0], ring[t], ring[t + 1]);
      }
      var mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity];
      for (var p = 0; p < pos.length; p += 3) for (var a = 0; a < 3; a++) {
        if (pos[p + a] < mn[a]) mn[a] = pos[p + a];
        if (pos[p + a] > mx[a]) mx[a] = pos[p + a];
      }
      var iacc = ci < 65536 ? addAccessor(new Uint16Array(idx), "SCALAR", 5123, idx.length, null, 34963)
        : addAccessor(new Uint32Array(idx), "SCALAR", 5125, idx.length, null, 34963);
      var pacc = addAccessor(new Float32Array(pos), "VEC3", 5126, pos.length / 3, { min: mn, max: mx }, 34962);
      var nacc = addAccessor(new Int16Array(nor), "VEC3", 5122, nor.length / 3, null, 34962, true);
      var uacc = addAccessor(new Uint16Array(uv), "VEC2", 5123, uv.length / 2, null, 34962, true);
      return { attributes: { POSITION: pacc, NORMAL: nacc, TEXCOORD_0: uacc }, indices: iacc, material: matIndex[matName] || 0, mode: 4 };
    }

    /* nodes */
    var nodeIndex = {}, nameSeen = {};
    for (var ni = 0; ni < scene.nodes.length; ni++) {
      var it = scene.nodes[ni];
      if (nameSeen[it.name]) throw new Error("Duplicate node name: " + it.name + " (names must be unique for animation)");
      nameSeen[it.name] = true;
      nodeIndex[it.name] = ni;
    }
    for (ni = 0; ni < scene.nodes.length; ni++) {
      var n = scene.nodes[ni], gn = { name: n.name };
      if (n.parts.length) {
        /* group parts by material, merge geometry, build primitives */
        var byMat = {}, order = [];
        for (var pi = 0; pi < n.parts.length; pi++) {
          var part = n.parts[pi], mn2 = part.material || "default";
          if (!byMat[mn2]) { byMat[mn2] = []; order.push(mn2); }
          byMat[mn2].push(part.mesh);
        }
        var prims = [];
        for (var oi = 0; oi < order.length; oi++) prims.push(buildPrimitive(merge(byMat[order[oi]]), order[oi]));
        gltf.meshes.push({ name: n.name, primitives: prims });
        gn.mesh = gltf.meshes.length - 1;
      }
      if (len(n.position) > 0 && (n.position[0] || n.position[1] || n.position[2])) gn.translation = n.position.slice();
      var q = n.rotation.length === 4 ? n.rotation : eulerToQuat(n.rotation);
      if (Math.abs(q[3]) < 0.999999 || Math.abs(q[0]) + Math.abs(q[1]) + Math.abs(q[2]) > 1e-6) gn.rotation = q;
      if (n.scale[0] !== 1 || n.scale[1] !== 1 || n.scale[2] !== 1) gn.scale = n.scale.slice();
      gltf.nodes.push(gn);
    }
    var childSet = {};
    for (ni = 0; ni < scene.nodes.length; ni++) {
      var pn = scene.nodes[ni].parent;
      if (pn) {
        if (nodeIndex[pn] === undefined) throw new Error("Unknown parent: " + pn);
        (gltf.nodes[nodeIndex[pn]].children = gltf.nodes[nodeIndex[pn]].children || []).push(ni);
        childSet[ni] = true;
      }
    }
    for (ni = 0; ni < scene.nodes.length; ni++) if (!childSet[ni]) gltf.scenes[0].nodes.push(ni);

    /* animations */
    if (scene.actions.length) {
      gltf.animations = [];
      for (var ai = 0; ai < scene.actions.length; ai++) {
        var act = scene.actions[ai], samplers = [], channels = [], maxT = 0;
        for (var ti = 0; ti < act.tracks.length; ti++) {
          var tr = act.tracks[ti];
          var target = nodeIndex[tr.node];
          if (target === undefined) throw new Error("Action " + act.name + " targets unknown node " + tr.node);
          var pathMap = { translation: "translation", rotation: "rotation", scale: "scale" };
          var path = pathMap[tr.path];
          var width = path === "rotation" ? 4 : 3;
          var times = new Float32Array(tr.keys.length), vals = new Float32Array(tr.keys.length * width);
          for (var ki = 0; ki < tr.keys.length; ki++) {
            times[ki] = tr.keys[ki][0];
            if (times[ki] > maxT) maxT = times[ki];
            for (var c = 0; c < width; c++) vals[ki * width + c] = tr.keys[ki][1][c];
          }
          var inAcc = addAccessor(times, "SCALAR", 5126, times.length, { min: [0], max: [maxT] });
          var outAcc = addAccessor(vals, path === "rotation" ? "VEC4" : "VEC3", 5126, tr.keys.length);
          samplers.push({ input: inAcc, output: outAcc, interpolation: "LINEAR" });
          channels.push({ sampler: samplers.length - 1, target: { node: target, path: path } });
        }
        gltf.animations.push({ name: act.name, samplers: samplers, channels: channels });
      }
    }

    var bin = buf.bytes();
    gltf.buffers.push({ byteLength: bin.length });
    gltf.extensionsUsed = ["KHR_mesh_quantization"];
    if (useEmissiveExt) gltf.extensionsUsed.push("KHR_materials_emissive_strength");
    gltf.extensionsRequired = ["KHR_mesh_quantization"];
    var jsonText = JSON.stringify(gltf);
    var enc = typeof TextEncoder !== "undefined" ? new TextEncoder() : null;
    var jsonBytes = enc ? enc.encode(jsonText) : Buffer.from(jsonText, "utf8");
    var jsonLen = pad4(jsonBytes.length);
    var total = 12 + 8 + jsonLen + 8 + bin.length;
    var out = new Uint8Array(total), dv = new DataView(out.buffer), off = 0;
    dv.setUint32(0, 0x46546C67, true); dv.setUint32(4, 2, true); dv.setUint32(8, total, true); off = 12;
    dv.setUint32(off, jsonLen, true); dv.setUint32(off + 4, 0x4E4F534A, true); off += 8;
    out.set(jsonBytes, off); for (var j = jsonBytes.length; j < jsonLen; j++) out[off + j] = 0x20; off += jsonLen;
    dv.setUint32(off, bin.length, true); dv.setUint32(off + 4, 0x004E4942, true); off += 8;
    out.set(bin, off);
    return out;
  }

  /* ---------------- public API ---------------- */

  var Forge = {
    EPS: EPS,
    vec: { add: add, sub: sub, mul: mul, dot: dot, cross: cross, len: len, norm: norm },
    deg: function (d) { return d * Math.PI / 180; },
    mesh: mesh, clone: clone, addVertex: addVertex, addFace: addFace,
    faceNormal: faceNormal, faceCenter: faceCenter,
    box: box, plane: plane, circle2D: circle2D, loft: loft, lathe: lathe, uvSphere: uvSphere,
    cylinder: cylinder, cone: cone, torus: torus, extrudeShape: extrudeShape,
    recalc: recalc, extrude: extrude, inset: inset,
    bevel: bevelMesh, subdivide: subdivideMesh, smooth: smooth, weld: weld, mirrorX: mirrorX, merge: merge,
    transform: transform, cleanup: cleanup,
    computeNormals: computeNormals,
    Scene: Scene, materialDef: materialDef, eulerToQuat: eulerToQuat, exportGLB: exportGLB
  };
  return Forge;
});
