import { useEffect } from "react";
import { Compass } from "lucide-react";
import { Layout } from "./components/Layout";
import { useI18n } from "./i18n";
import { useHashRoute } from "./lib/router";
import CheckerPage, { type CheckerMode } from "./pages/CheckerPage";
import DashboardPage from "./pages/DashboardPage";
import HomePage from "./pages/HomePage";
import QrPage from "./pages/QrPage";
import ReportsPage from "./pages/ReportsPage";
import ResultPage from "./pages/ResultPage";
import ReviewPage from "./pages/ReviewPage";
import IntentPage from "./pages/IntentPage";
import ConversationPage from "./pages/ConversationPage";
import BeforePayPage from "./pages/BeforePayPage";
import EmergencyPage from "./pages/EmergencyPage";
import ToolsPage from "./pages/ToolsPage";

function NotFoundPage() {
  const { t } = useI18n();
  return (
    <div className="container-page py-16">
      <div className="card mx-auto max-w-xl p-8 text-center">
        <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-navy-50 text-navy-700">
          <Compass className="h-6 w-6" aria-hidden="true" />
        </span>
        <p className="mt-4 text-sm font-extrabold tracking-[0.2em] text-muted">404</p>
        <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-navy-900">
          {t("notFound.title")}
        </h1>
        <p className="mt-2 text-base leading-relaxed text-muted">{t("notFound.desc")}</p>
        <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
          <a href="#/" className="btn-primary">
            {t("common.backHome")}
          </a>
          <a href="#/check/message" className="btn-secondary">
            {t("nav.checker")}
          </a>
        </div>
      </div>
    </div>
  );
}

function resolvePage(path: string) {
  if (path === "/" || path === "/home") return <HomePage />;
  if (path === "/check" || path === "/check/message") return <CheckerPage mode={"message" as CheckerMode} />;
  if (path === "/check/upi") return <CheckerPage mode={"upi" as CheckerMode} />;
  if (path === "/check/image") return <CheckerPage mode={"image" as CheckerMode} />;
  if (path === "/qr") return <QrPage />;
  if (path === "/result") return <ResultPage />;
  if (path === "/reports") return <ReportsPage />;
  if (path === "/dashboard") return <DashboardPage />;
  if (path === "/review") return <ReviewPage />;
  if (path === "/tools") return <ToolsPage />;
  if (path === "/intent") return <IntentPage />;
  if (path === "/conversation") return <ConversationPage />;
  if (path === "/before-pay") return <BeforePayPage />;
  if (path === "/emergency") return <EmergencyPage />;
  return <NotFoundPage />;
}

export default function App() {
  const rawPath = useHashRoute();
  const path = rawPath.split("?")[0].replace(/\/+$/, "") || "/";

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: "auto" });
  }, [path]);

  return <Layout path={path}>{resolvePage(path)}</Layout>;
}
