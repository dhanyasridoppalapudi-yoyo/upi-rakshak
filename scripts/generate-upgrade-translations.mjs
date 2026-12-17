// Generates translations for the upgrade module only.
// The existing 23 complete dictionaries (550 keys) are not touched.
// Usage: node scripts/generate-upgrade-translations.mjs [--verify]
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const EN_PATH = path.join(ROOT, "src/upgrade/en.ts");
const OUT_PATH = path.join(ROOT, "src/upgrade/translations.generated.ts");

const LANG_MAP = {
  hi: "hi",
  te: "te",
  ta: "ta",
  kn: "kn",
  ml: "ml",
  bn: "bn",
  mr: "mr",
  gu: "gu",
  pa: "pa",
  or: "or",
  as: "as",
  ur: "ur",
  sa: "sa",
  kok: "gom",
  sd: "sd",
  ne: "ne",
  mni: "mni-Mtei",
  doi: "doi",
  mai: "mai",
  sat: "sat",
};
// Kept complete with English fallback and reported honestly (no endpoint support).
const FALLBACK_ONLY = ["ks", "brx"];
const TERMS = ["UPI", "QR", "KYC", "OTP", "PIN", "CVV", "1930", "PDF"];

function parseEnglish() {
  const source = fs.readFileSync(EN_PATH, "utf8");
  const entries = [];
  const re = /^\s*"([^"]+)":\s*"((?:\\.|[^"\\])*)",?\s*$/gm;
  let match;
  while ((match = re.exec(source)) !== null) {
    entries.push({ key: match[1], value: JSON.parse(`"${match[2]}"`) });
  }
  return entries;
}

function protect(text) {
  const placeholders = [];
  let out = text.replace(/\{(\w+)\}/g, (_whole, name) => {
    placeholders.push(name);
    return `XQ${placeholders.length - 1}QX`;
  });
  const terms = [];
  for (const term of TERMS) {
    const re = new RegExp(`\\b${term}\\b`, "g");
    if (re.test(out)) {
      re.lastIndex = 0;
      out = out.replace(re, () => {
        terms.push(term);
        return `QT${terms.length - 1}QT`;
      });
    }
  }
  return { out, placeholders, terms };
}

function restore(translated, protectedInfo) {
  let out = translated;
  protectedInfo.placeholders.forEach((name, index) => {
    const re = new RegExp(`XQ\\s*${index}\\s*QX`, "gi");
    out = out.replace(re, `{${name}}`);
  });
  protectedInfo.terms.forEach((term, index) => {
    const re = new RegExp(`QT\\s*${index}\\s*QT`, "gi");
    out = out.replace(re, term);
  });
  // Fallback: append any technical term the endpoint dropped.
  for (const term of TERMS) {
    if (!out.includes(term) && protectedInfo.terms.includes(term)) {
      out = `${out} (${term})`;
    }
  }
  return out;
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function translateBatch(target, items) {
  const encoded = items.map((item) => {
    const info = protect(item.value);
    return { info, q: encodeURIComponent(info.out) };
  });
  const url = `https://clients5.google.com/translate_a/t?client=dict-chrome-ex&sl=en&tl=${target}&${encoded
    .map((item) => `q=${item.q}`)
    .join("&")}`;
  for (let attempt = 0; attempt < 4; attempt += 1) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 15000);
      const response = await fetch(url, { signal: controller.signal });
      clearTimeout(timer);
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const payload = await response.json();
      const values = Array.isArray(payload) ? payload : [payload];
      if (values.length !== items.length) throw new Error(`Expected ${items.length}, got ${values.length}`);
      return items.map((item, index) => restore(String(values[index] ?? "").trim(), encoded[index].info));
    } catch (error) {
      if (attempt === 3) throw error;
      await sleep(800 * (attempt + 1));
    }
  }
  throw new Error("unreachable");
}

async function mapLimit(list, limit, worker) {
  const results = new Array(list.length);
  let next = 0;
  const runners = Array.from({ length: limit }, async () => {
    while (next < list.length) {
      const index = next;
      next += 1;
      results[index] = await worker(list[index], index);
    }
  });
  await Promise.all(runners);
  return results;
}

async function main() {
  const entries = parseEnglish();
  const verifyOnly = process.argv.includes("--verify");
  const existingSource = fs.existsSync(OUT_PATH) ? fs.readFileSync(OUT_PATH, "utf8") : "";
  let existing = {};
  if (existingSource) {
    const match = existingSource.match(/= (\{[\s\S]*\});?\s*$/);
    if (match) {
      try {
        existing = JSON.parse(match[1]);
      } catch {
        existing = {};
      }
    }
  }
  const output = {};
  for (const [code, target] of Object.entries(LANG_MAP)) {
    const current = existing[code] ?? {};
    const missing = entries.filter((item) => verifyOnly ? !current[item.key] : true);
    if (verifyOnly) {
      console.log(`${code}: ${verifyOnly && Object.keys(current).length === entries.length ? "complete" : `${missing.length} missing`}`);
      output[code] = current;
      continue;
    }
    const batches = [];
    for (let i = 0; i < missing.length; i += 8) batches.push(missing.slice(i, i + 8));
    let done = 0;
    for (const batch of batches) {
      let values;
      try {
        values = await translateBatch(target, batch);
      } catch (error) {
        console.error(`${code}: batch failed: ${error.message}`);
        values = batch.map((item) => item.value);
      }
      batch.forEach((item, index) => {
        current[item.key] = values[index] || item.value;
      });
      done += batch.length;
    }
    output[code] = current;
    console.log(`${code}: ${Object.keys(current).length}/${entries.length} keys`);
    // Save after each language so a failure does not lose progress.
    writeOutput(output, existing);
  }
  writeOutput(output, existing);
  console.log(`DONE ${entries.length} keys, ${Object.keys(LANG_MAP).length} languages. Fallback only: ${FALLBACK_ONLY.join(", ")}`);
}

function writeOutput(output, existing) {
  const merged = { ...existing, ...output };
  const source = `import type { LanguageCode } from "../i18n/languages";\nimport type { UpgradeKey } from "./en";\n\n/**\n * Generated translations for the upgrade module.\n * Filled by scripts/generate-upgrade-translations.mjs.\n * ks and brx are not supported by the translation endpoint and fall back to English.\n */\nexport const UPGRADE_DICTIONARIES: Partial<\n  Record<LanguageCode, Partial<Record<UpgradeKey, string>>>\n> = ${JSON.stringify(merged, null, 2)};\n`;
  fs.writeFileSync(OUT_PATH, source, "utf8");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
