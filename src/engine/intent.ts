import { classifyScore, resolveThresholds } from "./config";
import { analyzeQrContent } from "./qr";
import type {
  Finding,
  InputType,
  RecommendationKey,
  RiskLevel,
  ScamType,
  Thresholds,
  UnverifiedNote,
} from "./types";
import { analyzeMessage } from "./engine";
import { extractUpiIds, isValidUpiId, normaliseUpiId } from "./upi";
import { extractUrls } from "./urls";

export type PaymentIntentKind = "upi_pay" | "upi_mandate" | "upi_other" | "non_upi";

export interface DecodedPaymentQr {
  isUpi: boolean;
  kind: PaymentIntentKind;
  raw: string;
  action?: string;
  payeeAddress?: string;
  payeeName?: string;
  amount?: number;
  currency?: string;
  note?: string;
  reference?: string;
}

export type IntentMismatchType =
  | "receive_vs_pay"
  | "amount"
  | "recipient"
  | "refund_claim"
  | "suspicious_description"
  | "mandate"
  | "purpose_conflict"
  | "non_upi";

export interface IntentMismatch {
  type: IntentMismatchType;
  severity: RiskLevel;
  points: number;
  evidence: string[];
  params?: Record<string, string | number>;
}

export interface PaymentIntentInput {
  message: string;
  qrRaw: string;
  claimedPurpose?: string;
  claimedAmount?: string | number;
}

export interface PaymentIntentResult {
  id: string;
  inputType: InputType;
  analysedAt: string;
  score: number;
  level: RiskLevel;
  thresholds: Thresholds;
  mismatchDetected: boolean;
  primaryIssue: IntentMismatchType | null;
  summaryKey:
    | "intent.summary.receiveMismatch"
    | "intent.summary.amountMismatch"
    | "intent.summary.recipientMismatch"
    | "intent.summary.suspicious"
    | "intent.summary.noMismatch";
  decoded: DecodedPaymentQr;
  claimed: {
    message: string;
    purpose: string;
    amount?: number;
    intent: "receive" | "pay" | "unsure";
  };
  mismatches: IntentMismatch[];
  findings: Finding[];
  recommendationKeys: RecommendationKey[];
  scamType: ScamType;
  primaryCategory: Finding["indicator"];
  inputText: string;
  unverified: UnverifiedNote[];
}

const RECEIVE_CLAIM_RE =
  /(?:\breceive\b|\bget\b|\brefund\b|\bcashback\b|\bmoney back\b|\bcredit\b|\breturn\b|பெற|ரீஃபண்ட்|తిరిగి|పొంద|రీఫండ్|पाएं|प्राप्त|रिफंड|ವಾಪಸ್|ಪಡೆಯ|ರಿಫಂಡ್|ലഭിക്ക|റീഫണ്ട്|তিরিক্ত|পাবেন|রিফান্ড|मिळेल|परत|रिफंड)/iu;

const REFUND_RE = /(?:\brefund\b|\bcashback\b|\bmoney back\b|ரீஃபண்ட்|రీఫండ్|रिफंड|ರಿಫಂಡ್|റീഫണ്ട്|রিফান্ড|रिफंड)/iu;

const PAY_CLAIM_RE =
  /(?:\bpay\b|\bpayment\b|\bfee\b|\bcharge\b|\bregistration\b|\bdeposit\b|செலுத்த|చెల్లించ|भुगतान|शुल्क|फीस|ಪಾವತಿಸಿ|അടയ്ക്ക|পেমেন্ট|पेमेंट|भरा)/iu;

const SUSPICIOUS_NOTE_RE =
  /(?:\brefund\b|\bkyc\b|\blottery\b|\bprize\b|\bfee\b|\botp\b|\bpin\b|\bverify\b|\burgent\b|\bloan\b|\bgift\b|\breward\b|रिफंड|केवाईसी|इनाम|लॉटरी|రీఫండ్|కేవైసీ|బహుమతి|ரீஃபண்ட்|பரிசு|ರಿಫಂಡ್|ಬಹುಮಾನ|റീഫണ്ട്|സമ്മാനം|রিফান্ড|পুরস্কার)/iu;

const KNOWN_ORGS: Array<{ label: string; re: RegExp }> = [
  { label: "SBI", re: /\bsbi\b|state bank/i },
  { label: "HDFC Bank", re: /\bhdfc\b/i },
  { label: "ICICI Bank", re: /\bicici\b/i },
  { label: "Axis Bank", re: /\baxis bank\b/i },
  { label: "Kotak", re: /\bkotak\b/i },
  { label: "PNB", re: /\bpnb\b|punjab national/i },
  { label: "Paytm", re: /\bpaytm\b/i },
  { label: "PhonePe", re: /\bphonepe\b/i },
  { label: "Google Pay", re: /\bgoogle pay\b|\bgpay\b/i },
  { label: "Amazon", re: /\bamazon\b/i },
  { label: "Flipkart", re: /\bflipkart\b/i },
  { label: "IRCTC", re: /\birctc\b/i },
  { label: "Government", re: /\bgovernment\b|\bgovt\b|\bsubsidy\b|सरकार|సర్కారు|ప్రభుత్వం|அரசு|ಸರ್ಕಾರ|സർക്കാർ|সরকার|सरकार/i },
];

function parseAmountValue(value: string | number | undefined): number | undefined {
  if (value === undefined || value === null) return undefined;
  if (typeof value === "number") {
    return Number.isFinite(value) && value > 0 ? value : undefined;
  }
  const cleaned = String(value).replace(/[₹,\s]/g, "").replace(/^rs\.?/i, "");
  if (!/^\d+(?:\.\d{1,2})?$/.test(cleaned)) return undefined;
  const amount = Number(cleaned);
  return Number.isFinite(amount) && amount > 0 ? amount : undefined;
}

export function extractAmountFromText(text: string): number | undefined {
  const patterns = [
    /(?:₹|rs\.?|inr)\s*([\d,]+(?:\.\d{1,2})?)/i,
    /([\d,]+(?:\.\d{1,2})?)\s*(?:rupees|rs\.?|inr|₹)/i,
  ];
  for (const pattern of patterns) {
    const match = pattern.exec(text);
    if (!match) continue;
    const value = Number(match[1].replace(/,/g, ""));
    if (Number.isFinite(value) && value > 0) return value;
  }
  return undefined;
}

/** Decodes a UPI payment QR string into the fields needed for intent checks. */
export function decodePaymentQr(rawInput: string): DecodedPaymentQr {
  const raw = rawInput.trim();
  const base: DecodedPaymentQr = { isUpi: false, kind: "non_upi", raw: raw.slice(0, 1000) };
  const match = /^upi:\/\/([a-z]+)/i.exec(raw);
  if (!match) return base;
  const action = match[1].toLowerCase();
  const kind: PaymentIntentKind =
    action === "pay" ? "upi_pay" : action === "mandate" ? "upi_mandate" : "upi_other";
  const queryIndex = raw.indexOf("?");
  const query = queryIndex >= 0 ? raw.slice(queryIndex + 1).split("#")[0] : "";
  let params: URLSearchParams;
  try {
    params = new URLSearchParams(query);
  } catch {
    params = new URLSearchParams();
  }
  const pa = params.get("pa")?.trim();
  const pn = params.get("pn")?.trim();
  const amRaw = params.get("am")?.trim();
  const cu = params.get("cu")?.trim();
  const tn = params.get("tn")?.trim();
  const tr = params.get("tr")?.trim();
  const amount = amRaw ? parseAmountValue(amRaw) : undefined;
  return {
    isUpi: true,
    kind,
    raw: raw.slice(0, 1000),
    action,
    payeeAddress: pa && isValidUpiId(pa) ? normaliseUpiId(pa) : pa ? normaliseUpiId(pa) : undefined,
    payeeName: pn ? pn.slice(0, 120) : undefined,
    amount,
    currency: cu ? cu.slice(0, 8).toUpperCase() : undefined,
    note: tn ? tn.slice(0, 300) : undefined,
    reference: tr ? tr.slice(0, 120) : undefined,
  };
}

function formatInr(amount: number | undefined): string {
  if (amount === undefined) return "not specified";
  return `₹${amount.toLocaleString("en-IN")}`;
}

function makeId(): string {
  const part =
    typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  return `rakshak-intent-${part}`;
}

/**
 * Compares a UPI QR payment instruction with the message and purpose the user
 * was told. This only reads the QR content. It never verifies bank
 * transactions, never checks payee ownership and never starts a payment.
 */
export function analyzePaymentIntent(input: PaymentIntentInput): PaymentIntentResult {
  const message = (input.message ?? "").trim().slice(0, 5000);
  const purpose = (input.claimedPurpose ?? "").trim().slice(0, 500);
  const qrRaw = (input.qrRaw ?? "").trim();
  const decoded = decodePaymentQr(qrRaw);
  const combinedClaim = `${message}\n${purpose}`;
  const claimedAmount = parseAmountValue(input.claimedAmount) ?? extractAmountFromText(combinedClaim);
  const receiveClaim = RECEIVE_CLAIM_RE.test(combinedClaim);
  const refundClaim = REFUND_RE.test(combinedClaim);
  const payClaim = PAY_CLAIM_RE.test(combinedClaim);
  const claimedIntent: PaymentIntentResult["claimed"]["intent"] = receiveClaim
    ? "receive"
    : payClaim
      ? "pay"
      : "unsure";

  const qrForEngine =
    qrRaw && decoded.isUpi ? qrRaw : qrRaw || "UPI Rakshak QR check";
  const base = analyzeQrContent(qrForEngine, {
    inputType: "qr",
    claim: {
      intent: claimedIntent,
      text: [message, purpose].filter(Boolean).join(" ").slice(0, 500),
      amount: claimedAmount,
    },
  });
  const baseRuleIds = new Set(base.findings.map((finding) => finding.ruleId));
  const thresholds = resolveThresholds(base.thresholds);
  const mismatches: IntentMismatch[] = [];
  const extraFindings: Finding[] = [];
  let extraPoints = 0;

  const addFinding = (
    ruleId: string,
    indicator: Finding["indicator"],
    scamType: Finding["scamType"],
    points: number,
    matches: string[],
  ) => {
    if (baseRuleIds.has(ruleId)) return;
    extraFindings.push({ ruleId, indicator, scamType, points, matches });
    extraPoints += points;
  };

  if (!decoded.isUpi) {
    mismatches.push({
      type: "non_upi",
      severity: "low",
      points: 0,
      evidence: [qrRaw.slice(0, 160) || "QR content is empty"],
    });
  } else {
    const isPayInstruction = decoded.kind === "upi_pay" || decoded.kind === "upi_other";
    if (receiveClaim && isPayInstruction) {
      const already = baseRuleIds.has("qr_receive_claim_mismatch");
      const points = already ? 0 : 60;
      if (!already) {
        extraFindings.push({
          ruleId: "qr_receive_claim_mismatch",
          indicator: "payment_fraud",
          scamType: "fake_refund_qr",
          points,
          matches: [message || purpose].filter(Boolean).slice(0, 1),
        });
        extraPoints += points;
      }
      mismatches.push({
        type: "receive_vs_pay",
        severity: "high",
        points,
        evidence: [
          `Message or purpose: "${(message || purpose).slice(0, 180)}"`,
          `QR action: ${decoded.kind === "upi_pay" ? "payment request from your account" : "UPI instruction"}`,
          decoded.payeeAddress ? `Payee UPI ID: ${decoded.payeeAddress}` : "Payee UPI ID missing",
        ],
      });
      if (refundClaim) {
        mismatches.push({
          type: "refund_claim",
          severity: "high",
          points: 0,
          evidence: ["Refund or cashback claim is paired with a QR that debits the payer."],
        });
      }
      if (claimedIntent === "receive") {
        mismatches.push({
          type: "purpose_conflict",
          severity: "high",
          points: 0,
          evidence: ["Stated purpose is to receive money, but the QR starts a payment."],
        });
      }
    } else if (claimedIntent === "receive" && decoded.kind === "upi_mandate") {
      mismatches.push({
        type: "purpose_conflict",
        severity: "high",
        points: 0,
        evidence: ["Stated purpose is to receive money, but the QR sets up an autopay mandate."],
      });
    }

    if (decoded.kind === "upi_mandate") {
      const already = baseRuleIds.has("qr_autopay_mandate");
      const points = already ? 0 : 20;
      if (!already) addFinding("qr_autopay_mandate", "payment_fraud", "suspicious_payment_request", points, []);
      mismatches.push({
        type: "mandate",
        severity: "caution",
        points,
        evidence: ["QR action is a UPI mandate (autopay), not a single payment."],
      });
    }

    if (
      decoded.amount !== undefined &&
      claimedAmount !== undefined &&
      Math.abs(decoded.amount - claimedAmount) > 0.009
    ) {
      const already = baseRuleIds.has("qr_amount_mismatch");
      const points = already ? 0 : 24;
      if (!already) {
        addFinding("qr_amount_mismatch", "payment_fraud", "suspicious_payment_request", points, []);
      }
      mismatches.push({
        type: "amount",
        severity: "caution",
        points,
        evidence: [
          `QR amount: ${formatInr(decoded.amount)}`,
          `Claimed amount: ${formatInr(claimedAmount)}`,
        ],
        params: {
          qrAmount: formatInr(decoded.amount),
          claimedAmount: formatInr(claimedAmount),
        },
      });
    }

    // Recipient mismatch: a UPI ID or an organisation named in the message
    // differs from the payee in the QR.
    const messageUpiIds = extractUpiIds(message).filter(
      (id) => id !== decoded.payeeAddress,
    );
    if (messageUpiIds.length > 0 && decoded.payeeAddress) {
      addFinding("intent_recipient_mismatch", "impersonation", "impersonation", 24, messageUpiIds);
      mismatches.push({
        type: "recipient",
        severity: "caution",
        points: 24,
        evidence: [
          `Message mentions UPI ID: ${messageUpiIds.join(", ")}`,
          `QR payee UPI ID: ${decoded.payeeAddress}`,
        ],
        params: {
          claimedRecipient: messageUpiIds.join(", "),
          payee: decoded.payeeName || decoded.payeeAddress,
        },
      });
    } else if (decoded.payeeName) {
      const payeeLower = decoded.payeeName.toLowerCase();
      for (const org of KNOWN_ORGS) {
        if (!org.re.test(combinedClaim)) continue;
        if (payeeLower.includes(org.label.toLowerCase())) continue;
        addFinding("intent_recipient_mismatch", "impersonation", "impersonation", 12, [org.label]);
        mismatches.push({
          type: "recipient",
          severity: "caution",
          points: 12,
          evidence: [
            `Message mentions: ${org.label}`,
            `QR payee name: ${decoded.payeeName}`,
          ],
          params: { claimedRecipient: org.label, payee: decoded.payeeName },
        });
        break;
      }
    }

    if (decoded.note && SUSPICIOUS_NOTE_RE.test(decoded.note)) {
      const noteFindings = analyzeMessage(decoded.note).findings;
      if (noteFindings.length > 0 || /refund|kyc|lottery|prize|fee|otp|pin|urgent|loan/i.test(decoded.note)) {
        addFinding("intent_suspicious_note", "payment_fraud", "suspicious_payment_request", 12, [decoded.note]);
        mismatches.push({
          type: "suspicious_description",
          severity: "caution",
          points: 12,
          evidence: [`Transaction note in QR: "${decoded.note}"`],
        });
      }
    }
  }

  // Message-level red flags not already in the QR result.
  const messageFindings = message.length >= 3 ? analyzeMessage(`${message}\n${purpose}`).findings : [];
  for (const finding of messageFindings) {
    if (!baseRuleIds.has(finding.ruleId)) {
      addFinding(
        finding.ruleId,
        finding.indicator,
        finding.scamType,
        finding.points,
        finding.matches,
      );
    }
  }
  if (messageFindings.length > 0 && !mismatches.some((m) => m.type === "suspicious_description")) {
    mismatches.push({
      type: "suspicious_description",
      severity: "caution",
      points: 0,
      evidence: messageFindings.flatMap((finding) => finding.matches).slice(0, 5),
    });
  }

  // "Non-UPI" and "suspicious description" without a decoded payment QR are
  // findings, not payment-intent mismatches.
  const mismatchTypes = new Set(mismatches.map((m) => m.type));
  const mismatchDetected = Array.from(mismatchTypes).some(
    (type) => type !== "non_upi" && type !== "suspicious_description",
  ) || (mismatchTypes.has("suspicious_description") && decoded.isUpi);

  const score = Math.max(0, Math.min(100, Math.round(base.score + extraPoints)));
  const level = classifyScore(score, thresholds);

  const priority: IntentMismatchType[] = [
    "receive_vs_pay",
    "purpose_conflict",
    "refund_claim",
    "recipient",
    "amount",
    "mandate",
    "suspicious_description",
    "non_upi",
  ];
  const primaryIssue =
    priority.find((type) => mismatchTypes.has(type) && type !== "non_upi") ??
    (mismatchTypes.has("non_upi") ? "non_upi" : null);

  let summaryKey: PaymentIntentResult["summaryKey"] = "intent.summary.noMismatch";
  if (mismatchTypes.has("receive_vs_pay") || mismatchTypes.has("purpose_conflict") || mismatchTypes.has("refund_claim")) {
    summaryKey = "intent.summary.receiveMismatch";
  } else if (mismatchTypes.has("amount")) {
    summaryKey = "intent.summary.amountMismatch";
  } else if (mismatchTypes.has("recipient")) {
    summaryKey = "intent.summary.recipientMismatch";
  } else if (mismatchTypes.has("suspicious_description") || mismatchTypes.has("mandate")) {
    summaryKey = "intent.summary.suspicious";
  }

  const recommendations = [...base.recommendationKeys];
  const addRec = (key: RecommendationKey) => {
    if (!recommendations.includes(key)) recommendations.push(key);
  };
  if (mismatchDetected) addRec("rec.pause_payment");
  if (mismatchTypes.has("receive_vs_pay") || mismatchTypes.has("refund_claim")) addRec("rec.no_qr_or_collect");
  if (mismatchTypes.has("recipient")) addRec("rec.verify_official");
  if (level === "high" || level === "suspicious") addRec("rec.emergency_1930");
  if (level !== "low") {
    const idx = recommendations.indexOf("rec.low_risk");
    if (idx >= 0) recommendations.splice(idx, 1);
  }

  const findings = [...base.findings, ...extraFindings];
  const allUrls = extractUrls(message);
  const unverified: UnverifiedNote[] = [];
  for (const note of base.unverified) {
    if (!unverified.some((item) => item.code === note.code)) unverified.push(note);
  }
  if (allUrls.length > 0) {
    unverified.push({ code: "UNVERIFIED_MESSAGE_UPI_IDS", params: { count: allUrls.length } });
  }

  const categoryFinding =
    findings.find((f) => f.ruleId === "qr_receive_claim_mismatch") ??
    findings.find((f) => f.indicator === "payment_fraud") ??
    findings[0];

  return {
    id: makeId(),
    inputType: "qr",
    analysedAt: new Date().toISOString(),
    score,
    level,
    thresholds,
    mismatchDetected,
    primaryIssue,
    summaryKey,
    decoded,
    claimed: {
      message,
      purpose,
      amount: claimedAmount,
      intent: claimedIntent,
    },
    mismatches,
    findings,
    recommendationKeys: recommendations,
    scamType: categoryFinding?.scamType ?? "normal_or_unclear",
    primaryCategory: categoryFinding?.indicator ?? "none",
    inputText: [message, purpose ? `Purpose: ${purpose}` : "", claimedAmount ? `Claimed amount: ${claimedAmount}` : "", `QR: ${qrRaw}`]
      .filter(Boolean)
      .join("\n")
      .slice(0, 5000),
    unverified,
  };
}
