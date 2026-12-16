import { useEffect, useState, type FormEvent } from "react";
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  KeyRound,
  Lock,
  LogOut,
  MessageSquareWarning,
  RefreshCw,
  ShieldAlert,
} from "lucide-react";
import FeedbackPanel from "../components/FeedbackPanel";
import { Notice, PageHeader, RiskBadge, Spinner } from "../components/ui";
import type { AnalysisResult } from "../engine";
import { useI18n, type TranslationKey } from "../i18n";
import { en } from "../i18n/dictionaries/en";
import {
  ApiError,
  fetchFeedbackQueue,
  reviewFeedback,
  type AdminFeedbackData,
  type FeedbackCase,
  type ReviewDecision,
} from "../lib/api";
import { formatDateTime, formatNumber } from "../lib/format";
import { loadLastResult } from "../lib/storage";

const TOKEN_STORAGE_KEY = "rakshak.reviewAccess";

type FilterKey = "all" | "pending" | "false_positives" | "false_negatives" | "reviewed";

const FILTERS: Array<{ key: FilterKey; label: TranslationKey }> = [
  { key: "all", label: "review.filter.all" },
  { key: "pending", label: "review.filter.pending" },
  { key: "false_positives", label: "review.filter.falsePositives" },
  { key: "false_negatives", label: "review.filter.falseNegatives" },
  { key: "reviewed", label: "review.filter.reviewed" },
];

function hasKey(key: string): key is TranslationKey {
  return Object.prototype.hasOwnProperty.call(en, key);
}

function readStoredToken(): string {
  try {
    return window.sessionStorage.getItem(TOKEN_STORAGE_KEY) ?? "";
  } catch {
    return "";
  }
}

function StatusChip({ item }: { item: FeedbackCase }) {
  const { t } = useI18n();
  if (item.status === "pending") {
    return (
      <span className="chip border-caution-border bg-caution-bg text-caution">
        {t("review.case.status.pending")}
      </span>
    );
  }
  return item.decision === "correct" ? (
    <span className="chip border-safe-border bg-safe-bg text-safe">
      <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
      {t("review.case.status.correct")}
    </span>
  ) : (
    <span className="chip border-danger-border bg-danger-bg text-danger">
      <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
      {t("review.case.status.incorrect")}
    </span>
  );
}

function ReviewCaseCard({
  item,
  token,
  onReviewed,
}: {
  item: FeedbackCase;
  token: string;
  onReviewed: () => void;
}) {
  const { t, lang } = useI18n();
  const [note, setNote] = useState(item.note ?? "");
  const [adjustment, setAdjustment] = useState(item.suggestedAdjustment ?? "");
  const [saving, setSaving] = useState<ReviewDecision | null>(null);
  const [saveError, setSaveError] = useState(false);

  const save = async (decision: ReviewDecision) => {
    if (saving) return;
    setSaving(decision);
    setSaveError(false);
    try {
      await reviewFeedback(token, item.id, {
        decision,
        note: note.trim(),
        suggestedAdjustment: adjustment.trim(),
      });
      onReviewed();
    } catch {
      setSaveError(true);
    } finally {
      setSaving(null);
    }
  };

  const ruleTitle = (ruleId: string) => {
    const key = `rules.${ruleId}.title`;
    return hasKey(key) ? t(key) : ruleId;
  };
  const comboTitle = (comboId: string) => {
    const key = `combos.${comboId}.title`;
    return hasKey(key) ? t(key) : comboId;
  };

  return (
    <article className="rounded-2xl border border-line bg-white p-4 sm:p-5">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-sm font-extrabold text-navy-900">#{item.id}</span>
        <span className="chip border-line bg-slate-50 text-slate-700">
          <MessageSquareWarning className="h-3.5 w-3.5" aria-hidden="true" />
          {t(`feedback.category.${item.category}` as TranslationKey)}
        </span>
        <StatusChip item={item} />
        <span className="text-xs text-muted">
          {t("review.case.submitted", { date: formatDateTime(item.createdAt, lang) })}
        </span>
      </div>

      <dl className="mt-3 grid gap-3 text-sm sm:grid-cols-3">
        <div>
          <dt className="text-xs font-bold tracking-wide text-muted uppercase">
            {t("review.case.analysis")}
          </dt>
          <dd className="mt-1 flex flex-wrap items-center gap-2">
            <RiskBadge level={item.level} />
            <span className="font-bold text-navy-900 tabular-nums">{item.score}/100</span>
          </dd>
        </div>
        <div>
          <dt className="text-xs font-bold tracking-wide text-muted uppercase">
            {t("review.case.inputType")}
          </dt>
          <dd className="mt-1 font-medium text-slate-700">
            {t(`result.input.${item.inputType}` as TranslationKey)}
          </dd>
        </div>
        <div>
          <dt className="text-xs font-bold tracking-wide text-muted uppercase">
            {t("review.case.reference")}
          </dt>
          <dd className="mt-1 font-mono text-xs break-all text-slate-700">{item.resultId}</dd>
        </div>
      </dl>

      <div className="mt-4">
        <p className="text-xs font-bold tracking-wide text-muted uppercase">
          {t("review.case.message")}
        </p>
        <pre className="mt-1.5 max-h-56 overflow-y-auto rounded-xl border border-line bg-slate-50 px-3.5 py-3 font-sans text-sm leading-relaxed break-words whitespace-pre-wrap text-slate-800">
          {item.inputText}
        </pre>
      </div>

      <div className="mt-3">
        <p className="text-xs font-bold tracking-wide text-muted uppercase">
          {t("review.case.feedbackReason")}
        </p>
        <p className="mt-1 text-sm leading-relaxed text-slate-700">
          {item.reason || t("review.case.noReason")}
        </p>
      </div>

      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <div>
          <p className="text-xs font-bold tracking-wide text-muted uppercase">
            {t("review.case.rules")}
          </p>
          {item.rules.length === 0 && item.combos.length === 0 ? (
            <p className="mt-1 text-sm text-muted">{t("review.case.noRules")}</p>
          ) : (
            <ul className="mt-1.5 grid gap-1.5">
              {item.rules.map((rule, index) => (
                <li
                  key={`${rule.ruleId}-${index}`}
                  className="flex items-start justify-between gap-2 rounded-lg border border-line bg-slate-50/70 px-2.5 py-1.5 text-xs"
                >
                  <span className="min-w-0">
                    <span className="block font-semibold break-words text-slate-800">
                      {ruleTitle(rule.ruleId)}
                    </span>
                    <code className="text-[11px] text-muted">{rule.ruleId}</code>
                  </span>
                  <span className="shrink-0 font-bold text-navy-900 tabular-nums">
                    +{rule.points}
                  </span>
                </li>
              ))}
              {item.combos.map((combo, index) => (
                <li
                  key={`${combo.comboId}-${index}`}
                  className="flex items-start justify-between gap-2 rounded-lg border border-suspicious-border bg-suspicious-bg px-2.5 py-1.5 text-xs"
                >
                  <span className="min-w-0 break-words text-slate-800">
                    {comboTitle(combo.comboId)}
                  </span>
                  <span className="shrink-0 font-bold text-navy-900 tabular-nums">
                    +{combo.points}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div>
          <p className="text-xs font-bold tracking-wide text-muted uppercase">
            {t("review.case.model")}
          </p>
          <p className="mt-1.5 text-sm leading-relaxed text-slate-700">
            {item.model && item.model.status === "applied"
              ? `${item.model.providerName ?? item.model.status} · ${item.model.label ?? ""}${
                  item.model.confidence !== undefined
                    ? ` · ${Math.round(item.model.confidence * 100)}%`
                    : ""
                }`
              : t("review.case.modelNotActive")}
          </p>
          {item.status === "reviewed" && item.reviewedAt && (
            <p className="mt-2 text-xs text-muted">
              {t("review.case.reviewedAt", { date: formatDateTime(item.reviewedAt, lang) })}
            </p>
          )}
        </div>
      </div>

      {item.suggestedAdjustment && (
        <p className="mt-3 rounded-xl border border-navy-100 bg-navy-50 px-3.5 py-2.5 text-sm text-navy-900">
          <span className="font-bold">{t("review.case.suggestion")}: </span>
          {item.suggestedAdjustment}
        </p>
      )}
      {item.note && (
        <p className="mt-2 rounded-xl border border-line bg-slate-50 px-3.5 py-2.5 text-sm text-slate-700">
          <span className="font-bold">{t("review.case.note")}: </span>
          {item.note}
        </p>
      )}

      <div className="mt-4 grid gap-3 border-t border-line pt-4 sm:grid-cols-2">
        <div>
          <label htmlFor={`review-note-${item.id}`} className="field-label">
            {t("review.case.noteLabel")}
          </label>
          <textarea
            id={`review-note-${item.id}`}
            value={note}
            onChange={(event) => setNote(event.target.value)}
            placeholder={t("review.case.notePlaceholder")}
            rows={2}
            maxLength={500}
            className="input min-h-[72px] resize-y text-sm leading-relaxed"
          />
        </div>
        <div>
          <label htmlFor={`review-adjust-${item.id}`} className="field-label">
            {t("review.case.adjustLabel")}
          </label>
          <textarea
            id={`review-adjust-${item.id}`}
            value={adjustment}
            onChange={(event) => setAdjustment(event.target.value)}
            placeholder={t("review.case.adjustPlaceholder")}
            rows={2}
            maxLength={500}
            className="input min-h-[72px] resize-y text-sm leading-relaxed"
          />
        </div>
      </div>

      {saveError && (
        <p className="field-error" role="alert">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{t("review.case.saveError")}</span>
        </p>
      )}

      <div className="mt-3 flex flex-col gap-2 sm:flex-row">
        <button
          type="button"
          className="btn-secondary !min-h-11 text-sm"
          onClick={() => save("correct")}
          disabled={saving !== null}
        >
          {saving === "correct" ? (
            <Spinner className="h-4 w-4" />
          ) : (
            <CheckCircle2 className="h-4 w-4 text-safe" aria-hidden="true" />
          )}
          {saving === "correct" ? t("review.case.saving") : t("review.case.markCorrect")}
        </button>
        <button
          type="button"
          className="btn-danger-soft !min-h-11 text-sm"
          onClick={() => save("incorrect")}
          disabled={saving !== null}
        >
          {saving === "incorrect" ? (
            <Spinner className="h-4 w-4" />
          ) : (
            <AlertTriangle className="h-4 w-4" aria-hidden="true" />
          )}
          {saving === "incorrect" ? t("review.case.saving") : t("review.case.markIncorrect")}
        </button>
      </div>
    </article>
  );
}

export default function ReviewPage() {
  const { t, lang } = useI18n();
  const [lastResult] = useState<AnalysisResult | null>(() => loadLastResult());

  const [token, setToken] = useState<string>(readStoredToken);
  const [tokenInput, setTokenInput] = useState("");
  const [authError, setAuthError] = useState<TranslationKey | null>(null);
  const [data, setData] = useState<AdminFeedbackData | null>(null);
  const [queueLoading, setQueueLoading] = useState(false);
  const [queueError, setQueueError] = useState<TranslationKey | null>(null);
  const [reload, setReload] = useState(0);
  const [filter, setFilter] = useState<FilterKey>("all");

  useEffect(() => {
    if (!token) {
      setData(null);
      setQueueLoading(false);
      return;
    }
    const controller = new AbortController();
    setQueueLoading(true);
    setQueueError(null);
    fetchFeedbackQueue(token, controller.signal)
      .then((payload) => {
        if (controller.signal.aborted) return;
        setData(payload);
        setQueueLoading(false);
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        setQueueLoading(false);
        const code = error instanceof ApiError ? error.code : "";
        if (code === "UNAUTHORIZED") {
          try {
            window.sessionStorage.removeItem(TOKEN_STORAGE_KEY);
          } catch {
            // Ignore storage failures.
          }
          setToken("");
          setData(null);
          setAuthError("review.token.wrong");
        } else if (code === "ADMIN_NOT_CONFIGURED") {
          setAuthError("review.token.notConfigured");
        } else {
          setQueueError("review.queue.error");
        }
      });
    return () => controller.abort();
  }, [token, reload]);

  const handleTokenSubmit = (event: FormEvent) => {
    event.preventDefault();
    const next = tokenInput.trim();
    if (!next && !token) return;
    setAuthError(null);
    setQueueError(null);
    if (next) {
      try {
        window.sessionStorage.setItem(TOKEN_STORAGE_KEY, next);
      } catch {
        // The token still works for this page view.
      }
      if (next === token) setReload((value) => value + 1);
      else setToken(next);
      setTokenInput("");
    } else {
      setReload((value) => value + 1);
    }
  };

  const logout = () => {
    try {
      window.sessionStorage.removeItem(TOKEN_STORAGE_KEY);
    } catch {
      // Ignore storage failures.
    }
    setToken("");
    setTokenInput("");
    setData(null);
    setAuthError(null);
    setQueueError(null);
  };

  const cases = data?.cases ?? [];
  const filteredCases = cases.filter((item) => {
    if (filter === "pending") return item.status === "pending";
    if (filter === "reviewed") return item.status === "reviewed";
    if (filter === "false_positives") {
      return (
        item.status === "reviewed" &&
        item.decision === "incorrect" &&
        item.category === "false_positive"
      );
    }
    if (filter === "false_negatives") {
      return (
        item.status === "reviewed" &&
        item.decision === "incorrect" &&
        item.category === "false_negative"
      );
    }
    return true;
  });

  const stats = [
    { label: t("review.stats.pending"), value: data?.stats.pending ?? 0, tone: "bg-caution-bg text-caution" },
    {
      label: t("review.stats.falsePositives"),
      value: data?.stats.confirmedFalsePositives ?? 0,
      tone: "bg-danger-bg text-danger",
    },
    {
      label: t("review.stats.falseNegatives"),
      value: data?.stats.confirmedFalseNegatives ?? 0,
      tone: "bg-suspicious-bg text-suspicious",
    },
    {
      label: t("review.stats.reviewed"),
      value: data?.stats.reviewed ?? 0,
      tone: "bg-safe-bg text-safe",
    },
  ];

  return (
    <>
      <PageHeader eyebrow={t("app.name")} title={t("review.title")} subtitle={t("review.subtitle")} />

      <div className="container-page py-8 sm:py-10">
        <div className="mx-auto grid max-w-4xl gap-6">
          <section className="card p-5 sm:p-7" aria-labelledby="report-wrong-heading">
            <h2 id="report-wrong-heading" className="text-xl font-bold tracking-tight text-navy-900">
              {t("review.publicTitle")}
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-muted">{t("review.publicDesc")}</p>
            {lastResult ? (
              <div className="mt-4 grid gap-3">
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-navy-100 bg-navy-50 px-4 py-3">
                  <span className="text-sm font-semibold text-navy-900">
                    {t("review.lastResult")}
                  </span>
                  <a href="#/result" className="btn-secondary !min-h-10 !px-4 !py-2 text-sm">
                    {t("review.openResult")}
                  </a>
                </div>
              </div>
            ) : (
              <div className="mt-4 flex flex-wrap gap-2">
                <a href="#/check/message" className="btn-primary">
                  {t("review.goChecker")}
                </a>
              </div>
            )}
          </section>

          {lastResult && (
            <div>
              <FeedbackPanel result={lastResult} />
            </div>
          )}

          <section className="card p-5 sm:p-7" aria-labelledby="reviewer-access-heading">
            <div className="flex items-center gap-3">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-navy-900 text-white">
                <Lock className="h-5 w-5" aria-hidden="true" />
              </span>
              <h2
                id="reviewer-access-heading"
                className="text-xl font-bold tracking-tight text-navy-900"
              >
                {t("review.adminTitle")}
              </h2>
            </div>
            <p className="mt-2 text-sm leading-relaxed text-muted">{t("review.adminDesc")}</p>

            {!token && (
              <form onSubmit={handleTokenSubmit} noValidate className="mt-4 max-w-md">
                <label htmlFor="reviewer-token" className="field-label">
                  {t("review.token.label")}
                </label>
                <input
                  id="reviewer-token"
                  type="password"
                  autoComplete="off"
                  value={tokenInput}
                  onChange={(event) => setTokenInput(event.target.value)}
                  placeholder={t("review.token.placeholder")}
                  className="input"
                />
                {authError && (
                  <p className="field-error" role="alert">
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{t(authError)}</span>
                  </p>
                )}
                <p className="mt-2 text-xs leading-relaxed text-muted">
                  {t("review.token.privacy")}
                </p>
                <button
                  type="submit"
                  className="btn-primary mt-3 w-full sm:w-auto"
                  disabled={queueLoading && Boolean(token)}
                >
                  {queueLoading ? <Spinner className="h-4 w-4" /> : <KeyRound className="h-4 w-4" aria-hidden="true" />}
                  {queueLoading ? t("review.token.loading") : t("review.token.submit")}
                </button>
              </form>
            )}

            {token && (
              <div className="mt-4">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    className="btn-secondary !min-h-10 !px-4 !py-2 text-sm"
                    onClick={() => setReload((value) => value + 1)}
                    disabled={queueLoading}
                  >
                    {queueLoading ? (
                      <Spinner className="h-4 w-4" />
                    ) : (
                      <RefreshCw className="h-4 w-4" aria-hidden="true" />
                    )}
                    {t("common.refresh")}
                  </button>
                  <button
                    type="button"
                    className="btn-ghost !min-h-10 !px-4 !py-2 text-sm"
                    onClick={logout}
                  >
                    <LogOut className="h-4 w-4" aria-hidden="true" />
                    {t("review.token.logout")}
                  </button>
                </div>
                {authError && (
                  <div className="mt-3">
                    <Notice tone="danger">{t(authError)}</Notice>
                  </div>
                )}
              </div>
            )}

            {token && queueLoading && !data && (
              <p className="mt-5 flex items-center gap-2 text-sm text-muted" role="status">
                <Spinner className="h-4 w-4" />
                {t("review.queue.loading")}
              </p>
            )}

            {token && queueError && !data && (
              <div className="mt-4">
                <Notice tone="danger">{t(queueError)}</Notice>
                <button
                  type="button"
                  className="btn-secondary mt-3 !min-h-10 !px-4 !py-2 text-sm"
                  onClick={() => setReload((value) => value + 1)}
                >
                  {t("common.tryAgain")}
                </button>
              </div>
            )}

            {token && data && (
              <div className="mt-5 grid gap-5">
                {queueError && (
                  <Notice tone="danger">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <span>{t(queueError)}</span>
                      <button
                        type="button"
                        className="font-bold underline underline-offset-2"
                        onClick={() => setReload((value) => value + 1)}
                      >
                        {t("common.tryAgain")}
                      </button>
                    </div>
                  </Notice>
                )}

                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  {stats.map((stat) => (
                    <div key={stat.label} className="rounded-xl border border-line bg-slate-50/70 p-4">
                      <span
                        className={`grid h-9 w-9 place-items-center rounded-lg ${stat.tone}`}
                        aria-hidden="true"
                      >
                        <ShieldAlert className="h-4 w-4" />
                      </span>
                      <p className="mt-2 text-sm leading-snug font-semibold text-muted">
                        {stat.label}
                      </p>
                      <p className="mt-1 text-2xl font-extrabold tracking-tight text-navy-900 tabular-nums">
                        {formatNumber(stat.value, lang)}
                      </p>
                    </div>
                  ))}
                </div>

                <div className="rounded-xl border border-line p-4">
                  <h3 className="text-base font-bold text-navy-900">{t("review.patterns.title")}</h3>
                  {data.stats.mostMisclassifiedPatterns.length === 0 ? (
                    <p className="mt-2 text-sm text-muted">{t("review.patterns.empty")}</p>
                  ) : (
                    <ul className="mt-3 grid gap-2">
                      {data.stats.mostMisclassifiedPatterns.map((pattern) => {
                        const key = `rules.${pattern.ruleId}.title`;
                        const label = hasKey(key) ? t(key) : pattern.ruleId;
                        return (
                          <li
                            key={pattern.ruleId}
                            className="flex items-start justify-between gap-3 rounded-lg border border-line bg-slate-50/70 px-3 py-2 text-sm"
                          >
                            <span className="min-w-0">
                              <span className="block font-semibold break-words text-slate-800">
                                {label}
                              </span>
                              <code className="text-[11px] text-muted">{pattern.ruleId}</code>
                            </span>
                            <span className="shrink-0 font-bold text-navy-900 tabular-nums">
                              {t(
                                pattern.count === 1
                                  ? "review.patterns.countOne"
                                  : "review.patterns.countMany",
                                { count: formatNumber(pattern.count, lang) },
                              )}
                            </span>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>

                <div>
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <h3 className="text-lg font-bold text-navy-900">{t("review.queue.title")}</h3>
                    <div
                      className="flex flex-wrap gap-1.5"
                      role="group"
                      aria-label={t("review.queue.title")}
                    >
                      {FILTERS.map((option) => (
                        <button
                          key={option.key}
                          type="button"
                          onClick={() => setFilter(option.key)}
                          aria-pressed={filter === option.key}
                          className={`min-h-10 rounded-lg border px-3 text-xs font-bold transition-colors ${
                            filter === option.key
                              ? "border-navy-900 bg-navy-900 text-white"
                              : "border-line bg-white text-slate-700 hover:border-navy-200"
                          }`}
                        >
                          {t(option.label)}
                        </button>
                      ))}
                    </div>
                  </div>

                  {filteredCases.length === 0 ? (
                    <p className="mt-4 rounded-xl border border-dashed border-navy-200 bg-navy-50/50 p-5 text-center text-sm text-muted">
                      {t("review.queue.empty")}
                    </p>
                  ) : (
                    <div className="mt-4 grid gap-4">
                      {filteredCases.map((item) => (
                        <ReviewCaseCard
                          key={item.id}
                          item={item}
                          token={token}
                          onReviewed={() => setReload((value) => value + 1)}
                        />
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
          </section>
        </div>
      </div>
    </>
  );
}
