// Writes games/tidelock-forge/js/cloud-config.js from the SUPABASE_URL and
// SUPABASE_ANON_KEY environment variables. When either is missing, the file
// is reset to the empty placeholder committed in git. Never prints values.
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const out = join(root, "games", "tidelock-forge", "js", "cloud-config.js");
const url = (process.env.SUPABASE_URL || "").trim().replace(/\/+$/, "");
const key = (process.env.SUPABASE_ANON_KEY || "").trim();
const body =
  "/* Tidelock Forge — player account settings.\n" +
  "   Keep url and key empty in git. The deploy step fills them from the\n" +
  "   SUPABASE_URL and SUPABASE_ANON_KEY secrets. When both are empty the game\n" +
  "   runs as a guest and the account panel says accounts are not switched on. */\n" +
  "window.TL_CLOUD = { url: " + JSON.stringify(url) + ", key: " + JSON.stringify(key) + " };\n";
writeFileSync(out, body);
console.log(url && key ? "cloud-config: accounts ON" : "cloud-config: accounts OFF (SUPABASE_URL / SUPABASE_ANON_KEY not set)");
