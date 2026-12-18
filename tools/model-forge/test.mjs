#!/usr/bin/env node
/* Model Forge regression test: parts-only nodes round-trip.
 *
 *   node tools/model-forge/test.mjs
 *
 * Builds a scene whose nodes have only `parts` (no `mesh` key), exports it to GLB,
 * checks the GLB structure, reloads it through games/lib/model-forge-runtime.js with
 * three.js, and checks that every part is present and that the animation clip moves
 * the nodes. Set MODEL_FORGE_ENGINE=/path/to/engine.js to test another engine build.
 */
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "../..");
const enginePath = process.env.MODEL_FORGE_ENGINE || path.join(root, "games/lib/model-forge.js");
const Forge = require(enginePath);
const Runtime = require(path.join(root, "games/lib/model-forge-runtime.js"));

/* three.js r160 prints a deprecation notice when loaded as a classic script; keep output clean. */
const realWarn = console.warn;
console.warn = () => {};
const THREE = require(path.join(root, "games/assets/three.min.js"));
console.warn = realWarn;

let failures = 0;
function check(name, cond, detail) {
  if (cond) console.log("  ok   " + name);
  else { failures++; console.log("  FAIL " + name + (detail ? " — " + detail : "")); }
}

/* ---------------- build a parts-only scene ---------------- */
const s = new Forge.Scene();
s.material("base", { color: [0.2, 0.45, 0.85], metalness: 0.6, roughness: 0.3 });
s.material("glow", { color: [0.1, 0.8, 1.0], emissive: [0.15, 0.85, 1.0], emissiveStrength: 1.6, roughness: 0.25 });
s.material("trim", { color: [0.8, 0.6, 0.25], metalness: 0.9, roughness: 0.3 });

const hull = Forge.box(1, 0.5, 1.4);
Forge.bevel(hull, 0.08);
const dome = Forge.lathe([[0, 0], [0.28, 0.02], [0.24, 0.16], [0.12, 0.28], [0, 0.32]], 10);
const fin = Forge.extrudeShape([[-0.3, 0], [0.3, 0], [0.42, 0.3], [0.1, 0.42], [-0.2, 0.2]], 0.06);
const tip = Forge.lathe([[0, -0.1], [0.07, 0], [0, 0.12]], 6);

/* parts-only nodes: no `mesh` key anywhere */
s.add({ name: "body", parts: [{ mesh: hull, material: "base" }, { mesh: dome, material: "glow" }] });
s.add({ name: "spinner", parent: "body", position: [0, 0.55, 0], parts: [{ mesh: fin, material: "trim" }] });
s.add({ name: "wing", position: [1.2, 0.2, 0], parts: [{ mesh: Forge.clone(fin), material: "base" }, { mesh: tip, material: "glow" }] });

s.action("Spin", [
  { node: "spinner", path: "rotation", keys: [[0, [0, 0, 0]], [1, [0, Math.PI, 0]]] },
  { node: "body", path: "translation", keys: [[0, [0, 0, 0]], [0.5, [0, 0.1, 0]], [1, [0, 0, 0]]] }
]);

const glb = Forge.exportGLB(s);
const buf = Buffer.from(glb.buffer, glb.byteOffset, glb.byteLength);

/* ---------------- GLB structure ---------------- */
console.log("GLB structure");
check("GLB magic and length", buf.readUInt32LE(0) === 0x46546c67 && buf.readUInt32LE(8) === buf.length);
const jsonLen = buf.readUInt32LE(12);
const g = JSON.parse(buf.subarray(20, 20 + jsonLen).toString("utf8"));
const nodeByName = Object.fromEntries(g.nodes.map((n, i) => [n.name, { n, i }]));
check("nodes body, spinner, wing exist", !!(nodeByName.body && nodeByName.spinner && nodeByName.wing));
const primsOf = (name) => {
  const e = nodeByName[name];
  if (!e || e.n.mesh === undefined) return -1;
  return g.meshes[e.n.mesh].primitives.length;
};
check("body has 2 primitives (2 parts)", primsOf("body") === 2, "got " + primsOf("body"));
check("spinner has 1 primitive (1 part)", primsOf("spinner") === 1, "got " + primsOf("spinner"));
check("wing has 2 primitives (2 parts)", primsOf("wing") === 2, "got " + primsOf("wing"));
check("spinner is a child of body", (nodeByName.body.n.children || []).includes(nodeByName.spinner.i));
check("3 materials exported", g.materials.length === 3, "got " + g.materials.length);
const anim = (g.animations || []).find((a) => a.name === "Spin");
const targets = anim ? anim.channels.map((c) => g.nodes[c.target.node].name + "." + c.target.path) : [];
check("Spin clip targets spinner.rotation and body.translation", targets.includes("spinner.rotation") && targets.includes("body.translation"), targets.join(","));
const prim0 = nodeByName.body && nodeByName.body.n.mesh !== undefined ? g.meshes[nodeByName.body.n.mesh].primitives[0] : null;
check("normals are quantized int16", !!prim0 && g.accessors[prim0.attributes.NORMAL].componentType === 5122 && g.accessors[prim0.attributes.NORMAL].normalized === true);
check("uvs are quantized uint16", !!prim0 && g.accessors[prim0.attributes.TEXCOORD_0].componentType === 5123 && g.accessors[prim0.attributes.TEXCOORD_0].normalized === true);

/* ---------------- reload through the runtime ---------------- */
console.log("Runtime reload");
const ab = glb.buffer.slice(glb.byteOffset, glb.byteOffset + glb.byteLength);
const model = Runtime.parse(ab, THREE);
const body = model.group.getObjectByName("body");
const spinner = model.group.getObjectByName("spinner");
const wing = model.group.getObjectByName("wing");
check("runtime group has body, spinner, wing", !!(body && spinner && wing));
const meshCount = (obj) => { let n = 0; obj.traverse((o) => { if (o.isMesh) n++; }); return n; };
check("body has 2 own meshes (plus the spinner child)", body && meshCount(body) - meshCount(spinner) === 2, "got " + (body && meshCount(body) - meshCount(spinner)));
check("spinner has 1 mesh", spinner && meshCount(spinner) === 1, "got " + (spinner && meshCount(spinner)));
check("wing has 2 meshes", wing && meshCount(wing) === 2, "got " + (wing && meshCount(wing)));
check("spinner is parented under body", spinner && spinner.parent === body);
const mats = new Set();
model.group.traverse((o) => { if (o.isMesh) mats.add(o.material.name); });
check("all 3 materials present on meshes", mats.has("base") && mats.has("glow") && mats.has("trim"), [...mats].join(","));
let normalOk = false, uvOk = false;
body.traverse((o) => {
  if (!o.isMesh) return;
  const n = o.geometry.attributes.normal, u = o.geometry.attributes.uv;
  if (n && n.array instanceof Int16Array && n.normalized === true) normalOk = true;
  if (u && u.array instanceof Uint16Array && u.normalized === true) uvOk = true;
});
check("runtime decodes quantized normals", normalOk);
check("runtime decodes quantized uvs", uvOk);

/* ---------------- animation ---------------- */
console.log("Animation");
const clip = model.clips.find((c) => c.name === "Spin");
check("Spin clip loaded", !!clip);
const player = Runtime.player(model, THREE);
player.play("Spin");
const q0 = spinner.quaternion.clone(), y0 = body.position.y;
player.update(0.5);
const q1 = spinner.quaternion.clone(), y1 = body.position.y;
check("spinner rotates during playback", Math.abs(q0.y - q1.y) > 0.2, "q0.y=" + q0.y.toFixed(3) + " q1.y=" + q1.y.toFixed(3));
check("body translates during playback", Math.abs(y1 - y0 - 0.1) < 0.02, "dy=" + (y1 - y0).toFixed(3));
player.update(0.25);
check("clip continues to t=0.75 (spinner at 3/4 turn, body easing back)", Math.abs(spinner.quaternion.y - Math.sin(0.375 * Math.PI)) < 0.03 && Math.abs(body.position.y - y0 - 0.05) < 0.02, "qy=" + spinner.quaternion.y.toFixed(3) + " y=" + body.position.y.toFixed(3));

if (failures) {
  console.error("\nFAILED: " + failures + " check(s)");
  process.exit(1);
}
console.log("\nPASS: parts-only nodes export and animate through the runtime (" + (buf.length / 1024).toFixed(1) + " KiB GLB)");
