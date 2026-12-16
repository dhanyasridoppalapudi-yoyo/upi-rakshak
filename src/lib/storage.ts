import type { AnalysisResult } from "../engine";

const RESULT_KEY = "rakshak.lastResult";

export function saveResult(result: AnalysisResult): void {
  try {
    window.sessionStorage.setItem(RESULT_KEY, JSON.stringify(result));
  } catch {
    // Storage can be full or blocked. Navigation still works if the result is re-read.
  }
}

export function loadLastResult(): AnalysisResult | null {
  try {
    const raw = window.sessionStorage.getItem(RESULT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<AnalysisResult>;
    if (
      typeof parsed !== "object" ||
      parsed === null ||
      typeof parsed.score !== "number" ||
      typeof parsed.level !== "string" ||
      !Array.isArray(parsed.findings) ||
      !Array.isArray(parsed.combos) ||
      !Array.isArray(parsed.recommendationKeys) ||
      !Array.isArray(parsed.unverified)
    ) {
      return null;
    }
    return parsed as AnalysisResult;
  } catch {
    return null;
  }
}

export function clearLastResult(): void {
  try {
    window.sessionStorage.removeItem(RESULT_KEY);
  } catch {
    // Ignore storage failures.
  }
}
