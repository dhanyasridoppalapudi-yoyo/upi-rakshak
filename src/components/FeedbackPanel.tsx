import { useState, type FormEvent } from "react";
import { AlertCircle, CheckCircle2, MessageSquareWarning, Send } from "lucide-react";
import type { AnalysisResult, FeedbackType } from "../engine";
import { useI18n, type TranslationKey } from "../i18n";
import { ApiError, submitFeedback } from "../lib/api";
import { formatDateTime } from "../lib/format";
import { Spinner } from "./ui";

const OPTIONS: Array<{
  value: FeedbackType;
  label: TranslationKey;
  desc: TranslationKey;
}> = [
  {
    value: "false_positive",
    label: "feedback.option.falsePositive",
    desc: "feedback.option.falsePositiveDesc",
  },
  {
    value: "false_negative",
    label: "feedback.option.falseNegative",
    desc: "feedback.option.falseNegativeDesc",
  },
];

export default function FeedbackPanel({ result }: { result: AnalysisResult }) {
  const { t, lang } = useI18n();
  const [selected, setSelected] = useState<FeedbackType | "">("");
  const [reason, setReason] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorKey, setErrorKey] = useState<TranslationKey | null>(null);
  const [success, setSuccess] = useState<{ id: number; createdAt: string } | null>(null);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (submitting) return;
    if (!selected) {
      setErrorKey("feedback.required");
      return;
    }
    setErrorKey(null);
    setSubmitting(true);
    try {
      const response = await submitFeedback({
        resultId: result.id,
        inputType: result.inputType,
        inputText: (result.inputText || "(Original content was not stored with this result.)").slice(
          0,
          5000,
        ),
        score: result.score,
        level: result.level,
        category: selected,
        reason: reason.trim(),
        rules: result.findings.map((finding) => ({
          ruleId: finding.ruleId,
          points: finding.points,
        })),
        combos: result.combos.map((combo) => ({
          comboId: combo.comboId,
          points: combo.points,
        })),
        model: result.model ?? { status: "not_active", contribution: 0 },
      });
      setSuccess({ id: response.feedback.id, createdAt: response.feedback.createdAt });
    } catch (error) {
      if (error instanceof ApiError) {
        if (error.code === "RATE_LIMITED") setErrorKey("feedback.error.rateLimited");
        else if (error.code === "NETWORK") setErrorKey("feedback.error.network");
        else setErrorKey("feedback.error.generic");
      } else {
        setErrorKey("feedback.error.generic");
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (success) {
    return (
      <section className="card p-5 sm:p-7" aria-labelledby="feedback-heading">
        <div className="flex items-start gap-3">
          <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-safe" aria-hidden="true" />
          <div>
            <h2 id="feedback-heading" className="text-lg font-bold text-navy-900">
              {t("feedback.success.title")}
            </h2>
            <p className="mt-1 text-sm leading-relaxed text-slate-700" role="status">
              {t("feedback.success.desc", {
                id: `#${success.id}`,
                date: formatDateTime(success.createdAt, lang),
              })}
            </p>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="card p-5 sm:p-7" aria-labelledby="feedback-heading">
      <div className="flex items-center gap-3">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-caution-bg text-caution">
          <MessageSquareWarning className="h-5 w-5" aria-hidden="true" />
        </span>
        <h2 id="feedback-heading" className="text-lg font-bold tracking-tight text-navy-900 sm:text-xl">
          {t("feedback.title")}
        </h2>
      </div>
      <p className="mt-2 text-sm leading-relaxed text-muted">{t("feedback.desc")}</p>

      <form onSubmit={handleSubmit} noValidate className="mt-4">
        <fieldset>
          <legend className="sr-only">{t("feedback.title")}</legend>
          <div className="grid gap-2.5">
            {OPTIONS.map((option) => (
              <label
                key={option.value}
                className={`flex min-h-12 cursor-pointer items-start gap-3 rounded-xl border px-4 py-3 transition-colors ${
                  selected === option.value
                    ? "border-navy-700 bg-navy-50"
                    : "border-line bg-white hover:border-navy-200"
                }`}
              >
                <input
                  type="radio"
                  name="feedback-category"
                  value={option.value}
                  checked={selected === option.value}
                  onChange={() => {
                    setSelected(option.value);
                    if (errorKey === "feedback.required") setErrorKey(null);
                  }}
                  className="mt-1 h-4 w-4 shrink-0 accent-navy-900"
                />
                <span className="min-w-0">
                  <span className="block text-sm font-bold text-navy-900">{t(option.label)}</span>
                  <span className="mt-0.5 block text-sm leading-relaxed text-slate-600">
                    {t(option.desc)}
                  </span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>

        <div className="mt-4">
          <label htmlFor="feedback-reason" className="field-label">
            {t("feedback.reason.label")}
          </label>
          <textarea
            id="feedback-reason"
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            placeholder={t("feedback.reason.placeholder")}
            rows={3}
            maxLength={500}
            className="input resize-y leading-relaxed"
          />
        </div>

        {errorKey && (
          <p className="field-error" role="alert">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{t(errorKey)}</span>
          </p>
        )}

        <p className="mt-3 text-xs leading-relaxed text-muted">{t("feedback.privacy")}</p>

        <div className="mt-4">
          <button type="submit" className="btn-primary w-full sm:w-auto" disabled={submitting}>
            {submitting ? (
              <Spinner className="h-4 w-4" />
            ) : (
              <Send className="h-4 w-4" aria-hidden="true" />
            )}
            {submitting ? t("feedback.submitting") : t("feedback.submit")}
          </button>
        </div>
      </form>
    </section>
  );
}
