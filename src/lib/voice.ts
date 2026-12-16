import type { LanguageCode } from "../i18n/languages";

/** BCP-47 language tags for browser speech recognition and speech synthesis. */
export const SPEECH_LANG_TAGS: Record<LanguageCode, string> = {
  en: "en-IN",
  hi: "hi-IN",
  te: "te-IN",
  ta: "ta-IN",
  kn: "kn-IN",
  ml: "ml-IN",
  bn: "bn-IN",
  mr: "mr-IN",
  gu: "gu-IN",
  pa: "pa-IN",
  or: "or-IN",
  as: "as-IN",
  ur: "ur-IN",
  sa: "sa-IN",
  kok: "kok-IN",
  ks: "ks-IN",
  sd: "sd-IN",
  ne: "ne-IN",
  mni: "mni-IN",
  brx: "brx-IN",
  doi: "doi-IN",
  mai: "mai-IN",
  sat: "sat-IN",
};

/** Languages that browsers most often support for speech recognition. */
export const VOICE_INITIAL_LANGUAGES: LanguageCode[] = ["en", "hi", "te"];

export function speechLangTag(lang: LanguageCode): string {
  return SPEECH_LANG_TAGS[lang] ?? "en-IN";
}

export type VoiceErrorCode = "unsupported" | "denied" | "noSpeech" | "network" | "generic";

interface RecognitionAlternative {
  transcript: string;
}

interface RecognitionResultItem {
  isFinal: boolean;
  length: number;
  [index: number]: RecognitionAlternative;
}

interface RecognitionEvent {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: RecognitionResultItem;
  };
}

interface RecognitionErrorEvent {
  error?: string;
}

interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: RecognitionEvent) => void) | null;
  onerror: ((event: RecognitionErrorEvent) => void) | null;
  onend: (() => void) | null;
  onstart: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

export function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === "undefined") return null;
  const scope = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return scope.SpeechRecognition ?? scope.webkitSpeechRecognition ?? null;
}

export function isSpeechRecognitionSupported(): boolean {
  return getSpeechRecognitionCtor() !== null;
}

export function isSpeechSynthesisSupported(): boolean {
  return typeof window !== "undefined" && "speechSynthesis" in window && typeof SpeechSynthesisUtterance !== "undefined";
}

export interface DictationHandlers {
  onFinal: (finalText: string) => void;
  onError: (code: VoiceErrorCode) => void;
  onEnd: () => void;
}

export interface DictationSession {
  stop: () => void;
}

function mapRecognitionError(error: string | undefined): VoiceErrorCode {
  switch (error) {
    case "not-allowed":
    case "service-not-allowed":
      return "denied";
    case "no-speech":
      return "noSpeech";
    case "network":
      return "network";
    case "language-not-supported":
    case "audio-capture":
      return "generic";
    default:
      return "generic";
  }
}

/**
 * Starts one speech-recognition session in the given language. Returns null
 * when the browser does not support speech recognition.
 */
export function startDictation(
  lang: LanguageCode,
  handlers: DictationHandlers,
): DictationSession | null {
  const Ctor = getSpeechRecognitionCtor();
  if (!Ctor) return null;

  const recognition = new Ctor();
  recognition.lang = speechLangTag(lang);
  recognition.continuous = false;
  recognition.interimResults = true;
  recognition.maxAlternatives = 1;

  let finalText = "";
  let finished = false;

  const finish = () => {
    if (finished) return;
    finished = true;
    if (finalText.trim()) handlers.onFinal(finalText.trim());
    handlers.onEnd();
  };

  recognition.onresult = (event) => {
    let sessionFinal = "";
    let interm = "";
    for (let i = 0; i < event.results.length; i++) {
      const result = event.results[i];
      const text = result[0]?.transcript ?? "";
      if (result.isFinal) sessionFinal += text + " ";
      else interm += text;
    }
    finalText = sessionFinal.trim();
    // Expose interim words only when there is no final text yet, so the
    // transcript is not added twice.
    const combined = `${sessionFinal}${interm}`.trim();
    if (combined) handlers.onFinal(combined);
  };

  recognition.onerror = (event) => {
    if (event.error === "aborted") {
      finish();
      return;
    }
    finished = true;
    handlers.onError(mapRecognitionError(event.error));
    handlers.onEnd();
  };

  recognition.onend = () => {
    finish();
  };

  try {
    recognition.start();
  } catch {
    handlers.onError("generic");
    handlers.onEnd();
    return null;
  }

  return {
    stop: () => {
      try {
        recognition.stop();
      } catch {
        // The session may already be closed.
      }
    },
  };
}

export interface SpeakHandlers {
  onStart?: () => void;
  onEnd?: () => void;
  onError?: () => void;
}

/** Chooses the closest voice for the requested language, if one exists. */
export function pickVoice(lang: LanguageCode): SpeechSynthesisVoice | null {
  if (!isSpeechSynthesisSupported()) return null;
  const voices = window.speechSynthesis.getVoices();
  if (!voices.length) return null;
  const tag = speechLangTag(lang).toLowerCase();
  const prefix = tag.split("-")[0];
  const exact = voices.find((voice) => voice.lang.toLowerCase().replace("_", "-") === tag);
  if (exact) return exact;
  const sameLanguage = voices.find((voice) =>
    voice.lang.toLowerCase().replace("_", "-").startsWith(prefix),
  );
  return sameLanguage ?? null;
}

export function hasVoiceForLanguage(lang: LanguageCode): boolean {
  return pickVoice(lang) !== null;
}

/**
 * Speaks text with the browser's built-in speech synthesis. Returns false if
 * speech synthesis is unavailable or could not start.
 */
export function speakText(text: string, lang: LanguageCode, handlers: SpeakHandlers = {}): boolean {
  if (!isSpeechSynthesisSupported() || !text.trim()) {
    handlers.onError?.();
    return false;
  }
  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = speechLangTag(lang);
    const voice = pickVoice(lang);
    if (voice) utterance.voice = voice;
    utterance.rate = 0.95;
    utterance.onstart = () => handlers.onStart?.();
    utterance.onend = () => handlers.onEnd?.();
    utterance.onerror = () => handlers.onError?.();
    window.speechSynthesis.speak(utterance);
    return true;
  } catch {
    handlers.onError?.();
    return false;
  }
}

export function stopSpeaking(): void {
  if (!isSpeechSynthesisSupported()) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    // Ignore cancelling errors.
  }
}
