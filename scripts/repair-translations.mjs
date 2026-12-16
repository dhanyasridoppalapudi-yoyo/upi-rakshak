// Repairs and completes language dictionaries.
// - keeps valid existing strings,
// - re-translates missing or invalid entries with robust XQ<number>QX tokens,
// - checks placeholders, technical terms and broken tokens.
//
// Usage: node scripts/repair-translations.mjs [--code ta]
//        node scripts/repair-translations.mjs --verify   (checks only, no network)
import fs from "node:fs";
import path from "node:path";
import https from "node:https";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const DICT_DIR = path.join(ROOT, "src", "i18n", "dictionaries");

const ENDPOINT_CODES = {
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

const CHECK_TERMS = ["UPI", "QR", "KYC", "OTP", "PIN", "CVV", "1930"];
const PROTECT_TERMS = [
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
].sort((a, b) => b.length - a.length);

const DIGIT_STARTS = [
  0x30, 0x660, 0x6f0, 0x966, 0x9e6, 0xa66, 0xae6, 0xb66, 0xbe6, 0xc66, 0xce6, 0xd66, 0x1c50,
  0xabf0,
];

function digitValue(char) {
  const code = char.codePointAt(0);
  for (const start of DIGIT_STARTS) {
    if (code >= start && code <= start + 9) return code - start;
  }
  return null;
}

function toAsciiNumber(digits) {
  let out = "";
  for (const char of digits) {
    const value = digitValue(char);
    if (value === null) return null;
    out += String(value);
  }
  return out;
}

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function protect(source) {
  const restore = new Map();
  let text = source;
  let nextPlaceholder = 0;
  let nextTerm = 100;
  text = text.replace(/\{(\w+)\}/g, (_whole, name) => {
    const token = `XQ${nextPlaceholder}QX`;
    restore.set(nextPlaceholder, `{${name}}`);
    nextPlaceholder += 1;
    return token;
  });
  for (const term of PROTECT_TERMS) {
    const re = new RegExp(escapeRegExp(term), "g");
    if (!re.test(text)) continue;
    re.lastIndex = 0;
    const id = nextTerm;
    let used = false;
    text = text.replace(re, () => {
      used = true;
      return `XQ${id}QX`;
    });
    if (used) {
      restore.set(id, term);
      nextTerm += 1;
    }
  }
  return { text, restore };
}

function restoreText(translated, restore) {
  return translated.replace(/XQ([\p{Nd}]+)QX/gu, (whole, digits) => {
    const id = toAsciiNumber(digits);
    if (id === null) return whole;
    const key = Number.parseInt(id, 10);
    return restore.has(key) ? restore.get(key) : whole;
  });
}

function placeholders(text) {
  return Array.from(text.matchAll(/\{(\w+)\}/g), (m) => m[1]).sort();
}

function hasBrokenToken(text) {
  return /\{\d/.test(text) || /XQ\s*[\p{Nd}]/iu.test(text);
}

function isValidTranslation(key, value, english) {
  if (typeof value !== "string" || !value.trim()) return false;
  if (hasBrokenToken(value)) return false;
  if (placeholders(value).join("|") !== placeholders(english[key]).join("|")) return false;
  for (const term of CHECK_TERMS) {
    if (english[key].includes(term) && !value.includes(term)) return false;
  }
  return true;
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

async function translateRaw(text, target) {
  const url =
    "https://clients5.google.com/translate_a/t?client=dict-chrome-ex&sl=en&tl=" +
    encodeURIComponent(target) +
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
        // retry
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

async function translateEntry(key, source, target) {
  let lastValue = "";
  for (let attempt = 0; attempt < 6; attempt++) {
    const { text, restore } = protect(source);
    try {
      const raw = await translateRaw(text, target);
      const restored = restoreText(raw, restore).trim();
      lastValue = restored;
      if (isValidTranslation(key, restored, { [key]: source })) return restored;
      const missingTerms = CHECK_TERMS.filter(
        (term) => source.includes(term) && !restored.includes(term),
      );
      if (
        restored &&
        !hasBrokenToken(restored) &&
        placeholders(restored).join("|") === placeholders(source).join("|") &&
        missingTerms.length > 0
      ) {
        // Keep the translation and add dropped technical terms once.
        const fixed = `${restored} (${missingTerms.join(", ")})`;
        if (isValidTranslation(key, fixed, { [key]: source })) return fixed;
      }
    } catch {
      // retry
    }
    await sleep(400 + attempt * 250);
  }
  // Final fallback without protection: only placeholders are checked.
  try {
    const raw = await translateRaw(source, target);
    const restored = raw.trim();
    const missing = CHECK_TERMS.filter((term) => source.includes(term) && !restored.includes(term));
    const fixed = missing.length ? `${restored} (${missing.join(", ")})` : restored;
    if (isValidTranslation(key, fixed, { [key]: source })) return fixed;
    return fixed;
  } catch {
    return lastValue;
  }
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

async function processLanguage(code, en, verifyOnly) {
  const filePath = path.join(DICT_DIR, `${code}.ts`);
  if (!fs.existsSync(filePath)) {
    console.log(`[${code}] file missing, skipped`);
    return { code, missing: 0, invalid: 0, repaired: 0, skipped: true };
  }
  let existing = {};
  try {
    existing = await loadTsExport(filePath, code);
  } catch (error) {
    console.log(`[${code}] could not load existing file: ${error.message}`);
    existing = {};
  }
  const englishKeys = Object.keys(en);
  const invalidKeys = englishKeys.filter(
    (key) => !isValidTranslation(key, existing[key], en),
  );
  if (invalidKeys.length === 0) {
    console.log(`[${code}] valid (${englishKeys.length} keys)`);
    return { code, invalid: 0, repaired: 0 };
  }
  console.log(`[${code}] ${invalidKeys.length} missing/invalid entries`);
  if (verifyOnly) {
    for (const key of invalidKeys.slice(0, 12)) {
      console.log(`  - ${key}: ${JSON.stringify(existing[key] || "").slice(0, 110)}`);
    }
    return { code, invalid: invalidKeys.length, repaired: 0 };
  }
  const target = ENDPOINT_CODES[code] ?? code;
  const merged = { ...existing };
  let repaired = 0;
  let cursor = 0;
  const worker = async () => {
    while (cursor < invalidKeys.length) {
      const index = cursor;
      cursor += 1;
      const key = invalidKeys[index];
      const value = await translateEntry(key, en[key], target);
      if (isValidTranslation(key, value, en)) repaired += 1;
      else console.log(`  ! still invalid ${code}.${key}: ${JSON.stringify(value).slice(0, 120)}`);
      merged[key] = value;
      await sleep(70);
    }
  };
  await Promise.all([worker(), worker()]);
  const ordered = englishKeys.map((key) => [key, merged[key] ?? en[key]]);
  fs.writeFileSync(filePath, renderDictionary(code, ordered));
  console.log(`[${code}] repaired ${repaired}/${invalidKeys.length}, wrote ${ordered.length} keys`);
  return { code, invalid: invalidKeys.length, repaired };
}

async function main() {
  const args = process.argv.slice(2);
  const verifyOnly = args.includes("--verify");
  const codeIndex = args.indexOf("--code");
  const onlyCode = codeIndex >= 0 ? args[codeIndex + 1] : null;
  const en = await loadTsExport(path.join(DICT_DIR, "en.ts"), "en");
  const codes = onlyCode ? [onlyCode] : Object.keys(ENDPOINT_CODES).filter((code) => fs.existsSync(path.join(DICT_DIR, `${code}.ts`)));
  const summary = [];
  for (const code of codes) {
    summary.push(await processLanguage(code, en, verifyOnly));
  }
  console.log("summary:", JSON.stringify(summary));
}

main().catch((error) => {
  console.error("repair failed:", error);
  process.exit(1);
});
