import { useState, type FormEvent } from "react";
import { AlertCircle, Lock, Search, ShieldAlert } from "lucide-react";
import ImageDropzone from "../components/ImageDropzone";
import { Notice, PageHeader, Spinner } from "../components/ui";
import { analyzeQrContent, type QrClaimIntent } from "../engine";
import { useI18n, type TranslationKey } from "../i18n";
import { decodeQrFromFile } from "../lib/imageTools";
import { navigate } from "../lib/router";
import { saveResult } from "../lib/storage";

const CLAIM_OPTIONS: Array<{ value: QrClaimIntent; label: TranslationKey }> = [
  { value: "receive", label: "qr.claim.receive" },
  { value: "pay", label: "qr.claim.pay" },
  { value: "unsure", label: "qr.claim.unsure" },
];

export default function QrPage() {
  const { t } = useI18n();
  const [file, setFile] = useState<File | null>(null);
  const [claim, setClaim] = useState<QrClaimIntent>("unsure");
  const [claimText, setClaimText] = useState("");
  const [error, setError] = useState<TranslationKey | null>(null);
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!file || busy) return;
    setError(null);
    setBusy(true);
    let decoded: string | null;
    try {
      decoded = await decodeQrFromFile(file);
    } catch {
      setBusy(false);
      setError("checker.image.error.read");
      return;
    }
    if (!decoded || !decoded.trim()) {
      setBusy(false);
      setError("qr.error.noQr");
      return;
    }
    const result = analyzeQrContent(decoded, {
      claim: { intent: claim, text: claimText },
    });
    saveResult(result);
    navigate("/result");
  };

  return (
    <>
      <PageHeader eyebrow={t("app.name")} title={t("qr.title")} subtitle={t("qr.subtitle")} />

      <div className="container-page py-8 sm:py-10">
        <div className="mx-auto max-w-3xl">
          <form onSubmit={handleSubmit} noValidate className="card p-5 sm:p-7">
            <h2 className="text-lg font-bold text-navy-900">{t("qr.uploadTitle")}</h2>
            <div className="mt-4">
              <ImageDropzone
                id="qr-image"
                file={file}
                onChange={(next) => {
                  setFile(next);
                  setError(null);
                }}
                disabled={busy}
                title={t("qr.uploadTitle")}
                hint={t("qr.uploadHint")}
              />
            </div>

            <fieldset className="mt-6">
              <legend className="field-label">{t("qr.claimTitle")}</legend>
              <div className="mt-1 grid gap-2">
                {CLAIM_OPTIONS.map((option) => (
                  <label
                    key={option.value}
                    className={`flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border px-4 py-3 text-sm font-semibold transition-colors ${
                      claim === option.value
                        ? "border-navy-700 bg-navy-50 text-navy-900"
                        : "border-line bg-white text-slate-700 hover:border-navy-200"
                    }`}
                  >
                    <input
                      type="radio"
                      name="qr-claim"
                      value={option.value}
                      checked={claim === option.value}
                      onChange={() => setClaim(option.value)}
                      className="h-4 w-4 shrink-0 accent-navy-900"
                    />
                    <span>{t(option.label)}</span>
                  </label>
                ))}
              </div>
            </fieldset>

            <div className="mt-5">
              <label htmlFor="qr-claim-text" className="field-label">
                {t("qr.claimText.label")}
              </label>
              <textarea
                id="qr-claim-text"
                value={claimText}
                onChange={(event) => setClaimText(event.target.value)}
                placeholder={t("qr.claimText.placeholder")}
                rows={2}
                maxLength={500}
                className="input resize-y leading-relaxed"
              />
              <p className="field-hint">{t("qr.claimText.hint")}</p>
            </div>

            {error && (
              <p className="field-error" role="alert">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{t(error)}</span>
              </p>
            )}

            <div className="mt-6">
              <button type="submit" className="btn-primary w-full sm:w-auto" disabled={!file || busy}>
                {busy ? <Spinner className="h-4 w-4" /> : <Search className="h-4 w-4" aria-hidden="true" />}
                {busy ? t("qr.decoding") : t("qr.analyse")}
              </button>
            </div>
          </form>

          <div className="mt-5 grid gap-3">
            <Notice tone="warning" icon={<ShieldAlert className="h-4 w-4" />}>
              {t("qr.note")}
            </Notice>
            <Notice tone="neutral" icon={<Lock className="h-4 w-4" />}>
              {t("qr.privacy")}
            </Notice>
          </div>
        </div>
      </div>
    </>
  );
}
