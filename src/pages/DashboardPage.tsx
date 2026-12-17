import { useEffect, useState } from "react";
import {
  AlertCircle,
  AtSign,
  Clock,
  FileText,
  Phone,
  RefreshCw,
  ShieldAlert,
  Users,
} from "lucide-react";
import { ActivityChart, DonutChart } from "../components/Charts";
import CommunityIntelligence from "../components/CommunityIntelligence";
import { Notice, PageHeader, Spinner } from "../components/ui";
import { useI18n, type TranslationKey } from "../i18n";
import { fetchDashboard, type DashboardData } from "../lib/api";
import { formatDateTime, formatNumber } from "../lib/format";

interface KpiCardProps {
  label: string;
  value: number;
  icon: typeof FileText;
  accent: "navy" | "safe" | "amber" | "slate";
}

const KPI_ACCENTS: Record<KpiCardProps["accent"], string> = {
  navy: "bg-navy-50 text-navy-700",
  safe: "bg-safe-bg text-safe",
  amber: "bg-caution-bg text-caution",
  slate: "bg-slate-100 text-slate-700",
};

function KpiCard({ label, value, icon: Icon, accent }: KpiCardProps) {
  const { lang } = useI18n();
  return (
    <div className="card p-5">
      <div className="flex items-start justify-between gap-3">
        <p className="text-sm leading-snug font-semibold text-muted">{label}</p>
        <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${KPI_ACCENTS[accent]}`}>
          <Icon className="h-5 w-5" aria-hidden="true" />
        </span>
      </div>
      <p className="mt-3 text-3xl font-extrabold tracking-tight text-navy-900 tabular-nums">
        {formatNumber(value, lang)}
      </p>
    </div>
  );
}

export default function DashboardPage() {
  const { t, lang } = useI18n();
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [reload, setReload] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setFailed(false);
    fetchDashboard(controller.signal)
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
  }, [reload]);

  const latestReportAt = data?.recent[0]?.createdAt ?? null;
  const reportCount = (count: number) =>
    t(count === 1 ? "dashboard.reportCountOne" : "dashboard.reportCountMany", {
      count: formatNumber(count, lang),
    });

  return (
    <>
      <PageHeader eyebrow={t("app.name")} title={t("dashboard.title")} subtitle={t("dashboard.subtitle")}>
        <button
          type="button"
          className="btn-secondary"
          onClick={() => setReload((value) => value + 1)}
          disabled={loading}
        >
          {loading ? (
            <Spinner className="h-4 w-4" />
          ) : (
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
          )}
          {t("dashboard.refresh")}
        </button>
      </PageHeader>

      <div className="container-page py-8 sm:py-10">
        <Notice tone="warning" icon={<ShieldAlert className="h-4 w-4" />} className="mb-6">
          {t("dashboard.unverified")}
        </Notice>

        {!data && loading && (
          <div className="card flex min-h-48 items-center justify-center gap-3 p-8 text-base font-medium text-muted" role="status">
            <Spinner className="h-5 w-5" />
            {t("dashboard.loading")}
          </div>
        )}

        {!data && !loading && failed && (
          <div className="card mx-auto max-w-xl p-8 text-center">
            <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-danger-bg text-danger">
              <AlertCircle className="h-7 w-7" aria-hidden="true" />
            </span>
            <p className="mt-4 text-base leading-relaxed font-medium text-slate-700">
              {t("dashboard.error")}
            </p>
            <button
              type="button"
              className="btn-primary mt-5"
              onClick={() => setReload((value) => value + 1)}
            >
              {t("dashboard.retry")}
            </button>
          </div>
        )}

        {data && (
          <>
            {failed && (
              <Notice tone="danger" className="mb-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <span>{t("dashboard.error")}</span>
                  <button
                    type="button"
                    className="font-bold underline underline-offset-2"
                    onClick={() => setReload((value) => value + 1)}
                  >
                    {t("dashboard.retry")}
                  </button>
                </div>
              </Notice>
            )}

            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <KpiCard label={t("dashboard.totalReports")} value={data.total} icon={FileText} accent="navy" />
              <KpiCard label={t("dashboard.last7")} value={data.last7Days} icon={Clock} accent="safe" />
              <KpiCard label={t("dashboard.uniqueUpi")} value={data.uniqueUpiIds} icon={AtSign} accent="amber" />
              <KpiCard label={t("dashboard.uniquePhones")} value={data.uniquePhones} icon={Phone} accent="slate" />
            </div>

            {data.total === 0 ? (
              <div className="card mt-6 p-8 text-center sm:p-12">
                <span className="mx-auto grid h-16 w-16 place-items-center rounded-2xl bg-navy-50 text-navy-700">
                  <Users className="h-8 w-8" aria-hidden="true" />
                </span>
                <h2 className="mt-4 text-2xl font-extrabold tracking-tight text-navy-900">
                  {t("dashboard.empty.title")}
                </h2>
                <p className="mx-auto mt-2 max-w-xl text-base leading-relaxed text-muted">
                  {t("dashboard.empty.desc")}
                </p>
                <a href="#/reports" className="btn-primary mt-6">
                  {t("dashboard.empty.cta")}
                </a>
              </div>
            ) : (
              <>
                <div className="mt-6 grid items-start gap-5 lg:grid-cols-2">
                  <section className="card p-5 sm:p-6" aria-labelledby="categories-heading">
                    <h2 id="categories-heading" className="text-xl font-bold tracking-tight text-navy-900">
                      {t("dashboard.categories.title")}
                    </h2>
                    <p className="mt-1 text-sm text-muted">{t("dashboard.categories.subtitle")}</p>
                    <div className="mt-5">
                      <DonutChart data={data.categories} total={data.total} />
                    </div>
                  </section>

                  <section className="card p-5 sm:p-6" aria-labelledby="activity-heading">
                    <h2 id="activity-heading" className="text-xl font-bold tracking-tight text-navy-900">
                      {t("dashboard.activity.title")}
                    </h2>
                    <p className="mt-1 text-sm text-muted">{t("dashboard.activity.subtitle")}</p>
                    <div className="mt-5">
                      <ActivityChart activity={data.activity} />
                    </div>
                  </section>
                </div>

                <div className="mt-5 grid items-start gap-5 lg:grid-cols-2">
                  <section className="card p-5 sm:p-6" aria-labelledby="top-upi-heading">
                    <h2 id="top-upi-heading" className="text-xl font-bold tracking-tight text-navy-900">
                      {t("dashboard.topUpi.title")}
                    </h2>
                    {data.topUpiIds.length === 0 ? (
                      <p className="mt-4 text-sm text-muted">{t("dashboard.noData")}</p>
                    ) : (
                      <ul className="mt-4 grid">
                        {data.topUpiIds.map((item) => (
                          <li key={item.upiId} className="border-t border-line py-3.5 first:border-t-0 first:pt-0">
                            <div className="flex items-start justify-between gap-3">
                              <code className="min-w-0 font-mono text-sm font-semibold break-all text-navy-900">
                                {item.upiId}
                              </code>
                              <span className="chip shrink-0 border-navy-100 bg-navy-50 text-navy-800">
                                {reportCount(item.count)}
                              </span>
                            </div>
                            <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
                              <span>
                                <span className="font-semibold text-slate-600">
                                  {t("dashboard.table.category")}:
                                </span>{" "}
                                {t(`reportCategory.${item.category}` as TranslationKey)}
                              </span>
                              <span className="inline-flex items-center gap-1">
                                <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                                {t("dashboard.table.lastReported")}:{" "}
                                {formatDateTime(item.lastReported, lang)}
                              </span>
                            </div>
                          </li>
                        ))}
                      </ul>
                    )}
                  </section>

                  <section className="card p-5 sm:p-6" aria-labelledby="top-phones-heading">
                    <h2 id="top-phones-heading" className="text-xl font-bold tracking-tight text-navy-900">
                      {t("dashboard.topPhones.title")}
                    </h2>
                    {data.topPhones.length === 0 ? (
                      <p className="mt-4 text-sm text-muted">{t("dashboard.noData")}</p>
                    ) : (
                      <ul className="mt-4 grid">
                        {data.topPhones.map((item, index) => (
                          <li
                            key={`${item.phone ?? "masked"}-${index}`}
                            className="border-t border-line py-3.5 first:border-t-0 first:pt-0"
                          >
                            <div className="flex items-start justify-between gap-3">
                              <span className="flex min-w-0 items-center gap-2 text-sm font-semibold break-all text-navy-900">
                                <Phone className="h-4 w-4 shrink-0 text-muted" aria-hidden="true" />
                                {item.phone ?? t("dashboard.noData")}
                              </span>
                              <span className="chip shrink-0 border-navy-100 bg-navy-50 text-navy-800">
                                {reportCount(item.count)}
                              </span>
                            </div>
                            <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
                              <span>
                                <span className="font-semibold text-slate-600">
                                  {t("dashboard.table.category")}:
                                </span>{" "}
                                {t(`reportCategory.${item.category}` as TranslationKey)}
                              </span>
                              <span className="inline-flex items-center gap-1">
                                <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                                {t("dashboard.table.lastReported")}:{" "}
                                {formatDateTime(item.lastReported, lang)}
                              </span>
                            </div>
                          </li>
                        ))}
                      </ul>
                    )}
                    <p className="mt-4 border-t border-line pt-3 text-xs text-muted">
                      {t("dashboard.maskedNote")}
                    </p>
                  </section>
                </div>
              </>
            )}

            {latestReportAt && (
              <p className="mt-5 text-xs text-muted">
                {t("dashboard.table.lastReported")}: {formatDateTime(latestReportAt, lang)}
              </p>
            )}
          </>
        )}

        <CommunityIntelligence />
      </div>
    </>
  );
}
