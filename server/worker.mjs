// Cloudflare Worker adapter for UPI Rakshak.
// Runs the same API and validation rules as server/index.mjs, using D1 instead
// of node:sqlite, and serves the built frontend from the ASSETS binding.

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
];

const UPI_RE = /^[a-z0-9][a-z0-9._-]{1,99}@[a-z][a-z0-9]{1,31}$/i;
const PHONE_RE = /^\+91[6-9]\d{9}$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const DUPLICATE_WINDOW_MS = 24 * 60 * 60 * 1000;
const RATE_LIMIT_WINDOW_MS = 10 * 60 * 1000;
const RATE_LIMIT_MAX = 15;

// Keyword groups used to count repeated scam-message patterns in real reports.
const REPORT_PATTERNS = [
  { key: "kyc", re: /kyc|केवाईसी|కేవైసీ|கேஒய்சி|ಕೆವೈಸಿ/i },
  { key: "otp_pin", re: /otp|upi\s*pin|m-?pin|पिन|పిన్|ஓடிபి/i },
  { key: "refund_qr", re: /refund|qr|cashback|रिफंड|రీఫండ్|ரீஃபண்ட்|ರಿಫಂಡ್/i },
  { key: "electricity", re: /electricity|power\s*(?:cut|bill)|disconnect|बिजली|విద్యుత్|కరెంట్|மின்சாரம்/i },
  { key: "lottery", re: /lottery|prize|won|winner|लॉटरी|इनाम|లాటరీ|బహుమతి|பரிசு/i },
  { key: "job", re: /job|investment|work from home|returns|task|नौकरी|ఉద్యోగం|పెట్టుబడి/i },
  { key: "link", re: /https?:|www\.|\.xyz|\.top|\.club|link|लिंक|లింక్/i },
  { key: "fake_support", re: /bank|support|customer\s*care|sbi|hdfc|icici|बैंक|బ్యాంక్|வங்கி/i },
  { key: "payment_request", re: /pay|payment|send\s*money|transfer|collect|भुगतान|चुकाएं|చెల్లించండి/i },
];

export const FEEDBACK_CATEGORIES = ["false_positive", "false_negative"];
export const REVIEW_DECISIONS = ["correct", "incorrect"];
export const FEEDBACK_LEVELS = ["low", "caution", "suspicious", "high"];
export const FEEDBACK_INPUT_TYPES = ["message", "payment", "image", "qr"];

export function istDateString(date = new Date()) {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const get = (type) => parts.find((p) => p.type === type)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")}`;
}

function shiftDate(dateString, days) {
  const date = new Date(`${dateString}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

export function normaliseUpiId(raw) {
  return String(raw ?? "").trim().toLowerCase();
}

export function isValidUpiId(raw) {
  return UPI_RE.test(normaliseUpiId(raw));
}

export function normalisePhone(raw) {
  const digits = String(raw ?? "").replace(/\D/g, "");
  if (digits.length === 10 && /^[6-9]\d{9}$/.test(digits)) return `+91${digits}`;
  if (digits.length === 11 && digits.startsWith("0") && /^[6-9]\d{9}$/.test(digits.slice(1))) {
    return `+91${digits.slice(1)}`;
  }
  if (digits.length === 12 && digits.startsWith("91") && /^[6-9]\d{9}$/.test(digits.slice(2))) {
    return `+${digits}`;
  }
  return null;
}

export function maskPhone(normalised) {
  if (!normalised || !PHONE_RE.test(normalised)) return null;
  const national = normalised.slice(3);
  return `+91 ${national.slice(0, 2)}••••••${national.slice(-2)}`;
}

function isValidDateString(value) {
  if (!DATE_RE.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

function publicReport(row) {
  return {
    id: row.id,
    upiId: row.upi_id ?? null,
    phone: row.phone ? maskPhone(row.phone) : null,
    category: row.category,
    description: row.description,
    reportDate: row.report_date,
    createdAt: row.created_at,
  };
}

export function validateFeedbackInput(body) {
  const input = body && typeof body === "object" ? body : {};
  const fields = {};
  const resultId = typeof input.resultId === "string" ? input.resultId.trim() : "";
  if (!/^rakshak-[A-Za-z0-9-]{4,90}$/.test(resultId)) fields.resultId = "INVALID_RESULT_ID";
  const inputType = FEEDBACK_INPUT_TYPES.includes(input.inputType) ? input.inputType : null;
  if (!inputType) fields.inputType = "INVALID_INPUT_TYPE";
  const inputText = typeof input.inputText === "string" ? input.inputText.trim() : "";
  if (inputText.length < 3) fields.inputText = "MESSAGE_REQUIRED";
  else if (inputText.length > 5000) fields.inputText = "MESSAGE_TOO_LONG";
  const score = Number(input.score);
  if (!Number.isInteger(score) || score < 0 || score > 100) fields.score = "INVALID_SCORE";
  const level = FEEDBACK_LEVELS.includes(input.level) ? input.level : null;
  if (!level) fields.level = "INVALID_LEVEL";
  const category = FEEDBACK_CATEGORIES.includes(input.category) ? input.category : null;
  if (!category) fields.category = "INVALID_CATEGORY";
  const reason = typeof input.reason === "string" ? input.reason.trim() : "";
  if (reason.length > 500) fields.reason = "REASON_TOO_LONG";

  const rules = [];
  if (Array.isArray(input.rules)) {
    for (const item of input.rules.slice(0, 50)) {
      if (!item || typeof item.ruleId !== "string" || !/^[a-z0-9_]{2,60}$/.test(item.ruleId)) continue;
      const points = Number(item.points);
      rules.push({
        ruleId: item.ruleId,
        points: Number.isFinite(points) ? Math.max(0, Math.min(200, Math.round(points))) : 0,
      });
    }
  }
  const combos = [];
  if (Array.isArray(input.combos)) {
    for (const item of input.combos.slice(0, 20)) {
      if (!item || typeof item.comboId !== "string" || !/^[a-z0-9_]{2,60}$/.test(item.comboId)) continue;
      const points = Number(item.points);
      combos.push({
        comboId: item.comboId,
        points: Number.isFinite(points) ? Math.max(0, Math.min(200, Math.round(points))) : 0,
      });
    }
  }

  let model = null;
  if (input.model && typeof input.model === "object") {
    const status = ["not_active", "applied", "error"].includes(input.model.status)
      ? input.model.status
      : "not_active";
    const confidence = Number(input.model.confidence);
    const contribution = Number(input.model.contribution);
    model = {
      status,
      providerName:
        typeof input.model.providerName === "string" ? input.model.providerName.slice(0, 80) : undefined,
      label: typeof input.model.label === "string" ? input.model.label.slice(0, 60) : undefined,
      confidence:
        Number.isFinite(confidence) && confidence >= 0 && confidence <= 1 ? confidence : undefined,
      contribution: Number.isFinite(contribution)
        ? Math.max(0, Math.min(100, Math.round(contribution)))
        : 0,
    };
  }

  return {
    valid: Object.keys(fields).length === 0,
    fields,
    data: {
      resultId,
      inputType,
      inputText,
      score: Number.isInteger(score) ? score : null,
      level,
      category,
      reason: reason || null,
      rules,
      combos,
      model,
    },
  };
}

export function validateReviewInput(body) {
  const input = body && typeof body === "object" ? body : {};
  const fields = {};
  const decision = REVIEW_DECISIONS.includes(input.decision) ? input.decision : null;
  if (!decision) fields.decision = "INVALID_DECISION";
  const note = typeof input.note === "string" ? input.note.trim() : "";
  if (note.length > 500) fields.note = "NOTE_TOO_LONG";
  const suggestedAdjustment =
    typeof input.suggestedAdjustment === "string" ? input.suggestedAdjustment.trim() : "";
  if (suggestedAdjustment.length > 500) fields.suggestedAdjustment = "ADJUSTMENT_TOO_LONG";
  return {
    valid: Object.keys(fields).length === 0,
    fields,
    data: {
      decision,
      note: note || null,
      suggestedAdjustment: suggestedAdjustment || null,
    },
  };
}

function safeJsonParse(value, fallback) {
  try {
    const parsed = JSON.parse(value);
    return parsed ?? fallback;
  } catch {
    return fallback;
  }
}

function publicFeedbackReceipt(row) {
  return {
    id: row.id,
    resultId: row.result_id,
    category: row.category,
    status: row.status,
    createdAt: row.created_at,
  };
}

function adminFeedbackCase(row) {
  return {
    id: row.id,
    resultId: row.result_id,
    inputType: row.input_type,
    inputText: row.input_text,
    score: row.score,
    level: row.level,
    category: row.category,
    reason: row.reason,
    rules: safeJsonParse(row.rules_json, []),
    combos: safeJsonParse(row.combos_json, []),
    model: row.model_json ? safeJsonParse(row.model_json, null) : null,
    createdAt: row.created_at,
    status: row.status,
    decision: row.review_decision,
    note: row.review_note,
    suggestedAdjustment: row.suggested_adjustment,
    reviewedAt: row.reviewed_at,
  };
}

export function validateReportInput(body) {
  const input = body && typeof body === "object" ? body : {};
  const fields = {};
  const upiRaw = typeof input.upiId === "string" ? input.upiId.trim() : "";
  const phoneRaw = typeof input.phone === "string" ? input.phone.trim() : "";
  const description = typeof input.description === "string" ? input.description.trim() : "";
  const category = typeof input.category === "string" ? input.category.trim() : "";
  const reportDate = typeof input.reportDate === "string" ? input.reportDate.trim() : "";

  let upiId = null;
  if (upiRaw) {
    if (isValidUpiId(upiRaw)) upiId = normaliseUpiId(upiRaw);
    else fields.upiId = "INVALID_UPI_ID";
  }
  let phone = null;
  if (phoneRaw) {
    phone = normalisePhone(phoneRaw);
    if (!phone) fields.phone = "INVALID_PHONE";
  }
  if (!upiRaw && !phoneRaw) fields.identifiers = "IDENTIFIER_REQUIRED";
  if (!REPORT_CATEGORIES.includes(category)) fields.category = "INVALID_CATEGORY";
  if (description.length < 10) fields.description = "DESCRIPTION_TOO_SHORT";
  else if (description.length > 500) fields.description = "DESCRIPTION_TOO_LONG";

  const today = istDateString();
  if (!reportDate || !isValidDateString(reportDate)) fields.reportDate = "INVALID_DATE";
  else if (reportDate > today) fields.reportDate = "FUTURE_DATE";
  else if (reportDate < "2020-01-01") fields.reportDate = "DATE_TOO_OLD";

  return {
    valid: Object.keys(fields).length === 0,
    fields,
    data: { upiId, phone, category, description, reportDate },
  };
}

const SCHEMA_STATEMENTS = [
  `CREATE TABLE IF NOT EXISTS reports (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    upi_id TEXT,
    phone TEXT,
    category TEXT NOT NULL,
    description TEXT NOT NULL,
    report_date TEXT NOT NULL,
    created_at TEXT NOT NULL,
    dedupe_key TEXT NOT NULL
  )`,
  "CREATE INDEX IF NOT EXISTS idx_reports_created ON reports(created_at DESC)",
  "CREATE INDEX IF NOT EXISTS idx_reports_upi ON reports(upi_id)",
  "CREATE INDEX IF NOT EXISTS idx_reports_phone ON reports(phone)",
  "CREATE INDEX IF NOT EXISTS idx_reports_category ON reports(category)",
  "CREATE INDEX IF NOT EXISTS idx_reports_dedupe ON reports(dedupe_key)",
  `CREATE TABLE IF NOT EXISTS feedback (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    result_id TEXT NOT NULL,
    input_type TEXT NOT NULL,
    input_text TEXT NOT NULL,
    score INTEGER NOT NULL,
    level TEXT NOT NULL,
    category TEXT NOT NULL,
    reason TEXT,
    rules_json TEXT NOT NULL,
    combos_json TEXT NOT NULL,
    model_json TEXT,
    created_at TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending',
    review_decision TEXT,
    review_note TEXT,
    suggested_adjustment TEXT,
    reviewed_at TEXT
  )`,
  "CREATE INDEX IF NOT EXISTS idx_feedback_created ON feedback(created_at DESC)",
  "CREATE INDEX IF NOT EXISTS idx_feedback_status ON feedback(status)",
  "CREATE INDEX IF NOT EXISTS idx_feedback_category ON feedback(category)",
];

const CSP = [
  "default-src 'self'",
  "script-src 'self' 'wasm-unsafe-eval' blob: https://cdn.jsdelivr.net https://static.cloudflareinsights.com",
  "worker-src 'self' blob:",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  "connect-src 'self' blob: data: https://cdn.jsdelivr.net https://tessdata.projectnaptha.com https://unpkg.com",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
].join("; ");

function securityHeaders(target) {
  target.set("X-Content-Type-Options", "nosniff");
  target.set("X-Frame-Options", "DENY");
  target.set("Referrer-Policy", "no-referrer");
  target.set("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
  target.set("Content-Security-Policy", CSP);
}

function json(data, status = 200) {
  const headers = new Headers({ "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" });
  securityHeaders(headers);
  return new Response(JSON.stringify(data), { status, headers });
}

let schemaPromise = null;
function ensureSchema(env) {
  if (!schemaPromise) {
    schemaPromise = env.DB.batch(SCHEMA_STATEMENTS.map((sql) => env.DB.prepare(sql))).catch((err) => {
      schemaPromise = null;
      throw err;
    });
  }
  return schemaPromise;
}

// In-memory rate limit. IP addresses are never written to the database.
const rateBuckets = new Map();
function isRateLimited(request) {
  const key = request.headers.get("cf-connecting-ip") ?? "unknown";
  const now = Date.now();
  const recent = (rateBuckets.get(key) ?? []).filter((t) => now - t < RATE_LIMIT_WINDOW_MS);
  if (recent.length >= RATE_LIMIT_MAX) {
    rateBuckets.set(key, recent);
    return true;
  }
  recent.push(now);
  rateBuckets.set(key, recent);
  if (rateBuckets.size > 2000) {
    for (const [bucketKey, times] of rateBuckets) {
      if (!times.some((t) => now - t < RATE_LIMIT_WINDOW_MS)) rateBuckets.delete(bucketKey);
    }
  }
  return false;
}

async function sha256Hex(value) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

async function tokenMatches(provided, expected) {
  if (!provided || !expected) return false;
  const a = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(provided)));
  const b = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(expected)));
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i];
  return diff === 0;
}

async function requireAdmin(request, env) {
  const expected = env.RAKSHAK_ADMIN_TOKEN ?? "";
  if (!expected) return json({ ok: false, error: "ADMIN_NOT_CONFIGURED" }, 503);
  const header = request.headers.get("authorization") ?? "";
  const bearer = /^Bearer\s+(.+)$/i.exec(header)?.[1]?.trim() ?? "";
  const provided = bearer || (request.headers.get("x-admin-token") ?? "").trim();
  if (!(await tokenMatches(provided, expected))) {
    return json({ ok: false, error: "UNAUTHORIZED" }, 401);
  }
  return null;
}

async function readJson(request) {
  const text = await request.text();
  if (text.length > 16 * 1024) return { error: json({ ok: false, error: "TOO_LARGE" }, 413) };
  if (!text.trim()) return { body: {} };
  try {
    return { body: JSON.parse(text) };
  } catch {
    return { error: json({ ok: false, error: "INVALID_JSON" }, 400) };
  }
}

async function handleApi(request, env, url) {
  const method = request.method;
  const pathname = url.pathname;

  if (pathname === "/api/health" && method === "GET") {
    return json({ ok: true, service: "upi-rakshak-reports" });
  }

  if (pathname === "/api/reports" && method === "POST") {
    if (isRateLimited(request)) return json({ ok: false, error: "RATE_LIMITED" }, 429);
    const parsed = await readJson(request);
    if (parsed.error) return parsed.error;
    const result = validateReportInput(parsed.body);
    if (!result.valid) {
      return json({ ok: false, error: "VALIDATION", fields: result.fields }, 400);
    }
    const { upiId, phone, category, description, reportDate } = result.data;
    const now = new Date();
    const createdAt = now.toISOString();
    const windowStart = new Date(now.getTime() - DUPLICATE_WINDOW_MS).toISOString();

    let existing = null;
    if (upiId) {
      existing = await env.DB.prepare(
        "SELECT * FROM reports WHERE upi_id = ? AND category = ? AND created_at >= ? ORDER BY created_at ASC LIMIT 1",
      )
        .bind(upiId, category, windowStart)
        .first();
    }
    if (!existing && phone) {
      existing = await env.DB.prepare(
        "SELECT * FROM reports WHERE phone = ? AND category = ? AND created_at >= ? ORDER BY created_at ASC LIMIT 1",
      )
        .bind(phone, category, windowStart)
        .first();
    }
    if (existing) {
      return json({ ok: true, duplicate: true, report: publicReport(existing) });
    }

    const dedupeKey = await sha256Hex(`${upiId ?? phone}:${category}`);
    const info = await env.DB.prepare(
      `INSERT INTO reports (upi_id, phone, category, description, report_date, created_at, dedupe_key)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
    )
      .bind(upiId, phone, category, description, reportDate, createdAt, dedupeKey)
      .run();
    const row = await env.DB.prepare("SELECT * FROM reports WHERE id = ?")
      .bind(info.meta.last_row_id)
      .first();
    return json({ ok: true, duplicate: false, report: publicReport(row) }, 201);
  }

  if (pathname === "/api/reports" && method === "GET") {
    const requested = Number.parseInt(url.searchParams.get("limit") ?? "5", 10);
    const limit = Number.isFinite(requested) ? Math.max(1, Math.min(20, requested)) : 5;
    const totalRow = await env.DB.prepare("SELECT COUNT(*) AS total FROM reports").first();
    const { results } = await env.DB.prepare(
      "SELECT * FROM reports ORDER BY created_at DESC, id DESC LIMIT ?",
    )
      .bind(limit)
      .all();
    return json({ total: totalRow?.total ?? 0, reports: results.map(publicReport) });
  }

  if (pathname === "/api/dashboard" && method === "GET") {
    const now = new Date();
    const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000).toISOString();
    const today = istDateString(now);
    const activityStart = new Date(now.getTime() - 15 * 24 * 60 * 60 * 1000).toISOString();

    const [
      countRow,
      last7Row,
      uniqueUpiRow,
      uniquePhoneRow,
      categoriesRes,
      topUpiRes,
      topPhoneRes,
      activityRes,
      recentRes,
    ] = await Promise.all([
      env.DB.prepare("SELECT COUNT(*) AS total FROM reports").first(),
      env.DB.prepare("SELECT COUNT(*) AS total FROM reports WHERE created_at >= ?").bind(sevenDaysAgo).first(),
      env.DB.prepare("SELECT COUNT(DISTINCT upi_id) AS total FROM reports WHERE upi_id IS NOT NULL").first(),
      env.DB.prepare("SELECT COUNT(DISTINCT phone) AS total FROM reports WHERE phone IS NOT NULL").first(),
      env.DB.prepare(
        "SELECT category, COUNT(*) AS count FROM reports GROUP BY category ORDER BY count DESC, category ASC",
      ).all(),
      env.DB.prepare(
        `SELECT upi_id AS upiId, COUNT(*) AS count, MAX(created_at) AS lastReported,
          (SELECT category FROM reports r2 WHERE r2.upi_id = r.upi_id
           GROUP BY category ORDER BY COUNT(*) DESC, category ASC LIMIT 1) AS category
         FROM reports r WHERE upi_id IS NOT NULL
         GROUP BY upi_id ORDER BY count DESC, lastReported DESC LIMIT 8`,
      ).all(),
      env.DB.prepare(
        `SELECT phone, COUNT(*) AS count, MAX(created_at) AS lastReported,
          (SELECT category FROM reports r2 WHERE r2.phone = r.phone
           GROUP BY category ORDER BY COUNT(*) DESC, category ASC LIMIT 1) AS category
         FROM reports r WHERE phone IS NOT NULL
         GROUP BY phone ORDER BY count DESC, lastReported DESC LIMIT 8`,
      ).all(),
      env.DB.prepare(
        "SELECT date(created_at, '+330 minutes') AS day, COUNT(*) AS count FROM reports WHERE created_at >= ? GROUP BY day",
      )
        .bind(activityStart)
        .all(),
      env.DB.prepare("SELECT * FROM reports ORDER BY created_at DESC, id DESC LIMIT 8").all(),
    ]);

    const activityMap = new Map(activityRes.results.map((row) => [row.day, row.count]));
    const activity = [];
    for (let i = 13; i >= 0; i--) {
      const day = shiftDate(today, -i);
      activity.push({ date: day, count: activityMap.get(day) ?? 0 });
    }

    return json({
      total: countRow?.total ?? 0,
      last7Days: last7Row?.total ?? 0,
      uniqueUpiIds: uniqueUpiRow?.total ?? 0,
      uniquePhones: uniquePhoneRow?.total ?? 0,
      categories: categoriesRes.results.map((row) => ({ category: row.category, count: row.count })),
      topUpiIds: topUpiRes.results.map((row) => ({
        upiId: row.upiId,
        count: row.count,
        lastReported: row.lastReported,
        category: row.category,
      })),
      topPhones: topPhoneRes.results.map((row) => ({
        phone: maskPhone(row.phone),
        count: row.count,
        lastReported: row.lastReported,
        category: row.category,
      })),
      activity,
      recent: recentRes.results.map(publicReport),
    });
  }

  if (pathname === "/api/intelligence" && method === "GET") {
    const now = new Date();
    const nowIso = now.toISOString();
    const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000).toISOString();
    const fourteenDaysAgo = new Date(now.getTime() - 14 * 24 * 60 * 60 * 1000).toISOString();
    const today = istDateString(now);
    const dailyStart = shiftDate(today, -29);
    const activityStart = new Date(now.getTime() - 31 * 24 * 60 * 60 * 1000).toISOString();

    const [
      totalRow,
      activityRes,
      thisWeekRes,
      lastWeekRes,
      descriptionsRes,
      recentUpiRes,
      recentPhoneRes,
    ] = await Promise.all([
      env.DB.prepare("SELECT COUNT(*) AS total FROM reports").first(),
      env.DB.prepare(
        "SELECT date(created_at, '+330 minutes') AS day, COUNT(*) AS count FROM reports WHERE created_at >= ? GROUP BY day",
      )
        .bind(activityStart)
        .all(),
      env.DB.prepare(
        "SELECT category, COUNT(*) AS count FROM reports WHERE created_at >= ? AND created_at < ? GROUP BY category",
      )
        .bind(sevenDaysAgo, nowIso)
        .all(),
      env.DB.prepare(
        "SELECT category, COUNT(*) AS count FROM reports WHERE created_at >= ? AND created_at < ? GROUP BY category",
      )
        .bind(fourteenDaysAgo, sevenDaysAgo)
        .all(),
      env.DB.prepare("SELECT description FROM reports").all(),
      env.DB.prepare(
        `SELECT upi_id AS handle, COUNT(*) AS count, MAX(created_at) AS lastReported,
          (SELECT category FROM reports r2 WHERE r2.upi_id = r.upi_id
           GROUP BY category ORDER BY COUNT(*) DESC, category ASC LIMIT 1) AS category
         FROM reports r WHERE upi_id IS NOT NULL AND created_at >= ?
         GROUP BY upi_id ORDER BY lastReported DESC, count DESC LIMIT 8`,
      )
        .bind(sevenDaysAgo)
        .all(),
      env.DB.prepare(
        `SELECT phone, COUNT(*) AS count, MAX(created_at) AS lastReported,
          (SELECT category FROM reports r2 WHERE r2.phone = r.phone
           GROUP BY category ORDER BY COUNT(*) DESC, category ASC LIMIT 1) AS category
         FROM reports r WHERE phone IS NOT NULL AND created_at >= ?
         GROUP BY phone ORDER BY lastReported DESC, count DESC LIMIT 5`,
      )
        .bind(sevenDaysAgo)
        .all(),
    ]);

    const dailyMap = new Map(activityRes.results.map((row) => [row.day, row.count]));
    const daily = [];
    for (let i = 29; i >= 0; i -= 1) {
      const day = shiftDate(today, -i);
      daily.push({ date: day, count: dailyMap.get(day) ?? 0 });
    }

    const trendMap = new Map();
    for (const row of thisWeekRes.results) {
      trendMap.set(row.category, { category: row.category, thisWeek: row.count, lastWeek: 0 });
    }
    for (const row of lastWeekRes.results) {
      const entry = trendMap.get(row.category) ?? { category: row.category, thisWeek: 0, lastWeek: 0 };
      entry.lastWeek = row.count;
      trendMap.set(row.category, entry);
    }
    const trends = Array.from(trendMap.values())
      .map((entry) => ({ ...entry, delta: entry.thisWeek - entry.lastWeek }))
      .sort((a, b) => b.delta - a.delta || b.thisWeek - a.thisWeek || a.category.localeCompare(b.category));

    const patternCounts = new Map();
    for (const row of descriptionsRes.results) {
      const text = String(row.description ?? "");
      for (const pattern of REPORT_PATTERNS) {
        pattern.re.lastIndex = 0;
        if (!pattern.re.test(text)) continue;
        patternCounts.set(pattern.key, (patternCounts.get(pattern.key) ?? 0) + 1);
      }
    }
    const patterns = Array.from(patternCounts.entries())
      .map(([key, count]) => ({ key, count }))
      .sort((a, b) => b.count - a.count || a.key.localeCompare(b.key))
      .slice(0, 8);

    const recentHandles = [
      ...recentUpiRes.results.map((row) => ({
        kind: "upi",
        handle: row.handle,
        count: row.count,
        lastReported: row.lastReported,
        category: row.category,
      })),
      ...recentPhoneRes.results.map((row) => ({
        kind: "phone",
        handle: maskPhone(row.phone),
        count: row.count,
        lastReported: row.lastReported,
        category: row.category,
      })),
    ]
      .sort((a, b) => (a.lastReported < b.lastReported ? 1 : a.lastReported > b.lastReported ? -1 : 0))
      .slice(0, 12);

    return json({
      generatedAt: nowIso,
      total: totalRow?.total ?? 0,
      patterns,
      trends,
      recentHandles,
      daily,
      dailyStart,
    });
  }

  if (pathname === "/api/feedback" && method === "POST") {
    if (isRateLimited(request)) return json({ ok: false, error: "RATE_LIMITED" }, 429);
    const parsed = await readJson(request);
    if (parsed.error) return parsed.error;
    const result = validateFeedbackInput(parsed.body);
    if (!result.valid) {
      return json({ ok: false, error: "VALIDATION", fields: result.fields }, 400);
    }
    const { resultId, inputType, inputText, score, level, category, reason, rules, combos, model } =
      result.data;
    const createdAt = new Date().toISOString();
    const info = await env.DB.prepare(
      `INSERT INTO feedback
        (result_id, input_type, input_text, score, level, category, reason, rules_json, combos_json, model_json, created_at, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending')`,
    )
      .bind(
        resultId,
        inputType,
        inputText,
        score,
        level,
        category,
        reason,
        JSON.stringify(rules),
        JSON.stringify(combos),
        model ? JSON.stringify(model) : null,
        createdAt,
      )
      .run();
    const row = await env.DB.prepare("SELECT * FROM feedback WHERE id = ?")
      .bind(info.meta.last_row_id)
      .first();
    return json({ ok: true, feedback: publicFeedbackReceipt(row) }, 201);
  }

  if (pathname === "/api/admin/feedback" && method === "GET") {
    const authError = await requireAdmin(request, env);
    if (authError) return authError;
    const limitRequested = Number.parseInt(url.searchParams.get("limit") ?? "200", 10);
    const limit = Number.isFinite(limitRequested)
      ? Math.max(1, Math.min(500, limitRequested))
      : 200;

    const [
      totalRow,
      pendingRow,
      reviewedRow,
      fpRow,
      fnRow,
      incorrectRes,
      casesRes,
    ] = await Promise.all([
      env.DB.prepare("SELECT COUNT(*) AS total FROM feedback").first(),
      env.DB.prepare("SELECT COUNT(*) AS total FROM feedback WHERE status = 'pending'").first(),
      env.DB.prepare("SELECT COUNT(*) AS total FROM feedback WHERE status = 'reviewed'").first(),
      env.DB.prepare(
        "SELECT COUNT(*) AS total FROM feedback WHERE status = 'reviewed' AND review_decision = 'incorrect' AND category = 'false_positive'",
      ).first(),
      env.DB.prepare(
        "SELECT COUNT(*) AS total FROM feedback WHERE status = 'reviewed' AND review_decision = 'incorrect' AND category = 'false_negative'",
      ).first(),
      env.DB.prepare(
        "SELECT rules_json FROM feedback WHERE status = 'reviewed' AND review_decision = 'incorrect'",
      ).all(),
      env.DB.prepare("SELECT * FROM feedback ORDER BY created_at DESC, id DESC LIMIT ?").bind(limit).all(),
    ]);

    const patternCounts = new Map();
    for (const row of incorrectRes.results) {
      for (const rule of safeJsonParse(row.rules_json, [])) {
        if (!rule || typeof rule.ruleId !== "string") continue;
        patternCounts.set(rule.ruleId, (patternCounts.get(rule.ruleId) ?? 0) + 1);
      }
    }
    const mostMisclassifiedPatterns = Array.from(patternCounts.entries())
      .map(([ruleId, count]) => ({ ruleId, count }))
      .sort((a, b) => b.count - a.count || a.ruleId.localeCompare(b.ruleId))
      .slice(0, 10);

    return json({
      ok: true,
      stats: {
        total: totalRow?.total ?? 0,
        pending: pendingRow?.total ?? 0,
        reviewed: reviewedRow?.total ?? 0,
        confirmedFalsePositives: fpRow?.total ?? 0,
        confirmedFalseNegatives: fnRow?.total ?? 0,
        mostMisclassifiedPatterns,
      },
      cases: casesRes.results.map(adminFeedbackCase),
    });
  }

  const reviewMatch = /^\/api\/admin\/feedback\/([^/]+)$/.exec(pathname);
  if (reviewMatch && method === "PATCH") {
    const authError = await requireAdmin(request, env);
    if (authError) return authError;
    const id = Number.parseInt(reviewMatch[1], 10);
    if (!Number.isInteger(id) || id <= 0) {
      return json({ ok: false, error: "VALIDATION", fields: { id: "INVALID_ID" } }, 400);
    }
    const parsed = await readJson(request);
    if (parsed.error) return parsed.error;
    const validation = validateReviewInput(parsed.body);
    if (!validation.valid) {
      return json({ ok: false, error: "VALIDATION", fields: validation.fields }, 400);
    }
    const existing = await env.DB.prepare("SELECT * FROM feedback WHERE id = ?").bind(id).first();
    if (!existing) return json({ ok: false, error: "NOT_FOUND" }, 404);
    const reviewedAt = new Date().toISOString();
    await env.DB.prepare(
      `UPDATE feedback
       SET status = 'reviewed', review_decision = ?, review_note = ?, suggested_adjustment = ?, reviewed_at = ?
       WHERE id = ?`,
    )
      .bind(
        validation.data.decision,
        validation.data.note,
        validation.data.suggestedAdjustment,
        reviewedAt,
        id,
      )
      .run();
    const row = await env.DB.prepare("SELECT * FROM feedback WHERE id = ?").bind(id).first();
    return json({ ok: true, case: adminFeedbackCase(row) });
  }

  return json({ ok: false, error: "NOT_FOUND" }, 404);
}

async function serveStatic(request, env, url) {
  if (request.method !== "GET" && request.method !== "HEAD") {
    return new Response("Method Not Allowed", { status: 405 });
  }
  if (!env.ASSETS) return new Response("Not Found", { status: 404 });

  let response = await env.ASSETS.fetch(request);
  if (response.status === 404) {
    const indexUrl = new URL("/index.html", url);
    response = await env.ASSETS.fetch(new Request(indexUrl.toString(), { method: "GET" }));
  }
  const headers = new Headers(response.headers);
  securityHeaders(headers);
  if (url.pathname.startsWith("/assets/")) {
    headers.set("Cache-Control", "public, max-age=31536000, immutable");
  } else {
    headers.set("Cache-Control", "no-cache");
  }
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === "/api" || url.pathname.startsWith("/api/")) {
      try {
        await ensureSchema(env);
        return await handleApi(request, env, url);
      } catch (err) {
        console.error("Request failed:", err?.message ?? err);
        return json({ ok: false, error: "SERVER_ERROR" }, 500);
      }
    }
    return serveStatic(request, env, url);
  },
};
