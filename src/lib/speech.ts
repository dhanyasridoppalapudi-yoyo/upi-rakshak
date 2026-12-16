import type { AnalysisResult } from "../engine";
import type { TranslationKey } from "../i18n";

export type TranslateFn = (
  key: TranslationKey,
  params?: Record<string, string | number>,
) => string;

/**
 * Builds the spoken explanation of an analysis result in the selected language:
 * risk score, classification, detected red flags with their reasons, and the
 * recommended actions.
 */
export function buildSpeechText(result: AnalysisResult, t: TranslateFn): string {
  const parts: string[] = [];

  parts.push(`${t("result.riskScore")}: ${result.score} / 100.`);
  parts.push(`${t("result.status")}: ${t(`level.${result.level}` as TranslationKey)}.`);
  parts.push(t(`result.summary.${result.level}` as TranslationKey));
  parts.push(
    `${t("result.category")}: ${t(`scamType.${result.primaryScamType}` as TranslationKey)}.`,
  );

  if (result.findings.length > 0) {
    parts.push(`${t("result.redFlags")}:`);
    for (const finding of result.findings) {
      const title = t(`rules.${finding.ruleId}.title` as TranslationKey);
      const explanation = t(`rules.${finding.ruleId}.explanation` as TranslationKey);
      parts.push(`${title}. ${explanation}`);
    }
  } else {
    parts.push(t("result.noRedFlagsTitle") + ".");
    parts.push(t("result.noRedFlagsDesc"));
  }

  if (result.recommendationKeys.length > 0) {
    parts.push(`${t("result.recommendations")}:`);
    result.recommendationKeys.forEach((key, index) => {
      parts.push(`${index + 1}. ${t(key as TranslationKey)}`);
    });
  }

  return parts.join(" ");
}
