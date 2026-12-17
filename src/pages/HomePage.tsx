import {
  ArrowRight,
  CheckCircle2,
  IndianRupee,
  KeyRound,
  Landmark,
  LifeBuoy,
  Lock,
  MessageSquare,
  MessagesSquare,
  PhoneCall,
  QrCode,
  Search,
  ShieldAlert,
  ShieldCheck,
  Upload,
  Users,
} from "lucide-react";
import { useI18n, type TranslationKey } from "../i18n";
import { useUpgradeT, type UpgradeKey } from "../upgrade/i18n";

const TOOLS: Array<{
  href: string;
  title: UpgradeKey;
  desc: UpgradeKey;
  cta: UpgradeKey;
  icon: typeof QrCode;
}> = [
  { href: "#/intent", title: "tools.intent.title", desc: "tools.intent.desc", cta: "tools.intent.cta", icon: QrCode },
  { href: "#/conversation", title: "tools.conversation.title", desc: "tools.conversation.desc", cta: "tools.conversation.cta", icon: MessagesSquare },
  { href: "#/before-pay", title: "tools.beforePay.title", desc: "tools.beforePay.desc", cta: "tools.beforePay.cta", icon: ShieldCheck },
  { href: "#/emergency", title: "tools.emergency.title", desc: "tools.emergency.desc", cta: "tools.emergency.cta", icon: LifeBuoy },
];

const ACTIONS: Array<{
  href: string;
  title: TranslationKey;
  desc: TranslationKey;
  cta: TranslationKey;
  icon: typeof MessageSquare;
  primary?: boolean;
}> = [
  {
    href: "#/check/message",
    title: "home.action.message.title",
    desc: "home.action.message.desc",
    cta: "home.action.message.cta",
    icon: MessageSquare,
    primary: true,
  },
  {
    href: "#/qr",
    title: "home.action.qr.title",
    desc: "home.action.qr.desc",
    cta: "home.action.qr.cta",
    icon: QrCode,
  },
  {
    href: "#/check/upi",
    title: "home.action.upi.title",
    desc: "home.action.upi.desc",
    cta: "home.action.upi.cta",
    icon: IndianRupee,
  },
  {
    href: "#/reports",
    title: "home.action.reports.title",
    desc: "home.action.reports.desc",
    cta: "home.action.reports.cta",
    icon: Users,
  },
];

const STEPS: Array<{
  label: TranslationKey;
  title: TranslationKey;
  desc: TranslationKey;
  icon: typeof Upload;
}> = [
  { label: "home.step1.label", title: "home.step1.title", desc: "home.step1.desc", icon: Upload },
  { label: "home.step2.label", title: "home.step2.title", desc: "home.step2.desc", icon: Search },
  { label: "home.step3.label", title: "home.step3.title", desc: "home.step3.desc", icon: ShieldCheck },
];

const SECRETS: Array<{
  title: TranslationKey;
  desc: TranslationKey;
  icon: typeof KeyRound;
}> = [
  { title: "home.secrets.otp", desc: "home.secrets.otpDesc", icon: KeyRound },
  { title: "home.secrets.pin", desc: "home.secrets.pinDesc", icon: Lock },
  { title: "home.secrets.password", desc: "home.secrets.passwordDesc", icon: Landmark },
];

export default function HomePage() {
  const { t } = useI18n();
  const tu = useUpgradeT();

  return (
    <>
      <section className="relative overflow-hidden border-b border-line bg-[#f2f6fb]">
        <div
          className="pointer-events-none absolute top-0 right-0 h-96 w-96 translate-x-1/3 -translate-y-1/3 rounded-full bg-white/70"
          aria-hidden="true"
        />
        <div className="container-page relative grid gap-10 py-12 lg:grid-cols-[1.08fr_0.92fr] lg:items-start lg:gap-14 lg:py-18">
          <div>
            <p className="inline-flex items-center gap-2 rounded-full border border-navy-200 bg-white px-3.5 py-1.5 text-xs font-bold tracking-wide text-navy-700">
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              {t("app.name")}
            </p>
            <p className="eyebrow mt-5">{t("home.eyebrow")}</p>
            <h1 className="mt-2 max-w-2xl text-[2rem] leading-[1.15] font-extrabold tracking-tight text-navy-900 sm:text-5xl">
              {t("app.tagline")}
            </h1>
            <p className="mt-4 text-lg font-semibold text-navy-700">{t("app.subtitle")}</p>
            <p className="mt-2 max-w-xl text-base leading-relaxed text-muted">{t("home.lead")}</p>

            <div className="mt-7 grid gap-3 sm:grid-cols-2">
              {ACTIONS.map((action) => {
                const Icon = action.icon;
                return (
                  <a
                    key={action.href}
                    href={action.href}
                    className={`group flex flex-col rounded-2xl border p-4 transition-colors sm:p-5 ${
                      action.primary
                        ? "border-navy-900 bg-navy-900 text-white shadow-lift hover:bg-navy-800"
                        : "border-line bg-white text-ink shadow-card hover:border-navy-200"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <span
                        className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${
                          action.primary ? "bg-white/10 text-white" : "bg-navy-50 text-navy-700"
                        }`}
                      >
                        <Icon className="h-5 w-5" aria-hidden="true" />
                      </span>
                      <ArrowRight
                        className={`mt-1 h-4 w-4 shrink-0 transition-transform group-hover:translate-x-0.5 ${
                          action.primary ? "text-white/80" : "text-muted"
                        }`}
                        aria-hidden="true"
                      />
                    </div>
                    <h2 className="mt-3 text-base leading-snug font-bold">{t(action.title)}</h2>
                    <p
                      className={`mt-1.5 text-sm leading-relaxed ${
                        action.primary ? "text-slate-200" : "text-muted"
                      }`}
                    >
                      {t(action.desc)}
                    </p>
                    <span
                      className={`mt-3 inline-flex items-center gap-1 text-sm font-bold ${
                        action.primary ? "text-white" : "text-navy-700"
                      }`}
                    >
                      {t(action.cta)}
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </span>
                  </a>
                );
              })}
            </div>

            <ul className="mt-5 flex flex-wrap gap-x-5 gap-y-2 text-sm text-muted">
              {(["home.trust.device", "home.trust.free", "home.trust.lang"] as TranslationKey[]).map(
                (key) => (
                  <li key={key} className="flex items-center gap-1.5">
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-safe" aria-hidden="true" />
                    {t(key)}
                  </li>
                ),
              )}
            </ul>
          </div>

          <aside className="rounded-3xl bg-navy-900 p-6 text-white shadow-lift sm:p-8">
            <div className="flex items-center gap-3">
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-white/10">
                <ShieldAlert className="h-5 w-5" aria-hidden="true" />
              </span>
              <h2 className="text-xl font-bold tracking-tight">{t("home.secrets.title")}</h2>
            </div>
            <p className="mt-3 text-sm leading-relaxed text-slate-300">{t("home.secrets.desc")}</p>
            <ul className="mt-5 grid gap-2.5">
              {SECRETS.map((secret) => {
                const Icon = secret.icon;
                return (
                  <li
                    key={secret.title}
                    className="flex items-center gap-3 rounded-xl border border-white/10 bg-white/[0.06] px-4 py-3.5"
                  >
                    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-white/10 text-white">
                      <Icon className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-bold">{t(secret.title)}</p>
                      <p className="text-xs leading-relaxed text-slate-300">{t(secret.desc)}</p>
                    </div>
                  </li>
                );
              })}
            </ul>
            <div className="mt-5 flex items-start gap-2.5 border-t border-white/10 pt-4 text-sm text-slate-300">
              <Lock className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <p>{t("footer.privacy")}</p>
            </div>
          </aside>
        </div>
      </section>

      <div className="border-y border-caution-border bg-caution-bg">
        <div className="container-page flex items-start gap-3 py-4">
          <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-caution" aria-hidden="true" />
          <p className="text-sm leading-relaxed font-medium text-caution sm:text-base">
            <span className="font-extrabold">{t("home.emergencyTitle")}: </span>
            {t("home.emergencyReminder")}
          </p>
        </div>
      </div>

      <section className="container-page py-12 sm:py-14" aria-labelledby="tools-heading">
        <div className="max-w-2xl">
          <h2 id="tools-heading" className="section-heading">
            {tu("tools.title")}
          </h2>
          <p className="mt-2 text-base text-muted">{tu("tools.subtitle")}</p>
        </div>
        <div className="mt-7 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {TOOLS.map((tool) => {
            const Icon = tool.icon;
            return (
              <a
                key={tool.href}
                href={tool.href}
                className="group card flex flex-col p-5 transition-colors hover:border-navy-200"
              >
                <div className="flex items-start justify-between gap-3">
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-navy-50 text-navy-700">
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <ArrowRight className="mt-1 h-4 w-4 shrink-0 text-muted transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
                </div>
                <h3 className="mt-3 text-base leading-snug font-bold text-navy-900">{tu(tool.title)}</h3>
                <p className="mt-1.5 flex-1 text-sm leading-relaxed text-muted">{tu(tool.desc)}</p>
                <span className="mt-3 inline-flex items-center gap-1 text-sm font-bold text-navy-700">
                  {tu(tool.cta)}
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </span>
              </a>
            );
          })}
        </div>
      </section>

      <section className="border-t border-line bg-white py-12 sm:py-14" aria-labelledby="already-scammed-heading">
        <div className="container-page">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="max-w-2xl">
              <h2 id="already-scammed-heading" className="section-heading">
                {tu("emergency.title")}
              </h2>
              <p className="mt-2 text-base text-muted">{tu("emergency.subtitle")}</p>
            </div>
            <a href="#/emergency" className="btn-primary">
              <LifeBuoy className="h-4 w-4" aria-hidden="true" />
              {tu("tools.emergency.cta")}
            </a>
          </div>
          <div className="mt-6 grid gap-4 md:grid-cols-2">
            <a href="#/emergency" className="card block border-l-4 p-5 transition-colors hover:border-navy-200" style={{ borderLeftColor: "#A15C07" }}>
              <h3 className="text-lg font-bold text-navy-900">{tu("emergency.optionA.title")}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-muted">{tu("emergency.optionA.step1")}</p>
              <p className="mt-1 text-sm leading-relaxed text-muted">{tu("emergency.optionA.step2")}</p>
            </a>
            <a href="#/emergency" className="card block border-l-4 p-5 transition-colors hover:border-navy-200" style={{ borderLeftColor: "#B42318" }}>
              <h3 className="text-lg font-bold text-navy-900">{tu("emergency.optionB.title")}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-muted">{tu("emergency.optionB.step1")}</p>
              <div className="mt-3 flex flex-wrap gap-2">
                <span className="chip border-danger-border bg-danger-bg text-danger">1930</span>
                <span className="chip border-navy-100 bg-navy-50 text-navy-800">cybercrime.gov.in</span>
              </div>
            </a>
          </div>
        </div>
      </section>

      <section className="container-page py-14 sm:py-16" aria-labelledby="steps-heading">
        <div className="max-w-2xl">
          <h2 id="steps-heading" className="section-heading">
            {t("home.steps.title")}
          </h2>
          <p className="mt-2 text-base text-muted">{t("home.steps.subtitle")}</p>
        </div>
        <ol className="mt-8 grid gap-4 md:grid-cols-3">
          {STEPS.map((step, index) => {
            const Icon = step.icon;
            return (
              <li key={step.label} className="card relative p-6">
                <div className="flex items-center justify-between">
                  <span className="eyebrow">{t(step.label)}</span>
                  <span className="grid h-11 w-11 place-items-center rounded-xl bg-navy-50 text-navy-700">
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </span>
                </div>
                <h3 className="mt-4 text-xl font-bold text-navy-900">{t(step.title)}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted">{t(step.desc)}</p>
                <span
                  className="pointer-events-none absolute right-5 bottom-3 text-5xl font-extrabold text-navy-50 select-none"
                  aria-hidden="true"
                >
                  {index + 1}
                </span>
              </li>
            );
          })}
        </ol>
      </section>

      <section className="border-t border-line bg-white py-14">
        <div className="container-page grid gap-5 lg:grid-cols-[1.35fr_0.65fr]">
          <div className="card p-6 sm:p-8">
            <h2 className="text-xl font-bold tracking-tight text-navy-900 sm:text-2xl">
              {t("home.limit.title")}
            </h2>
            <ul className="mt-5 grid gap-4">
              {(["home.limit.1", "home.limit.2", "home.limit.3"] as TranslationKey[]).map(
                (key, index) => (
                  <li key={key} className="flex items-start gap-3 text-base leading-relaxed text-slate-700">
                    <span
                      className={`mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full ${
                        index === 0 ? "bg-safe-bg text-safe" : "bg-navy-50 text-navy-700"
                      }`}
                    >
                      {index === 0 ? (
                        <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                      ) : (
                        <Search className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                    </span>
                    {t(key)}
                  </li>
                ),
              )}
            </ul>
          </div>

          <div className="card flex flex-col justify-between border-navy-200 bg-navy-50 p-6 sm:p-8">
            <div>
              <span className="grid h-11 w-11 place-items-center rounded-xl bg-white text-navy-700 shadow-card">
                <PhoneCall className="h-5 w-5" aria-hidden="true" />
              </span>
              <h2 className="mt-4 text-xl font-bold tracking-tight text-navy-900">
                {t("home.helpline.title")}
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-slate-700">{t("home.helpline.desc")}</p>
            </div>
            <div className="mt-5 flex flex-wrap items-center gap-3">
              <a
                href="tel:1930"
                className="btn-primary"
                aria-label="1930 - Cyber financial fraud helpline"
              >
                <PhoneCall className="h-4 w-4" aria-hidden="true" />
                1930
              </a>
              <a
                href="https://cybercrime.gov.in"
                target="_blank"
                rel="noopener noreferrer"
                className="prose-link text-sm"
              >
                cybercrime.gov.in
              </a>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
