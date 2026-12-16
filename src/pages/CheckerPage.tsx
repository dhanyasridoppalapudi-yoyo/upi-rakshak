import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  AlertCircle,
  Image as ImageIcon,
  IndianRupee,
  Lock,
  MessageSquare,
  Mic,
  MicOff,
  Search,
  ShieldAlert,
} from "lucide-react";
import ImageDropzone from "../components/ImageDropzone";
import { Notice, PageHeader, Spinner } from "../components/ui";
import {
  analyzeMessageHybrid,
  analyzePaymentDetails,
  analyzeQrContent,
  isValidUpiId,
  parseAmount,
} from "../engine";
import { useI18n, type TranslationKey } from "../i18n";
import { decodeQrFromFile, recognizeTextFromFile } from "../lib/imageTools";
import { getHashQuery, navigate, useHashRoute } from "../lib/router";
import { saveResult } from "../lib/storage";
import { isSpeechRecognitionSupported, startDictation, type DictationSession } from "../lib/voice";

export type CheckerMode = "message" | "upi" | "image";

const TABS: Array<{
  mode: CheckerMode;
  path: string;
  label: TranslationKey;
  icon: typeof MessageSquare;
}> = [
  { mode: "message", path: "/check/message", label: "checker.tab.message", icon: MessageSquare },
  { mode: "upi", path: "/check/upi", label: "checker.tab.upi", icon: IndianRupee },
  { mode: "image", path: "/check/image", label: "checker.tab.image", icon: ImageIcon },
];

const SAMPLES: Array<{ label: TranslationKey; text: TranslationKey }> = [
  { label: "checker.message.sample.kyc", text: "checker.message.sample.kyc.text" },
  { label: "checker.message.sample.electricity", text: "checker.message.sample.electricity.text" },
  { label: "checker.message.sample.refund", text: "checker.message.sample.refund.text" },
  { label: "checker.message.sample.lottery", text: "checker.message.sample.lottery.text" },
];

function FieldError({ children }: { children: string }) {
  return (
    <p className="field-error" role="alert">
      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
      <span>{children}</span>
    </p>
  );
}

export default function CheckerPage({ mode }: { mode: CheckerMode }) {
  const { t, lang } = useI18n();

  // Message mode
  const [messageText, setMessageText] = useState("");
  const [messageError, setMessageError] = useState<TranslationKey | null>(null);
  const [messageAnalysing, setMessageAnalysing] = useState(false);
  const [listening, setListening] = useState(false);
  const [voiceError, setVoiceError] = useState<TranslationKey | null>(null);
  const dictationRef = useRef<DictationSession | null>(null);
  const route = useHashRoute();
  const lastPrefillRef = useRef<string | null>(null);

  // UPI mode
  const [upiId, setUpiId] = useState("");
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [upiErrors, setUpiErrors] = useState<{ upiId?: TranslationKey; amount?: TranslationKey }>({});

  // Image mode
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imageError, setImageError] = useState<TranslationKey | null>(null);
  const [imageBusy, setImageBusy] = useState<"decode" | "analyse" | "ocr" | null>(null);
  const [ocrProgress, setOcrProgress] = useState(0);

  useEffect(() => {
    return () => {
      dictationRef.current?.stop();
    };
  }, []);

  // Text shared from the browser extension: #/check/message?text=...
  // Re-run when the hash changes, so a new ?text= works in the same tab.
  useEffect(() => {
    if (mode !== "message") return;
    const prefill = getHashQuery().get("text")?.trim().slice(0, 5000) ?? "";
    if (!prefill || lastPrefillRef.current === prefill) return;
    lastPrefillRef.current = prefill;
    setMessageText(prefill);
    if (prefill.length < 10) return;
    setMessageAnalysing(true);
    analyzeMessageHybrid(prefill)
      .then((result) => {
        saveResult(result);
        navigate("/result");
      })
      .catch(() => {
        setMessageAnalysing(false);
        setMessageError("checker.message.error.empty");
      });
  }, [mode, route]);

  const stopDictation = () => {
    dictationRef.current?.stop();
    dictationRef.current = null;
    setListening(false);
  };

  const toggleDictation = () => {
    if (listening) {
      stopDictation();
      return;
    }
    setVoiceError(null);
    if (!isSpeechRecognitionSupported()) {
      setVoiceError("voice.input.unsupported");
      return;
    }
    const base = messageText
      ? /\s$/.test(messageText)
        ? messageText
        : `${messageText} `
      : "";
    const session = startDictation(lang, {
      onFinal: (transcript) => {
        setMessageText(`${base}${transcript}`.slice(0, 5000));
        setMessageError(null);
      },
      onError: (code) => {
        const map = {
          denied: "voice.input.error.denied",
          noSpeech: "voice.input.error.noSpeech",
          network: "voice.input.error.network",
          unsupported: "voice.input.unsupported",
          generic: "voice.input.error.generic",
        } as const;
        setVoiceError(map[code]);
      },
      onEnd: () => {
        dictationRef.current = null;
        setListening(false);
      },
    });
    if (session) {
      dictationRef.current = session;
      setListening(true);
    } else {
      setListening(false);
      setVoiceError((prev) => prev ?? "voice.input.error.generic");
    }
  };

  const handleMessageSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (messageAnalysing) return;
    const trimmed = messageText.trim();
    if (!trimmed) {
      setMessageError("checker.message.error.empty");
      return;
    }
    if (trimmed.length < 10) {
      setMessageError("checker.message.error.short");
      return;
    }
    setMessageError(null);
    setMessageAnalysing(true);
    try {
      const result = await analyzeMessageHybrid(messageText);
      saveResult(result);
      navigate("/result");
    } finally {
      setMessageAnalysing(false);
    }
  };

  const handleUpiSubmit = (event: FormEvent) => {
    event.preventDefault();
    const errors: { upiId?: TranslationKey; amount?: TranslationKey } = {};
    if (!isValidUpiId(upiId)) errors.upiId = "checker.upi.error.upiId";
    let parsedAmount: number | undefined;
    try {
      parsedAmount = parseAmount(amount);
    } catch {
      parsedAmount = undefined;
    }
    if (parsedAmount === undefined) errors.amount = "checker.upi.error.amount";
    setUpiErrors(errors);
    if (Object.keys(errors).length > 0) return;

    const result = analyzePaymentDetails({ upiId, amount: parsedAmount, note });
    saveResult(result);
    navigate("/result");
  };

  const handleImageSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!imageFile || imageBusy) return;
    setImageError(null);
    setOcrProgress(0);
    setImageBusy("decode");

    // Step 1: try to decode a QR code in the browser.
    let decoded: string | null;
    try {
      decoded = await decodeQrFromFile(imageFile);
    } catch {
      setImageBusy(null);
      setImageError("checker.image.error.read");
      return;
    }
    if (decoded && decoded.trim()) {
      setImageBusy("analyse");
      const result = analyzeQrContent(decoded, {
        inputType: "image",
        claim: { intent: "unsure" },
      });
      saveResult(result);
      navigate("/result");
      return;
    }

    // Step 2: no QR code, so read text from the screenshot.
    setImageBusy("ocr");
    try {
      const text = await recognizeTextFromFile(imageFile, setOcrProgress);
      const readable = text.replace(/[^A-Za-z0-9\u0900-\u097F\u0C00-\u0C7F]/g, "");
      if (readable.length < 10) {
        setImageError("checker.image.error.noQrOrText");
        setImageBusy(null);
        return;
      }
      const result = await analyzeMessageHybrid(text, { inputType: "image", ocr: true });
      saveResult(result);
      navigate("/result");
    } catch {
      setImageError("checker.image.error.ocr");
      setImageBusy(null);
    }
  };

  return (
    <>
      <PageHeader eyebrow={t("app.name")} title={t("checker.title")} subtitle={t("checker.subtitle")} />

      <div className="container-page py-8 sm:py-10">
        <div className="mx-auto max-w-3xl">
          <nav
            aria-label={t("checker.title")}
            className="grid grid-cols-3 gap-1.5 rounded-2xl border border-line bg-white p-1.5 shadow-card"
          >
            {TABS.map((tab) => {
              const Icon = tab.icon;
              const active = mode === tab.mode;
              return (
                <a
                  key={tab.mode}
                  href={`#${tab.path}`}
                  aria-current={active ? "page" : undefined}
                  className={`flex min-h-12 items-center justify-center gap-2 rounded-xl px-2 text-sm font-bold transition-colors ${
                    active
                      ? "bg-navy-900 text-white"
                      : "text-muted hover:bg-navy-50 hover:text-navy-900"
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span className="truncate">{t(tab.label)}</span>
                </a>
              );
            })}
          </nav>

          <div className="card mt-5 p-5 sm:p-7">
            {mode === "message" && (
              <form onSubmit={handleMessageSubmit} noValidate>
                <label htmlFor="message-input" className="field-label">
                  {t("checker.message.label")}
                </label>
                <textarea
                  id="message-input"
                  value={messageText}
                  onChange={(event) => {
                    setMessageText(event.target.value);
                    if (messageError) setMessageError(null);
                  }}
                  placeholder={t("checker.message.placeholder")}
                  rows={7}
                  maxLength={5000}
                  aria-invalid={messageError ? true : undefined}
                  aria-describedby={messageError ? "message-error" : undefined}
                  className="input min-h-[190px] resize-y leading-relaxed"
                />
                {messageError && (
                  <div id="message-error">
                    <FieldError>{t(messageError)}</FieldError>
                  </div>
                )}
                <div className="mt-1.5 flex flex-col gap-1 text-sm text-muted sm:flex-row sm:items-start sm:justify-between sm:gap-4">
                  <span>{t("checker.message.hint")}</span>
                  <span className="shrink-0 text-xs font-medium">
                    {t("checker.message.charCount", { count: messageText.length })}
                  </span>
                </div>

                <div className="mt-4 rounded-xl border border-line bg-slate-50/70 p-3.5">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                    <button
                      type="button"
                      onClick={toggleDictation}
                      aria-pressed={listening}
                      className={
                        listening
                          ? "btn-danger-soft !min-h-12 !px-5 text-sm"
                          : "btn-secondary !min-h-12 !px-5 text-sm"
                      }
                    >
                      {listening ? (
                        <MicOff className="h-4 w-4" aria-hidden="true" />
                      ) : (
                        <Mic className="h-4 w-4" aria-hidden="true" />
                      )}
                      {listening ? t("voice.input.stop") : t("voice.input.start")}
                    </button>
                    <span
                      role="status"
                      aria-live="polite"
                      className="text-sm font-semibold text-navy-800"
                    >
                      {listening ? t("voice.input.listening") : ""}
                    </span>
                  </div>
                  {voiceError && <FieldError>{t(voiceError)}</FieldError>}
                  <p className="mt-2 text-xs leading-relaxed text-muted">{t("voice.input.help")}</p>
                  <p className="mt-1 text-xs leading-relaxed text-muted">{t("voice.input.langNote")}</p>
                </div>

                <div className="mt-5">
                  <p className="text-sm font-semibold text-navy-900">
                    {t("checker.message.samples")}
                  </p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {SAMPLES.map((sample) => (
                      <button
                        key={sample.label}
                        type="button"
                        onClick={() => {
                          setMessageText(t(sample.text));
                          setMessageError(null);
                        }}
                        className="chip cursor-pointer border-line bg-white px-3.5 py-2 text-navy-800 hover:border-navy-200 hover:bg-navy-50"
                      >
                        {t(sample.label)}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row">
                  <button
                    type="submit"
                    className="btn-primary w-full sm:w-auto"
                    disabled={messageAnalysing}
                  >
                    {messageAnalysing ? (
                      <Spinner className="h-4 w-4" />
                    ) : (
                      <Search className="h-4 w-4" aria-hidden="true" />
                    )}
                    {messageAnalysing ? t("common.analysing") : t("common.analyse")}
                  </button>
                  <button
                    type="button"
                    className="btn-secondary w-full sm:w-auto"
                    onClick={() => {
                      if (listening) stopDictation();
                      setMessageText("");
                      setMessageError(null);
                      setVoiceError(null);
                    }}
                  >
                    {t("common.clear")}
                  </button>
                </div>
              </form>
            )}

            {mode === "upi" && (
              <form onSubmit={handleUpiSubmit} noValidate>
                <h2 className="text-lg font-bold text-navy-900">{t("checker.upi.label")}</h2>
                <div className="mt-5 grid gap-5 sm:grid-cols-2">
                  <div>
                    <label htmlFor="upi-id" className="field-label">
                      {t("checker.upi.upiId.label")}
                    </label>
                    <input
                      id="upi-id"
                      type="text"
                      inputMode="email"
                      autoComplete="off"
                      autoCapitalize="none"
                      spellCheck={false}
                      value={upiId}
                      onChange={(event) => {
                        setUpiId(event.target.value);
                        if (upiErrors.upiId) setUpiErrors((prev) => ({ ...prev, upiId: undefined }));
                      }}
                      placeholder={t("checker.upi.upiId.placeholder")}
                      aria-invalid={upiErrors.upiId ? true : undefined}
                      className="input"
                    />
                    {upiErrors.upiId ? (
                      <FieldError>{t(upiErrors.upiId)}</FieldError>
                    ) : (
                      <p className="field-hint">{t("checker.upi.upiId.hint")}</p>
                    )}
                  </div>

                  <div>
                    <label htmlFor="upi-amount" className="field-label">
                      {t("checker.upi.amount.label")}
                    </label>
                    <input
                      id="upi-amount"
                      type="text"
                      inputMode="decimal"
                      autoComplete="off"
                      value={amount}
                      onChange={(event) => {
                        setAmount(event.target.value);
                        if (upiErrors.amount) setUpiErrors((prev) => ({ ...prev, amount: undefined }));
                      }}
                      placeholder={t("checker.upi.amount.placeholder")}
                      aria-invalid={upiErrors.amount ? true : undefined}
                      className="input"
                    />
                    {upiErrors.amount && <FieldError>{t(upiErrors.amount)}</FieldError>}
                  </div>

                  <div className="sm:col-span-2">
                    <label htmlFor="upi-note" className="field-label">
                      {t("checker.upi.note.label")}{" "}
                      <span className="font-normal text-muted">({t("common.optional")})</span>
                    </label>
                    <textarea
                      id="upi-note"
                      value={note}
                      onChange={(event) => setNote(event.target.value)}
                      placeholder={t("checker.upi.note.placeholder")}
                      rows={3}
                      maxLength={500}
                      className="input resize-y leading-relaxed"
                    />
                    <p className="field-hint">{t("checker.upi.note.hint")}</p>
                  </div>
                </div>

                <div className="mt-5">
                  <Notice tone="neutral" icon={<ShieldAlert className="h-4 w-4" />}>
                    {t("checker.upi.hint")}
                  </Notice>
                </div>

                <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row">
                  <button type="submit" className="btn-primary w-full sm:w-auto">
                    <Search className="h-4 w-4" aria-hidden="true" />
                    {t("common.analyse")}
                  </button>
                  <button
                    type="button"
                    className="btn-secondary w-full sm:w-auto"
                    onClick={() => {
                      setUpiId("");
                      setAmount("");
                      setNote("");
                      setUpiErrors({});
                    }}
                  >
                    {t("common.clear")}
                  </button>
                </div>
              </form>
            )}

            {mode === "image" && (
              <form onSubmit={handleImageSubmit} noValidate>
                <h2 className="text-lg font-bold text-navy-900">{t("checker.image.label")}</h2>
                <p className="mt-1 text-sm leading-relaxed text-muted">{t("checker.image.qrFirst")}</p>
                <div className="mt-4">
                  <ImageDropzone
                    id="checker-image"
                    file={imageFile}
                    onChange={(next) => {
                      setImageFile(next);
                      setImageError(null);
                    }}
                    disabled={imageBusy !== null}
                    title={t("checker.image.dropTitle")}
                    hint={t("checker.image.dropHint")}
                  />
                </div>

                {imageError && <FieldError>{t(imageError)}</FieldError>}

                <div aria-live="polite" role="status">
                  {imageBusy && (
                    <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-navy-200 bg-navy-50 px-4 py-3 text-sm font-medium text-navy-800">
                      <Spinner className="mt-0.5 h-4 w-4 shrink-0" />
                      <span>
                        {imageBusy === "decode" && t("qr.decoding")}
                        {imageBusy === "analyse" && t("checker.image.qrFound")}
                        {imageBusy === "ocr" &&
                          t("checker.image.progress", { percent: ocrProgress })}
                      </span>
                    </div>
                  )}
                </div>

                <p className="field-hint mt-4">{t("checker.image.ocrNote")}</p>

                <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row">
                  <button
                    type="submit"
                    className="btn-primary w-full sm:w-auto"
                    disabled={!imageFile || imageBusy !== null}
                  >
                    {imageBusy ? (
                      <Spinner className="h-4 w-4" />
                    ) : (
                      <Search className="h-4 w-4" aria-hidden="true" />
                    )}
                    {imageBusy ? t("common.analysing") : t("common.analyse")}
                  </button>
                  <button
                    type="button"
                    className="btn-secondary w-full sm:w-auto"
                    disabled={!imageFile || imageBusy !== null}
                    onClick={() => {
                      setImageFile(null);
                      setImageError(null);
                    }}
                  >
                    {t("common.clear")}
                  </button>
                </div>
              </form>
            )}
          </div>

          <div className="mt-5 grid gap-3">
            <Notice tone="neutral" icon={<Lock className="h-4 w-4" />}>
              {t("checker.privacy")}
            </Notice>
            <Notice tone="warning" icon={<ShieldAlert className="h-4 w-4" />}>
              {t("checker.disclaimer")}
            </Notice>
          </div>
        </div>
      </div>
    </>
  );
}
