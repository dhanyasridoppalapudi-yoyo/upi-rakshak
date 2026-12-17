export const REPORT_CATEGORIES = [
  "fake_kyc",
  "electricity_scam",
  "fake_refund_qr",
  "lottery_prize",
  "job_investment_scam",
  "impersonation",
  "otp_pin_theft",
  "suspicious_link",
  "suspicious_payment_request",
  "other",
] as const;

export type ReportCategory = (typeof REPORT_CATEGORIES)[number];

export interface PublicReport {
  id: number;
  upiId: string | null;
  phone: string | null;
  category: ReportCategory;
  description: string;
  reportDate: string;
  createdAt: string;
}

export interface DashboardData {
  total: number;
  last7Days: number;
  uniqueUpiIds: number;
  uniquePhones: number;
  categories: Array<{ category: ReportCategory; count: number }>;
  topUpiIds: Array<{ upiId: string; count: number; lastReported: string; category: ReportCategory }>;
  topPhones: Array<{ phone: string; count: number; lastReported: string; category: ReportCategory }>;
  activity: Array<{ date: string; count: number }>;
  recent: PublicReport[];
}

export interface ReportInput {
  upiId?: string;
  phone?: string;
  category: ReportCategory | "";
  description: string;
  reportDate: string;
}

export interface ReportResponse {
  ok: true;
  duplicate: boolean;
  report: PublicReport;
}

export class ApiError extends Error {
  code: string;
  fields?: Record<string, string>;
  status?: number;

  constructor(code: string, fields?: Record<string, string>, status?: number) {
    super(code);
    this.name = "ApiError";
    this.code = code;
    this.fields = fields;
    this.status = status;
  }
}

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(url, {
      ...init,
      headers: {
        Accept: "application/json",
        ...(init?.body ? { "Content-Type": "application/json" } : {}),
        ...(init?.headers ?? {}),
      },
      signal: init?.signal ?? AbortSignal.timeout(10000),
    });
  } catch {
    throw new ApiError("NETWORK");
  }

  let payload: unknown = null;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }

  if (!response.ok) {
    const body = (payload ?? {}) as { error?: string; fields?: Record<string, string> };
    throw new ApiError(body.error ?? "SERVER_ERROR", body.fields, response.status);
  }
  if (payload === null) throw new ApiError("SERVER_ERROR", undefined, response.status);
  return payload as T;
}

export async function fetchRecentReports(
  limit = 5,
  signal?: AbortSignal,
): Promise<{ total: number; reports: PublicReport[] }> {
  return request<{ total: number; reports: PublicReport[] }>(
    `/api/reports?limit=${encodeURIComponent(String(limit))}`,
    { signal },
  );
}

export async function fetchDashboard(signal?: AbortSignal): Promise<DashboardData> {
  return request<DashboardData>("/api/dashboard", { signal });
}

export interface CommunityIntelligenceData {
  generatedAt: string;
  total: number;
  patterns: Array<{ key: string; count: number }>;
  trends: Array<{ category: ReportCategory; thisWeek: number; lastWeek: number; delta: number }>;
  recentHandles: Array<{
    kind: "upi" | "phone";
    handle: string;
    count: number;
    lastReported: string;
    category: ReportCategory;
  }>;
  daily: Array<{ date: string; count: number }>;
}

export async function fetchCommunityIntelligence(
  signal?: AbortSignal,
): Promise<CommunityIntelligenceData> {
  return request<CommunityIntelligenceData>("/api/intelligence", { signal });
}

export async function submitReport(input: ReportInput): Promise<ReportResponse> {
  return request<ReportResponse>("/api/reports", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export type FeedbackCategory = "false_positive" | "false_negative";
export type FeedbackLevel = "low" | "caution" | "suspicious" | "high";
export type FeedbackInputType = "message" | "payment" | "image" | "qr";
export type ReviewDecision = "correct" | "incorrect";

export interface FeedbackInput {
  resultId: string;
  inputType: FeedbackInputType;
  inputText: string;
  score: number;
  level: FeedbackLevel;
  category: FeedbackCategory;
  reason?: string;
  rules: Array<{ ruleId: string; points: number }>;
  combos: Array<{ comboId: string; points: number }>;
  model: {
    status: "not_active" | "applied" | "error";
    providerName?: string;
    label?: string;
    confidence?: number;
    contribution: number;
  };
}

export interface FeedbackReceipt {
  id: number;
  resultId: string;
  category: FeedbackCategory;
  status: "pending";
  createdAt: string;
}

export interface FeedbackCase {
  id: number;
  resultId: string;
  inputType: FeedbackInputType;
  inputText: string;
  score: number;
  level: FeedbackLevel;
  category: FeedbackCategory;
  reason: string | null;
  rules: Array<{ ruleId: string; points: number }>;
  combos: Array<{ comboId: string; points: number }>;
  model: {
    status: string;
    providerName?: string;
    label?: string;
    confidence?: number;
    contribution: number;
  } | null;
  createdAt: string;
  status: "pending" | "reviewed";
  decision: ReviewDecision | null;
  note: string | null;
  suggestedAdjustment: string | null;
  reviewedAt: string | null;
}

export interface AdminFeedbackData {
  ok: true;
  stats: {
    total: number;
    pending: number;
    reviewed: number;
    confirmedFalsePositives: number;
    confirmedFalseNegatives: number;
    mostMisclassifiedPatterns: Array<{ ruleId: string; count: number }>;
  };
  cases: FeedbackCase[];
}

export async function submitFeedback(input: FeedbackInput): Promise<{
  ok: true;
  feedback: FeedbackReceipt;
}> {
  return request("/api/feedback", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export async function fetchFeedbackQueue(
  token: string,
  signal?: AbortSignal,
): Promise<AdminFeedbackData> {
  return request<AdminFeedbackData>("/api/admin/feedback?limit=200", {
    headers: { "X-Admin-Token": token },
    signal,
  });
}

export async function reviewFeedback(
  token: string,
  id: number,
  input: { decision: ReviewDecision; note?: string; suggestedAdjustment?: string },
): Promise<{ ok: true; case: FeedbackCase }> {
  return request(`/api/admin/feedback/${id}`, {
    method: "PATCH",
    headers: { "X-Admin-Token": token },
    body: JSON.stringify(input),
  });
}
