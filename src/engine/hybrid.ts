import { analyzeMessage, applyModelAssessment } from "./engine";
import {
  MODEL_MAX_POINTS,
  boundedModelContribution,
  getRegisteredTextModel,
  type ModelPrediction,
} from "./model";
import { resolveThresholds, classifyScore } from "./config";
import type { AnalysisOptions, AnalysisResult, ModelAssessment } from "./types";

export interface HybridMessageOptions extends AnalysisOptions {
  ocr?: boolean;
}

/**
 * Hybrid analysis: rule engine first, then an optional text-classification model.
 * When no model provider is registered, the result honestly reports
 * model.status = "not_active" and contains only rule-based points.
 */
export async function analyzeMessageHybrid(
  text: string,
  options: HybridMessageOptions = {},
): Promise<AnalysisResult> {
  const base = analyzeMessage(text, options);
  const provider = getRegisteredTextModel();
  if (!provider) return base;

  const providerInfo = { providerId: provider.id, providerName: provider.name };

  try {
    const available = await provider.isAvailable();
    if (!available) {
      return applyModelAssessment(
        base,
        { ...providerInfo, status: "not_active", contribution: 0 },
        options,
      );
    }

    const prediction = await provider.classify(text);
    if (
      !prediction ||
      typeof prediction.label !== "string" ||
      !Number.isFinite(prediction.confidence)
    ) {
      return applyModelAssessment(
        base,
        { ...providerInfo, status: "error", contribution: 0 },
        options,
      );
    }

    const confidence = Math.max(0, Math.min(1, prediction.confidence));
    const normalized: ModelPrediction = {
      label: prediction.label.trim().toLowerCase().replace(/[\s-]+/g, "_"),
      confidence,
      evidence: Array.isArray(prediction.evidence)
        ? prediction.evidence.filter((item) => typeof item === "string").slice(0, 5)
        : undefined,
    };

    const thresholds = resolveThresholds(options.thresholds ?? base.thresholds);
    const provisionalLevel = classifyScore(base.score, thresholds);
    const contribution = boundedModelContribution(normalized, provisionalLevel);

    const assessment: ModelAssessment = {
      ...providerInfo,
      status: "applied",
      label: normalized.label,
      confidence,
      evidence: normalized.evidence,
      contribution,
    };
    return applyModelAssessment(base, assessment, options);
  } catch {
    return applyModelAssessment(
      base,
      { ...providerInfo, status: "error", contribution: 0 },
      options,
    );
  }
}

export { MODEL_MAX_POINTS };
