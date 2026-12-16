export type LanguageCode =
  | "en"
  | "hi"
  | "te"
  | "ta"
  | "kn"
  | "ml"
  | "bn"
  | "mr"
  | "gu"
  | "pa"
  | "or"
  | "as"
  | "ur"
  | "sa"
  | "kok"
  | "ks"
  | "sd"
  | "ne"
  | "mni"
  | "brx"
  | "doi"
  | "mai"
  | "sat";

export type TranslationStatus = "complete" | "partial";

export interface LanguageMeta {
  code: LanguageCode;
  nativeName: string;
  englishName: string;
  script: string;
  dir: "ltr" | "rtl";
  status: TranslationStatus;
}

export const LANGUAGES: LanguageMeta[] = [
  { code: "en", nativeName: "English", englishName: "English", script: "Latin", dir: "ltr", status: "complete" },
  { code: "hi", nativeName: "हिन्दी", englishName: "Hindi", script: "Devanagari", dir: "ltr", status: "complete" },
  { code: "te", nativeName: "తెలుగు", englishName: "Telugu", script: "Telugu", dir: "ltr", status: "complete" },
  { code: "ta", nativeName: "தமிழ்", englishName: "Tamil", script: "Tamil", dir: "ltr", status: "complete" },
  { code: "kn", nativeName: "ಕನ್ನಡ", englishName: "Kannada", script: "Kannada", dir: "ltr", status: "complete" },
  { code: "ml", nativeName: "മലയാളം", englishName: "Malayalam", script: "Malayalam", dir: "ltr", status: "complete" },
  { code: "bn", nativeName: "বাংলা", englishName: "Bengali", script: "Bengali", dir: "ltr", status: "complete" },
  { code: "mr", nativeName: "मराठी", englishName: "Marathi", script: "Devanagari", dir: "ltr", status: "complete" },
  { code: "gu", nativeName: "ગુજરાતી", englishName: "Gujarati", script: "Gujarati", dir: "ltr", status: "complete" },
  { code: "pa", nativeName: "ਪੰਜਾਬੀ", englishName: "Punjabi", script: "Gurmukhi", dir: "ltr", status: "complete" },
  { code: "or", nativeName: "ଓଡ଼ିଆ", englishName: "Odia", script: "Odia", dir: "ltr", status: "complete" },
  { code: "as", nativeName: "অসমীয়া", englishName: "Assamese", script: "Bengali", dir: "ltr", status: "complete" },
  { code: "ur", nativeName: "اردو", englishName: "Urdu", script: "Perso-Arabic", dir: "rtl", status: "complete" },
  { code: "sa", nativeName: "संस्कृतम्", englishName: "Sanskrit", script: "Devanagari", dir: "ltr", status: "complete" },
  { code: "kok", nativeName: "कोंकणी", englishName: "Konkani", script: "Devanagari", dir: "ltr", status: "complete" },
  { code: "ks", nativeName: "کٲشُر", englishName: "Kashmiri", script: "Perso-Arabic", dir: "rtl", status: "complete" },
  { code: "sd", nativeName: "سنڌي", englishName: "Sindhi", script: "Perso-Arabic", dir: "rtl", status: "complete" },
  { code: "ne", nativeName: "नेपाली", englishName: "Nepali", script: "Devanagari", dir: "ltr", status: "complete" },
  { code: "mni", nativeName: "ꯃꯤꯇꯩꯂꯣꯟ", englishName: "Manipuri", script: "Meetei Mayek", dir: "ltr", status: "complete" },
  { code: "brx", nativeName: "बर'", englishName: "Bodo", script: "Devanagari", dir: "ltr", status: "complete" },
  { code: "doi", nativeName: "डोगरी", englishName: "Dogri", script: "Devanagari", dir: "ltr", status: "complete" },
  { code: "mai", nativeName: "मैथिली", englishName: "Maithili", script: "Devanagari", dir: "ltr", status: "complete" },
  { code: "sat", nativeName: "ᱥᱟᱱᱛᱟᱲᱤ", englishName: "Santali", script: "Ol Chiki", dir: "ltr", status: "complete" },
];

export const LANGUAGE_CODES = LANGUAGES.map((language) => language.code);

export function getLanguage(code: LanguageCode): LanguageMeta {
  return LANGUAGES.find((language) => language.code === code) ?? LANGUAGES[0];
}

export function isLanguageCode(value: string): value is LanguageCode {
  return LANGUAGES.some((language) => language.code === value);
}
