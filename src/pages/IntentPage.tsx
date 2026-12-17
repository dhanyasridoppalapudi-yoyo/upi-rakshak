import { useState, type FormEvent } from "react";
import { AlertCircle, CheckCircle2, Info, QrCode, Search, ShieldAlert } from "lucide-react";
import ImageDropzone from "../components/ImageDropzone";
import UpgradePdfButton from "../components/UpgradePdfButton";
import { Notice, PageHeader, RiskBadge, RiskGauge, Spinner, LEVEL_STYLES } from "../components/ui";
import { analyzePaymentIntent, type PaymentIntentResult } from "../engine";
import { useI18n, type TranslationKey } from "../i18n";
import { decodeQrFromFile } from "../lib/imageTools";
import { formatDateTime } from "../lib/format";
import { buildIntentReport } from "../lib/report";
import { useUpgradeT, type UpgradeKey } from "../upgrade/i18n";

export default function IntentPage() {
  const { t, lang } = useI18n();
  const tu = useUpgradeT();

  const [message, setMessage] = useState("");
  const [purpose, setPurpose] = useState("");
  const [amount, setAmount] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState<UpgradeKey | null>(null);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<PaymentIntentResult | null>(null);

  const reset = () => {
    setMessage("");
    setPurpose("");
    setAmount("");
    setFile(null);
    setError(null);
    setResult(null);
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (busy) return;
    if (!file) {
      setError("intent.error.qrMissing");
      return;
    }
    if (message.trim().length < 3) {
      setError("intent.error.messageShort");
      return;
    }
    setError(null);
    setBusy(true);
    let decoded: string | null;
    try {
      decoded = await decodeQrFromFile(file);
    } catch {
      setBusy(false);
      setError("intent.error.imageRead");
      return;
    }
    if (!decoded || !decoded.trim()) {
      setBusy(false);
      setError("intent.error.noQr");
      return;
    }
    try {
      const next = analyzePaymentIntent({
        message,
        qrRaw: decoded,
        claimedPurpose: purpose,
        claimedAmount: amount,
      });
      setResult(next);
    } catch {
      setError("intent.error.imageRead");
    } finally {
      setBusy(false);
    }
  };

  const levelStyle = result ? LEVEL_STYLES[result.level] : null;
  const LevelIcon = levelStyle?.icon;

  return (
    <>
      <PageHeader eyebrow={t("app.name")} title={tu("intent.title")} subtitle={tu("intent.subtitle")} />

      <div className="container-page py-8 sm:py-10">
        <div className="mx-auto max-w-4xl">
          {!result && (
            <form onSubmit={handleSubmit} noValidate className="card p-5 sm:p-7">
              <h2 className="text-lg font-bold text-navy-900">{tu("intent.form.title")}</h2>

              <div className="mt-5">
                <label htmlFor="intent-message" className="field-label">
                  {tu("intent.message.label")}
                </label>
                <textarea
                  id="intent-message"
                  value={message}
                  onChange={(event) => {
                    setMessage(event.target.value);
                    if (error) setError(null);
                  }}
                  placeholder={tu("intent.message.placeholder")}
                  rows={3}
                  maxLength={2000}
                  className="input resize-y leading-relaxed"
                />
                <p className="field-hint">{tu("intent.message.hint")}</p>
              </div>

              <div className="mt-5">
                <p className="field-label">{tu("intent.qr.label")}</p>
                <ImageDropzone
                  id="intent-qr-image"
                  file={file}
                  onChange={(next) => {
                    setFile(next);
                    setError(null);
                  }}
                  disabled={busy}
                  title={tu("intent.qr.label")}
                  hint={tu("intent.qr.hint")}
                />
              </div>

              <div className="mt-5 grid gap-5 sm:grid-cols-2">
                <div>
                  <label htmlFor="intent-purpose" className="field-label">
                    {tu("intent.purpose.label")}
                  </label>
                  <input
                    id="intent-purpose"
                    type="text"
                    value={purpose}
                    onChange={(event) => setPurpose(event.target.value)}
                    placeholder={tu("intent.purpose.placeholder")}
                    maxLength={500}
                    className="input"
                  />
                </div>
                <div>
                  <label htmlFor="intent-amount" className="field-label">
                    {tu("intent.amount.label")}{" "}
                    <span className="font-normal text-muted">({tu("intent.amount.optional")})</span>
                  </label>
                  <input
                    id="intent-amount"
                    type="text"
                    inputMode="decimal"
                    value={amount}
                    onChange={(event) => setAmount(event.target.value)}
                    placeholder="1000"
                    className="input"
                  />
                </div>
              </div>

              {error && (
                <p className="field-error" role="alert">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{tu(error)}</span>
                </p>
              )}

              <div className="mt-6">
                <button type="submit" className="btn-primary w-full sm:w-auto" disabled={busy || !file}>
                  {busy ? <Spinner className="h-4 w-4" /> : <Search className="h-4 w-4" aria-hidden="true" />}
                  {busy ? tu("intent.decoding") : tu("intent.analyse")}
                </button>
              </div>
            </form>
          )}

          {result && (
            <div className="grid gap-5">
              <section
                className="card border-t-4 p-5 sm:p-7"
                style={{ borderTopColor: levelStyle?.hex }}
                aria-labelledby="intent-result-heading"
              >
                <div className="flex flex-col items-start gap-6 sm:flex-row sm:items-center">
                  <RiskGauge score={result.score} level={result.level} />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <RiskBadge level={result.level} />
                      <span className="chip border-line bg-slate-50 text-slate-600">
                        {LevelIcon && <LevelIcon className="h-3.5 w-3.5" aria-hidden="true" />}
                        {tu("intent.result.title")}
                      </span>
                    </div>
                    <h2 id="intent-result-heading" className="mt-3 text-xl font-extrabold tracking-tight text-navy-900 sm:text-2xl">
                      {tu(result.mismatchDetected ? "intent.mismatch" : "intent.match")}
                    </h2>
                    <p className="mt-2 text-base leading-relaxed text-slate-700">{tu(result.summaryKey)}</p>
                    <p className="mt-3 text-sm text-muted">
                      {t("result.category")}: {t(`scamType.${result.scamType}` as TranslationKey)} ·{" "}
                      {formatDateTime(result.analysedAt, lang)}
                    </p>
                  </div>
                </div>

                <div className="mt-5 flex flex-wrap gap-3">
                  <button type="button" className="btn-secondary" onClick={reset}>
                    {tu("intent.analyseAgain")}
                  </button>
                  <UpgradePdfButton
                    analysisId={result.id}
                    buildReport={() => buildIntentReport(result, t, tu)}
                  />
                </div>
              </section>

              <div className="grid items-start gap-5 lg:grid-cols-2">
                <section className="card p-5 sm:p-6" aria-labelledby="decoded-heading">
                  <div className="flex items-center gap-2.5">
                    <QrCode className="h-5 w-5 text-navy-700" aria-hidden="true" />
                    <h2 id="decoded-heading" className="text-lg font-bold text-navy-900">
                      {tu("intent.decoded.title")}
                    </h2>
                  </div>
                  <dl className="mt-4 grid gap-x-6 gap-y-3 sm:grid-cols-2">
                    {[
                      [tu("intent.kind"), tu(`intent.kind.${result.decoded.kind}` as UpgradeKey)],
                      [tu("intent.payee"), result.decoded.payeeName ?? tu("common.notSpecified")],
                      [tu("intent.upiId"), result.decoded.payeeAddress ?? tu("common.notSpecified")],
                      [tu("intent.qrAmount"), result.decoded.amount !== undefined ? `₹${result.decoded.amount}` : tu("common.notSpecified")],
                      [tu("intent.currency"), result.decoded.currency ?? tu("common.notSpecified")],
                      [tu("intent.qrNote"), result.decoded.note ?? tu("common.notSpecified")],
                      [tu("intent.reference"), result.decoded.reference ?? tu("common.notSpecified")],
                    ].map(([label, value]) => (
                      <div key={label} className="min-w-0">
                        <dt className="text-xs font-bold tracking-wide text-muted uppercase">{label}</dt>
                        <dd className="mt-1 text-sm font-semibold break-words text-navy-900">{value}</dd>
                      </div>
                    ))}
                  </dl>
                  <details className="mt-4 rounded-xl border border-line bg-slate-50">
                    <summary className="flex min-h-11 items-center px-4 py-2.5 text-sm font-semibold text-navy-800">
                      {tu("common.qrResults")}
                    </summary>
                    <pre className="overflow-x-auto border-t border-line px-4 py-3 font-mono text-xs leading-relaxed break-all whitespace-pre-wrap text-slate-700">
                      {result.decoded.raw}
                    </pre>
                  </details>
                </section>

                <section className="card p-5 sm:p-6" aria-labelledby="claimed-heading">
                  <div className="flex items-center gap-2.5">
                    <Info className="h-5 w-5 text-navy-700" aria-hidden="true" />
                    <h2 id="claimed-heading" className="text-lg font-bold text-navy-900">
                      {tu("intent.claimed.title")}
                    </h2>
                  </div>
                  <dl className="mt-4 grid gap-3">
                    <div>
                      <dt className="text-xs font-bold tracking-wide text-muted uppercase">{tu("common.originalText")}</dt>
                      <dd className="mt-1 text-sm leading-relaxed break-words text-slate-700">
                        “{result.claimed.message}”
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs font-bold tracking-wide text-muted uppercase">{tu("intent.claimedPurpose")}</dt>
                      <dd className="mt-1 text-sm font-semibold break-words text-navy-900">
                        {result.claimed.purpose || tu("common.notSpecified")}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs font-bold tracking-wide text-muted uppercase">{tu("intent.claimedAmount")}</dt>
                      <dd className="mt-1 text-sm font-semibold text-navy-900">
                        {result.claimed.amount !== undefined ? `₹${result.claimed.amount}` : tu("common.notSpecified")}
                      </dd>
                    </div>
                  </dl>
                </section>
              </div>

              <section className="card p-5 sm:p-7" aria-labelledby="mismatches-heading">
                <div className="flex items-center gap-2.5">
                  <ShieldAlert className="h-5 w-5 text-danger" aria-hidden="true" />
                  <h2 id="mismatches-heading" className="text-xl font-bold text-navy-900">
                    {tu("intent.mismatches.title")}
                  </h2>
                </div>
                {result.mismatches.length === 0 ? (
                  <div className="mt-4">
                    <Notice tone="safe" icon={<CheckCircle2 className="h-4 w-4" />}>
                      {tu("intent.noMismatches")}
                    </Notice>
                  </div>
                ) : (
                  <ul className="mt-4 grid gap-3">
                    {result.mismatches.map((mismatch, index) => (
                      <li key={`${mismatch.type}-${index}`} className="rounded-xl border border-line bg-slate-50/70 p-4">
                        <div className="flex items-start justify-between gap-3">
                          <p className="text-sm font-bold text-navy-900 sm:text-base">
                            {tu(`intent.mismatchType.${mismatch.type}` as UpgradeKey)}
                          </p>
                          <RiskBadge level={mismatch.severity} />
                        </div>
                        <p className="mt-1.5 text-sm leading-relaxed text-slate-700">
                          {tu(`intent.mismatchExpl.${mismatch.type}` as UpgradeKey, {
                            ...(mismatch.params ?? {}),
                            qrAmount: mismatch.params?.qrAmount ?? tu("common.notSpecified"),
                            claimedAmount: mismatch.params?.claimedAmount ?? tu("common.notSpecified"),
                            claimedRecipient: mismatch.params?.claimedRecipient ?? tu("common.notSpecified"),
                            payee: mismatch.params?.payee ?? tu("common.notSpecified"),
                          })}
                        </p>
                        {mismatch.evidence.length > 0 && (
                          <ul className="mt-2.5 grid gap-1.5">
                            {mismatch.evidence.map((item, i) => (
                              <li key={i} className="rounded-lg border border-line bg-white px-3 py-2 text-xs leading-relaxed break-words text-slate-700">
                                {item}
                              </li>
                            ))}
                          </ul>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
                {result.findings.length > 0 && (
                  <div className="mt-5 border-t border-line pt-4">
                    <p className="eyebrow">{tu("common.redFlags")}</p>
                    <ul className="mt-2 grid gap-2">
                      {result.findings.map((finding) => (
                        <li key={finding.ruleId} className="rounded-xl border border-line bg-white px-4 py-3 text-sm text-slate-700">
                          <span className="font-semibold text-navy-900">
                            {t(`rules.${finding.ruleId}.title` as TranslationKey)}
                          </span>{" "}
                          (+{finding.points})
                          {finding.matches.length > 0 && (
                            <span className="mt-1 block text-xs break-words text-muted">
                              {finding.matches.map((match) => `“${match}”`).join(" · ")}
                            </span>
                          )}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </section>

              <section className="card p-5 sm:p-7" aria-labelledby="intent-recs-heading">
                <h2 id="intent-recs-heading" className="text-lg font-bold text-navy-900">
                  {tu("common.recommendations")}
                </h2>
                <ul className="mt-3 grid gap-2">
                  {result.recommendationKeys.map((key) => (
                    <li key={key} className="flex items-start gap-2.5 text-sm leading-relaxed text-slate-800">
                      <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-navy-700" aria-hidden="true" />
                      <span>{t(key as TranslationKey)}</span>
                    </li>
                  ))}
                </ul>
              </section>

              <section className="card p-5 sm:p-6" aria-labelledby="intent-limits-heading">
                <h2 id="intent-limits-heading" className="text-lg font-bold text-navy-900">
                  {tu("common.limits")}
                </h2>
                <ul className="mt-3 grid gap-2 text-sm leading-relaxed text-slate-600">
                  <li>{tu("intent.note.noFraudClaim")}</li>
                  <li>{tu("intent.note.noBankVerify")}</li>
                  <li>{tu("intent.note.noPayment")}</li>
                  <li>{tu("intent.note.decodedOnly")}</li>
                </ul>
              </section>
            </div>
          )}
        </div>
      </div>
    </>
  );
}
