import { useState, type FormEvent } from "react";
import { AlertCircle, Search, ShieldAlert, ShieldCheck } from "lucide-react";
import UpgradePdfButton from "../components/UpgradePdfButton";
import { Notice, PageHeader, RiskBadge, RiskGauge, LEVEL_STYLES } from "../components/ui";
import { analyzeBeforePay, isValidUpiId, parseAmount, type BeforePayResult } from "../engine";
import { useI18n, type TranslationKey } from "../i18n";
import { formatDateTime } from "../lib/format";
import { buildBeforePayReport } from "../lib/report";
import { useUpgradeT, type UpgradeKey } from "../upgrade/i18n";

type FieldErrors = { upiId?: UpgradeKey; amount?: UpgradeKey; purpose?: UpgradeKey; message?: UpgradeKey };

export default function BeforePayPage() {
  const { t, lang } = useI18n();
  const tu = useUpgradeT();

  const [upiId, setUpiId] = useState("");
  const [amount, setAmount] = useState("");
  const [purpose, setPurpose] = useState("");
  const [message, setMessage] = useState("");
  const [errors, setErrors] = useState<FieldErrors>({});
  const [result, setResult] = useState<BeforePayResult | null>(null);

  const reset = () => {
    setUpiId("");
    setAmount("");
    setPurpose("");
    setMessage("");
    setErrors({});
    setResult(null);
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    const nextErrors: FieldErrors = {};
    if (!isValidUpiId(upiId)) nextErrors.upiId = "beforePay.error.upiId";
    let parsed: number | undefined;
    try {
      parsed = parseAmount(amount);
    } catch {
      parsed = undefined;
    }
    if (parsed === undefined) nextErrors.amount = "beforePay.error.amount";
    if (purpose.trim().length < 3) nextErrors.purpose = "beforePay.error.purpose";
    if (message.trim().length > 5000) nextErrors.message = "beforePay.error.message";
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;
    try {
      const next = analyzeBeforePay({ upiId, amount: parsed ?? amount, purpose, message });
      setResult(next);
    } catch {
      setErrors({ upiId: "beforePay.error.upiId" });
    }
  };

  const levelStyle = result ? LEVEL_STYLES[result.level] : null;

  return (
    <>
      <PageHeader eyebrow={t("app.name")} title={tu("beforePay.title")} subtitle={tu("beforePay.subtitle")} />

      <div className="container-page py-8 sm:py-10">
        <div className="mx-auto max-w-4xl">
          {!result && (
            <form onSubmit={handleSubmit} noValidate className="card p-5 sm:p-7">
              <h2 className="text-lg font-bold text-navy-900">{tu("beforePay.form.title")}</h2>
              <div className="mt-5 grid gap-5 sm:grid-cols-2">
                <div>
                  <label htmlFor="bp-upi" className="field-label">
                    {tu("beforePay.upiId.label")}
                  </label>
                  <input
                    id="bp-upi"
                    type="text"
                    inputMode="email"
                    autoComplete="off"
                    autoCapitalize="none"
                    spellCheck={false}
                    value={upiId}
                    onChange={(event) => {
                      setUpiId(event.target.value);
                      if (errors.upiId) setErrors((prev) => ({ ...prev, upiId: undefined }));
                    }}
                    placeholder={tu("beforePay.upiId.placeholder")}
                    aria-invalid={errors.upiId ? true : undefined}
                    className="input"
                  />
                  {errors.upiId ? (
                    <p className="field-error" role="alert">
                      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>{tu(errors.upiId)}</span>
                    </p>
                  ) : (
                    <p className="field-hint">{tu("beforePay.upiId.hint")}</p>
                  )}
                </div>
                <div>
                  <label htmlFor="bp-amount" className="field-label">
                    {tu("beforePay.amount.label")}
                  </label>
                  <input
                    id="bp-amount"
                    type="text"
                    inputMode="decimal"
                    value={amount}
                    onChange={(event) => {
                      setAmount(event.target.value);
                      if (errors.amount) setErrors((prev) => ({ ...prev, amount: undefined }));
                    }}
                    placeholder={tu("beforePay.amount.placeholder")}
                    aria-invalid={errors.amount ? true : undefined}
                    className="input"
                  />
                  {errors.amount && (
                    <p className="field-error" role="alert">
                      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>{tu(errors.amount)}</span>
                    </p>
                  )}
                </div>
                <div className="sm:col-span-2">
                  <label htmlFor="bp-purpose" className="field-label">
                    {tu("beforePay.purpose.label")}
                  </label>
                  <input
                    id="bp-purpose"
                    type="text"
                    value={purpose}
                    onChange={(event) => {
                      setPurpose(event.target.value);
                      if (errors.purpose) setErrors((prev) => ({ ...prev, purpose: undefined }));
                    }}
                    placeholder={tu("beforePay.purpose.placeholder")}
                    maxLength={500}
                    aria-invalid={errors.purpose ? true : undefined}
                    className="input"
                  />
                  {errors.purpose && (
                    <p className="field-error" role="alert">
                      <span>{tu(errors.purpose)}</span>
                    </p>
                  )}
                </div>
                <div className="sm:col-span-2">
                  <label htmlFor="bp-message" className="field-label">
                    {tu("beforePay.message.label")}{" "}
                    <span className="font-normal text-muted">({t("common.optional")})</span>
                  </label>
                  <textarea
                    id="bp-message"
                    value={message}
                    onChange={(event) => {
                      setMessage(event.target.value);
                      if (errors.message) setErrors((prev) => ({ ...prev, message: undefined }));
                    }}
                    placeholder={tu("beforePay.message.placeholder")}
                    rows={4}
                    maxLength={5000}
                    className="input resize-y leading-relaxed"
                  />
                  {errors.message && (
                    <p className="field-error" role="alert">
                      <span>{tu(errors.message)}</span>
                    </p>
                  )}
                  <p className="field-hint">{tu("beforePay.message.hint")}</p>
                </div>
              </div>

              <div className="mt-5">
                <Notice tone="neutral" icon={<ShieldAlert className="h-4 w-4" />}>
                  {tu("beforePay.note.unfamiliar")}
                </Notice>
              </div>

              <div className="mt-6">
                <button type="submit" className="btn-primary w-full sm:w-auto">
                  <Search className="h-4 w-4" aria-hidden="true" />
                  {tu("beforePay.analyse")}
                </button>
              </div>
            </form>
          )}

          {result && (
            <div className="grid gap-5">
              <section
                className="card border-t-4 p-5 sm:p-7"
                style={{ borderTopColor: levelStyle?.hex }}
                aria-labelledby="bp-result-heading"
              >
                <div className="flex flex-col items-start gap-6 sm:flex-row sm:items-center">
                  <RiskGauge score={result.score} level={result.level} />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <RiskBadge level={result.level} />
                      <span className="chip border-line bg-slate-50 text-slate-600">
                        {t(`scamType.${result.scamType}` as TranslationKey)}
                      </span>
                    </div>
                    <h2 id="bp-result-heading" className="mt-3 text-xl font-extrabold tracking-tight text-navy-900 sm:text-2xl">
                      {tu("beforePay.result.title")}
                    </h2>
                    <p className="mt-2 text-base leading-relaxed text-slate-700">
                      {tu(result.actionKey)}
                    </p>
                    <p className="mt-3 text-sm text-muted">
                      ₹{result.amount} → {result.recipient.upiId} · {formatDateTime(result.analysedAt, lang)}
                    </p>
                  </div>
                </div>
                <div className="mt-5 flex flex-wrap gap-3">
                  <button type="button" className="btn-secondary" onClick={reset}>
                    {tu("beforePay.analyseAgain")}
                  </button>
                  <UpgradePdfButton
                    analysisId={result.id}
                    buildReport={() => buildBeforePayReport(result, t, tu)}
                  />
                </div>
              </section>

              <section className="card p-5 sm:p-6" aria-labelledby="bp-recipient-heading">
                <div className="flex items-center gap-2.5">
                  <ShieldCheck className="h-5 w-5 text-navy-700" aria-hidden="true" />
                  <h2 id="bp-recipient-heading" className="text-lg font-bold text-navy-900">
                    {tu("beforePay.recipientCheck")}
                  </h2>
                </div>
                <p className="mt-3 text-sm leading-relaxed text-slate-700">
                  {result.recipient.lookalike
                    ? tu("beforePay.recipient.lookalike")
                    : result.recipient.knownHandle
                      ? tu("beforePay.recipient.knownHandle", { provider: result.recipient.provider ?? result.recipient.upiId })
                      : tu("beforePay.recipient.unknownHandle")}
                </p>
              </section>

              <section className="card p-5 sm:p-7" aria-labelledby="bp-indicators-heading">
                <h2 id="bp-indicators-heading" className="text-xl font-bold text-navy-900">
                  {tu("beforePay.indicatorsTitle")}
                </h2>
                {result.indicators.length === 0 ? (
                  <div className="mt-4">
                    <Notice tone="safe" icon={<ShieldCheck className="h-4 w-4" />}>
                      {tu("beforePay.noIndicators")}
                    </Notice>
                  </div>
                ) : (
                  <ul className="mt-4 grid gap-3">
                    {result.indicators.map((indicator, index) => (
                      <li key={`${indicator.id}-${index}`} className="rounded-xl border border-line bg-slate-50/70 p-4">
                        <div className="flex items-start justify-between gap-3">
                          <p className="text-sm font-bold text-navy-900 sm:text-base">
                            {tu(`beforePay.ind.${indicator.id}.title` as UpgradeKey)}
                          </p>
                          {indicator.points > 0 && (
                            <span className="chip shrink-0 border-line bg-white text-navy-800">+{indicator.points}</span>
                          )}
                        </div>
                        <p className="mt-1.5 text-sm leading-relaxed text-slate-700">
                          {tu(`beforePay.ind.${indicator.id}.desc` as UpgradeKey)}
                        </p>
                        {indicator.evidence.length > 0 && (
                          <ul className="mt-2 grid gap-1.5">
                            {indicator.evidence.map((item, i) => (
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
              </section>

              <section className="card p-5 sm:p-7" aria-labelledby="bp-evidence-heading">
                <h2 id="bp-evidence-heading" className="text-lg font-bold text-navy-900">
                  {tu("beforePay.evidenceTitle")}
                </h2>
                <p className="mt-2 rounded-xl border border-line bg-slate-50 px-4 py-3 text-sm leading-relaxed break-words text-slate-700">
                  {result.message || result.purpose}
                </p>
              </section>

              <section className="card p-5 sm:p-7" aria-labelledby="bp-action-heading">
                <h2 id="bp-action-heading" className="text-lg font-bold text-navy-900">
                  {tu("beforePay.actionTitle")}
                </h2>
                <p className="mt-2 text-base leading-relaxed font-medium text-slate-800">{tu(result.actionKey)}</p>
                <ul className="mt-4 grid gap-2">
                  {result.recommendationKeys.map((key) => (
                    <li key={key} className="flex items-start gap-2.5 text-sm leading-relaxed text-slate-700">
                      <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-navy-700" aria-hidden="true" />
                      <span>{t(key as TranslationKey)}</span>
                    </li>
                  ))}
                </ul>
              </section>

              <section className="card p-5 sm:p-6">
                <ul className="grid gap-2 text-sm leading-relaxed text-slate-600">
                  <li>{tu("beforePay.note.noBankAccess")}</li>
                  <li>{tu("beforePay.note.unfamiliar")}</li>
                </ul>
              </section>
            </div>
          )}
        </div>
      </div>
    </>
  );
}
