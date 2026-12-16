import { describe, expect, it } from "vitest";
import {
  EngineInputError,
  analyzeMessage,
  analyzePaymentDetails,
  analyzeQrContent,
  classifyScore,
  extractUrls,
  inspectUpiId,
  resolveThresholds,
} from "./index";

const ruleIds = (result: { findings: { ruleId: string }[] }) =>
  result.findings.map((f) => f.ruleId);
const comboIds = (result: { combos: { comboId: string }[] }) =>
  result.combos.map((c) => c.comboId);

describe("fraud detection engine - message analysis", () => {
  it("1. detects a fake bank KYC message with linked red flags", () => {
    const result = analyzeMessage(
      "Dear Customer, Your SBI account will be blocked today. Complete KYC immediately to avoid suspension. Click here to update: http://sbi-kyc-update.xyz/verify",
    );
    expect(result.level).toBe("high");
    expect(result.score).toBeGreaterThanOrEqual(76);
    expect(result.primaryScamType).toBe("fake_kyc");
    expect(ruleIds(result)).toEqual(
      expect.arrayContaining([
        "fake_kyc_suspension_threat",
        "fake_kyc_request",
        "urgency_kyc_today",
        "kyc_link_request",
        "link_lookalike_domain",
      ]),
    );
    expect(comboIds(result)).toContain("combo_kyc_urgency_link");
    expect(result.findings.every((f) => f.matches.length > 0)).toBe(true);
    expect(result.recommendationKeys).toEqual(
      expect.arrayContaining(["rec.dont_click_link", "rec.verify_official", "rec.never_share"]),
    );
    // Each rule is counted at most once.
    expect(new Set(ruleIds(result)).size).toBe(ruleIds(result).length);
  });

  it("2. detects an electricity disconnection scam", () => {
    const result = analyzeMessage(
      "URGENT: Your electricity will be disconnected tonight. Last warning! Pay ₹1,250 immediately at http://pay-electric-bill.top or call 9876543210.",
    );
    expect(result.level).toBe("high");
    expect(result.primaryScamType).toBe("electricity_scam");
    expect(ruleIds(result)).toEqual(
      expect.arrayContaining([
        "urgency_electricity_disconnect",
        "urgency_last_warning",
        "urgency_immediate_payment",
        "link_suspicious_tld",
      ]),
    );
    expect(comboIds(result)).toContain("combo_utility_payment_pressure");
  });

  it("3. detects a fake refund QR message that asks for a PIN to receive money", () => {
    const result = analyzeMessage(
      "Your refund of ₹4,999 is ready. Scan this QR code and enter your UPI PIN to receive the money.",
    );
    expect(result.level).toBe("high");
    expect(result.primaryScamType).toBe("fake_refund_qr");
    expect(ruleIds(result)).toEqual(
      expect.arrayContaining(["payment_qr_to_receive", "payment_pin_for_receiving"]),
    );
    expect(comboIds(result)).toContain("combo_pin_for_receiving");
    expect(ruleIds(result)).not.toContain("credential_upi_pin_enter");
  });

  it("4. detects a lottery winning scam", () => {
    const result = analyzeMessage(
      "Congratulations! You have won ₹25,00,000 in the KBC Lucky Draw. Pay ₹5,000 processing fee to claim your prize today.",
    );
    expect(result.level).toBe("suspicious");
    expect(result.score).toBeGreaterThanOrEqual(51);
    expect(result.primaryScamType).toBe("lottery_prize");
    expect(ruleIds(result)).toEqual(
      expect.arrayContaining(["lure_prize_winner", "payment_upfront_fee"]),
    );
    expect(comboIds(result)).toContain("combo_prize_fee");
  });

  it("5. detects a suspicious collect request 'cancel' trick", () => {
    const result = analyzeMessage(
      "You have received a collect request of ₹2,000 from QuickCash. Approve the collect request and enter your UPI PIN to cancel it.",
    );
    expect(result.score).toBeGreaterThanOrEqual(51);
    expect(result.primaryScamType).toBe("fake_refund_qr");
    expect(ruleIds(result)).toEqual(
      expect.arrayContaining(["payment_collect_cancel_trick", "credential_upi_pin_enter"]),
    );
    expect(comboIds(result)).toContain("combo_receive_money_trap");
  });

  it("6. detects a request for OTP with an account-block threat", () => {
    const result = analyzeMessage(
      "Dear customer, your SBI account will be blocked today. Share the OTP sent to your mobile now to verify your account.",
    );
    expect(result.level).toBe("high");
    expect(result.primaryScamType).toBe("otp_pin_theft");
    expect(ruleIds(result)).toContain("credential_otp_request");
    expect(comboIds(result)).toContain("combo_credential_with_context");
  });

  it("7. detects a request to share a UPI PIN, but not a neutral instruction to enter it", () => {
    const share = analyzeMessage("Please share your UPI PIN to complete verification.");
    expect(share.level).toBe("suspicious");
    expect(share.primaryScamType).toBe("otp_pin_theft");
    expect(ruleIds(share)).toContain("credential_upi_pin_share");

    const enter = analyzeMessage("Enter your UPI PIN in the app to complete the payment.");
    expect(enter.level).toBe("low");
    expect(ruleIds(enter)).toContain("credential_upi_pin_enter");
    expect(ruleIds(enter)).not.toContain("credential_upi_pin_share");
  });

  it("8. does not flag a normal bank credit notification", () => {
    const result = analyzeMessage(
      "Rs. 500.00 credited to A/c XX1234 on 16-12-2026. Available balance Rs. 5,000.00. - HDFC Bank",
    );
    expect(result.score).toBe(0);
    expect(result.level).toBe("low");
    expect(result.findings).toHaveLength(0);
    expect(result.recommendationKeys).toContain("rec.low_risk");
  });

  it("9. does not flag an ordinary conversation with no payment content", () => {
    const result = analyzeMessage(
      "Hi, are we still meeting for lunch tomorrow at 1 pm? I will bring the documents.",
    );
    expect(result.score).toBe(0);
    expect(result.level).toBe("low");
    expect(result.findings).toHaveLength(0);
  });

  it("10. does not flag a legitimate UPI payment reminder", () => {
    const result = analyzeMessage(
      "Reminder: Your monthly tuition fee of ₹2,500 is due on 20 Dec. Please pay via UPI to tuition@okhdfcbank. Thank you.",
    );
    expect(result.score).toBe(0);
    expect(result.level).toBe("low");
    expect(result.findings).toHaveLength(0);
  });

  it("does not flag a safety warning that tells people not to share OTP or PIN", () => {
    const result = analyzeMessage(
      "Never share your OTP or UPI PIN with anyone. Bank staff will never ask for it.",
    );
    expect(result.level).toBe("low");
    expect(result.score).toBe(0);
    expect(ruleIds(result)).not.toContain("credential_otp_request");
    expect(ruleIds(result)).not.toContain("credential_upi_pin_share");
  });

  it("treats a calm KYC branch reminder as low risk, not as fraud", () => {
    const result = analyzeMessage(
      "Dear Customer, your KYC is pending. Please visit your nearest SBI branch or use the official YONO SBI app to update it.",
    );
    expect(result.level).toBe("low");
    expect(result.score).toBeLessThanOrEqual(25);
    expect(result.primaryScamType).toBe("fake_kyc");
    expect(ruleIds(result)).toContain("fake_kyc_request");
    expect(ruleIds(result)).not.toContain("kyc_link_request");
  });

  it("treats a KYC message with an official bank link more gently than a look-alike link", () => {
    const official = analyzeMessage(
      "Your KYC is pending. Complete KYC today at https://sbi.co.in/kyc or visit your branch.",
    );
    const lookalike = analyzeMessage(
      "Your KYC is pending. Complete KYC today at https://sbi-kyc-help.xyz/update.",
    );
    expect(official.findings.some((f) => f.indicator === "suspicious_link")).toBe(false);
    expect(lookalike.findings.some((f) => f.ruleId === "link_lookalike_domain")).toBe(true);
    expect(lookalike.score).toBeGreaterThan(official.score);
    expect(lookalike.level).not.toBe("low");
  });

  it("detects regional-language KYC scams in Hindi and Telugu", () => {
    const hindi = analyzeMessage(
      "प्रिय ग्राहक, आपका KYC लंबित है। आज ही KYC पूरा करें, वरना आपका खाता बंद हो जाएगा। तुरंत अपडेट करें: http://sbi-kyc-verify.xyz",
    );
    expect(hindi.level).toBe("high");
    expect(hindi.primaryScamType).toBe("fake_kyc");
    expect(ruleIds(hindi)).toEqual(
      expect.arrayContaining([
        "fake_kyc_suspension_threat",
        "urgency_kyc_today",
        "kyc_link_request",
        "link_lookalike_domain",
      ]),
    );

    const telugu = analyzeMessage(
      "ప్రియమైన కస్టమర్, మీ KYC పెండింగ్‌లో ఉంది. ఈరోజే KYC పూర్తి చేయండి, లేకపోతే మీ ఖాతా బ్లాక్ అవుతుంది. వెంటనే ఇక్కడ అప్‌డేట్ చేయండి: http://sbi-kyc-update.xyz",
    );
    expect(telugu.level).toBe("high");
    expect(telugu.primaryScamType).toBe("fake_kyc");
    expect(ruleIds(telugu)).toEqual(
      expect.arrayContaining([
        "fake_kyc_suspension_threat",
        "urgency_kyc_today",
        "kyc_link_request",
        "link_lookalike_domain",
      ]),
    );

    const teluguQr = analyzeMessage(
      "రీఫండ్ కోసం ఈ QR కోడ్‌ను స్కాన్ చేయండి, డబ్బు పొందండి.",
    );
    expect(ruleIds(teluguQr)).toContain("payment_qr_to_receive");
  });

  it("detects link rules without flagging clean links", () => {
    const ip = analyzeMessage("Update KYC immediately at http://192.168.10.5/kyc");
    expect(ruleIds(ip)).toEqual(
      expect.arrayContaining(["link_ip_address", "kyc_link_request", "urgency_kyc_today"]),
    );
    expect(ip.level).not.toBe("low");

    const shortener = analyzeMessage("Your refund is ready, claim here: https://bit.ly/abc123");
    expect(ruleIds(shortener)).toContain("link_shortener");

    const obfuscated = analyzeMessage("Login at https://sbi.co.in@evil.xyz/account");
    expect(ruleIds(obfuscated)).toEqual(
      expect.arrayContaining(["link_obfuscated", "link_suspicious_tld"]),
    );

    const redirect = analyzeMessage("Open https://example.com/go?to=https%3A%2F%2Fevil.example");
    expect(ruleIds(redirect)).toContain("link_redirect");

    const clean = analyzeMessage("Read our menu at https://example.com/menu");
    expect(clean.findings).toHaveLength(0);
  });

  it("reports invalid input instead of guessing", () => {
    expect(() => analyzeMessage("   ")).toThrow(EngineInputError);
  });
});

describe("fraud detection engine - configuration and UPI details", () => {
  it("supports configurable thresholds and rejects invalid ones", () => {
    const result = analyzeMessage("Please share your UPI PIN to complete verification.");
    expect(result.level).toBe("suspicious");
    const gentler = analyzeMessage("Please share your UPI PIN to complete verification.", {
      thresholds: { lowMax: 50, cautionMax: 60, suspiciousMax: 80 },
    });
    expect(gentler.level).toBe("caution");
    expect(gentler.thresholds.lowMax).toBe(50);
    expect(() => resolveThresholds({ lowMax: 50, cautionMax: 40 })).toThrow(RangeError);
    expect(classifyScore(25, resolveThresholds())).toBe("low");
    expect(classifyScore(26, resolveThresholds())).toBe("caution");
    expect(classifyScore(75, resolveThresholds())).toBe("suspicious");
    expect(classifyScore(76, resolveThresholds())).toBe("high");
  });

  it("does not treat an unfamiliar UPI ID as fraudulent", () => {
    const result = analyzePaymentDetails({
      upiId: "ravi.kumar@newbank",
      amount: 500,
    });
    expect(result.score).toBe(0);
    expect(result.level).toBe("low");
    expect(result.findings).toHaveLength(0);
    expect(result.unverified.map((n) => n.code)).toEqual(
      expect.arrayContaining(["UNVERIFIED_UPI_UNKNOWN", "LOW_SCORE_NOT_SAFE"]),
    );
  });

  it("explains that a known handle is not proof of ownership", () => {
    const result = analyzePaymentDetails({
      upiId: "shop@okhdfcbank",
      amount: "1,200",
      note: "Payment for laptop bag",
    });
    expect(result.score).toBe(0);
    expect(result.findings).toHaveLength(0);
    expect(result.unverified.some((n) => n.code === "UNVERIFIED_UPI_KNOWN")).toBe(true);
  });

  it("flags look-alike handles and brand copycats with an unverified warning", () => {
    const lookalike = analyzePaymentDetails({ upiId: "shop@okaxiss", amount: 500 });
    expect(lookalike.level).toBe("caution");
    expect(ruleIds(lookalike)).toContain("impersonation_upi_handle");
    expect(lookalike.unverified.some((n) => n.code === "UNVERIFIED_UPI_LOOKALIKE")).toBe(true);

    const copycat = analyzePaymentDetails({
      upiId: "paytm.support@oksbi",
      amount: 499,
      note: "KYC fee",
    });
    expect(ruleIds(copycat)).toContain("impersonation_upi_handle");
    expect(inspectUpiId("paytm.support@oksbi").brandCopycat).toBe("paytm");
  });

  it("rejects malformed UPI IDs and amounts", () => {
    expect(() => analyzePaymentDetails({ upiId: "not-an-id", amount: 10 })).toThrow(
      EngineInputError,
    );
    expect(() => analyzePaymentDetails({ upiId: "ravi@ybl", amount: "-5" })).toThrow(
      EngineInputError,
    );
  });

  it("combines the payment note with the UPI ID check", () => {
    const result = analyzePaymentDetails({
      upiId: "helpdesk@okaxis",
      amount: 999,
      note: "Approve the payment request and share the OTP you received to get this refund.",
    });
    expect(result.level).toBe("high");
    expect(ruleIds(result)).toEqual(
      expect.arrayContaining(["credential_otp_request", "payment_collect_refund"]),
    );
  });
});

describe("QR content analysis", () => {
  const payQr =
    "upi://pay?pa=merchant@okhdfcbank&pn=Local%20Shop&am=250&cu=INR&tn=Lunch";

  it("warns when the claim is to receive money but the QR starts a payment", () => {
    const result = analyzeQrContent(payQr, {
      claim: { intent: "receive", text: "Scan this QR to receive ₹500" },
    });
    expect(result.level).toBe("high");
    expect(result.score).toBeGreaterThanOrEqual(76);
    expect(ruleIds(result)).toContain("qr_receive_claim_mismatch");
    expect(result.qr?.isUpiPayment).toBe(true);
    expect(result.qr?.kind).toBe("upi_pay");
    expect(result.qr?.upiId).toBe("merchant@okhdfcbank");
    expect(result.qr?.payeeName).toBe("Local Shop");
    expect(result.qr?.amount).toBe(250);
    expect(result.qr?.claimAmount).toBe(500);
    expect(result.qr?.summaryCode).toBe("receive_mismatch");
    expect(result.recommendationKeys).toContain("rec.no_qr_or_collect");
    expect(result.primaryScamType).toBe("fake_refund_qr");
  });

  it("does not call a normal payment QR malicious", () => {
    const result = analyzeQrContent(payQr, {
      claim: { intent: "pay", text: "Pay ₹250 for lunch" },
    });
    expect(result.score).toBe(0);
    expect(result.level).toBe("low");
    expect(result.findings).toHaveLength(0);
    expect(result.qr?.summaryCode).toBe("payment_confirmed");
    expect(result.unverified.map((n) => n.code)).toEqual(
      expect.arrayContaining(["UNVERIFIED_QR_PAYMENT", "LOW_SCORE_NOT_SAFE", "UNVERIFIED_UPI_KNOWN"]),
    );
  });

  it("flags an amount that differs from what the user expected", () => {
    const result = analyzeQrContent(payQr, {
      claim: { intent: "pay", text: "Pay ₹100 for lunch" },
    });
    expect(result.level).toBe("caution");
    expect(result.qr?.amountMismatch).toBe(true);
    expect(result.qr?.summaryCode).toBe("amount_mismatch");
    expect(ruleIds(result)).toContain("qr_amount_mismatch");
  });

  it("keeps an unknown but valid handle as unverified, with no fraud points", () => {
    const result = analyzeQrContent("upi://pay?pa=ravi@newbank&pn=Ravi", {
      claim: { intent: "unsure" },
    });
    expect(result.score).toBe(0);
    expect(result.level).toBe("low");
    expect(result.qr?.handleStatus).toBe("unknown");
    expect(result.unverified.some((n) => n.code === "UNVERIFIED_UPI_UNKNOWN")).toBe(true);
  });

  it("flags a look-alike handle in a QR and keeps it as unverified", () => {
    const result = analyzeQrContent("upi://pay?pa=shop@okaxiss&pn=Shop&am=100", {
      claim: { intent: "pay", text: "Pay ₹100" },
    });
    expect(result.level).toBe("caution");
    expect(ruleIds(result)).toContain("impersonation_upi_handle");
    expect(ruleIds(result)).not.toContain("qr_missing_payee");
    expect(result.unverified.some((n) => n.code === "UNVERIFIED_UPI_LOOKALIKE")).toBe(true);
  });

  it("handles non-UPI QR content and malformed UPI QRs", () => {
    const website = analyzeQrContent("https://example.com/offers");
    expect(website.qr?.isUpiPayment).toBe(false);
    expect(website.qr?.kind).toBe("url");
    expect(website.qr?.summaryCode).toBe("not_upi");
    expect(website.unverified.some((n) => n.code === "UNVERIFIED_QR_NON_UPI")).toBe(true);

    const missingPayee = analyzeQrContent("upi://pay?pn=Unknown&am=500", {
      claim: { intent: "pay", text: "Pay ₹500" },
    });
    expect(ruleIds(missingPayee)).toContain("qr_missing_payee");
    expect(missingPayee.qr?.handleStatus).toBe("none");

    const mandate = analyzeQrContent("upi://mandate?pa=shop@ybl&am=499", {
      claim: { intent: "pay" },
    });
    expect(ruleIds(mandate)).toContain("qr_autopay_mandate");
  });

  it("extracts links correctly from plain text", () => {
    const urls = extractUrls("Pay at sbi-kyc-update.xyz/verify or email me at user@gmail.com");
    expect(urls).toHaveLength(1);
    expect(urls[0].lookalikeBrand).toBe("sbi");
    expect(urls[0].hostname).toBe("sbi-kyc-update.xyz");
  });
});
