import { describe, expect, it } from "vitest";
import {
  analyzeBeforePay,
  analyzeConversation,
  analyzeMessage,
  analyzePaymentIntent,
  conversationLanguages,
  parseConversationText,
  type ConversationMessage,
} from "./index";
import { buildPdfFromJpegPages } from "../lib/pdfReport";

const messages = (lines: string[]): ConversationMessage[] =>
  lines.map((text, index) => ({ id: `m${index + 1}`, text }));

describe("regional language intelligence", () => {
  it("detects Telugu-English code-mixed account block and KYC wording", () => {
    const result = analyzeMessage("Your account block avutundi, KYC update cheyyandi.");
    expect(result.findings.map((f) => f.ruleId)).toEqual(
      expect.arrayContaining(["urgency_account_block", "fake_kyc_request"]),
    );
    expect(result.languageAnalysis?.mixed).toBe(true);
    expect(result.languageAnalysis?.transliterated).toBe(true);
    expect(result.languageAnalysis?.detected.map((hit) => hit.code)).toEqual(
      expect.arrayContaining(["te", "en"]),
    );
    expect(result.languageAnalysis?.phrases.length).toBeGreaterThan(0);
    expect(result.languageAnalysis?.originalPreserved).toBe(true);
  });

  it("detects Hindi-English OTP request wording", () => {
    const result = analyzeMessage("Aapka account block ho jayega, OTP share karo.");
    expect(result.level).toBe("high");
    expect(result.findings.map((f) => f.ruleId)).toContain("credential_otp_request");
    expect(result.languageAnalysis?.detected.map((hit) => hit.code)).toContain("hi");
  });

  it("detects native-script Hindi and Telugu OTP requests", () => {
    const hindi = analyzeMessage("आपका KYC अपडेट नहीं है। आज ही OTP बताएं नहीं तो खाता बंद हो जाएगा।");
    expect(hindi.findings.map((f) => f.ruleId)).toContain("credential_otp_request");
    expect(hindi.languageAnalysis?.phrases.length).toBeGreaterThan(0);

    const telugu = analyzeMessage("మీ ఖాతా బ్లాక్ అవుతుంది. వెంటనే OTP పంపండి.");
    expect(telugu.findings.map((f) => f.ruleId)).toContain("credential_otp_request");
    expect(telugu.languageAnalysis?.detected.map((hit) => hit.code)).toContain("te");
  });

  it("detects Tamil urgency and account block wording", () => {
    const result = analyzeMessage("உங்கள் கணக்கு முடக்கப்படும், உடனே பணம் செலுத்துங்கள்.");
    expect(result.languageAnalysis?.detected.map((hit) => hit.code)).toContain("ta");
    expect(result.findings.map((f) => f.ruleId)).toEqual(
      expect.arrayContaining(["urgency_account_block", "urgency_immediate_payment"]),
    );
  });

  it("supports Marathi, Kannada, Malayalam and Bengali script patterns", () => {
    const marathi = analyzeMessage("तुमचे खाते ब्लॉक होईल, लगेच पैसे पाठवा.");
    expect(marathi.languageAnalysis?.detected.map((hit) => hit.code)).toContain("mr");
    expect(marathi.findings.map((f) => f.ruleId)).toContain("urgency_account_block");

    const kannada = analyzeMessage("ನಿಮ್ಮ ಖಾತೆ ನಿರ್ಬಂಧಿಸಲಾಗುತ್ತದೆ, ತಕ್ಷಣ ಹಣ ಪಾವತಿಸಿ.");
    expect(kannada.languageAnalysis?.detected.map((hit) => hit.code)).toContain("kn");
    expect(kannada.findings.length).toBeGreaterThan(0);

    const malayalam = analyzeMessage("നിങ്ങളുടെ അക്കൗണ്ട് ബ്ലോക്ക് ചെയ്യും, ഉടൻ പണം അടയ്ക്കുക.");
    expect(malayalam.languageAnalysis?.detected.map((hit) => hit.code)).toContain("ml");
    expect(malayalam.findings.length).toBeGreaterThan(0);

    const bengali = analyzeMessage("আপনার অ্যাকাউন্ট ব্লক হবে, এখনই টাকা পাঠান.");
    expect(bengali.languageAnalysis?.detected.map((hit) => hit.code)).toContain("bn");
    expect(bengali.findings.length).toBeGreaterThan(0);
  });

  it("does not flag a safety warning that tells people not to share OTP", () => {
    const result = analyzeMessage("Never share your OTP or UPI PIN with anyone. Bank staff will never ask.");
    expect(result.score).toBe(0);
    expect(result.level).toBe("low");
  });
});

describe("payment intent intelligence", () => {
  const refundQr =
    "upi://pay?pa=merchant@okhdfcbank&pn=Local%20Shop&am=1000&cu=INR&tn=Payment%20for%20order";

  it("detects a receive-money claim paired with a payment QR", () => {
    const result = analyzePaymentIntent({
      message: "Scan this QR to receive your ₹1,000 refund.",
      qrRaw: refundQr,
      claimedPurpose: "Refund of my returned order",
      claimedAmount: "1000",
    });
    expect(result.mismatchDetected).toBe(true);
    expect(result.level).toBe("high");
    expect(result.mismatches.map((m) => m.type)).toEqual(
      expect.arrayContaining(["receive_vs_pay", "refund_claim"]),
    );
    expect(result.decoded.payeeAddress).toBe("merchant@okhdfcbank");
    expect(result.decoded.payeeName).toBe("Local Shop");
    expect(result.decoded.amount).toBe(1000);
    expect(result.decoded.currency).toBe("INR");
    expect(result.unverified.some((n) => n.code === "UNVERIFIED_QR_PAYMENT")).toBe(true);
    expect(result.summaryKey).toBe("intent.summary.receiveMismatch");
  });

  it("detects an amount mismatch and a recipient mismatch", () => {
    const result = analyzePaymentIntent({
      message: "Pay ₹250 to SBI for your KYC update.",
      qrRaw: "upi://pay?pa=merchant@okhdfcbank&pn=Local%20Shop&am=500&cu=INR&tr=TXN123",
      claimedPurpose: "Pay for KYC update",
      claimedAmount: "250",
    });
    expect(result.mismatches.map((m) => m.type)).toEqual(
      expect.arrayContaining(["amount", "recipient"]),
    );
    const amountMismatch = result.mismatches.find((m) => m.type === "amount");
    expect(amountMismatch?.params).toMatchObject({ qrAmount: "₹500", claimedAmount: "₹250" });
    expect(result.decoded.reference).toBe("TXN123");
  });

  it("does not call a normal matching payment QR fraudulent", () => {
    const result = analyzePaymentIntent({
      message: "Please pay ₹250 for the groceries.",
      qrRaw: "upi://pay?pa=shop@okaxis&pn=Corner%20Store&am=250&cu=INR",
      claimedPurpose: "Groceries",
      claimedAmount: "250",
    });
    expect(result.mismatchDetected).toBe(false);
    expect(result.level).toBe("low");
    expect(result.mismatches).toHaveLength(0);
  });

  it("handles non-UPI QR content without claiming fraud", () => {
    const result = analyzePaymentIntent({
      message: "Scan this for details",
      qrRaw: "https://example.com/info",
    });
    expect(result.decoded.isUpi).toBe(false);
    expect(result.mismatchDetected).toBe(false);
    expect(result.mismatches.map((m) => m.type)).toContain("non_upi");
  });
});

describe("scam conversation intelligence", () => {
  it("finds the five-stage progression in the example conversation", () => {
    const result = analyzeConversation(
      messages([
        "Hello, I am calling from SBI customer support.",
        "Your KYC verification is pending.",
        "Your account will be suspended tonight.",
        "Please share your OTP for verification.",
        "Complete the verification through this payment link.",
      ]),
    );
    expect(result.score).toBeGreaterThanOrEqual(76);
    expect(result.level).toBe("high");
    expect(result.detectedStages).toEqual(expect.arrayContaining([1, 2, 3, 4, 5]));
    expect(result.scamType).toBe("otp_pin_theft");
    expect(result.explanationKey).toBe("conversation.explain.credential");
    expect(result.timeline.map((item) => item.index)).toEqual([1, 2, 3, 4, 5]);
    expect(result.stages.every((hit) => hit.evidence.length > 0)).toBe(true);
    expect(result.notDefinitive).toBe(true);
    expect(result.originalPreserved).toBe(true);
  });

  it("keeps an ordinary multi-message conversation at low risk", () => {
    const result = analyzeConversation(
      messages([
        "Hi, are we still meeting for lunch tomorrow at 1 pm?",
        "Yes, I will bring the documents.",
        "Great, see you near the office gate.",
      ]),
    );
    expect(result.score).toBe(0);
    expect(result.level).toBe("low");
    expect(result.stages).toHaveLength(0);
    expect(result.scamType).toBe("normal_or_unclear");
    expect(result.explanationKey).toBe("conversation.explain.low");
  });

  it("parses pasted lines and approximate timestamps in order", () => {
    const parsed = parseConversationText(
      "[10:30] Hello from bank support\n\n10:32 - Your KYC is pending\n10:35 AM: Share OTP now",
    );
    expect(parsed).toHaveLength(3);
    expect(parsed[0]).toMatchObject({ timestamp: "10:30", text: "Hello from bank support" });
    expect(parsed[1]).toMatchObject({ timestamp: "10:32", text: "Your KYC is pending" });
    expect(parsed[2].timestamp).toBe("10:35 AM");
    expect(conversationLanguages(parsed)).toContain("English");
  });

  it("rejects a conversation with fewer than two messages", () => {
    expect(() => analyzeConversation(messages(["Only one message"]))).toThrow("CONVERSATION_TOO_SHORT");
  });
});

describe("before you pay", () => {
  it("detects an upfront payment, government impersonation and inconsistency", () => {
    const result = analyzeBeforePay({
      upiId: "helper@okaxis",
      amount: 500,
      purpose: "Government subsidy registration",
      message: "Pay ₹500 to receive your ₹5,000 government subsidy.",
    });
    expect(result.indicators.map((i) => i.id)).toEqual(
      expect.arrayContaining(["upfront_payment", "govt_impersonation", "inconsistent_claim"]),
    );
    expect(result.score).toBeGreaterThanOrEqual(51);
    expect(result.level).not.toBe("low");
    expect(result.actionKey).toBe("beforePay.action.high");
    expect(result.evidence.length).toBeGreaterThan(0);
  });

  it("does not treat an unfamiliar UPI ID as fraudulent", () => {
    const result = analyzeBeforePay({
      upiId: "ravi@newbank",
      amount: 250,
      purpose: "Pay for groceries",
      message: "Please pay ₹250 for the groceries.",
    });
    expect(result.score).toBe(0);
    expect(result.level).toBe("low");
    expect(result.indicators).toHaveLength(0);
    expect(result.recipient.knownHandle).toBe(false);
    expect(result.recipient.lookalike).toBe(false);
    expect(result.actionKey).toBe("beforePay.action.low");
  });

  it("rejects malformed inputs", () => {
    expect(() =>
      analyzeBeforePay({ upiId: "not-a-upi", amount: 100, purpose: "Test payment" }),
    ).toThrow("INVALID_UPI_ID");
    expect(() =>
      analyzeBeforePay({ upiId: "ravi@newbank", amount: 0, purpose: "Test payment" }),
    ).toThrow("INVALID_AMOUNT");
    expect(() =>
      analyzeBeforePay({ upiId: "ravi@newbank", amount: 100, purpose: "" }),
    ).toThrow("PURPOSE_REQUIRED");
  });
});

describe("PDF report builder", () => {
  it("builds a valid multi-page PDF structure from JPEG pages", () => {
    const fakeJpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xd9]);
    const pdf = buildPdfFromJpegPages([
      { data: fakeJpeg, width: 100, height: 141 },
      { data: fakeJpeg, width: 100, height: 141 },
    ]);
    const text = new TextDecoder("latin1").decode(pdf);
    expect(text.startsWith("%PDF-1.4")).toBe(true);
    expect(text).toContain("/Type /Catalog");
    expect(text).toContain("/Count 2");
    expect(text).toContain("/Filter /DCTDecode");
    expect(text).toContain("startxref");
    expect(text.trimEnd().endsWith("%%EOF")).toBe(true);
  });
});
