import { once } from "node:events";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { aggregateReportPatterns, createApp, istDateString } from "./index.mjs";

async function startTestServer() {
  const instance = createApp({ dbPath: ":memory:" });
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

describe("community intelligence", () => {
  let server;
  beforeEach(async () => {
    process.env.RAKSHAK_DISABLE_RATE_LIMIT = "1";
    server = await startTestServer();
  });
  afterEach(async () => {
    await server.close();
    delete process.env.RAKSHAK_DISABLE_RATE_LIMIT;
  });

  it("returns empty real-data structures when there are no reports", async () => {
    const response = await fetch(`${server.base}/api/intelligence`);
    expect(response.status).toBe(200);
    const data = await response.json();
    expect(data.total).toBe(0);
    expect(data.patterns).toEqual([]);
    expect(data.trends).toEqual([]);
    expect(data.recentHandles).toEqual([]);
    expect(data.daily).toHaveLength(30);
    expect(data.daily.every((day) => day.count === 0)).toBe(true);
  });

  it("builds patterns, trends and recent masked handles from submitted reports", async () => {
    const submit = async (body) => {
      const response = await fetch(`${server.base}/api/reports`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reportDate: istDateString(), ...body }),
      });
      expect(response.status).toBe(201);
    };
    await submit({
      upiId: "fake.support@okaxis",
      phone: "9876543210",
      category: "fake_kyc",
      description: "Caller said KYC pending and asked for OTP to stop account block.",
    });
    await submit({
      upiId: "refund.help@okaxis",
      category: "fake_refund_qr",
      description: "Told me to scan a QR code and enter UPI PIN for a refund.",
    });
    await submit({
      upiId: "electric.bill@okaxis",
      category: "electricity_scam",
      description: "Electricity will be disconnected tonight. Pay immediately by link.",
    });

    const response = await fetch(`${server.base}/api/intelligence`);
    expect(response.status).toBe(200);
    const data = await response.json();
    expect(data.total).toBe(3);
    expect(data.patterns.find((p) => p.key === "kyc")?.count).toBe(1);
    expect(data.patterns.find((p) => p.key === "otp_pin")?.count).toBe(2);
    expect(data.patterns.find((p) => p.key === "refund_qr")?.count).toBe(1);
    const kycTrend = data.trends.find((t) => t.category === "fake_kyc");
    expect(kycTrend).toMatchObject({ thisWeek: 1, lastWeek: 0, delta: 1 });
    expect(data.recentHandles.map((h) => h.kind)).toEqual(expect.arrayContaining(["upi", "phone"]));
    const phone = data.recentHandles.find((h) => h.kind === "phone");
    expect(phone.handle).toBe("+91 98••••••10");
    expect(JSON.stringify(data)).not.toContain("9876543210");
    expect(data.daily.reduce((sum, day) => sum + day.count, 0)).toBe(3);
  });

  it("groups pattern keywords only from actual description text", () => {
    expect(aggregateReportPatterns([])).toEqual([]);
    const result = aggregateReportPatterns([
      "KYC update fraud",
      "KYC pending and OTP asked",
      "Lottery prize winner",
    ]);
    expect(result.find((p) => p.key === "kyc")?.count).toBe(2);
    expect(result.find((p) => p.key === "otp_pin")?.count).toBe(1);
    expect(result.find((p) => p.key === "lottery")?.count).toBe(1);
    expect(result.find((p) => p.key === "job")).toBeUndefined();
  });
});
