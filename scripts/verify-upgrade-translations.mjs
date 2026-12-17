// Checks the generated upgrade-module translations: keys, placeholders and technical terms.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const enSrc = fs.readFileSync(path.join(ROOT, "src/upgrade/en.ts"), "utf8");
const genSrc = fs.readFileSync(path.join(ROOT, "src/upgrade/translations.generated.ts"), "utf8");

const entries = {};
const lineRe = /^\s*"([^"]+)":\s*"((?:\\.|[^"\\])*)",?\s*$/gm;
let match;
while ((match = lineRe.exec(enSrc)) !== null) {
  entries[match[1]] = JSON.parse(`"${match[2]}"`);
}
const data = JSON.parse(genSrc.match(/= (\{[\s\S]*\});?\s*$/)[1]);
const TERMS = ["UPI", "QR", "KYC", "OTP", "PIN", "CVV", "1930", "PDF"];
const placeholders = (value) =>
  Array.from(String(value).matchAll(/\{(\w+)\}/g), (m) => m[1]).sort().join(",");

let problems = 0;
const keys = Object.keys(entries);
for (const [code, dict] of Object.entries(data)) {
  const missing = keys.filter((key) => !dict[key] || !String(dict[key]).trim());
  const phBad = keys.filter((key) => dict[key] && placeholders(dict[key]) !== placeholders(entries[key]));
  const termBad = keys.flatMap((key) => {
    if (!dict[key]) return [`${key}:missing`];
    return TERMS.filter(
      (term) => new RegExp(`\\b${term}\\b`).test(entries[key]) && !String(dict[key]).includes(term),
    ).map((term) => `${key}:${term}`);
  });
  const markerBad = keys.filter((key) => dict[key] && /XQ\s*\d|QT\s*\d/.test(dict[key]));
  const extra = Object.keys(dict).filter((key) => !(key in entries));
  if (missing.length || phBad.length || termBad.length || markerBad.length || extra.length) {
    problems += 1;
    console.log(code, {
      count: Object.keys(dict).length,
      missing: missing.slice(0, 3),
      phBad: phBad.slice(0, 5),
      termBad: termBad.slice(0, 5),
      markerBad: markerBad.slice(0, 3),
      extra: extra.slice(0, 3),
    });
  }
}
console.log(`EN_KEYS=${keys.length} LANGUAGES=${Object.keys(data).length} PROBLEM_LANGS=${problems}`);
if (data.hi) console.log("samples:", data.hi["common.downloadPdf"], "|", data.ta["beforePay.title"]);
process.exit(problems > 0 ? 1 : 0);
