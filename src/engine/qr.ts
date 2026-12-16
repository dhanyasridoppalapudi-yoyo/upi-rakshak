import { buildResult, collectTextFindings, computeCombos } from "./engine";
import type { AnalysisOptions, AnalysisResult, Finding, QrClaimIntent, QrDetails, QrKind, UnverifiedNote } from "./types";
import { extractUrls } from "./urls";
import { hasUpiHandleWarning, inspectUpiId, isValidUpiId, normaliseUpiId } from "./upi";

export interface QrClaimInput {
  intent?: QrClaimIntent;
  text?: string;
  amount?: string | number;
}

export interface QrAnalysisOptions extends AnalysisOptions {
  claim?: QrClaimInput;
}

interface ParsedUpiQr {
  kind: QrKind;
  upiId?: string;
  payeeName?: string;
  amount?: number;
  currency?: string;
  note?: string;
}

function parseUpiQr(raw: string): ParsedUpiQr | null {
  const match = /^upi:\/\/([a-z]+)/i.exec(raw);
  if (!match) return null;
  const action = match[1].toLowerCase();
  const kind: QrKind =
    action === "pay" ? "upi_pay" : action === "mandate" ? "upi_mandate" : "upi_other";

  const queryIndex = raw.indexOf("?");
  const query = queryIndex >= 0 ? raw.slice(queryIndex + 1).split("#")[0] : "";
  let params: URLSearchParams;
  try {
    params = new URLSearchParams(query);
  } catch {
    params = new URLSearchParams();
  }

  const pa = params.get("pa")?.trim();
  const pn = params.get("pn")?.trim();
  const amRaw = params.get("am")?.trim();
  const cu = params.get("cu")?.trim();
  const tn = params.get("tn")?.trim();

  let amount: number | undefined;
  if (amRaw) {
    const parsed = Number(amRaw);
    if (Number.isFinite(parsed) && parsed > 0 && parsed <= 1_000_000_000) amount = parsed;
  }

  return {
    kind,
    upiId: pa ? normaliseUpiId(pa) : undefined,
    payeeName: pn ? pn.slice(0, 120) : undefined,
    amount,
    currency: cu ? cu.slice(0, 8).toUpperCase() : undefined,
    note: tn ? tn.slice(0, 300) : undefined,
  };
}

function claimAmountFrom(claim: QrClaimInput | undefined): number | undefined {
  if (!claim) return undefined;
  if (typeof claim.amount === "number" && Number.isFinite(claim.amount) && claim.amount > 0) {
    return claim.amount;
  }
  if (typeof claim.amount === "string" && claim.amount.trim()) {
    const cleaned = claim.amount.replace(/[₹,\s]/g, "").replace(/^rs\.?/i, "");
    const value = Number(cleaned);
    if (Number.isFinite(value) && value > 0) return value;
  }
  const text = claim.text ?? "";
  const patterns = [
    /(?:₹|rs\.?|inr)\s*([\d,]+(?:\.\d{1,2})?)/i,
    /([\d,]+(?:\.\d{1,2})?)\s*(?:rupees|rs\.?|inr|₹)/i,
  ];
  for (const pattern of patterns) {
    const match = pattern.exec(text);
    if (!match) continue;
    const value = Number(match[1].replace(/,/g, ""));
    if (Number.isFinite(value) && value > 0) return value;
  }
  return undefined;
}

function makeQrFinding(
  ruleId: string,
  indicator: Finding["indicator"],
  scamType: Finding["scamType"],
  points: number,
  matches: string[] = [],
): Finding {
  return { ruleId, indicator, scamType, points, matches };
}

/**
 * Decodes the content of a QR code that was already read from an image.
 * It analyses the instruction and the user's claim. It cannot verify the payee.
 */
export function analyzeQrContent(rawInput: string, options: QrAnalysisOptions = {}): AnalysisResult {
  const raw = rawInput.trim();
  const claimIntent: QrClaimIntent =
    options.claim?.intent === "receive" || options.claim?.intent === "pay"
      ? options.claim.intent
      : "unsure";
  const claimText = options.claim?.text?.trim().slice(0, 500) || undefined;
  const claimAmount = claimAmountFrom(options.claim);
  const extraUnverified: UnverifiedNote[] = [];

  const parsed = parseUpiQr(raw);
  if (!parsed) {
    const urls = extractUrls(raw);
    const findings = collectTextFindings(raw);
    const combos = computeCombos(findings);
    extraUnverified.push({ code: "UNVERIFIED_QR_NON_UPI" });
    const details: QrDetails = {
      raw: raw.slice(0, 1000),
      kind: urls.length > 0 ? "url" : "text",
      isUpiPayment: false,
      handleStatus: "none",
      claim: { intent: claimIntent, text: claimText, amount: claimAmount },
      claimAmount,
      amountMismatch: false,
      summaryCode: "not_upi",
    };
    return buildResult(
      {
        inputType: options.inputType ?? "qr",
        findings,
        combos,
        extraUnverified,
        qr: details,
        inputText: raw,
      },
      options,
    );
  }

  const findings: Finding[] = [];
  const upiId = parsed.upiId;
  const info = upiId ? inspectUpiId(upiId) : null;

  if (parsed.kind === "upi_mandate" || parsed.kind === "upi_other") {
    findings.push(
      makeQrFinding(
        "qr_autopay_mandate",
        "payment_fraud",
        "suspicious_payment_request",
        20,
      ),
    );
  }

  if (!info || !info.valid) {
    findings.push(
      makeQrFinding(
        "qr_missing_payee",
        "payment_fraud",
        "suspicious_payment_request",
        14,
        upiId ? [upiId] : [],
      ),
    );
  } else if (hasUpiHandleWarning(info)) {
    findings.push(
      makeQrFinding("impersonation_upi_handle", "impersonation", "impersonation", 30, [info.normalized]),
    );
  }

  if (claimIntent === "receive") {
    findings.push(
      makeQrFinding(
        "qr_receive_claim_mismatch",
        "payment_fraud",
        "fake_refund_qr",
        80,
        claimText ? [claimText] : [],
      ),
    );
  }

  const amountMismatch =
    claimIntent === "pay" &&
    claimAmount !== undefined &&
    parsed.amount !== undefined &&
    Math.abs(claimAmount - parsed.amount) > 0.009;
  if (amountMismatch) {
    findings.push(
      makeQrFinding("qr_amount_mismatch", "payment_fraud", "suspicious_payment_request", 30),
    );
  }

  const mergedFindings = parsed.note ? collectTextFindings(parsed.note, findings) : findings;
  const combos = computeCombos(mergedFindings);

  const handleStatus: QrDetails["handleStatus"] = !info
    ? "none"
    : !info.valid
      ? "invalid"
      : info.knownHandle
        ? "known"
        : "unknown";

  const summaryCode: QrDetails["summaryCode"] =
    claimIntent === "receive"
      ? "receive_mismatch"
      : claimIntent === "pay"
        ? amountMismatch
          ? "amount_mismatch"
          : "payment_confirmed"
        : "unsure";

  const details: QrDetails = {
    raw: raw.slice(0, 1000),
    kind: parsed.kind,
    isUpiPayment: true,
    payeeName: parsed.payeeName,
    upiId: parsed.upiId,
    amount: parsed.amount,
    currency: parsed.currency,
    note: parsed.note,
    handleStatus,
    provider: info?.provider,
    claim: { intent: claimIntent, text: claimText, amount: claimAmount },
    claimAmount,
    amountMismatch,
    summaryCode,
  };

  extraUnverified.push({ code: "UNVERIFIED_QR_PAYMENT" });
  if (claimIntent === "receive") {
    extraUnverified.push({ code: "UNVERIFIED_QR_CLAIM_MISMATCH" });
  }
  if (info && info.valid) {
    if (hasUpiHandleWarning(info)) {
      extraUnverified.push({
        code: "UNVERIFIED_UPI_LOOKALIKE",
        params: {
          id: info.normalized,
          handle: info.handle,
          closest: info.closestHandle ?? info.brandCopycat ?? info.handle,
        },
      });
    } else if (info.knownHandle) {
      extraUnverified.push({
        code: "UNVERIFIED_UPI_KNOWN",
        params: { id: info.normalized, handle: info.handle, provider: info.provider ?? info.handle },
      });
    } else {
      extraUnverified.push({
        code: "UNVERIFIED_UPI_UNKNOWN",
        params: { id: info.normalized, handle: info.handle },
      });
    }
  }

  return buildResult(
    {
      inputType: options.inputType ?? "qr",
      findings: mergedFindings,
      combos,
      extraUnverified,
      qr: details,
      inputText: raw,
    },
    options,
  );
}

export function isUpiPaymentUri(raw: string): boolean {
  const trimmed = raw.trim();
  if (!/^upi:\/\//i.test(trimmed)) return false;
  const query = trimmed.split("?")[1] ?? "";
  const params = new URLSearchParams(query);
  const pa = params.get("pa")?.trim() ?? "";
  return isValidUpiId(pa);
}
