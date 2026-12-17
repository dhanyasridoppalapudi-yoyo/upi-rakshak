import { useRef, useState, type ChangeEvent } from "react";
import {
  AlertCircle,
  Clock,
  FileText,
  MessagesSquare,
  Plus,
  Search,
  Trash2,
  Upload,
} from "lucide-react";
import UpgradePdfButton from "../components/UpgradePdfButton";
import { Notice, PageHeader, RiskBadge, RiskGauge, LEVEL_STYLES } from "../components/ui";
import {
  analyzeConversation,
  conversationLanguages,
  parseConversationText,
  type ConversationAnalysis,
  type ConversationMessage,
} from "../engine";
import { useI18n, type TranslationKey } from "../i18n";
import { formatDateTime } from "../lib/format";
import { buildConversationReport } from "../lib/report";
import { useUpgradeT, type UpgradeKey } from "../upgrade/i18n";

const MAX_FILE_BYTES = 50 * 1024;
const MAX_MESSAGES = 20;
const MAX_CHARS = 5000;

type InputMode = "paste" | "upload" | "add";

function newId(): string {
  return `msg-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export default function ConversationPage() {
  const { t, lang } = useI18n();
  const tu = useUpgradeT();

  const [mode, setMode] = useState<InputMode>("paste");
  const [pasteText, setPasteText] = useState("");
  const [messages, setMessages] = useState<ConversationMessage[]>([]);
  const [addText, setAddText] = useState("");
  const [addTime, setAddTime] = useState("");
  const [addError, setAddError] = useState<UpgradeKey | null>(null);
  const [error, setError] = useState<UpgradeKey | null>(null);
  const [uploadNotice, setUploadNotice] = useState<string | null>(null);
  const [result, setResult] = useState<ConversationAnalysis | null>(null);
  const [resultLanguage, setResultLanguage] = useState("English");
  const fileRef = useRef<HTMLInputElement | null>(null);

  const addParsedMessages = (parsed: ConversationMessage[]) => {
    if (parsed.length === 0) {
      setError("conversation.error.messageEmpty");
      return;
    }
    if (parsed.length > MAX_MESSAGES) {
      setError("conversation.error.tooMany");
      setMessages(parsed.slice(0, MAX_MESSAGES));
      return;
    }
    setError(null);
    setMessages(parsed);
  };

  const handleLoadPaste = () => {
    const parsed = parseConversationText(pasteText);
    addParsedMessages(parsed);
  };

  const handleFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setUploadNotice(null);
    if (file.size > MAX_FILE_BYTES || !(file.type.startsWith("text/") || /\.txt$/i.test(file.name))) {
      setError("conversation.upload.error");
      return;
    }
    try {
      const text = await file.text();
      if (text.length > 100_000) {
        setError("conversation.upload.error");
        return;
      }
      const parsed = parseConversationText(text);
      addParsedMessages(parsed);
      setUploadNotice(tu("conversation.upload.loaded", { count: Math.min(parsed.length, MAX_MESSAGES) }));
    } catch {
      setError("conversation.upload.error");
    }
  };

  const handleAddOne = () => {
    const text = addText.trim();
    if (!text) {
      setAddError("conversation.error.messageEmpty");
      return;
    }
    if (messages.length >= MAX_MESSAGES) {
      setAddError("conversation.error.tooMany");
      return;
    }
    const combined = messages.reduce((sum, message) => sum + message.text.length, 0) + text.length;
    if (combined > MAX_CHARS) {
      setAddError("conversation.error.tooLong");
      return;
    }
    setMessages((prev) => [
      ...prev,
      { id: newId(), text: text.slice(0, 1000), timestamp: addTime.trim().slice(0, 24) || undefined },
    ]);
    setAddText("");
    setAddTime("");
    setAddError(null);
    setError(null);
  };

  const handleSample = () => {
    const sample = parseConversationText(tu("conversation.sample.text").replaceAll("|", "\n"));
    setPasteText(tu("conversation.sample.text").replaceAll("|", "\n"));
    addParsedMessages(sample);
  };

  const handleAnalyse = () => {
    if (messages.length < 2) {
      setError("conversation.error.empty");
      return;
    }
    const combined = messages.reduce((sum, message) => sum + message.text.length, 0);
    if (combined > MAX_CHARS) {
      setError("conversation.error.tooLong");
      return;
    }
    try {
      const next = analyzeConversation(messages);
      setResultLanguage(conversationLanguages(messages));
      setResult(next);
      setError(null);
    } catch (err) {
      const code = err instanceof Error ? err.message : "";
      setError(code === "CONVERSATION_TOO_LONG" ? "conversation.error.tooLong" : "conversation.error.empty");
    }
  };

  const levelStyle = result ? LEVEL_STYLES[result.level] : null;

  const tabs: Array<{ id: InputMode; key: UpgradeKey; icon: typeof FileText }> = [
    { id: "paste", key: "conversation.tab.paste", icon: MessagesSquare },
    { id: "upload", key: "conversation.tab.upload", icon: Upload },
    { id: "add", key: "conversation.tab.add", icon: Plus },
  ];

  return (
    <>
      <PageHeader eyebrow={t("app.name")} title={tu("conversation.title")} subtitle={tu("conversation.subtitle")} />

      <div className="container-page py-8 sm:py-10">
        <div className="mx-auto max-w-4xl">
          {!result && (
            <div className="card p-5 sm:p-7">
              <h2 className="text-lg font-bold text-navy-900">{tu("conversation.form.title")}</h2>

              <div className="mt-4 grid gap-1.5 rounded-2xl border border-line bg-slate-50 p-1.5 sm:grid-cols-3" role="tablist" aria-label={tu("conversation.form.title")}>
                {tabs.map((tab) => {
                  const Icon = tab.icon;
                  const active = mode === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => {
                        setMode(tab.id);
                        setError(null);
                      }}
                      className={`flex min-h-12 items-center justify-center gap-2 rounded-xl px-3 text-sm font-bold transition-colors ${
                        active ? "bg-navy-900 text-white" : "text-muted hover:bg-white hover:text-navy-900"
                      }`}
                    >
                      <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                      {tu(tab.key)}
                    </button>
                  );
                })}
              </div>

              {mode === "paste" && (
                <div className="mt-5">
                  <label htmlFor="conv-paste" className="field-label">
                    {tu("conversation.paste.label")}
                  </label>
                  <textarea
                    id="conv-paste"
                    value={pasteText}
                    onChange={(event) => setPasteText(event.target.value)}
                    placeholder={tu("conversation.paste.placeholder")}
                    rows={8}
                    className="input resize-y leading-relaxed"
                  />
                  <p className="field-hint">{tu("conversation.paste.hint")}</p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <button type="button" className="btn-secondary !min-h-10 !px-4 !py-2 text-sm" onClick={handleLoadPaste}>
                      {tu("conversation.add.button")}
                    </button>
                    <button type="button" className="btn-ghost !min-h-10 !px-4 !py-2 text-sm" onClick={handleSample}>
                      {tu("conversation.sample")}
                    </button>
                  </div>
                </div>
              )}

              {mode === "upload" && (
                <div className="mt-5">
                  <label htmlFor="conv-file" className="field-label">
                    {tu("conversation.upload.label")}
                  </label>
                  <input
                    ref={fileRef}
                    id="conv-file"
                    type="file"
                    accept=".txt,text/plain"
                    onChange={handleFile}
                    className="input cursor-pointer file:mr-3 file:cursor-pointer file:rounded-lg file:border-0 file:bg-navy-50 file:px-3 file:py-1.5 file:text-sm file:font-semibold file:text-navy-800"
                  />
                  <p className="field-hint">{tu("conversation.upload.hint")}</p>
                  {uploadNotice && (
                    <p className="mt-2 text-sm font-medium text-safe" role="status">
                      {uploadNotice}
                    </p>
                  )}
                </div>
              )}

              {mode === "add" && (
                <div className="mt-5 grid gap-3 rounded-xl border border-line bg-slate-50/70 p-4">
                  <div>
                    <label htmlFor="conv-add-text" className="field-label">
                      {tu("conversation.add.label", { index: messages.length + 1 })}
                    </label>
                    <textarea
                      id="conv-add-text"
                      value={addText}
                      onChange={(event) => {
                        setAddText(event.target.value);
                        if (addError) setAddError(null);
                      }}
                      placeholder={tu("conversation.add.placeholder")}
                      rows={2}
                      maxLength={1000}
                      className="input resize-y leading-relaxed"
                    />
                  </div>
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
                    <div className="sm:w-48">
                      <label htmlFor="conv-add-time" className="field-label">
                        {tu("conversation.add.timestamp")}
                      </label>
                      <input
                        id="conv-add-time"
                        type="text"
                        value={addTime}
                        onChange={(event) => setAddTime(event.target.value)}
                        placeholder="10:30"
                        maxLength={24}
                        className="input"
                      />
                    </div>
                    <button type="button" className="btn-secondary sm:mb-0" onClick={handleAddOne}>
                      <Plus className="h-4 w-4" aria-hidden="true" />
                      {tu("conversation.add.button")}
                    </button>
                  </div>
                  {addError && (
                    <p className="field-error" role="alert">
                      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>{tu(addError)}</span>
                    </p>
                  )}
                </div>
              )}

              <div className="mt-6">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-base font-bold text-navy-900">{tu("conversation.list.title")}</h3>
                  {messages.length > 0 && (
                    <span className="text-xs font-semibold text-muted">
                      {tu("conversation.list.count", { count: messages.length })}
                    </span>
                  )}
                </div>
                {messages.length === 0 ? (
                  <p className="mt-2 rounded-xl border border-dashed border-line bg-slate-50 px-4 py-4 text-sm text-muted">
                    {tu("conversation.list.empty")}
                  </p>
                ) : (
                  <ol className="mt-3 grid gap-2">
                    {messages.map((message, index) => (
                      <li key={message.id} className="flex items-start gap-3 rounded-xl border border-line bg-white px-3.5 py-3">
                        <span className="mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-full bg-navy-50 text-xs font-extrabold text-navy-800">
                          {index + 1}
                        </span>
                        <div className="min-w-0 flex-1">
                          {message.timestamp && (
                            <span className="mb-1 inline-flex items-center gap-1 text-xs font-semibold text-muted">
                              <Clock className="h-3 w-3" aria-hidden="true" />
                              {message.timestamp}
                            </span>
                          )}
                          <p className="text-sm leading-relaxed break-words text-slate-800">{message.text}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => setMessages((prev) => prev.filter((item) => item.id !== message.id))}
                          className="grid h-9 w-9 shrink-0 place-items-center rounded-lg text-muted hover:bg-danger-bg hover:text-danger"
                          aria-label={tu("conversation.add.remove", { index: index + 1 })}
                        >
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </li>
                    ))}
                  </ol>
                )}
                {messages.length > 0 && (
                  <button
                    type="button"
                    className="btn-ghost mt-2 !min-h-10 !px-3 !py-2 text-sm"
                    onClick={() => {
                      setMessages([]);
                      setError(null);
                    }}
                  >
                    {t("common.clear")}
                  </button>
                )}
              </div>

              {error && (
                <p className="field-error" role="alert">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{tu(error)}</span>
                </p>
              )}

              <div className="mt-6">
                <button type="button" className="btn-primary w-full sm:w-auto" onClick={handleAnalyse}>
                  <Search className="h-4 w-4" aria-hidden="true" />
                  {tu("conversation.analyse")}
                </button>
              </div>

              <div className="mt-5">
                <Notice tone="neutral">{tu("conversation.result.notDefinitive")}</Notice>
              </div>
            </div>
          )}

          {result && (
            <div className="grid gap-5">
              <section
                className="card border-t-4 p-5 sm:p-7"
                style={{ borderTopColor: levelStyle?.hex }}
                aria-labelledby="conv-result-heading"
              >
                <div className="flex flex-col items-start gap-6 sm:flex-row sm:items-center">
                  <RiskGauge score={result.score} level={result.level} />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <RiskBadge level={result.level} />
                      <span className="chip border-line bg-slate-50 text-slate-600">
                        <MessagesSquare className="h-3.5 w-3.5" aria-hidden="true" />
                        {tu("conversation.list.count", { count: result.messageCount })}
                      </span>
                    </div>
                    <h2 id="conv-result-heading" className="mt-3 text-sm font-bold tracking-wide text-muted uppercase">
                      {tu("conversation.categoryLabel")}
                    </h2>
                    <p className="mt-0.5 text-xl font-extrabold tracking-tight text-navy-900 sm:text-2xl">
                      {t(`scamType.${result.scamType}` as TranslationKey)}
                    </p>
                    <p className="mt-2 text-sm leading-relaxed text-slate-600">
                      {tu(result.level === "low" ? "conversation.result.low" : "conversation.result.notDefinitive")}
                    </p>
                    <p className="mt-2 text-xs text-muted">
                      {tu("common.detectedLanguage")}: {resultLanguage} · {formatDateTime(result.analysedAt, lang)}
                    </p>
                  </div>
                </div>
                <div className="mt-5 flex flex-wrap gap-3">
                  <button type="button" className="btn-secondary" onClick={() => setResult(null)}>
                    {tu("conversation.analyseAgain")}
                  </button>
                  <UpgradePdfButton
                    analysisId={result.id}
                    buildReport={() => buildConversationReport(result, t, tu, resultLanguage)}
                  />
                </div>
              </section>

              <section className="card p-5 sm:p-7" aria-labelledby="conv-progression-heading">
                <h2 id="conv-progression-heading" className="text-xl font-bold text-navy-900">
                  {tu("conversation.progression")}
                </h2>
                {result.stages.length === 0 ? (
                  <p className="mt-3 text-sm leading-relaxed text-muted">{tu("conversation.timeline.empty")}</p>
                ) : (
                  <ol className="mt-4 grid gap-3">
                    {result.stages.map((hit) => (
                      <li key={`${hit.stage}-${hit.messageIndex}`} className="rounded-xl border border-line bg-slate-50/70 p-4">
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div>
                            <p className="eyebrow">{tu("conversation.stageLabel", { stage: hit.stage })}</p>
                            <p className="mt-0.5 text-base font-bold text-navy-900">
                              {tu(`conversation.stage.${hit.stage}.title` as UpgradeKey)}
                            </p>
                          </div>
                          <span className="chip border-line bg-white text-navy-800">+{hit.points}</span>
                        </div>
                        <p className="mt-1.5 text-sm leading-relaxed text-slate-700">
                          {tu(`conversation.stage.${hit.stage}.desc` as UpgradeKey)}
                        </p>
                        <p className="mt-2 text-xs font-semibold text-muted">
                          {tu("conversation.messageLabel", { index: hit.messageIndex })}
                        </p>
                        <div className="mt-1.5 flex flex-wrap gap-1.5">
                          {hit.evidence.map((item, index) => (
                            <span key={index} className="max-w-full rounded-md border border-line bg-white px-2 py-1 text-xs leading-relaxed break-words text-slate-700">
                              “{item}”
                            </span>
                          ))}
                        </div>
                      </li>
                    ))}
                  </ol>
                )}
              </section>

              <section className="card p-5 sm:p-7" aria-labelledby="conv-explanation-heading">
                <h2 id="conv-explanation-heading" className="text-xl font-bold text-navy-900">
                  {tu("conversation.explanation")}
                </h2>
                <p className="mt-3 rounded-xl border border-navy-100 bg-navy-50 px-4 py-3.5 text-base leading-relaxed text-navy-900">
                  {tu(result.explanationKey, result.explanationParams)}
                </p>
              </section>

              <section className="card p-5 sm:p-7" aria-labelledby="conv-timeline-heading">
                <h2 id="conv-timeline-heading" className="text-xl font-bold text-navy-900">
                  {tu("conversation.timeline")}
                </h2>
                <ol className="mt-4 grid gap-3">
                  {result.timeline.map((item) => (
                    <li key={item.messageId} className="rounded-xl border border-line bg-white p-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="flex items-center gap-2 text-xs font-bold text-navy-700">
                          {tu("conversation.messageLabel", { index: item.index })}
                          {item.timestamp && (
                            <span className="inline-flex items-center gap-1 font-medium text-muted">
                              <Clock className="h-3 w-3" aria-hidden="true" />
                              {item.timestamp}
                            </span>
                          )}
                        </span>
                        <RiskBadge level={item.messageLevel} />
                      </div>
                      <p className="mt-2 text-sm leading-relaxed break-words text-slate-800">{item.text}</p>
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {item.stages.length === 0 ? (
                          <span className="text-xs text-muted">{tu("conversation.stage.notDetected")}</span>
                        ) : (
                          item.stages.map((stage) => (
                            <span key={stage} className="chip border-suspicious-border bg-suspicious-bg text-suspicious">
                              {tu(`conversation.stage.${stage}.title` as UpgradeKey)}
                            </span>
                          ))
                        )}
                      </div>
                    </li>
                  ))}
                </ol>
              </section>

              <section className="card p-5 sm:p-7" aria-labelledby="conv-recs-heading">
                <h2 id="conv-recs-heading" className="text-lg font-bold text-navy-900">
                  {tu("common.recommendations")}
                </h2>
                <ul className="mt-3 grid gap-2">
                  {result.recommendationKeys.map((key) => (
                    <li key={key} className="flex items-start gap-2.5 text-sm leading-relaxed text-slate-800">
                      <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-navy-700" aria-hidden="true" />
                      <span>{t(key as TranslationKey)}</span>
                    </li>
                  ))}
                </ul>
              </section>

              <section className="card p-5 sm:p-6">
                <Notice tone="warning">{tu("conversation.result.notDefinitive")}</Notice>
                <p className="mt-3 text-xs leading-relaxed text-muted">{tu("language.originalPreserved")}</p>
              </section>
            </div>
          )}
        </div>
      </div>
    </>
  );
}
