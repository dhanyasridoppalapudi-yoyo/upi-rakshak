// Entry point that bundles the existing fraud engine for the browser extension.
// The extension reuses the same rules, scoring and English labels as the website.
import { analyzeMessage } from "../engine";
import { en, type TranslationKey } from "../i18n/dictionaries/en";

export { analyzeMessage };

export function label(key: string, params?: Record<string, string | number>): string {
  const template = (en as Record<string, string>)[key as TranslationKey] ?? key;
  if (!params) return template;
  return template.replace(/\{(\w+)\}/g, (whole, name: string) =>
    name in params ? String(params[name]) : whole,
  );
}
