/* Skyward Ascent — the spire: sky, sculpted islands, moving platforms, shards, beacon.
   World geometry is merged into a single vertex-coloured, baked-lit mesh (see level-kit.js),
   with a few dynamic layers (clouds, banners, birds, shards, beacon, platforms). */
(function () {
  "use strict";
  const THREE = window.THREE;
  const K = window.LEVELKIT;
  const FX = window.FX;
  const LEVEL = {};

  const START_Y = 0;
  const STEP_Y = 3.9;
  const SPIRAL = 21;
  const RADIUS = 14;
  const BEACON_Y = START_Y + SPIRAL * STEP_Y + STEP_Y;
  const SHARD_IDS = [2, 4, 7, 9, 12, 14, 17, 21];
  const TAU = Math.PI * 2;

  const C = {
    grass: [0x579340, 0x619e48, 0x4f883b, 0x6ba84d],
    grassPatches: [0x4c8a39, 0x5f9e48, 0x6cab53, 0x77b75c, 0x437f36, 0x549243],
    dirtPath: 0x9c7c56, dirtPathDark: 0x7c6042,
    bush: 0x3e7c38, fern: 0x4f9a44, mushroom: 0xd9583f, capCream: 0xefe0c4,
    grassLip: 0x488338, dirt: 0x7e5b3c, dirtDark: 0x5f4431,
    rock1: 0x8c7b67, rock2: 0x74665a, rock3: 0x5d534d, rock4: 0x9d8d76,
    stone: 0xa9afb5, stoneLight: 0xc0c6cc, stoneDark: 0x7b838c, stoneMoss: 0x7f9d72,
    bark: 0x6f5037, barkDark: 0x523a29,
    leaf: [0x4f9247, 0x5ea653, 0x6db65c, 0x418141], leafBright: 0x98d06b,
    crystal: 0x63e2ff, crystalHot: 0xcdfbff, rune: 0x7fe9ff,
    gold: 0xe2b65c, cloth: 0xff8a3c, clothDeep: 0xdd5d2c, clothCream: 0xf1e3c8,
    wood: 0x8c6946, woodDark: 0x64462e, rope: 0xb59468
  };

  LEVEL.build = function (scene) {
    const out = { group: new THREE.Group(), islands: [], platforms: [], shards: [], beacon: null, time: 0 };
    out.group.name = "spire";
    scene.add(out.group);
    const rand = K.rng(0x5eed1a3);

    /* dynamic crystal materials (declared before the island loop uses makeShard) */
    const crystalMatDark = new THREE.MeshBasicMaterial({ color: 0x3f5c6c, toneMapped: false });
    const crystalMatLit = new THREE.MeshBasicMaterial({ color: 0xb9fbff, toneMapped: false });
    const crystalMatCore = new THREE.MeshBasicMaterial({ color: 0x6fa3b4, toneMapped: false });
    const crystalMatCoreLit = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
    const shardMat = new THREE.MeshBasicMaterial({ color: 0x74e4ff, toneMapped: false });
    const shardMatHot = new THREE.MeshBasicMaterial({ color: 0xe4feff, toneMapped: false });
    const hoverTex = FX.glowTexture("rgba(150,245,255,0.9)", "rgba(50,170,255,0)");
    const runeBitMat = new THREE.MeshBasicMaterial({ color: 0xb6f9ff, toneMapped: false });

    /* ---------------------------------------------------------------- sky */
    const skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: {
        cTop: { value: new THREE.Color(0x18489f) },
        cMid: { value: new THREE.Color(0x4f96e2) },
        cHorizon: { value: new THREE.Color(0xffd9a4) },
        cBottom: { value: new THREE.Color(0xa8c9e4) },
        sunDir: { value: new THREE.Vector3(0.55, 0.43, 0.72).normalize() }
      },
      vertexShader: "varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }",
      fragmentShader: [
        "uniform vec3 cTop; uniform vec3 cMid; uniform vec3 cHorizon; uniform vec3 cBottom; uniform vec3 sunDir; varying vec3 vP;",
        "void main(){",
        "  vec3 n = normalize(vP);",
        "  vec3 c = mix(cHorizon, cMid, smoothstep(0.0, 0.34, n.y));",
        "  c = mix(c, cTop, smoothstep(0.3, 0.95, n.y));",
        "  c = mix(cBottom, c, smoothstep(-0.46, 0.0, n.y));",
        "  float sd = max(0.0, dot(n, sunDir));",
        "  c += vec3(0.34, 0.2, 0.09) * pow(sd, 26.0);",
        "  c += vec3(0.13, 0.085, 0.045) * pow(sd, 6.0);",
        "  float band = sin(n.y * 26.0 + n.x * 3.0) * 0.5 + 0.5;",
        "  c += vec3(0.03, 0.02, 0.01) * band * smoothstep(0.02, 0.3, n.y) * (1.0 - smoothstep(0.35, 0.7, n.y));",
        "  gl_FragColor = vec4(pow(clamp(c, 0.0, 1.0), vec3(0.4545)), 1.0);",
        "}"
      ].join("\n")
    });
    const sky = new THREE.Mesh(new THREE.SphereGeometry(520, 32, 18), skyMat);
    sky.frustumCulled = false;
    scene.add(sky);

    scene.fog = new THREE.Fog(0xdbe8f4, 72, 290);

    const sunDir = K.SUN_DIR;
    const sunTex = FX.glowTexture("rgba(255,250,232,1)", "rgba(255,196,110,0)");
    const sunHalo = new THREE.Sprite(new THREE.SpriteMaterial({
      map: sunTex, color: 0xffe6b8, transparent: true, opacity: 0.34, depthWrite: false, fog: false, blending: THREE.AdditiveBlending
    }));
    sunHalo.position.copy(sunDir).multiplyScalar(440);
    sunHalo.scale.set(240, 240, 1);
    scene.add(sunHalo);
    const sun = new THREE.Sprite(new THREE.SpriteMaterial({
      map: sunTex, color: 0xfff8e4, transparent: true, opacity: 0.95, depthWrite: false, fog: false, blending: THREE.AdditiveBlending
    }));
    sun.position.copy(sunDir).multiplyScalar(430);
    sun.scale.set(58, 58, 1);
    scene.add(sun);

    const hemi = new THREE.HemisphereLight(0xd4ecff, 0x6d875f, 0.95);
    scene.add(hemi);
    scene.add(new THREE.AmbientLight(0xb9d2e6, 0.26));
    const key = new THREE.DirectionalLight(0xfff0d8, 1.4);
    key.position.copy(sunDir).multiplyScalar(120);
    key.target.position.set(0, 40, 0);
    scene.add(key);
    scene.add(key.target);
    const rim = new THREE.DirectionalLight(0x8fd0ff, 0.4);
    rim.position.set(-60, 36, -80);
    scene.add(rim);

    /* ------------------------------------------------------- baked world */
    const B = new K.Baker();       /* opaque static world */
    const CB = new K.Baker();      /* near clouds (sways) */
    const FB = new K.Baker();      /* far cloud banks + far islands (sway the other way) */

    /* ------------------------------------------------------- island rock */
    const ISL_N = 18;
    function makeIslandMesh(R, opts) {
      opts = opts || {};
      const phase = rand() * TAU;
      const amp = opts.amp == null ? 0.078 : opts.amp;
      const n = ISL_N;
      const mat = K.matrix(opts.x || 0, opts.y || 0, opts.z || 0, 0, opts.rot || 0, 0);
      /* The grass top is a shallow dome of several bands (edge, mid, crown) plus flat
         turf patches, so it reads as a living island, not one flat green disc. */
      const rEdge = K.organicRing(R, 1.0, 0.0, phase, amp, n, 0, 0, rand);
      const rMid = K.organicRing(R, 0.84, 0.014, phase, amp, n, 0, 0, rand);
      const rBand = K.organicRing(R, 0.62, 0.01, phase, amp, n, 0, 0, rand);
      const rIn = K.organicRing(R, 0.36, 0.006, phase, amp, n, 0, 0, rand);
      B.add(K.loft([rEdge, rMid], {}), mat, C.grass[2], { tint: 0.12 });
      B.add(K.loft([rMid, rBand], {}), mat, C.grass[opts.grass % C.grass.length], { tint: 0.12 });
      B.add(K.loft([rBand, rIn], { capTop: true }), mat, C.grass[3], { tint: 0.12 });

      /* irregular turf patches in several greens (and a few worn dirt spots) */
      const patchN = Math.max(5, Math.round(R * 1.15));
      for (let i = 0; i < patchN; i++) {
        const a = rand() * TAU, rr = R * Math.sqrt(rand()) * 0.78;
        const s = (0.55 + rand() * 0.95) * Math.min(1.35, 0.5 + R * 0.09);
        const g = K.blobGeo(1, 0, 0.22, i * 3.7 + phase, 1);
        const col = C.grassPatches[Math.floor(rand() * C.grassPatches.length)];
        B.add(g, K.matrix((opts.x || 0) + Math.cos(a) * rr, (opts.y || 0) + 0.011, (opts.z || 0) + Math.sin(a) * rr, 0, rand() * TAU, 0, s, 0.016, s * (0.55 + rand() * 0.4)), col, { tint: 0.07 });
        /* a few small worn earth spots so the turf is not all green */
        if (i % 7 === 3) {
          const da = rand() * TAU, dr = R * (0.25 + rand() * 0.5), ds = 0.26 + rand() * 0.22;
          B.add(K.blobGeo(1, 0, 0.24, i * 5.3 + phase, 1), K.matrix((opts.x || 0) + Math.cos(da) * dr, (opts.y || 0) + 0.018, (opts.z || 0) + Math.sin(da) * dr, 0, rand() * TAU, 0, ds, 0.014, ds * 0.72), i % 2 ? C.dirtPath : C.dirtPathDark, { tint: 0.07 });
        }
      }

      const depth = opts.depth || (5.4 + R * 0.8);
      function L(k, y, tw, jit) { return K.organicRing(R, k, y, phase, amp, n, tw || 0, jit || 0, rand); }
      /* overhanging grass lip + worn soil band under it */
      const lip0 = L(1.05, -0.2, 0.3, 0.045);
      const lip1 = L(1.025, -0.46, 0.5, 0.06);
      const seq = [
        { r: L(0.08, -depth, rand() * 2, 0.34), c: C.rock3, t: 0.13, capB: true },
        { r: L(0.38, -depth * 0.74, rand() * 2, 0.26), c: C.rock2, t: 0.12, c2: C.rock1 },
        { r: L(0.62, -depth * 0.5, rand() * 2, 0.2), c: C.rock1, t: 0.12, c2: C.rock4 },
        { r: L(0.82, -depth * 0.3, rand() * 2, 0.14), c: C.rock4, t: 0.11, c2: C.rock2 },
        { r: L(0.94, -1.62, rand() * 2, 0.085), c: C.rock1, t: 0.1, c2: C.rock2 },
        { r: L(0.995, -0.72, rand() * 2, 0.05), c: C.dirtDark, t: 0.08, c2: C.rock3 }
      ];
      for (let i = 0; i < seq.length; i++) {
        const next = seq[i + 1] ? seq[i + 1].r : lip1;
        const g = K.loft([seq[i].r, next], { capBottom: !!seq[i].capB });
        /* alternate strata so the cliff reads as layered rock */
        B.add(g, mat, (i % 2 === 0 ? seq[i].c2 : seq[i].c) || seq[i].c, { tint: seq[i].t });
      }
      B.add(K.loft([lip1, lip0], {}), mat, C.dirtDark, { tint: 0.09 });
      B.add(K.loft([lip0, rEdge], {}), mat, C.grassLip, { tint: 0.09 });
      /* hanging stalactite rocks under the island */
      const hn = 2 + Math.floor(rand() * 3);
      for (let i = 0; i < hn; i++) {
        const a = rand() * TAU, rr = R * (0.15 + rand() * 0.45);
        const h = 1.4 + rand() * 2.2, w = 0.5 + rand() * 0.7;
        const g = K.loft([
          K.sqRing(w * 0.1, w * 0.1, 0, 5, 2),
          K.sqRing(w * 0.75, w * 0.75, h * 0.45, 5, 2),
          K.sqRing(w, w, h, 5, 2)
        ], { capBottom: true, capTop: true });
        g.applyMatrix4(K.matrix((opts.x || 0) + Math.cos(a) * rr, (opts.y || 0) - depth * 0.42 - h * 0.55, (opts.z || 0) + Math.sin(a) * rr, 0.12 * Math.sin(a * 3), 0, 0.12 * Math.cos(a * 2)));
        B.add(g, K.ID, i % 2 ? C.rock3 : C.rock2, { tint: 0.12 });
      }
    }

    /* --------------------------------------------------------- decor kit */
    const LEAN = new THREE.Vector3();
    function addBoulder(x, y, z, s, tone) {
      const g = K.blobGeo(1, 0, 0.2, x * 7.3 + z * 3.1, 0.8);
      B.add(g, K.matrix(x, y + s * 0.42, z, rand() * 0.5, rand() * TAU, rand() * 0.5, s, s * (0.72 + rand() * 0.3), s), tone || (rand() < 0.5 ? C.rock1 : C.stoneDark), { tint: 0.1 });
    }

    function addTuft(x, y, z, s, col) {
      const blades = 3 + Math.floor(rand() * 3);
      for (let i = 0; i < blades; i++) {
        const a = rand() * TAU, lean = (rand() - 0.5) * 0.9, h = (0.32 + rand() * 0.34) * s, w = 0.075 * s;
        const bx = x + Math.cos(a) * 0.1 * s, bz = z + Math.sin(a) * 0.1 * s;
        const g = new THREE.BufferGeometry();
        const px = Math.cos(a), pz = Math.sin(a);
        const tx = bx + -pz * w + px * lean * 0.35, tz = bz + px * w + pz * lean * 0.35;
        const tx2 = bx + pz * w + px * lean * 0.35, tz2 = bz + -px * w + pz * lean * 0.35;
        const tipX = bx + lean * 0.35, tipZ = bz + lean * 0.18;
        g.setAttribute("position", new THREE.Float32BufferAttribute([
          bx - pz * w, y, bz + px * w,
          bx + pz * w, y, bz - px * w,
          tipX, y + h, tipZ
        ], 3));
        g.computeVertexNormals();
        B.add(g, K.ID, col || (rand() < 0.5 ? C.grass[2] : C.leafBright), { tint: 0.14 });
      }
    }

    function addFlower(x, y, z, col) {
      const h = 0.19 + rand() * 0.13;
      const sx = (rand() - 0.5) * 0.07, sz = (rand() - 0.5) * 0.07;
      B.add(K.tube([new THREE.Vector3(x, y, z), new THREE.Vector3(x + sx * 0.5, y + h * 0.55, z + sz * 0.5), new THREE.Vector3(x + sx, y + h, z + sz)], [0.017, 0.013, 0.01], 4), K.ID, C.grassLip, { tint: 0.05 });
      const petals = 5;
      for (let i = 0; i < petals; i++) {
        const a = (i / petals) * TAU + x * 1.7;
        B.add(K.blobGeo(1, 0, 0.16, x * 5.1 + i, 0.62), K.matrix(x + sx + Math.cos(a) * 0.056, y + h + 0.015, z + sz + Math.sin(a) * 0.056, 0, a, 0.3, 0.062, 0.03, 0.062), col, { glow: true, iso: 0.86 });
      }
      B.add(K.blobGeo(1, 0, 0.1, x + 3.3), K.matrix(x + sx, y + h + 0.045, z + sz, 0, 0, 0, 0.04, 0.03, 0.04), 0xffd05a, { glow: true, iso: 1.0 });
    }

    /* leafy bush: clump of faceted foliage at ground level */
    function addBush(x, y, z, s) {
      const n = 3 + Math.floor(rand() * 2);
      for (let i = 0; i < n; i++) {
        const a = rand() * TAU, rr = i === 0 ? 0 : (0.34 + rand() * 0.22) * s;
        const bx = x + Math.cos(a) * rr, bz = z + Math.sin(a) * rr;
        const by = y + 0.24 * s + (i ? rand() * 0.1 * s : 0.1 * s);
        B.add(K.blobGeo(1, 0, 0.2, x * 3.3 + i * 4.7, 0.86), K.matrix(bx, by, bz, rand() * 0.3, rand() * TAU, rand() * 0.3, 0.42 * s * (0.8 + rand() * 0.4), 0.33 * s, 0.42 * s), i % 2 ? C.leaf[2] : C.bush, { tint: 0.12, mix: C.leafBright, gradY: [by - 0.3 * s, by + 0.28 * s] });
      }
    }

    /* fern: arching fronds radiating from one root */
    function addFern(x, y, z, s) {
      const n = 5 + Math.floor(rand() * 3);
      for (let i = 0; i < n; i++) {
        const a = (i / n) * TAU + rand() * 0.45;
        const len = (0.45 + rand() * 0.3) * s;
        const pts = [
          new THREE.Vector3(x, y + 0.02, z),
          new THREE.Vector3(x + Math.cos(a) * len * 0.5, y + (0.22 + rand() * 0.08) * s, z + Math.sin(a) * len * 0.5),
          new THREE.Vector3(x + Math.cos(a) * len, y + 0.07 * s, z + Math.sin(a) * len)
        ];
        B.add(K.tube(pts, [0.03 * s, 0.055 * s, 0.008 * s], 4), K.ID, i % 2 ? C.fern : C.leaf[3], { smooth: true, tint: 0.1 });
      }
    }

    /* mushroom: pale stem and a domed cap */
    function addMushroom(x, y, z, s) {
      const m = K.matrix(x, y, z, (rand() - 0.5) * 0.2, rand() * TAU, (rand() - 0.5) * 0.2);
      B.add(K.loft([K.sqRing(0.04 * s, 0.04 * s, 0, 6, 2), K.sqRing(0.028 * s, 0.028 * s, 0.15 * s, 6, 2)], { capTop: true }), m, C.capCream, { tint: 0.05 });
      B.add(K.loft([
        K.sqRing(0.11 * s, 0.11 * s, 0.13 * s, 8, 2), K.sqRing(0.135 * s, 0.135 * s, 0.17 * s, 8, 2),
        K.sqRing(0.1 * s, 0.1 * s, 0.215 * s, 8, 2), K.sqRing(0.012, 0.012, 0.24 * s, 8, 2)
      ], { capTop: true }), m, C.mushroom, { tint: 0.06 });
    }

    /* wooden crate with plank bands */
    function addCrate(x, y, z, s, ry) {
      const m = K.matrix(x, y + 0.3 * s, z, 0, ry || 0, 0);
      B.add(K.rbox(0.62 * s, 0.6 * s, 0.62 * s, 0.06 * s), m, C.wood, { tint: 0.07 });
      B.add(K.rbox(0.66 * s, 0.09 * s, 0.66 * s, 0.03 * s), K.matrix(x, y + 0.52 * s, z, 0, ry || 0, 0), C.woodDark, { tint: 0.05 });
      B.add(K.rbox(0.66 * s, 0.09 * s, 0.66 * s, 0.03 * s), K.matrix(x, y + 0.1 * s, z, 0, ry || 0, 0), C.woodDark, { tint: 0.05 });
      B.add(K.rbox(0.1 * s, 0.62 * s, 0.66 * s, 0.02 * s), K.matrix(x, y + 0.3 * s, z, 0, ry || 0, 0), C.woodDark, { tint: 0.04 });
    }

    /* wooden signpost pointing along the trail */
    function addSignpost(x, y, z, ry) {
      B.add(K.tube([new THREE.Vector3(x, y, z), new THREE.Vector3(x, y + 1.25, z)], [0.075, 0.06], 6), K.ID, C.woodDark, { smooth: true, tint: 0.06 });
      B.add(K.rbox(0.16, 0.16, 0.16, 0.04), K.matrix(x, y + 1.3, z, 0, ry, 0), C.wood, { tint: 0.05 });
      B.add(K.rbox(1.02, 0.24, 0.07, 0.035), K.matrix(x + Math.cos(ry) * 0.28, y + 1.06, z - Math.sin(ry) * 0.28, 0, ry, 0), C.wood, { tint: 0.07 });
      B.add(K.rbox(0.32, 0.24, 0.075, 0.01), K.matrix(x + Math.cos(ry) * 0.78, y + 1.06, z - Math.sin(ry) * 0.78, 0, ry, 0.8), C.wood, { tint: 0.07 });
      B.add(K.rbox(0.68, 0.17, 0.085, 0.03), K.matrix(x + Math.cos(ry) * 0.14, y + 0.78, z - Math.sin(ry) * 0.14, 0, ry + 0.1, 0), C.wood, { tint: 0.06 });
      B.add(K.rbox(0.34, 0.05, 0.09, 0.01), K.matrix(x + Math.cos(ry) * 0.26, y + 1.1, z - Math.sin(ry) * 0.26, 0, ry, 0), C.gold, { glow: true, iso: 0.8 });
    }

    /* low post-and-rail fence along an arc of an island rim */
    function addFence(cx, cy, cz, R, a0, a1, count) {
      const posts = [];
      for (let i = 0; i < count; i++) {
        const a = a0 + (a1 - a0) * (i / (count - 1));
        const px = cx + Math.cos(a) * R, pz = cz + Math.sin(a) * R;
        const ph = 0.52 + (i % 2 ? 0.05 : 0);
        B.add(K.tube([new THREE.Vector3(px, cy - 0.08, pz), new THREE.Vector3(px + (rand() - 0.5) * 0.05, cy + ph, pz + (rand() - 0.5) * 0.05)], [0.075, 0.055], 5), K.ID, C.woodDark, { smooth: true, tint: 0.06 });
        B.add(K.loft([K.sqRing(0.085, 0.085, cy + ph, 5, 2), K.sqRing(0.01, 0.01, cy + ph + 0.1, 5, 2)], { capTop: true }), K.T(px, 0, pz), C.wood, { tint: 0.05 });
        posts.push({ x: px, z: pz });
      }
      for (let i = 0; i < posts.length - 1; i++) {
        const a = posts[i], b = posts[i + 1];
        for (const h of [0.2, 0.4]) {
          B.add(K.tube([new THREE.Vector3(a.x, cy + h, a.z), new THREE.Vector3((a.x + b.x) / 2, cy + h - 0.03, (a.z + b.z) / 2), new THREE.Vector3(b.x, cy + h, b.z)], [0.038, 0.036, 0.038], 4), K.ID, C.wood, { smooth: true, tint: 0.07 });
        }
      }
    }

    /* worn dirt trail: overlapping flat ovals plus scattered pebbles */
    function addTrail(cx, cy, cz, ang, from, to, w) {
      const dx = Math.cos(ang), dz = Math.sin(ang), px = -dz, pz = dx;
      for (let d = from; d <= to; d += 0.55) {
        const off = (rand() - 0.5) * 0.32;
        const ox = cx + dx * d + px * off, oz = cz + dz * d + pz * off;
        const s = w * (0.5 + rand() * 0.16);
        B.add(K.blobGeo(1, 0, 0.2, d * 3.1 + cx, 1), K.matrix(ox, cy + 0.016, oz, 0, rand() * TAU, 0, s, 0.016, s * (0.62 + rand() * 0.2)), d % 2.2 < 1.1 ? C.dirtPath : C.dirtPathDark, { tint: 0.06 });
        if (rand() < 0.5) {
          const pd = d + (rand() - 0.5) * 0.4, po = (rand() < 0.5 ? -1 : 1) * (w * 0.55 + rand() * 0.25);
          const gx = cx + dx * pd + px * po, gz = cz + dz * pd + pz * po;
          B.add(K.blobGeo(1, 0, 0.24, gx * 3.7, 0.6), K.matrix(gx, cy + 0.035, gz, 0, rand() * TAU, 0, 0.09 + rand() * 0.07, 0.06, 0.09 + rand() * 0.06), rand() < 0.5 ? C.stone : C.stoneLight, { tint: 0.08 });
        }
      }
    }

    function scatterSmall(cx, cy, cz, R, tufts, flowers) {
      for (let i = 0; i < tufts; i++) {
        const a = rand() * TAU, rr = R * (0.28 + rand() * 0.64);
        addTuft(cx + Math.cos(a) * rr, cy, cz + Math.sin(a) * rr, 0.8 + rand() * 0.7);
      }
      for (let i = 0; i < flowers; i++) {
        const a = rand() * TAU, rr = R * (0.28 + rand() * 0.64);
        addFlower(cx + Math.cos(a) * rr, cy, cz + Math.sin(a) * rr, [0xffe9b4, 0xffc0d6, 0xffd57a, 0xb6dcff, 0xffa583, 0xf4f0e2][Math.floor(rand() * 6)]);
      }
      /* low leafy life mixed in with the grass */
      const bushes = Math.max(1, Math.round(R * 0.22));
      for (let i = 0; i < bushes; i++) {
        const a = rand() * TAU, rr = R * (0.55 + rand() * 0.3);
        addBush(cx + Math.cos(a) * rr, cy, cz + Math.sin(a) * rr, 0.65 + rand() * 0.45);
      }
      const ferns = Math.max(1, Math.round(R * 0.25));
      for (let i = 0; i < ferns; i++) {
        const a = rand() * TAU, rr = R * (0.42 + rand() * 0.42);
        addFern(cx + Math.cos(a) * rr, cy, cz + Math.sin(a) * rr, 0.7 + rand() * 0.4);
      }
      if (rand() < 0.7 * Math.min(1, R / 5)) {
        const a = rand() * TAU, rr = R * (0.5 + rand() * 0.3);
        const mx = cx + Math.cos(a) * rr, mz = cz + Math.sin(a) * rr;
        for (let i = 0; i < 2 + Math.floor(rand() * 2); i++) addMushroom(mx + (rand() - 0.5) * 0.5, cy, mz + (rand() - 0.5) * 0.5, 0.75 + rand() * 0.5);
      }
    }
    function addLamp(x, y, z, h) {
      B.add(K.tube([new THREE.Vector3(x, y, z), new THREE.Vector3(x, y + h, z)], [0.07, 0.05], 5), K.ID, C.woodDark, { smooth: true, tint: 0.05 });
      B.add(K.rbox(0.72, 0.08, 0.08, 0.03), K.matrix(x, y + h - 0.02, z, 0, rand() * TAU, 0), C.woodDark, { tint: 0.05 });
      const a = rand() * TAU, lx = x + Math.cos(a) * 0.3, lz = z + Math.sin(a) * 0.3;
      B.add(K.tube([new THREE.Vector3(lx, y + h - 0.02, lz), new THREE.Vector3(lx, y + h - 0.24, lz)], [0.016, 0.016], 4), K.ID, C.rope, { tint: 0.04 });
      B.add(K.blobGeo(1, 1, 0.06, x), K.matrix(lx, y + h - 0.38, lz, 0, 0, 0, 0.16, 0.22, 0.16), 0xffd27a, { glow: true, iso: 1.02 });
      B.add(K.loft([K.sqRing(0.14, 0.14, y + h - 0.26, 6, 2), K.sqRing(0.03, 0.03, y + h - 0.16, 6, 2)], { capTop: true }), K.T(lx, 0, lz), C.woodDark, { tint: 0.05 });
    }

    function addPole(x, y, z, h) {
      B.add(K.tube([new THREE.Vector3(x, y, z), new THREE.Vector3(x, y + h, z)], [0.085, 0.055], 5), K.ID, C.wood, { smooth: true, tint: 0.06 });
      B.add(K.loft([K.sqRing(0.16, 0.16, y + h, 6, 2), K.sqRing(0.02, 0.02, y + h + 0.22, 6, 2)], { capTop: true }), K.T(x, 0, z), C.gold, { tint: 0.05 });
      B.add(K.rbox(0.9, 0.07, 0.07, 0.025), K.matrix(x, y + h - 0.12, z, 0, rand() * TAU, 0), C.woodDark, { tint: 0.05 });
    }

    function addSteppingStones(cx, cy, cz, ang, from, to, step, R) {
      for (let d = from; d <= to; d += step) {
        const sx = cx + Math.cos(ang) * d + (rand() - 0.5) * 0.35, sz = cz + Math.sin(ang) * d + (rand() - 0.5) * 0.35;
        const r = 0.42 + rand() * 0.24;
        B.add(K.loft([K.sqRing(r * 0.92, r * 0.82, 0.0, 7, 2.3), K.sqRing(r, r * 0.9, 0.055, 7, 2.3)], { capTop: true }), K.matrix(sx, cy, sz, 0, rand() * TAU, 0), rand() < 0.5 ? C.stone : C.stoneLight, { tint: 0.06 });
      }
    }

    function scatterSmall(cx, cy, cz, R, tufts, flowers) {
      for (let i = 0; i < tufts; i++) {
        const a = rand() * TAU, rr = R * (0.28 + rand() * 0.64);
        addTuft(cx + Math.cos(a) * rr, cy, cz + Math.sin(a) * rr, 0.8 + rand() * 0.7);
      }
      for (let i = 0; i < flowers; i++) {
        const a = rand() * TAU, rr = R * (0.28 + rand() * 0.64);
        addFlower(cx + Math.cos(a) * rr, cy, cz + Math.sin(a) * rr, [0xffe9b4, 0xffc0d6, 0xffd57a, 0xb6dcff, 0xffa583, 0xf4f0e2][Math.floor(rand() * 6)]);
      }
      /* low leafy life mixed in with the grass */
      const bushes = Math.max(1, Math.round(R * 0.22));
      for (let i = 0; i < bushes; i++) {
        const a = rand() * TAU, rr = R * (0.55 + rand() * 0.3);
        addBush(cx + Math.cos(a) * rr, cy, cz + Math.sin(a) * rr, 0.65 + rand() * 0.45);
      }
      const ferns = Math.max(1, Math.round(R * 0.25));
      for (let i = 0; i < ferns; i++) {
        const a = rand() * TAU, rr = R * (0.42 + rand() * 0.42);
        addFern(cx + Math.cos(a) * rr, cy, cz + Math.sin(a) * rr, 0.7 + rand() * 0.4);
      }
      if (rand() < 0.7 * Math.min(1, R / 5)) {
        const a = rand() * TAU, rr = R * (0.5 + rand() * 0.3);
        const mx = cx + Math.cos(a) * rr, mz = cz + Math.sin(a) * rr;
        for (let i = 0; i < 2 + Math.floor(rand() * 2); i++) addMushroom(mx + (rand() - 0.5) * 0.5, cy, mz + (rand() - 0.5) * 0.5, 0.75 + rand() * 0.5);
      }
    }

    /* soft curved tree with layered faceted canopy */
    function addTree(x, y, z, h, tone, small) {
      const bend = (rand() - 0.5) * 0.9, bend2 = (rand() - 0.5) * 0.6;
      const pts = [], radii = [];
      const segs = 5;
      for (let i = 0; i <= segs; i++) {
        const t = i / segs;
        pts.push(new THREE.Vector3(x + bend * t * t * h * 0.22, y + t * h, z + bend2 * t * t * h * 0.2));
        radii.push((0.2 - t * 0.11) * (0.8 + h * 0.05));
      }
      B.add(K.tube(pts, radii, 6), K.ID, C.bark, { smooth: true, tint: 0.08 });
      /* root flares */
      for (let i = 0; i < 3; i++) {
        const a = rand() * TAU, r = 0.38;
        const rp = [new THREE.Vector3(x, y + 0.22, z), new THREE.Vector3(x + Math.cos(a) * r * 0.55, y + 0.06, z + Math.sin(a) * r * 0.55), new THREE.Vector3(x + Math.cos(a) * r, y - 0.04, z + Math.sin(a) * r)];
        B.add(K.tube(rp, [0.09, 0.07, 0.03], 5), K.ID, C.barkDark, { smooth: true, tint: 0.06 });
      }
      /* canopy: several jittered clumps, lighter on top */
      const top = pts[segs];
      const blobs = small ? 3 : 5;
      for (let i = 0; i < blobs; i++) {
        const a = (i / blobs) * TAU + rand() * 0.6;
        const rr = i === 0 ? 0 : (0.42 + rand() * 0.34) * (small ? h * 0.42 : h * 0.5);
        const bx = top.x + Math.cos(a) * rr * (i === 0 ? 0 : 1), bz = top.z + Math.sin(a) * rr * (i === 0 ? 0 : 1);
        const by = top.y + (i === 0 ? 0.16 : -0.12 + rand() * 0.34);
        const s = (small ? 0.62 : 0.82) + rand() * 0.34;
        const g = K.blobGeo(1, 1, 0.17, x * 3.1 + i * 5.3, 0.82);
        B.add(g, K.matrix(bx, by, bz, rand() * 0.4, rand() * TAU, rand() * 0.4, s * 1.08, s, s * 1.08), tone || C.leaf[(i + (small ? 1 : 0)) % C.leaf.length], {
          tint: 0.1, mix: C.leafBright, gradY: [-0.9, 0.9]
        });
      }
      /* a couple of hanging vines */
      for (let i = 0; i < 2; i++) {
        const a = rand() * TAU, rr = 0.55 + rand() * 0.3, len = 0.8 + rand() * 1.1;
        const vx = top.x + Math.cos(a) * rr, vz = top.z + Math.sin(a) * rr;
        const vp = [new THREE.Vector3(vx, top.y - 0.15, vz), new THREE.Vector3(vx + 0.08, top.y - 0.15 - len * 0.5, vz + 0.04), new THREE.Vector3(vx + 0.02, top.y - 0.15 - len, vz - 0.05)];
        B.add(K.tube(vp, [0.03, 0.022, 0.012], 4), K.ID, C.leaf[0], { smooth: true, tint: 0.08 });
      }
    }

    function addCrystalCluster(x, y, z, s, n) {
      const count = n || (3 + Math.floor(rand() * 2));
      for (let i = 0; i < count; i++) {
        const a = rand() * TAU, rr = i === 0 ? 0 : 0.22 * s + rand() * 0.2 * s;
        const len = (i === 0 ? 0.9 : 0.45 + rand() * 0.4) * s;
        const tilt = i === 0 ? (rand() - 0.5) * 0.2 : 0.45 + rand() * 0.35;
        const g = K.crystalGeo(len, 0.19 * s, 5);
        B.add(g, K.matrix(x + Math.cos(a) * rr, y - 0.05, z + Math.sin(a) * rr, Math.sin(a) * tilt, rand() * TAU, -Math.cos(a) * tilt), i % 2 ? C.crystal : C.crystalHot, { glow: true, iso: 0.92 });
      }
    }

    /* carved stone column, optionally broken */
    function addPillar(x, y, z, h, r, broken, runes) {
      const mat = K.matrix(x, y, z, 0, rand() * TAU, 0);
      const base = K.loft([
        K.sqRing(r * 1.55, r * 1.55, 0, 8, 4),
        K.sqRing(r * 1.42, r * 1.42, 0.2, 8, 4),
        K.sqRing(r * 1.2, r * 1.2, 0.34, 8, 4)
      ], { capTop: true });
      B.add(base, mat, C.stoneDark, { tint: 0.08 });
      const shaftTop = h - (broken ? 0 : 0.42);
      const rings = [K.fluteRing(r, 0.32, 10, 0.14), K.fluteRing(r * 0.97, 0.32 + (shaftTop - 0.32) * 0.5, 10, 0.14)];
      if (broken) {
        const cut = K.fluteRing(r * 0.95, shaftTop, 10, 0.14);
        for (let i = 0; i < cut.length; i++) cut[i][1] += Math.sin((i / 10) * TAU * 2 + x) * 0.16 + Math.cos((i / 10) * TAU + z) * 0.12;
        rings.push(cut);
      } else {
        rings.push(K.fluteRing(r * 0.95, shaftTop, 10, 0.14));
      }
      B.add(K.loft(rings, { capTop: true }), mat, C.stone, { tint: 0.09 });
      if (!broken) {
        B.add(K.loft([
          K.sqRing(r * 1.02, r * 1.02, shaftTop, 8, 3),
          K.sqRing(r * 1.3, r * 1.3, shaftTop + 0.16, 8, 3),
          K.sqRing(r * 1.24, r * 1.24, shaftTop + 0.3, 8, 3)
        ], { capTop: true }), mat, C.stoneLight, { tint: 0.07 });
      }
      if (runes) {
        const gy = 0.32 + (shaftTop - 0.32) * 0.58;
        B.add(K.loft([K.fluteRing(r * 1.045, gy, 10, 0.02), K.fluteRing(r * 1.045, gy + 0.18, 10, 0.02)]), mat, C.rune, { glow: true, iso: 1.02 });
      }
      /* moss at the foot */
      B.add(K.loft([K.sqRing(r * 1.5, r * 1.5, 0.0, 8, 4), K.sqRing(r * 1.44, r * 1.44, 0.11, 8, 4)], { capTop: true }), mat, C.stoneMoss, { tint: 0.1 });
    }

    /* ================================================================== */
    /*  islands + decor                                                   */
    /* ================================================================== */
    const bannerSpecs = [];

    function addRuins(x, y, z, R) {
      const n = 2 + (rand() < 0.5 ? 1 : 0);
      for (let i = 0; i < n; i++) {
        const a = rand() * TAU, rr = R * (0.56 + rand() * 0.12);
        const px = x + Math.cos(a) * rr, pz = z + Math.sin(a) * rr;
        const broken = i > 0 || rand() < 0.5;
        addPillar(px, y, pz, 1.5 + rand() * 1.3, 0.3 + rand() * 0.08, broken, i === 0);
      }
      const fa = rand() * TAU, fr = R * 0.5;
      B.add(K.rbox(1.15, 0.5, 0.62, 0.1), K.matrix(x + Math.cos(fa) * fr, y + 0.22, z + Math.sin(fa) * fr, 0.1, rand() * TAU, 0.12), C.stone, { tint: 0.08 });
    }

    function addSpiralDecor(i, x, y, z, R, ang) {
      const rocky = i % 7 === 3;
      const ruins = !rocky && i % 5 === 3;
      const trees = (!rocky && !ruins && (i % 3 === 1 || i % 4 === 2)) ? (R > 4.5 && rand() < 0.55 ? 2 : 1) : 0;
      if (ruins) addRuins(x, y, z, R);
      for (let t = 0; t < trees; t++) {
        const a = ang + (rand() - 0.5) * 2.4, rr = R * (0.52 + rand() * 0.14);
        addTree(x + Math.cos(a) * rr, y, z + Math.sin(a) * rr, 2.2 + R * 0.26 + rand() * 0.5, C.leaf[i % C.leaf.length], R < 4.6);
      }
      if (rocky) {
        for (let k = 0; k < 3; k++) {
          const a = rand() * TAU, rr = R * (0.45 + rand() * 0.22);
          addBoulder(x + Math.cos(a) * rr, y, z + Math.sin(a) * rr, 0.55 + rand() * 0.5, k === 0 ? C.rock4 : null);
        }
        const ca = rand() * TAU, cr = R * 0.58;
        addCrystalCluster(x + Math.cos(ca) * cr, y, z + Math.sin(ca) * cr, 1.0);
      } else {
        for (let k = 0; k < 2; k++) {
          const a = rand() * TAU, rr = R * (0.62 + rand() * 0.16);
          addBoulder(x + Math.cos(a) * rr, y, z + Math.sin(a) * rr, 0.3 + rand() * 0.3);
        }
        if (i % 4 === 0) {
          const ca = rand() * TAU, cr = R * 0.66;
          addCrystalCluster(x + Math.cos(ca) * cr, y, z + Math.sin(ca) * cr, 0.65, 3);
        }
      }
      if (i % 4 === 1) {
        const a = rand() * TAU, rr = R * 0.7;
        addLamp(x + Math.cos(a) * rr, y, z + Math.sin(a) * rr, 1.7);
      }
      if (i % 6 === 2) {
        const a = ang + 0.9, rr = R * 0.68;
        const px = x + Math.cos(a) * rr, pz = z + Math.sin(a) * rr;
        addPole(px, y, pz, 2.3);
        bannerSpecs.push({ x: px, y: y + 2.0, z: pz, ry: -a - Math.PI * 0.5 });
      }
      scatterSmall(x, y, z, R, 8 + Math.floor(rand() * 5), 4 + Math.floor(rand() * 4));
    }

    /* ---- start island ---- */
    {
      const R = 10, ang = 0.85;
      makeIslandMesh(R, { x: 0, y: 0, z: 0, grass: 1, depth: 8.5 });
      const start = { x: 0, y: 0, z: 0, top: 0, r: R * 0.94, shape: "circle", group: null, index: 0, safe: true, moving: false };
      out.islands.push(start); out.platforms.push(start);

      const gx = Math.cos(ang) * 7.8, gz = Math.sin(ang) * 7.8;
      const px = -Math.sin(ang), pz = Math.cos(ang);
      addPillar(gx + px * 1.65, 0, gz + pz * 1.65, 3.0, 0.46, false, true);
      addPillar(gx - px * 1.65, 0, gz - pz * 1.65, 3.0, 0.46, false, true);
      const gry = -ang - Math.PI / 2;
      B.add(K.rbox(4.5, 0.5, 0.72, 0.14), K.matrix(gx, 3.25, gz, 0, gry, 0), C.stone, { tint: 0.07 });
      B.add(K.rbox(5.3, 0.24, 0.95, 0.1), K.matrix(gx, 3.62, gz, 0, gry, 0), C.stoneLight, { tint: 0.06 });
      B.add(K.rbox(1.9, 0.2, 0.78, 0.06), K.matrix(gx, 3.25, gz, 0, gry, 0), C.rune, { glow: true, iso: 1.04 });
      B.add(K.rbox(0.34, 0.42, 0.84, 0.07), K.matrix(gx, 3.25, gz, 0, gry, 0), C.gold, { tint: 0.05 });
      addCrystalCluster(gx + px * 1.65, 3.62, gz + pz * 1.65, 0.55, 3);
      addCrystalCluster(gx - px * 1.65, 3.62, gz - pz * 1.65, 0.55, 3);
      addTrail(0, 0, 0, ang, 1.5, 7.2, 2.05);
      addSteppingStones(0, 0, 0, ang, 1.9, 7.0, 1.05, R);

      /* quay-side living: fence along the far rim, signpost, lanterns and crates */
      addFence(0, 0, 0, 9.0, 2.55, 3.5, 6);
      addFence(0, 0, 0, 9.0, -1.98, -1.25, 4);
      addSignpost(3.05, 0, 1.42, ang - 0.25);
      addLamp(4.72, 0, 2.02, 1.85);
      addLamp(1.42, 0, 4.78, 1.85);
      addCrate(-4.9, 0, 1.86, 0.95, 0.5);
      addCrate(-5.56, 0, 1.62, 0.75, 1.05);
      addCrate(1.3, 0, -6.1, 0.9, -0.35);
      addCrate(0.72, 0, -6.74, 0.68, 0.3);
      addBush(3.75, 0, -2.5, 1.05);
      addBush(-5.7, 0, -3.1, 1.1);
      addBush(5.0, 0, 4.25, 0.9);
      addBush(-1.1, 0, 6.2, 0.95);
      addFern(2.35, 0, -2.75, 0.95);
      addFern(-4.55, 0, 3.65, 0.9);
      addFern(5.7, 0, -0.5, 0.9);
      addFern(-1.95, 0, 4.75, 0.9);
      addFern(6.4, 0, 2.9, 0.85);
      for (let i = 0; i < 5; i++) addMushroom(-7.0 + rand() * 1.3, 0, 1.3 + rand() * 1.9, 0.75 + rand() * 0.5);
      for (let i = 0; i < 4; i++) addMushroom(5.5 + rand() * 1.1, 0, -6.2 + rand() * 1.4, 0.7 + rand() * 0.45);
      for (let i = 0; i < 3; i++) addMushroom(-0.3 + rand() * 1.2, 0, -7.9 + rand() * 1.1, 0.7 + rand() * 0.4);

      /* campsite */
      out.campfire = { x: -3.4, y: 0.06, z: 2.5 };
      for (let k = 0; k < 7; k++) {
        const a = k / 7 * TAU;
        addBoulder(out.campfire.x + Math.cos(a) * 0.62, 0.02, out.campfire.z + Math.sin(a) * 0.62, 0.2 + rand() * 0.06, C.stoneDark);
      }
      B.add(K.tube([new THREE.Vector3(-3.85, 0.13, 2.28), new THREE.Vector3(-2.98, 0.17, 2.68)], [0.11, 0.1], 6), K.ID, C.barkDark, { smooth: true, tint: 0.06 });
      B.add(K.tube([new THREE.Vector3(-2.98, 0.13, 2.22), new THREE.Vector3(-3.8, 0.19, 2.74)], [0.1, 0.11], 6), K.ID, C.bark, { smooth: true, tint: 0.06 });
      B.add(K.rbox(1.5, 0.16, 0.72, 0.07), K.matrix(-4.9, 0.1, 0.4, 0, 0.62, 0), C.clothDeep, { tint: 0.06 });
      B.add(K.rbox(0.5, 0.18, 0.72, 0.06), K.matrix(-5.55, 0.13, 0.82, 0, 0.62, 0), C.clothCream, { tint: 0.05 });
      B.add(K.rbox(0.52, 0.56, 0.36, 0.12), K.matrix(-4.2, 0.29, 1.6, 0, -0.4, 0), C.wood, { tint: 0.08 });
      B.add(K.rbox(0.56, 0.1, 0.4, 0.05), K.matrix(-4.2, 0.52, 1.6, 0, -0.4, 0), C.woodDark, { tint: 0.05 });
      addTree(-7.7, 0, 2.4, 4.7, C.leaf[1]);
      addTree(6.4, 0, -5.4, 4.1, C.leaf[2]);
      addTree(-0.8, 0, -8.1, 3.2, C.leaf[0], true);
      addTree(7.1, 0, 3.9, 3.4, C.leaf[3], true);
      for (let k = 0; k < 7; k++) { const a = rand() * TAU, rr = 7.4 + rand() * 2.0; addBoulder(Math.cos(a) * rr, 0, Math.sin(a) * rr, 0.35 + rand() * 0.5); }
      addCrystalCluster(7.4, 0, 1.2, 0.8, 4);
      scatterSmall(0, 0, 0, 10, 30, 22);
      /* flower drifts beside the trail and around the gate */
      for (let i = 0; i < 12; i++) {
        const d = 2.2 + rand() * 4.8, side = i % 2 ? 1 : -1, off = side * (1.45 + rand() * 0.9);
        addFlower(Math.cos(ang) * d - Math.sin(ang) * off, 0, Math.sin(ang) * d + Math.cos(ang) * off, [0xffe9b4, 0xffc0d6, 0xffd57a, 0xb6dcff, 0xffa583][Math.floor(rand() * 5)]);
      }
    }

    /* ---- the spiral ---- */
    for (let i = 1; i <= SPIRAL; i++) {
      const ang = i * 0.85;
      const x = Math.cos(ang) * RADIUS, z = Math.sin(ang) * RADIUS, y = START_Y + i * STEP_Y;
      if (i % 5 === 0) {
        const p = makeMovingPlatform(x, y, z, i, ang);
        out.islands.push(p); out.platforms.push(p);
        continue;
      }
      const R = i === SPIRAL ? 6 : (i % 6 === 0 ? 4.1 : 5);
      makeIslandMesh(R, { x: x, y: y, z: z, grass: i, depth: i === SPIRAL ? 9 : 5.0 + R * 0.72 });
      const rec = { x: x, y: y, z: z, top: y, r: R * 0.94, shape: "circle", group: null, index: i, safe: true, moving: false };
      out.islands.push(rec); out.platforms.push(rec);
      addSpiralDecor(i, x, y, z, R, ang);
      if (i === SPIRAL) {
        /* twin waystones pointing at the summit */
        const ma = ang + Math.PI;
        for (const s of [-1, 1]) {
          const ox = x + Math.cos(ma + Math.PI / 2) * s * 1.5, oz = z + Math.sin(ma + Math.PI / 2) * s * 1.5;
          const mx = ox + Math.cos(ma) * R * 0.5, mz = oz + Math.sin(ma) * R * 0.5;
          addPillar(mx, y, mz, 2.0, 0.3, false, true);
        }
        addPole(x + Math.cos(ma + 1.3) * 4.2, y, z + Math.sin(ma + 1.3) * 4.2, 2.4);
        bannerSpecs.push({ x: x + Math.cos(ma + 1.3) * 4.2, y: y + 2.1, z: z + Math.sin(ma + 1.3) * 4.2, ry: -(ma + 1.3) - Math.PI * 0.5 });
      }
      if (SHARD_IDS.indexOf(i) !== -1) out.shards.push(makeShard(x, y + 1.75, z));
    }

    /* ---- beacon island ---- */
    {
      const R = 8.5;
      makeIslandMesh(R, { x: 0, y: BEACON_Y, z: 0, grass: 2, depth: 11 });
      const rec = { x: 0, y: BEACON_Y, z: 0, top: BEACON_Y, r: R * 0.94, shape: "circle", group: null, index: SPIRAL + 1, safe: true, moving: false };
      out.islands.push(rec); out.platforms.push(rec);
      const y = BEACON_Y;
      for (let i = 0; i < 6; i++) {
        const a = i * TAU / 6 + 0.26;
        addPillar(Math.cos(a) * 6.55, y, Math.sin(a) * 6.55, i % 2 ? 2.5 : 3.3, 0.36, i % 2 === 1, true);
      }
      addSteppingStones(0, y, 0, -1.0, 5.6, 7.4, 0.9, R);
      for (let i = 0; i < 3; i++) {
        const a = 2.2 + i * 2.1;
        const px = Math.cos(a) * 6.9, pz = Math.sin(a) * 6.9;
        addPole(px, y, pz, 2.6);
        bannerSpecs.push({ x: px, y: y + 2.3, z: pz, ry: -a - Math.PI * 0.5 });
      }
      addCrystalCluster(5.0, y, 4.8, 1.05, 4);
      addCrystalCluster(-5.4, y, -4.2, 0.9, 3);
      addTree(-5.2, y, 4.4, 3.8, C.leaf[1], true);
      for (let k = 0; k < 5; k++) { const a = rand() * TAU, rr = 6.4 + rand() * 1.4; addBoulder(Math.cos(a) * rr, y, Math.sin(a) * rr, 0.3 + rand() * 0.35); }
      scatterSmall(0, y, 0, R, 12, 8);
    }

    /* ================================================================== */
    /*  shards + beacon                                                   */
    /* ================================================================== */
    function crystalMesh(len, rad, mat, sides) {
      const g = K.crystalGeo(len, rad, sides || 5);
      g.translate(0, -len * 0.5, 0);
      return new THREE.Mesh(g, mat);
    }

    function shardCluster() {
      const cb = new K.Baker();
      function crystal(len, rad, px, py, pz, rx, rz, color) {
        const cg = K.crystalGeo(len, rad, 6);
        cg.translate(0, -len * 0.5, 0);
        cb.add(cg, K.matrix(px, py, pz, rx, 0, rz), color, { glow: true, iso: 0.92 });
      }
      crystal(0.98, 0.22, 0, 0, 0, 0, 0, 0x74e4ff);
      crystal(0.52, 0.11, 0, 0.03, 0, 0, 0, 0xe4feff);
      crystal(0.46, 0.125, -0.2, -0.1, 0.08, 0.18, 0.55, 0x74e4ff);
      crystal(0.46, 0.125, 0.2, -0.03, -0.06, 0.18, -0.5, 0x74e4ff);
      return cb.mesh(K.bakedMat());
    }

    function makeShard(x, y, z) {
      const g = new THREE.Group();
      g.position.set(x, y, z);
      const spin = new THREE.Group();
      g.add(spin);
      spin.add(shardCluster());
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.64, 0.028, 5, 24), new THREE.MeshBasicMaterial({
        color: 0xc4f8ff, transparent: true, opacity: 0.75, toneMapped: false, blending: THREE.AdditiveBlending, depthWrite: false
      }));
      ring.rotation.x = Math.PI / 2 + 0.35;
      spin.add(ring);
      const halo = new THREE.Sprite(new THREE.SpriteMaterial({
        map: FX.glowTexture("rgba(170,250,255,0.95)", "rgba(60,200,255,0)"), color: 0x9df3ff,
        transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, toneMapped: false
      }));
      halo.scale.set(3.1, 3.1, 1);
      g.add(halo);
      const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.46, 8, 7, 1, true), new THREE.MeshBasicMaterial({
        color: 0x7fe9ff, transparent: true, opacity: 0.14, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false, toneMapped: false
      }));
      beam.position.y = 4.2;
      g.add(beam);
      out.group.add(g);
      return { x: x, y: y, z: z, baseY: y, group: g, core: spin, ring: ring, beam: beam, halo: halo, taken: false, phase: Math.random() * 6.28 };
    }

    /* beacon plinth: baked into the world mesh, lit sockets and crystal stay dynamic */
    const sockets = [];
    {
      const by = BEACON_Y;
      const bm = K.T(0, by, 0);
      const B2 = B;
      B2.add(K.loft([K.sqRing(2.62, 2.62, 0, 8, 3, 0, 0, Math.PI / 8), K.sqRing(2.58, 2.58, 0.3, 8, 3, 0, 0, Math.PI / 8), K.sqRing(2.32, 2.32, 0.44, 8, 3, 0, 0, Math.PI / 8)], { capTop: true }), bm, C.stoneDark, { tint: 0.07 });
      B2.add(K.loft([K.sqRing(2.6, 2.6, 0.13, 8, 3, 0, 0, Math.PI / 8), K.sqRing(2.62, 2.62, 0.25, 8, 3, 0, 0, Math.PI / 8)]), bm, C.rune, { glow: true, iso: 1.05 });
      B2.add(K.loft([K.sqRing(2.08, 2.08, 0.44, 8, 3, 0, 0, Math.PI / 8), K.sqRing(2.02, 2.02, 0.74, 8, 3, 0, 0, Math.PI / 8), K.sqRing(1.8, 1.8, 0.88, 8, 3, 0, 0, Math.PI / 8)], { capTop: true }), bm, C.stone, { tint: 0.07 });
      B2.add(K.loft([K.sqRing(1.62, 1.62, 0.88, 8, 3, 0, 0, Math.PI / 8), K.sqRing(1.52, 1.52, 1.28, 8, 3, 0, 0, Math.PI / 8), K.sqRing(1.3, 1.3, 1.4, 8, 3, 0, 0, Math.PI / 8)], { capTop: true }), bm, C.stoneLight, { tint: 0.06 });
      for (let i = 0; i < 4; i++) {
        const a = i * Math.PI / 2 + Math.PI / 4;
        B2.add(K.rbox(0.5, 0.82, 0.62, 0.1), K.matrix(Math.cos(a) * 1.86, by + 0.78, Math.sin(a) * 1.86, 0, -a, 0), C.stone, { tint: 0.07 });
        B2.add(K.rbox(0.2, 0.3, 0.64, 0.05), K.matrix(Math.cos(a) * 1.88, by + 0.86, Math.sin(a) * 1.88, 0, -a, 0), C.rune, { glow: true, iso: 1.02 });
      }
      B2.add(K.loft([K.fluteRing(0.74, 1.4, 10, 0.14), K.fluteRing(0.68, 2.05, 10, 0.14)], { capTop: true }), bm, C.stone, { tint: 0.08 });
      B2.add(K.loft([K.sqRing(0.86, 0.86, 2.02, 8, 3), K.sqRing(0.98, 0.98, 2.16, 8, 3), K.sqRing(0.9, 0.9, 2.28, 8, 3)], { capTop: true }), bm, C.stoneLight, { tint: 0.06 });
      /* eight shard sockets around the first tier */
      for (let i = 0; i < 8; i++) {
        const a = i * TAU / 8;
        const sx = Math.cos(a) * 2.14, sz = Math.sin(a) * 2.14;
        const sock = crystalMesh(0.5, 0.12, crystalMatDark, 5);
        sock.position.set(sx, by + 0.74, sz);
        sock.rotation.set(Math.sin(a) * 0.5, 0, -Math.cos(a) * 0.5);
        out.group.add(sock);
        sockets.push(sock);
      }
    }

    const beacon = new THREE.Group();
    beacon.position.set(0, BEACON_Y, 0);
    out.group.add(beacon);
    const core = new THREE.Group();
    core.position.y = 3.62;
    beacon.add(core);
    const coreMain = crystalMesh(2.75, 0.62, crystalMatDark, 6);
    core.add(coreMain);
    const coreInner = crystalMesh(1.72, 0.3, crystalMatCore, 6);
    core.add(coreInner);
    const orbiters = [];
    for (let i = 0; i < 3; i++) {
      const orb = crystalMesh(0.46, 0.12, crystalMatLit, 5);
      orb.userData.a = i * TAU / 3;
      orb.userData.r = 1.55 + i * 0.2;
      orb.userData.y = -0.25 + i * 0.3;
      core.add(orb);
      orbiters.push(orb);
    }
    const gem = crystalMesh(0.95, 0.25, crystalMatDark, 6);
    gem.position.y = 6.9;
    beacon.add(gem);
    const rings = [];
    for (let i = 0; i < 3; i++) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(1.92 + i * 0.56, 0.05, 5, 40), new THREE.MeshBasicMaterial({
        color: 0x8fefff, transparent: true, opacity: 0.3, toneMapped: false, depthWrite: false
      }));
      ring.rotation.x = Math.PI / 2;
      ring.position.y = 2.95 + i * 1.28;
      beacon.add(ring);
      rings.push(ring);
    }
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 1.65, 150, 12, 1, true), new THREE.MeshBasicMaterial({
      color: 0x8fefff, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false, toneMapped: false
    }));
    beam.position.y = 78;
    beacon.add(beam);
    const beamCore = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.5, 150, 8, 1, true), new THREE.MeshBasicMaterial({
      color: 0xe6feff, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false, toneMapped: false
    }));
    beamCore.position.y = 78;
    beacon.add(beamCore);
    const light = new THREE.PointLight(0x6fe6ff, 0, 22, 1.6);
    light.position.y = 3.6;
    beacon.add(light);
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({
      map: FX.glowTexture("rgba(140,245,255,1)", "rgba(70,200,255,0)"), color: 0x8fb6c8,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, toneMapped: false
    }));
    glow.scale.set(6.2, 6.2, 1);
    glow.position.y = 3.62;
    glow.material.opacity = 0.22;
    beacon.add(glow);
    const shock = new THREE.Mesh(new THREE.RingGeometry(1.0, 1.2, 48), new THREE.MeshBasicMaterial({
      color: 0xb6fbff, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false
    }));
    shock.rotation.x = -Math.PI / 2;
    shock.position.y = 1.9;
    beacon.add(shock);

    out.beacon = {
      x: 0, y: BEACON_Y, z: 0, group: beacon, core: core, gem: gem, coreMat: crystalMatDark,
      rings: rings, beam: beam, beamCore: beamCore, light: light, glow: glow, unlocked: false,
      sockets: sockets, orbiters: orbiters, shock: shock, beamT: 0, glowT: 0.22, unlockT: -1,
      mainMat: crystalMatDark, innerMat: crystalMatCore
    };
    out.setShards = function (n) {
      for (let i = 0; i < sockets.length; i++) {
        const on = i < n;
        sockets[i].material = on ? crystalMatLit : crystalMatDark;
        const s = on ? 1.25 : 1;
        sockets[i].scale.set(s, s, s);
      }
    };

    /* ================================================================== */
    /*  moving platforms, clouds, banners, water, motes, birds            */
    /* ================================================================== */
    function makeMovingPlatform(x, y, z, index, ang) {
      const g = new THREE.Group();
      g.position.set(x, y, z);
      const PB = new K.Baker();
      const topR = K.sqRing(2.46, 2.46, 0.0, 14, 5);
      const rimR = K.sqRing(2.5, 2.5, -0.09, 14, 5);
      const rimR2 = K.sqRing(2.44, 2.44, -0.26, 14, 5);
      const underR = K.sqRing(2.2, 2.2, -0.46, 12, 4.2);
      const u2 = K.sqRing(1.7, 1.7, -0.88, 10, 3.4);
      const u3 = K.sqRing(0.98, 0.98, -1.48, 8, 2.8);
      const tip = K.sqRing(0.28, 0.28, -2.08, 6, 2.2);
      PB.add(K.loft([tip, u3]), K.ID, C.rock3, { tint: 0.12 });
      PB.add(K.loft([u3, u2]), K.ID, C.rock2, { tint: 0.12 });
      PB.add(K.loft([u2, underR]), K.ID, C.rock1, { tint: 0.1 });
      PB.add(K.loft([underR, rimR2]), K.ID, C.rock4, { tint: 0.09 });
      PB.add(K.loft([rimR2, rimR]), K.ID, C.rune, { glow: true, iso: 1.04 });
      PB.add(K.loft([rimR, topR], { capTop: true }), K.ID, C.stoneLight, { tint: 0.05 });
      for (let i = 0; i < 4; i++) {
        const a = i * Math.PI / 2 + Math.PI / 4;
        PB.add(K.blobGeo(1, 0, 0.06, i + index), K.matrix(Math.cos(a) * 1.62, 0.02, Math.sin(a) * 1.62, 0, a, 0, 0.2, 0.07, 0.2), C.rune, { glow: true, iso: 1.05 });
      }
      g.add(PB.mesh());
      const halo = new THREE.Sprite(new THREE.SpriteMaterial({
        map: hoverTex, color: 0x7fe9ff, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, toneMapped: false
      }));
      halo.scale.set(4.8, 1.7, 1);
      halo.position.y = -1.15;
      g.add(halo);
      const pad = new THREE.Mesh(new THREE.RingGeometry(1.14, 1.32, 28), new THREE.MeshBasicMaterial({
        color: 0x86efff, transparent: true, opacity: 0.4, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false
      }));
      pad.rotation.x = -Math.PI / 2;
      pad.position.y = 0.03;
      g.add(pad);
      const bits = [];
      for (let i = 0; i < 2; i++) {
        const bit = crystalMesh(0.34, 0.09, runeBitMat, 5);
        g.add(bit);
        bits.push(bit);
      }
      out.group.add(g);
      const axis = index % 10 === 0 ? "z" : "x";
      return {
        x: x, z: z, top: y, r: 2.3, w: 4.6, d: 4.6, shape: "box", group: g, index: index, safe: false, moving: true,
        baseX: x, baseZ: z, axis: axis, amp: 2.2, speed: 0.55 + (index % 3) * 0.1, phase: ang, dx: 0, dz: 0,
        pad: pad, halo: halo, bits: bits
      };
    }

    /* ---- clouds ---- */
    const puffA = K.puffGeo(3.1, 0.16, 9, 7);
    function addCloud(baker, x, y, z, w, h, d, puffs) {
      for (let i = 0; i < puffs; i++) {
        const t = puffs === 1 ? 0 : i / (puffs - 1) - 0.5;
        const px = x + t * w * 1.5 + (rand() - 0.5) * w * 0.22;
        const py = y + (1 - Math.abs(t) * 2) * h * 0.32 + (rand() - 0.5) * h * 0.2;
        const pz = z + (rand() - 0.5) * d * 0.6;
        const s = (0.6 + rand() * 0.5) * (1 - Math.abs(t) * 0.4);
        baker.add(puffA, K.matrix(px, py, pz, 0, rand() * TAU, 0, w * 0.46 * s, h * s, d * 0.5 * s), 0xffffff, {
          smooth: true, mix: 0xbfd1ec, gradY: [-1, 1], tint: 0.03
        });
      }
    }
    for (let i = 0; i < 9; i++) {
      const a = rand() * TAU, rr = 26 + rand() * 54;
      addCloud(CB, Math.cos(a) * rr, -22 + rand() * 9, Math.sin(a) * rr, 6 + rand() * 5, 2.2 + rand() * 1.4, 5 + rand() * 3, 4 + Math.floor(rand() * 2));
    }
    for (let i = 0; i < 10; i++) {
      const a = rand() * TAU, rr = 34 + rand() * 56;
      addCloud(CB, Math.cos(a) * rr, 14 + rand() * 76, Math.sin(a) * rr, 4.4 + rand() * 4, 1.5 + rand() * 1.1, 3.4 + rand() * 2.4, 3 + Math.floor(rand() * 2));
    }
    /* mid-level clouds drifting around the spire at eye height */
    for (let i = 0; i < 20; i++) {
      const a = rand() * TAU, rr = 22 + rand() * 32;
      addCloud(CB, Math.cos(a) * rr, 8 + rand() * 62, Math.sin(a) * rr, 5 + rand() * 6, 1.6 + rand() * 1.3, 4 + rand() * 3, 4 + Math.floor(rand() * 2));
    }
    /* hand-placed hero clouds in the title view and a cloud sea below the start island */
    addCloud(CB, 30, 15, 26, 12, 4.2, 8, 4);
    addCloud(CB, 58, 26, 34, 16, 5.2, 10, 5);
    addCloud(CB, 16, 37, 44, 11, 4, 8, 4);
    addCloud(CB, 48, 44, 72, 18, 6, 12, 5);
    addCloud(CB, 78, 19, 8, 14, 5, 10, 4);
    addCloud(CB, -2, -17, 6, 22, 5.6, 15, 6);
    addCloud(CB, -22, -13, -9, 16, 4.4, 12, 5);
    addCloud(CB, 13, -15, -15, 15, 4, 11, 4);
    for (let i = 0; i < 14; i++) {
      const a = rand() * TAU, rr = 96 + rand() * 150;
      addCloud(FB, Math.cos(a) * rr, -18 + rand() * 140, Math.sin(a) * rr, 20 + rand() * 28, 5 + rand() * 6, 14 + rand() * 14, 5 + Math.floor(rand() * 2));
    }

    /* ---- far silhouette islands ---- */
    for (let i = 0; i < 8; i++) {
      const a = rand() * TAU, rr = 78 + rand() * 120, R = 5 + rand() * 9, y = 4 + rand() * 80;
      const fx = Math.cos(a) * rr, fz = Math.sin(a) * rr;
      const fm = K.T(fx, y, fz);
      const fph = rand() * 6.28;
      const top = K.organicRing(R, 1.0, 0, fph, 0.08, 11, 0, 0, rand), low = K.organicRing(R, 0.55, -R * 1.2, fph, 0.1, 11, rand() * 2, 0.2, rand), tip = K.organicRing(R, 0.12, -R * 2.1, fph, 0.1, 11, rand() * 2, 0.2, rand);
      FB.add(K.loft([top], { capTop: true, capBottom: true }), fm, 0x7fae68, { tint: 0.08 });
      FB.add(K.loft([low, top]), fm, 0x8c8676, { tint: 0.08 });
      FB.add(K.loft([tip, low]), fm, 0x736a5d, { tint: 0.08 });
    }

    const cloudMesh = CB.mesh(K.bakedMat());
    cloudMesh.name = "clouds";
    out.group.add(cloudMesh);
    const farCloudMesh = FB.mesh(K.bakedMat());
    farCloudMesh.name = "farclouds";
    out.group.add(farCloudMesh);

    /* ---- banners (one dynamic mesh, fluttering) ---- */
    const bannerGeo = new THREE.BufferGeometry();
    const bCols = 4, bRows = 8, bPer = (bCols + 1) * (bRows + 1);
    const bCount = bannerSpecs.length;
    const bBase = new Float32Array(bCount * bPer * 3), bNrm = new Float32Array(bCount * bPer * 3), bW = new Float32Array(bCount * bPer), bPh = new Float32Array(bCount * bPer);
    const bPos = new Float32Array(bCount * bPer * 3), bColArr = new Float32Array(bCount * bPer * 3), bIdx = [];
    const topC = new THREE.Color(C.cloth), botC = new THREE.Color(C.clothDeep), stripeC = new THREE.Color(C.clothCream);
    for (let bi = 0; bi < bCount; bi++) {
      const sp = bannerSpecs[bi];
      const rx = Math.cos(sp.ry), rz = -Math.sin(sp.ry), nx = Math.sin(sp.ry), nz = Math.cos(sp.ry);
      const W = 0.94, H = 1.05;
      for (let r = 0; r <= bRows; r++) {
        for (let c = 0; c <= bCols; c++) {
          const vi = bi * bPer + r * (bCols + 1) + c;
          const u = c / bCols - 1, v = r / bRows;
          bBase[vi * 3] = sp.x + rx * u * W * 0.5 + nx * 0.09;
          bBase[vi * 3 + 1] = sp.y - v * H;
          bBase[vi * 3 + 2] = sp.z + rz * u * W * 0.5 + nz * 0.09;
          bNrm[vi * 3] = nx; bNrm[vi * 3 + 1] = 0; bNrm[vi * 3 + 2] = nz;
          bW[vi] = v * v;
          bPh[vi] = bi * 1.7 + u * 0.8;
          const col = v > 0.78 ? stripeC : topC.clone().lerp(botC, v);
          bColArr[vi * 3] = col.r; bColArr[vi * 3 + 1] = col.g; bColArr[vi * 3 + 2] = col.b;
          bPos[vi * 3] = bBase[vi * 3]; bPos[vi * 3 + 1] = bBase[vi * 3 + 1]; bPos[vi * 3 + 2] = bBase[vi * 3 + 2];
        }
      }
      for (let r = 0; r < bRows; r++) for (let c = 0; c < bCols; c++) {
        const a = bi * bPer + r * (bCols + 1) + c, b = a + 1, d = a + (bCols + 1), e = d + 1;
        bIdx.push(a, d, b, b, d, e);
      }
    }
    if (bCount) {
      bannerGeo.setAttribute("position", new THREE.BufferAttribute(bPos, 3));
      bannerGeo.setAttribute("color", new THREE.BufferAttribute(bColArr, 3));
      bannerGeo.setIndex(bIdx);
      const bannerMesh = new THREE.Mesh(bannerGeo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, toneMapped: false }));
      bannerMesh.frustumCulled = false;
      out.group.add(bannerMesh);
    }

    /* ---- waterfalls ---- */
    const falls = [];
    function makeFallTexture() {
      const c = document.createElement("canvas"); c.width = 64; c.height = 256;
      const g = c.getContext("2d");
      const grd = g.createLinearGradient(0, 0, 0, 256);
      grd.addColorStop(0, "rgba(230,250,255,0.9)"); grd.addColorStop(0.6, "rgba(170,228,255,0.65)"); grd.addColorStop(1, "rgba(200,240,255,0.0)");
      g.fillStyle = grd; g.fillRect(0, 0, 64, 256);
      for (let i = 0; i < 26; i++) {
        const x = Math.random() * 64, w = 1 + Math.random() * 3, y = Math.random() * 256, h = 16 + Math.random() * 46;
        g.fillStyle = "rgba(255,255,255," + (0.18 + Math.random() * 0.5) + ")";
        g.fillRect(x, y, w, h);
      }
      /* fade the ribbon edges so it reads as falling water, not a card */
      g.globalCompositeOperation = "destination-in";
      const mask = g.createLinearGradient(0, 0, 64, 0);
      mask.addColorStop(0, "rgba(0,0,0,0)"); mask.addColorStop(0.22, "rgba(0,0,0,1)"); mask.addColorStop(0.78, "rgba(0,0,0,1)"); mask.addColorStop(1, "rgba(0,0,0,0)");
      g.fillStyle = mask; g.fillRect(0, 0, 64, 256);
      g.globalCompositeOperation = "source-over";
      const tex = new THREE.CanvasTexture(c);
      tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
      tex.repeat.set(1, 1.6);
      return tex;
    }
    function addFall(isl, dist, ang, len, width) {
      const tex = makeFallTexture();
      const g = new THREE.PlaneGeometry(width, len, 1, 8);
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const t = (p.getY(i) + len / 2) / len; /* 0 bottom .. 1 top */
        const out = (1 - t) * (1 - t) * 2.2;
        p.setZ(i, out);
        p.setX(i, p.getX(i) * (0.75 + t * 0.35));
      }
      const mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0.9, depthWrite: false, side: THREE.DoubleSide, color: 0xcdefff, toneMapped: false }));
      const px = isl.x + Math.cos(ang) * dist, pz = isl.z + Math.sin(ang) * dist;
      mesh.position.set(px, isl.y - len * 0.42, pz);
      mesh.rotation.y = Math.PI / 2 - ang;
      out.group.add(mesh);
      const foam = new THREE.Sprite(new THREE.SpriteMaterial({ map: FX.glowTexture("rgba(230,250,255,0.85)", "rgba(140,210,255,0)"), color: 0xd8f4ff, transparent: true, opacity: 0.5, depthWrite: false, fog: false, toneMapped: false }));
      foam.scale.set(3.4, 2.0, 1);
      foam.position.set(px + Math.cos(ang) * 1.6, isl.y - len * 0.86, pz + Math.sin(ang) * 1.6);
      out.group.add(foam);
      falls.push({ tex: tex, speed: 0.75 + Math.random() * 0.3 });
    }
    if (out.platforms[0]) {
      addFall(out.platforms[0], 10.0, -1.15, 17, 1.15);
      addFall(out.platforms[0], 10.0, -0.62, 15, 1.0);
    }
    if (out.platforms[12]) addFall(out.platforms[12], 4.9, 12 * 0.85 + 0.5, 12, 0.85);

    /* ---- drifting wind motes ---- */
    const MOTE_N = 110;
    const motePos = new Float32Array(MOTE_N * 3), moteCol = new Float32Array(MOTE_N * 3), moteSeed = new Float32Array(MOTE_N);
    const motePalette = [new THREE.Color(0xffffff), new THREE.Color(0xaef4ff), new THREE.Color(0xffe8a8)];
    for (let i = 0; i < MOTE_N; i++) {
      const a = rand() * TAU, rr = 4 + rand() * 26;
      motePos[i * 3] = Math.cos(a) * rr; motePos[i * 3 + 1] = rand() * 96; motePos[i * 3 + 2] = Math.sin(a) * rr;
      const col = motePalette[Math.floor(rand() * motePalette.length)];
      moteCol[i * 3] = col.r; moteCol[i * 3 + 1] = col.g; moteCol[i * 3 + 2] = col.b;
      moteSeed[i] = rand() * TAU;
    }
    const moteGeo = new THREE.BufferGeometry();
    moteGeo.setAttribute("position", new THREE.BufferAttribute(motePos, 3));
    moteGeo.setAttribute("color", new THREE.BufferAttribute(moteCol, 3));
    const motes = new THREE.Points(moteGeo, new THREE.PointsMaterial({
      size: 0.42, map: FX.glowTexture("rgba(255,255,255,0.95)", "rgba(255,255,255,0)"), vertexColors: true, transparent: true, opacity: 0.85,
      depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true, fog: false, toneMapped: false
    }));
    motes.frustumCulled = false;
    out.group.add(motes);

    /* ---- birds circling the spire ---- */
    const BIRD_N = 9;
    const birdPos = new Float32Array(BIRD_N * 6 * 3);
    const birdGeo = new THREE.BufferGeometry();
    birdGeo.setAttribute("position", new THREE.BufferAttribute(birdPos, 3));
    const birdMesh = new THREE.Mesh(birdGeo, new THREE.MeshBasicMaterial({ color: 0x4a5a6c, side: THREE.DoubleSide, toneMapped: false }));
    birdMesh.frustumCulled = false;
    out.group.add(birdMesh);
    const birdData = [];
    for (let i = 0; i < BIRD_N; i++) {
      birdData.push({ r: 16 + rand() * 26, y: 8 + rand() * 72, sp: (0.1 + rand() * 0.12) * (rand() < 0.5 ? 1 : -1), ph: rand() * TAU, sz: 0.55 + rand() * 0.5, bob: rand() * TAU });
    }

    /* ---- campfire flames ---- */
    const fireOuter = new THREE.Sprite(new THREE.SpriteMaterial({
      map: FX.glowTexture("rgba(255,190,90,0.9)", "rgba(255,70,10,0)"), color: 0xffa040, transparent: true, opacity: 0.85, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, toneMapped: false
    }));
    const fireInner = new THREE.Sprite(new THREE.SpriteMaterial({
      map: FX.glowTexture("rgba(255,250,210,1)", "rgba(255,150,40,0)"), color: 0xfff0b8, transparent: true, opacity: 0.95, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, toneMapped: false
    }));
    if (out.campfire) {
      fireOuter.position.set(out.campfire.x, out.campfire.y + 0.5, out.campfire.z);
      fireInner.position.set(out.campfire.x, out.campfire.y + 0.44, out.campfire.z);
      out.group.add(fireOuter); out.group.add(fireInner);
    }

    const bakedMesh = B.mesh(K.bakedMat());
    bakedMesh.name = "world";
    out.group.add(bakedMesh);

    /* ================================================================== */
    /*  runtime API                                                        */
    /* ================================================================== */
    out.setBeaconUnlocked = function (on) {
      const b = out.beacon;
      if (!b || b.unlocked === on) return;
      b.unlocked = on;
      coreMain.material = on ? crystalMatLit : crystalMatDark;
      coreInner.material = on ? crystalMatCoreLit : crystalMatCore;
      gem.material = on ? crystalMatLit : crystalMatDark;
      for (let i = 0; i < b.orbiters.length; i++) b.orbiters[i].material = on ? crystalMatLit : crystalMatCore;
      for (let i = 0; i < b.rings.length; i++) b.rings[i].material.opacity = on ? 0.72 : 0.3;
      b.beamT = on ? 0.17 : 0;
      b.glowT = on ? 0.7 : 0.22;
      b.unlockT = on ? 0 : -1;
      b.shock.material.opacity = 0;
      b.shock.scale.setScalar(1);
      b.light.intensity = on ? 1.25 : 0;
      b.glow.material.color.setHex(on ? 0x9df3ff : 0x8fb6c8);
    };

    out.isNear = function (p, pad) {
      const dx = p.x - out.beacon.x;
      const dz = p.z - out.beacon.z;
      return dx * dx + dz * dz < pad * pad;
    };

    out.update = function (dt, t) {
      out.time += dt;

      /* moving platforms */
      for (let i = 0; i < out.platforms.length; i++) {
        const p = out.platforms[i];
        if (!p.moving) continue;
        const off = Math.sin(t * p.speed + p.phase) * p.amp;
        const nx = p.axis === "x" ? p.baseX + off : p.baseX;
        const nz = p.axis === "z" ? p.baseZ + off : p.baseZ;
        p.dx = nx - p.x;
        p.dz = nz - p.z;
        p.x = nx;
        p.z = nz;
        p.group.position.x = nx;
        p.group.position.z = nz;
        if (p.pad) p.pad.rotation.z += dt * 0.7;
        if (p.halo) p.halo.material.opacity = 0.46 + Math.sin(t * 3 + p.phase) * 0.12;
        if (p.bits) {
          for (let k = 0; k < p.bits.length; k++) {
            const a = t * 1.3 + k * Math.PI + p.phase;
            p.bits[k].position.set(Math.cos(a) * 1.9, -0.86 + Math.sin(t * 2 + k) * 0.12, Math.sin(a) * 1.9);
            p.bits[k].rotation.y = a * 1.7;
          }
        }
      }

      /* shards bob, spin and glow */
      for (let i = 0; i < out.shards.length; i++) {
        const s = out.shards[i];
        if (s.taken) continue;
        s.group.position.y = s.baseY + Math.sin(t * 1.7 + s.phase) * 0.18;
        s.core.rotation.y += dt * 1.5;
        s.ring.rotation.z += dt * 1.1;
        const hp = 1 + Math.sin(t * 4 + s.phase) * 0.1;
        s.halo.scale.set(3.1 * hp, 3.1 * hp, 1);
      }

      /* beacon */
      const b = out.beacon;
      if (b) {
        const lit = b.unlocked;
        b.core.rotation.y += dt * (lit ? 1.0 : 0.32);
        b.core.position.y = 3.62 + Math.sin(t * 1.1) * 0.12 + (lit ? Math.sin(t * 3.1) * 0.06 : 0);
        coreInner.rotation.y -= dt * (lit ? 1.7 : 0.5);
        for (let i = 0; i < b.orbiters.length; i++) {
          const o = b.orbiters[i];
          const a = t * (lit ? 1.6 : 0.5) + o.userData.a;
          o.position.set(Math.cos(a) * o.userData.r, o.userData.y + Math.sin(t * 1.4 + i) * 0.15, Math.sin(a) * o.userData.r);
          o.rotation.y = a * 1.3;
        }
        b.gem.position.y = 6.9 + Math.sin(t * 1.7 + 1) * 0.16;
        b.gem.rotation.y -= dt * 0.7;
        for (let i = 0; i < b.rings.length; i++) {
          b.rings[i].rotation.z += dt * (0.35 + i * 0.2) * (lit ? 2.2 : 0.5);
          b.rings[i].rotation.x = Math.PI / 2 + Math.sin(t * 0.6 + i) * 0.14;
        }
        b.beam.material.opacity += (b.beamT - b.beam.material.opacity) * Math.min(1, dt * 1.7);
        b.beamCore.material.opacity += ((b.beamT > 0 ? 0.34 : 0) - b.beamCore.material.opacity) * Math.min(1, dt * 1.7);
        b.glow.material.opacity += (b.glowT - b.glow.material.opacity) * Math.min(1, dt * 2);
        if (lit) {
          const pulse = 0.92 + Math.sin(t * 3) * 0.08;
          b.glow.scale.set(6.2 * pulse + Math.sin(t * 7) * 0.15, 6.2 * pulse, 1);
          b.light.intensity = 1.2 + Math.sin(t * 5.3) * 0.18;
        }
        if (b.unlockT >= 0) {
          b.unlockT += dt;
          const k = Math.min(1, b.unlockT / 1.6);
          const e = 1 - Math.pow(1 - k, 3);
          b.shock.scale.setScalar(1 + e * 13);
          b.shock.material.opacity = 0.85 * (1 - e);
          if (k >= 1) { b.shock.material.opacity = 0; b.unlockT = -1; }
        }
      }

      /* clouds sway */
      cloudMesh.position.x = Math.sin(t * 0.045) * 7;
      farCloudMesh.position.x = Math.sin(t * 0.021 + 2) * 16;

      /* banners flutter */
      if (bCount) {
        for (let i = 0; i < bCount * bPer; i++) {
          const w = bW[i] * (0.34 + Math.sin(t * 3.3 + bPh[i]) * 0.3 + Math.sin(t * 5.1 + bPh[i] * 1.7) * 0.12);
          bPos[i * 3] = bBase[i * 3] + bNrm[i * 3] * w;
          bPos[i * 3 + 1] = bBase[i * 3 + 1] + w * 0.12;
          bPos[i * 3 + 2] = bBase[i * 3 + 2] + bNrm[i * 3 + 2] * w;
        }
        bannerGeo.attributes.position.needsUpdate = true;
      }

      /* waterfalls scroll */
      for (let i = 0; i < falls.length; i++) {
        falls[i].tex.offset.y += dt * falls[i].speed;
      }

      /* wind motes drift upward */
      for (let i = 0; i < MOTE_N; i++) {
        const s = moteSeed[i];
        motePos[i * 3 + 1] += dt * (0.5 + Math.sin(s) * 0.3);
        motePos[i * 3] += Math.sin(t * 0.7 + s) * dt * 0.5;
        motePos[i * 3 + 2] += Math.cos(t * 0.6 + s * 1.3) * dt * 0.5;
        if (motePos[i * 3 + 1] > 96) {
          motePos[i * 3 + 1] = -3;
          const a = s * 3.7 + i;
          const rr = 4 + (Math.sin(s * 5.1) * 0.5 + 0.5) * 26;
          motePos[i * 3] = Math.cos(a) * rr;
          motePos[i * 3 + 2] = Math.sin(a) * rr;
        }
      }
      moteGeo.attributes.position.needsUpdate = true;

      /* birds wheel around the spire */
      for (let i = 0; i < BIRD_N; i++) {
        const d = birdData[i];
        const ang = t * d.sp + d.ph;
        const dirX = -Math.sin(ang) * Math.sign(d.sp), dirZ = Math.cos(ang) * Math.sign(d.sp);
        const cx = Math.cos(ang) * d.r, cz = Math.sin(ang) * d.r, cy = d.y + Math.sin(t * 0.7 + d.bob) * 1.6;
        const sz = d.sz, flap = Math.sin(t * 5.6 + d.ph) * 0.4 * sz;
        const tx = Math.cos(ang), tz = Math.sin(ang);
        const o = i * 18;
        /* tri 1: tail, tipL, nose */
        birdPos[o] = cx - dirX * 0.24 * sz; birdPos[o + 1] = cy; birdPos[o + 2] = cz - dirZ * 0.24 * sz;
        birdPos[o + 3] = cx - tx * 0.62 * sz; birdPos[o + 4] = cy + flap; birdPos[o + 5] = cz - tz * 0.62 * sz;
        birdPos[o + 6] = cx + dirX * 0.26 * sz; birdPos[o + 7] = cy + 0.03; birdPos[o + 8] = cz + dirZ * 0.26 * sz;
        /* tri 2: tail, nose, tipR */
        birdPos[o + 9] = birdPos[o]; birdPos[o + 10] = birdPos[o + 1]; birdPos[o + 11] = birdPos[o + 2];
        birdPos[o + 12] = birdPos[o + 6]; birdPos[o + 13] = birdPos[o + 7]; birdPos[o + 14] = birdPos[o + 8];
        birdPos[o + 15] = cx + tx * 0.62 * sz; birdPos[o + 16] = cy + flap; birdPos[o + 17] = cz + tz * 0.62 * sz;
      }
      birdGeo.attributes.position.needsUpdate = true;

      /* campfire flicker */
      if (out.campfire) {
        const f1 = 0.85 + Math.sin(t * 9.1) * 0.1 + Math.sin(t * 13.7) * 0.06;
        const f2 = 0.9 + Math.sin(t * 11.3 + 1) * 0.12;
        fireOuter.scale.set(1.75 * f1, 2.2 * f1, 1);
        fireOuter.material.opacity = 0.72 + Math.sin(t * 8.3) * 0.1;
        fireInner.scale.set(0.72 * f2, 1.15 * f2, 1);
        fireInner.material.opacity = 0.88 + Math.sin(t * 12.1) * 0.08;
      }
    };

    return out;
  };

  LEVEL.STEP_Y = STEP_Y;
  LEVEL.SPIRAL = SPIRAL;
  LEVEL.BEACON_Y = BEACON_Y;
  window.LEVEL = LEVEL;
})();
