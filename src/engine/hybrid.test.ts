import { afterEach, describe, expect, it } from "vitest";
import {
  analyzeMessage,
  analyzeMessageHybrid,
  analyzePaymentDetails,
  analyzeQrContent,
  registerTextModel,
  type TextModelProvider,
} from "./index";

function provider(prediction: { label: string; confidence: number; evidence?: string[] } | null, name = "Test model"): TextModelProvider {
  return {
    id: "test-model",
    name,
    isAvailable: () => true,
    classify: async () => prediction,
  };
}

afterEach(() => {
  registerTextModel(null);
});

describe("explainable scoring", () => {
  it("records rule points, combination points, model status and input text", () => {
    const text =
      "Dear Customer, Your SBI account will be blocked today. Complete KYC immediately to avoid suspension. Click here to update: http://sbi-kyc-update.xyz/verify";
    const result = analyzeMessage(text);
    expect(result.inputText).toBe(text);
    expect(result.model).toEqual({ status: "not_active", contribution: 0 });
    expect(result.explanation.rulePoints).toBe(
      result.findings.reduce((sum, f) => sum + f.points, 0),
    );
    expect(result.explanation.comboPoints).toBe(
      result.combos.reduce((sum, c) => sum + c.points, 0),
    );
    expect(result.explanation.modelPoints).toBe(0);
    expect(result.explanation.finalScore).toBe(result.score);
    expect(result.explanation.thresholds).toEqual(result.thresholds);
    expect(result.explanation.capped).toBe(result.explanation.rawScore > 100);
  });

  it("saves readable input text summaries for payment and QR results", () => {
    const payment = analyzePaymentDetails({ upiId: "shop@okhdfcbank", amount: 500, note: "Lunch" });
    expect(payment.inputText).toContain("UPI ID: shop@okhdfcbank");
    expect(payment.inputText).toContain("Amount: INR 500");
    expect(payment.inputText).toContain("Note: Lunch");

    const qr = analyzeQrContent("upi://pay?pa=shop@ybl&am=100", { claim: { intent: "pay" } });
    expect(qr.inputText).toContain("upi://pay?pa=shop@ybl");
  });

  it("reports the model as not active when no provider is registered", async () => {
    const result = await analyzeMessageHybrid(
      "Dear Customer, Your SBI account will be blocked today. Complete KYC immediately.",
    );
    expect(result.model.status).toBe("not_active");
    expect(result.model.contribution).toBe(0);
  });
});

describe("hybrid model integration with guardrails", () => {
  it("adds bounded model points for scam-like wording on a message with no strong rules", async () => {
    registerTextModel(provider({ label: "scam_like", confidence: 0.9, evidence: ["urgent tone"] }));
    const result = await analyzeMessageHybrid(
      "Hello, please look at this message carefully before you do anything else.",
    );
    expect(result.findings).toHaveLength(0);
    expect(result.model.status).toBe("applied");
    expect(result.model.providerName).toBe("Test model");
    expect(result.model.label).toBe("scam_like");
    expect(result.model.confidence).toBe(0.9);
    expect(result.model.contribution).toBe(11); // round(0.9 * 12) = 11, capped at 12
    expect(result.score).toBe(11);
    expect(result.explanation.modelPoints).toBe(11);
    expect(result.explanation.finalScore).toBe(result.score);
    expect(result.level).toBe("low"); // 11 is still low risk
  });

  it("does not allow the model to lower strong rule findings or override high risk", async () => {
    const text =
      "Dear Customer, Your SBI account will be blocked today. Complete KYC immediately to avoid suspension. Click here to update: http://sbi-kyc-update.xyz/verify";
    const baseline = analyzeMessage(text);
    expect(baseline.level).toBe("high");

    registerTextModel(provider({ label: "neutral", confidence: 0.99 }));
    const benignModel = await analyzeMessageHybrid(text);
    expect(benignModel.score).toBe(baseline.score);
    expect(benignModel.level).toBe("high");
    expect(benignModel.model.status).toBe("applied");
    expect(benignModel.model.contribution).toBe(0);
    expect(benignModel.findings.length).toBe(baseline.findings.length);

    registerTextModel(provider({ label: "scam_like", confidence: 0.95 }));
    const scamModel = await analyzeMessageHybrid(text);
    expect(scamModel.score).toBe(baseline.score);
    expect(scamModel.model.contribution).toBe(0);
  });

  it("ignores low-confidence model labels", async () => {
    registerTextModel(provider({ label: "scam_like", confidence: 0.3 }));
    const result = await analyzeMessageHybrid(
      "Hello, please look at this message carefully before you do anything else.",
    );
    expect(result.model.status).toBe("applied");
    expect(result.model.contribution).toBe(0);
    expect(result.score).toBe(0);
  });

  it("reports a model error and keeps the rule-based result when the model fails", async () => {
    registerTextModel(provider(null));
    const text = "Please share your UPI PIN to complete verification.";
    const baseline = analyzeMessage(text);
    const result = await analyzeMessageHybrid(text);
    expect(result.model.status).toBe("error");
    expect(result.model.contribution).toBe(0);
    expect(result.score).toBe(baseline.score);
    expect(result.level).toBe(baseline.level);
  });
});
