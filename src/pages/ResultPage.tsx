import { useEffect, useState } from "react";
import { ArrowRight, Check, Copy, History, Square, Volume2 } from "lucide-react";
import AnalysisResultView from "../components/AnalysisResultView";
import FeedbackPanel from "../components/FeedbackPanel";
import LanguageAnalysisPanel from "../components/LanguageAnalysisPanel";
import UpgradePdfButton from "../components/UpgradePdfButton";
import { PageHeader } from "../components/ui";
import { formatReportText, type AnalysisResult } from "../engine";
import { useI18n, type TranslationKey } from "../i18n";
import { formatDateTime } from "../lib/format";
import { buildSpeechText } from "../lib/speech";
import { buildBaseReport } from "../lib/report";
import { useUpgradeT } from "../upgrade/i18n";
import { loadLastResult } from "../lib/storage";
import { isSpeechSynthesisSupported, speakText, stopSpeaking } from "../lib/voice";

async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Use the fallback below.
  }
  try {
    const area = document.createElement("textarea");
    area.value = text;
    area.setAttribute("readonly", "");
    area.style.position = "fixed";
    area.style.top = "0";
    area.style.left = "0";
    area.style.opacity = "0";
    document.body.appendChild(area);
    area.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(area);
    return ok;
  } catch {
    return false;
  }
}

export default function ResultPage() {
  const { t, lang, language } = useI18n();
  const tu = useUpgradeT();
  const [result] = useState<AnalysisResult | null>(() => loadLastResult());
  const [copyStatus, setCopyStatus] = useState<"idle" | "copied" | "failed">("idle");
  const [speaking, setSpeaking] = useState(false);
  const [voiceNotice, setVoiceNotice] = useState<TranslationKey | null>(null);

  useEffect(() => {
    return () => stopSpeaking();
  }, []);

  useEffect(() => {
    stopSpeaking();
    setSpeaking(false);
  }, [lang]);

  if (!result) {
    return (
      <>
        <PageHeader eyebrow={t("app.name")} title={t("result.title")} />
        <div className="container-page py-10">
          <div className="card mx-auto max-w-xl p-8 text-center">
            <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-navy-50 text-navy-700">
              <History className="h-6 w-6" aria-hidden="true" />
            </span>
            <h2 className="mt-4 text-xl font-bold text-navy-900">{t("result.empty.title")}</h2>
            <p className="mt-2 text-base leading-relaxed text-muted">{t("result.empty.desc")}</p>
            <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
              <a href="#/check/message" className="btn-primary">
                {t("home.action.message.cta")}
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </a>
              <a href="#/qr" className="btn-secondary">
                {t("home.action.qr.cta")}
              </a>
            </div>
          </div>
        </div>
      </>
    );
  }

  const currentResult = result;

  const handleCopy = async () => {
    const report = formatReportText(currentResult, (key, params) =>
      t(key as TranslationKey, params),
    );
    const ok = await copyText(report);
    setCopyStatus(ok ? "copied" : "failed");
  };

  const handleSpeak = () => {
    setVoiceNotice(null);
    if (speaking) {
      stopSpeaking();
      setSpeaking(false);
      return;
    }
    if (!isSpeechSynthesisSupported()) {
      setVoiceNotice("voice.output.unsupported");
      return;
    }
    const text = buildSpeechText(currentResult, (key, params) => t(key, params));
    const started = speakText(text, lang, {
      onStart: () => setSpeaking(true),
      onEnd: () => setSpeaking(false),
      onError: () => {
        setSpeaking(false);
        setVoiceNotice("voice.output.error");
      },
    });
    if (!started) {
      setSpeaking(false);
      setVoiceNotice("voice.output.unsupported");
    }
  };

  const sourceLabel = t(`result.input.${result.inputType}` as TranslationKey);
  const detectedLanguage =
    result.languageAnalysis && result.languageAnalysis.detected.length > 0
      ? result.languageAnalysis.detected.map((hit) => hit.name).join(", ")
      : language.englishName;

  return (
    <>
      <PageHeader
        eyebrow={t("app.name")}
        title={t("result.title")}
        subtitle={`${sourceLabel} · ${t("result.analysedAt", {
          date: formatDateTime(result.analysedAt, lang),
        })}`}
      >
        <div className="flex flex-col gap-2 sm:items-end">
          <div className="flex flex-col items-stretch gap-2 sm:flex-row sm:items-center">
            <button
              type="button"
              className="btn-secondary"
              onClick={handleSpeak}
              aria-pressed={speaking}
            >
              {speaking ? (
                <Square className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Volume2 className="h-4 w-4" aria-hidden="true" />
              )}
              {speaking ? t("voice.output.stop") : t("voice.output.listen")}
            </button>
            <button type="button" className="btn-secondary" onClick={handleCopy}>
              {copyStatus === "copied" ? (
                <Check className="h-4 w-4 text-safe" aria-hidden="true" />
              ) : (
                <Copy className="h-4 w-4" aria-hidden="true" />
              )}
              {copyStatus === "copied" ? t("common.copied") : t("common.copyReport")}
            </button>
            <UpgradePdfButton
              analysisId={result.id}
              buildReport={() => buildBaseReport(currentResult, t, tu, detectedLanguage)}
            />
            <a href="#/check/message" className="btn-primary">
              {t("common.checkAnother")}
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </a>
          </div>
          <span className="sr-only" role="status" aria-live="polite">
            {speaking ? t("voice.output.reading") : ""}
            {copyStatus === "copied" ? t("common.copied") : ""}
          </span>
          <p className="text-xs leading-relaxed text-muted sm:max-w-md sm:text-end">
            {t("voice.output.langNote", { language: language.nativeName })}
          </p>
          {voiceNotice && (
            <p className="text-sm font-medium text-danger" role="alert">
              {t(voiceNotice)}
            </p>
          )}
          {copyStatus === "failed" && (
            <p className="max-w-sm text-sm font-medium text-danger" role="alert">
              {t("common.copyFailed")}
            </p>
          )}
        </div>
      </PageHeader>

      <div className="container-page py-8 sm:py-10">
        <div className="mx-auto max-w-4xl">
          <AnalysisResultView result={result} />
          {result.languageAnalysis && (
            <div className="mt-5">
              <LanguageAnalysisPanel analysis={result.languageAnalysis} />
            </div>
          )}
          <div className="mt-5">
            <FeedbackPanel result={result} />
          </div>
        </div>
      </div>
    </>
  );
}
