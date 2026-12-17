import { ExternalLink, PhoneCall, ShieldAlert, ShieldCheck } from "lucide-react";
import { Notice, PageHeader } from "../components/ui";
import { useI18n } from "../i18n";
import { useUpgradeT, type UpgradeKey } from "../upgrade/i18n";

const OPTION_A_STEPS: UpgradeKey[] = [
  "emergency.optionA.step1",
  "emergency.optionA.step2",
  "emergency.optionA.step3",
  "emergency.optionA.step4",
];

const OPTION_B_STEPS: UpgradeKey[] = [
  "emergency.optionB.step1",
  "emergency.optionB.step2",
  "emergency.optionB.step3",
  "emergency.optionB.step4",
];

export default function EmergencyPage() {
  const { t } = useI18n();
  const tu = useUpgradeT();

  return (
    <>
      <PageHeader eyebrow={t("app.name")} title={tu("emergency.title")} subtitle={tu("emergency.subtitle")} />

      <div className="container-page py-8 sm:py-10">
        <div className="mx-auto max-w-4xl">
          <div className="grid gap-5 lg:grid-cols-2">
            <section className="card border-t-4 p-5 sm:p-7" style={{ borderTopColor: "#A15C07" }} aria-labelledby="emergency-a-heading">
              <div className="flex items-center gap-3">
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-caution-bg text-caution">
                  <ShieldAlert className="h-5 w-5" aria-hidden="true" />
                </span>
                <h2 id="emergency-a-heading" className="text-xl font-extrabold tracking-tight text-navy-900">
                  {tu("emergency.optionA.title")}
                </h2>
              </div>
              <ol className="mt-5 grid gap-3">
                {OPTION_A_STEPS.map((key, index) => (
                  <li key={key} className="flex items-start gap-3 text-base leading-relaxed text-slate-800">
                    <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-caution-bg text-xs font-extrabold text-caution">
                      {index + 1}
                    </span>
                    <span>{tu(key)}</span>
                  </li>
                ))}
              </ol>
            </section>

            <section className="card border-t-4 p-5 sm:p-7" style={{ borderTopColor: "#B42318" }} aria-labelledby="emergency-b-heading">
              <div className="flex items-center gap-3">
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-danger-bg text-danger">
                  <PhoneCall className="h-5 w-5" aria-hidden="true" />
                </span>
                <h2 id="emergency-b-heading" className="text-xl font-extrabold tracking-tight text-navy-900">
                  {tu("emergency.optionB.title")}
                </h2>
              </div>
              <ol className="mt-5 grid gap-3">
                {OPTION_B_STEPS.map((key, index) => (
                  <li key={key} className="flex items-start gap-3 text-base leading-relaxed text-slate-800">
                    <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-danger-bg text-xs font-extrabold text-danger">
                      {index + 1}
                    </span>
                    <span>{tu(key)}</span>
                  </li>
                ))}
              </ol>
              <div className="mt-5 flex flex-wrap items-center gap-3 border-t border-line pt-4">
                <a href="tel:1930" className="btn-primary" aria-label="1930 - Cyber financial fraud helpline">
                  <PhoneCall className="h-4 w-4" aria-hidden="true" />
                  {tu("emergency.call")}
                </a>
                <a
                  href="https://cybercrime.gov.in"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn-secondary"
                >
                  <ExternalLink className="h-4 w-4" aria-hidden="true" />
                  {tu("emergency.portal")}
                </a>
              </div>
            </section>
          </div>

          <div className="mt-5 grid gap-3">
            <Notice tone="warning" icon={<ShieldAlert className="h-4 w-4" />}>
              {tu("emergency.bankNote")}
            </Notice>
            <Notice tone="neutral" icon={<ShieldCheck className="h-4 w-4" />}>
              {tu("emergency.linksNote")}
            </Notice>
            <Notice tone="neutral">{tu("emergency.disclaimer")}</Notice>
          </div>

          <p className="mt-5 text-xs leading-relaxed text-muted">
            {tu("emergency.call")}: <a href="tel:1930" className="prose-link">1930</a> ·{" "}
            <a href="https://cybercrime.gov.in" target="_blank" rel="noopener noreferrer" className="prose-link">
              cybercrime.gov.in
            </a>
          </p>
        </div>
      </div>
    </>
  );
}
