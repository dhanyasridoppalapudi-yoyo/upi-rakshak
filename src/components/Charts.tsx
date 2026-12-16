import { useI18n, type TranslationKey } from "../i18n";
import type { ReportCategory } from "../lib/api";
import { formatNumber, formatShortDay } from "../lib/format";

export const CATEGORY_COLORS: Record<ReportCategory, string> = {
  fake_kyc: "#1D4ED8",
  electricity_scam: "#0E7490",
  fake_refund_qr: "#B45309",
  lottery_prize: "#7C3AED",
  job_investment_scam: "#0B7A55",
  impersonation: "#B42318",
  otp_pin_theft: "#BE185D",
  suspicious_link: "#475569",
  suspicious_payment_request: "#C2410C",
  other: "#64748B",
};

export function DonutChart({
  data,
  total,
}: {
  data: Array<{ category: ReportCategory; count: number }>;
  total: number;
}) {
  const { t, lang } = useI18n();
  const rows = data.filter((row) => row.count > 0);
  const summary = rows
    .map((row) => `${t(`reportCategory.${row.category}` as TranslationKey)}: ${row.count}`)
    .join(", ");

  let offset = 0;

  return (
    <div className="flex flex-col items-center gap-6 sm:flex-row sm:items-center">
      <div
        className="relative h-44 w-44 shrink-0"
        role="img"
        aria-label={t("dashboard.donut.aria", { summary })}
      >
        <svg viewBox="0 0 140 140" className="h-full w-full -rotate-90" aria-hidden="true">
          <circle cx="70" cy="70" r="54" fill="none" stroke="#EDF1F7" strokeWidth="18" />
          {rows.map((row) => {
            const percent = total > 0 ? (row.count / total) * 100 : 0;
            const dash = `${percent} ${100 - percent}`;
            const dashOffset = -offset;
            offset += percent;
            return (
              <circle
                key={row.category}
                cx="70"
                cy="70"
                r="54"
                fill="none"
                stroke={CATEGORY_COLORS[row.category]}
                strokeWidth="18"
                pathLength={100}
                strokeDasharray={dash}
                strokeDashoffset={dashOffset}
              />
            );
          })}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center px-8 text-center">
          <span className="text-3xl leading-none font-extrabold tracking-tight text-navy-900">
            {formatNumber(total, lang)}
          </span>
          <span className="mt-1 text-[11px] leading-tight font-semibold text-muted">
            {t("dashboard.table.reports")}
          </span>
        </div>
      </div>

      <ul className="grid w-full min-w-0 flex-1 gap-2.5">
        {rows.map((row) => {
          const percent = total > 0 ? Math.round((row.count / total) * 100) : 0;
          return (
            <li key={row.category} className="flex items-center justify-between gap-3 text-sm">
              <span className="flex min-w-0 items-center gap-2.5">
                <span
                  className="h-2.5 w-2.5 shrink-0 rounded-full"
                  style={{ backgroundColor: CATEGORY_COLORS[row.category] }}
                  aria-hidden="true"
                />
                <span className="truncate font-medium text-slate-700">
                  {t(`reportCategory.${row.category}` as TranslationKey)}
                </span>
              </span>
              <span className="shrink-0 font-semibold text-navy-900 tabular-nums">
                {formatNumber(row.count, lang)}{" "}
                <span className="font-normal text-muted">({percent}%)</span>
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export function ActivityChart({
  activity,
}: {
  activity: Array<{ date: string; count: number }>;
}) {
  const { t, lang } = useI18n();
  const total = activity.reduce((sum, day) => sum + day.count, 0);
  const max = Math.max(1, ...activity.map((day) => day.count));
  const dayLabel = (date: string, count: number) =>
    t(count === 1 ? "dashboard.dayTotalOne" : "dashboard.dayTotal", { date, count });

  if (total === 0) {
    return (
      <div className="grid h-44 place-items-center rounded-xl border border-dashed border-navy-200 bg-navy-50/40 px-4 text-center">
        <p className="text-sm text-muted">{t("dashboard.noActivity")}</p>
      </div>
    );
  }

  return (
    <div>
      <div
        className="flex h-44 items-end gap-1.5 sm:gap-2"
        role="img"
        aria-label={t("dashboard.chart.aria", { total: formatNumber(total, lang) })}
      >
        {activity.map((day) => {
          const height = day.count === 0 ? 3 : Math.max(8, Math.round((day.count / max) * 100));
          const label = formatShortDay(day.date, lang);
          return (
            <div
              key={day.date}
              className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1.5"
              title={dayLabel(label, day.count)}
            >
              <span className="text-[10px] font-bold text-navy-700 tabular-nums">
                {day.count > 0 ? formatNumber(day.count, lang) : ""}
              </span>
              <div className="flex w-full flex-1 items-end justify-center">
                <div
                  className={`w-full max-w-7 rounded-t-md ${
                    day.count === 0 ? "bg-slate-200" : "bg-navy-700"
                  }`}
                  style={{ height: `${height}%` }}
                />
              </div>
              <span className="text-[10px] font-medium text-muted">{day.date.slice(8, 10)}</span>
            </div>
          );
        })}
      </div>
      <ul className="sr-only">
        {activity.map((day) => (
          <li key={day.date}>
            {dayLabel(formatShortDay(day.date, lang), day.count)}
          </li>
        ))}
      </ul>
    </div>
  );
}
