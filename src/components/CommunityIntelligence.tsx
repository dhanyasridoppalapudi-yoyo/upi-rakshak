import { useEffect, useState } from "react";
import { Activity, AtSign, Repeat, TrendingUp } from "lucide-react";
import { Notice, Spinner } from "../components/ui";
import { useI18n, type TranslationKey } from "../i18n";
import { fetchCommunityIntelligence, type CommunityIntelligenceData } from "../lib/api";
import { formatDateOnly, formatDateTime, formatNumber } from "../lib/format";
import { useUpgradeT, type UpgradeKey } from "../upgrade/i18n";

export default function CommunityIntelligence() {
  const { t, lang } = useI18n();
  const tu = useUpgradeT();
  const [data, setData] = useState<CommunityIntelligenceData | null>(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    fetchCommunityIntelligence(controller.signal)
      .then((payload) => {
        if (controller.signal.aborted) return;
        setData(payload);
        setLoading(false);
      })
      .catch(() => {
        if (controller.signal.aborted) return;
        setFailed(true);
        setLoading(false);
      });
    return () => controller.abort();
  }, []);

  const maxDaily = data ? Math.max(1, ...data.daily.map((day) => day.count)) : 1;

  return (
    <section className="mt-8" aria-labelledby="community-intel-heading">
      <div className="max-w-3xl">
        <h2 id="community-intel-heading" className="section-heading">
          {tu("community.title")}
        </h2>
        <p className="mt-2 text-base text-muted">{tu("community.subtitle")}</p>
      </div>

      <div className="mt-4">
        <Notice tone="warning">{tu("community.unverified")}</Notice>
      </div>

      {loading && (
        <div className="card mt-5 flex min-h-32 items-center justify-center gap-3 p-6 text-sm font-medium text-muted" role="status">
          <Spinner className="h-4 w-4" />
          {tu("community.loading")}
        </div>
      )}
      {!loading && failed && (
        <div className="card mt-5 p-6 text-sm font-medium text-danger" role="alert">
          {tu("community.error")}
        </div>
      )}

      {data && !loading && (
        <>
          <div className="mt-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <div className="card p-5">
              <div className="flex items-start justify-between gap-3">
                <p className="text-sm font-semibold text-muted">{tu("community.total")}</p>
                <span className="grid h-10 w-10 place-items-center rounded-xl bg-navy-50 text-navy-700">
                  <Activity className="h-5 w-5" aria-hidden="true" />
                </span>
              </div>
              <p className="mt-3 text-3xl font-extrabold tracking-tight text-navy-900 tabular-nums">
                {formatNumber(data.total, lang)}
              </p>
            </div>
            <div className="card p-5">
              <p className="text-sm font-semibold text-muted">{tu("community.thisWeek")}</p>
              <p className="mt-3 text-3xl font-extrabold tracking-tight text-navy-900 tabular-nums">
                {formatNumber(data.trends.reduce((sum, item) => sum + item.thisWeek, 0), lang)}
              </p>
            </div>
            <div className="card p-5">
              <p className="text-sm font-semibold text-muted">{tu("community.patterns.title")}</p>
              <p className="mt-3 text-3xl font-extrabold tracking-tight text-navy-900 tabular-nums">
                {formatNumber(data.patterns.length, lang)}
              </p>
            </div>
            <div className="card p-5">
              <p className="text-sm font-semibold text-muted">{tu("community.handles.title")}</p>
              <p className="mt-3 text-3xl font-extrabold tracking-tight text-navy-900 tabular-nums">
                {formatNumber(data.recentHandles.length, lang)}
              </p>
            </div>
          </div>

          <div className="mt-5 grid items-start gap-5 lg:grid-cols-2">
            <div className="card p-5 sm:p-6">
              <div className="flex items-center gap-2.5">
                <Repeat className="h-5 w-5 text-navy-700" aria-hidden="true" />
                <h3 className="text-lg font-bold text-navy-900">{tu("community.patterns.title")}</h3>
              </div>
              <p className="mt-1 text-sm text-muted">{tu("community.patterns.subtitle")}</p>
              {data.patterns.length === 0 ? (
                <p className="mt-4 text-sm text-muted">{tu("community.patterns.empty")}</p>
              ) : (
                <ul className="mt-4 grid gap-2.5">
                  {data.patterns.map((pattern) => (
                    <li key={pattern.key} className="flex items-center justify-between gap-3 rounded-xl border border-line bg-slate-50/70 px-4 py-3">
                      <span className="text-sm font-semibold text-navy-900">
                        {tu(`community.pattern.${pattern.key}` as UpgradeKey)}
                      </span>
                      <span className="chip shrink-0 border-navy-100 bg-navy-50 text-navy-800">
                        {tu("community.reports", { count: formatNumber(pattern.count, lang) })}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="card p-5 sm:p-6">
              <div className="flex items-center gap-2.5">
                <TrendingUp className="h-5 w-5 text-navy-700" aria-hidden="true" />
                <h3 className="text-lg font-bold text-navy-900">{tu("community.trends.title")}</h3>
              </div>
              <p className="mt-1 text-sm text-muted">{tu("community.trends.subtitle")}</p>
              {data.trends.length === 0 ? (
                <p className="mt-4 text-sm text-muted">{tu("community.trends.empty")}</p>
              ) : (
                <ul className="mt-4 grid gap-2.5">
                  {data.trends.map((trend) => (
                    <li key={trend.category} className="rounded-xl border border-line bg-slate-50/70 px-4 py-3">
                      <div className="flex items-start justify-between gap-3">
                        <span className="text-sm font-semibold text-navy-900">
                          {t(`reportCategory.${trend.category}` as TranslationKey)}
                        </span>
                        <span
                          className={`chip shrink-0 ${
                            trend.delta > 0
                              ? "border-danger-border bg-danger-bg text-danger"
                              : trend.delta < 0
                                ? "border-safe-border bg-safe-bg text-safe"
                                : "border-line bg-white text-slate-600"
                          }`}
                        >
                          {trend.delta > 0
                            ? `+${formatNumber(trend.delta, lang)}`
                            : formatNumber(trend.delta, lang)}
                        </span>
                      </div>
                      <p className="mt-2 text-xs text-muted">
                        {tu("community.thisWeek")}: {formatNumber(trend.thisWeek, lang)} ·{" "}
                        {tu("community.lastWeek")}: {formatNumber(trend.lastWeek, lang)} ·{" "}
                        {trend.delta > 0
                          ? tu("community.increase")
                          : trend.delta < 0
                            ? tu("community.decrease")
                            : tu("community.same")}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>

          <div className="mt-5 grid items-start gap-5 lg:grid-cols-2">
            <div className="card p-5 sm:p-6">
              <div className="flex items-center gap-2.5">
                <AtSign className="h-5 w-5 text-navy-700" aria-hidden="true" />
                <h3 className="text-lg font-bold text-navy-900">{tu("community.handles.title")}</h3>
              </div>
              <p className="mt-1 text-sm text-muted">{tu("community.handles.subtitle")}</p>
              {data.recentHandles.length === 0 ? (
                <p className="mt-4 text-sm text-muted">{tu("community.handles.empty")}</p>
              ) : (
                <ul className="mt-4 grid">
                  {data.recentHandles.map((handle, index) => (
                    <li
                      key={`${handle.kind}-${handle.handle}-${index}`}
                      className="border-t border-line py-3.5 first:border-t-0 first:pt-0"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <span className="mr-2 chip border-line bg-slate-50 text-slate-600">
                            {tu(`community.recentHandle.${handle.kind}` as UpgradeKey)}
                          </span>
                          <code className="font-mono text-sm font-semibold break-all text-navy-900">
                            {handle.handle}
                          </code>
                        </div>
                        <span className="chip shrink-0 border-navy-100 bg-navy-50 text-navy-800">
                          {tu("community.reports", { count: formatNumber(handle.count, lang) })}
                        </span>
                      </div>
                      <p className="mt-2 text-xs text-muted">
                        {t(`reportCategory.${handle.category}` as TranslationKey)} ·{" "}
                        {tu("community.table.lastReported")}: {formatDateTime(handle.lastReported, lang)}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="card p-5 sm:p-6">
              <h3 className="text-lg font-bold text-navy-900">{tu("community.frequency.title")}</h3>
              <p className="mt-1 text-sm text-muted">{tu("community.frequency.subtitle")}</p>
              <div className="mt-5 flex h-40 items-end gap-1" role="img" aria-label={tu("community.frequency.title")}>
                {data.daily.map((day) => (
                  <div key={day.date} className="flex h-full flex-1 flex-col items-center justify-end gap-1" title={`${day.date}: ${day.count}`}>
                    <div
                      className="w-full rounded-t bg-navy-500/80"
                      style={{ height: `${Math.max(day.count > 0 ? 6 : 1, Math.round((day.count / maxDaily) * 130))}px` }}
                    />
                  </div>
                ))}
              </div>
              {data.daily.length > 0 && (
                <div className="mt-2 flex justify-between text-[11px] text-muted">
                  <span>{formatDateOnly(data.daily[0].date, lang)}</span>
                  <span>{formatDateOnly(data.daily[data.daily.length - 1].date, lang)}</span>
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </section>
  );
}
