import { DatabaseSync } from "node:sqlite";
import { describe, expect, it } from "vitest";
import worker from "./worker.mjs";

/** Minimal D1-like wrapper over node:sqlite so the Worker code can be tested in Node. */
function makeD1() {
  const db = new DatabaseSync(":memory:");
  const prepare = (sql) => {
    const make = (params) => ({
      bind: (...args) => make(args),
      first: async () => db.prepare(sql).get(...params) ?? null,
      all: async () => ({ results: db.prepare(sql).all(...params) }),
      run: async () => {
        const info = db.prepare(sql).run(...params);
        return { meta: { last_row_id: Number(info.lastInsertRowid) } };
      },
    });
    return make([]);
  };
  return {
    prepare,
    batch: async (statements) => {
      for (const statement of statements) await statement.run();
      return [];
    },
    _db: db,
  };
}

describe("Cloudflare Worker adapter - community intelligence", () => {
  it("serves /api/intelligence from D1 with real report data", async () => {
    const DB = makeD1();
    const env = { DB };
    const now = new Date().toISOString();
    const today = now.slice(0, 10);

    const post = (body) =>
      worker.fetch(
        new Request("https://example.test/api/reports", {
          method: "POST",
          headers: { "Content-Type": "application/json", "cf-connecting-ip": "1.1.1.1" },
          body: JSON.stringify({ reportDate: today, ...body }),
        }),
        env,
      );
    const first = await post({
      upiId: "fake.support@okaxis",
      phone: "9876543210",
      category: "fake_kyc",
      description: "KYC pending, asked for OTP and UPI PIN.",
    });
    expect(first.status).toBe(201);
    const second = await post({
      upiId: "refund.help@okaxis",
      category: "fake_refund_qr",
      description: "Refund QR scan request.",
    });
    expect(second.status).toBe(201);

    const response = await worker.fetch(
      new Request("https://example.test/api/intelligence"),
      env,
    );
    expect(response.status).toBe(200);
    const data = await response.json();
    expect(data.total).toBe(2);
    expect(data.patterns.find((p) => p.key === "kyc")?.count).toBe(1);
    expect(data.patterns.find((p) => p.key === "refund_qr")?.count).toBe(1);
    expect(data.trends.find((t) => t.category === "fake_kyc")).toMatchObject({
      thisWeek: 1,
      lastWeek: 0,
      delta: 1,
    });
    expect(data.recentHandles.map((h) => h.kind)).toEqual(expect.arrayContaining(["upi", "phone"]));
    expect(JSON.stringify(data)).not.toContain("9876543210");
    expect(data.daily).toHaveLength(30);
  });
});
