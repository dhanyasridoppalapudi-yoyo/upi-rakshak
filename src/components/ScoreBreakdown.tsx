import { Calculator, Cpu, Scale } from "lucide-react";
import type { AnalysisResult, ScoreExplanation } from "../engine";
import { useI18n, type TranslationKey } from "../i18n";

function resolveExplanation(result: AnalysisResult): ScoreExplanation {
  if (result.explanation) return result.explanation;
  const rulePoints = result.findings.reduce((sum, f) => sum + f.points, 0);
  const comboPoints = result.combos.reduce((sum, c) => sum + c.points, 0);
  return {
    rulePoints,
    comboPoints,
    modelPoints: result.model?.contribution ?? 0,
    rawScore: result.rawScore ?? rulePoints + comboPoints,
    finalScore: result.score,
    capped: (result.rawScore ?? rulePoints + comboPoints) > 100,
    thresholds: result.thresholds,
  };
}

export default function ScoreBreakdown({ result }: { result: AnalysisResult }) {
  const { t } = useI18n();
  const explanation = resolveExplanation(result);
  const model = result.model ?? { status: "not_active" as const, contribution: 0 };
  const levelLabel = t(`level.${result.level}` as TranslationKey);

  const modelLabelKey =
    model.label === "scam_like"
      ? "result.model.label.scam_like"
      : model.label === "neutral"
        ? "result.model.label.neutral"
        : null;

  return (
    <section className="card p-5 sm:p-7" aria-labelledby="score-breakdown-heading">
      <div className="flex items-center gap-3">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-navy-50 text-navy-700">
          <Calculator className="h-5 w-5" aria-hidden="true" />
        </span>
        <h2
          id="score-breakdown-heading"
          className="text-xl font-bold tracking-tight text-navy-900"
        >
          {t("result.howTitle")}
        </h2>
      </div>

      <dl className="mt-5 grid gap-2 rounded-xl border border-line bg-slate-50/70 p-4 text-sm">
        <div className="flex items-baseline justify-between gap-3">
          <dt className="text-slate-700">{t("result.rulePoints")}</dt>
          <dd className="font-bold text-navy-900 tabular-nums">+{explanation.rulePoints}</dd>
        </div>
        <div className="flex items-baseline justify-between gap-3">
          <dt className="text-slate-700">{t("result.comboPoints")}</dt>
          <dd className="font-bold text-navy-900 tabular-nums">+{explanation.comboPoints}</dd>
        </div>
        <div className="flex items-baseline justify-between gap-3">
          <dt className="text-slate-700">{t("result.modelPoints")}</dt>
          <dd className="font-bold text-navy-900 tabular-nums">+{explanation.modelPoints}</dd>
        </div>
        <div className="mt-1 flex items-baseline justify-between gap-3 border-t border-line pt-2">
          <dt className="font-semibold text-navy-900">{t("result.finalScore")}</dt>
          <dd className="text-lg font-extrabold text-navy-900 tabular-nums">
            {explanation.finalScore}/100
          </dd>
        </div>
      </dl>
      {explanation.capped && (
        <p className="mt-2 text-xs leading-relaxed text-muted">{t("result.scoreCapped")}</p>
      )}

      <div className="mt-5 rounded-xl border border-line p-4">
        <h3 className="flex items-center gap-2 text-base font-bold text-navy-900">
          <Cpu className="h-4 w-4 text-navy-700" aria-hidden="true" />
          {t("result.modelTitle")}
        </h3>
        {model.status === "not_active" && (
          <div className="mt-2">
            <span className="chip border-line bg-slate-100 text-slate-700">
              {t("result.model.notActive")}
            </span>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              {t("result.model.notActiveDesc")}
            </p>
          </div>
        )}
        {model.status === "error" && (
          <p className="mt-2 text-sm leading-relaxed text-danger">{t("result.model.error")}</p>
        )}
        {model.status === "applied" && (
          <div className="mt-3 grid gap-3 text-sm">
            <p className="font-semibold text-navy-900">
              {t("result.model.active", { name: model.providerName ?? model.providerId ?? "" })}
            </p>
            <dl className="grid gap-2 rounded-lg border border-line bg-slate-50/70 p-3 sm:grid-cols-2">
              <div>
                <dt className="text-xs font-bold tracking-wide text-muted uppercase">
                  {t("result.model.classification")}
                </dt>
                <dd className="mt-0.5 font-semibold break-words text-navy-900">
                  {model.label
                    ? modelLabelKey
                      ? t(modelLabelKey)
                      : model.label
                    : t("result.model.label.neutral")}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-bold tracking-wide text-muted uppercase">
                  {t("result.model.confidence")}
                </dt>
                <dd className="mt-0.5 font-semibold text-navy-900">
                  {model.confidence !== undefined
                    ? `${Math.round(Math.max(0, Math.min(1, model.confidence)) * 100)}%`
                    : "—"}
                </dd>
              </div>
            </dl>
            <p className="text-xs leading-relaxed text-muted">
              {t("result.model.confidenceNote")}
            </p>
            {model.evidence && model.evidence.length > 0 && (
              <div>
                <p className="text-xs font-bold tracking-wide text-muted uppercase">
                  {t("result.evidenceLabel")}
                </p>
                <ul className="mt-1.5 flex flex-wrap gap-1.5">
                  {model.evidence.map((item, index) => (
                    <li
                      key={`${item}-${index}`}
                      className="max-w-full rounded-md border border-line bg-white px-2 py-1 text-xs break-words text-slate-700"
                    >
                      “{item}”
                    </li>
                  ))}
                </ul>
              </div>
            )}
            <p className="font-medium text-slate-700">
              {t("result.model.contribution", { points: model.contribution })}
            </p>
            <p className="text-xs leading-relaxed text-muted">{t("result.model.guardrail")}</p>
          </div>
        )}
      </div>

      <div className="mt-5 rounded-xl border border-navy-100 bg-navy-50 p-4">
        <h3 className="flex items-center gap-2 text-base font-bold text-navy-900">
          <Scale className="h-4 w-4 text-navy-700" aria-hidden="true" />
          {t("result.finalReasonTitle")}
        </h3>
        <p className="mt-2 text-sm leading-relaxed font-medium text-navy-900">
          {t("result.finalReason", { score: result.score, level: levelLabel })}
        </p>
        <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
          {t("result.thresholds", {
            low: result.thresholds.lowMax,
            caution: result.thresholds.cautionMax,
            suspicious: result.thresholds.suspiciousMax,
          })}
        </p>
      </div>
    </section>
  );
}
