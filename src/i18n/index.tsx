import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { en, type TranslationKey } from "./dictionaries/en";
import { hi } from "./dictionaries/hi";
import { te } from "./dictionaries/te";
import { ta } from "./dictionaries/ta";
import { kn } from "./dictionaries/kn";
import { ml } from "./dictionaries/ml";
import { bn } from "./dictionaries/bn";
import { mr } from "./dictionaries/mr";
import { gu } from "./dictionaries/gu";
import { pa } from "./dictionaries/pa";
import { or } from "./dictionaries/or";
import { as } from "./dictionaries/as";
import { ur } from "./dictionaries/ur";
import { sa } from "./dictionaries/sa";
import { kok } from "./dictionaries/kok";
import { ks } from "./dictionaries/ks";
import { sd } from "./dictionaries/sd";
import { ne } from "./dictionaries/ne";
import { mni } from "./dictionaries/mni";
import { brx } from "./dictionaries/brx";
import { doi } from "./dictionaries/doi";
import { mai } from "./dictionaries/mai";
import { sat } from "./dictionaries/sat";
import {
  LANGUAGES,
  getLanguage,
  isLanguageCode,
  type LanguageCode,
  type LanguageMeta,
} from "./languages";

export type { TranslationKey };
export { LANGUAGES, getLanguage };

const STORAGE_KEY = "rakshak.language";

/** Central language registry: every language has a complete dictionary. */
export const DICTIONARIES: Record<LanguageCode, Record<TranslationKey, string>> = {
  en,
  hi,
  te,
  ta,
  kn,
  ml,
  bn,
  mr,
  gu,
  pa,
  or,
  as,
  ur,
  sa,
  kok,
  ks,
  sd,
  ne,
  mni,
  brx,
  doi,
  mai,
  sat,
};

function detectInitialLanguage(): LanguageCode {
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (stored && isLanguageCode(stored)) return stored;
  } catch {
    // localStorage can be unavailable in private mode.
  }
  const candidates = navigator.languages?.length ? navigator.languages : [navigator.language];
  for (const candidate of candidates) {
    const short = candidate.split("-")[0].toLowerCase();
    if (isLanguageCode(short)) return short;
  }
  return "en";
}

export function translate(
  lang: LanguageCode,
  key: TranslationKey,
  params?: Record<string, string | number>,
): string {
  const template = DICTIONARIES[lang]?.[key] ?? en[key] ?? key;
  if (!params) return template;
  return template.replace(/\{(\w+)\}/g, (whole, name: string) =>
    name in params ? String(params[name]) : whole,
  );
}

interface I18nContextValue {
  lang: LanguageCode;
  language: LanguageMeta;
  setLanguage: (code: LanguageCode) => void;
  t: (key: TranslationKey, params?: Record<string, string | number>) => string;
  isRtl: boolean;
}

const I18nContext = createContext<I18nContextValue | null>(null);

export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLang] = useState<LanguageCode>(detectInitialLanguage);
  const language = useMemo(() => getLanguage(lang), [lang]);

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = language.dir;
    try {
      window.localStorage.setItem(STORAGE_KEY, lang);
    } catch {
      // Ignore storage failures; the language still applies for this session.
    }
  }, [lang, language.dir]);

  const setLanguage = useCallback((code: LanguageCode) => setLang(code), []);
  const t = useCallback(
    (key: TranslationKey, params?: Record<string, string | number>) =>
      translate(lang, key, params),
    [lang],
  );

  const value = useMemo<I18nContextValue>(
    () => ({ lang, language, setLanguage, t, isRtl: language.dir === "rtl" }),
    [lang, language, setLanguage, t],
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nContextValue {
  const value = useContext(I18nContext);
  if (!value) throw new Error("useI18n must be used inside I18nProvider");
  return value;
}
