import type { IndicatorCategory, ScamType } from "./types";
import type { ExtractedUrl } from "./urls";
import { hasNonOfficialUrl } from "./urls";
import { inspectUpiId } from "./upi";

export interface RuleContext {
  text: string;
  original: string;
  urls: ExtractedUrl[];
  upiIds: string[];
}

export interface RuleDef {
  id: string;
  indicator: IndicatorCategory;
  scamType: ScamType;
  weight: number;
  group?: string;
  patterns?: RegExp[];
  checkNegation?: boolean;
  custom?: (ctx: RuleContext) => string[];
}

const NEGATION_RE =
  /\b(?:not|never|no need|don'?t|doesn'?t|does not|is not|isn'?t|won'?t|will not|cannot|can'?t)\b|नहीं|मत\b|कभी न|వద్దు|కాదు|లేదు|ఎప్పటికీ/iu;

export function isNegatedMatch(text: string, index: number, matchText: string): boolean {
  const beforeChunk = text.slice(Math.max(0, index - 60), index);
  const boundary = Math.max(
    beforeChunk.lastIndexOf("."),
    beforeChunk.lastIndexOf("!"),
    beforeChunk.lastIndexOf("?"),
    beforeChunk.lastIndexOf("\n"),
    beforeChunk.lastIndexOf("।"),
  );
  const before = boundary >= 0 ? beforeChunk.slice(boundary + 1) : beforeChunk;
  const afterChunk = text.slice(index + matchText.length, index + matchText.length + 30);
  const afterBoundary = afterChunk.search(/[.!?\n।]/);
  const after = afterBoundary >= 0 ? afterChunk.slice(0, afterBoundary) : afterChunk;
  return NEGATION_RE.test(`${before} ${matchText} ${after}`);
}

/**
 * Rules are evaluated in order. When two rules share a group, only the first
 * matching rule scores. This stops the same indicator from being counted twice.
 */
export const TEXT_RULES: RuleDef[] = [
  // ---------- A. Urgency ----------
  {
    id: "urgency_electricity_disconnect",
    indicator: "urgency",
    scamType: "electricity_scam",
    weight: 24,
    checkNegation: true,
    patterns: [
      /(?:electricity|power supply|electric connection|power connection).{0,40}(?:disconnect|disconnection|cut off|shut off|will be cut)/gisu,
      /(?:disconnect|disconnection|cut off|shut off).{0,40}(?:electricity|power supply|electric connection|power connection)/gisu,
      /(?:bijli|vidyut|बिजली|विद्युत).{0,35}(?:kat jayegi|kat di jayegi|cut ho jayegi|band kar diya jayega|band ho jayegi|काट दी जाएगी|काट दिया जाएगा|बंद कर दिया जाएगा|बंद हो जाएगी|विच्छेद)/gisu,
      /(?:కరెంట్|విద్యుత్|పవర్).{0,35}(?:కట్ చేయ|నిలిపివేయ|విచ్ఛేదించ|కట్ అవుతుంది|నిలిచిపోతుంది)/gisu,
    ],
  },
  {
    id: "urgency_account_block",
    indicator: "urgency",
    scamType: "fake_kyc",
    weight: 14,
    group: "account_threat",
    checkNegation: true,
    patterns: [
      /(?:account|a\/c|खाता|ఖాతా).{0,30}(?:will be|is going to be|has been|may be|will get)\s+(?:blocked|suspended|deactivated|frozen|closed)/gisu,
      /(?:account|a\/c|खाता|ఖాతా).{0,20}(?:block|suspend|freeze|deactivate)\s+(?:ho jayega|ho jaega|ho jayegi|hone wala|हो जाएगा|हो जाएगी|होతುంది|అవుతుంది)/gisu,
      /(?:block|suspend|deactivate|freeze|close)\s+(?:your|the)\s+(?:bank\s+)?(?:account|a\/c)/gisu,
      /(?:खाता|ఖాతా).{0,20}(?:बंद हो|ब्लॉक हो|सस्पेंड हो|फ्रीज हो|निलंबित हो|నిలిపివేయబడ|బ్లాక్ అవ|మూసివేయబడ)/gisu,
    ],
  },
  {
    id: "urgency_immediate_payment",
    indicator: "urgency",
    scamType: "suspicious_payment_request",
    weight: 12,
    patterns: [
      /(?:pay|payment|transfer|send|भुगतान|चुकाएं|चुकाना|भेजें|చెల్లించండి|పంపండి).{0,35}(?:immediately|right now|at once|within \d+ (?:minutes|mins|hours)|turant|abhi|तुरंत|अभी|వెంటనే|ఇప్పుడే)/gisu,
      /(?:immediately|turant|तुरंत|వెంటనే).{0,18}(?:pay|payment|transfer|भुगतान|चुकाएं|चुकाना|చెల్లించండి)/gisu,
      /within (?:10|15|20|30|60|\d+) ?(?:minutes|mins|hours).{0,25}(?:pay|payment|update|complete|block|disconnect)/gisu,
    ],
  },
  {
    id: "urgency_last_warning",
    indicator: "urgency",
    scamType: "suspicious_payment_request",
    weight: 8,
    patterns: [
      /(?:last|final) (?:warning|notice|reminder|chance)/gisu,
      /(?:aakhri|aantim|अंतिम|आखिरी) (?:warning|chetavni|चेतावनी|मौका)/gisu,
      /(?:చివరి|ఆఖరి) (?:హెచ్చరిక|అవకాశం)/gisu,
      /only (?:one|1) chance|act now/gisu,
    ],
  },
  {
    id: "urgency_kyc_today",
    indicator: "urgency",
    scamType: "fake_kyc",
    weight: 12,
    group: "kyc_deadline",
    patterns: [
      /(?:kyc|केवाईसी|केवायसी|కేవైసీ|కెవైసీ).{0,35}(?:today|immediately|now|within \d+ (?:hours|minutes|days)|aaj hi|abhi|turant|आज ही|तुरंत|अभी|ఈరోజే|ఈ రోజే|తక్షణం|వెంటనే|ఇప్పుడే)/gisu,
      /(?:today|aaj hi|आज ही|ఈరోజే|ఈ రోజే).{0,25}(?:kyc|केवाईसी|కేవైసీ)/gisu,
    ],
  },
  {
    id: "urgency_limited_offer",
    indicator: "urgency",
    scamType: "limited_offer",
    weight: 6,
    patterns: [
      /limited time offer|offer (?:ends|expires|valid) (?:today|tonight|soon)|only (?:today|for today)|first \d+ (?:users|customers|people)|hurry/gisu,
      /सीमित समय|आज ही खत्म|ఈరోజే ముగుస్తుంది|పరిమిత సమయం|तुरंत खरीदें|ఇప్పుడే కొనండి/gisu,
    ],
  },

  // ---------- B. Fake KYC and credential theft ----------
  {
    id: "fake_kyc_suspension_threat",
    indicator: "fake_kyc",
    scamType: "fake_kyc",
    weight: 16,
    group: "account_threat",
    checkNegation: true,
    patterns: [
      /(?:kyc|केवाईसी|केवायसी|కేవైసీ|కెవైసీ).{0,120}(?:account|a\/c|खाता|ఖాతా).{0,40}(?:suspend|block|clos|deactivat|freez|बंद|ब्लॉक|सस्पेंड|निलंबित|నిలిపివే|బ్లాక్|మూసివే)/gisu,
      /(?:account|a\/c|खाता|ఖాతా).{0,40}(?:suspend|block|clos|deactivat|freez|बंद|ब्लॉक|सस्पेंड|निलंबित|నిలిపివే|బ్లాక్|మూసివే).{0,120}(?:kyc|केवाईसी|కేవైసీ)/gisu,
      /(?:kyc|केवाईसी|కేవైసీ).{0,80}(?:suspended|blocked|freeze|deactivated|बंद हो|ब्लॉक हो|निलंबित|నిలిపివేయ|బ్లాక్)/gisu,
    ],
  },
  {
    id: "fake_kyc_request",
    indicator: "fake_kyc",
    scamType: "fake_kyc",
    weight: 10,
    checkNegation: true,
    patterns: [
      /(?:update|complete|verify|re-?verify|finish|submit|link|activate|अपडेट|पूरा|सत्यापित|నవీకరించ|పూర్తి|ధృవీకరించ).{0,25}(?:your |the |अपना |अपनी )?(?:kyc|know your customer|केवाईसी|केवायसी|కేవైసీ|కెవైసీ)/gisu,
      /(?:kyc|know your customer|केवाईसी|केवायसी|కేవైసీ|కెవైసీ).{0,25}(?:pending|expired|expiring|incomplete|not complete|not updated|needs? (?:update|verification)|अपूर्ण|लंबित|समाप्त|పెండింగ్|గడువు|అసంపూర్ణ)/gisu,
      /(?:kyc|केवाईसी|కేవైసీ).{0,20}(?:update|verification|verify|अपडेट|सत्यापन|నవీకరణ|ధృవీకరణ).{0,15}(?:required|needed|pending|आवश्यक|जरूरी|అవసరం)/gisu,
    ],
  },
  {
    id: "credential_otp_request",
    indicator: "fake_kyc",
    scamType: "otp_pin_theft",
    weight: 52,
    group: "otp_request",
    checkNegation: true,
    patterns: [
      /(?:share|send|tell|give|forward|provide|read out|reveal|disclose|bhejo|batao|bhej do|bata do|भेजें|बताएं|बताइए|साझा करें|डालें|చెప్పండి|పంపండి|ఇవ్వండి|పంచుకోండి).{0,35}(?:otp|one[- ]time password|verification code|ओटीपी|వెరిఫికేషన్ కోడ్)/gisu,
      /(?:otp|one[- ]time password|verification code|ओटीपी|వెరిఫికేషన్ కోడ్).{0,22}(?:share|send|tell|give|forward|provide|bhejo|batao|bhej do|bata do|भेजें|बताएं|साझा|डालें|పంపండి|చెప్పండి|ఇవ్వండి|పంచుకోండి)/gisu,
      /(?:otp|ओटीपी|వెరిఫికేషన్ కోడ్)\s*(?:is|:|-|=|है|అనేది)?\s*\d{4,8}.{0,25}(?:share|send|bhejo|batao|भेजें|बताएं|పంపండి|చెప్పండి)/gisu,
    ],
  },
  {
    id: "payment_pin_for_receiving",
    indicator: "payment_fraud",
    scamType: "fake_refund_qr",
    weight: 55,
    group: "upi_pin_request",
    checkNegation: true,
    patterns: [
      /(?:enter|type|submit|share|send|tell|give|provide|daalo|bhejo|batao|डालें|बताएं|साझा|పంపండి|చెప్పండి|ఇవ్వండి|నమోదు చేయండి).{0,35}(?:upi[\s-]?pin|m-?pin|m pin|pin|पिन|పిన్)(?!\s*code).{0,50}(?:receive|refund|credit|get (?:money|the money|cashback)|paise|पैसे|रिफंड|वापस|प्राप्त|డబ్బు|నగదు|రీఫండ్|పొందడానికి|తిరిగి)/gisu,
      /(?:receive|refund|credit|paise|पैसे|रिफंड|वापस|డబ్బు|నగదు|రీఫండ్|పొందడానికి|తిరిగి).{0,50}(?:upi[\s-]?pin|m-?pin|pin|पिन|పిన్)(?!\s*code).{0,25}(?:enter|share|send|daalo|bhejo|डालें|बताएं|పంపండి|ఇవ్వండి|నమోదు)/gisu,
    ],
  },
  {
    id: "credential_upi_pin_share",
    indicator: "fake_kyc",
    scamType: "otp_pin_theft",
    weight: 52,
    group: "upi_pin_request",
    checkNegation: true,
    patterns: [
      /(?:share|send|tell|give|forward|provide|reveal|disclose|bhejo|batao|bhej do|bata do|भेजें|बताएं|बताइए|साझा करें|पంపండి|చెప్పండి|ఇవ్వండి|పంచుకోండి).{0,30}(?:upi[\s-]?pin|m-?pin|m pin|(?:your|the|apna|apni)\s+pin|(?:यूपीआई|यू पी आई)\s*पिन|(?:अपना|अपनी)\s*पिन|pin|पिन|పిన్)(?!\s*code)/gisu,
      /(?:upi[\s-]?pin|m-?pin|pin|पिन|పిన్)(?!\s*code).{0,25}(?:share|send|tell|give|bhejo|batao|भेजें|बताएं|साझा|పంపండి|చెప్పండి|ఇవ్వండి|పంచుకోండి)/gisu,
    ],
  },
  {
    id: "credential_upi_pin_enter",
    indicator: "fake_kyc",
    scamType: "otp_pin_theft",
    weight: 24,
    group: "upi_pin_request",
    checkNegation: true,
    patterns: [
      /(?:enter|type|submit|input|daalo|daal do|डालें|डाल दें|నమోదు చేయండి|ఎంటర్ చేయండి).{0,25}(?:upi[\s-]?pin|m-?pin|m pin|(?:your|the|apna|apni)\s+pin|(?:यूपीआई|यू पी आई)\s*पिन|(?:अपना|अपनी)\s*पिन|pin|पिन|పిన్)(?!\s*code)/gisu,
      /(?:upi[\s-]?pin|m-?pin|pin|पिन|పిన్)(?!\s*code).{0,20}(?:enter|type|submit|daalo|डालें|నమోదు)/gisu,
    ],
  },
  {
    id: "credential_bank_details_request",
    indicator: "fake_kyc",
    scamType: "otp_pin_theft",
    weight: 52,
    group: "bank_credentials",
    checkNegation: true,
    patterns: [
      /(?:share|send|tell|give|forward|provide|reveal|disclose|bhejo|batao|भेजें|बताएं|साझा|पంపండి|చెప్పండి|ఇవ్వండి).{0,35}(?:net ?banking (?:password|login|credentials)|internet banking (?:password|login)|banking password|debit card (?:number|details)|credit card (?:number|details|cvv)|cvv|atm pin|card pin|username and password|login (?:id|details) and password|नेट बैंकिंग.{0,15}(?:पासवर्ड|लॉगिन)|इंटरनेट बैंकिंग.{0,15}पासवर्ड|एटीएम पिन|सीवीवी|कार्ड पिन|నెట్ ?బ్యాంకింగ్.{0,20}(?:పాస్‌వర్డ్|లాగిన్)|ఇంటర్నెట్ బ్యాంకింగ్.{0,20}పాస్‌వర్డ్|ఏటీఎం పిన్|సీవీవీ|కార్డ్ పిన్)/gisu,
      /(?:net ?banking|internet banking|banking|atm|debit card|credit card|नेट बैंकिंग|इंटरनेट बैंकिंग|एटीएम|डेबिट कार्ड|क्रेडिट कार्ड|నెట్ ?బ్యాంకింగ్|ఇంటర్నెట్ బ్యాంకింగ్|ఏటీఎం|డెబిట్ కార్డ్|క్రెడిట్ కార్డ్).{0,25}(?:password|login|cvv|pin|पासवर्ड|पिन|सीवीवी|పాస్‌వర్డ్|పిన్|సీవీవీ).{0,25}(?:share|send|tell|give|bhejo|batao|भेजें|बताएं|साझा|పంపండి|చెప్పండి|ఇవ్వండి)/gisu,
    ],
  },

  // ---------- C. Payment fraud ----------
  {
    id: "payment_qr_to_receive",
    indicator: "payment_fraud",
    scamType: "fake_refund_qr",
    weight: 28,
    patterns: [
      /(?:scan|स्कैन|స్కాన్).{0,35}(?:qr|code|क्यूआर|कोड|క్యూఆర్|కోడ్).{0,60}(?:receive|get|refund|credit|cashback|money|paise|पैसे|रिफंड|प्राप्त|पाएं|రీఫండ్|డబ్బు|నగదు|పొందండి)/gisu,
      /(?:receive|get|refund|cashback|paise|पैसे|रिफंड|प्राप्त|पाएं|డబ్బు|రీఫండ్|పొందండి).{0,60}(?:scan|स्कैन|స్కాన్).{0,30}(?:qr|code|क्यूआर|कोड|క్యూఆర్|కోడ్)/gisu,
      /(?:qr|क्यूआर|క్యూఆర్).{0,20}(?:scan|स्कैन|స్కాన్).{0,50}(?:receive|get|refund|cashback|paise|पैसे|रिफंड|प्राप्त|पाएं|డబ్బు|రీఫండ్|పొందండి)/gisu,
      /(?:receive|get|refund|cashback|paise|पैसे|रिफंड|प्राप्त|पाएं|డబ్బు|రీఫండ్|పొందండి).{0,60}(?:qr|क्यूआर|क्यू आर|క్యూఆర్).{0,25}(?:scan|स्कैन|స్కాన్)/gisu,
    ],
  },
  {
    id: "payment_collect_refund",
    indicator: "payment_fraud",
    scamType: "fake_refund_qr",
    weight: 30,
    group: "refund_collect_approval",
    patterns: [
      /(?:approve|accept|authorize|allow|स्वीकार|स्वीकृत|मंजूर|ఆమోదించ|అంగీకరించ).{0,50}(?:collect|payment|request|कलेक्ट|भुगतान|अनुरोध|కలెక్ట్|పేమెంట్|రిక్వెస్ట్).{0,70}(?:receive|refund|get|credit|money|paise|cashback|रिफंड|पैसे|वापस|प्राप्त|డబ్బు|రీఫండ్|నగదు|పొందండి|తిరిగి)/gisu,
      /(?:collect|payment) request.{0,40}(?:approve|accept).{0,60}(?:refund|receive|get|money|paise|credit)/gisu,
      /(?:refund|रिफंड|वापसी|రీఫండ్).{0,50}(?:collect|payment) request.{0,40}(?:approve|accept|स्वीकार|ఆమోదించ)/gisu,
      /रिफंड.{0,50}(?:कलेक्ट|भुगतान) अनुरोध.{0,30}(?:स्वीकार|मंजूर)/gisu,
      /రీఫండ్.{0,50}(?:కలెక్ట్|పేమెంట్) రిక్వెస్ట్.{0,30}(?:ఆమోదించ|అంగీకరించ)/gisu,
    ],
  },
  {
    id: "payment_collect_cancel_trick",
    indicator: "payment_fraud",
    scamType: "fake_refund_qr",
    weight: 28,
    group: "refund_collect_approval",
    patterns: [
      /(?:collect|payment) request.{0,80}(?:cancel|decline|reject|reverse|stop|hold|कैंसिल|रद्द|अस्वीकार|రద్దు|నిలిపివేయ|తిరస్కరించ)/gisu,
      /(?:cancel|decline|reject|reverse|stop|कैंसिल|रद्द करें|रद्द|రద్దు చేయండి|తిరస్కరించండి).{0,40}(?:collect|payment) request/gisu,
      /(?:कलेक्ट|भुगतान) अनुरोध.{0,60}(?:रद्द|कैंसिल|अस्वीकार)/gisu,
      /(?:కలెక్ట్|పేమెంట్) రిక్వెస్ట్.{0,60}(?:రద్దు|తిరస్కరించ|నిలిపివేయ)/gisu,
    ],
  },
  {
    id: "payment_refund_approve",
    indicator: "payment_fraud",
    scamType: "fake_refund_qr",
    weight: 26,
    group: "refund_collect_approval",
    patterns: [
      /(?:approve|accept|authorize|स्वीकार|स्वीकृत|मंजूर|ఆమోదించండి|అంగీకరించండి).{0,40}(?:payment|request|transaction|भुगतान|अनुरोध|लेनदेन|పేమెంట్|రిక్వెస్ట్|లావాదేవీ).{0,70}(?:refund|receive|get (?:money|your money|a refund)|credited|money back|paise wapas|रिफंड|वापस|प्राप्त|డబ్బు తిరిగి|రీఫండ్|నగదు|పొందండి)/gisu,
      /(?:refund|रिफंड|वापसी|రీఫండ్).{0,50}(?:ke liye|for|కోసం|के लिए).{0,40}(?:request|payment|collect|pin|qr|अनुरोध|भुगतान|कलेक्ट|రిక్వెస్ట్|పేమెంట్|కలెక్ట్).{0,30}(?:approve|accept|enter|scan|स्वीकार|स्वीकृत|मंजूर|डालें|स्कैन|ఆమోదించండి)/gisu,
      /(?:refund|रिफंड|वापसी|రీఫండ్).{0,40}(?:accept|approve|स्वीकार|मंजूर|ఆమోదించ).{0,30}(?:request|payment|collect|pin|qr|अनुरोध|भुगतान|कलेक्ट|రిక్వెస్ట్|పేమెంట్|కలెక్ట్)/gisu,
    ],
  },
  {
    id: "payment_upfront_fee",
    indicator: "payment_fraud",
    scamType: "advance_fee_scam",
    weight: 26,
    group: "upfront_fee",
    patterns: [
      /(?:pay|send|deposit|transfer|submit|भुगतान|जमा|चुकाएं|भेजें|చెల్లించండి|జమా చేయండి|పంపండి).{0,55}(?:fee|charges|deposit|tax|gst|शुल्क|फीस|टैक्स|जीएसटी|ఫీజు|శుల్కం|పన్ను|డిపాజిట్).{0,75}(?:receive|refund|prize|lottery|loan|job|withdraw|release|claim|unlock|get|पाने|प्राप्त|निकालने|दावा|इनाम|लॉटरी|నగదు|ఇనామ్|లాటరీ|రుణం|ఉద్యోగం|పొందేందుకు|క్లెయిమ్|విత్డ్రా)/gisu,
      /(?:processing|registration|delivery|release|security|service|convenience|verification|gst|tax) (?:fee|charges|amount|deposit|charge).{0,50}(?:pay|send|transfer|deposit|clear|भुगतान|जमा|चुकाएं|చెల్లించండి|పంపండి)/gisu,
      /(?:fee|charges|शुल्क|फीस|ఫీజు|శుల్కం).{0,30}(?:pay|transfer|send|deposit|भुगतान|जमा|చెల్లించండి).{0,45}(?:receive|claim|refund|prize|loan|job|withdraw|release|पाने|निकालने|प्राप्त|పొందేందుకు|పొందండి)/gisu,
      /(?:receive|refund|prize|lottery|loan|job|withdraw|release|claim|unlock|get|पाने|प्राप्त|निकालने|दावा|इनाम|लॉटरी|रिफंड|నగదు|ఇనామ్|లాటరీ|రుణం|ఉద్యోగం|పొందేందుకు|క్లెయిమ్|విత్డ్రా|రీఫండ్|బహుమతి).{0,60}(?:fee|charges|deposit|tax|gst|शुल्क|फीस|टैक्स|जीएसटी|ఫీజు|శుల్కం|పన్ను|డిపాజిట్).{0,30}(?:pay|send|deposit|transfer|submit|भुगतान|जमा|चुकाएं|भेजें|చెల్లించండి|జమా చేయండి|పంపండి)/gisu,
    ],
  },
  {
    id: "payment_unexpected_demand",
    indicator: "payment_fraud",
    scamType: "suspicious_payment_request",
    weight: 10,
    patterns: [
      /(?:pay|clear|settle|transfer|send|भुगतान|चुकाएं|చెల్లించండి).{0,25}(?:₹|rs\.?|inr)\s?[\d,]+.{0,45}(?:immediately|now|today|else|otherwise|avoid|warna|turant|abhi|तुरंत|अभी|वरना|వెంటనే|ఇప్పుడే|లేకపోతే)/gisu,
      /(?:unpaid|outstanding|pending) (?:amount|bill|dues|payment|fine).{0,45}(?:pay|clear|settle|immediately|today|avoid|block|cancel|भुगतान|चुकाएं|बकाया|చెల్లించండి|బకాయి)/gisu,
      /बकाया.{0,30}(?:भुगतान|चुकाएं|जमा)/gisu,
      /బకాయి.{0,30}(?:చెల్లించండి|చెల్లించాలి)/gisu,
    ],
  },
  {
    id: "payment_link_request",
    indicator: "payment_fraud",
    scamType: "suspicious_payment_request",
    weight: 10,
    group: "payment_link",
    patterns: [
      /(?:click|open|visit|tap|क्लिक|खोलें|క్లిక్ చేయండి|తెరవండి).{0,25}(?:link|url|लिंक|లింక్).{0,55}(?:pay|payment|refund|kyc|receive|claim|update|verify|भुगतान|रिफंड|केवाईसी|पाएं|प्राप्त|अपडेट|చెల్లించండి|రీఫండ్|కేవైసీ|పొందండి|నవీకరించండి)/gisu,
      /(?:pay|payment|refund|kyc|update).{0,25}(?:link|लिंक|లింక్).{0,20}(?:below|here|send|sent|click|open|नीचे|यहाँ|भेजा|క్లిక్|ఇక్కడ|పంపారు)/gisu,
    ],
  },

  // ---------- D. Impersonation ----------
  {
    id: "impersonation_bank_kyc_block",
    indicator: "impersonation",
    scamType: "impersonation",
    weight: 8,
    patterns: [
      /(?:sbi|state bank|hdfc|icici|axis bank|axis|kotak|pnb|punjab national|bank of baroda|canara bank|union bank|indian bank|idfc|yes bank|federal bank|बैंक|బ్యాంక్).{0,90}(?:account.{0,25}(?:block|suspend|freeze|deactivat)|(?:block|suspend|freeze|deactivat).{0,25}account|kyc.{0,40}(?:link|click|online|whatsapp|telegram|here|update here|verify here)|(?:share|send).{0,20}(?:otp|pin)|(?:otp|pin).{0,20}(?:share|send))/gisu,
      /(?:account.{0,25}(?:block|suspend)|kyc.{0,30}(?:link|click)).{0,60}(?:sbi|hdfc|icici|axis|kotak|pnb|बैंक|బ్యాంక్)/gisu,
    ],
  },
  {
    id: "impersonation_bank_official",
    indicator: "impersonation",
    scamType: "impersonation",
    weight: 12,
    patterns: [
      /(?:this is|i am|calling from|speaking from|we are calling from).{0,30}(?:your )?(?:bank|sbi|state bank|hdfc|icici|axis|kotak|pnb|bank of baroda|canara bank|union bank|बैंक|బ్యాంక్).{0,30}(?:official|executive|manager|officer|customer (?:care|support)|team|अधिकारी|कर्मचारी|प्रबंधक|ग्राहक सेवा|సిబ్బంది|మేనేజర్|కస్టమర్ కేర్)/gisu,
      /(?:bank|sbi|state bank|hdfc|icici|axis|kotak|pnb).{0,25}(?:official|executive|manager|officer|customer (?:care|support)|team).{0,25}(?:here|speaking|this side|contacting|बोल रहा|बोल रही|మాట్లాడుతున్న)/gisu,
      /बैंक.{0,20}(?:अधिकारी|कर्मचारी|प्रबंधक|ग्राहक सेवा).{0,20}(?:बोल रहा|बोल रही|हूँ|हूं|से)/gisu,
      /బ్యాంక్.{0,20}(?:అధికారి|సిబ్బంది|మేనేజర్|కస్టమర్ కేర్).{0,20}(?:మాట్లాడుతున్న|నుండి)/gisu,
    ],
  },
  {
    id: "impersonation_customer_support",
    indicator: "impersonation",
    scamType: "impersonation",
    weight: 8,
    patterns: [
      /(?:this is|i am|we are|from|calling from|speaking from|connected to|your).{0,35}(?:customer (?:care|support)|support (?:team|executive)|helpdesk|technical support).{0,45}(?:bank|upi|paytm|phonepe|google pay|gpay|bhim|account|transaction|refund|kyc|payment|ग्राहक सेवा|बैंक|खाता|रिफंड|केवाईसी|కస్టమర్ కేర్|బ్యాంక్|ఖాతా|రీఫండ్|కేవైసీ)/gisu,
      /(?:customer (?:care|support)|support (?:team|executive)|helpdesk).{0,30}(?:here|speaking|this side).{0,45}(?:bank|upi|paytm|phonepe|gpay|account|transaction|refund|kyc|payment)/gisu,
    ],
  },
  {
    id: "impersonation_govt",
    indicator: "impersonation",
    scamType: "impersonation",
    weight: 16,
    patterns: [
      /(?:income tax|i-?t department|rbi|reserve bank|npci|uidai|aadhaar|trai|cyber ?(?:cell|crime)|cbi|police|court|epfo|government|govt|आयकर|सरकार|पुलिस|न्यायालय|సర్కారు|ప్రభుత్వం|పోలీస్|కోర్టు|ఆదాయపు పన్ను).{0,90}(?:notice|fine|penalty|case|arrest|warrant|legal action|freeze|block|suspend|pay|जुर्माना|गिरफ्तार|नोटिस|कानूनी कार्रवाई|जब्त|జరిమానా|అరెస్ట్|నోటీసు|చట్టపరమైన|సీజ్|జప్తు|పన్ను)/gisu,
    ],
  },
  {
    id: "impersonation_electricity_dept",
    indicator: "impersonation",
    scamType: "electricity_scam",
    weight: 8,
    patterns: [
      /(?:electricity (?:board|department|office|company)|power (?:department|corporation)|discom|bijli (?:department|board|office)|विद्युत विभाग|विद्युत बोर्ड|बिजली विभाग|बिजली बोर्ड|విద్యుత్ శాఖ|విద్యుత్ బోర్డు|కరెంట్ ఆఫీస్).{0,70}(?:disconnect|due|bill|pay|update|overdue|काट|बकाया|भुगतान|बिल|निलंबन|నిలిపివే|బకాయి|బిల్లు|చెల్లించ|తగ్గించ)/gisu,
    ],
  },
  {
    id: "impersonation_upi_handle",
    indicator: "impersonation",
    scamType: "impersonation",
    weight: 30,
    group: "upi_handle_lookalike",
    custom: (ctx) =>
      ctx.upiIds.filter((id) => {
        const info = inspectUpiId(id);
        return info.lookalikeHandle || Boolean(info.brandCopycat);
      }),
  },

  // ---------- E. Suspicious links ----------
  {
    id: "kyc_link_request",
    indicator: "suspicious_link",
    scamType: "fake_kyc",
    weight: 16,
    group: "kyc_link",
    custom: (ctx) => {
      const mentionsKyc = /(?:kyc|know your customer|केवाईसी|केवायसी|కేవైసీ|కెవైసీ)/i.test(ctx.text);
      if (!mentionsKyc || ctx.urls.length === 0 || !hasNonOfficialUrl(ctx.urls)) return [];
      return ctx.urls.filter((u) => !u.isOfficial).map((u) => u.raw);
    },
  },
  {
    id: "link_shortener",
    indicator: "suspicious_link",
    scamType: "suspicious_link",
    weight: 16,
    group: "link_shortener",
    custom: (ctx) => ctx.urls.filter((u) => u.isShortener).map((u) => u.raw),
  },
  {
    id: "link_ip_address",
    indicator: "suspicious_link",
    scamType: "suspicious_link",
    weight: 24,
    group: "link_ip",
    custom: (ctx) => ctx.urls.filter((u) => u.isIp).map((u) => u.raw),
  },
  {
    id: "link_lookalike_domain",
    indicator: "suspicious_link",
    scamType: "suspicious_link",
    weight: 22,
    group: "link_lookalike",
    custom: (ctx) => ctx.urls.filter((u) => Boolean(u.lookalikeBrand)).map((u) => u.raw),
  },
  {
    id: "link_suspicious_tld",
    indicator: "suspicious_link",
    scamType: "suspicious_link",
    weight: 6,
    group: "link_tld",
    custom: (ctx) =>
      ctx.urls.filter((u) => u.suspiciousTld && !u.isOfficial).map((u) => u.raw),
  },
  {
    id: "link_obfuscated",
    indicator: "suspicious_link",
    scamType: "suspicious_link",
    weight: 26,
    group: "link_obfuscated",
    custom: (ctx) =>
      ctx.urls.filter((u) => u.hasUserInfo || u.isPunycode).map((u) => u.raw),
  },
  {
    id: "link_redirect",
    indicator: "suspicious_link",
    scamType: "suspicious_link",
    weight: 10,
    group: "link_redirect",
    custom: (ctx) => ctx.urls.filter((u) => u.redirectParam).map((u) => u.raw),
  },

  // ---------- Reward lures ----------
  {
    id: "lure_prize_winner",
    indicator: "lure",
    scamType: "lottery_prize",
    weight: 22,
    group: "prize_lure",
    patterns: [
      /(?:you (?:have )?won|you are (?:a |the )?(?:lucky )?winner|congratulations.{0,40}(?:won|winner)|lucky winner|lucky draw|lottery|jackpot|bumper (?:prize|offer)|prize money|इनाम|लॉटरी|लकी ड्रॉ|विजेता|బహుమతి|లాటరీ|లక్కీ డ్రా|విజేత|గెలుచుకున్నారు)/gisu,
    ],
  },
  {
    id: "lure_guaranteed_returns",
    indicator: "lure",
    scamType: "job_investment_scam",
    weight: 18,
    group: "investment_lure",
    patterns: [
      /(?:guaranteed returns?|assured returns?|double your money|risk[- ]free (?:investment|returns?)|daily income|work from home.{0,40}(?:earn|income|₹)|fixed returns?|निश्चित रिटर्न|गारंटीड रिटर्न|पैसा दोगुना|डबल आपका पैसा|ఖచ్చితమైన రిటర్న్|డబ్బు రెట్టింపు|గ్యారంటీ రిటర్న్)/gisu,
    ],
  },
];

/** Rules used by the QR analyser. Kept here so translation tests can cover every rule ID. */
export const QR_RULE_IDS = [
  "qr_receive_claim_mismatch",
  "qr_amount_mismatch",
  "qr_missing_payee",
  "qr_autopay_mandate",
] as const;

export const ALL_RULE_IDS: string[] = [
  ...TEXT_RULES.map((rule) => rule.id),
  ...QR_RULE_IDS,
];

export const COMBO_IDS = [
  "combo_kyc_urgency_link",
  "combo_credential_with_context",
  "combo_receive_money_trap",
  "combo_pin_for_receiving",
  "combo_utility_payment_pressure",
  "combo_prize_fee",
  "combo_authority_pressure",
] as const;
