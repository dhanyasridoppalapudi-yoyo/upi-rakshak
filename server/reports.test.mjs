import { once } from "node:events";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  createApp,
  istDateString,
  maskPhone,
  normalisePhone,
  validateReportInput,
} from "./index.mjs";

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

function validReport(overrides = {}) {
  return {
    upiId: "quickcash.help@okaxis",
    phone: "9876543210",
    category: "fake_refund_qr",
    description: "Asked me to approve a collect request to cancel it and enter my UPI PIN.",
    reportDate: istDateString(),
    ...overrides,
  };
}

describe("community report validation and helpers", () => {
  it("normalises Indian phone numbers and masks them for public display", () => {
    expect(normalisePhone("98765 43210")).toBe("+919876543210");
    expect(normalisePhone("+91 98765 43210")).toBe("+919876543210");
    expect(normalisePhone("09876543210")).toBe("+919876543210");
    expect(normalisePhone("12345")).toBeNull();
    expect(normalisePhone("5876543210")).toBeNull();
    expect(maskPhone("+919876543210")).toBe("+91 98••••••10");
    expect(maskPhone("+919876543210")).not.toContain("7654");
  });

  it("rejects bad identifiers, short descriptions and future dates", () => {
    const bad = validateReportInput({
      upiId: "not-a-upi",
      phone: "12345",
      category: "not_a_category",
      description: "short",
      reportDate: "2999-01-01",
    });
    expect(bad.valid).toBe(false);
    expect(bad.fields).toMatchObject({
      upiId: "INVALID_UPI_ID",
      phone: "INVALID_PHONE",
      category: "INVALID_CATEGORY",
      description: "DESCRIPTION_TOO_SHORT",
      reportDate: "FUTURE_DATE",
    });

    const empty = validateReportInput({ category: "fake_kyc", description: "Long enough description", reportDate: istDateString() });
    expect(empty.fields.identifiers).toBe("IDENTIFIER_REQUIRED");
  });
});

describe("community reports API", () => {
  let ctx;
  const originalRateLimit = process.env.RAKSHAK_DISABLE_RATE_LIMIT;

  beforeEach(async () => {
    process.env.RAKSHAK_DISABLE_RATE_LIMIT = "1";
    ctx = await startTestServer();
  });

  afterEach(async () => {
    await ctx.close();
    if (originalRateLimit === undefined) delete process.env.RAKSHAK_DISABLE_RATE_LIMIT;
    else process.env.RAKSHAK_DISABLE_RATE_LIMIT = originalRateLimit;
  });

  const post = (body) =>
    fetch(`${ctx.base}/api/reports`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });

  it("starts empty and reports real zero totals, not seeded numbers", async () => {
    const dashboard = await (await fetch(`${ctx.base}/api/dashboard`)).json();
    expect(dashboard.total).toBe(0);
    expect(dashboard.categories).toEqual([]);
    expect(dashboard.topUpiIds).toEqual([]);
    expect(dashboard.topPhones).toEqual([]);
    expect(dashboard.recent).toEqual([]);
    expect(dashboard.activity).toHaveLength(14);
    expect(dashboard.activity.every((day) => day.count === 0)).toBe(true);
  });

  it("stores valid reports, masks phone numbers and handles duplicates", async () => {
    const first = await post(validReport());
    expect(first.status).toBe(201);
    const created = await first.json();
    expect(created.duplicate).toBe(false);
    expect(created.report.upiId).toBe("quickcash.help@okaxis");
    expect(created.report.phone).toBe("+91 98••••••10");
    expect(JSON.stringify(created)).not.toContain("9876543210");
    expect(created.report).not.toHaveProperty("ip");
    expect(created.report).not.toHaveProperty("reporter");

    const duplicate = await post(validReport({ description: "A second report with the same identifier and category." }));
    expect(duplicate.status).toBe(200);
    const dup = await duplicate.json();
    expect(dup.duplicate).toBe(true);

    const list = await (await fetch(`${ctx.base}/api/reports?limit=5`)).json();
    expect(list.total).toBe(1);
    expect(list.reports).toHaveLength(1);
    expect(JSON.stringify(list)).not.toContain("9876543210");
  });

  it("returns field-level validation errors", async () => {
    const response = await post(validReport({ upiId: "bad id", phone: "123", reportDate: "2999-01-01", description: "no" }));
    expect(response.status).toBe(400);
    const body = await response.json();
    expect(body.error).toBe("VALIDATION");
    expect(body.fields).toMatchObject({
      upiId: "INVALID_UPI_ID",
      phone: "INVALID_PHONE",
      reportDate: "FUTURE_DATE",
      description: "DESCRIPTION_TOO_SHORT",
    });
  });

  it("builds live dashboard totals from submitted reports", async () => {
    await post(validReport());
    await post(validReport({ category: "fake_kyc", phone: "", description: "Asked for KYC update through a link today." }));
    await post(
      validReport({
        upiId: "",
        phone: "9123456780",
        category: "fake_kyc",
        description: "Called as a bank officer and asked for an OTP immediately.",
      }),
    );

    const dashboard = await (await fetch(`${ctx.base}/api/dashboard`)).json();
    expect(dashboard.total).toBe(3);
    expect(dashboard.last7Days).toBe(3);
    expect(dashboard.uniqueUpiIds).toBe(1);
    expect(dashboard.uniquePhones).toBe(2);
    expect(dashboard.categories).toEqual([
      { category: "fake_kyc", count: 2 },
      { category: "fake_refund_qr", count: 1 },
    ]);
    expect(dashboard.topUpiIds[0]).toMatchObject({
      upiId: "quickcash.help@okaxis",
      count: 2,
      category: "fake_kyc",
    });
    expect(dashboard.topPhones).toHaveLength(2);
    expect(JSON.stringify(dashboard)).not.toContain("9123456780");
    expect(JSON.stringify(dashboard)).not.toContain("9876543210");
    expect(dashboard.activity[13].count).toBe(3);
    expect(dashboard.activity[13].date).toBe(istDateString());
    expect(dashboard.recent).toHaveLength(3);
  });

  it("returns JSON errors for unknown API routes and bad JSON", async () => {
    const missing = await fetch(`${ctx.base}/api/unknown`);
    expect(missing.status).toBe(404);
    expect((await missing.json()).error).toBe("NOT_FOUND");

    const badJson = await fetch(`${ctx.base}/api/reports`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "{broken",
    });
    expect(badJson.status).toBe(400);
    expect((await badJson.json()).error).toBe("INVALID_JSON");
  });

  it("sets basic security headers and rate limits bursts", async () => {
    const health = await fetch(`${ctx.base}/api/health`);
    expect(health.headers.get("x-content-type-options")).toBe("nosniff");
    expect(health.headers.get("x-frame-options")).toBe("DENY");
    expect(health.headers.get("content-security-policy")).toContain("default-src 'self'");

    delete process.env.RAKSHAK_DISABLE_RATE_LIMIT;
    let lastStatus = 0;
    for (let i = 0; i < 16; i++) {
      const response = await post(validReport({ reportDate: "not-a-date" }));
      lastStatus = response.status;
    }
    expect(lastStatus).toBe(429);
  });
});
