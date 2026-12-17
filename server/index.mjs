import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import express from "express";
import { DatabaseSync } from "node:sqlite";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, "..");
const DIST_DIR = path.join(ROOT, "dist");

export const REPORT_PATTERNS = [
  { key: "kyc", re: /kyc|केवाईसी|కేవైసీ|கேஒய்சி|ಕೆವೈಸಿ/i },
  { key: "otp_pin", re: /otp|upi\s*pin|m-?pin|पिन|పిన్|ஓடிபி/i },
  { key: "refund_qr", re: /refund|qr|cashback|रिफंड|రీఫండ్|ரீஃபண்ட்|ರಿಫಂಡ್/i },
  { key: "electricity", re: /electricity|power\s*(?:cut|bill)|disconnect|बिजली|విద్యుత్|కరెంట్|மின்சாரம்/i },
  { key: "lottery", re: /lottery|prize|won|winner|लॉटरी|इनाम|లాటరీ|బహుమతి|பரிசு/i },
  { key: "job", re: /job|investment|work from home|returns|task|नौकरी|ఉద్యోగం|పెట్టుబడి/i },
  { key: "link", re: /https?:|www\.|\.xyz|\.top|\.club|link|लिंक|లింక్/i },
  { key: "fake_support", re: /bank|support|customer\s*care|sbi|hdfc|icici|बैंक|బ్యాంక్|வங்கி/i },
  { key: "payment_request", re: /pay|payment|send\s*money|transfer|collect|भुगतान|चुकाएं|చెల్లించండి/i },
];

export function aggregateReportPatterns(descriptions) {
  const counts = new Map();
  for (const description of descriptions) {
    const text = String(description ?? "");
    for (const pattern of REPORT_PATTERNS) {
      pattern.re.lastIndex = 0;
      if (!pattern.re.test(text)) continue;
      counts.set(pattern.key, (counts.get(pattern.key) ?? 0) + 1);
    }
  }
  return Array.from(counts.entries())
    .map(([key, count]) => ({ key, count }))
    .sort((a, b) => b.count - a.count || a.key.localeCompare(b.key))
    .slice(0, 8);
}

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

export const FEEDBACK_CATEGORIES = ["false_positive", "false_negative"];
export const REVIEW_DECISIONS = ["correct", "incorrect"];
export const FEEDBACK_LEVELS = ["low", "caution", "suspicious", "high"];
export const FEEDBACK_INPUT_TYPES = ["message", "payment", "image", "qr"];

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

export function createApp(options = {}) {
  const dbPath = options.dbPath ?? process.env.RAKSHAK_DB_PATH ?? path.join(ROOT, "data", "rakshak.db");
  if (dbPath !== ":memory:") {
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  }
  const db = new DatabaseSync(dbPath);
  db.exec("PRAGMA journal_mode = WAL;");
  db.exec("PRAGMA foreign_keys = ON;");
  db.exec(`
    CREATE TABLE IF NOT EXISTS reports (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      upi_id TEXT,
      phone TEXT,
      category TEXT NOT NULL,
      description TEXT NOT NULL,
      report_date TEXT NOT NULL,
      created_at TEXT NOT NULL,
      dedupe_key TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_reports_created ON reports(created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_reports_upi ON reports(upi_id);
    CREATE INDEX IF NOT EXISTS idx_reports_phone ON reports(phone);
    CREATE INDEX IF NOT EXISTS idx_reports_category ON reports(category);
    CREATE INDEX IF NOT EXISTS idx_reports_dedupe ON reports(dedupe_key);

    CREATE TABLE IF NOT EXISTS feedback (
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
    );
    CREATE INDEX IF NOT EXISTS idx_feedback_created ON feedback(created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_feedback_status ON feedback(status);
    CREATE INDEX IF NOT EXISTS idx_feedback_category ON feedback(category);
  `);

  const stmt = {
    insert: db.prepare(
      `INSERT INTO reports (upi_id, phone, category, description, report_date, created_at, dedupe_key)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
    ),
    byId: db.prepare("SELECT * FROM reports WHERE id = ?"),
    duplicateByUpi: db.prepare(
      "SELECT * FROM reports WHERE upi_id = ? AND category = ? AND created_at >= ? ORDER BY created_at ASC LIMIT 1",
    ),
    duplicateByPhone: db.prepare(
      "SELECT * FROM reports WHERE phone = ? AND category = ? AND created_at >= ? ORDER BY created_at ASC LIMIT 1",
    ),
    count: db.prepare("SELECT COUNT(*) AS total FROM reports"),
    countSince: db.prepare("SELECT COUNT(*) AS total FROM reports WHERE created_at >= ?"),
    uniqueUpi: db.prepare("SELECT COUNT(DISTINCT upi_id) AS total FROM reports WHERE upi_id IS NOT NULL"),
    uniquePhone: db.prepare("SELECT COUNT(DISTINCT phone) AS total FROM reports WHERE phone IS NOT NULL"),
    categories: db.prepare(
      "SELECT category, COUNT(*) AS count FROM reports GROUP BY category ORDER BY count DESC, category ASC",
    ),
    topUpi: db.prepare(
      `SELECT upi_id AS upiId, COUNT(*) AS count, MAX(created_at) AS lastReported,
        (SELECT category FROM reports r2 WHERE r2.upi_id = r.upi_id
         GROUP BY category ORDER BY COUNT(*) DESC, category ASC LIMIT 1) AS category
       FROM reports r WHERE upi_id IS NOT NULL
       GROUP BY upi_id ORDER BY count DESC, lastReported DESC LIMIT ?`,
    ),
    topPhone: db.prepare(
      `SELECT phone, COUNT(*) AS count, MAX(created_at) AS lastReported,
        (SELECT category FROM reports r2 WHERE r2.phone = r.phone
         GROUP BY category ORDER BY COUNT(*) DESC, category ASC LIMIT 1) AS category
       FROM reports r WHERE phone IS NOT NULL
       GROUP BY phone ORDER BY count DESC, lastReported DESC LIMIT ?`,
    ),
    recent: db.prepare("SELECT * FROM reports ORDER BY created_at DESC, id DESC LIMIT ?"),
    activity: db.prepare(
      "SELECT date(created_at, '+330 minutes') AS day, COUNT(*) AS count FROM reports WHERE created_at >= ? GROUP BY day",
    ),
    weekCategories: db.prepare(
      "SELECT category, COUNT(*) AS count FROM reports WHERE created_at >= ? AND created_at < ? GROUP BY category",
    ),
    descriptions: db.prepare("SELECT description FROM reports"),
    recentUpi: db.prepare(
      `SELECT upi_id AS handle, COUNT(*) AS count, MAX(created_at) AS lastReported,
        (SELECT category FROM reports r2 WHERE r2.upi_id = r.upi_id
         GROUP BY category ORDER BY COUNT(*) DESC, category ASC LIMIT 1) AS category
       FROM reports r WHERE upi_id IS NOT NULL AND created_at >= ?
       GROUP BY upi_id ORDER BY lastReported DESC, count DESC LIMIT 8`,
    ),
    recentPhone: db.prepare(
      `SELECT phone, COUNT(*) AS count, MAX(created_at) AS lastReported,
        (SELECT category FROM reports r2 WHERE r2.phone = r.phone
         GROUP BY category ORDER BY COUNT(*) DESC, category ASC LIMIT 1) AS category
       FROM reports r WHERE phone IS NOT NULL AND created_at >= ?
       GROUP BY phone ORDER BY lastReported DESC, count DESC LIMIT 5`,
    ),
    insertFeedback: db.prepare(
      `INSERT INTO feedback
        (result_id, input_type, input_text, score, level, category, reason, rules_json, combos_json, model_json, created_at, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending')`,
    ),
    feedbackById: db.prepare("SELECT * FROM feedback WHERE id = ?"),
    feedbackRecent: db.prepare("SELECT * FROM feedback ORDER BY created_at DESC, id DESC LIMIT ?"),
    feedbackCount: db.prepare("SELECT COUNT(*) AS total FROM feedback"),
    feedbackPending: db.prepare("SELECT COUNT(*) AS total FROM feedback WHERE status = 'pending'"),
    feedbackReviewed: db.prepare("SELECT COUNT(*) AS total FROM feedback WHERE status = 'reviewed'"),
    feedbackConfirmed: db.prepare(
      "SELECT COUNT(*) AS total FROM feedback WHERE status = 'reviewed' AND review_decision = 'incorrect' AND category = ?",
    ),
    feedbackIncorrect: db.prepare(
      "SELECT rules_json FROM feedback WHERE status = 'reviewed' AND review_decision = 'incorrect'",
    ),
    reviewFeedback: db.prepare(
      `UPDATE feedback
       SET status = 'reviewed', review_decision = ?, review_note = ?, suggested_adjustment = ?, reviewed_at = ?
       WHERE id = ?`,
    ),
  };

  function getAdminToken() {
    return options.adminToken ?? process.env.RAKSHAK_ADMIN_TOKEN ?? "";
  }

  function tokenMatches(provided, expected) {
    if (!provided || !expected) return false;
    const a = crypto.createHash("sha256").update(provided).digest();
    const b = crypto.createHash("sha256").update(expected).digest();
    return crypto.timingSafeEqual(a, b);
  }

  function requireAdmin(req, res, next) {
    const expected = getAdminToken();
    if (!expected) {
      return res.status(503).json({ ok: false, error: "ADMIN_NOT_CONFIGURED" });
    }
    const header = req.get("authorization") ?? "";
    const bearer = /^Bearer\s+(.+)$/i.exec(header)?.[1]?.trim() ?? "";
    const provided = bearer || (req.get("x-admin-token") ?? "").trim();
    if (!tokenMatches(provided, expected)) {
      return res.status(401).json({ ok: false, error: "UNAUTHORIZED" });
    }
    return next();
  }

  const app = express();
  app.disable("x-powered-by");
  app.use((req, res, next) => {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("X-Frame-Options", "DENY");
    res.setHeader("Referrer-Policy", "no-referrer");
    res.setHeader("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
    res.setHeader(
      "Content-Security-Policy",
      [
        "default-src 'self'",
        "script-src 'self' 'wasm-unsafe-eval' blob: https://cdn.jsdelivr.net",
        "worker-src 'self' blob:",
        "style-src 'self' 'unsafe-inline'",
        "img-src 'self' data: blob:",
        "font-src 'self' data:",
        "connect-src 'self' blob: data: https://cdn.jsdelivr.net https://tessdata.projectnaptha.com https://unpkg.com",
        "frame-ancestors 'none'",
        "base-uri 'self'",
        "form-action 'self'",
      ].join("; "),
    );
    res.setHeader("Cache-Control", "no-store");
    next();
  });
  app.use(express.json({ limit: "16kb" }));

  // In-memory rate limit. IP addresses are never written to the database.
  const rateBuckets = new Map();
  function rateLimit(req, res, next) {
    if (process.env.RAKSHAK_DISABLE_RATE_LIMIT === "1") return next();
    const key = req.socket.remoteAddress ?? "unknown";
    const now = Date.now();
    const recent = (rateBuckets.get(key) ?? []).filter((t) => now - t < RATE_LIMIT_WINDOW_MS);
    if (recent.length >= RATE_LIMIT_MAX) {
      return res.status(429).json({ ok: false, error: "RATE_LIMITED" });
    }
    recent.push(now);
    rateBuckets.set(key, recent);
    if (rateBuckets.size > 2000) {
      for (const [bucketKey, times] of rateBuckets) {
        if (!times.some((t) => now - t < RATE_LIMIT_WINDOW_MS)) rateBuckets.delete(bucketKey);
      }
    }
    return next();
  }

  app.get("/api/health", (_req, res) => {
    res.json({ ok: true, service: "upi-rakshak-reports" });
  });

  app.post("/api/reports", rateLimit, (req, res) => {
    const result = validateReportInput(req.body);
    if (!result.valid) {
      return res.status(400).json({ ok: false, error: "VALIDATION", fields: result.fields });
    }
    const { upiId, phone, category, description, reportDate } = result.data;
    const now = new Date();
    const createdAt = now.toISOString();
    const windowStart = new Date(now.getTime() - DUPLICATE_WINDOW_MS).toISOString();

    let existing = upiId ? stmt.duplicateByUpi.get(upiId, category, windowStart) : undefined;
    if (!existing && phone) existing = stmt.duplicateByPhone.get(phone, category, windowStart);
    if (existing) {
      return res.status(200).json({ ok: true, duplicate: true, report: publicReport(existing) });
    }

    const dedupeKey = crypto
      .createHash("sha256")
      .update(`${upiId ?? phone}:${category}`)
      .digest("hex");
    const info = stmt.insert.run(
      upiId,
      phone,
      category,
      description,
      reportDate,
      createdAt,
      dedupeKey,
    );
    const row = stmt.byId.get(info.lastInsertRowid);
    return res.status(201).json({ ok: true, duplicate: false, report: publicReport(row) });
  });

  app.get("/api/reports", (req, res) => {
    const requested = Number.parseInt(String(req.query.limit ?? "5"), 10);
    const limit = Number.isFinite(requested) ? Math.max(1, Math.min(20, requested)) : 5;
    const total = stmt.count.get().total;
    const reports = stmt.recent.all(limit).map(publicReport);
    res.json({ total, reports });
  });

  app.get("/api/dashboard", (_req, res) => {
    const now = new Date();
    const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000).toISOString();
    const today = istDateString(now);
    const firstDay = shiftDate(today, -13);
    const activityStart = new Date(now.getTime() - 15 * 24 * 60 * 60 * 1000).toISOString();
    const activityMap = new Map(
      stmt.activity.all(activityStart).map((row) => [row.day, row.count]),
    );
    const activity = [];
    for (let i = 13; i >= 0; i--) {
      const day = shiftDate(today, -i);
      activity.push({ date: day, count: activityMap.get(day) ?? 0 });
    }

    res.json({
      total: stmt.count.get().total,
      last7Days: stmt.countSince.get(sevenDaysAgo).total,
      uniqueUpiIds: stmt.uniqueUpi.get().total,
      uniquePhones: stmt.uniquePhone.get().total,
      categories: stmt.categories.all().map((row) => ({ category: row.category, count: row.count })),
      topUpiIds: stmt.topUpi.all(8).map((row) => ({
        upiId: row.upiId,
        count: row.count,
        lastReported: row.lastReported,
        category: row.category,
      })),
      topPhones: stmt.topPhone.all(8).map((row) => ({
        phone: maskPhone(row.phone),
        count: row.count,
        lastReported: row.lastReported,
        category: row.category,
      })),
      activity,
      recent: stmt.recent.all(8).map(publicReport),
    });
  });

  // Community intelligence built only from real submitted reports.
  app.get("/api/intelligence", (_req, res) => {
    const now = new Date();
    const nowIso = now.toISOString();
    const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000).toISOString();
    const fourteenDaysAgo = new Date(now.getTime() - 14 * 24 * 60 * 60 * 1000).toISOString();
    const today = istDateString(now);
    const dailyStart = shiftDate(today, -29);
    const activityStart = new Date(now.getTime() - 31 * 24 * 60 * 60 * 1000).toISOString();
    const dailyMap = new Map(stmt.activity.all(activityStart).map((row) => [row.day, row.count]));
    const daily = [];
    for (let i = 29; i >= 0; i -= 1) {
      const day = shiftDate(today, -i);
      daily.push({ date: day, count: dailyMap.get(day) ?? 0 });
    }

    const thisWeekRows = stmt.weekCategories.all(sevenDaysAgo, nowIso);
    const lastWeekRows = stmt.weekCategories.all(fourteenDaysAgo, sevenDaysAgo);
    const trendMap = new Map();
    for (const row of thisWeekRows) {
      trendMap.set(row.category, { category: row.category, thisWeek: row.count, lastWeek: 0 });
    }
    for (const row of lastWeekRows) {
      const entry = trendMap.get(row.category) ?? { category: row.category, thisWeek: 0, lastWeek: 0 };
      entry.lastWeek = row.count;
      trendMap.set(row.category, entry);
    }
    const trends = Array.from(trendMap.values())
      .map((entry) => ({ ...entry, delta: entry.thisWeek - entry.lastWeek }))
      .sort((a, b) => b.delta - a.delta || b.thisWeek - a.thisWeek || a.category.localeCompare(b.category));

    const patterns = aggregateReportPatterns(stmt.descriptions.all().map((row) => row.description));
    const recentHandles = [
      ...stmt.recentUpi.all(sevenDaysAgo).map((row) => ({
        kind: "upi",
        handle: row.handle,
        count: row.count,
        lastReported: row.lastReported,
        category: row.category,
      })),
      ...stmt.recentPhone.all(sevenDaysAgo).map((row) => ({
        kind: "phone",
        handle: maskPhone(row.phone),
        count: row.count,
        lastReported: row.lastReported,
        category: row.category,
      })),
    ]
      .sort((a, b) => (a.lastReported < b.lastReported ? 1 : a.lastReported > b.lastReported ? -1 : 0))
      .slice(0, 12);

    res.json({
      generatedAt: nowIso,
      total: stmt.count.get().total,
      patterns,
      trends,
      recentHandles,
      daily,
      dailyStart,
    });
  });

  // Feedback for the false-positive / false-negative review queue.
  // Feedback is stored separately from community reports and is never used
  // to change rules or train a model automatically.
  app.post("/api/feedback", rateLimit, (req, res) => {
    const result = validateFeedbackInput(req.body);
    if (!result.valid) {
      return res.status(400).json({ ok: false, error: "VALIDATION", fields: result.fields });
    }
    const { resultId, inputType, inputText, score, level, category, reason, rules, combos, model } =
      result.data;
    const createdAt = new Date().toISOString();
    const info = stmt.insertFeedback.run(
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
    );
    const row = stmt.feedbackById.get(info.lastInsertRowid);
    return res.status(201).json({ ok: true, feedback: publicFeedbackReceipt(row) });
  });

  app.get("/api/admin/feedback", requireAdmin, (req, res) => {
    const limitRequested = Number.parseInt(String(req.query.limit ?? "200"), 10);
    const limit = Number.isFinite(limitRequested)
      ? Math.max(1, Math.min(500, limitRequested))
      : 200;
    const patternCounts = new Map();
    for (const row of stmt.feedbackIncorrect.all()) {
      for (const rule of safeJsonParse(row.rules_json, [])) {
        if (!rule || typeof rule.ruleId !== "string") continue;
        patternCounts.set(rule.ruleId, (patternCounts.get(rule.ruleId) ?? 0) + 1);
      }
    }
    const mostMisclassifiedPatterns = Array.from(patternCounts.entries())
      .map(([ruleId, count]) => ({ ruleId, count }))
      .sort((a, b) => b.count - a.count || a.ruleId.localeCompare(b.ruleId))
      .slice(0, 10);

    res.json({
      ok: true,
      stats: {
        total: stmt.feedbackCount.get().total,
        pending: stmt.feedbackPending.get().total,
        reviewed: stmt.feedbackReviewed.get().total,
        confirmedFalsePositives: stmt.feedbackConfirmed.get("false_positive").total,
        confirmedFalseNegatives: stmt.feedbackConfirmed.get("false_negative").total,
        mostMisclassifiedPatterns,
      },
      cases: stmt.feedbackRecent.all(limit).map(adminFeedbackCase),
    });
  });

  app.patch("/api/admin/feedback/:id", requireAdmin, (req, res) => {
    const id = Number.parseInt(req.params.id, 10);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ ok: false, error: "VALIDATION", fields: { id: "INVALID_ID" } });
    }
    const validation = validateReviewInput(req.body);
    if (!validation.valid) {
      return res.status(400).json({ ok: false, error: "VALIDATION", fields: validation.fields });
    }
    const existing = stmt.feedbackById.get(id);
    if (!existing) {
      return res.status(404).json({ ok: false, error: "NOT_FOUND" });
    }
    const reviewedAt = new Date().toISOString();
    stmt.reviewFeedback.run(
      validation.data.decision,
      validation.data.note,
      validation.data.suggestedAdjustment,
      reviewedAt,
      id,
    );
    return res.json({ ok: true, case: adminFeedbackCase(stmt.feedbackById.get(id)) });
  });

  app.use("/api", (_req, res) => {
    res.status(404).json({ ok: false, error: "NOT_FOUND" });
  });

  // Production static hosting. In development Vite serves the frontend and proxies /api here.
  if (fs.existsSync(path.join(DIST_DIR, "index.html"))) {
    app.use(
      express.static(DIST_DIR, {
        index: false,
        setHeaders(res, filePath) {
          if (filePath.includes(`${path.sep}assets${path.sep}`)) {
            res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
          } else {
            res.setHeader("Cache-Control", "no-cache");
          }
        },
      }),
    );
    app.use((req, res, next) => {
      if (req.method !== "GET" || req.path.startsWith("/api/")) return next();
      res.setHeader("Cache-Control", "no-cache");
      return res.sendFile(path.join(DIST_DIR, "index.html"));
    });
  }

  // JSON errors and safe fallback. No stack traces are returned to clients.
  app.use((err, req, res, _next) => {
    if (err?.type === "entity.too.large") {
      return res.status(413).json({ ok: false, error: "TOO_LARGE" });
    }
    if (err instanceof SyntaxError) {
      return res.status(400).json({ ok: false, error: "INVALID_JSON" });
    }
    console.error("Request failed:", err?.message ?? err);
    if (req.path.startsWith("/api/")) {
      return res.status(500).json({ ok: false, error: "SERVER_ERROR" });
    }
    return res.status(500).type("text/plain").send("Something went wrong.");
  });

  return { app, db, close: () => db.close() };
}

export function startServer() {
  const parsedPort = Number.parseInt(process.env.PORT ?? "", 10);
  const port = Number.isInteger(parsedPort) && parsedPort > 0 && parsedPort <= 65535 ? parsedPort : 8787;
  const host = process.env.HOST || "127.0.0.1";
  const { app, close } = createApp();
  const server = app.listen(port, host, () => {
    console.log(`UPI Rakshak server listening on http://${host}:${port}`);
  });
  const shutdown = () => {
    server.close(() => {
      try {
        close();
      } catch {
        // already closed
      }
      process.exit(0);
    });
  };
  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
  return server;
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  startServer();
}
