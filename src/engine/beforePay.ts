import { classifyScore, resolveThresholds } from "./config";
import { analyzeMessage, analyzePaymentDetails, parseAmount } from "./engine";
import type {
  Finding,
  RecommendationKey,
  RiskLevel,
  ScamType,
  Thresholds,
  UnverifiedNote,
} from "./types";
import { hasUpiHandleWarning, inspectUpiId, isValidUpiId, normaliseUpiId } from "./upi";

export type BeforePayIndicatorId =
  | "upfront_payment"
  | "govt_impersonation"
  | "inconsistent_claim"
  | "amount_mismatch"
  | "suspicious_claim"
  | "message_risk"
  | "lookalike_upi";

export interface BeforePayIndicator {
  id: BeforePayIndicatorId;
  points: number;
  evidence: string[];
}

export interface BeforePayInput {
  upiId: string;
  amount: string | number;
  purpose: string;
  message?: string;
}

export interface BeforePayResult {
  id: string;
  analysedAt: string;
  score: number;
  level: RiskLevel;
  thresholds: Thresholds;
  scamType: ScamType;
  indicators: BeforePayIndicator[];
  evidence: string[];
  actionKey: "beforePay.action.high" | "beforePay.action.review" | "beforePay.action.low";
  recipient: {
    upiId: string;
    knownHandle: boolean;
    provider?: string;
    lookalike: boolean;
    brandCopycat?: string;
  };
  findings: Finding[];
  recommendationKeys: RecommendationKey[];
  unverified: UnverifiedNote[];
  inputText: string;
  amount: number;
  purpose: string;
  message: string;
}

const RECEIVE_CLAIM_RE =
  /(?:\breceive\b|\bget\b|\brefund\b|\bcashback\b|\bmoney back\b|\bcredit\b|\bsubsidy\b|\bbenefit\b|\bprize\b|\breward\b|\bclaim\b|पाएं|प्राप्त|रिफंड|सब्सिडी|इनाम|పొందండి|పొందడానికి|రీఫండ్|సబ్సిడీ|బహుమతి|பெற|ரீஃபண்ட்|மானியம்|பரிசு|ಪಡೆಯ|ರಿಫಂಡ್|ಸಬ್ಸಿಡಿ|ಬಹುಮಾನ|ലഭിക്ക|റീഫണ്ട്|സബ്സിഡി|സമ്മാനം|পান|রিফান্ড|ভর্তুকি|পুরস্কার|मिळवा|रिफंड|अनुदान|बक्षीस)/iu;

const UPFRONT_RE = [
  /(?:pay|send|transfer|deposit|भुगतान|चुकाएं|भेजें|చెల్లించండి|పంపండి|செலுத்துங்கள்|அனுப்புங்கள்|ಪಾವತಿಸಿ|ಕಳುಹಿಸಿ|അടയ്ക്കുക|അയയ്ക്കുക|পাঠান|पाठवा).{0,55}(?:receive|get|claim|refund|cashback|subsidy|prize|reward|benefit|loan|job|पाने|प्राप्त|रिफंड|इनाम|सब्सिडी|పొంద|రీఫండ్|సబ్సిడీ|பெற|ரீஃபண்ட்|பரிசு|ಪಡೆಯ|ರಿಫಂಡ್|ಬಹುಮಾನ|ലഭിക്ക|റീഫണ്ട്|സമ്മാനം|পেতে|রিফান্ড|পুরস্কার|मिळवा|रिफंड|बक्षीस)/iu,
  /(?:pay|send|transfer|pay\s*₹?\s*[\d,]+).{0,45}(?:to\s+)?(?:receive|get|claim)/iu,
  /(?:processing|registration|verification|joining|release|security|service|delivery)\s*(?:fee|charges|amount|deposit)/iu,
  /(?:fee|charges|शुल्क|फीस|ఫీజు|கட்டணம்|ಶುಲ್ಕ|ഫീസ്|ফি|शुल्क).{0,30}(?:pay|send|bharo|cheyyandi|kattiri|kodu|nalkuka|pathao|भरा|चुकवा|దాయండి|చెల్లించండి)/iu,
];

const GOVT_RE =
  /\b(?:government|govt|subsidy|scheme|pm scheme|pm kisan|pm awas|rbi|reserve bank|income tax|tax refund|aadhaar|uidai|epfo|pension|welfare)\b|सरकार|सब्सिडी|योजना|आयकर|ప్రభుత్వ|సబ్సిడీ|పథకం|ఆదాయపు పన్ను|அரசு|மானியம்|திட்டம்|ಸರ್ಕಾರ|ಸಬ್ಸಿಡಿ|ಯೋಜನೆ|സർക്കാർ|സബ്സിഡി|പദ്ധതി|সরকার|ভর্তুকি|প্রকল্প|सरकार|अनुदान|योजना/iu;

const GOVT_PAYMENT_HINT_RE =
  /(?:registration|register|fee|charge|pay|payment|deposit|transfer|pay\s*₹|पंजीकरण|शुल्क|भुगतान|నమోదు|ఫీజు|చెల్లించ|பதிவு|கட்டணம்|செலுத்த|ನೋಂದಣಿ|ಶುಲ್ಕ|പാവതി|രജിസ്ട്രേഷൻ|ফি|নিবন্ধন|नोंदणी|शुल्क)/iu;

const DATE_AMOUNT_RE = /(?:₹|rs\.?|inr)\s*([\d,]+(?:\.\d{1,2})?)/i;

function makeId(): string {
  const part =
    typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  return `rakshak-beforepay-${part}`;
}

function findQuote(patterns: RegExp[], text: string): string[] {
  const quotes: string[] = [];
  for (const pattern of patterns) {
    pattern.lastIndex = 0;
    const match = pattern.exec(text);
    if (!match) continue;
    const cleaned = match[0].trim().replace(/\s+/g, " ").slice(0, 200);
    if (cleaned && !quotes.includes(cleaned)) quotes.push(cleaned);
    if (quotes.length >= 2) break;
  }
  return quotes;
}

/**
 * Checks a planned payment against the message and purpose. It reuses the
 * existing UPI and text engine, adds payment-specific indicators, and never
 * treats an unfamiliar UPI ID as fraud.
 */
export function analyzeBeforePay(input: BeforePayInput): BeforePayResult {
  const rawUpi = (input.upiId ?? "").trim();
  if (!isValidUpiId(rawUpi)) throw new Error("INVALID_UPI_ID");
  let amount: number | undefined;
  try {
    amount = parseAmount(input.amount);
  } catch {
    amount = undefined;
  }
  if (amount === undefined) throw new Error("INVALID_AMOUNT");
  const purpose = (input.purpose ?? "").trim().slice(0, 500);
  if (purpose.length < 3) throw new Error("PURPOSE_REQUIRED");
  const message = (input.message ?? "").trim().slice(0, 5000);
  const upiId = normaliseUpiId(rawUpi);
  const thresholds = resolveThresholds();

  const base = analyzePaymentDetails(
    { upiId, amount, note: [purpose, message].filter(Boolean).join("\n") },
    { inputType: "payment" },
  );
  const baseRuleIds = new Set(base.findings.map((finding) => finding.ruleId));
  const combined = `${message}\n${purpose}`;
  const indicators: BeforePayIndicator[] = [];
  const extraFindings: Finding[] = [];
  let extraPoints = 0;

  const addFinding = (
    ruleId: string,
    indicator: Finding["indicator"],
    scamType: Finding["scamType"],
    points: number,
    matches: string[],
  ) => {
    if (baseRuleIds.has(ruleId)) return 0;
    extraFindings.push({ ruleId, indicator, scamType, points, matches });
    extraPoints += points;
    return points;
  };

  // 1. Unexpected upfront payment.
  const upfrontQuotes = findQuote(UPFRONT_RE, combined);
  if (upfrontQuotes.length > 0) {
    const points = addFinding("payment_upfront_fee", "payment_fraud", "advance_fee_scam", 26, upfrontQuotes);
    indicators.push({ id: "upfront_payment", points, evidence: upfrontQuotes });
  }

  // 2. Government impersonation.
  if (GOVT_RE.test(combined)) {
    const govtStrong = GOVT_PAYMENT_HINT_RE.test(combined) || RECEIVE_CLAIM_RE.test(combined) || /subsidy|government|govt|scheme/i.test(purpose);
    if (govtStrong) {
      const quotes = findQuote([GOVT_RE], combined);
      const points = addFinding("impersonation_govt", "impersonation", "impersonation", 16, [
        ...quotes,
        ...(purpose ? [purpose.slice(0, 120)] : []),
      ]);
      indicators.push({ id: "govt_impersonation", points, evidence: quotes.length > 0 ? quotes : [purpose] });
    }
  }

  // 3. Inconsistency: the message or purpose promises incoming money while
  // the user is about to pay.
  if (RECEIVE_CLAIM_RE.test(combined)) {
    const quotes = findQuote([RECEIVE_CLAIM_RE], combined);
    const alreadyTrap = base.findings.some((finding) =>
      ["payment_qr_to_receive", "payment_collect_refund", "payment_collect_cancel_trick", "payment_refund_approve"].includes(
        finding.ruleId,
      ),
    );
    if (!alreadyTrap) {
      const points = addFinding("payment_qr_to_receive", "payment_fraud", "fake_refund_qr", 28, quotes);
      if (points > 0) {
        indicators.push({
          id: "inconsistent_claim",
          points,
          evidence: [
            ...quotes,
            "You are about to pay from your account, but the message promises money to you.",
          ],
        });
      }
    } else {
      indicators.push({
        id: "inconsistent_claim",
        points: 0,
        evidence: quotes.length > 0 ? quotes : ["The message promises incoming money with a payment request."],
      });
    }
  }

  // 4. Amount mismatch between message and entered amount.
  const messageAmountMatch = DATE_AMOUNT_RE.exec(combined);
  if (messageAmountMatch) {
    const mentioned = Number(messageAmountMatch[1].replace(/,/g, ""));
    if (Number.isFinite(mentioned) && mentioned > 0 && Math.abs(mentioned - amount) > 0.009) {
      indicators.push({
        id: "amount_mismatch",
        points: 14,
        evidence: [
          `Amount in message: ₹${mentioned.toLocaleString("en-IN")}`,
          `Amount you entered: ₹${amount.toLocaleString("en-IN")}`,
        ],
      });
      extraPoints += 14;
    }
  }

  // 5. Other suspicious claims already found by the text engine.
  const messageAnalysis = message.length >= 3 ? analyzeMessage(message) : null;
  const messageRiskFindings = messageAnalysis?.findings ?? [];
  if (messageRiskFindings.length > 0) {
    const quotes = messageRiskFindings.flatMap((finding) => finding.matches).slice(0, 5);
    indicators.push({
      id: "message_risk",
      points: 0,
      evidence: quotes.length > 0 ? quotes : [message.slice(0, 160)],
    });
  }
  for (const finding of messageRiskFindings) {
    if (!baseRuleIds.has(finding.ruleId)) {
      addFinding(finding.ruleId, finding.indicator, finding.scamType, finding.points, finding.matches);
    }
  }

  // 6. Suspicious purpose wording that the base engine did not flag.
  const suspiciousPurposeRe =
    /(?:lottery|prize|guaranteed returns|double your money|work from home|investment scheme|refund|subsidy|claim|लॉटरी|इनाम|गारंटीड|डबल|रिफंड|लाटरी|బహుమతి|లాటరీ|రీఫండ్|సబ్సిడీ|லாட்டரி|ரீஃபண்ட்|ಲಾಟರಿ|ರಿಫಂಡ್|ലോട്ടറി|റീഫണ്ട്|লটারি|রিফান্ড|लॉटरी|रिफंड)/iu;
  if (suspiciousPurposeRe.test(purpose) && !RECEIVE_CLAIM_RE.test(purpose) && !base.findings.some((f) => f.indicator === "lure" || f.indicator === "fake_kyc")) {
    const points = addFinding("lure_prize_winner", "lure", "lottery_prize", 18, [purpose.slice(0, 160)]);
    if (points > 0) {
      indicators.push({
        id: "suspicious_claim",
        points,
        evidence: [`Purpose: "${purpose.slice(0, 160)}"`],
      });
    }
  }

  // 7. Look-alike UPI handle or brand copycat.
  const info = inspectUpiId(upiId);
  if (hasUpiHandleWarning(info)) {
    indicators.push({
      id: "lookalike_upi",
      points: 0,
      evidence: [
        `UPI ID: ${info.normalized}`,
        info.closestHandle ? `Looks like handle: ${info.closestHandle}` : "",
        info.brandCopycat ? `Uses brand name: ${info.brandCopycat}` : "",
      ].filter(Boolean),
    });
  }

  const findings = [...base.findings, ...extraFindings];
  const score = Math.max(0, Math.min(100, Math.round(base.score + extraPoints)));
  const level = classifyScore(score, thresholds);

  let scamType = base.primaryScamType;
  if (scamType === "normal_or_unclear") {
    if (indicators.some((i) => i.id === "inconsistent_claim" || i.id === "upfront_payment")) {
      scamType = "advance_fee_scam";
    } else if (indicators.some((i) => i.id === "govt_impersonation")) {
      scamType = "impersonation";
    }
  }

  let actionKey: BeforePayResult["actionKey"] = "beforePay.action.low";
  if (level === "high" || level === "suspicious") actionKey = "beforePay.action.high";
  else if (level === "caution") actionKey = "beforePay.action.review";

  const recommendationKeys: RecommendationKey[] = [...base.recommendationKeys];
  const addRec = (key: RecommendationKey) => {
    if (!recommendationKeys.includes(key)) recommendationKeys.push(key);
  };
  addRec("rec.never_share");
  if (level !== "low") addRec("rec.pause_payment");
  if (indicators.some((i) => i.id === "govt_impersonation")) addRec("rec.verify_official");
  if (indicators.some((i) => i.id === "upfront_payment")) addRec("rec.no_fee_for_reward");
  if (level === "high" || level === "suspicious") addRec("rec.emergency_1930");

  const evidence = Array.from(new Set(indicators.flatMap((indicator) => indicator.evidence)));

  return {
    id: makeId(),
    analysedAt: new Date().toISOString(),
    score,
    level,
    thresholds,
    scamType,
    indicators,
    evidence,
    actionKey,
    recipient: {
      upiId: info.normalized,
      knownHandle: info.knownHandle,
      provider: info.provider,
      lookalike: hasUpiHandleWarning(info),
      brandCopycat: info.brandCopycat,
    },
    findings,
    recommendationKeys,
    unverified: base.unverified,
    inputText: [
      `UPI ID: ${rawUpi}`,
      `Amount: INR ${amount}`,
      `Purpose: ${purpose}`,
      message ? `Message: ${message}` : "",
    ]
      .filter(Boolean)
      .join("\n")
      .slice(0, 5000),
    amount,
    purpose,
    message,
  };
}
