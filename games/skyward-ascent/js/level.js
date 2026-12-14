/* Skyward Ascent — the spire: sky, islands, moving platforms, shards, beacon. */
(function () {
  "use strict";
  const THREE = window.THREE;
  const LEVEL = {};

  const START_Y = 0;
  const STEP_Y = 3.9;
  const SPIRAL = 21;
  const RADIUS = 14;
  const BEACON_Y = START_Y + SPIRAL * STEP_Y + STEP_Y;
  const SHARD_IDS = [2, 4, 7, 9, 12, 14, 17, 21];

  function rng(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function std(color, opts) {
    const o = Object.assign({ color: color, roughness: 0.94, metalness: 0.02, flatShading: true }, opts || {});
    return new THREE.MeshStandardMaterial(o);
  }

  LEVEL.build = function (scene) {
    const out = {
      group: new THREE.Group(),
      islands: [],
      platforms: [],
      shards: [],
      beacon: null,
      time: 0
    };
    out.group.name = "spire";
    scene.add(out.group);

    const rand = rng(0x5eed1a3);

    /* ---------- sky ---------- */
    const skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: {
        cTop: { value: new THREE.Color(0x2b6fc4) },
        cHorizon: { value: new THREE.Color(0xffd9a3) },
        cBottom: { value: new THREE.Color(0x9dc2dd) }
      },
      vertexShader: [
        "varying vec3 vP;",
        "void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }"
      ].join("\n"),
      fragmentShader: [
        "uniform vec3 cTop; uniform vec3 cHorizon; uniform vec3 cBottom;",
        "varying vec3 vP;",
        "void main(){",
        "  vec3 n = normalize(vP);",
        "  vec3 c = mix(cHorizon, cTop, smoothstep(-0.02, 0.38, n.y));",
        "  c = mix(cBottom, c, smoothstep(-0.35, 0.02, n.y));",
        "  gl_FragColor = vec4(c, 1.0);",
        "}"
      ].join("\n")
    });
    const sky = new THREE.Mesh(new THREE.SphereGeometry(520, 32, 18), skyMat);
    scene.add(sky);

    scene.fog = new THREE.Fog(0xd3e5f3, 78, 265);

    const sunDir = new THREE.Vector3(0.42, 0.62, -0.66).normalize();
    const sunTex = window.FX.glowTexture("rgba(255,247,220,1)", "rgba(255,200,120,0)");
    const sun = new THREE.Sprite(new THREE.SpriteMaterial({
      map: sunTex, color: 0xfff3d0, transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending
    }));
    sun.position.copy(sunDir).multiplyScalar(430);
    sun.scale.set(95, 95, 1);
    scene.add(sun);

    const hemi = new THREE.HemisphereLight(0xd6ecff, 0x6b865c, 0.95);
    scene.add(hemi);
    scene.add(new THREE.AmbientLight(0xb9d2e6, 0.3));
    const key = new THREE.DirectionalLight(0xfff0d8, 1.35);
    key.position.copy(sunDir).multiplyScalar(120);
    key.target.position.set(0, 40, 0);
    scene.add(key);
    scene.add(key.target);
    const rim = new THREE.DirectionalLight(0x8fd0ff, 0.35);
    rim.position.set(-60, 30, -80);
    scene.add(rim);
    const under = new THREE.DirectionalLight(0x9dc7e8, 1.0);
    under.position.set(30, -90, -20);
    scene.add(under);

    /* ---------- shared geometry and materials ---------- */
    const grassMats = [std(0x77b45c, { roughness: 1 }), std(0x86c168, { roughness: 1 }), std(0x6aa953, { roughness: 1 })];
    const rockMat = std(0x8a765f);
    const rockDark = std(0x6d5b4a);
    const stoneMat = std(0x8a8f96, { flatShading: true });
    const woodMat = std(0x8a5f3c);
    const glowMat = new THREE.MeshStandardMaterial({
      color: 0x9df3ff, emissive: 0x3fd2ff, emissiveIntensity: 1.6, roughness: 0.4, metalness: 0.1, flatShading: true
    });
    const prismMat = new THREE.MeshStandardMaterial({
      color: 0x9df3ff, emissive: 0x32c8ff, emissiveIntensity: 1.5, roughness: 0.25, metalness: 0.2, flatShading: true
    });
    const beamMat = new THREE.MeshBasicMaterial({
      color: 0x6fe6ff, transparent: true, opacity: 0.085, depthWrite: false,
      blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false
    });
    const ringMat = new THREE.MeshBasicMaterial({ color: 0x9df3ff, transparent: true, opacity: 0.7, fog: false });

    const boulderXf = [];
    const tuftXf = [];
    const crystalXf = [];
    const flowerPts = [];
    const flowerCols = [];
    const flowerPalette = [0xfff3c9, 0xffd9e6, 0xfff09a, 0xd8f0ff, 0xffc9a8];
    const tmpM = new THREE.Matrix4();
    const tmpQ = new THREE.Quaternion();
    const tmpP = new THREE.Vector3();
    const tmpS = new THREE.Vector3();
    const tmpE = new THREE.Euler();

    function pushXf(list, x, y, z, sx, sy, sz, ry, rz) {
      tmpP.set(x, y, z);
      tmpE.set(rz || 0, ry || 0, 0);
      tmpQ.setFromEuler(tmpE);
      tmpS.set(sx, sy, sz);
      tmpM.compose(tmpP, tmpQ, tmpS);
      list.push(tmpM.clone());
    }

    /* ---------- island builder ---------- */
    function makeIsland(opts) {
      const r = opts.r;
      const g = new THREE.Group();
      g.position.set(opts.x, opts.y, opts.z);

      const gm = grassMats[(opts.grass || 0) % grassMats.length];
      const slab = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 0.96, 0.9, 20, 1), opts.rocky ? stoneMat : gm);
      slab.position.y = -0.45;
      g.add(slab);

      const rim = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.96, r * 0.72, 1.25, 16, 1), rockMat);
      rim.position.y = -1.5;
      g.add(rim);

      const depth = 3.4 + r * 0.55;
      const tip = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.7, 0.16, depth, 11, 1), rockDark);
      tip.position.y = -2.1 - depth / 2;
      tip.rotation.y = rand() * Math.PI;
      g.add(tip);

      out.group.add(g);

      const island = {
        x: opts.x, y: opts.y, z: opts.z, top: opts.y,
        r: r, shape: "circle", group: g, index: opts.index,
        safe: !opts.moving, moving: !!opts.moving
      };

      if (!opts.moving) {
        const bn = 2 + Math.floor(rand() * 3);
        for (let i = 0; i < bn; i++) {
          const a = rand() * Math.PI * 2;
          const rr = r * (0.55 + rand() * 0.35);
          const s = 0.28 + rand() * 0.62;
          pushXf(boulderXf, opts.x + Math.cos(a) * rr, opts.y + s * 0.35, opts.z + Math.sin(a) * rr,
            s, s * (0.6 + rand() * 0.4), s, rand() * 6.28, 0);
        }
        const tn = 4 + Math.floor(rand() * 5);
        for (let i = 0; i < tn; i++) {
          const a = rand() * Math.PI * 2;
          const rr = r * (0.2 + rand() * 0.65);
          const s = 0.7 + rand() * 0.8;
          pushXf(tuftXf, opts.x + Math.cos(a) * rr, opts.y + 0.12, opts.z + Math.sin(a) * rr,
            s, s * (0.7 + rand() * 0.8), s, rand() * 6.28, 0);
        }
        if (rand() < 0.45) {
          const a = rand() * Math.PI * 2;
          const rr = r * 0.58;
          for (let i = 0; i < 3; i++) {
            pushXf(crystalXf, opts.x + Math.cos(a + i * 0.35) * rr, opts.y + 0.45,
              opts.z + Math.sin(a + i * 0.35) * rr, 0.8 + rand() * 0.4, 1 + rand() * 0.9, 0.8,
              rand() * 6.28, (rand() - 0.5) * 0.5);
          }
        }
        const fn = 2 + Math.floor(rand() * 4);
        for (let i = 0; i < fn; i++) {
          const a = rand() * Math.PI * 2;
          const rr = r * (0.25 + rand() * 0.68);
          flowerPts.push(new THREE.Vector3(
            opts.x + Math.cos(a) * rr, opts.y + 0.1, opts.z + Math.sin(a) * rr
          ));
          flowerCols.push(flowerPalette[Math.floor(rand() * flowerPalette.length)]);
        }
      }
      return island;
    }

    /* ---------- start island ---------- */
    out.islands.push(makeIsland({ x: 0, y: START_Y, z: 0, r: 10, index: 0, grass: 1 }));
    out.platforms.push(out.islands[0]);

    /* four standing stones and their lights */
    for (let i = 0; i < 4; i++) {
      const a = i * Math.PI / 2 + 0.12;
      const px = Math.cos(a) * 7.6, pz = Math.sin(a) * 7.6;
      const pil = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.48, 3.1, 6, 1), stoneMat);
      pil.position.set(px, 1.55, pz);
      pil.rotation.y = a;
      out.group.add(pil);
      const cap = new THREE.Mesh(new THREE.OctahedronGeometry(0.34, 0), glowMat);
      cap.position.set(px, 3.35, pz);
      out.group.add(cap);
    }

    /* ---------- the spiral ---------- */
    for (let i = 1; i <= SPIRAL; i++) {
      const ang = i * 0.85;
      const x = Math.cos(ang) * RADIUS;
      const z = Math.sin(ang) * RADIUS;
      const y = START_Y + i * STEP_Y;
      const moving = i % 5 === 0;
      const r = i === SPIRAL ? 6 : (i % 6 === 0 ? 4.1 : 5);
      let island;

      if (moving) {
        island = makeMovingPlatform(x, y, z, i, ang);
      } else {
        island = makeIsland({ x: x, y: y, z: z, r: r, index: i, grass: i, rocky: i % 7 === 3 });
      }
      out.islands.push(island);
      out.platforms.push(island);

      if (SHARD_IDS.indexOf(i) !== -1) {
        out.shards.push(makeShard(x, y + 1.45, z));
      }
    }

    /* ---------- beacon island ---------- */
    const beaconIsland = makeIsland({ x: 0, y: BEACON_Y, z: 0, r: 8.5, index: SPIRAL + 1, grass: 2, rocky: false });
    out.islands.push(beaconIsland);
    out.platforms.push(beaconIsland);

    /* an arch of stones and runes around the summit */
    for (let i = 0; i < 6; i++) {
      const a = i * Math.PI * 2 / 6;
      const px = Math.cos(a) * 6.4, pz = Math.sin(a) * 6.4;
      const pil = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.36, 1.5, 5, 1), stoneMat);
      pil.position.set(px, BEACON_Y + 0.75, pz);
      out.group.add(pil);
      const dot = new THREE.Mesh(new THREE.SphereGeometry(0.1, 6, 5), glowMat);
      dot.position.set(px, BEACON_Y + 1.58, pz);
      out.group.add(dot);
    }
    for (let i = 0; i < 14; i++) {
      const a = i * Math.PI * 2 / 14;
      const dot = new THREE.Mesh(new THREE.SphereGeometry(0.055, 5, 4), glowMat);
      dot.position.set(Math.cos(a) * 4.6, BEACON_Y + 0.06, Math.sin(a) * 4.6);
      out.group.add(dot);
    }

    /* ---------- beacon ---------- */
    const beacon = new THREE.Group();
    beacon.position.set(0, BEACON_Y, 0);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 2.3, 1.1, 8, 1), stoneMat);
    base.position.y = 0.55;
    beacon.add(base);
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 1.15, 0.5, 8, 1), rockDark);
    collar.position.y = 1.3;
    beacon.add(collar);

    const coreMat = new THREE.MeshStandardMaterial({
      color: 0x76818c, emissive: 0x0a1418, emissiveIntensity: 1, roughness: 0.3, metalness: 0.35, flatShading: true
    });
    const core = new THREE.Mesh(new THREE.OctahedronGeometry(1.05, 0), coreMat);
    core.position.y = 3.35;
    core.scale.set(1, 2.15, 1);
    beacon.add(core);
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.5, 0), coreMat);
    gem.position.y = 6.6;
    beacon.add(gem);

    const rings = [];
    for (let i = 0; i < 2; i++) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(2.05 + i * 0.55, 0.055, 6, 42), ringMat.clone());
      ring.rotation.x = Math.PI / 2;
      ring.position.y = 2.9 + i * 1.5;
      ring.material.opacity = 0.28;
      beacon.add(ring);
      rings.push(ring);
    }

    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 1.35, 120, 12, 1, true), beamMat.clone());
    beam.material.opacity = 0.055;
    beam.position.y = 66;
    beam.visible = false;
    beacon.add(beam);

    const light = new THREE.PointLight(0x6fe6ff, 0, 17, 1.6);
    light.position.y = 3.4;
    beacon.add(light);

    const glow = new THREE.Sprite(new THREE.SpriteMaterial({
      map: window.FX.glowTexture("rgba(140,245,255,1)", "rgba(70,200,255,0)"),
      color: 0x8fefff, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false
    }));
    glow.scale.set(5.5, 5.5, 1);
    glow.position.y = 3.5;
    glow.material.opacity = 0.25;
    glow.material.color.setHex(0x8fb6c8);
    beacon.add(glow);

    out.group.add(beacon);
    out.beacon = {
      x: 0, y: BEACON_Y, z: 0, group: beacon, core: core, gem: gem, coreMat: coreMat,
      rings: rings, beam: beam, light: light, glow: glow, unlocked: false
    };

    /* ---------- instanced decor ---------- */
    function instanced(geo, mat, list) {
      if (!list.length) return null;
      const mesh = new THREE.InstancedMesh(geo, mat, list.length);
      for (let i = 0; i < list.length; i++) mesh.setMatrixAt(i, list[i]);
      mesh.instanceMatrix.needsUpdate = true;
      mesh.frustumCulled = false;
      out.group.add(mesh);
      return mesh;
    }
    instanced(new THREE.DodecahedronGeometry(0.7, 0), rockDark, boulderXf);
    instanced(new THREE.ConeGeometry(0.13, 0.55, 4), grassMats[2], tuftXf);
    instanced(new THREE.ConeGeometry(0.16, 0.9, 5), prismMat, crystalXf);

    if (flowerPts.length) {
      const flowers = new THREE.InstancedMesh(
        new THREE.SphereGeometry(0.065, 5, 4),
        new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.75 }),
        flowerPts.length
      );
      const col = new THREE.Color();
      for (let i = 0; i < flowerPts.length; i++) {
        tmpQ.identity();
        tmpS.set(1, 1, 1);
        tmpM.compose(flowerPts[i], tmpQ, tmpS);
        flowers.setMatrixAt(i, tmpM);
        flowers.setColorAt(i, col.setHex(flowerCols[i]));
      }
      flowers.instanceMatrix.needsUpdate = true;
      if (flowers.instanceColor) flowers.instanceColor.needsUpdate = true;
      flowers.frustumCulled = false;
      out.group.add(flowers);
    }

    /* ---------- moving platforms ---------- */
    function makeMovingPlatform(x, y, z, index, ang) {
      const w = 4.6;
      const g = new THREE.Group();
      g.position.set(x, y, z);
      const slab = new THREE.Mesh(new THREE.BoxGeometry(w, 0.55, w), std(0x8e9aa6, { roughness: 0.6, metalness: 0.35 }));
      slab.position.y = -0.275;
      g.add(slab);
      const trim = new THREE.Mesh(new THREE.BoxGeometry(w + 0.12, 0.12, w + 0.12), glowMat);
      trim.position.y = 0.02;
      g.add(trim);
      const under = new THREE.Mesh(new THREE.ConeGeometry(w * 0.42, 1.5, 4), rockDark);
      under.position.y = -1.25;
      under.rotation.y = Math.PI / 4;
      g.add(under);
      const pad = new THREE.Mesh(new THREE.CircleGeometry(w * 0.36, 4), new THREE.MeshBasicMaterial({
        color: 0x6fe6ff, transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false
      }));
      pad.rotation.x = -Math.PI / 2;
      pad.position.y = 0.04;
      g.add(pad);
      out.group.add(g);

      const axis = index % 10 === 0 ? "z" : "x";
      const p = {
        x: x, z: z, top: y, r: w * 0.5, w: w, d: w, shape: "box",
        group: g, index: index, safe: false, moving: true,
        baseX: x, baseZ: z, axis: axis, amp: 2.2,
        speed: 0.55 + (index % 3) * 0.1, phase: ang,
        dx: 0, dz: 0
      };
      g.rotation.y = 0;
      return p;
    }

    /* ---------- shards ---------- */
    function makeShard(x, y, z) {
      const g = new THREE.Group();
      g.position.set(x, y, z);
      const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.38, 0), prismMat.clone());
      core.material.emissiveIntensity = 2;
      g.add(core);
      const halo = new THREE.Sprite(new THREE.SpriteMaterial({
        map: window.FX.glowTexture("rgba(150,250,255,0.95)", "rgba(60,200,255,0)"),
        color: 0x9df3ff, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false
      }));
      halo.scale.set(2.8, 2.8, 1);
      g.add(halo);
      const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.5, 7, 8, 1, true), beamMat.clone());
      beam.material.opacity = 0.11;
      beam.position.y = 3.7;
      g.add(beam);
      out.group.add(g);
      return { x: x, y: y, z: z, baseY: y, group: g, core: core, beam: beam, halo: halo, taken: false, phase: Math.random() * 6.28 };
    }

    /* ---------- clouds ---------- */
    const cloudGeo = new THREE.SphereGeometry(1, 12, 8);
    const cloudMat = new THREE.MeshLambertMaterial({ color: 0xffffff, transparent: true, opacity: 0.88 });
    const cloudLowMat = new THREE.MeshLambertMaterial({ color: 0xeaf4ff, transparent: true, opacity: 0.7 });
    const clouds = [];
    function cloud(x, y, z, sx, sy, sz, mat) {
      const mesh = new THREE.Mesh(cloudGeo, mat);
      mesh.position.set(x, y, z);
      mesh.scale.set(sx, sy, sz);
      out.group.add(mesh);
      clouds.push({ mesh: mesh, x0: x, z0: z, drift: 0.3 + rand() * 0.7 });
    }
    for (let i = 0; i < 14; i++) {
      const a = rand() * Math.PI * 2;
      const rr = 22 + rand() * 50;
      cloud(Math.cos(a) * rr, -22 + rand() * 7, Math.sin(a) * rr, 7 + rand() * 9, 1.4 + rand() * 1.4, 4 + rand() * 4, cloudLowMat);
    }
    for (let i = 0; i < 12; i++) {
      const a = rand() * Math.PI * 2;
      const rr = 60 + rand() * 130;
      cloud(Math.cos(a) * rr, 6 + rand() * 70, Math.sin(a) * rr, 5 + rand() * 10, 1.2 + rand() * 2, 3 + rand() * 6, cloudMat);
    }

    /* ---------- far floating rocks ---------- */
    const rockGeo = new THREE.DodecahedronGeometry(1, 0);
    const rockMesh = new THREE.InstancedMesh(rockGeo, rockDark, 46);
    for (let i = 0; i < 46; i++) {
      const a = rand() * Math.PI * 2;
      const rr = 30 + rand() * 120;
      const s = 0.5 + rand() * 2.6;
      tmpP.set(Math.cos(a) * rr, 2 + rand() * 96, Math.sin(a) * rr);
      tmpE.set(rand() * 3, rand() * 6, rand() * 3);
      tmpQ.setFromEuler(tmpE);
      tmpS.set(s, s * (0.6 + rand() * 0.8), s);
      tmpM.compose(tmpP, tmpQ, tmpS);
      rockMesh.setMatrixAt(i, tmpM);
    }
    rockMesh.instanceMatrix.needsUpdate = true;
    rockMesh.frustumCulled = false;
    out.group.add(rockMesh);

    /* ---------- helpers for the game ---------- */
    out.setBeaconUnlocked = function (on) {
      const b = out.beacon;
      if (!b || b.unlocked === on) return;
      b.unlocked = on;
      b.beam.visible = on;
      b.glow.visible = true;
      b.glow.material.opacity = on ? 0.55 : 0.25;
      b.glow.material.color.setHex(on ? 0x8fefff : 0x8fb6c8);
      b.coreMat.emissive.setHex(on ? 0x36d7ff : 0x0a1418);
      b.coreMat.emissiveIntensity = on ? 1.7 : 0.6;
      b.coreMat.color.setHex(on ? 0xbdf7ff : 0x76818c);
      b.light.intensity = on ? 1.1 : 0;
      for (let i = 0; i < b.rings.length; i++) b.rings[i].material.opacity = on ? 0.6 : 0.28;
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
        p.group.rotation.y += dt * 0.08;
      }

      /* shards bob and turn */
      for (let i = 0; i < out.shards.length; i++) {
        const s = out.shards[i];
        if (s.taken) continue;
        s.group.position.y = s.baseY + Math.sin(t * 1.6 + s.phase) * 0.16;
        s.core.rotation.y += dt * 1.4;
        s.core.rotation.x = Math.sin(t * 1.1 + s.phase) * 0.2;
      }

      /* beacon */
      const b = out.beacon;
      if (b) {
        b.core.rotation.y += dt * (b.unlocked ? 0.9 : 0.3);
        b.gem.rotation.y -= dt * 0.5;
        for (let i = 0; i < b.rings.length; i++) {
          b.rings[i].rotation.z += dt * (0.35 + i * 0.2) * (b.unlocked ? 2.1 : 0.5);
          b.rings[i].rotation.x = Math.PI / 2 + Math.sin(t * 0.6 + i) * 0.12;
        }
        if (b.unlocked) {
          const pulse = 0.92 + Math.sin(t * 3) * 0.08;
          b.glow.scale.set(5.5 * pulse, 5.5 * pulse, 1);
        }
      }

      /* clouds drift a little */
      for (let i = 0; i < clouds.length; i++) {
        const c = clouds[i];
        c.mesh.position.x = c.x0 + Math.sin(t * 0.02 * c.drift + i) * 4;
      }
    };

    return out;
  };

  LEVEL.STEP_Y = STEP_Y;
  LEVEL.SPIRAL = SPIRAL;
  LEVEL.BEACON_Y = BEACON_Y;
  window.LEVEL = LEVEL;
})();
