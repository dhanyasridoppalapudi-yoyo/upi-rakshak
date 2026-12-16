// Dev tool: builds the language dictionaries from the English source strings.
// It uses a free public translation endpoint for the initial draft, protects
// placeholders and technical terms (UPI, QR, KYC, OTP, PIN, CVV, 1930), and
// writes one TypeScript dictionary file per language.
//
// Usage:
//   node scripts/generate-translations.mjs                 # all supported languages + missing hi/te keys
//   node scripts/generate-translations.mjs --test          # small test, prints results
//   node scripts/generate-translations.mjs --code ta       # one language
import fs from "node:fs";
import path from "node:path";
import https from "node:https";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const DICT_DIR = path.join(ROOT, "src", "i18n", "dictionaries");

const ENDPOINT_CODES = {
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

const TERMS = [
  "cybercrime.gov.in",
  "UPI Rakshak",
  "UPI RAKSHAK",
  "UPI PIN",
  "UPI ID",
  "QR code",
  "UPI",
  "QR",
  "KYC",
  "OTP",
  "PIN",
  "CVV",
  "ATM PIN",
  "ATM",
  "1930",
  "SMS",
  "WhatsApp",
  "NPCI",
  "RBI",
  "OCR",
  "PNG",
  "JPG",
  "WebP",
  "MB",
  "SBI",
  "HDFC",
  "ICICI",
  "KBC",
  "UPI",
].sort((a, b) => b.length - a.length);

const DIGIT_RANGES = [
  [0x30, 0], // ASCII
  [0x660, 0], // Arabic-Indic
  [0x6f0, 0], // Extended Arabic-Indic
  [0x966, 0], // Devanagari
  [0x9e6, 0], // Bengali
  [0xa66, 0], // Gurmukhi
  [0xae6, 0], // Gujarati
  [0xb66, 0], // Oriya
  [0xbe6, 0], // Tamil
  [0xc66, 0], // Telugu
  [0xce6, 0], // Kannada
  [0xd66, 0], // Malayalam
  [0x1c50, 0], // Ol Chiki
  [0xabf0, 0], // Meetei Mayek
];

function normaliseDigits(text) {
  let out = "";
  for (const char of text) {
    const code = char.codePointAt(0);
    let replaced = char;
    for (const [start] of DIGIT_RANGES) {
      if (code >= start && code <= start + 9) {
        replaced = String(code - start);
        break;
      }
    }
    out += replaced;
  }
  return out;
}

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** Replace placeholders and technical terms with numeric brace tokens. */
function protect(source) {
  const restore = new Map();
  let text = source;
  let nextPlaceholder = 0;
  let nextTerm = 100;
  // Placeholders first, so terms inside placeholders are not touched.
  text = text.replace(/\{(\w+)\}/g, (_whole, name) => {
    const token = `{${nextPlaceholder}}`;
    restore.set(nextPlaceholder, `{${name}}`);
    nextPlaceholder += 1;
    return token;
  });
  for (const term of TERMS) {
    const re = new RegExp(escapeRegExp(term), "g");
    if (!re.test(text)) continue;
    re.lastIndex = 0;
    const id = nextTerm;
    let used = false;
    text = text.replace(re, () => {
      used = true;
      return `{${id}}`;
    });
    if (used) {
      restore.set(id, term);
      nextTerm += 1;
    }
  }
  return { text, restore };
}

function restoreText(translated, restore) {
  const normalised = normaliseDigits(translated);
  return normalised.replace(/\{(\d+)\}/g, (whole, digits) => {
    const id = Number.parseInt(digits, 10);
    return restore.has(id) ? restore.get(id) : whole;
  });
}

function hasUnrestoredToken(text) {
  return /\{\d+\}/.test(text);
}

function get(url) {
  return new Promise((resolve) => {
    const req = https.get(
      url,
      { headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64)" }, timeout: 25000 },
      (res) => {
        let data = "";
        res.setEncoding("utf8");
        res.on("data", (chunk) => (data += chunk));
        res.on("end", () => resolve({ status: res.statusCode, body: data }));
      },
    );
    req.on("timeout", () => {
      req.destroy();
      resolve({ status: 0, body: "TIMEOUT" });
    });
    req.on("error", (error) => resolve({ status: 0, body: error.message }));
  });
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function translateRaw(text, targetCode) {
  const url =
    "https://clients5.google.com/translate_a/t?client=dict-chrome-ex&sl=en&tl=" +
    encodeURIComponent(targetCode) +
    "&q=" +
    encodeURIComponent(text);
  let wait = 1000;
  for (let attempt = 0; attempt < 6; attempt++) {
    const response = await get(url);
    if (response.status === 200) {
      try {
        const parsed = JSON.parse(response.body);
        if (Array.isArray(parsed)) return parsed.join("");
        if (typeof parsed === "string") return parsed;
        if (parsed && typeof parsed === "object" && Array.isArray(parsed.sentences)) {
          return parsed.sentences.map((s) => s.trans || "").join("");
        }
      } catch {
        // Fall through to retry.
      }
    }
    if (response.status === 429 || response.status >= 500 || response.status === 0) {
      await sleep(wait);
      wait = Math.min(wait * 2, 15000);
      continue;
    }
    break;
  }
  throw new Error(`translate failed (${response.status})`);
}

async function translateLine(source, targetCode) {
  let lastError;
  let lastRestored = source;
  let lastMissingTerms = [];
  for (let attempt = 0; attempt < 3; attempt++) {
    const { text, restore } = protect(source);
    try {
      const translated = await translateRaw(text, targetCode);
      const restored = restoreText(translated, restore).trim();
      lastRestored = restored;
      if (!restored || hasUnrestoredToken(restored)) {
        lastError = new Error(`unrestored token: ${restored.slice(0, 80)}`);
        await sleep(500);
        continue;
      }
      const missingPlaceholder = [...restore.entries()].some(
        ([id, original]) => id < 100 && !restored.includes(original),
      );
      if (missingPlaceholder) {
        lastError = new Error(`missing placeholder: ${restored.slice(0, 80)}`);
        await sleep(500);
        continue;
      }
      lastMissingTerms = [...restore.entries()]
        .filter(([id, original]) => id >= 100 && !restored.includes(original))
        .map(([, original]) => original);
      if (lastMissingTerms.length > 0) {
        lastError = new Error(`missing terms ${lastMissingTerms.join(",")}: ${restored.slice(0, 80)}`);
        await sleep(400);
        continue;
      }
      return restored;
    } catch (error) {
      lastError = error;
      await sleep(800);
    }
  }
  if (lastRestored && !hasUnrestoredToken(lastRestored)) {
    // Rare fallback: keep the translation and add any dropped technical term.
    const suffix = lastMissingTerms.length
      ? ` (${[...new Set(lastMissingTerms)].join(", ")})`
      : "";
    console.warn(`fallback ${targetCode}: ${lastError?.message ?? ""}`);
    return lastRestored + suffix;
  }
  throw lastError ?? new Error("translation failed");
}

async function translateBatch(entries, targetCode, concurrency = 1) {
  // Translate one entry at a time for reliability; small delay between calls.
  const results = new Array(entries.length);
  let cursor = 0;
  const workers = Array.from({ length: concurrency }, async () => {
    while (cursor < entries.length) {
      const index = cursor;
      cursor += 1;
      const [key, source] = entries[index];
      results[index] = [key, await translateLine(source, targetCode)];
      await sleep(60);
    }
  });
  await Promise.all(workers);
  return results;
}

async function loadTsExport(filePath, exportName) {
  const bundled = await build({
    entryPoints: [filePath],
    bundle: true,
    write: false,
    format: "esm",
    platform: "node",
    logLevel: "silent",
  });
  const code = bundled.outputFiles[0].text;
  const dataUrl = `data:text/javascript;base64,${Buffer.from(code).toString("base64")}`;
  const module = await import(dataUrl);
  return module[exportName];
}

function renderDictionary(exportName, entries) {
  const lines = [
    'import type { TranslationKey } from "./en";',
    "",
    `export const ${exportName}: Record<TranslationKey, string> = {`,
  ];
  for (const [key, value] of entries) {
    lines.push(`  ${JSON.stringify(key)}: ${JSON.stringify(value)},`);
  }
  lines.push("};", "");
  return lines.join("\n");
}

async function main() {
  const args = process.argv.slice(2);
  const testMode = args.includes("--test");
  const codeArgIndex = args.indexOf("--code");
  const onlyCode = codeArgIndex >= 0 ? args[codeArgIndex + 1] : null;
  const force = args.includes("--force");

  const en = await loadTsExport(path.join(DICT_DIR, "en.ts"), "en");
  const englishKeys = Object.keys(en);

  if (testMode) {
    const sampleKeys = [
      "app.tagline",
      "checker.message.charCount",
      "rules.credential_otp_request.explanation",
      "qrSummary.amount_mismatch",
      "result.thresholds",
      "voice.input.help",
      "feedback.desc",
    ];
    for (const code of ["ta", "sat", "ur", "mai"]) {
      for (const key of sampleKeys) {
        const translated = await translateLine(en[key], ENDPOINT_CODES[code] ?? code);
        console.log(code, key, "=>", translated);
      }
    }
    return;
  }

  // 1. Fill missing keys in Hindi and Telugu without touching existing values.
  for (const [code, exportName] of [
    ["hi", "hi"],
    ["te", "te"],
  ]) {
    if (onlyCode && onlyCode !== code) continue;
    const filePath = path.join(DICT_DIR, `${code}.ts`);
    const existing = await loadTsExport(filePath, exportName);
    const missing = englishKeys.filter((key) => !existing[key] || !existing[key].trim());
    if (missing.length === 0) {
      console.log(`[${code}] complete, nothing to add`);
      continue;
    }
    console.log(`[${code}] translating ${missing.length} new keys`);
    const translated = await translateBatch(
      missing.map((key) => [key, en[key]]),
      code === "hi" ? "hi" : "te",
      1,
    );
    let fileText = fs.readFileSync(filePath, "utf8").replace(/\n};\s*$/, "\n");
    for (const [key, value] of translated) {
      fileText += `  ${JSON.stringify(key)}: ${JSON.stringify(value)},\n`;
    }
    fileText += "};\n";
    fs.writeFileSync(filePath, fileText);
    console.log(`[${code}] added ${translated.length} keys`);
  }

  // 2. Build complete dictionaries for the supported languages.
  const codes = onlyCode
    ? Object.keys(ENDPOINT_CODES).filter((code) => code === onlyCode)
    : Object.keys(ENDPOINT_CODES);

  for (const code of codes) {
    const filePath = path.join(DICT_DIR, `${code}.ts`);
    let existing = {};
    if (!force && fs.existsSync(filePath)) {
      existing = await loadTsExport(filePath, code);
    }
    const missing = englishKeys.filter((key) => !existing[key] || !existing[key].trim());
    if (missing.length === 0) {
      console.log(`[${code}] complete (${englishKeys.length} keys)`);
      continue;
    }
    console.log(`[${code}] translating ${missing.length} keys via ${ENDPOINT_CODES[code]}`);
    const translated = await translateBatch(
      missing.map((key) => [key, en[key]]),
      ENDPOINT_CODES[code],
      2,
    );
    const merged = new Map(Object.entries(existing));
    for (const [key, value] of translated) merged.set(key, value);
    const ordered = englishKeys.map((key) => [key, merged.get(key) ?? en[key]]);
    fs.writeFileSync(filePath, renderDictionary(code, ordered));
    console.log(`[${code}] wrote ${ordered.length} keys`);
  }
}

main().catch((error) => {
  console.error("translation generator failed:", error);
  process.exit(1);
});
