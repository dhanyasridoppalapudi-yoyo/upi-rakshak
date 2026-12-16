import {
  AlertTriangle,
  CheckCircle2,
  Info,
  ListChecks,
  QrCode,
  ShieldAlert,
  Sparkles,
} from "lucide-react";
import type { AnalysisResult, QrDetails, RiskLevel } from "../engine";
import { useI18n, type TranslationKey } from "../i18n";
import { formatDateTime, formatMoney } from "../lib/format";
import ScoreBreakdown from "./ScoreBreakdown";
import { LEVEL_STYLES, Notice, RiskBadge, RiskGauge, type NoticeTone } from "./ui";

function QrSummary({ qr, lang }: { qr: QrDetails; lang: string }) {
  const { t } = useI18n();
  const payeeMissing = !qr.upiId || qr.handleStatus === "invalid" || qr.handleStatus === "none";

  let text: string;
  let tone: NoticeTone;

  if (!qr.isUpiPayment) {
    text = t("qrSummary.not_upi");
    tone = "neutral";
  } else if (qr.summaryCode === "receive_mismatch") {
    text = t("qrSummary.receive_mismatch");
    tone = "danger";
  } else if (payeeMissing) {
    text = t("qrSummary.paymentNoPayee");
    tone = "danger";
  } else if (qr.summaryCode === "amount_mismatch" && qr.amount !== undefined && qr.claimAmount !== undefined) {
    text = t("qrSummary.amount_mismatch", {
      qrAmount: formatMoney(qr.amount, qr.currency, lang),
      claimAmount: formatMoney(qr.claimAmount, qr.currency, lang),
    });
    tone = "warning";
  } else if (qr.summaryCode === "unsure") {
    text = t("qrSummary.unsure");
    tone = "warning";
  } else {
    text = t("qrSummary.payment_confirmed", {
      payee: qr.payeeName || qr.upiId || t("result.qrUnknown"),
    });
    tone = "info";
  }

  return <Notice tone={tone}>{text}</Notice>;
}

function QrDetailsCard({ qr }: { qr: QrDetails }) {
  const { t, lang } = useI18n();

  const intentText = !qr.isUpiPayment
    ? t("result.qrDoesNonUpi")
    : qr.kind === "upi_pay"
      ? t("result.qrDoesPay")
      : qr.kind === "upi_mandate"
        ? t("result.qrDoesMandate")
        : t("result.qrDoesOther");

  const claimLabel = t(`result.qrClaim.${qr.claim.intent}` as TranslationKey);
  const amountText =
    qr.amount !== undefined ? formatMoney(qr.amount, qr.currency, lang) : t("result.qrNotSpecified");

  return (
    <section className="card p-5 sm:p-7" aria-labelledby="qr-details-heading">
      <div className="flex items-center gap-3">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-navy-50 text-navy-700">
          <QrCode className="h-5 w-5" aria-hidden="true" />
        </span>
        <h2 id="qr-details-heading" className="text-xl font-bold tracking-tight text-navy-900">
          {t("result.qrTitle")}
        </h2>
      </div>

      <div className="mt-5">
        <p className="eyebrow mb-2">{t("result.qrWarningsTitle")}</p>
        <QrSummary qr={qr} lang={lang} />
      </div>

      <dl className="mt-6 grid gap-x-8 gap-y-4 sm:grid-cols-2">
        <div>
          <dt className="text-xs font-bold tracking-wide text-muted uppercase">
            {t("result.qrType")}
          </dt>
          <dd className="mt-1 text-sm font-semibold break-words text-navy-900">
            {t(`qrKind.${qr.kind}` as TranslationKey)}
          </dd>
        </div>
        <div>
          <dt className="text-xs font-bold tracking-wide text-muted uppercase">
            {t("result.qrIntent")}
          </dt>
          <dd className="mt-1 text-sm leading-relaxed text-slate-700">{intentText}</dd>
        </div>

        {qr.isUpiPayment && (
          <>
            <div>
              <dt className="text-xs font-bold tracking-wide text-muted uppercase">
                {t("result.qrPayee")}
              </dt>
              <dd className="mt-1 text-sm font-semibold break-words text-navy-900">
                {qr.payeeName || t("result.qrUnknown")}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-bold tracking-wide text-muted uppercase">
                {t("result.qrUpi")}
              </dt>
              <dd className="mt-1 font-mono text-sm break-all text-navy-900">
                {qr.upiId || t("result.qrUnknown")}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-bold tracking-wide text-muted uppercase">
                {t("result.qrAmount")}
              </dt>
              <dd className="mt-1 text-sm font-semibold text-navy-900">{amountText}</dd>
            </div>
            <div>
              <dt className="text-xs font-bold tracking-wide text-muted uppercase">
                {t("result.qrNote")}
              </dt>
              <dd className="mt-1 text-sm break-words text-slate-700">
                {qr.note || t("result.qrUnknown")}
              </dd>
            </div>
          </>
        )}

        <div>
          <dt className="text-xs font-bold tracking-wide text-muted uppercase">
            {t("result.qrClaim")}
          </dt>
          <dd className="mt-1 text-sm font-semibold text-navy-900">{claimLabel}</dd>
        </div>
        <div>
          <dt className="text-xs font-bold tracking-wide text-muted uppercase">
            {t("result.qrClaimAmount")}
          </dt>
          <dd className="mt-1 text-sm font-semibold text-navy-900">
            {qr.claimAmount !== undefined
              ? formatMoney(qr.claimAmount, qr.currency, lang)
              : t("result.qrNotSpecified")}
          </dd>
        </div>
      </dl>

      {qr.claim.text && (
        <blockquote className="mt-4 rounded-xl border border-line bg-slate-50 px-4 py-3 text-sm leading-relaxed text-slate-700">
          “{qr.claim.text}”
        </blockquote>
      )}

      <details className="mt-5 rounded-xl border border-line bg-slate-50">
        <summary className="flex min-h-11 items-center px-4 py-2.5 text-sm font-semibold text-navy-800">
          {t("result.qrRaw")}
        </summary>
        <pre className="overflow-x-auto border-t border-line px-4 py-3 font-mono text-xs leading-relaxed break-all whitespace-pre-wrap text-slate-700">
          {qr.raw}
        </pre>
      </details>
    </section>
  );
}

export default function AnalysisResultView({ result }: { result: AnalysisResult }) {
  const { t, lang } = useI18n();
  const levelStyle = LEVEL_STYLES[result.level as RiskLevel];
  const LevelIcon = levelStyle.icon;
  const phrases = Array.from(
    new Set(result.findings.flatMap((finding) => finding.matches).filter(Boolean)),
  );

  return (
    <div className="grid gap-5">
      <section
        className="card border-t-4 p-5 sm:p-7"
        style={{ borderTopColor: levelStyle.hex }}
        aria-labelledby="summary-heading"
      >
        <div className="flex flex-col items-start gap-6 sm:flex-row sm:items-center">
          <RiskGauge score={result.score} level={result.level} />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <RiskBadge level={result.level} />
              <span className="chip border-line bg-slate-50 text-slate-600">
                <LevelIcon className="h-3.5 w-3.5" aria-hidden="true" />
                {t(result.findings.length === 1 ? "result.redFlagCount" : "result.redFlagsCount", {
                  count: result.findings.length,
                })}
              </span>
            </div>
            <h2 id="summary-heading" className="mt-3 text-sm font-bold tracking-wide text-muted uppercase">
              {t("result.category")}
            </h2>
            <p className="mt-0.5 text-xl font-extrabold tracking-tight text-navy-900 sm:text-2xl">
              {t(`scamType.${result.primaryScamType}` as TranslationKey)}
            </p>
            <p className="mt-2 text-base leading-relaxed text-slate-700">
              {t(`result.summary.${result.level}` as TranslationKey)}
            </p>
          </div>
        </div>
      </section>

      {result.qr && <QrDetailsCard qr={result.qr} />}

      <section className="card p-5 sm:p-7" aria-labelledby="redflags-heading">
        <div className="flex items-center gap-3">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-danger-bg text-danger">
            <ShieldAlert className="h-5 w-5" aria-hidden="true" />
          </span>
          <div>
            <h2 id="redflags-heading" className="text-xl font-bold tracking-tight text-navy-900">
              {t("result.redFlags")}
            </h2>
            <p className="text-sm text-muted">{t("result.whyTitle")}</p>
          </div>
        </div>

        {result.findings.length === 0 ? (
          <div className="mt-5 rounded-xl border border-safe-border bg-safe-bg p-5">
            <div className="flex items-start gap-3">
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-safe" aria-hidden="true" />
              <div>
                <p className="font-bold text-safe">{t("result.noRedFlagsTitle")}</p>
                <p className="mt-1 text-sm leading-relaxed text-slate-700">
                  {t("result.noRedFlagsDesc")}
                </p>
              </div>
            </div>
          </div>
        ) : (
          <ul className="mt-5 grid gap-3">
            {result.findings.map((finding) => (
              <li
                key={finding.ruleId}
                className="rounded-xl border border-line bg-slate-50/70 p-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 items-start gap-3">
                    <span className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-line bg-white text-danger">
                      <AlertTriangle className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm leading-snug font-bold text-navy-900 sm:text-base">
                        {t(`rules.${finding.ruleId}.title` as TranslationKey)}
                      </p>
                      <p className="mt-1 text-sm leading-relaxed text-slate-600">
                        {t(`rules.${finding.ruleId}.explanation` as TranslationKey)}
                      </p>
                    </div>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-1">
                    <span className="chip border-line bg-white text-navy-800">
                      +{finding.points}
                    </span>
                    <span className="max-w-28 text-end text-[11px] leading-tight font-medium text-muted">
                      {t(`indicator.${finding.indicator}` as TranslationKey)}
                    </span>
                  </div>
                </div>
                {finding.matches.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-1.5 sm:ps-11">
                    {finding.matches.map((match, index) => (
                      <span
                        key={`${match}-${index}`}
                        className="max-w-full rounded-md border border-line bg-white px-2 py-1 text-xs leading-relaxed break-words text-slate-700"
                      >
                        “{match}”
                      </span>
                    ))}
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}

        {result.combos.length > 0 && (
          <div className="mt-6 border-t border-line pt-5">
            <h3 className="flex items-center gap-2 text-base font-bold text-navy-900">
              <Sparkles className="h-4 w-4 text-suspicious" aria-hidden="true" />
              {t("result.combos")}
            </h3>
            <ul className="mt-3 grid gap-2.5">
              {result.combos.map((combo) => (
                <li
                  key={combo.comboId}
                  className="flex items-start justify-between gap-3 rounded-xl border border-suspicious-border bg-suspicious-bg px-4 py-3"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-navy-900">
                      {t(`combos.${combo.comboId}.title` as TranslationKey)}
                    </p>
                    <p className="mt-0.5 text-sm leading-relaxed text-slate-700">
                      {t(`combos.${combo.comboId}.explanation` as TranslationKey)}
                    </p>
                  </div>
                  <span className="chip shrink-0 border-suspicious-border bg-white text-suspicious">
                    +{combo.points}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {phrases.length > 0 && (
          <div className="mt-6 border-t border-line pt-5">
            <h3 className="text-base font-bold text-navy-900">{t("result.phrases")}</h3>
            <p className="mt-0.5 text-sm text-muted">{t("result.phrasesHint")}</p>
            <ul className="mt-3 grid gap-2">
              {phrases.map((phrase, index) => (
                <li
                  key={`${phrase}-${index}`}
                  className="rounded-lg border border-navy-100 bg-navy-50 px-3.5 py-2.5 text-sm leading-relaxed break-words text-navy-900"
                >
                  “{phrase}”
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      <ScoreBreakdown result={result} />

      <section className="card p-5 sm:p-7" aria-labelledby="recommendations-heading">
        <div className="flex items-center gap-3">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-navy-900 text-white">
            <ListChecks className="h-5 w-5" aria-hidden="true" />
          </span>
          <h2 id="recommendations-heading" className="text-xl font-bold tracking-tight text-navy-900">
            {t("result.recommendations")}
          </h2>
        </div>
        <ol className="mt-5 grid gap-3">
          {result.recommendationKeys.map((key, index) => (
            <li key={key} className="flex items-start gap-3">
              <span
                className={`grid h-7 w-7 shrink-0 place-items-center rounded-full text-xs font-extrabold ${
                  index === 0 ? "bg-navy-900 text-white" : "bg-navy-50 text-navy-800"
                }`}
                aria-hidden="true"
              >
                {index + 1}
              </span>
              <p className="pt-0.5 text-base leading-relaxed font-medium text-slate-800">
                {t(key as TranslationKey)}
              </p>
            </li>
          ))}
        </ol>
      </section>

      <section className="rounded-2xl border border-line bg-white p-5 sm:p-7" aria-labelledby="limits-heading">
        <div className="flex items-center gap-2.5">
          <Info className="h-5 w-5 shrink-0 text-muted" aria-hidden="true" />
          <h2 id="limits-heading" className="text-lg font-bold text-navy-900">
            {t("result.limitsTitle")}
          </h2>
        </div>
        <ul className="mt-3 grid gap-2.5">
          {result.unverified.map((note) => (
            <li key={note.code} className="flex items-start gap-2.5 text-sm leading-relaxed text-slate-600">
              <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-slate-400" aria-hidden="true" />
              <span>{t(`unverified.${note.code}` as TranslationKey, note.params)}</span>
            </li>
          ))}
          <li className="flex items-start gap-2.5 text-sm leading-relaxed text-slate-600">
            <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-slate-400" aria-hidden="true" />
            <span>{t("result.standardLimit")}</span>
          </li>
        </ul>
        <p className="mt-4 border-t border-line pt-3 text-xs text-muted">
          {t("result.analysedAt", { date: formatDateTime(result.analysedAt, lang) })}
        </p>
      </section>
    </div>
  );
}
