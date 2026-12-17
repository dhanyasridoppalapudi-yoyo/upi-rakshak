import { isNegatedMatch } from "./rules";
import type {
  Finding,
  IndicatorCategory,
  LanguageAnalysis,
  LanguageHit,
  RegionalPhrase,
  ScamType,
} from "./types";

interface RegionalRule {
  ruleId: string;
  indicator: IndicatorCategory;
  scamType: ScamType;
  points: number;
  languages: string[];
  patterns: RegExp[];
}

/**
 * Regional phrase rules. Rule IDs reuse existing engine rules so that the same
 * translations and explanations apply. The engine skips a rule when an existing
 * finding already uses the same rule ID, so nothing is scored twice.
 *
 * Detection is implemented and tested for English, Hindi, Telugu, Tamil,
 * Kannada, Malayalam, Bengali and Marathi, including common code-mixed lines.
 */
const REGIONAL_RULES: RegionalRule[] = [
  {
    ruleId: "urgency_account_block",
    indicator: "urgency",
    scamType: "fake_kyc",
    points: 14,
    languages: ["ta", "kn", "ml", "bn", "mr", "hi", "te"],
    patterns: [
      /(?:உங்கள்\s+)?கணக்கு.{0,30}(?:முடக்கப்படும்|முடக்கப்பட|நிறுத்தப்படும்|மூடப்படும்|உறையவைக்கப்படும்)/giu,
      /ಖಾತೆ.{0,30}(?:ನಿರ್ಬಂಧಿಸಲಾಗುತ್ತದೆ|ನಿರ್ಬಂಧಿಸಲಾಗಿದೆ|ನಿಲ್ಲಿಸಲಾಗುತ್ತದೆ|ಮುಚ್ಚಲಾಗುತ್ತದೆ|ಬ್ಲಾಕ್\s*(?:ಆಗುತ್ತದೆ|ಆಗಿದೆ))/giu,
      /(?:നിങ്ങളുടെ\s+)?അക്കൗണ്ട്.{0,30}(?:ബ്ലോക്ക്\s*ചെയ്യും|ബ്ലോക്ക്\s*ആകും|നിർത്തലാക്കും|അടയ്ക്കും)/giu,
      /(?:আপনার\s+)?(?:অ্যাকাউন্ট|অ্যাকাউন্টটি|খাতা).{0,30}(?:ব্লক\s*(?:হবে|করা\s*হবে|হয়ে\s*যাবে)|বন্ধ\s*(?:হবে|করা\s*হবে)|স্থগিত\s*(?:হবে|করা\s*হবে))/giu,
      /(?:तुमचे|तुमचा)\s+खाते.{0,30}(?:ब्लॉक|बंद|स्थगित|गोठव)/giu,
      /account.{0,25}(?:block\s*(?:avutundi|avuthundi|avutundhi|agutte|aagutte|aagum|avum|hobe|hoil|ho\s*jayega|ho\s*jayegi|hoga|hogi)|block\s+ho\s*(?:jayega|jayegi|jaega))/giu,
    ],
  },
  {
    ruleId: "fake_kyc_request",
    indicator: "fake_kyc",
    scamType: "fake_kyc",
    points: 10,
    languages: ["hi", "te", "ta", "kn", "ml", "bn", "mr"],
    patterns: [
      /kyc.{0,25}(?:update|verify|complete|link|cheyyandi|cheyandi|chey|karo|kijiye|karun|madbeku|venum|cheyyuka|korte\s*hobe|karna|karo\s*please)/giu,
      /(?:update|verify|complete).{0,20}kyc.{0,20}(?:karo|kijiye|cheyyandi|cheyandi|madbeku|venum|korte\s*hobe)/giu,
      /(?:केवाईसी|केवायसी).{0,25}(?:अपडेट|अपडेट करें|सत्यापित|पूरा)\s*(?:करें|करो|किजिए|कीजिए)?/giu,
      /కేవైసీ.{0,25}(?:నవీకరించండి|అప్‌డేట్\s*చేయండి|పూర్తి\s*చేయండి)/giu,
      /கேஒய்சி.{0,25}(?:புதுப்பிக்க|சரிபார்க்க|முடிக்க)/giu,
      /ಕೆವೈಸಿ.{0,25}(?:ಅಪ್‌ಡೇಟ್|ನವೀಕರಿಸಿ|ಪರಿಶೀಲಿಸಿ)/giu,
    ],
  },
  {
    ruleId: "urgency_immediate_payment",
    indicator: "urgency",
    scamType: "suspicious_payment_request",
    points: 12,
    languages: ["ta", "kn", "ml", "bn", "mr", "hi", "te"],
    patterns: [
      /உடனே.{0,25}(?:பணம்|செலுத்த|அனுப்ப|செலுத்துங்கள்)/giu,
      /(?:பணம்|செலுத்த).{0,15}உடனே/giu,
      /ತಕ್ಷಣ.{0,25}(?:ಹಣ|ಪಾವತಿ|ಪಾವತಿಸಿ|ಕಳುಹಿಸಿ|ಹಾಕಿ)/giu,
      /ഉടൻ.{0,25}(?:പണം|അടയ്ക്ക|അയയ്ക്ക|നൽകുക)/giu,
      /(?:এখনই|তাড়াতাড়ি).{0,25}(?:টাকা|পেমেন্ট|পাঠান|দিন|পরিশোধ)/giu,
      /(?:लगेच|तातडीने|त्वरित).{0,25}(?:पैसे|पेमेंट|भरा|भरा|पाठवा|जमा)/giu,
      /(?:turant|jaldi|abhi|taka|tvarita|udane|ibbage).{0,20}(?:pay|payment|paise|money|bhugtan|transfer|send|karo|cheyyandi|kattiri|madi)/giu,
      /(?:pay|payment|paise|money|transfer|send).{0,20}(?:turant|jaldi|abhi|taka|tvarita|udane)/giu,
    ],
  },
  {
    ruleId: "credential_otp_request",
    indicator: "fake_kyc",
    scamType: "otp_pin_theft",
    points: 52,
    languages: ["hi", "te", "ta", "kn", "ml", "bn", "mr"],
    patterns: [
      /otp.{0,30}(?:share|send|tell|give|cheppandi|cheppu|pampandi|pampu|bhejo|bhej\s*do|batao|bata\s*do|karo|do|bhag|bheju|kudu|kodi|helu|heli|parayu|ayakkuka|nalkuka|pankiduka|bolun|pathan|din|shar|sanga|pathva|द्या|सांगा|पाठवा|शेअर\s*करा)/giu,
      /(?:share|send|tell|give|cheppandi|pampandi|bhejo|batao|karo|bhag|kodi|helu|parayu|ayakkuka|pankiduka|bolun|pathan|shar|sanga|pathva|भेजें|बताएं|शेअर\s*करा|सांगा).{0,30}(?:otp|one\s*time\s*password|verification\s*code)/giu,
      /otp.{0,25}(?:बताएं|बताओ|बताइए|भेजें|भेजिए|भेजो|शेयर\s*करें|शेयर\s*करो|दें|दीजिए|చెప్పండి|పంపండి|ఇవ్వండి|షేర్\s*చేయండి|சொல்லுங்கள்|அனுப்புங்கள்|பகிருங்கள்|ಹೇಳಿ|ಕಳುಹಿಸಿ|ಕೊಡಿ|ಹಂಚಿಕೊಳ್ಳಿ|പറയൂ|അയയ്ക്കൂ|നൽകൂ|പങ്കിടൂ|বলুন|পাঠান|দিন|শেয়ার\s*করুন|सांगा|पाठवा|द्या|शेअर\s*करा)/giu,
      /otp.{0,25}(?:பகிர|சொல்ல|அனுப்ப|கொடு)/giu,
      /otp.{0,25}(?:ಹಂಚಿಕೊ|ಹೇಳಿ|ಕಳುಹಿಸ|ಕೊಡಿ)/giu,
      /otp.{0,25}(?:പങ്കിട|പറയൂ|അയയ്ക്ക|നൽകൂ)/giu,
      /otp.{0,25}(?:শেয়ার|বলুন|পাঠান|দিন)/giu,
      /otp.{0,25}(?:शेअर|सांगा|पाठवा|द्या)/giu,
    ],
  },
  {
    ruleId: "credential_upi_pin_share",
    indicator: "fake_kyc",
    scamType: "otp_pin_theft",
    points: 52,
    languages: ["hi", "te", "ta", "kn", "ml", "bn", "mr"],
    patterns: [
      /(?:upi[\s-]?pin|m-?pin|पिन|పిన్).{0,25}(?:share|send|tell|give|bhejo|batao|cheppandi|pampandi|karo|do|bhag|kodi|helu|parayu|ayakkuka|pankiduka|bolun|pathan|shar|sanga|pathva|पाठवा|सांगा|शेअर)/giu,
      /(?:share|send|tell|give|bhejo|batao|cheppandi|pampandi|karo|kodi|helu|parayu|ayakkuka|pankiduka|pathva|भेजें|बताएं|शेअर\s*करा).{0,25}(?:upi[\s-]?pin|m-?pin|पिन|పిన్)/giu,
      /(?:upi[\s-]?pin|m-?pin|pin|पिन|పిన్).{0,25}(?:பகிர|சொல்ல|அனுப்ப|ಹಂಚಿಕೊ|ಹೇಳಿ|പങ്കിട|പറയൂ|শেয়ার|বলুন|शेअर|सांगा)/giu,
    ],
  },
  {
    ruleId: "payment_qr_to_receive",
    indicator: "payment_fraud",
    scamType: "fake_refund_qr",
    points: 28,
    languages: ["hi", "te", "ta", "kn", "ml", "bn", "mr"],
    patterns: [
      /(?:qr|क्यूआर|క్యూఆర్|क्यू\s*आर).{0,35}(?:scan|स्कैन|స్కాన్|ஸ்கேன்|ಸ್ಕ್ಯಾನ್|സ്കാൻ|স্ক্যান|स्कॅन).{0,55}(?:receive|get|refund|cashback|paise|money|पैसे|रिफंड|प्राप्त|पाएं|డబ్బు|రీఫండ్|నగదు|பணம்|ரீஃபண்ட்|திருப்பி|ಹಣ|ರಿಫಂಡ್|ಮರಳಿ|പണം|റീഫണ്ട്|തിരികെ|টাকা|রিফান্ড|ফেরত|परत)/giu,
      /(?:receive|get|refund|cashback|paise|money|पैसे|रिफंड|प्राप्त|పాణం|డబ్బు|రీఫండ్|పొందండి|பணம்|ரீஃபண்ட்|திருப்பி|ಹಣ|ರಿಫಂಡ್|ಮರಳಿ|പണം|റീഫണ്ട്|തിരികെ|টাকা|রিফান্ড|ফেরত|पैसे|रिफंड|परत).{0,55}(?:qr|क्यूआर|క్యూఆర్|क्यू\s*आर).{0,25}(?:scan|स्कैन|స్కాన్|ஸ்கேன்|ಸ್ಕ್ಯಾನ್|സ്കാൻ|স্ক্যান|स्कॅन)/giu,
      /(?:refund|cashback|paise|money|dabbulu|panam|paisa|taka|refund\s*amount).{0,35}(?:qr|scan\s*qr|qr\s*scan|scan\s*this)/giu,
    ],
  },
  {
    ruleId: "payment_upfront_fee",
    indicator: "payment_fraud",
    scamType: "advance_fee_scam",
    points: 26,
    languages: ["hi", "te", "ta", "kn", "ml", "bn", "mr"],
    patterns: [
      /(?:pay|send|deposit|transfer|bharo|cheyyandi|kattiri|kodu|nalkuka|pathao|pathva|bhara|भरा|चुकवा|भेजें|చెల్లించండి|పంపండి).{0,45}(?:fee|charges|शुल्क|फीस|ఫీజు|கட்டணம்|ಶುಲ್ಕ|ഫീസ്|ফি|শুল্ক|फी).{0,55}(?:receive|refund|prize|lottery|loan|job|claim|get|subsidy|benefit|पाने|प्राप्त|इनाम|लॉटरी|రుణం|ఉద్యోగం|బహుమతి|సబ్సిడీ|பரிசு|வேலை|கடன்|ಸಬ್ಸಿಡಿ|ಬಹುಮಾನ|ಉದ್ಯೋಗ|സബ്സിഡി|സമ്മാനം|ജോലി|ভর্তুকি|পুরস্কার|চাকরি|अनुदान|बक्षीस|नोकरी)/giu,
      /(?:processing|registration|verification|joining|release)\s*(?:fee|charges|amount).{0,40}(?:pay|send|transfer|bharo|cheyyandi|kattiri|karo|kijiye|karna)/giu,
      /(?:pay|send).{0,25}(?:₹|rs\.?|inr)\s*[\d,]+.{0,45}(?:receive|get|refund|prize|subsidy|benefit|loan|job|claim)/giu,
      /(?:pay|send).{0,25}(?:₹|rs\.?|inr)\s*[\d,]+.{0,45}(?:पाने|प्राप्त|रिफंड|इनाम|సబ్సిడీ|పొందడానికి|రీఫండ్|பெற|பரிசு|ಪಡೆಯಲು|ಬಹುಮಾನ|ലഭിക്കാൻ|സമ്മാനം|পেতে|পুরস্কার|मिळवण्यासाठी|बक्षीस)/giu,
    ],
  },
  {
    ruleId: "lure_prize_winner",
    indicator: "lure",
    scamType: "lottery_prize",
    points: 22,
    languages: ["ta", "kn", "ml", "bn", "mr"],
    patterns: [
      /(?:பரிசு|லாட்டரி|வெற்றி|வென்றுள்ளீர்கள்|அதிர்ஷ்டசாலி)/giu,
      /(?:ಬಹುಮಾನ|ಲಾಟರಿ|ಗೆದ್ದಿದ್ದೀರಿ|ಅದೃಷ್ಟವಂತ)/giu,
      /(?:സമ്മാനം|ലോട്ടറി|നേടി|ഭാഗ്യവാൻ)/giu,
      /(?:পুরস্কার|লটারি|জিতেছেন|ভাগ্যবান)/giu,
      /(?:बक्षीस|लॉटरी|जिंकले|भाग्यवान)/giu,
    ],
  },
  {
    ruleId: "impersonation_bank_official",
    indicator: "impersonation",
    scamType: "impersonation",
    points: 12,
    languages: ["ta", "kn", "ml", "bn", "mr", "hi", "te"],
    patterns: [
      /(?:நான்|இதுவா|இங்கே).{0,25}(?:வங்கி|எஸ்பிஐ|எச்டிஎஃப்சி|ஐசிஐசிஐ|வாடிக்கையாளர் சேவை).{0,20}(?:அதிகாரி|பிரதிநிதி|குழு|மேலாளர்)/giu,
      /ನಾನು.{0,25}(?:ಬ್ಯಾಂಕ್|ಎಸ್‌ಬಿಐ|ಎಚ್‌ಡಿಎಫ್‌ಸಿ|ಗ್ರಾಹಕ ಸೇವೆ).{0,20}(?:ಅಧಿಕಾರಿ|ಪ್ರತಿನಿಧಿ|ತಂಡ|ಮ್ಯಾನೇಜರ್)/giu,
      /ഞാൻ.{0,25}(?:ബാങ്ക്|എസ്ബിഐ|എച്ച്ഡിഎഫ്സി|കസ്റ്റമർ കെയർ).{0,20}(?:ഓഫീസർ|പ്രതിനിധി|ടീം|മാനേജർ)/giu,
      /আমি.{0,25}(?:ব্যাংক|এসবিআই|এইচডিএফসি|গ্রাহক সেবা).{0,20}(?:কর্মকর্তা|প্রতিনিধি|দল|ম্যানেজার)/giu,
      /मी.{0,25}(?:बँक|एसबीआय|एचडीएफसी|ग्राहक सेवा).{0,20}(?:अधिकारी|प्रतिनिधी|टीम|व्यवस्थापक)/giu,
      /(?:sbi|bank|एसबीआई|बैंक|బ్యాంక్).{0,25}(?:customer\s*(?:care|support)).{0,25}(?:से|नుండి|నుండి|saying|speaking|calling)/giu,
      /(?:నేను|ఇక్కడి\s*నుండి).{0,25}(?:బ్యాంక్|ఎస్బీఐ|కస్టమర్\s*కేర్).{0,20}(?:అధికారి|ప్రతినిధి|టీమ్|మేనేజర్)/giu,
    ],
  },
];

const SCRIPT_PATTERNS: Array<{ script: string; re: RegExp }> = [
  { script: "Devanagari", re: /[\u0900-\u097F]/ },
  { script: "Telugu", re: /[\u0C00-\u0C7F]/ },
  { script: "Tamil", re: /[\u0B80-\u0BFF]/ },
  { script: "Kannada", re: /[\u0C80-\u0CFF]/ },
  { script: "Malayalam", re: /[\u0D00-\u0D7F]/ },
  { script: "Bengali", re: /[\u0980-\u09FF]/ },
  { script: "Gujarati", re: /[\u0A80-\u0AFF]/ },
  { script: "Gurmukhi", re: /[\u0A00-\u0A7F]/ },
  { script: "Odia", re: /[\u0B00-\u0B7F]/ },
  { script: "Arabic", re: /[\u0600-\u06FF]/ },
];

const SCRIPT_LANGUAGE: Record<string, { code: string; name: string }> = {
  Devanagari: { code: "hi", name: "Hindi" },
  Telugu: { code: "te", name: "Telugu" },
  Tamil: { code: "ta", name: "Tamil" },
  Kannada: { code: "kn", name: "Kannada" },
  Malayalam: { code: "ml", name: "Malayalam" },
  Bengali: { code: "bn", name: "Bengali" },
  Gujarati: { code: "gu", name: "Gujarati" },
  Gurmukhi: { code: "pa", name: "Punjabi" },
  Odia: { code: "or", name: "Odia" },
  Arabic: { code: "ur", name: "Urdu" },
};

const ROMANIZED_HINTS: Array<{ code: string; name: string; re: RegExp }> = [
  {
    code: "te",
    name: "Telugu",
    re: /\b(?:avutundi|avuthundi|avutundhi|cheyyandi|cheyandi|cheppandi|pampandi|pampandi|kavali|vaddu|ledu|dabbulu|undi|unnaru|cheyyalani|kattiri)\b/iu,
  },
  {
    code: "hi",
    name: "Hindi",
    re: /\b(?:ho jayega|ho jayegi|hai ji|karo|kijiye|karna|bhejo|bhej do|batao|bata do|paise|turant|abhi|warna|nahi to|kar do|karwana)\b/iu,
  },
  {
    code: "mr",
    name: "Marathi",
    re: /\b(?:kare|kara|karun|mhanje|nahi tar|paise pathva|pathva|sanga|bharva|bhara|lagnaar aahe|honaar)\b/iu,
  },
  {
    code: "ta",
    name: "Tamil",
    re: /\b(?:venum|venam|pannunga|panunga|aagum|aakum|anuppunga|seluthunga|kaasu|panam|sollunga|pannu)\b/iu,
  },
  {
    code: "kn",
    name: "Kannada",
    re: /\b(?:madbeku|maadbeku|aagutte|aaguthe|kodri|kodi|helri|heli|kalsi|haaku|hana|tumba)\b/iu,
  },
  {
    code: "ml",
    name: "Malayalam",
    re: /\b(?:venam|venda|cheyyuka|cheyyanam|aavum|aakum|ayakkuka|nalkuka|panam|parayu|cheyyu)\b/iu,
  },
  {
    code: "bn",
    name: "Bengali",
    re: /\b(?:hobe|korte hobe|kore din|pathan|din|taka|bolun|korun|dorkar|korbe)\b/iu,
  },
];

/** Detects languages present in a message from script and transliterated words. */
export function detectLanguages(text: string): {
  detected: LanguageHit[];
  mixed: boolean;
  transliterated: boolean;
} {
  const hitMap = new Map<string, LanguageHit>();
  const addHit = (hit: LanguageHit) => {
    if (!hitMap.has(hit.code)) hitMap.set(hit.code, hit);
  };

  for (const { script, re } of SCRIPT_PATTERNS) {
    if (!re.test(text)) continue;
    if (script === "Devanagari") {
      const marathi = /(?:आहे|आहेत|तुम्ही|तुमचे|तुमचा|तुमच्या|करा|करू|पाठवा|लागेल|होईल|आजच|रात्री|लगेच)/u.test(text);
      const hindi = /(?:है|हैं|आपका|आपके|आपकी|करें|कीजिए|भेजें|बताएं|होगा|होगी|लगेगा|तुरंत)/u.test(text);
      if (marathi && !hindi) addHit({ code: "mr", name: "Marathi", script: "Devanagari", tier: "script" });
      else if (hindi && marathi) {
        addHit({ code: "hi", name: "Hindi", script: "Devanagari", tier: "mixed" });
        addHit({ code: "mr", name: "Marathi", script: "Devanagari", tier: "mixed" });
      } else if (marathi) addHit({ code: "mr", name: "Marathi", script: "Devanagari", tier: "script" });
      else addHit({ code: "hi", name: "Hindi", script: "Devanagari", tier: "script" });
      continue;
    }
    const lang = SCRIPT_LANGUAGE[script];
    if (lang) addHit({ code: lang.code, name: lang.name, script, tier: "script" });
  }

  const hasLatin = /[A-Za-z]{3,}/.test(text);
  let romanized = false;
  if (hasLatin) {
    for (const hint of ROMANIZED_HINTS) {
      if (hint.re.test(text)) {
        romanized = true;
        addHit({ code: hint.code, name: hint.name, script: "Latin", tier: "romanized" });
      }
    }
    if (!romanized && /[A-Za-z]{3,}/.test(text)) {
      addHit({ code: "en", name: "English", script: "Latin", tier: "script" });
    } else if (romanized) {
      addHit({ code: "en", name: "English", script: "Latin", tier: "mixed" });
    }
  }

  const detected = Array.from(hitMap.values());
  const hasIndic = detected.some((hit) => hit.script !== "Latin");
  return {
    detected,
    mixed: hasLatin && (hasIndic || romanized),
    transliterated: romanized,
  };
}

function collectMatches(pattern: RegExp, text: string): string[] {
  const matches: string[] = [];
  pattern.lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(text)) !== null) {
    if (match[0].length === 0) {
      pattern.lastIndex += 1;
      continue;
    }
    if (isNegatedMatch(text, match.index, match[0])) continue;
    const cleaned = match[0].trim().replace(/\s+/g, " ").slice(0, 220);
    if (cleaned && !matches.includes(cleaned) && matches.length < 4) matches.push(cleaned);
    if (match[0].length > 400) pattern.lastIndex = match.index + 1;
  }
  return matches;
}

export interface RegionalAnalysisOutput {
  findings: Finding[];
  languageAnalysis: LanguageAnalysis;
}

/**
 * Finds regional-language scam indicators and language details. Existing
 * findings are kept. A regional rule does not score again if the same rule ID
 * is already present.
 */
export function analyzeRegionalText(
  originalText: string,
  existing: Finding[],
): RegionalAnalysisOutput {
  const text = originalText
    .normalize("NFC")
    .toLowerCase()
    .replace(/[’‘]/g, "'")
    .replace(/[“”]/g, '"')
    // "nahi to" means "otherwise", not negation, so it must not hide a scam phrase.
    .replace(/नहीं\s*तो/gu, (m) => " ".repeat(m.length));

  const findings = [...existing];
  const usedRuleIds = new Set(existing.map((finding) => finding.ruleId));
  const phrases: RegionalPhrase[] = [];

  for (const rule of REGIONAL_RULES) {
    if (usedRuleIds.has(rule.ruleId)) continue;
    const matches: string[] = [];
    for (const pattern of rule.patterns) {
      for (const match of collectMatches(pattern, text)) {
        if (!matches.includes(match) && matches.length < 4) matches.push(match);
      }
    }
    if (matches.length === 0) continue;
    findings.push({
      ruleId: rule.ruleId,
      indicator: rule.indicator,
      scamType: rule.scamType,
      points: rule.points,
      matches,
    });
    usedRuleIds.add(rule.ruleId);
    for (const match of matches) {
      phrases.push({ phrase: match, language: rule.languages[0], ruleId: rule.ruleId });
    }
  }

  const detection = detectLanguages(originalText);
  const hasRegionalHits = phrases.length > 0;
  const summaryKey: LanguageAnalysis["summaryKey"] =
    phrases.length === 0
      ? "language.summary.clean"
      : detection.mixed || detection.transliterated
        ? "language.summary.mixed"
        : "language.summary.regional";

  return {
    findings,
    languageAnalysis: {
      detected: detection.detected,
      mixed: detection.mixed,
      transliterated: detection.transliterated,
      phrases: phrases.slice(0, 12),
      indicatorCount: hasRegionalHits ? phrases.length : 0,
      summaryKey,
      originalPreserved: true,
    },
  };
}
