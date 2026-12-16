import { once } from "node:events";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createApp } from "./index.mjs";

async function startTestServer(options = {}) {
  const instance = createApp({ dbPath: ":memory:", ...options });
  const server = instance.app.listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address();
  const base = `http://127.0.0.1:${address.port}`;
  const close = async () => {
    server.closeAllConnections?.();
    await new Promise((resolve) => server.close(resolve));
    instance.close();
  };
  return { base, close };
}

function validFeedback(overrides = {}) {
  return {
    resultId: "rakshak-1234abcd-5678-90ef",
    inputType: "message",
    inputText: "Dear Customer, Your SBI account will be blocked today. Complete KYC immediately.",
    score: 80,
    level: "high",
    category: "false_positive",
    reason: "This is a genuine message from my bank branch.",
    rules: [
      { ruleId: "fake_kyc_suspension_threat", points: 16 },
      { ruleId: "urgency_kyc_today", points: 12 },
    ],
    combos: [{ comboId: "combo_kyc_urgency_link", points: 10 }],
    model: { status: "not_active", contribution: 0 },
    ...overrides,
  };
}

describe("feedback API and review queue", () => {
  let ctx;
  const originalRateLimit = process.env.RAKSHAK_DISABLE_RATE_LIMIT;

  beforeEach(async () => {
    process.env.RAKSHAK_DISABLE_RATE_LIMIT = "1";
    ctx = await startTestServer({ adminToken: "test-secret" });
  });

  afterEach(async () => {
    await ctx.close();
    if (originalRateLimit === undefined) delete process.env.RAKSHAK_DISABLE_RATE_LIMIT;
    else process.env.RAKSHAK_DISABLE_RATE_LIMIT = originalRateLimit;
  });

  const postFeedback = (body, base = ctx.base) =>
    fetch(`${base}/api/feedback`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });

  it("validates feedback fields and stores a pending case", async () => {
    const bad = await postFeedback({
      resultId: "bad",
      inputType: "video",
      inputText: "x",
      score: 200,
      level: "unknown",
      category: "not_a_category",
    });
    expect(bad.status).toBe(400);
    const badBody = await bad.json();
    expect(badBody.error).toBe("VALIDATION");
    expect(badBody.fields).toMatchObject({
      resultId: "INVALID_RESULT_ID",
      inputType: "INVALID_INPUT_TYPE",
      inputText: "MESSAGE_REQUIRED",
      score: "INVALID_SCORE",
      level: "INVALID_LEVEL",
      category: "INVALID_CATEGORY",
    });

    const created = await postFeedback(validFeedback());
    expect(created.status).toBe(201);
    const createdBody = await created.json();
    expect(createdBody.feedback).toMatchObject({
      resultId: "rakshak-1234abcd-5678-90ef",
      category: "false_positive",
      status: "pending",
    });
    expect(Number.isInteger(createdBody.feedback.id)).toBe(true);

    // Feedback is kept separate from community reports.
    const dashboard = await (await fetch(`${ctx.base}/api/dashboard`)).json();
    expect(dashboard.total).toBe(0);
  });

  it("requires the reviewer access key for admin endpoints", async () => {
    await postFeedback(validFeedback());
    const missing = await fetch(`${ctx.base}/api/admin/feedback`);
    expect(missing.status).toBe(401);
    expect((await missing.json()).error).toBe("UNAUTHORIZED");

    const wrong = await fetch(`${ctx.base}/api/admin/feedback`, {
      headers: { "X-Admin-Token": "wrong-secret" },
    });
    expect(wrong.status).toBe(401);

    const ok = await fetch(`${ctx.base}/api/admin/feedback`, {
      headers: { Authorization: "Bearer test-secret" },
    });
    expect(ok.status).toBe(200);
    const data = await ok.json();
    expect(data.stats.pending).toBe(1);
    expect(data.stats.reviewed).toBe(0);
    expect(data.cases).toHaveLength(1);
    const item = data.cases[0];
    expect(item.inputText).toContain("SBI account will be blocked");
    expect(item.rules).toEqual([
      { ruleId: "fake_kyc_suspension_threat", points: 16 },
      { ruleId: "urgency_kyc_today", points: 12 },
    ]);
    expect(item.score).toBe(80);
    expect(item.level).toBe("high");
    expect(item).not.toHaveProperty("ip");
  });

  it("reports ADMIN_NOT_CONFIGURED when no reviewer key is set", async () => {
    const previous = process.env.RAKSHAK_ADMIN_TOKEN;
    delete process.env.RAKSHAK_ADMIN_TOKEN;
    const local = await startTestServer();
    try {
      const response = await fetch(`${local.base}/api/admin/feedback`, {
        headers: { "X-Admin-Token": "anything" },
      });
      expect(response.status).toBe(503);
      expect((await response.json()).error).toBe("ADMIN_NOT_CONFIGURED");
    } finally {
      await local.close();
      if (previous !== undefined) process.env.RAKSHAK_ADMIN_TOKEN = previous;
    }
  });

  it("lets a reviewer mark a case correct or incorrect and reports confirmed counts and patterns", async () => {
    const first = await (await postFeedback(validFeedback())).json();
    const second = await (
      await postFeedback(
        validFeedback({
          resultId: "rakshak-another-reference-0001",
          inputType: "payment",
          inputText: "UPI ID: ravi@newbank\nAmount: INR 500",
          score: 0,
          level: "low",
          category: "false_negative",
          reason: "This UPI ID asked me for a KYC fee.",
          rules: [{ ruleId: "impersonation_upi_handle", points: 30 }],
          combos: [],
        }),
      )
    ).json();

    const invalidDecision = await fetch(`${ctx.base}/api/admin/feedback/${first.feedback.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", "X-Admin-Token": "test-secret" },
      body: JSON.stringify({ decision: "maybe" }),
    });
    expect(invalidDecision.status).toBe(400);
    expect((await invalidDecision.json()).fields.decision).toBe("INVALID_DECISION");

    const missing = await fetch(`${ctx.base}/api/admin/feedback/99999`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", "X-Admin-Token": "test-secret" },
      body: JSON.stringify({ decision: "correct" }),
    });
    expect(missing.status).toBe(404);

    const markFirst = await fetch(`${ctx.base}/api/admin/feedback/${first.feedback.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", "X-Admin-Token": "test-secret" },
      body: JSON.stringify({
        decision: "incorrect",
        note: "Checked with the bank: the message was not genuine.",
        suggestedAdjustment: "Keep the KYC suspension threat at its current weight.",
      }),
    });
    expect(markFirst.status).toBe(200);
    const updatedFirst = await markFirst.json();
    expect(updatedFirst.case.status).toBe("reviewed");
    expect(updatedFirst.case.decision).toBe("incorrect");
    expect(updatedFirst.case.reviewedAt).toBeTruthy();
    expect(updatedFirst.case.note).toContain("Checked with the bank");

    const markSecond = await fetch(`${ctx.base}/api/admin/feedback/${second.feedback.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", "X-Admin-Token": "test-secret" },
      body: JSON.stringify({ decision: "correct", note: "The low score is correct." }),
    });
    expect(markSecond.status).toBe(200);

    const data = await (
      await fetch(`${ctx.base}/api/admin/feedback`, {
        headers: { "X-Admin-Token": "test-secret" },
      })
    ).json();
    expect(data.stats.pending).toBe(0);
    expect(data.stats.reviewed).toBe(2);
    expect(data.stats.confirmedFalsePositives).toBe(1);
    expect(data.stats.confirmedFalseNegatives).toBe(0);
    expect(data.stats.mostMisclassifiedPatterns).toEqual([
      { ruleId: "fake_kyc_suspension_threat", count: 1 },
      { ruleId: "urgency_kyc_today", count: 1 },
    ]);
  });
});
