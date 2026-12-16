// Builds extension/rakshak-engine.js from the website's TypeScript engine.
// Run with: npm run build:extension
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const outfile = path.join(ROOT, "extension", "rakshak-engine.js");

fs.mkdirSync(path.dirname(outfile), { recursive: true });

await build({
  entryPoints: [path.join(ROOT, "src", "extension", "engineEntry.ts")],
  bundle: true,
  format: "iife",
  globalName: "RakshakEngine",
  platform: "browser",
  target: ["chrome100"],
  outfile,
  logLevel: "info",
});

const bytes = fs.statSync(outfile).size;
console.log(`Built ${path.relative(ROOT, outfile)} (${bytes} bytes)`);
