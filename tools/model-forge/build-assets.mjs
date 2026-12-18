#!/usr/bin/env node
/* Model Forge asset builder.
 *
 *   node tools/model-forge/build-assets.mjs            # build every model file
 *   node tools/model-forge/build-assets.mjs neon-ridge # build one group
 *
 * Each file in tools/model-forge/models/<name>.mjs exports a default function:
 *   export default function (ctx) { ... ctx.writeGLB("games/<game>/models/<file>.glb", scene); }
 * where ctx = { Forge, writeGLB, root }.
 */
import { createRequire } from "node:module";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const require = createRequire(import.meta.url);
const Forge = require("../../games/lib/model-forge.js");
const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "../..");
const modelsDir = path.join(here, "models");
const args = process.argv.slice(2).filter((a) => !a.startsWith("--"));

const written = [];
function writeGLB(outRel, scene) {
  const out = path.join(root, outRel);
  fs.mkdirSync(path.dirname(out), { recursive: true });
  const glb = Buffer.from(Forge.exportGLB(scene));
  fs.writeFileSync(out, glb);
  written.push({ file: outRel, bytes: glb.length });
  return glb.length;
}

const ctx = { Forge, writeGLB, root };
const files = fs.existsSync(modelsDir)
  ? fs.readdirSync(modelsDir).filter((f) => f.endsWith(".mjs")).sort()
  : [];
for (const file of files) {
  const name = file.replace(/\.mjs$/, "");
  if (args.length && !args.includes(name)) continue;
  const mod = await import(pathToFileURL(path.join(modelsDir, file)).href);
  if (typeof mod.default !== "function") { console.error("skip " + file + ": no default export"); continue; }
  const before = written.length;
  await mod.default(ctx);
  const made = written.slice(before);
  console.log(`${name}: ${made.length} model(s), ${(made.reduce((a, b) => a + b.bytes, 0) / 1024).toFixed(1)} KiB`);
}
console.log(`total: ${written.length} model(s), ${(written.reduce((a, b) => a + b.bytes, 0) / 1024).toFixed(1)} KiB`);
