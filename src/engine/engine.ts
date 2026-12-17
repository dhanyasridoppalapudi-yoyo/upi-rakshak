import {
  ENGINE_VERSION,
  classifyScore,
  resolveThresholds,
} from "./config";
import { COMBO_IDS, TEXT_RULES, isNegatedMatch } from "./rules";
import type { RuleContext, RuleDef } from "./rules";
import type {
  AnalysisOptions,
  AnalysisResult,
  ComboFinding,
  Finding,
  IndicatorCategory,
  InputType,
  ModelAssessment,
  QrDetails,
  RecommendationKey,
  RiskLevel,
  ScamType,
  ScoreExplanation,
  Thresholds,
  UnverifiedNote,
  LanguageAnalysis,
} from "./types";
import { analyzeRegionalText } from "./regional";
import { extractUrls } from "./urls";
import {
  extractUpiIds,
  hasUpiHandleWarning,
  inspectUpiId,
  isValidUpiId,
  normaliseUpiId,
} from "./upi";

export class EngineInputError extends Error {
  code: string;
  constructor(code: string, message: string) {
    super(message);
    this.name = "EngineInputError";
    this.code = code;
  }
}

export function normalizeText(text: string): string {
  return text
    .normalize("NFC")
    .toLowerCase()
    .replace(/[’‘]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[।॥]/g, ".");
}

const RULE_GROUPS = new Map<string, string | undefined>();
for (const rule of TEXT_RULES) RULE_GROUPS.set(rule.id, rule.group);
RULE_GROUPS.set("payment_pin_for_receiving", "upi_pin_request");

// The specific KYC suspension rule must win over the generic account-block rule
// when both describe the same threat.
const KYC_THREAT_RULE = TEXT_RULES.find((r) => r.id === "fake_kyc_suspension_threat");
const RULE_EVAL_ORDER = [
  ...(KYC_THREAT_RULE ? [KYC_THREAT_RULE] : []),
  ...TEXT_RULES.filter((r) => r.id !== "fake_kyc_suspension_threat"),
];

function matchRule(rule: RuleDef, ctx: RuleContext): string[] {
  const matches: string[] = [];
  const push = (raw: string) => {
    const cleaned = raw.trim().replace(/\s+/g, " ").slice(0, 220);
    if (cleaned && !matches.includes(cleaned) && matches.length < 4) matches.push(cleaned);
  };

  if (rule.custom) {
    for (const value of rule.custom(ctx)) push(value);
    return matches;
  }
  if (!rule.patterns) return matches;

  for (const pattern of rule.patterns) {
    pattern.lastIndex = 0;
    let match: RegExpExecArray | null;
    while ((match = pattern.exec(ctx.text)) !== null) {
      if (match[0].length === 0) {
        pattern.lastIndex += 1;
        continue;
      }
      if (rule.checkNegation && isNegatedMatch(ctx.text, match.index, match[0])) continue;
      push(match[0]);
    }
  }
  return matches;
}

/**
 * Runs the text rules on a message. Existing findings are kept, and rule groups
 * already present are not scored a second time.
 */
export function collectTextFindings(text: string, existing: Finding[] = []): Finding[] {
  const findings = [...existing];
  const usedGroups = new Set<string>();
  const usedRuleIds = new Set<string>();
  for (const finding of existing) {
    usedRuleIds.add(finding.ruleId);
    const group = RULE_GROUPS.get(finding.ruleId);
    if (group) usedGroups.add(group);
  }

  const ctx: RuleContext = {
    text: normalizeText(text),
    original: text,
    urls: extractUrls(text),
    upiIds: extractUpiIds(text),
  };

  for (const rule of RULE_EVAL_ORDER) {
    if (usedRuleIds.has(rule.id)) continue;
    if (rule.group && usedGroups.has(rule.group)) continue;
    const matches = matchRule(rule, ctx);
    if (matches.length === 0) continue;
    findings.push({
      ruleId: rule.id,
      indicator: rule.indicator,
      scamType: rule.scamType,
      points: rule.weight,
      matches,
    });
    usedRuleIds.add(rule.id);
    if (rule.group) usedGroups.add(rule.group);
  }
  return findings;
}

const CREDENTIAL_RULES = new Set([
  "credential_otp_request",
  "credential_upi_pin_share",
  "credential_upi_pin_enter",
  "credential_bank_details_request",
]);

const RECEIVE_TRAP_RULES = new Set([
  "payment_qr_to_receive",
  "payment_collect_refund",
  "payment_collect_cancel_trick",
  "payment_refund_approve",
]);

/** Combination bonuses. They add risk only when separate indicators appear together. */
export function computeCombos(findings: Finding[]): ComboFinding[] {
  const ids = new Set(findings.map((f) => f.ruleId));
  const hasAny = (...wanted: string[]) => wanted.some((id) => ids.has(id));
  const combos: ComboFinding[] = [];
  const add = (comboId: (typeof COMBO_IDS)[number], points: number, condition: boolean) => {
    if (condition) combos.push({ comboId, points });
  };

  const hasFakeKyc = findings.some(
    (f) => f.indicator === "fake_kyc" || f.scamType === "fake_kyc",
  );
  const hasUrgency = findings.some((f) => f.indicator === "urgency");
  const hasLink = findings.some((f) => f.indicator === "suspicious_link");
  const hasCredential = findings.some((f) => CREDENTIAL_RULES.has(f.ruleId));
  const hasReceiveTrap = findings.some((f) => RECEIVE_TRAP_RULES.has(f.ruleId));
  const hasOtherThanCredential = findings.some((f) => !CREDENTIAL_RULES.has(f.ruleId));
  const hasImpersonation = findings.some((f) => f.indicator === "impersonation");

  add("combo_kyc_urgency_link", 10, hasFakeKyc && hasUrgency && hasLink);
  add(
    "combo_credential_with_context",
    14,
    hasCredential && hasOtherThanCredential && !(hasReceiveTrap && hasCredential),
  );
  add("combo_receive_money_trap", 14, hasReceiveTrap && hasCredential);
  add("combo_pin_for_receiving", 21, ids.has("payment_pin_for_receiving"));

  const utilityPressure = hasAny(
    "urgency_immediate_payment",
    "payment_unexpected_demand",
    "payment_upfront_fee",
    "payment_link_request",
    "payment_collect_refund",
  );
  add(
    "combo_utility_payment_pressure",
    16,
    ids.has("urgency_electricity_disconnect") && utilityPressure && (hasLink || hasImpersonation),
  );
  add(
    "combo_prize_fee",
    16,
    ids.has("lure_prize_winner") && ids.has("payment_upfront_fee"),
  );
  add(
    "combo_authority_pressure",
    10,
    hasImpersonation &&
      (hasUrgency || findings.some((f) => f.indicator === "payment_fraud") || hasAny(...CREDENTIAL_RULES)),
  );

  return combos;
}

const SCAM_PRIORITY: ScamType[] = [
  "electricity_scam",
  "fake_refund_qr",
  "fake_kyc",
  "otp_pin_theft",
  "advance_fee_scam",
  "lottery_prize",
  "job_investment_scam",
  "impersonation",
  "suspicious_link",
  "suspicious_payment_request",
  "limited_offer",
  "normal_or_unclear",
];

const INDICATOR_PRIORITY: IndicatorCategory[] = [
  "fake_kyc",
  "payment_fraud",
  "impersonation",
  "urgency",
  "suspicious_link",
  "lure",
  "none",
];

function pickPrimary(findings: Finding[]): {
  scamType: ScamType;
  indicator: IndicatorCategory;
} {
  if (findings.length === 0) {
    return { scamType: "normal_or_unclear", indicator: "none" };
  }

  const typeTotals = new Map<ScamType, { total: number; max: number }>();
  for (const f of findings) {
    const entry = typeTotals.get(f.scamType) ?? { total: 0, max: 0 };
    entry.total += f.points;
    entry.max = Math.max(entry.max, f.points);
    typeTotals.set(f.scamType, entry);
  }
  const sortedTypes = Array.from(typeTotals.entries()).sort((a, b) => {
    if (b[1].total !== a[1].total) return b[1].total - a[1].total;
    if (b[1].max !== a[1].max) return b[1].max - a[1].max;
    return SCAM_PRIORITY.indexOf(a[0]) - SCAM_PRIORITY.indexOf(b[0]);
  });
  let scamType = sortedTypes[0]?.[0] ?? "normal_or_unclear";
  const ruleIds = new Set(findings.map((f) => f.ruleId));
  // Contextual overrides: the lure or utility threat names the scam more clearly
  // than the generic fee or urgency rule that also matched.
  if (ruleIds.has("lure_prize_winner")) scamType = "lottery_prize";
  else if (ruleIds.has("urgency_electricity_disconnect")) scamType = "electricity_scam";

  const indicatorTotals = new Map<IndicatorCategory, number>();
  for (const f of findings) {
    indicatorTotals.set(f.indicator, (indicatorTotals.get(f.indicator) ?? 0) + f.points);
  }
  const sortedIndicators = Array.from(indicatorTotals.entries()).sort((a, b) => {
    if (b[1] !== a[1]) return b[1] - a[1];
    return INDICATOR_PRIORITY.indexOf(a[0]) - INDICATOR_PRIORITY.indexOf(b[0]);
  });
  return { scamType, indicator: sortedIndicators[0]?.[0] ?? "none" };
}

function buildRecommendations(
  findings: Finding[],
  level: RiskLevel,
  score: number,
  thresholds: Thresholds,
): RecommendationKey[] {
  const ids = new Set(findings.map((f) => f.ruleId));
  const indicators = new Set(findings.map((f) => f.indicator));
  const types = new Set(findings.map((f) => f.scamType));
  const recommendations: RecommendationKey[] = [];
  const add = (key: RecommendationKey) => {
    if (!recommendations.includes(key)) recommendations.push(key);
  };

  const sharedSecret = [
    "credential_otp_request",
    "credential_upi_pin_share",
    "credential_upi_pin_enter",
    "credential_bank_details_request",
    "payment_pin_for_receiving",
  ].some((id) => ids.has(id));
  const receiveTrap =
    findings.some((f) => RECEIVE_TRAP_RULES.has(f.ruleId)) ||
    ids.has("payment_pin_for_receiving") ||
    ids.has("qr_receive_claim_mismatch") ||
    ids.has("qr_autopay_mandate");

  if (receiveTrap) add("rec.no_qr_or_collect");
  if (indicators.has("suspicious_link")) add("rec.dont_click_link");
  add("rec.never_share");
  if (sharedSecret) add("rec.credential_if_shared");
  if (ids.has("payment_upfront_fee") || ids.has("lure_prize_winner")) {
    add("rec.no_fee_for_reward");
  }
  if (
    types.has("fake_kyc") ||
    types.has("electricity_scam") ||
    indicators.has("fake_kyc")
  ) {
    add("rec.verify_official");
  }
  if (indicators.has("impersonation") || ids.has("impersonation_electricity_dept")) {
    add("rec.use_official_number");
  }
  if (
    score > thresholds.lowMax ||
    indicators.has("payment_fraud") ||
    ids.has("qr_amount_mismatch")
  ) {
    add("rec.pause_payment");
  }
  if (level === "high" || level === "suspicious" || sharedSecret) {
    add("rec.emergency_1930");
  }
  if (level === "low") add("rec.low_risk");
  return recommendations;
}

export interface BuildResultInput {
  inputType: InputType;
  findings: Finding[];
  combos: ComboFinding[];
  extraUnverified?: UnverifiedNote[];
  qr?: QrDetails;
  inputText?: string;
  model?: ModelAssessment;
  languageAnalysis?: LanguageAnalysis;
}

/** Default model assessment: no model provider is active. */
export function inactiveModelAssessment(): ModelAssessment {
  return { status: "not_active", contribution: 0 };
}

function buildUnverified(
  level: RiskLevel,
  extra: UnverifiedNote[] = [],
): UnverifiedNote[] {
  const unverified: UnverifiedNote[] = [{ code: "RULE_BASED_LIMIT" }];
  if (level === "low") unverified.push({ code: "LOW_SCORE_NOT_SAFE" });
  for (const note of extra) {
    if (!unverified.some((n) => n.code === note.code)) unverified.push(note);
  }
  return unverified;
}

function buildExplanation(
  rulePoints: number,
  comboPoints: number,
  modelPoints: number,
  thresholds: Thresholds,
): { explanation: ScoreExplanation; score: number } {
  const rawScore = rulePoints + comboPoints + modelPoints;
  const score = Math.max(0, Math.min(100, Math.round(rawScore)));
  return {
    score,
    explanation: {
      rulePoints: Math.round(rulePoints),
      comboPoints: Math.round(comboPoints),
      modelPoints: Math.round(modelPoints),
      rawScore: Math.round(rawScore),
      finalScore: score,
      capped: rawScore > 100,
      thresholds,
    },
  };
}

export function buildResult(
  input: BuildResultInput,
  options?: AnalysisOptions,
): AnalysisResult {
  const thresholds = resolveThresholds(options?.thresholds);
  const rulePoints = input.findings.reduce((sum, f) => sum + f.points, 0);
  const comboPoints = input.combos.reduce((sum, c) => sum + c.points, 0);
  const model: ModelAssessment = input.model ?? inactiveModelAssessment();
  const { explanation, score } = buildExplanation(
    rulePoints,
    comboPoints,
    model.contribution,
    thresholds,
  );
  const level = classifyScore(score, thresholds);
  const primary = pickPrimary(input.findings);
  const recommendationKeys = buildRecommendations(input.findings, level, score, thresholds);
  const unverified = buildUnverified(level, input.extraUnverified);

  const idPart =
    typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;

  return {
    id: `rakshak-${idPart}`,
    inputType: input.inputType,
    analysedAt: new Date().toISOString(),
    score,
    rawScore: Math.round(explanation.rawScore),
    level,
    primaryCategory: primary.indicator,
    primaryScamType: primary.scamType,
    findings: input.findings,
    combos: input.combos,
    recommendationKeys,
    unverified,
    qr: input.qr,
    thresholds,
    inputText: (input.inputText ?? "").trim().slice(0, 5000),
    explanation,
    model,
    ruleCount: TEXT_RULES.length,
    version: ENGINE_VERSION,
    ...(input.languageAnalysis ? { languageAnalysis: input.languageAnalysis } : {}),
  };
}

/**
 * Re-scores an existing rule-based result with a model contribution, while
 * keeping the rule findings. Guardrails are enforced by the caller.
 */
export function applyModelAssessment(
  base: AnalysisResult,
  model: ModelAssessment,
  options?: AnalysisOptions,
): AnalysisResult {
  const thresholds = resolveThresholds(options?.thresholds ?? base.thresholds);
  const rulePoints = base.findings.reduce((sum, f) => sum + f.points, 0);
  const comboPoints = base.combos.reduce((sum, c) => sum + c.points, 0);
  const contribution = Math.max(0, Math.round(model.contribution));
  const { explanation, score } = buildExplanation(
    rulePoints,
    comboPoints,
    contribution,
    thresholds,
  );
  const level = classifyScore(score, thresholds);
  const recommendationKeys = buildRecommendations(base.findings, level, score, thresholds);
  const extra: UnverifiedNote[] = base.unverified.filter(
    (note) => note.code !== "RULE_BASED_LIMIT" && note.code !== "LOW_SCORE_NOT_SAFE",
  );
  return {
    ...base,
    score,
    rawScore: Math.round(explanation.rawScore),
    level,
    recommendationKeys,
    unverified: buildUnverified(level, extra),
    thresholds,
    explanation,
    model: { ...model, contribution },
  };
}

export interface MessageAnalysisOptions extends AnalysisOptions {
  ocr?: boolean;
}

export function analyzeMessage(
  text: string,
  options: MessageAnalysisOptions = {},
): AnalysisResult {
  if (typeof text !== "string" || text.trim().length === 0) {
    throw new EngineInputError("EMPTY_MESSAGE", "Enter a message to check.");
  }
  const baseFindings = collectTextFindings(text);
  const regional = analyzeRegionalText(text, baseFindings);
  const findings = regional.findings;
  const combos = computeCombos(findings);

  const extraUnverified: UnverifiedNote[] = [];
  if (options.ocr) extraUnverified.push({ code: "UNVERIFIED_OCR_TEXT" });

  const upiIds = extractUpiIds(text);
  if (upiIds.length > 0) {
    extraUnverified.push({
      code: "UNVERIFIED_MESSAGE_UPI_IDS",
      params: { count: upiIds.length },
    });
  }
  const flagged = upiIds.map((id) => inspectUpiId(id)).find((info) => hasUpiHandleWarning(info));
  if (flagged) {
    extraUnverified.push({
      code: "UNVERIFIED_UPI_LOOKALIKE",
      params: {
        id: flagged.normalized,
        handle: flagged.handle,
        closest: flagged.closestHandle ?? flagged.brandCopycat ?? flagged.handle,
      },
    });
  }

  return buildResult(
    {
      inputType: options.inputType ?? "message",
      findings,
      combos,
      extraUnverified,
      inputText: text,
      languageAnalysis: regional.languageAnalysis,
    },
    options,
  );
}

export interface PaymentDetailsInput {
  upiId: string;
  amount?: string | number;
  note?: string;
}

export function parseAmount(value: string | number | undefined): number | undefined {
  if (value === undefined || value === null) return undefined;
  const cleaned = String(value).replace(/[₹,\s]/g, "").replace(/^rs\.?/i, "");
  if (cleaned === "") return undefined;
  if (!/^\d+(?:\.\d{1,2})?$/.test(cleaned)) {
    throw new EngineInputError("INVALID_AMOUNT", "Enter a valid amount greater than zero.");
  }
  const amount = Number(cleaned);
  if (!Number.isFinite(amount) || amount <= 0 || amount > 1_000_000_000) {
    throw new EngineInputError("INVALID_AMOUNT", "Enter a valid amount greater than zero.");
  }
  return amount;
}

export function analyzePaymentDetails(
  input: PaymentDetailsInput,
  options: AnalysisOptions = {},
): AnalysisResult {
  const rawId = typeof input.upiId === "string" ? input.upiId.trim() : "";
  if (!isValidUpiId(rawId)) {
    throw new EngineInputError(
      "INVALID_UPI_ID",
      "Enter a valid UPI ID, like name@bank.",
    );
  }
  parseAmount(input.amount);

  const info = inspectUpiId(normaliseUpiId(rawId));
  const baseFindings: Finding[] = [];
  if (hasUpiHandleWarning(info)) {
    baseFindings.push({
      ruleId: "impersonation_upi_handle",
      indicator: "impersonation",
      scamType: "impersonation",
      points: 30,
      matches: [info.normalized],
    });
  }

  const note = typeof input.note === "string" ? input.note : "";
  const findings = collectTextFindings(note, baseFindings);
  const combos = computeCombos(findings);

  const extraUnverified: UnverifiedNote[] = [];
  if (hasUpiHandleWarning(info)) {
    extraUnverified.push({
      code: "UNVERIFIED_UPI_LOOKALIKE",
      params: {
        id: info.normalized,
        handle: info.handle,
        closest: info.closestHandle ?? info.brandCopycat ?? info.handle,
      },
    });
  } else if (info.knownHandle) {
    extraUnverified.push({
      code: "UNVERIFIED_UPI_KNOWN",
      params: {
        id: info.normalized,
        handle: info.handle,
        provider: info.provider ?? info.handle,
      },
    });
  } else {
    extraUnverified.push({
      code: "UNVERIFIED_UPI_UNKNOWN",
      params: { id: info.normalized, handle: info.handle },
    });
  }

  const amountValue = parseAmount(input.amount);
  const inputText = [
    `UPI ID: ${rawId}`,
    amountValue !== undefined ? `Amount: INR ${amountValue}` : null,
    note.trim() ? `Note: ${note.trim()}` : null,
  ]
    .filter(Boolean)
    .join("\n");

  return buildResult(
    {
      inputType: options.inputType ?? "payment",
      findings,
      combos,
      extraUnverified,
      inputText,
    },
    options,
  );
}

/** Formats a risk report as plain text for copying. All labels come from translations. */
export function formatReportText(
  result: AnalysisResult,
  t: (key: string, params?: Record<string, string | number>) => string,
): string {
  const lines: string[] = [];
  lines.push(t("copy.title"));
  lines.push(`${t("result.riskScore")}: ${result.score}/100`);
  lines.push(`${t("result.status")}: ${t(`level.${result.level}`)}`);
  lines.push(`${t("result.category")}: ${t(`scamType.${result.primaryScamType}`)}`);
  lines.push("");
  lines.push(t("result.redFlags"));
  if (result.findings.length === 0) {
    lines.push(`- ${t("result.noFindings")}`);
  } else {
    for (const finding of result.findings) {
      lines.push(
        `- ${t(`rules.${finding.ruleId}.title`)} (+${finding.points}): ${t(`rules.${finding.ruleId}.explanation`)}`,
      );
    }
  }
  if (result.combos.length > 0) {
    lines.push("");
    lines.push(t("result.combos"));
    for (const combo of result.combos) {
      lines.push(`- ${t(`combos.${combo.comboId}.title`)} (+${combo.points})`);
    }
  }
  const phrases = Array.from(new Set(result.findings.flatMap((f) => f.matches)));
  if (phrases.length > 0) {
    lines.push("");
    lines.push(t("result.phrases"));
    for (const phrase of phrases) lines.push(`- "${phrase}"`);
  }
  lines.push("");
  lines.push(t("result.recommendations"));
  for (const key of result.recommendationKeys) lines.push(`- ${t(key)}`);
  lines.push("");
  lines.push(t("result.limitsTitle"));
  for (const note of result.unverified) lines.push(`- ${t(`unverified.${note.code}`, note.params)}`);
  lines.push(`- ${t("result.standardLimit")}`);
  lines.push("");
  lines.push(`${t("copy.generatedBy")} (${result.analysedAt})`);
  return lines.join("\n");
}
