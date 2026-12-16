import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const EXT_DIR = path.join(ROOT, "extension");

function loadBundle() {
  const code = fs.readFileSync(path.join(EXT_DIR, "rakshak-engine.js"), "utf8");
  return new Function(`${code}; return RakshakEngine;`)();
}

describe("browser extension", () => {
  it("ships a Manifest V3 extension with minimal permissions and no host access", () => {
    const manifest = JSON.parse(fs.readFileSync(path.join(EXT_DIR, "manifest.json"), "utf8"));
    expect(manifest.manifest_version).toBe(3);
    expect(manifest.permissions.slice().sort()).toEqual(
      ["activeTab", "contextMenus", "scripting", "storage"].sort(),
    );
    expect(manifest.host_permissions).toBeUndefined();
    expect(manifest.background?.service_worker).toBe("background.js");
    expect(manifest.action?.default_popup).toBe("popup.html");

    const background = fs.readFileSync(path.join(EXT_DIR, "background.js"), "utf8");
    expect(background).toContain("Check with UPI Rakshak");
    expect(background).toContain('contexts: ["selection"]');
    expect(background).toContain("importScripts(\"rakshak-engine.js\")");
    expect(background).not.toMatch(/\bfetch\s*\(/);
    expect(background).not.toMatch(/XMLHttpRequest/);
  });

  it("ships a content panel that inserts text safely and has an open-full-analysis button", () => {
    const content = fs.readFileSync(path.join(EXT_DIR, "content.js"), "utf8");
    expect(content).toContain("attachShadow");
    expect(content).toContain("Open full analysis");
    expect(content).toContain("RAKSHAK_OPEN_FULL");
    expect(content).not.toMatch(/innerHTML\s*=/);
  });

  it("bundled engine reuses the shared rules for text analysis", () => {
    const engine = loadBundle();
    const fakeKyc = engine.analyzeMessage(
      "Dear Customer, Your SBI account will be blocked today. Complete KYC immediately to avoid suspension. Click here to update: http://sbi-kyc-update.xyz/verify",
    );
    expect(fakeKyc.level).toBe("high");
    expect(fakeKyc.score).toBeGreaterThanOrEqual(76);
    expect(fakeKyc.findings.map((f) => f.ruleId)).toEqual(
      expect.arrayContaining(["fake_kyc_suspension_threat", "kyc_link_request"]),
    );
    expect(fakeKyc.recommendationKeys.length).toBeGreaterThan(0);
    expect(engine.label("level.high")).toBe("High risk");

    const safe = engine.analyzeMessage(
      "Rs. 500.00 credited to A/c XX1234 on 16-12-2026. Available balance Rs. 5,000.00. - HDFC Bank",
    );
    expect(safe.level).toBe("low");
    expect(safe.score).toBe(0);
    expect(engine.label("level.low")).toBe("Low risk");
  });
});
