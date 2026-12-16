/**
 * Optional text-classification model interface.
 *
 * The rule engine works on its own. A model provider can be registered at
 * runtime with registerTextModel(). No provider is registered by default, so
 * every result honestly reports the model component as "not_active".
 *
 * Model confidence is the model's confidence in its own label. It is NOT the
 * probability that the content is fraud, and the UI must never present it that way.
 */

export type ModelLabel = "scam_like" | "neutral" | string;

export interface ModelPrediction {
  /** Short label from the model, for example "scam_like" or "neutral". */
  label: ModelLabel;
  /** Number between 0 and 1 for the model's own label. Not a probability of fraud. */
  confidence: number;
  /** Optional words or phrases that the model considered important. */
  evidence?: string[];
}

export interface TextModelProvider {
  id: string;
  name: string;
  description?: string;
  isAvailable(): boolean | Promise<boolean>;
  classify(text: string): Promise<ModelPrediction | null>;
}

export interface HttpTextModelConfig {
  id: string;
  name: string;
  /** Endpoint that accepts POST { "text": "..." } and returns { label, confidence, evidence? }. */
  endpoint: string;
  apiKey?: string;
  timeoutMs?: number;
}

/** A model may add at most this many points, and only in limited cases. */
export const MODEL_MAX_POINTS = 12;
/** Below this confidence the model does not change the score. */
export const MODEL_MIN_CONFIDENCE = 0.6;

let activeProvider: TextModelProvider | null = null;

export function registerTextModel(provider: TextModelProvider | null): void {
  activeProvider = provider;
}

export function getRegisteredTextModel(): TextModelProvider | null {
  return activeProvider;
}

/**
 * Ready-made adapter for a self-hosted or free HTTP text-classification service.
 * It is not registered automatically. Use it only after you deploy a model.
 */
export function createHttpTextModelProvider(config: HttpTextModelConfig): TextModelProvider {
  return {
    id: config.id,
    name: config.name,
    description: `HTTP model adapter at ${config.endpoint}`,
    async isAvailable() {
      return typeof fetch === "function" && Boolean(config.endpoint);
    },
    async classify(text: string): Promise<ModelPrediction | null> {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), config.timeoutMs ?? 6000);
      try {
        const response = await fetch(config.endpoint, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Accept: "application/json",
            ...(config.apiKey ? { Authorization: `Bearer ${config.apiKey}` } : {}),
          },
          body: JSON.stringify({ text }),
          signal: controller.signal,
        });
        if (!response.ok) return null;
        const payload = (await response.json()) as Partial<ModelPrediction>;
        if (typeof payload.label !== "string" || typeof payload.confidence !== "number") {
          return null;
        }
        return {
          label: payload.label,
          confidence: payload.confidence,
          evidence: Array.isArray(payload.evidence)
            ? payload.evidence.filter((item): item is string => typeof item === "string").slice(0, 5)
            : undefined,
        };
      } catch {
        return null;
      } finally {
        clearTimeout(timeout);
      }
    },
  };
}

/** True when a model label describes scam-like content. */
export function isScamLikeLabel(label: string): boolean {
  const normalized = label.trim().toLowerCase().replace(/[\s-]+/g, "_");
  return /scam|fraud|phish|malicious|spam|suspicious/.test(normalized);
}

/**
 * Bounded model contribution with guardrails:
 * - the model can only add points, never remove rule points;
 * - when strong rules already give Suspicious or High risk, the model adds 0;
 * - the contribution is capped at MODEL_MAX_POINTS and needs MODEL_MIN_CONFIDENCE.
 */
export function boundedModelContribution(
  prediction: ModelPrediction,
  provisionalLevel: "low" | "caution" | "suspicious" | "high",
): number {
  if (!isScamLikeLabel(prediction.label)) return 0;
  if (provisionalLevel === "high" || provisionalLevel === "suspicious") return 0;
  const confidence = Math.max(0, Math.min(1, Number(prediction.confidence)));
  if (!Number.isFinite(confidence) || confidence < MODEL_MIN_CONFIDENCE) return 0;
  return Math.min(MODEL_MAX_POINTS, Math.round(confidence * MODEL_MAX_POINTS));
}
