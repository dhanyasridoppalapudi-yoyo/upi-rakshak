import type { ReactNode } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Info,
  ShieldAlert,
  type LucideIcon,
} from "lucide-react";
import type { RiskLevel } from "../engine";
import { useI18n } from "../i18n";

export interface LevelStyle {
  badge: string;
  panel: string;
  border: string;
  text: string;
  bar: string;
  hex: string;
  icon: LucideIcon;
}

export const LEVEL_STYLES: Record<RiskLevel, LevelStyle> = {
  low: {
    badge: "border-safe-border bg-safe-bg text-safe",
    panel: "bg-safe-bg",
    border: "border-safe-border",
    text: "text-safe",
    bar: "bg-safe",
    hex: "#0B7A55",
    icon: CheckCircle2,
  },
  caution: {
    badge: "border-caution-border bg-caution-bg text-caution",
    panel: "bg-caution-bg",
    border: "border-caution-border",
    text: "text-caution",
    bar: "bg-caution",
    hex: "#A15C07",
    icon: Info,
  },
  suspicious: {
    badge: "border-suspicious-border bg-suspicious-bg text-suspicious",
    panel: "bg-suspicious-bg",
    border: "border-suspicious-border",
    text: "text-suspicious",
    bar: "bg-suspicious",
    hex: "#B93F0C",
    icon: AlertTriangle,
  },
  high: {
    badge: "border-danger-border bg-danger-bg text-danger",
    panel: "bg-danger-bg",
    border: "border-danger-border",
    text: "text-danger",
    bar: "bg-danger",
    hex: "#B42318",
    icon: ShieldAlert,
  },
};

const NOTICE_STYLES = {
  info: { box: "border-navy-200 bg-navy-50 text-navy-900", icon: Info },
  warning: { box: "border-caution-border bg-caution-bg text-caution", icon: AlertTriangle },
  danger: { box: "border-danger-border bg-danger-bg text-danger", icon: ShieldAlert },
  safe: { box: "border-safe-border bg-safe-bg text-safe", icon: CheckCircle2 },
  neutral: { box: "border-line bg-slate-50 text-slate-700", icon: Info },
} as const;

export type NoticeTone = keyof typeof NOTICE_STYLES;

export function Notice({
  tone = "info",
  children,
  className = "",
  icon,
}: {
  tone?: NoticeTone;
  children: ReactNode;
  className?: string;
  icon?: ReactNode;
}) {
  const style = NOTICE_STYLES[tone];
  const Icon = style.icon;
  return (
    <div className={`flex items-start gap-2.5 rounded-xl border px-4 py-3 text-sm leading-relaxed ${style.box} ${className}`}>
      <span className="mt-0.5 shrink-0" aria-hidden="true">
        {icon ?? <Icon className="h-4 w-4" />}
      </span>
      <div className="min-w-0">{children}</div>
    </div>
  );
}

export function RiskBadge({ level, className = "" }: { level: RiskLevel; className?: string }) {
  const { t } = useI18n();
  const style = LEVEL_STYLES[level];
  const Icon = style.icon;
  return (
    <span className={`chip ${style.badge} ${className}`}>
      <Icon className="h-3.5 w-3.5" aria-hidden="true" />
      {t(`level.${level}`)}
    </span>
  );
}

export function RiskGauge({ score, level }: { score: number; level: RiskLevel }) {
  const { t } = useI18n();
  const style = LEVEL_STYLES[level];
  const radius = 52;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.max(0, Math.min(100, score));
  const offset = circumference * (1 - clamped / 100);
  return (
    <div
      className="relative grid h-36 w-36 shrink-0 place-items-center"
      role="img"
      aria-label={`${t("result.riskScore")}: ${clamped}/100. ${t("result.status")}: ${t(`level.${level}`)}`}
    >
      <svg viewBox="0 0 128 128" className="h-full w-full -rotate-90" aria-hidden="true">
        <circle cx="64" cy="64" r={radius} fill="none" stroke="#E8EDF4" strokeWidth="10" />
        <circle
          cx="64"
          cy="64"
          r={radius}
          fill="none"
          stroke={style.hex}
          strokeWidth="10"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          style={{ transition: "stroke-dashoffset 500ms ease" }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-[11px] font-bold tracking-[0.12em] text-muted uppercase">
          {t("result.riskScore")}
        </span>
        <span className="mt-0.5 text-4xl leading-none font-extrabold tracking-tight text-navy-900">
          {clamped}
        </span>
        <span className="mt-1 text-xs font-semibold text-muted">/ 100</span>
      </div>
    </div>
  );
}

export function PageHeader({
  eyebrow,
  title,
  subtitle,
  children,
}: {
  eyebrow?: string;
  title: string;
  subtitle?: string;
  children?: ReactNode;
}) {
  return (
    <div className="border-b border-line bg-white">
      <div className="container-page py-9 sm:py-12">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-3xl">
            {eyebrow && <p className="eyebrow mb-2">{eyebrow}</p>}
            <h1 className="text-3xl font-extrabold tracking-tight text-navy-900 sm:text-4xl">
              {title}
            </h1>
            {subtitle && (
              <p className="mt-3 text-base leading-relaxed text-muted sm:text-lg">{subtitle}</p>
            )}
          </div>
          {children && <div className="shrink-0">{children}</div>}
        </div>
      </div>
    </div>
  );
}

export function Spinner({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg className={`animate-spin ${className}`} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="10" stroke="currentColor" strokeOpacity="0.25" strokeWidth="4" />
      <path d="M22 12a10 10 0 0 0-10-10" stroke="currentColor" strokeWidth="4" strokeLinecap="round" />
    </svg>
  );
}
