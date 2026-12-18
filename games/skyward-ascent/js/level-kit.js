/* Skyward Ascent — geometry + baked-lighting kit for the spire.
   Builds one merged, vertex-coloured mesh per layer so the whole scene draws in a
   handful of calls with baked sun, sky and bounce light (no per-fragment PBR). */
(function () {
  "use strict";
  const THREE = window.THREE;
  const K = {};

  K.SUN_DIR = new THREE.Vector3(0.55, 0.43, 0.72).normalize();
  const SUN = K.SUN_DIR;
  const SUN_L = [1.16, 1.0, 0.8];
  const SKY_TOP = [0.56, 0.74, 0.98];
  const SKY_BOT = [0.22, 0.28, 0.36];
  const BOUNCE = [0.2, 0.26, 0.4];
  const AMB = 0.2;
  const SUN_K = 0.86;
  const BOUNCE_K = 0.6;

  function clamp01(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
  function hash3(x, y, z) {
    const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453;
    return s - Math.floor(s);
  }
  K.hash3 = hash3;

  K.rng = function (seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };

  K.matrix = function (x, y, z, rx, ry, rz, sx, sy, sz) {
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(rx || 0, ry || 0, rz || 0, "YXZ"));
    m.compose(
      new THREE.Vector3(x || 0, y || 0, z || 0),
      q,
      new THREE.Vector3(sx == null ? 1 : sx, sy == null ? (sx == null ? 1 : sx) : sy, sz == null ? (sx == null ? 1 : sx) : sz)
    );
    return m;
  };
  K.T = function (x, y, z) { return K.matrix(x, y, z); };
  K.ID = new THREE.Matrix4();

  /* ---------------------------------------------------------------- Baker */
  function Baker() { this.pos = []; this.col = []; this.tris = 0; }
  K.Baker = Baker;

  /* Add a geometry to the bake with a base colour. Lighting is baked per face
     (flat look) or per vertex average (opts.smooth). opts.glow skips lighting. */
  Baker.prototype.add = function (geo, matrix, color, opts) {
    opts = opts || {};
    const src = geo.index ? geo.toNonIndexed() : geo;
    const p = src.attributes.position;
    if (!p) return;
    const base = color && color.isColor ? color : new THREE.Color(color == null ? 0xffffff : color);
    const mixCol = opts.mix == null ? null : (opts.mix && opts.mix.isColor ? opts.mix : new THREE.Color(opts.mix));
    const nx = new THREE.Vector3(), v = new THREE.Vector3();
    const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
    const ab = new THREE.Vector3(), ac = new THREE.Vector3(), fn = new THREE.Vector3();
    const nm = new THREE.Matrix3().getNormalMatrix(matrix);
    const count = p.count;
    const wp = new Float32Array(count * 3), lp = new Float32Array(count * 3);
    let ln = null;
    for (let i = 0; i < count; i++) {
      const lx = p.getX(i), ly = p.getY(i), lz = p.getZ(i);
      lp[i * 3] = lx; lp[i * 3 + 1] = ly; lp[i * 3 + 2] = lz;
      v.set(lx, ly, lz).applyMatrix4(matrix);
      wp[i * 3] = v.x; wp[i * 3 + 1] = v.y; wp[i * 3 + 2] = v.z;
    }
    if (opts.smooth && src.attributes.normal) {
      const n = src.attributes.normal;
      ln = new Float32Array(count * 3);
      for (let i = 0; i < count; i++) {
        nx.fromBufferAttribute(n, i).applyMatrix3(nm).normalize();
        ln[i * 3] = nx.x; ln[i * 3 + 1] = nx.y; ln[i * 3 + 2] = nx.z;
      }
    }
    const pos = this.pos, col = this.col;
    const glow = !!opts.glow;
    const g0 = opts.gradY ? opts.gradY[0] : 0, g1 = opts.gradY ? opts.gradY[1] : 1;
    for (let i = 0; i < count; i += 3) {
      a.set(wp[i * 3], wp[i * 3 + 1], wp[i * 3 + 2]);
      b.set(wp[i * 3 + 3], wp[i * 3 + 4], wp[i * 3 + 5]);
      c.set(wp[i * 3 + 6], wp[i * 3 + 7], wp[i * 3 + 8]);
      ab.subVectors(b, a); ac.subVectors(c, a); fn.crossVectors(ab, ac).normalize();
      let nxF = fn.x, nyF = fn.y, nzF = fn.z;
      if (ln) {
        nxF = (ln[i * 3] + ln[i * 3 + 3] + ln[i * 3 + 6]) / 3;
        nyF = (ln[i * 3 + 1] + ln[i * 3 + 4] + ln[i * 3 + 7]) / 3;
        nzF = (ln[i * 3 + 2] + ln[i * 3 + 5] + ln[i * 3 + 8]) / 3;
        const l = Math.sqrt(nxF * nxF + nyF * nyF + nzF * nzF) || 1;
        nxF /= l; nyF /= l; nzF /= l;
      }
      let cr = base.r, cg = base.g, cb = base.b;
      if (mixCol) {
        const cy = (lp[i * 3 + 1] + lp[i * 3 + 4] + lp[i * 3 + 7]) / 3;
        let k = (cy - g0) / (g1 - g0);
        k = k < 0 ? 0 : k > 1 ? 1 : k;
        k = k * k * (3 - 2 * k);
        cr += (mixCol.r - cr) * k; cg += (mixCol.g - cg) * k; cb += (mixCol.b - cb) * k;
      }
      let tf = 1;
      if (opts.tint) {
        const h = hash3(a.x * 12.9898 + b.z * 78.233 + c.y * 37.719, nyF * 51.13, (a.z + c.x) * 21.7);
        tf = 1 + (h - 0.5) * 2 * opts.tint;
      }
      let lr, lg, lb;
      if (glow) {
        const ndl = Math.max(-0.6, nxF * SUN.x + nyF * SUN.y + nzF * SUN.z);
        const k = (0.82 + 0.34 * ndl) * tf;
        lr = k; lg = k; lb = k;
      } else {
        const sky = nyF * 0.5 + 0.5;
        const ndl = Math.max(0, nxF * SUN.x + nyF * SUN.y + nzF * SUN.z);
        const bounce = Math.max(0, -nyF);
        lr = (AMB + SKY_BOT[0] + (SKY_TOP[0] - SKY_BOT[0]) * sky + SUN_L[0] * ndl * SUN_K + BOUNCE[0] * bounce * BOUNCE_K) * tf;
        lg = (AMB + SKY_BOT[1] + (SKY_TOP[1] - SKY_BOT[1]) * sky + SUN_L[1] * ndl * SUN_K + BOUNCE[1] * bounce * BOUNCE_K) * tf;
        lb = (AMB + SKY_BOT[2] + (SKY_TOP[2] - SKY_BOT[2]) * sky + SUN_L[2] * ndl * SUN_K + BOUNCE[2] * bounce * BOUNCE_K) * tf;
      }
      const r0 = clamp01(cr * lr), gg = clamp01(cg * lg), b0 = clamp01(cb * lb);
      pos.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
      col.push(r0, gg, b0, r0, gg, b0, r0, gg, b0);
      this.tris++;
    }
  };
  Baker.prototype.addAt = function (geo, x, y, z, ry, color, opts) {
    this.add(geo, K.matrix(x, y, z, 0, ry || 0, 0), color, opts);
  };
  Baker.prototype.mesh = function (mat) {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute("color", new THREE.Float32BufferAttribute(this.col, 3));
    g.computeBoundingSphere();
    const m = new THREE.Mesh(g, mat || K.bakedMat());
    m.frustumCulled = false;
    return m;
  };

  K.bakedMat = function () {
    return new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  };
  K.glowMat = function () {
    return new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, transparent: true, opacity: 0.92 });
  };

  /* ---------------------------------------------------------------- rings */
  /* Irregular organic outline radius: gentle 3- and 5-lobe wobble. */
  K.outlineR = function (R, a, phase, amp) {
    amp = amp == null ? 0.07 : amp;
    return R * (1 + amp * (0.62 * Math.sin(3 * a + phase) + 0.38 * Math.sin(5 * a + phase * 1.7)));
  };

  /* Organic ring: outline shape scaled by k, optionally twisted/jittered. */
  K.organicRing = function (R, k, y, phase, amp, n, twist, jitter, rand) {
    const pts = [], tw = twist || 0;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      let rr = K.outlineR(R, a + tw, phase, amp) * k;
      if (jitter) rr *= 1 + (rand() - 0.5) * 2 * jitter;
      pts.push([Math.cos(a + tw) * rr, y + (jitter ? (rand() - 0.5) * 0.22 : 0), Math.sin(a + tw) * rr]);
    }
    return pts;
  };

  /* Superellipse ring in XZ. power 2 = circle, higher = squarer. */
  K.sqRing = function (rx, rz, y, n, power, cx, cz, twist) {
    const pts = [], p = power || 3, e = 2 / p;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + (twist || 0);
      const c = Math.cos(a), s = Math.sin(a);
      pts.push([
        (cx || 0) + Math.sign(c) * Math.pow(Math.abs(c), e) * rx,
        y,
        (cz || 0) + Math.sign(s) * Math.pow(Math.abs(s), e) * rz
      ]);
    }
    return pts;
  };

  /* Star-shaped fluted ring (alternating radius) for carved columns. */
  K.fluteRing = function (r, y, n, depth) {
    const pts = [];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const rr = r * ((i % 2 === 0) ? 1 : 1 - (depth || 0.14));
      pts.push([Math.cos(a) * rr, y, Math.sin(a) * rr]);
    }
    return pts;
  };

  /* ---------------------------------------------------------------- loft */
  /* Rings must be ordered bottom -> top and wound (cos a, y, sin a). */
  K.loft = function (rings, opts) {
    opts = opts || {};
    const n = rings[0].length, m = rings.length;
    const pos = [], idx = [];
    for (let r = 0; r < m; r++) for (let i = 0; i < n; i++) pos.push(rings[r][i][0], rings[r][i][1], rings[r][i][2]);
    const flip = !!opts.flip;
    for (let r = 0; r < m - 1; r++) {
      for (let i = 0; i < n; i++) {
        const i2 = (i + 1) % n;
        const a = r * n + i, b = r * n + i2, c = (r + 1) * n + i, d = (r + 1) * n + i2;
        if (flip) idx.push(a, b, c, b, d, c);
        else idx.push(a, c, b, b, c, d);
      }
    }
    if (opts.capTop) {
      const top = rings[m - 1];
      let cx = 0, cy = 0, cz = 0;
      for (let i = 0; i < n; i++) { cx += top[i][0]; cy += top[i][1]; cz += top[i][2]; }
      cx /= n; cy /= n; cz /= n;
      const ci = pos.length / 3;
      pos.push(cx, cy, cz);
      for (let i = 0; i < n; i++) {
        const i2 = (i + 1) % n;
        if (flip) idx.push(ci, (m - 1) * n + i, (m - 1) * n + i2);
        else idx.push(ci, (m - 1) * n + i2, (m - 1) * n + i);
      }
    }
    if (opts.capBottom) {
      const bot = rings[0];
      let cx = 0, cy = 0, cz = 0;
      for (let i = 0; i < n; i++) { cx += bot[i][0]; cy += bot[i][1]; cz += bot[i][2]; }
      cx /= n; cy /= n; cz /= n;
      const ci = pos.length / 3;
      pos.push(cx, cy, cz);
      for (let i = 0; i < n; i++) {
        const i2 = (i + 1) % n;
        if (flip) idx.push(ci, (0) * n + i2, i);
        else idx.push(ci, i, i2);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  };

  /* ---------------------------------------------------------------- tube */
  K.tube = function (pts, radii, sides) {
    sides = sides || 6;
    const rings = [];
    let prevN = null;
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i];
      const t = new THREE.Vector3();
      if (i === 0) t.subVectors(pts[1], pts[0]);
      else if (i === pts.length - 1) t.subVectors(pts[i], pts[i - 1]);
      else t.subVectors(pts[i + 1], pts[i - 1]);
      t.normalize();
      let nrm;
      if (!prevN) {
        nrm = new THREE.Vector3(1, 0, 0);
        if (Math.abs(t.x) > 0.85) nrm.set(0, 0, 1);
        nrm.crossVectors(t, nrm).normalize();
      } else {
        nrm = prevN.clone().sub(t.clone().multiplyScalar(prevN.dot(t))).normalize();
      }
      prevN = nrm;
      const bin = new THREE.Vector3().crossVectors(t, nrm).normalize();
      const rad = Array.isArray(radii) ? radii[i] : radii;
      const ring = [];
      for (let k = 0; k < sides; k++) {
        const a = (k / sides) * Math.PI * 2;
        ring.push([
          p.x + (nrm.x * Math.cos(a) + bin.x * Math.sin(a)) * rad,
          p.y + (nrm.y * Math.cos(a) + bin.y * Math.sin(a)) * rad,
          p.z + (nrm.z * Math.cos(a) + bin.z * Math.sin(a)) * rad
        ]);
      }
      rings.push(ring);
    }
    return K.loft(rings, { capBottom: true, capTop: true, flip: true });
  };

  /* ---------------------------------------------------------------- blobs */
  /* Faceted irregular polyhedron (foliage, boulders, crystals). */
  K.blobGeo = function (radius, detail, jitter, seed, sy) {
    const g = new THREE.IcosahedronGeometry(radius, detail || 0);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const h = hash3(Math.round(x * 997) * 0.31 + (seed || 0), Math.round(y * 991) * 0.29, Math.round(z * 983) * 0.27);
      const k = 1 + (h - 0.5) * 2 * (jitter == null ? 0.16 : jitter);
      p.setXYZ(i, x * k, y * k * (sy || 1), z * k);
    }
    g.computeVertexNormals();
    return g;
  };

  /* Smooth lumpy sphere for clouds and soft foliage. */
  K.puffGeo = function (seed, jitter, wSeg, hSeg) {
    const g = new THREE.SphereGeometry(1, wSeg || 9, hSeg || 7);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const h = hash3(Math.round(x * 1000) * 0.37 + (seed || 0) * 1.7, Math.round(y * 1000) * 0.41, Math.round(z * 1000) * 0.43);
      const k = 1 + (h - 0.5) * 2 * (jitter == null ? 0.14 : jitter);
      p.setXYZ(i, x * k, y * k, z * k);
    }
    g.computeVertexNormals();
    return g;
  };

  /* Rounded box via extruded rounded rectangle. Centred on origin. */
  K.rbox = function (w, h, d, r, seg) {
    const rr = Math.min(r == null ? 0.12 : r, w * 0.45, h * 0.45);
    const x = -w / 2, y = -h / 2;
    const s = new THREE.Shape();
    s.moveTo(x + rr, y);
    s.lineTo(x + w - rr, y); s.quadraticCurveTo(x + w, y, x + w, y + rr);
    s.lineTo(x + w, y + h - rr); s.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
    s.lineTo(x + rr, y + h); s.quadraticCurveTo(x, y + h, x, y + h - rr);
    s.lineTo(x, y + rr); s.quadraticCurveTo(x, y, x + rr, y);
    const g = new THREE.ExtrudeGeometry(s, {
      depth: d, bevelEnabled: true, bevelThickness: Math.min(rr * 0.5, d * 0.2), bevelSize: Math.min(rr * 0.5, w * 0.1),
      bevelSegments: 1, curveSegments: seg || 3
    });
    g.translate(0, 0, -d / 2);
    return g;
  };

  /* Faceted crystal: base at y=0, grows to y=len. Returns lofted geometry. */
  K.crystalGeo = function (len, rad, sides, lean) {
    const n = sides || 5;
    const rings = [
      K.sqRing(rad * 0.55, rad * 0.55, 0, n, 2),
      K.sqRing(rad * 1.0, rad * 0.95, len * 0.24, n, 2),
      K.sqRing(rad * 0.86, rad * 0.84, len * 0.64, n, 2),
      K.sqRing(rad * 0.36, rad * 0.36, len * 0.9, n, 2)
    ];
    const g = K.loft(rings, { capBottom: true, capTop: true });
    if (lean) g.translate(0, 0, 0);
    return g;
  };
  K.crystalAt = function (len, rad, sides, lx, lz, tilt) {
    const g = K.crystalGeo(len, rad, sides);
    const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(tilt || 0, 0, lx || 0));
    const tip = new THREE.Vector3(0, len * 0.5, 0).applyMatrix4(m);
    g.translate(-tip.x, -tip.y, -tip.z);
    g.applyMatrix4(m);
    g.translate(lx || 0,0,0);
    return g;
  };

  window.LEVELKIT = K;
})();
