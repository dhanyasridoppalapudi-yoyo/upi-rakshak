import { describe, expect, it } from "vitest";
import { en, type TranslationKey } from "./dictionaries/en";
import { DICTIONARIES, LANGUAGES, translate } from "./index";
import { ALL_RULE_IDS, COMBO_IDS } from "../engine";
import { QR_RULE_IDS } from "../engine/rules";

const PLACEHOLDER_RE = /\{(\w+)\}/g;
function placeholders(text: string): string[] {
  return Array.from(text.matchAll(PLACEHOLDER_RE), (m) => m[1]).sort();
}

const SCRIPT_PATTERNS: Record<string, RegExp> = {
  hi: /[\u0900-\u097F]/,
  mr: /[\u0900-\u097F]/,
  sa: /[\u0900-\u097F]/,
  kok: /[\u0900-\u097F]/,
  brx: /[\u0900-\u097F]/,
  doi: /[\u0900-\u097F]/,
  mai: /[\u0900-\u097F]/,
  ne: /[\u0900-\u097F]/,
  te: /[\u0C00-\u0C7F]/,
  ta: /[\u0B80-\u0BFF]/,
  kn: /[\u0C80-\u0CFF]/,
  ml: /[\u0D00-\u0D7F]/,
  bn: /[\u0980-\u09FF]/,
  as: /[\u0980-\u09FF]/,
  mni: /[\uABC0-\uABFF\u0980-\u09FF]/,
  gu: /[\u0A80-\u0AFF]/,
  pa: /[\u0A00-\u0A7F]/,
  or: /[\u0B00-\u0B7F]/,
  ur: /[\u0600-\u06FF]/,
  ks: /[\u0600-\u06FF]/,
  sd: /[\u0600-\u06FF]/,
  sat: /[\u1C50-\u1C7F]/,
};

describe("translations", () => {
  const englishKeys = Object.keys(en) as TranslationKey[];
  const nonEnglishCodes = LANGUAGES.filter((language) => language.code !== "en").map(
    (language) => language.code,
  );

  it("ships English plus all 22 scheduled Indian languages, all complete", () => {
    expect(LANGUAGES).toHaveLength(23);
    expect(nonEnglishCodes).toHaveLength(22);
    expect(LANGUAGES.every((language) => language.status === "complete")).toBe(true);
    expect(Object.keys(DICTIONARIES)).toHaveLength(23);
    for (const language of LANGUAGES) {
      expect(DICTIONARIES[language.code], `missing dictionary ${language.code}`).toBeTruthy();
    }
  });

  it("has every English key translated in every language, with no blank or broken values", () => {
    for (const code of nonEnglishCodes) {
      const dictionary = DICTIONARIES[code];
      const missing = englishKeys.filter((key) => !dictionary[key] || !dictionary[key].trim());
      expect(missing, `${code} has missing translations`).toEqual([]);
      for (const key of englishKeys) {
        const value = dictionary[key];
        expect(value, `${code}.${key} has a broken token`).not.toMatch(/\{\d/);
        expect(value, `${code}.${key} has an unreplaced marker`).not.toMatch(/XQ\s*\p{Nd}/iu);
      }
    }
  });

  it("keeps placeholders identical and technical terms intact in every language", () => {
    for (const code of nonEnglishCodes) {
      const dictionary = DICTIONARIES[code];
      for (const key of englishKeys) {
        const value = dictionary[key];
        expect(placeholders(value), `${code}.${key} placeholders`).toEqual(placeholders(en[key]));
        for (const term of ["UPI", "QR", "KYC", "OTP", "PIN", "CVV", "1930"]) {
          if (en[key].includes(term)) {
            expect(value, `${code}.${key} should keep ${term}`).toContain(term);
          }
        }
      }
    }
  });

  it("uses the native script of each language in the interface", () => {
    for (const code of nonEnglishCodes) {
      const dictionary = DICTIONARIES[code];
      const pattern = SCRIPT_PATTERNS[code];
      expect(pattern, `missing script pattern for ${code}`).toBeTruthy();
      const values = englishKeys.map((key) => dictionary[key]);
      const nativeCount = values.filter((value) => pattern.test(value)).length;
      expect(
        nativeCount / values.length,
        `${code} should use its native script in most strings`,
      ).toBeGreaterThan(0.75);
    }
  });

  it("has entries for every engine rule, QR rule, combo, recommendation and unverified note", () => {
    const keys = Object.keys(en) as string[];
    for (const ruleId of Array.from(new Set([...ALL_RULE_IDS, ...QR_RULE_IDS]))) {
      for (const part of ["title", "explanation"]) {
        const key = `rules.${ruleId}.${part}` as TranslationKey;
        expect(keys, `missing ${key}`).toContain(key);
        for (const code of nonEnglishCodes) {
          expect(DICTIONARIES[code][key]?.trim(), `${code}.${key}`).toBeTruthy();
        }
      }
    }
    for (const comboId of COMBO_IDS) {
      expect(keys).toContain(`combos.${comboId}.title`);
      expect(keys).toContain(`combos.${comboId}.explanation`);
    }
    for (const key of keys.filter((k) => k.startsWith("rec.") || k.startsWith("unverified."))) {
      for (const code of nonEnglishCodes) {
        expect(DICTIONARIES[code][key as TranslationKey]?.trim(), `${code}.${key}`).toBeTruthy();
      }
    }
  });

  it("does not fall back to English for normal interface sentences", () => {
    const sentenceKeys = englishKeys.filter((key) => en[key].length > 24);
    for (const code of nonEnglishCodes) {
      const identical = sentenceKeys.filter(
        (key) => DICTIONARIES[code][key].trim() === en[key].trim(),
      );
      expect(
        identical.length,
        `${code} has ${identical.length} untranslated sentences: ${identical.slice(0, 5).join(", ")}`,
      ).toBeLessThanOrEqual(8);
    }
  });

  it("interpolates parameters and keeps label lookups working", () => {
    for (const code of LANGUAGES.map((language) => language.code)) {
      const count = translate(code, "checker.message.charCount", { count: 42 });
      expect(count).toContain("42");
      const mismatch = translate(code, "qrSummary.amount_mismatch", {
        qrAmount: "₹250",
        claimAmount: "₹100",
      });
      expect(mismatch).toContain("₹250");
      expect(mismatch).toContain("₹100");
    }
    expect(translate("en", "unverified.UNVERIFIED_UPI_UNKNOWN", {
      handle: "newbank",
      id: "ravi@newbank",
    })).toContain("ravi@newbank");
  });
});
