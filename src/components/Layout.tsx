import { useEffect, useState, type ReactNode } from "react";
import {
  ChevronDown,
  Globe,
  Menu,
  ShieldCheck,
  X,
} from "lucide-react";
import { LANGUAGES, useI18n, type TranslationKey } from "../i18n";
import { isLanguageCode } from "../i18n/languages";
import { useUpgradeT } from "../upgrade/i18n";

const TOOL_PATHS = ["/tools", "/intent", "/conversation", "/before-pay", "/emergency"];

const NAV_ITEMS: Array<{ path: string; key: TranslationKey }> = [
  { path: "/", key: "nav.home" },
  { path: "/check/message", key: "nav.checker" },
  { path: "/qr", key: "nav.qr" },
  { path: "/reports", key: "nav.reports" },
  { path: "/dashboard", key: "nav.dashboard" },
  { path: "/review", key: "nav.review" },
];

function LanguageSelector({ compact = false }: { compact?: boolean }) {
  const { lang, setLanguage, t } = useI18n();
  return (
    <div className="relative inline-flex items-center">
      <Globe
        className="pointer-events-none absolute left-2.5 h-4 w-4 text-muted"
        aria-hidden="true"
      />
      <label htmlFor={compact ? "language-select-mobile" : "language-select-desktop"} className="sr-only">
        {t("nav.language")}
      </label>
      <select
        id={compact ? "language-select-mobile" : "language-select-desktop"}
        value={lang}
        aria-label={t("nav.language")}
        title={t("nav.language")}
        onChange={(event) => {
          if (isLanguageCode(event.target.value)) setLanguage(event.target.value);
        }}
        className={`h-10 cursor-pointer appearance-none rounded-xl border border-line bg-white pl-8 pr-7 text-sm font-semibold text-navy-900 hover:border-navy-200 ${
          compact ? "max-w-[118px]" : "max-w-[150px]"
        }`}
      >
        {LANGUAGES.map((language) => (
          <option key={language.code} value={language.code} lang={language.code}>
            {language.nativeName}
          </option>
        ))}
      </select>
      <ChevronDown
        className="pointer-events-none absolute right-2 h-4 w-4 text-muted"
        aria-hidden="true"
      />
    </div>
  );
}

function isNavActive(path: string, itemPath: string): boolean {
  if (itemPath === "/") return path === "/";
  if (itemPath === "/check/message") return path.startsWith("/check");
  return path === itemPath;
}

function Brand() {
  const { t } = useI18n();
  return (
    <a
      href="#/"
      className="flex min-w-0 items-center gap-2.5"
      aria-label={`${t("app.name")} - ${t("nav.home")}`}
    >
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-navy-900 text-white">
        <ShieldCheck className="h-6 w-6" aria-hidden="true" />
      </span>
      <span className="flex min-w-0 flex-col leading-none">
        <span className="text-[15px] font-extrabold tracking-[0.07em] whitespace-nowrap text-navy-900">
          UPI RAKSHAK
        </span>
        <span className="mt-1 hidden text-[11px] font-medium text-muted sm:block">
          {t("nav.tagline")}
        </span>
      </span>
    </a>
  );
}

export function Layout({ path, children }: { path: string; children: ReactNode }) {
  const { t } = useI18n();
  const tu = useUpgradeT();
  const [menuOpen, setMenuOpen] = useState(false);
  const toolsActive = TOOL_PATHS.includes(path);

  useEffect(() => {
    setMenuOpen(false);
  }, [path]);

  const focusMain = () => {
    const main = document.getElementById("main-content");
    main?.focus();
    main?.scrollIntoView({ block: "start" });
  };

  return (
    <div className="flex min-h-screen flex-col">
      <a
        href="#main-content"
        onClick={(event) => {
          event.preventDefault();
          focusMain();
        }}
        className="sr-only z-50 rounded-lg bg-navy-900 px-4 py-3 font-semibold text-white focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
      >
        {t("nav.skip")}
      </a>

      <header className="sticky top-0 z-40 border-b border-line bg-white/95 backdrop-blur-sm">
        <div className="container-page flex h-[68px] items-center justify-between gap-3">
          <Brand />

          <nav aria-label={t("nav.primary")} className="hidden items-center gap-1 lg:flex">
            {NAV_ITEMS.map((item) => {
              const active = isNavActive(path, item.path);
              return (
                <a
                  key={item.path}
                  href={`#${item.path}`}
                  aria-current={active ? "page" : undefined}
                  className={`rounded-lg px-3 py-2 text-sm font-semibold transition-colors ${
                    active
                      ? "bg-navy-50 text-navy-900"
                      : "text-muted hover:bg-navy-50 hover:text-navy-900"
                  }`}
                >
                  {t(item.key)}
                </a>
              );
            })}
            <a
              href="#/tools"
              aria-current={toolsActive ? "page" : undefined}
              className={`rounded-lg px-3 py-2 text-sm font-semibold transition-colors ${
                toolsActive
                  ? "bg-navy-50 text-navy-900"
                  : "text-muted hover:bg-navy-50 hover:text-navy-900"
              }`}
            >
              {tu("tools.nav")}
            </a>
          </nav>

          <div className="flex items-center gap-2">
            <div className="hidden sm:block">
              <LanguageSelector />
            </div>
            <div className="sm:hidden">
              <LanguageSelector compact />
            </div>
            <a href="#/check/message" className="btn-primary hidden !min-h-10 !px-4 !py-2 xl:inline-flex">
              {t("nav.cta")}
            </a>
            <button
              type="button"
              className="grid h-10 w-10 place-items-center rounded-xl border border-line bg-white text-navy-900 lg:hidden"
              aria-label={menuOpen ? t("nav.closeMenu") : t("nav.menu")}
              aria-expanded={menuOpen}
              aria-controls="mobile-nav"
              onClick={() => setMenuOpen((open) => !open)}
            >
              {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {menuOpen && (
          <div id="mobile-nav" className="border-t border-line bg-white lg:hidden">
            <nav aria-label={t("nav.mobile")} className="container-page grid gap-1 py-3">
              {NAV_ITEMS.map((item) => {
                const active = isNavActive(path, item.path);
                return (
                  <a
                    key={item.path}
                    href={`#${item.path}`}
                    aria-current={active ? "page" : undefined}
                    onClick={() => setMenuOpen(false)}
                    className={`flex min-h-12 items-center rounded-xl px-4 text-base font-semibold ${
                      active ? "bg-navy-50 text-navy-900" : "text-ink hover:bg-navy-50"
                    }`}
                  >
                    {t(item.key)}
                  </a>
                );
              })}
              <a
                href="#/tools"
                aria-current={toolsActive ? "page" : undefined}
                onClick={() => setMenuOpen(false)}
                className={`flex min-h-12 items-center rounded-xl px-4 text-base font-semibold ${
                  toolsActive ? "bg-navy-50 text-navy-900" : "text-ink hover:bg-navy-50"
                }`}
              >
                {tu("tools.nav")}
              </a>
              <a
                href="#/check/message"
                onClick={() => setMenuOpen(false)}
                className="btn-primary mt-2 w-full"
              >
                {t("nav.cta")}
              </a>
            </nav>
          </div>
        )}

      </header>

      <main id="main-content" tabIndex={-1} className="flex-1 outline-none">
        {children}
      </main>

      <footer className="bg-navy-950 text-white">
        <div className="container-page grid gap-8 py-10 md:grid-cols-[1.2fr_1fr_1fr]">
          <div>
            <div className="flex items-center gap-2.5">
              <span className="grid h-9 w-9 place-items-center rounded-xl bg-white/10 text-white">
                <ShieldCheck className="h-5 w-5" aria-hidden="true" />
              </span>
              <span className="text-sm font-extrabold tracking-[0.08em]">UPI RAKSHAK</span>
            </div>
            <p className="mt-4 max-w-md text-sm leading-relaxed text-slate-300">
              {t("footer.disclaimer")}
            </p>
          </div>
          <div>
            <h2 className="text-sm font-bold tracking-wide text-white">{t("nav.language")}</h2>
            <ul className="mt-3 grid gap-2 text-sm text-slate-300">
              {NAV_ITEMS.slice(0, 4).map((item) => (
                <li key={item.path}>
                  <a href={`#${item.path}`} className="hover:text-white hover:underline">
                    {t(item.key)}
                  </a>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h2 className="text-sm font-bold tracking-wide text-white">{t("home.helpline.title")}</h2>
            <p className="mt-3 text-2xl font-extrabold tracking-tight text-white">1930</p>
            <p className="mt-1 text-sm leading-relaxed text-slate-300">{t("footer.emergency")}</p>
            <p className="mt-3 text-sm leading-relaxed text-slate-300">{t("footer.privacy")}</p>
          </div>
        </div>
        <div className="border-t border-white/10">
          <div className="container-page flex flex-col gap-1 py-4 text-xs text-slate-400 sm:flex-row sm:items-center sm:justify-between">
            <span>
              © {new Date().getFullYear()} UPI RAKSHAK
            </span>
            <span>{t("app.subtitle")}</span>
          </div>
        </div>
      </footer>
    </div>
  );
}

