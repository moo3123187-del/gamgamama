# Model Forge

Model Forge is this arcade's own Blender-style 3D modeling system. Blender is not installed in this
environment, so Model Forge follows Blender's workflow in code: editable polygon meshes, Add
primitives, Edit-mode operators, Principled-style PBR materials, a node hierarchy with pivots,
keyframe actions and binary glTF (`.glb`) export. The games load those `.glb` files with
`games/lib/model-forge-runtime.js`.

It is a code-first clone of Blender's tool set, not a pixel copy of Blender's interface.
A browser studio (`tools/model-forge/studio.html`) exposes the same engine with a viewport,
outliner, properties, edit tools, timeline and GLB export.

## Files

| File | Purpose |
| --- | --- |
| `games/lib/model-forge.js` | Engine: meshes, operators, materials, actions, GLB writer (Node + browser) |
| `games/lib/model-forge-runtime.js` | Browser loader: `.glb` → three.js meshes, PBR materials, animation clips |
| `tools/model-forge/build-assets.mjs` | Build runner: runs every `models/*.mjs` and writes `.glb` files |
| `tools/model-forge/models/*.mjs` | Model definitions, one file per game |
| `tools/model-forge/studio.html` | In-browser modeling studio (viewport, outliner, edit tools, timeline) |
| `tools/model-forge/test.mjs` | Regression test: parts-only nodes round-trip through export and runtime |
| `games/<game>/models/*.glb` | Built model files |

## Build

```
node tools/model-forge/build-assets.mjs              # build every model group
node tools/model-forge/build-assets.mjs neon-ridge   # build one group
node tools/model-forge/test.mjs                      # parts-only node regression test
```

`test.mjs` builds a scene with parts-only nodes, exports it to GLB, reloads it through
`model-forge-runtime.js` with three.js, and checks that every part is present and that the
animation clip moves the nodes. Set `MODEL_FORGE_ENGINE=/path/to/engine.js` to run it against
another engine build.

A model definition exports a default function. It receives `{ Forge, writeGLB, root }`:

```js
export default function ({ Forge: F, writeGLB }) {
  const s = new F.Scene();
  s.material("hull", { color: [0.85, 0.2, 0.35], metalness: 0.6, roughness: 0.3 });
  const body = F.box(1, 0.4, 2);
  F.bevel(body, 0.08);
  s.add({ name: "body", mesh: body, material: "hull" });
  s.add({ name: "fin", mesh: finMesh, material: "hull", parent: "body", position: [0, 0.3, 0.8] });
  s.action("Idle", [{ node: "fin", path: "rotation", keys: [[0, [0, 0, 0]], [1, [0, 0.2, 0]], [2, [0, 0, 0]]] }]);
  writeGLB("games/my-game/models/thing.glb", s);
}
```

## Engine API (`games/lib/model-forge.js`)

All meshes are `{ verts: [[x,y,z]...], faces: [[i,j,k,...]...] }`. Y is up, units are meters.

**Add primitives**

- `F.box(sx, sy, sz)`
- `F.plane(w, h, div)`
- `F.uvSphere(r, segs, rings)`
- `F.cylinder(rTop, rBot, h, segs)`
- `F.cone(r, h, segs)`
- `F.torus(R, r, segs, rings, arc)`
- `F.lathe(profile, segs, opts)` — Blender's Spin/Screw. `profile` is `[[radius, y], ...]`. Great for
  bottles, domes, nozzles, cups, crystals, body shells. `opts.capStart/capEnd` default true.
- `F.loft(rings, opts)` — bridge stacked rings. A ring is an array of `[x,y,z]`, or a single point
  for a pole. `opts = { capStart, capEnd, loop }`. Best for organic bodies, hulls, wings, fins.
- `F.extrudeShape(pts, depth)` — extrude a 2D outline `[[x,y],...]` along Z.
- `F.circle2D(r, segs)` — returns a ring of `[x,y,z]` points for `loft`.

**Edit operations**

- `F.extrude(mesh, faceIdxOrArray, [dx,dy,dz])` — extrude selected faces.
- `F.inset(mesh, faceIdxOrArray, amount, { depth })` — inset faces, optional depth.
- `F.bevel(mesh, amount)` — chamfer every edge. Then `F.subdivide(mesh, 1)` + `F.smooth(mesh, 1, 0.35)`
  gives a rounded bevel.
- `F.subdivide(mesh, cuts)` — quads → 4 quads, triangles → 4 triangles, n-gons → n quads.
- `F.smooth(mesh, iterations, strength)` — relax vertices toward their neighbours.
- `F.mirrorX(mesh)` — mirror across X and weld the seam (model one half, then mirror).
- `F.weld(mesh, eps)`, `F.cleanup(mesh)` — merge doubles, drop unused vertices.
- `F.transform(mesh, { t:[x,y,z], r:[rx,ry,rz] radians, s:number|[sx,sy,sz] })`.
- `F.merge([meshA, meshB])` — combine geometry.
- `F.recalc(mesh)` — make winding consistent and outward. Export calls it automatically.
- `F.clone(mesh)` — deep copy before editing a shared start block.

**Materials (Principled-style)**

`s.material(name, { color:[r,g,b] 0..1, metalness, roughness, emissive:[r,g,b], emissiveStrength, opacity, doubleSided, flat })`.
Defaults: color grey, metalness 0, roughness 0.6, no emission. Use real variation: ceramic vs
gunmetal vs rubber vs glowing glass. `flat: true` keeps hard faceted shading; otherwise smooth
angle is 0.7 rad (~40°). Avoid relying only on flat colour: vary roughness, metalness and emission.

**Scene, nodes, animation**

- `s.add({ name, mesh | parts:[{mesh, material}], material, parent, position, rotation, scale })`.
  A node can be parts-only (`parts` with no `mesh` key): every part is kept and exported. Node
  names must be unique in one scene. `rotation` is Euler radians `[x,y,z]` or a quaternion
  `[x,y,z,w]`. `parent` is another node's name; children pivot around their own origin.
- `s.action(name, [{ node, path: "translation"|"rotation"|"scale", keys: [[t, v], ...] }])`.
  `rotation` keys are Euler radians (3 numbers) or quaternions (4 numbers). Time is seconds.
  Linear interpolation. Looping clips should start and end on the same pose, e.g.
  `[[0, rest], [0.5, peak], [1, rest]]`.
- `F.exportGLB(scene)` returns a `Uint8Array`; `writeGLB(relPath, scene)` writes it (build runner).
  Vertices are deduped and indexed. Positions are float32; normals are normalised int16 and UVs
  are normalised uint16 (`KHR_mesh_quantization`), which cuts vertex data from 32 to 22 bytes.
- Parts with the same material are merged into one primitive, so keep 3–7 materials per model.
  Fewer materials per node means fewer draw calls in the game.

## Runtime API (`games/lib/model-forge-runtime.js`)

Load the script after three.js: `<script src="../lib/model-forge-runtime.js"></script>`.

```js
ModelForgeRuntime.load("../models/thing.glb", THREE).then(function (model) {
  // model.group: THREE.Group with named nodes; model.clips: array of AnimationClip
  scene.add(model.group);
  var pl = ModelForgeRuntime.player(model, THREE);
  pl.play("Idle");                       // looped by default
  pl.play("Attack", { loop: false, clampWhenFinished: true }); // one-shot
  // every frame: pl.update(dt);
});
```

- `model.group.getObjectByName("nodeName")` finds animated parts (wheels, jaws, rings, muzzle).
- `model.group.clone(true)` makes another instance and shares geometry and materials. If an instance
  needs its own colour/emission, clone the material: `mesh.material = mesh.material.clone()`.
- Loader creates `MeshStandardMaterial` from the GLB PBR values, including
  `KHR_materials_emissive_strength` as `emissiveIntensity`, and decodes normalised
  `KHR_mesh_quantization` normals and UVs.
- Repeated static props should use one `THREE.InstancedMesh` per mesh of the model (see the crags
  in Neon Ridge and the pillars and braziers in Stonewatch) instead of cloning the group N times.
- `ModelForgeRuntime.bakeLit(model, THREE, rig)` bakes a light rig into per-vertex colors and swaps
every material to `MeshBasicMaterial` (options: `{ skip: function (material) { ... } }`). `rig` has
`ambient`, `hemiSky`, `hemiGround` and `dirs: [{ dir, color }]` in linear color. Bake distant fill
heavy props and scenes with point lights: per-fragment PBR costs several times more than baked
vertex color in software WebGL (SwiftShader). Neon Ridge and Stonewatch draw every Forge model
baked; their fallback primitives and the Studio keep the PBR `MeshStandardMaterial` path.
- Models load with `fetch`, so keep a fallback model in the game until the promise resolves, then
  swap it in. Never leave the game broken if a load fails.

## Budget and quality rules

- Keep models light: roughly 300–3000 triangles each, 3–7 materials, total model weight per game
    under about 750 KiB raw (Neon Ridge is about 238 KiB, Stonewatch about 733 KiB raw, about 245 KiB
  gzipped; the instanced props pillar, brazier, statue and drone multiply their triangle counts,
  so keep those under about 1500 triangles each). The runtime shares geometry across cloned
  instances.
- No raw unedited boxes/spheres/cylinders for main characters, vehicles or props. Start from
  primitives, then bevel/inset/extrude/loft/lathe so shapes have layered sub-components.
- Every hero model needs at least one action: idle plus locomotion or the core action, with
  anticipation and follow-through (e.g. wind-up → strike → settle).
- Put the model origin at its pivot (ground contact or joint). Keep facing along −Z or +Z
  consistently and say which in the model file comment.
