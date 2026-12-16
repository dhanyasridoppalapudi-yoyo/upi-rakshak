import { useEffect, useId, useRef, useState, type DragEvent } from "react";
import { AlertCircle, Image as ImageIcon, Trash2, Upload } from "lucide-react";
import { useI18n } from "../i18n";
import { validateImageFile, type ImageErrorCode } from "../lib/imageTools";

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

const ERROR_KEYS: Record<ImageErrorCode, "checker.image.error.type" | "checker.image.error.size" | "checker.image.error.read"> = {
  TYPE: "checker.image.error.type",
  SIZE: "checker.image.error.size",
  READ: "checker.image.error.read",
};

export default function ImageDropzone({
  file,
  onChange,
  title,
  hint,
  disabled = false,
  id,
}: {
  file: File | null;
  onChange: (file: File | null) => void;
  title: string;
  hint: string;
  disabled?: boolean;
  id?: string;
}) {
  const { t } = useI18n();
  const autoId = useId();
  const inputId = id ?? `image-${autoId}`;
  const [errorCode, setErrorCode] = useState<ImageErrorCode | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!file) {
      setPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(file);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const acceptFile = (candidate: File | null | undefined) => {
    if (disabled) return;
    if (!candidate) return;
    const code = validateImageFile(candidate);
    if (code) {
      setErrorCode(code);
      onChange(null);
      if (inputRef.current) inputRef.current.value = "";
      return;
    }
    setErrorCode(null);
    onChange(candidate);
  };

  const clear = () => {
    setErrorCode(null);
    setDragActive(false);
    onChange(null);
    if (inputRef.current) inputRef.current.value = "";
  };

  const onDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setDragActive(false);
    acceptFile(event.dataTransfer.files?.[0]);
  };

  return (
    <div>
      <input
        ref={inputRef}
        id={inputId}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        className="sr-only"
        disabled={disabled}
        onChange={(event) => {
          acceptFile(event.target.files?.[0]);
          event.target.value = "";
        }}
      />

      {!file ? (
        <div
          onDragOver={(event) => {
            event.preventDefault();
            if (!disabled) setDragActive(true);
          }}
          onDragLeave={() => setDragActive(false)}
          onDrop={onDrop}
          className={`rounded-2xl border-2 border-dashed p-6 text-center transition-colors sm:p-8 ${
            dragActive ? "border-navy-500 bg-navy-50" : "border-navy-200 bg-navy-50/40"
          }`}
        >
          <span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-white text-navy-700 shadow-card">
            <Upload className="h-5 w-5" aria-hidden="true" />
          </span>
          <p className="mt-3 text-base font-bold text-navy-900">{title}</p>
          <p className="mx-auto mt-1 max-w-md text-sm leading-relaxed text-muted">{hint}</p>
          <label
            htmlFor={inputId}
            className={`btn-secondary mt-4 ${disabled ? "pointer-events-none opacity-60" : "cursor-pointer"}`}
          >
            <ImageIcon className="h-4 w-4" aria-hidden="true" />
            {t("checker.image.choose")}
          </label>
        </div>
      ) : (
        <div className="rounded-2xl border border-line bg-slate-50 p-4">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
            <div className="grid min-h-28 place-items-center overflow-hidden rounded-xl border border-line bg-white p-2 sm:h-32 sm:w-40 sm:shrink-0">
              {previewUrl ? (
                <img
                  src={previewUrl}
                  alt={t("checker.image.previewAlt")}
                  className="max-h-44 w-auto max-w-full object-contain sm:max-h-28"
                  onError={() => {
                    setErrorCode("READ");
                    onChange(null);
                  }}
                />
              ) : (
                <ImageIcon className="h-8 w-8 text-slate-400" aria-hidden="true" />
              )}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-bold text-navy-900">{file.name}</p>
              <p className="mt-0.5 text-xs text-muted">
                {formatBytes(file.size)} · {file.type || "image"}
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <label
                  htmlFor={inputId}
                  className={`btn-secondary !min-h-10 !px-4 !py-2 text-sm ${
                    disabled ? "pointer-events-none opacity-60" : "cursor-pointer"
                  }`}
                >
                  {t("checker.image.change")}
                </label>
                <button
                  type="button"
                  className="btn-ghost !min-h-10 !px-4 !py-2 text-sm"
                  onClick={clear}
                  disabled={disabled}
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                  {t("checker.image.remove")}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {errorCode && (
        <p className="field-error" role="alert">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{t(ERROR_KEYS[errorCode])}</span>
        </p>
      )}
    </div>
  );
}
