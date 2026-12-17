import { Languages, Quote } from "lucide-react";
import type { LanguageAnalysis } from "../engine";
import { useI18n, type TranslationKey } from "../i18n";
import { useUpgradeT, type UpgradeKey } from "../upgrade/i18n";

export default function LanguageAnalysisPanel({ analysis }: { analysis: LanguageAnalysis }) {
  const { t, language } = useI18n();
  const tu = useUpgradeT();

  return (
    <section className="card p-5 sm:p-7" aria-labelledby="language-heading">
      <div className="flex items-center gap-3">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-navy-50 text-navy-700">
          <Languages className="h-5 w-5" aria-hidden="true" />
        </span>
        <div>
          <h2 id="language-heading" className="text-xl font-bold tracking-tight text-navy-900">
            {tu("language.title")}
          </h2>
          <p className="text-sm text-muted">{tu("language.note")}</p>
        </div>
      </div>

      {analysis.detected.length > 0 && (
        <div className="mt-5">
          <p className="eyebrow">{tu("language.detected")}</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {analysis.detected.map((hit) => (
              <span key={`${hit.code}-${hit.script}-${hit.tier}`} className="chip border-navy-100 bg-navy-50 text-navy-800">
                {hit.name}
                <span className="font-normal text-muted">
                  ({tu(`language.script.${hit.script}` as UpgradeKey)} · {tu(`language.tier.${hit.tier}` as UpgradeKey)})
                </span>
              </span>
            ))}
          </div>
          {(analysis.mixed || analysis.transliterated) && (
            <div className="mt-2 flex flex-wrap gap-2">
              {analysis.mixed && (
                <span className="chip border-caution-border bg-caution-bg text-caution">
                  {tu("language.mixed")}
                </span>
              )}
              {analysis.transliterated && (
                <span className="chip border-caution-border bg-caution-bg text-caution">
                  {tu("language.transliterated")}
                </span>
              )}
            </div>
          )}
        </div>
      )}

      <p className="mt-4 rounded-xl border border-line bg-slate-50 px-4 py-3 text-sm leading-relaxed text-slate-700">
        {tu(analysis.summaryKey)}
      </p>

      <div className="mt-5">
        <p className="eyebrow">{tu("language.phrases")}</p>
        {analysis.phrases.length === 0 ? (
          <p className="mt-2 text-sm leading-relaxed text-muted">{tu("language.noIndicators")}</p>
        ) : (
          <ul className="mt-2 grid gap-2.5">
            {analysis.phrases.map((item, index) => (
              <li
                key={`${item.phrase}-${index}`}
                className="rounded-xl border border-line bg-slate-50/70 p-3.5"
              >
                <div className="flex items-start gap-2.5">
                  <Quote className="mt-0.5 h-4 w-4 shrink-0 text-navy-500" aria-hidden="true" />
                  <div className="min-w-0">
                    <p className="text-sm leading-relaxed font-semibold break-words text-navy-900">
                      “{item.phrase}”
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-muted">
                      {t(`rules.${item.ruleId}.title` as TranslationKey)}
                    </p>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      <p className="mt-4 border-t border-line pt-3 text-xs text-muted">
        {tu("language.originalPreserved")} {tu("language.selectedLanguage")}: {language.nativeName}.
      </p>
    </section>
  );
}
