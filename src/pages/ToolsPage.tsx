import { ArrowRight, LifeBuoy, MessagesSquare, QrCode, ShieldCheck } from "lucide-react";
import { PageHeader } from "../components/ui";
import { useI18n } from "../i18n";
import { useUpgradeT, type UpgradeKey } from "../upgrade/i18n";

const TOOLS: Array<{
  href: string;
  title: UpgradeKey;
  desc: UpgradeKey;
  cta: UpgradeKey;
  icon: typeof QrCode;
}> = [
  {
    href: "#/intent",
    title: "tools.intent.title",
    desc: "tools.intent.desc",
    cta: "tools.intent.cta",
    icon: QrCode,
  },
  {
    href: "#/conversation",
    title: "tools.conversation.title",
    desc: "tools.conversation.desc",
    cta: "tools.conversation.cta",
    icon: MessagesSquare,
  },
  {
    href: "#/before-pay",
    title: "tools.beforePay.title",
    desc: "tools.beforePay.desc",
    cta: "tools.beforePay.cta",
    icon: ShieldCheck,
  },
  {
    href: "#/emergency",
    title: "tools.emergency.title",
    desc: "tools.emergency.desc",
    cta: "tools.emergency.cta",
    icon: LifeBuoy,
  },
];

export default function ToolsPage() {
  const { t } = useI18n();
  const tu = useUpgradeT();

  return (
    <>
      <PageHeader eyebrow={t("app.name")} title={tu("tools.title")} subtitle={tu("tools.subtitle")} />
      <div className="container-page py-8 sm:py-10">
        <div className="mx-auto grid max-w-4xl gap-4 sm:grid-cols-2">
          {TOOLS.map((tool) => {
            const Icon = tool.icon;
            return (
              <a
                key={tool.href}
                href={tool.href}
                className="group card flex flex-col p-5 transition-colors hover:border-navy-200 sm:p-6"
              >
                <div className="flex items-start justify-between gap-3">
                  <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-navy-50 text-navy-700">
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <ArrowRight className="mt-1 h-4 w-4 shrink-0 text-muted transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
                </div>
                <h2 className="mt-4 text-lg font-bold text-navy-900">{tu(tool.title)}</h2>
                <p className="mt-1.5 flex-1 text-sm leading-relaxed text-muted">{tu(tool.desc)}</p>
                <span className="mt-3 inline-flex items-center gap-1 text-sm font-bold text-navy-700">
                  {tu(tool.cta)}
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </span>
              </a>
            );
          })}
        </div>
      </div>
    </>
  );
}
