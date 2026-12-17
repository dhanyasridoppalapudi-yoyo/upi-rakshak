import type {
  AnalysisResult,
  BeforePayResult,
  ConversationAnalysis,
  PaymentIntentResult,
} from "../engine";
import type { TranslationKey } from "../i18n";
import type { UpgradeKey } from "../upgrade/en";
import type { ReportDocument } from "./pdfReport";

type LegacyT = (key: TranslationKey, params?: Record<string, string | number>) => string;
type UpgradeT = (key: UpgradeKey, params?: Record<string, string | number>) => string;

export function buildBaseReport(
  result: AnalysisResult,
  t: LegacyT,
  tu: UpgradeT,
  detectedLanguage: string,
): ReportDocument {
  const redFlags: string[] = [];
  const quotes: string[] = [];
  for (const finding of result.findings) {
    redFlags.push(
      `${t(`rules.${finding.ruleId}.title` as TranslationKey)} (+${finding.points}): ${t(
        `rules.${finding.ruleId}.explanation` as TranslationKey,
      )}`,
    );
    for (const match of finding.matches) quotes.push(match);
  }
  for (const combo of result.combos) {
    redFlags.push(
      `${t(`combos.${combo.comboId}.title` as TranslationKey)} (+${combo.points}): ${t(
        `combos.${combo.comboId}.explanation` as TranslationKey,
      )}`,
    );
  }
  const sections: ReportDocument["sections"] = [
    { heading: tu("report.original"), paragraphs: [result.inputText || tu("common.notSpecified")] },
    {
      heading: tu("report.redFlags"),
      bullets: redFlags.length > 0 ? redFlags : [t("result.noFindings")],
    },
    ...(quotes.length > 0
      ? [{ heading: tu("report.evidence"), quotes: Array.from(new Set(quotes)).slice(0, 10) }]
      : []),
  ];

  if (result.qr) {
    const qrLines: string[] = [];
    qrLines.push(`${tu("intent.kind")}: ${tu(`intent.kind.${result.qr.kind}` as UpgradeKey)}`);
    qrLines.push(`${tu("intent.payee")}: ${result.qr.payeeName ?? "-"}`);
    qrLines.push(`${tu("intent.upiId")}: ${result.qr.upiId ?? "-"}`);
    qrLines.push(`${tu("intent.qrAmount")}: ${result.qr.amount ?? "-"}`);
    qrLines.push(`${tu("intent.qrNote")}: ${result.qr.note ?? "-"}`);
    qrLines.push(`${tu("common.qrResults")}: ${result.qr.raw}`);
    sections.push({ heading: tu("report.qr"), bullets: qrLines });
  }

  sections.push({
    heading: tu("report.recommendations"),
    bullets: result.recommendationKeys.map((key) => t(key as TranslationKey)),
  });
  sections.push({
    heading: tu("report.limits"),
    bullets: [
      ...result.unverified.map((note) => t(`unverified.${note.code}` as TranslationKey, note.params)),
      t("result.standardLimit"),
      tu("intent.note.noBankVerify"),
    ],
  });

  return {
    title: tu("report.title"),
    subtitle: tu("intent.note.noFraudClaim"),
    meta: [
      { label: tu("report.analysisId"), value: result.id },
      { label: tu("report.timestamp"), value: result.analysedAt },
      { label: tu("report.language"), value: detectedLanguage },
      { label: tu("report.category"), value: t(`scamType.${result.primaryScamType}` as TranslationKey) },
      {
        label: tu("report.risk"),
        value: `${result.score}/100 (${t(`level.${result.level}` as TranslationKey)})`,
      },
    ],
    sections,
    footer: tu("report.privacy"),
    pageLabel: (page, total) => tu("report.page", { page, total }),
  };
}

export function buildIntentReport(
  result: PaymentIntentResult,
  t: LegacyT,
  tu: UpgradeT,
): ReportDocument {
  const decoded = result.decoded;
  const decodedLines = decoded.isUpi
    ? [
        `${tu("intent.kind")}: ${tu(`intent.kind.${decoded.kind}` as UpgradeKey)}`,
        `${tu("intent.payee")}: ${decoded.payeeName ?? tu("common.notSpecified")}`,
        `${tu("intent.upiId")}: ${decoded.payeeAddress ?? tu("common.notSpecified")}`,
        `${tu("intent.qrAmount")}: ${decoded.amount ?? tu("common.notSpecified")}`,
        `${tu("intent.currency")}: ${decoded.currency ?? tu("common.notSpecified")}`,
        `${tu("intent.qrNote")}: ${decoded.note ?? tu("common.notSpecified")}`,
        `${tu("intent.reference")}: ${decoded.reference ?? tu("common.notSpecified")}`,
      ]
    : [`${tu("intent.kind")}: ${tu("intent.kind.non_upi")}`, `${tu("common.qrResults")}: ${decoded.raw}`];

  const mismatchLines = result.mismatches.map((mismatch) => {
    const label = tu(`intent.mismatchType.${mismatch.type}` as UpgradeKey);
    const expl = tu(`intent.mismatchExpl.${mismatch.type}` as UpgradeKey, {
      ...(mismatch.params ?? {}),
      qrAmount: mismatch.params?.qrAmount ?? tu("common.notSpecified"),
      claimedAmount: mismatch.params?.claimedAmount ?? tu("common.notSpecified"),
      claimedRecipient: mismatch.params?.claimedRecipient ?? tu("common.notSpecified"),
      payee: mismatch.params?.payee ?? tu("common.notSpecified"),
    });
    return `${label}: ${expl} ${mismatch.evidence.join(" | ")}`;
  });

  const quotes = result.findings.flatMap((finding) => finding.matches).slice(0, 10);

  return {
    title: tu("report.title"),
    subtitle: tu(result.summaryKey),
    meta: [
      { label: tu("report.analysisId"), value: result.id },
      { label: tu("report.timestamp"), value: result.analysedAt },
      { label: tu("report.category"), value: t(`scamType.${result.scamType}` as TranslationKey) },
      {
        label: tu("report.risk"),
        value: `${result.score}/100 (${t(`level.${result.level}` as TranslationKey)})`,
      },
      { label: tu("intent.claimedPurpose"), value: result.claimed.purpose || tu("common.notSpecified") },
      {
        label: tu("intent.claimedAmount"),
        value: result.claimed.amount !== undefined ? `₹${result.claimed.amount}` : tu("common.notSpecified"),
      },
    ],
    sections: [
      { heading: tu("report.original"), paragraphs: [result.claimed.message || tu("common.notSpecified")] },
      { heading: tu("intent.decoded.title"), bullets: decodedLines },
      {
        heading: tu("intent.mismatches.title"),
        bullets: mismatchLines.length > 0 ? mismatchLines : [tu("intent.noMismatches")],
      },
      ...(quotes.length > 0 ? [{ heading: tu("report.evidence"), quotes: Array.from(new Set(quotes)) }] : []),
      {
        heading: tu("report.recommendations"),
        bullets: result.recommendationKeys.map((key) => t(key as TranslationKey)),
      },
      {
        heading: tu("report.limits"),
        bullets: [
          tu("intent.note.noFraudClaim"),
          tu("intent.note.noBankVerify"),
          tu("intent.note.noPayment"),
          tu("intent.note.decodedOnly"),
        ],
      },
    ],
    footer: tu("report.privacy"),
    pageLabel: (page, total) => tu("report.page", { page, total }),
  };
}

export function buildConversationReport(
  result: ConversationAnalysis,
  t: LegacyT,
  tu: UpgradeT,
  detectedLanguage: string,
): ReportDocument {
  const stageLines = result.stages.map((hit) => {
    const title = tu(`conversation.stage.${hit.stage}.title` as UpgradeKey);
    const desc = tu(`conversation.stage.${hit.stage}.desc` as UpgradeKey);
    return `${tu("conversation.messageLabel", { index: hit.messageIndex })} - ${title} (+${hit.points}): ${desc} [${hit.evidence.join(" | ")}]`;
  });
  const timelineLines = result.timeline.map((item) => {
    const stages = item.stages.length
      ? item.stages.map((stage) => tu(`conversation.stage.${stage}.title` as UpgradeKey)).join(", ")
      : tu("conversation.stage.notDetected");
    return `${item.timestamp ? `[${item.timestamp}] ` : ""}${tu("conversation.messageLabel", { index: item.index })}: ${item.text} — ${stages}`;
  });
  const explanation = tu(result.explanationKey, result.explanationParams);
  const quotes = result.evidence.map((item) => item.quote).slice(0, 12);

  return {
    title: tu("report.title"),
    subtitle: tu(result.level === "low" ? "conversation.result.low" : "conversation.result.notDefinitive"),
    meta: [
      { label: tu("report.analysisId"), value: result.id },
      { label: tu("report.timestamp"), value: result.analysedAt },
      { label: tu("report.language"), value: detectedLanguage },
      { label: tu("report.category"), value: t(`scamType.${result.scamType}` as TranslationKey) },
      {
        label: tu("report.risk"),
        value: `${result.score}/100 (${t(`level.${result.level}` as TranslationKey)})`,
      },
    ],
    sections: [
      { heading: tu("report.original"), paragraphs: [result.inputText] },
      {
        heading: tu("conversation.progression"),
        bullets: stageLines.length > 0 ? stageLines : [tu("conversation.timeline.empty")],
      },
      { heading: tu("conversation.timeline"), bullets: timelineLines },
      { heading: tu("conversation.explanation"), paragraphs: [explanation] },
      ...(quotes.length > 0
        ? [{ heading: tu("report.evidence"), quotes: Array.from(new Set(quotes)) }]
        : []),
      {
        heading: tu("report.recommendations"),
        bullets: result.recommendationKeys.map((key) => t(key as TranslationKey)),
      },
      {
        heading: tu("report.limits"),
        bullets: [tu("conversation.result.notDefinitive"), tu("intent.note.noBankVerify")],
      },
    ],
    footer: tu("report.privacy"),
    pageLabel: (page, total) => tu("report.page", { page, total }),
  };
}

export function buildBeforePayReport(
  result: BeforePayResult,
  t: LegacyT,
  tu: UpgradeT,
): ReportDocument {
  const indicatorLines = result.indicators.map((indicator) => {
    const title = tu(`beforePay.ind.${indicator.id}.title` as UpgradeKey);
    const desc = tu(`beforePay.ind.${indicator.id}.desc` as UpgradeKey);
    return `${title}${indicator.points > 0 ? ` (+${indicator.points})` : ""}: ${desc} [${indicator.evidence.join(" | ")}]`;
  });
  const recipientLine = result.recipient.lookalike
    ? tu("beforePay.recipient.lookalike")
    : result.recipient.knownHandle
      ? tu("beforePay.recipient.knownHandle", { provider: result.recipient.provider ?? result.recipient.upiId })
      : tu("beforePay.recipient.unknownHandle");

  return {
    title: tu("report.title"),
    subtitle: tu("beforePay.result.title"),
    meta: [
      { label: tu("report.analysisId"), value: result.id },
      { label: tu("report.timestamp"), value: result.analysedAt },
      { label: tu("report.category"), value: t(`scamType.${result.scamType}` as TranslationKey) },
      {
        label: tu("report.risk"),
        value: `${result.score}/100 (${t(`level.${result.level}` as TranslationKey)})`,
      },
      { label: tu("beforePay.upiId.label"), value: result.recipient.upiId },
      { label: tu("beforePay.amount.label"), value: `₹${result.amount}` },
      { label: tu("common.purpose"), value: result.purpose },
    ],
    sections: [
      ...(result.message
        ? [{ heading: tu("report.original"), paragraphs: [result.message] }]
        : []),
      {
        heading: tu("beforePay.recipientCheck"),
        paragraphs: [recipientLine],
      },
      {
        heading: tu("beforePay.indicatorsTitle"),
        bullets: indicatorLines.length > 0 ? indicatorLines : [tu("beforePay.noIndicators")],
      },
      ...(result.evidence.length > 0
        ? [{ heading: tu("report.evidence"), quotes: Array.from(new Set(result.evidence)).slice(0, 10) }]
        : []),
      { heading: tu("beforePay.actionTitle"), paragraphs: [tu(result.actionKey)] },
      {
        heading: tu("report.recommendations"),
        bullets: result.recommendationKeys.map((key) => t(key as TranslationKey)),
      },
      {
        heading: tu("report.limits"),
        bullets: [tu("beforePay.note.noBankAccess"), tu("beforePay.note.unfamiliar")],
      },
    ],
    footer: tu("report.privacy"),
    pageLabel: (page, total) => tu("report.page", { page, total }),
  };
}
