export type IndicatorCategory =
  | "urgency"
  | "fake_kyc"
  | "payment_fraud"
  | "impersonation"
  | "suspicious_link"
  | "lure"
  | "none";

export type ScamType =
  | "fake_kyc"
  | "electricity_scam"
  | "fake_refund_qr"
  | "lottery_prize"
  | "advance_fee_scam"
  | "job_investment_scam"
  | "impersonation"
  | "otp_pin_theft"
  | "suspicious_link"
  | "suspicious_payment_request"
  | "limited_offer"
  | "normal_or_unclear";

export type RiskLevel = "low" | "caution" | "suspicious" | "high";

export interface Thresholds {
  lowMax: number;
  cautionMax: number;
  suspiciousMax: number;
}

export interface Finding {
  ruleId: string;
  indicator: IndicatorCategory;
  scamType: ScamType;
  points: number;
  matches: string[];
}

export interface ComboFinding {
  comboId: string;
  points: number;
}

export type RecommendationKey =
  | "rec.never_share"
  | "rec.pause_payment"
  | "rec.dont_click_link"
  | "rec.verify_official"
  | "rec.use_official_number"
  | "rec.no_qr_or_collect"
  | "rec.no_fee_for_reward"
  | "rec.credential_if_shared"
  | "rec.emergency_1930"
  | "rec.low_risk";

export type UnverifiedCode =
  | "RULE_BASED_LIMIT"
  | "LOW_SCORE_NOT_SAFE"
  | "UNVERIFIED_UPI_KNOWN"
  | "UNVERIFIED_UPI_UNKNOWN"
  | "UNVERIFIED_UPI_LOOKALIKE"
  | "UNVERIFIED_MESSAGE_UPI_IDS"
  | "UNVERIFIED_QR_PAYMENT"
  | "UNVERIFIED_QR_CLAIM_MISMATCH"
  | "UNVERIFIED_QR_NON_UPI"
  | "UNVERIFIED_OCR_TEXT";

export interface UnverifiedNote {
  code: UnverifiedCode;
  params?: Record<string, string | number>;
}

export type QrClaimIntent = "receive" | "pay" | "unsure";

export type QrKind = "upi_pay" | "upi_mandate" | "upi_other" | "url" | "text";

export type QrSummaryCode =
  | "receive_mismatch"
  | "amount_mismatch"
  | "payment_confirmed"
  | "unsure"
  | "not_upi";

export interface QrDetails {
  raw: string;
  kind: QrKind;
  isUpiPayment: boolean;
  payeeName?: string;
  upiId?: string;
  amount?: number;
  currency?: string;
  note?: string;
  handleStatus: "known" | "unknown" | "invalid" | "none";
  provider?: string;
  claim: {
    intent: QrClaimIntent;
    text?: string;
    amount?: number;
  };
  claimAmount?: number;
  amountMismatch: boolean;
  summaryCode: QrSummaryCode;
}

export type InputType = "message" | "payment" | "image" | "qr";

export type FeedbackType = "false_positive" | "false_negative";

export type ModelStatus = "not_active" | "applied" | "error";

/** Result of the optional text-classification model component. */
export interface ModelAssessment {
  status: ModelStatus;
  providerId?: string;
  providerName?: string;
  /** Model's own label, for example "scam_like" or "neutral". */
  label?: string;
  /** Model's confidence in its own label (0..1). Not a probability of fraud. */
  confidence?: number;
  evidence?: string[];
  contribution: number;
}

/** Transparent arithmetic behind the final risk score. */
export interface ScoreExplanation {
  rulePoints: number;
  comboPoints: number;
  modelPoints: number;
  rawScore: number;
  finalScore: number;
  capped: boolean;
  thresholds: Thresholds;
}

export type LanguageTier = "script" | "romanized" | "mixed";

export interface LanguageHit {
  code: string;
  name: string;
  script: string;
  tier: LanguageTier;
}

export interface RegionalPhrase {
  phrase: string;
  language: string;
  ruleId: string;
}

export type LanguageSummaryKey =
  | "language.summary.clean"
  | "language.summary.regional"
  | "language.summary.mixed";

/** Regional language detection and suspicious phrase evidence. */
export interface LanguageAnalysis {
  detected: LanguageHit[];
  mixed: boolean;
  transliterated: boolean;
  phrases: RegionalPhrase[];
  indicatorCount: number;
  summaryKey: LanguageSummaryKey;
  originalPreserved: boolean;
}

export interface AnalysisResult {
  id: string;
  inputType: InputType;
  analysedAt: string;
  score: number;
  rawScore: number;
  level: RiskLevel;
  primaryCategory: IndicatorCategory;
  primaryScamType: ScamType;
  findings: Finding[];
  combos: ComboFinding[];
  recommendationKeys: RecommendationKey[];
  unverified: UnverifiedNote[];
  qr?: QrDetails;
  thresholds: Thresholds;
  /** Original submitted text or a readable summary, kept for user feedback review. */
  inputText: string;
  explanation: ScoreExplanation;
  model: ModelAssessment;
  ruleCount: number;
  version: string;
  /** Present when regional language analysis ran on a text message. */
  languageAnalysis?: LanguageAnalysis;
}

export interface AnalysisOptions {
  thresholds?: Partial<Thresholds>;
  inputType?: InputType;
}
