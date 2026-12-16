import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  AlertCircle,
  AtSign,
  CheckCircle2,
  Clock,
  LayoutDashboard,
  Lock,
  Phone,
  RefreshCw,
  Send,
  ShieldAlert,
  UserPlus,
} from "lucide-react";
import { Notice, PageHeader, Spinner } from "../components/ui";
import { isValidUpiId } from "../engine";
import { useI18n, type TranslationKey } from "../i18n";
import {
  ApiError,
  REPORT_CATEGORIES,
  fetchRecentReports,
  submitReport,
  type PublicReport,
  type ReportCategory,
} from "../lib/api";
import { formatDateTime, formatNumber, todayLocalIso } from "../lib/format";

type FieldName = "upiId" | "phone" | "category" | "description" | "reportDate";
type FormErrors = Partial<Record<FieldName | "identifiers" | "form", TranslationKey>>;

interface FormState {
  upiId: string;
  phone: string;
  category: ReportCategory | "";
  description: string;
  reportDate: string;
}

function emptyForm(): FormState {
  return { upiId: "", phone: "", category: "", description: "", reportDate: todayLocalIso() };
}

function isValidIndianPhone(raw: string): boolean {
  const digits = raw.replace(/\D/g, "");
  return (
    /^[6-9]\d{9}$/.test(digits) ||
    /^0[6-9]\d{9}$/.test(digits) ||
    /^91[6-9]\d{9}$/.test(digits)
  );
}

const SERVER_FIELD_KEYS: Record<string, TranslationKey> = {
  upiId: "reports.error.upiId",
  phone: "reports.error.phone",
  identifiers: "reports.error.identifiers",
  category: "reports.error.category",
  description: "reports.error.description",
  reportDate: "reports.error.reportDate",
};

function FieldMessage({ children }: { children: string }) {
  return (
    <p className="field-error" role="alert">
      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
      <span>{children}</span>
    </p>
  );
}

export default function ReportsPage() {
  const { t, lang } = useI18n();
  const [form, setForm] = useState<FormState>(emptyForm);
  const [errors, setErrors] = useState<FormErrors>({});
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState<{ duplicate: boolean } | null>(null);
  const [recent, setRecent] = useState<PublicReport[]>([]);
  const [total, setTotal] = useState(0);
  const [recentLoading, setRecentLoading] = useState(true);
  const [recentError, setRecentError] = useState<TranslationKey | null>(null);
  const [recentReload, setRecentReload] = useState(0);
  const successRef = useRef<HTMLHeadingElement>(null);

  const today = todayLocalIso();

  useEffect(() => {
    const controller = new AbortController();
    setRecentLoading(true);
    setRecentError(null);
    fetchRecentReports(5, controller.signal)
      .then((data) => {
        if (controller.signal.aborted) return;
        setRecent(data.reports);
        setTotal(data.total);
        setRecentLoading(false);
      })
      .catch(() => {
        if (controller.signal.aborted) return;
        setRecentError("reports.recent.error");
        setRecentLoading(false);
      });
    return () => controller.abort();
  }, [recentReload]);

  useEffect(() => {
    if (success) {
      successRef.current?.focus();
      successRef.current?.scrollIntoView({ block: "center" });
    }
  }, [success]);

  const clearFieldError = (field: FieldName | "identifiers" | "form") => {
    setErrors((prev) => {
      if (!prev[field] && !(field !== "form" && prev.form)) return prev;
      const next = { ...prev };
      delete next[field];
      if (field !== "form") delete next.form;
      return next;
    });
  };

  const updateField = <K extends FieldName>(field: K, value: FormState[K]) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    clearFieldError(field);
    if (field === "upiId" || field === "phone") clearFieldError("identifiers");
  };

  const validate = (): FormErrors => {
    const next: FormErrors = {};
    const upi = form.upiId.trim();
    const phone = form.phone.trim();
    if (!upi && !phone) {
      next.identifiers = "reports.error.identifiers";
    } else {
      if (upi && !isValidUpiId(upi)) next.upiId = "reports.error.upiId";
      if (phone && !isValidIndianPhone(phone)) next.phone = "reports.error.phone";
    }
    if (!REPORT_CATEGORIES.includes(form.category as ReportCategory)) {
      next.category = "reports.error.category";
    }
    const description = form.description.trim();
    if (description.length < 10 || description.length > 500) {
      next.description = "reports.error.description";
    }
    if (
      !/^\d{4}-\d{2}-\d{2}$/.test(form.reportDate) ||
      form.reportDate > today ||
      form.reportDate < "2020-01-01"
    ) {
      next.reportDate = "reports.error.reportDate";
    }
    return next;
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (submitting) return;
    const validation = validate();
    setErrors(validation);
    if (Object.keys(validation).length > 0) return;

    setSubmitting(true);
    try {
      const response = await submitReport({
        upiId: form.upiId.trim(),
        phone: form.phone.trim(),
        category: form.category,
        description: form.description.trim(),
        reportDate: form.reportDate,
      });
      setSuccess({ duplicate: response.duplicate });
      setForm(emptyForm());
      setErrors({});
      setRecentReload((value) => value + 1);
    } catch (error) {
      if (error instanceof ApiError) {
        if (error.code === "VALIDATION" && error.fields) {
          const mapped: FormErrors = {};
          for (const field of Object.keys(error.fields)) {
            const key = SERVER_FIELD_KEYS[field];
            if (key) mapped[field as FieldName | "identifiers"] = key;
            else mapped.form = "reports.error.generic";
          }
          setErrors(Object.keys(mapped).length > 0 ? mapped : { form: "reports.error.generic" });
        } else if (error.code === "RATE_LIMITED") {
          setErrors({ form: "reports.error.rateLimited" });
        } else if (error.code === "NETWORK") {
          setErrors({ form: "reports.error.network" });
        } else {
          setErrors({ form: "reports.error.generic" });
        }
      } else {
        setErrors({ form: "reports.error.generic" });
      }
    } finally {
      setSubmitting(false);
    }
  };

  const resetForm = () => {
    setForm(emptyForm());
    setErrors({});
  };

  return (
    <>
      <PageHeader eyebrow={t("app.name")} title={t("reports.title")} subtitle={t("reports.subtitle")} />

      <div className="container-page py-8 sm:py-10">
        <Notice tone="warning" icon={<ShieldAlert className="h-4 w-4" />} className="mb-6">
          {t("reports.unverifiedBanner")}
        </Notice>

        <div className="grid items-start gap-6 lg:grid-cols-[1.12fr_0.88fr]">
          <div>
            {success ? (
              <section className="card p-6 sm:p-8" aria-live="polite">
                <span
                  className={`mx-auto grid h-14 w-14 place-items-center rounded-2xl ${
                    success.duplicate ? "bg-caution-bg text-caution" : "bg-safe-bg text-safe"
                  }`}
                >
                  {success.duplicate ? (
                    <AlertCircle className="h-7 w-7" aria-hidden="true" />
                  ) : (
                    <CheckCircle2 className="h-7 w-7" aria-hidden="true" />
                  )}
                </span>
                <h2
                  ref={successRef}
                  tabIndex={-1}
                  className="mt-4 text-center text-2xl font-extrabold tracking-tight text-navy-900 outline-none"
                >
                  {success.duplicate
                    ? t("reports.success.duplicateTitle")
                    : t("reports.success.title")}
                </h2>
                <p className="mx-auto mt-2 max-w-lg text-center text-base leading-relaxed text-muted">
                  {success.duplicate ? t("reports.success.duplicate") : t("reports.success.desc")}
                </p>
                <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
                  <button
                    type="button"
                    className="btn-primary"
                    onClick={() => setSuccess(null)}
                  >
                    <UserPlus className="h-4 w-4" aria-hidden="true" />
                    {t("reports.success.again")}
                  </button>
                  <a href="#/dashboard" className="btn-secondary">
                    <LayoutDashboard className="h-4 w-4" aria-hidden="true" />
                    {t("reports.success.dashboard")}
                  </a>
                </div>
              </section>
            ) : (
              <form onSubmit={handleSubmit} noValidate className="card p-5 sm:p-7">
                <h2 className="text-xl font-bold tracking-tight text-navy-900">
                  {t("reports.formTitle")}
                </h2>

                {errors.form && (
                  <Notice tone="danger" className="mt-4">
                    {t(errors.form)}
                  </Notice>
                )}

                <div className="mt-5 grid gap-5 sm:grid-cols-2">
                  <div>
                    <label htmlFor="report-upi" className="field-label">
                      {t("reports.upiId.label")}{" "}
                      <span className="font-normal text-muted">({t("common.optional")})</span>
                    </label>
                    <input
                      id="report-upi"
                      type="text"
                      autoComplete="off"
                      autoCapitalize="none"
                      spellCheck={false}
                      value={form.upiId}
                      onChange={(event) => updateField("upiId", event.target.value)}
                      placeholder={t("reports.upiId.placeholder")}
                      aria-invalid={errors.upiId || errors.identifiers ? true : undefined}
                      className="input"
                    />
                    {errors.upiId ? (
                      <FieldMessage>{t(errors.upiId)}</FieldMessage>
                    ) : (
                      <p className="field-hint">{t("reports.upiId.hint")}</p>
                    )}
                  </div>

                  <div>
                    <label htmlFor="report-phone" className="field-label">
                      {t("reports.phone.label")}{" "}
                      <span className="font-normal text-muted">({t("common.optional")})</span>
                    </label>
                    <input
                      id="report-phone"
                      type="tel"
                      inputMode="tel"
                      autoComplete="off"
                      value={form.phone}
                      onChange={(event) => updateField("phone", event.target.value)}
                      placeholder={t("reports.phone.placeholder")}
                      aria-invalid={errors.phone || errors.identifiers ? true : undefined}
                      className="input"
                    />
                    {errors.phone ? (
                      <FieldMessage>{t(errors.phone)}</FieldMessage>
                    ) : (
                      <p className="field-hint">{t("reports.phone.hint")}</p>
                    )}
                  </div>
                </div>
                {errors.identifiers && (
                  <div className="mt-2">
                    <FieldMessage>{t(errors.identifiers)}</FieldMessage>
                  </div>
                )}

                <div className="mt-5 grid gap-5 sm:grid-cols-2">
                  <div>
                    <label htmlFor="report-category" className="field-label">
                      {t("reports.category.label")}
                    </label>
                    <select
                      id="report-category"
                      value={form.category}
                      onChange={(event) =>
                        updateField("category", event.target.value as ReportCategory | "")
                      }
                      aria-invalid={errors.category ? true : undefined}
                      className="input cursor-pointer"
                    >
                      <option value="">{t("reports.category.placeholder")}</option>
                      {REPORT_CATEGORIES.map((category) => (
                        <option key={category} value={category}>
                          {t(`reportCategory.${category}` as TranslationKey)}
                        </option>
                      ))}
                    </select>
                    {errors.category && <FieldMessage>{t(errors.category)}</FieldMessage>}
                  </div>

                  <div>
                    <label htmlFor="report-date" className="field-label">
                      {t("reports.reportDate.label")}
                    </label>
                    <input
                      id="report-date"
                      type="date"
                      value={form.reportDate}
                      max={today}
                      onChange={(event) => updateField("reportDate", event.target.value)}
                      aria-invalid={errors.reportDate ? true : undefined}
                      className="input"
                    />
                    {errors.reportDate && <FieldMessage>{t(errors.reportDate)}</FieldMessage>}
                  </div>
                </div>

                <div className="mt-5">
                  <label htmlFor="report-description" className="field-label">
                    {t("reports.description.label")}
                  </label>
                  <textarea
                    id="report-description"
                    value={form.description}
                    onChange={(event) => updateField("description", event.target.value)}
                    placeholder={t("reports.description.placeholder")}
                    rows={5}
                    maxLength={500}
                    aria-invalid={errors.description ? true : undefined}
                    className="input resize-y leading-relaxed"
                  />
                  {errors.description ? (
                    <FieldMessage>{t(errors.description)}</FieldMessage>
                  ) : (
                    <div className="mt-1.5 flex justify-between gap-3 text-sm text-muted">
                      <span>{t("reports.description.hint")}</span>
                      <span className="shrink-0 text-xs font-medium">
                        {form.description.trim().length}/500
                      </span>
                    </div>
                  )}
                </div>

                <div className="mt-5">
                  <Notice tone="neutral" icon={<Lock className="h-4 w-4" />}>
                    {t("reports.privacy")}
                  </Notice>
                </div>

                <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row">
                  <button type="submit" className="btn-primary w-full sm:w-auto" disabled={submitting}>
                    {submitting ? <Spinner className="h-4 w-4" /> : <Send className="h-4 w-4" aria-hidden="true" />}
                    {submitting ? t("reports.submitting") : t("reports.submit")}
                  </button>
                  <button
                    type="button"
                    className="btn-secondary w-full sm:w-auto"
                    onClick={resetForm}
                    disabled={submitting}
                  >
                    {t("reports.reset")}
                  </button>
                </div>
              </form>
            )}
          </div>

          <aside className="card p-5 sm:p-6" aria-labelledby="recent-reports-heading">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 id="recent-reports-heading" className="text-lg font-bold text-navy-900">
                  {t("reports.recent.title")}
                </h2>
                <p className="mt-1 text-sm text-muted">{t("reports.recent.totalLabel")}</p>
                <p className="mt-1 text-3xl font-extrabold tracking-tight text-navy-900">
                  {formatNumber(total, lang)}
                </p>
              </div>
              <button
                type="button"
                className="btn-ghost !min-h-10 !px-3 !py-2 text-sm"
                onClick={() => setRecentReload((value) => value + 1)}
                aria-label={t("common.refresh")}
                disabled={recentLoading}
              >
                <RefreshCw className={`h-4 w-4 ${recentLoading ? "animate-spin" : ""}`} aria-hidden="true" />
              </button>
            </div>

            {recentLoading && (
              <p className="mt-5 flex items-center gap-2 text-sm text-muted" role="status">
                <Spinner className="h-4 w-4" />
                {t("reports.recent.loading")}
              </p>
            )}

            {!recentLoading && recentError && (
              <div className="mt-5">
                <Notice tone="danger">{t(recentError)}</Notice>
                <button
                  type="button"
                  className="btn-secondary mt-3 !min-h-10 !px-4 !py-2 text-sm"
                  onClick={() => setRecentReload((value) => value + 1)}
                >
                  {t("common.tryAgain")}
                </button>
              </div>
            )}

            {!recentLoading && !recentError && recent.length === 0 && (
              <div className="mt-5 rounded-xl border border-dashed border-navy-200 bg-navy-50/50 p-5 text-center">
                <p className="text-sm leading-relaxed text-muted">{t("reports.recent.empty")}</p>
              </div>
            )}

            {!recentLoading && !recentError && recent.length > 0 && (
              <ul className="mt-5 grid gap-3">
                {recent.map((report) => (
                  <li key={report.id} className="rounded-xl border border-line p-4">
                    <div className="flex flex-wrap items-center gap-2">
                      {report.upiId && (
                        <span className="chip border-navy-100 bg-navy-50 font-mono text-navy-900">
                          <AtSign className="h-3.5 w-3.5" aria-hidden="true" />
                          <span className="break-all">{report.upiId}</span>
                        </span>
                      )}
                      {report.phone && (
                        <span className="chip border-navy-100 bg-navy-50 text-navy-900">
                          <Phone className="h-3.5 w-3.5" aria-hidden="true" />
                          {report.phone}
                        </span>
                      )}
                    </div>
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      <span className="chip border-line bg-white text-slate-700">
                        {t(`reportCategory.${report.category}` as TranslationKey)}
                      </span>
                      <span className="chip border-caution-border bg-caution-bg text-caution">
                        {t("common.unverified")}
                      </span>
                    </div>
                    <p className="mt-2 text-sm leading-relaxed break-words text-slate-700">
                      {report.description || t("reports.recent.noDescription")}
                    </p>
                    <p className="mt-2 flex items-center gap-1.5 text-xs text-muted">
                      <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                      {t("reports.recent.reportedOn", {
                        date: formatDateTime(report.createdAt, lang),
                      })}
                    </p>
                  </li>
                ))}
              </ul>
            )}

            <a href="#/dashboard" className="btn-secondary mt-5 w-full !min-h-11 text-sm">
              <LayoutDashboard className="h-4 w-4" aria-hidden="true" />
              {t("reports.recent.viewDashboard")}
            </a>
          </aside>
        </div>
      </div>
    </>
  );
}
