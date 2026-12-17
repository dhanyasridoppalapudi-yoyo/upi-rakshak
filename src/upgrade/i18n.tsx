import { useCallback } from "react";
import { useI18n } from "../i18n";
import type { LanguageCode } from "../i18n/languages";
import { enUpgrade, type UpgradeKey } from "./en";
import { UPGRADE_DICTIONARIES } from "./translations.generated";

export type { UpgradeKey };

/** True when the selected language has a complete upgrade dictionary. */
export function hasUpgradeTranslation(lang: LanguageCode): boolean {
  return lang === "en" || Boolean(UPGRADE_DICTIONARIES[lang]);
}

export function translateUpgrade(
  lang: LanguageCode,
  key: UpgradeKey,
  params?: Record<string, string | number>,
): string {
  const template = UPGRADE_DICTIONARIES[lang]?.[key] ?? enUpgrade[key] ?? key;
  if (!params) return template;
  return template.replace(/\{(\w+)\}/g, (whole, name: string) =>
    name in params ? String(params[name]) : whole,
  );
}

export function useUpgradeT() {
  const { lang } = useI18n();
  return useCallback(
    (key: UpgradeKey, params?: Record<string, string | number>) =>
      translateUpgrade(lang, key, params),
    [lang],
  );
}
